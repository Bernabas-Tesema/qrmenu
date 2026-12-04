from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register('restaurants', views.RestaurantViewSet, basename='restaurant')
router.register('categories', views.CategoryViewSet, basename='category')
router.register('menu-items', views.MenuItemViewSet, basename='menuitem')
router.register('tables', views.DiningTableViewSet, basename='table')
router.register('orders', views.OrderViewSet, basename='order')
router.register('reservations', views.ReservationViewSet, basename='reservation')
router.register('contact-messages', views.ContactMessageViewSet, basename='contactmessage')
router.register('activity', views.ActivityLogViewSet, basename='activity')
router.register('media', views.MediaFileViewSet, basename='media')

urlpatterns = [
    path('health/', views.health),
    path('dashboard/', views.dashboard),
    path('auth/login/', views.login_view),
    path('auth/logout/', views.logout_view),
    path('auth/me/', views.me_view),
    path('', include(router.urls)),
]
