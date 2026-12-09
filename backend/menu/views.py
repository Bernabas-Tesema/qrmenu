import os
import re
import time
import uuid
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.storage import default_storage
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    ActivityLog,
    Category,
    ContactMessage,
    MenuItem,
    Order,
    Profile,
    Reservation,
    Restaurant,
)
from .permissions import IsRestaurantAdminOrStaff
from .serializers import (
    ActivityLogSerializer,
    CategorySerializer,
    ContactMessageSerializer,
    MenuItemSerializer,
    OrderSerializer,
    ProfileSerializer,
    ReservationSerializer,
    RestaurantSerializer,
)

User = get_user_model()
ALLOWED_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


def _ensure_profile(user):
    profile = getattr(user, 'profile', None)
    if profile:
        return profile
    if user.is_superuser or user.is_staff:
        default_restaurant = Restaurant.objects.first()
        profile = Profile.objects.create(
            user=user,
            full_name=user.get_full_name() or user.email or user.username,
            email=user.email,
            role='admin',
            restaurant=default_restaurant,
        )
        return profile
    return None


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = (request.data.get('email') or '').strip()
        password = request.data.get('password') or ''

        if not email or not password:
            return Response(
                {'detail': 'Email and password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = (
            User.objects.filter(email__iexact=email).first()
            or User.objects.filter(username__iexact=email).first()
        )
        if not user or not user.check_password(password) or not user.is_active:
            return Response(
                {'detail': 'Invalid email or password.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        profile = _ensure_profile(user)
        if not profile or profile.role not in ('admin', 'staff'):
            return Response(
                {'detail': 'This account does not have admin access.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': ProfileSerializer(profile).data,
            }
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = _ensure_profile(request.user)
        if not profile:
            return Response({'detail': 'Profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProfileSerializer(profile).data)

    def patch(self, request):
        profile = _ensure_profile(request.user)
        if not profile:
            return Response({'detail': 'Profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class RestaurantBySlugView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, slug):
        restaurant = get_object_or_404(Restaurant, slug=slug)
        return Response(RestaurantSerializer(restaurant).data)


class RestaurantDetailView(APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsRestaurantAdminOrStaff()]

    def get(self, request, pk):
        restaurant = get_object_or_404(Restaurant, pk=pk)
        return Response(RestaurantSerializer(restaurant).data)

    def patch(self, request, pk):
        restaurant = get_object_or_404(Restaurant, pk=pk)
        serializer = RestaurantSerializer(restaurant, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [AllowAny()]
        return [IsRestaurantAdminOrStaff()]

    def get_queryset(self):
        qs = Category.objects.all()
        restaurant_id = self.request.query_params.get('restaurant_id')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        active_only = self.request.query_params.get('active_only')
        if active_only and active_only.lower() in ('1', 'true', 'yes'):
            qs = qs.filter(status='active')
        return qs.order_by('display_order', 'created_at')

    @action(detail=False, methods=['post'], url_path='reorder')
    def reorder(self, request):
        items = request.data.get('items', [])
        if not isinstance(items, list):
            return Response(
                {'detail': 'items must be a list.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        for entry in items:
            cat_id = entry.get('id')
            display_order = entry.get('display_order')
            if cat_id is not None and display_order is not None:
                Category.objects.filter(id=cat_id).update(display_order=int(display_order))
        return Response({'status': 'ok'})


class MenuItemViewSet(viewsets.ModelViewSet):
    serializer_class = MenuItemSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'related'):
            return [AllowAny()]
        return [IsRestaurantAdminOrStaff()]

    def get_queryset(self):
        qs = MenuItem.objects.select_related('category').all()
        restaurant_id = self.request.query_params.get('restaurant_id')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        category_id = self.request.query_params.get('category_id')
        if category_id:
            qs = qs.filter(category_id=category_id)
        available_only = self.request.query_params.get('available_only')
        if available_only and available_only.lower() in ('1', 'true', 'yes'):
            qs = qs.filter(availability='available')
        q = (self.request.query_params.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(description__icontains=q))
            return qs.order_by('name')
        return qs.order_by('display_order', 'name')

    @action(detail=True, methods=['get'], url_path='related')
    def related(self, request, pk=None):
        item = self.get_object()
        limit = int(request.query_params.get('limit', 4))
        qs = (
            MenuItem.objects.select_related('category')
            .filter(category_id=item.category_id, availability='available')
            .exclude(id=item.id)
            .order_by('display_order', 'name')[:limit]
        )
        return Response(MenuItemSerializer(qs, many=True).data)


class DashboardStatsView(APIView):
    permission_classes = [IsRestaurantAdminOrStaff]

    def get(self, request):
        restaurant_id = request.query_params.get('restaurant_id')
        categories = Category.objects.all()
        items = MenuItem.objects.all()
        reservations = Reservation.objects.filter(status='pending')
        orders = Order.objects.filter(status='pending')

        if restaurant_id:
            categories = categories.filter(restaurant_id=restaurant_id)
            items = items.filter(restaurant_id=restaurant_id)
            reservations = reservations.filter(restaurant_id=restaurant_id)
            orders = orders.filter(restaurant_id=restaurant_id)

        total_items = items.count()
        available_items = items.filter(availability='available').count()

        return Response(
            {
                'totalCategories': categories.count(),
                'totalMenuItems': total_items,
                'availableItems': available_items,
                'unavailableItems': total_items - available_items,
                'pendingReservations': reservations.count(),
                'pendingOrders': orders.count(),
            }
        )


class ActivityLogViewSet(viewsets.ModelViewSet):
    serializer_class = ActivityLogSerializer
    permission_classes = [IsRestaurantAdminOrStaff]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        qs = ActivityLog.objects.all()
        restaurant_id = self.request.query_params.get('restaurant_id')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        limit = self.request.query_params.get('limit')
        qs = qs.order_by('-created_at')
        if limit:
            try:
                return qs[: int(limit)]
            except ValueError:
                pass
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user if self.request.user.is_authenticated else None)


class ReservationViewSet(viewsets.ModelViewSet):
    serializer_class = ReservationSerializer

    def get_permissions(self):
        if self.action in ('create', 'lookup'):
            return [AllowAny()]
        return [IsRestaurantAdminOrStaff()]

    def get_queryset(self):
        qs = Reservation.objects.all()
        restaurant_id = self.request.query_params.get('restaurant_id')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        return qs.order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(status='pending')

    @action(detail=False, methods=['get'], url_path='lookup')
    def lookup(self, request):
        restaurant_id = request.query_params.get('restaurant_id')
        email = (request.query_params.get('email') or '').strip()
        if not email:
            return Response([])
        qs = Reservation.objects.filter(guest_email__iexact=email)
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        qs = qs.order_by('-created_at')
        return Response(ReservationSerializer(qs, many=True).data)


class ContactMessageViewSet(viewsets.ModelViewSet):
    serializer_class = ContactMessageSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        return [IsRestaurantAdminOrStaff()]

    def get_queryset(self):
        qs = ContactMessage.objects.all()
        restaurant_id = self.request.query_params.get('restaurant_id')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        return qs.order_by('-created_at')


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        return [IsRestaurantAdminOrStaff()]

    def get_queryset(self):
        qs = Order.objects.prefetch_related('items').all()
        restaurant_id = self.request.query_params.get('restaurant_id')
        if restaurant_id:
            qs = qs.filter(restaurant_id=restaurant_id)
        return qs.order_by('-created_at')


class MediaView(APIView):
    permission_classes = [IsRestaurantAdminOrStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @staticmethod
    def _sanitize_folder(folder: str) -> str:
        cleaned = re.sub(r'[^a-zA-Z0-9_-]', '', (folder or '').strip())
        return cleaned or 'general'

    def get(self, request):
        folder = request.query_params.get('folder', '')
        media_root = Path(settings.MEDIA_ROOT).resolve()
        target_dir = (media_root / self._sanitize_folder(folder)) if folder else media_root

        if not str(target_dir).startswith(str(media_root)) or not target_dir.exists():
            return Response({'urls': []})

        files = []
        for path in target_dir.rglob('*'):
            if path.is_file() and path.suffix.lower() in ALLOWED_IMAGE_EXTENSIONS:
                rel = path.relative_to(media_root).as_posix()
                files.append((path.stat().st_mtime, f'{settings.MEDIA_URL}{rel}'))

        files.sort(key=lambda item: item[0], reverse=True)
        return Response({'urls': [url for _, url in files[:100]]})

    def post(self, request):
        upload = request.FILES.get('file')
        if not upload:
            return Response({'detail': 'No file provided.'}, status=status.HTTP_400_BAD_REQUEST)

        if upload.size > MAX_UPLOAD_BYTES:
            return Response(
                {'detail': 'Image must be smaller than 5MB.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ext = Path(upload.name).suffix.lower()
        if ext not in ALLOWED_IMAGE_EXTENSIONS:
            return Response(
                {'detail': 'Unsupported image format. Use JPG, PNG, WebP, or GIF.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        folder = self._sanitize_folder(request.data.get('folder', 'general'))
        filename = f'{int(time.time() * 1000)}-{uuid.uuid4().hex[:8]}{ext}'
        rel_path = f'{folder}/{filename}'
        saved_path = default_storage.save(rel_path, upload)
        url = f'{settings.MEDIA_URL}{saved_path.replace(os.sep, "/")}'
        return Response({'url': url}, status=status.HTTP_201_CREATED)

    def delete(self, request):
        url = request.data.get('url') or request.query_params.get('url') or ''
        marker = settings.MEDIA_URL
        if marker not in url:
            return Response({'status': 'ignored'})

        rel_path = url.split(marker, 1)[1].lstrip('/')
        media_root = Path(settings.MEDIA_ROOT).resolve()
        target_path = (media_root / rel_path).resolve()

        if not str(target_path).startswith(str(media_root)):
            return Response({'detail': 'Invalid path.'}, status=status.HTTP_400_BAD_REQUEST)

        if target_path.exists() and target_path.is_file():
            target_path.unlink()

        return Response({'status': 'deleted'})
