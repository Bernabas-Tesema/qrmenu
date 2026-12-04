import uuid

from django.contrib.auth import authenticate, get_user_model
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from django import forms
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle

from .models import (
    ActivityLog,
    Category,
    ContactMessage,
    DiningTable,
    MediaFile,
    MenuItem,
    Order,
    Reservation,
    Restaurant,
    StaffProfile,
)
from .permissions import (
    IsStaff,
    IsStaffOrReadOnly,
    can_manage_restaurant,
    is_restaurant_staff,
    managed_restaurant_ids,
)
from .serializers import (
    ActivityLogSerializer,
    CategorySerializer,
    ContactMessageSerializer,
    DiningTableSerializer,
    MediaFileSerializer,
    MenuItemSerializer,
    OrderCreateSerializer,
    OrderSerializer,
    OrderStatusSerializer,
    ReservationCreateSerializer,
    ReservationSerializer,
    RestaurantSerializer,
)

ALLOWED_IMAGE_TYPES = {'image/jpeg', 'image/png', 'image/webp', 'image/gif'}


def parse_uuid(value):
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError):
        return None


def log_activity(request, restaurant_id, action_name, entity_type, entity_id=None, details=None):
    ActivityLog.objects.create(
        restaurant_id=restaurant_id,
        user=request.user if request.user.is_authenticated else None,
        action=action_name,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id else None,
        details=details,
    )


class RestaurantScopedMixin:
    """Filters by ?restaurant=<id> and limits staff writes to restaurants they manage."""

    def scope_queryset(self, qs):
        restaurant = self.request.query_params.get('restaurant')
        if restaurant:
            rid = parse_uuid(restaurant)
            if rid is None:
                return qs.none()
            qs = qs.filter(restaurant_id=rid)
        user = self.request.user
        if is_restaurant_staff(user):
            ids = managed_restaurant_ids(user)
            if ids is not None:
                qs = qs.filter(restaurant_id__in=ids)
        return qs

    def check_restaurant(self, restaurant):
        if not can_manage_restaurant(self.request.user, restaurant.id):
            raise PermissionDenied('You cannot manage this restaurant.')

    def perform_create(self, serializer):
        self.check_restaurant(serializer.validated_data['restaurant'])
        instance = serializer.save()
        log_activity(self.request, instance.restaurant_id, 'created', self.entity_type,
                     instance.pk, str(instance))

    def perform_update(self, serializer):
        self.check_restaurant(serializer.instance.restaurant)
        if 'restaurant' in serializer.validated_data:
            self.check_restaurant(serializer.validated_data['restaurant'])
        instance = serializer.save()
        log_activity(self.request, instance.restaurant_id, 'updated', self.entity_type,
                     instance.pk, str(instance))

    def perform_destroy(self, instance):
        self.check_restaurant(instance.restaurant)
        log_activity(self.request, instance.restaurant_id, 'deleted', self.entity_type,
                     instance.pk, str(instance))
        instance.delete()


# ─── Restaurant ──────────────────────────────────────────────────────


