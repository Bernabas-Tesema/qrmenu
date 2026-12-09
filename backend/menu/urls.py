from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    ActivityLogViewSet,
    CategoryViewSet,
    ContactMessageViewSet,
    DashboardStatsView,
    LoginView,
    MeView,
    MediaView,
    MenuItemViewSet,
    OrderViewSet,
    ReservationViewSet,
    RestaurantBySlugView,
    RestaurantDetailView,
)

router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'menu-items', MenuItemViewSet, basename='menu-item')
router.register(r'orders', OrderViewSet, basename='order')
router.register(r'reservations', ReservationViewSet, basename='reservation')
router.register(r'contact-messages', ContactMessageViewSet, basename='contact-message')
router.register(r'activity-logs', ActivityLogViewSet, basename='activity-log')

urlpatterns = [
    path('auth/login/', LoginView.as_view(), name='auth-login'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='auth-refresh'),
    path('auth/me/', MeView.as_view(), name='auth-me'),
    path('restaurants/slug/<slug:slug>/', RestaurantBySlugView.as_view(), name='restaurant-by-slug'),
    path('restaurants/<uuid:pk>/', RestaurantDetailView.as_view(), name='restaurant-detail'),
    path('dashboard/stats/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path('media/', MediaView.as_view(), name='media'),
    path('', include(router.urls)),
]