class RestaurantViewSet(
    mixins.RetrieveModelMixin, mixins.UpdateModelMixin, mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """GET /restaurants/<id-or-slug>/ is public; updates need staff access."""

    serializer_class = RestaurantSerializer
    permission_classes = [IsStaffOrReadOnly]
    queryset = Restaurant.objects.all()

    def get_object(self):
        key = self.kwargs['pk']
        rid = parse_uuid(key)
        obj = get_object_or_404(Restaurant, pk=rid) if rid else get_object_or_404(
            Restaurant, slug=key
        )
        self.check_object_permissions(self.request, obj)
        return obj

    def perform_update(self, serializer):
        if not can_manage_restaurant(self.request.user, serializer.instance.id):
            raise PermissionDenied('You cannot manage this restaurant.')
        instance = serializer.save()
        log_activity(self.request, instance.id, 'updated', 'restaurant', instance.id, instance.name)


# ─── Menu ────────────────────────────────────────────────────────────


class CategoryViewSet(RestaurantScopedMixin, viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsStaffOrReadOnly]
    entity_type = 'category'

    def get_queryset(self):
        qs = self.scope_queryset(Category.objects.all())
        params = self.request.query_params
        if params.get('active') == '1' or not is_restaurant_staff(self.request.user):
            qs = qs.filter(status='active')
        return qs

    @action(detail=False, methods=['post'], permission_classes=[IsStaff])
    def reorder(self, request):
        items = request.data.get('items') or []
        for entry in items:
            cat = Category.objects.filter(pk=parse_uuid(entry.get('id'))).first()
            if cat is None:
                continue
            self.check_restaurant(cat.restaurant)
            cat.display_order = int(entry.get('display_order', 0))
            cat.save(update_fields=['display_order', 'updated_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)


class MenuItemViewSet(RestaurantScopedMixin, viewsets.ModelViewSet):
    serializer_class = MenuItemSerializer
    permission_classes = [IsStaffOrReadOnly]
    entity_type = 'menu_item'

    def get_queryset(self):
        qs = self.scope_queryset(MenuItem.objects.select_related('category'))
        params = self.request.query_params
        if not is_restaurant_staff(self.request.user):
            qs = qs.filter(category__status='active')
        if params.get('category'):
            qs = qs.filter(category_id=parse_uuid(params['category']))
        if params.get('exclude'):
            qs = qs.exclude(pk=parse_uuid(params['exclude']))
        if params.get('available') == '1':
            qs = qs.filter(availability='available')
        search = params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search) | Q(name_am__icontains=search)
                | Q(description__icontains=search) | Q(description_am__icontains=search)
                | Q(category__name__icontains=search) | Q(category__name_am__icontains=search)
            )
        limit = params.get('limit')
        if self.action == 'list' and limit and limit.isdigit():
            qs = qs[: int(limit)]
        return qs


class DiningTableViewSet(RestaurantScopedMixin, viewsets.ModelViewSet):
    serializer_class = DiningTableSerializer
    permission_classes = [IsStaffOrReadOnly]
    entity_type = 'table'

    def get_queryset(self):
        qs = self.scope_queryset(DiningTable.objects.all())
        if not is_restaurant_staff(self.request.user):
            qs = qs.filter(is_active=True)
        return qs


# ─── Orders ──────────────────────────────────────────────────────────


class OrderViewSet(
    mixins.CreateModelMixin, mixins.RetrieveModelMixin, mixins.ListModelMixin,
    mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet,
):
    """
    POST   /orders/        — anyone (customer places an order)
    GET    /orders/<id>/   — anyone holding the order id (customer tracks status)
    GET    /orders/        — staff only, ?restaurant=&status=&active=1&since=
    PATCH  /orders/<id>/   — staff only, {"status": "..."}
    DELETE /orders/<id>/   — staff only
    """

    queryset = Order.objects.prefetch_related('items')

    def get_permissions(self):
        if self.action in ('create', 'retrieve'):
            return [AllowAny()]
        return [IsStaff()]

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'orders'
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_serializer_class(self):
        if self.action == 'create':
            return OrderCreateSerializer
        if self.action in ('update', 'partial_update'):
            return OrderStatusSerializer
        return OrderSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action == 'retrieve':
            return qs
        user = self.request.user
        ids = managed_restaurant_ids(user)
        if ids is not None:
            qs = qs.filter(restaurant_id__in=ids)
        params = self.request.query_params
        if params.get('restaurant'):
            qs = qs.filter(restaurant_id=parse_uuid(params['restaurant']))
        if params.get('status'):
            qs = qs.filter(status__in=params['status'].split(','))
        if params.get('active') == '1':
            qs = qs.filter(status__in=Order.ACTIVE_STATUSES)
        if params.get('table'):
            qs = qs.filter(table_number__iexact=params['table'])
        if params.get('since'):
            since = parse_datetime(params['since'])
            if since:
                qs = qs.filter(updated_at__gt=since)
        if params.get('today') == '1':
            start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
            qs = qs.filter(created_at__gte=start)
        return qs[:300] if self.action == 'list' else qs

    def create(self, request, *args, **kwargs):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        order = Order.objects.prefetch_related('items').get(pk=order.pk)
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        order = self.get_object()
        if not can_manage_restaurant(request.user, order.restaurant_id):
            raise PermissionDenied('You cannot manage this restaurant.')
        serializer = OrderStatusSerializer(order, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_activity(request, order.restaurant_id, f'order {order.status}', 'order', order.pk,
                     f'Order #{order.number} · table {order.table_number}')
        order = Order.objects.prefetch_related('items').get(pk=order.pk)
        return Response(OrderSerializer(order).data)

    def perform_destroy(self, instance):
        if not can_manage_restaurant(self.request.user, instance.restaurant_id):
            raise PermissionDenied('You cannot manage this restaurant.')
        instance.delete()


# ─── Reservations ────────────────────────────────────────────────────


class ReservationViewSet(RestaurantScopedMixin, viewsets.ModelViewSet):
    entity_type = 'reservation'

    def get_permissions(self):
        if self.action in ('create', 'lookup'):
            return [AllowAny()]
        return [IsStaff()]

    def get_serializer_class(self):
        return ReservationCreateSerializer if self.action == 'create' else ReservationSerializer

    def get_queryset(self):
        qs = self.scope_queryset(Reservation.objects.all())
        if self.request.query_params.get('status'):
            qs = qs.filter(status=self.request.query_params['status'])
        return qs

    def perform_create(self, serializer):
        # Public endpoint: no staff check, no activity log user.
        serializer.save(status='pending')

    @action(detail=False, methods=['post'])
    def lookup(self, request):
        rid = parse_uuid(request.data.get('restaurant_id'))
        email = (request.data.get('email') or '').strip()
        if not rid or not email:
            raise ValidationError('restaurant_id and email are required.')
        qs = Reservation.objects.filter(restaurant_id=rid, guest_email__iexact=email)[:20]
        return Response(ReservationSerializer(qs, many=True).data)


class ContactMessageViewSet(RestaurantScopedMixin, viewsets.ModelViewSet):
    serializer_class = ContactMessageSerializer
    entity_type = 'message'

    def get_permissions(self):
        if self.action == 'create':
            return [AllowAny()]
        return [IsStaff()]

    def get_queryset(self):
        return self.scope_queryset(ContactMessage.objects.all())

    def perform_create(self, serializer):
        serializer.save(status='new')


class ActivityLogViewSet(RestaurantScopedMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = ActivityLogSerializer
    permission_classes = [IsStaff]

    def get_queryset(self):
        qs = self.scope_queryset(ActivityLog.objects.all())
        limit = self.request.query_params.get('limit', '20')
        if self.action != 'list':
            return qs
        return qs[: int(limit) if limit.isdigit() else 20]


# ─── Media ───────────────────────────────────────────────────────────


class MediaFileViewSet(
    mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = MediaFileSerializer
    permission_classes = [IsStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = MediaFile.objects.all()
        ids = managed_restaurant_ids(self.request.user)
        if ids is not None:
            qs = qs.filter(Q(restaurant_id__in=ids) | Q(restaurant__isnull=True))
        folder = self.request.query_params.get('folder')
        if folder:
            qs = qs.filter(folder=folder)
        return qs[:200] if self.action == 'list' else qs

    def create(self, request, *args, **kwargs):
        from django.conf import settings

        upload = request.FILES.get('file')
        if upload is None:
            raise ValidationError({'file': 'No file uploaded.'})
        if upload.size > settings.MAX_IMAGE_UPLOAD_SIZE:
            raise ValidationError({'file': 'Image must be under 5MB.'})
        if upload.content_type not in ALLOWED_IMAGE_TYPES:
            raise ValidationError({'file': 'Use a JPG, PNG, WebP or GIF image.'})

        restaurant = None
        ids = managed_restaurant_ids(request.user)
        if ids:
            restaurant = Restaurant.objects.filter(pk=ids[0]).first()
        try:
            # forms.ImageField opens the file with Pillow to make sure it is a real image
            forms.ImageField().clean(upload)
        except forms.ValidationError as exc:
            raise ValidationError({'file': 'The file is not a valid image.'}) from exc
        upload.seek(0)
        media = MediaFile(restaurant=restaurant, folder=(request.data.get('folder') or '')[:50])
        media.file = upload
        media.save()
        return Response(MediaFileSerializer(media, context={'request': request}).data,
                        status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        instance.file.delete(save=False)
        instance.delete()

    @action(detail=False, methods=['post'], url_path='delete-by-url')
    def delete_by_url(self, request):
        url = request.data.get('url') or ''
        for media in self.get_queryset():
            if url.endswith(media.file.url):
                self.perform_destroy(media)
                return Response(status=status.HTTP_204_NO_CONTENT)
        return Response(status=status.HTTP_404_NOT_FOUND)


# ─── Dashboard ───────────────────────────────────────────────────────


@api_view(['GET'])
@permission_classes([IsStaff])
def dashboard(request):
    rid = parse_uuid(request.query_params.get('restaurant'))
    if rid is None or not can_manage_restaurant(request.user, rid):
        raise PermissionDenied('You cannot view this restaurant.')

    items = MenuItem.objects.filter(restaurant_id=rid)
    start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    today_orders = Order.objects.filter(restaurant_id=rid, created_at__gte=start)
    today = today_orders.exclude(status='cancelled').aggregate(revenue=Sum('total'), n=Count('id'))

    return Response({
        'totalCategories': Category.objects.filter(restaurant_id=rid).count(),
        'totalMenuItems': items.count(),
        'availableItems': items.filter(availability='available').count(),
        'unavailableItems': items.filter(availability='unavailable').count(),
        'pendingReservations': Reservation.objects.filter(
            restaurant_id=rid, status='pending'
        ).count(),
        'newOrders': Order.objects.filter(restaurant_id=rid, status='new').count(),
        'activeOrders': Order.objects.filter(
            restaurant_id=rid, status__in=Order.ACTIVE_STATUSES
        ).count(),
        'ordersToday': today['n'] or 0,
        'revenueToday': float(today['revenue'] or 0),
        'totalTables': DiningTable.objects.filter(restaurant_id=rid, is_active=True).count(),
    })


# ─── Auth ────────────────────────────────────────────────────────────


def serialize_user(user):
    profile = getattr(user, 'staff_profile', None)
    restaurant_id = profile.restaurant_id if profile else None
    if restaurant_id is None and user.is_superuser:
        first = Restaurant.objects.order_by('created_at').first()
        restaurant_id = first.id if first else None
    return {
        'id': str(user.pk),
        'email': user.email or user.username,
        'full_name': (profile.full_name if profile and profile.full_name else
                      user.get_full_name() or None),
        'role': profile.role if profile else 'admin',
        'restaurant_id': str(restaurant_id) if restaurant_id else None,
        'avatar_url': profile.avatar_url if profile else None,
        'created_at': user.date_joined.isoformat(),
    }


class LoginThrottle(AnonRateThrottle):
    scope = 'login'


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login_view(request):
    email = (request.data.get('email') or '').strip()
    password = request.data.get('password') or ''
    user_model = get_user_model()
    match = user_model.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).first()
    user = authenticate(request, username=match.username, password=password) if match else None
    if user is None or not is_restaurant_staff(user):
        return Response({'detail': 'Invalid email or password.'},
                        status=status.HTTP_400_BAD_REQUEST)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key, 'user': serialize_user(user)})


@api_view(['POST'])
@permission_classes([IsStaff])
def logout_view(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET', 'PATCH'])
@permission_classes([IsStaff])
def me_view(request):
    user = request.user
    if request.method == 'PATCH':
        profile, _ = StaffProfile.objects.get_or_create(user=user)
        if 'full_name' in request.data:
            profile.full_name = (request.data.get('full_name') or '')[:200]
        if 'avatar_url' in request.data:
            profile.avatar_url = request.data.get('avatar_url') or None
        profile.save()
        user.refresh_from_db()
    return Response(serialize_user(user))


@api_view(['GET'])
@permission_classes([AllowAny])
def health(request):
    return Response({'status': 'ok'})
