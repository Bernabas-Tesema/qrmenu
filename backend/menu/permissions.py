from rest_framework.permissions import SAFE_METHODS, BasePermission


def is_restaurant_staff(user) -> bool:
    if not user or not user.is_authenticated:
        return False
    return user.is_superuser or hasattr(user, 'staff_profile')


def managed_restaurant_ids(user):
    """Restaurant ids a staff user may manage. None means "all" (superuser)."""
    if user.is_superuser:
        return None
    profile = getattr(user, 'staff_profile', None)
    if profile and profile.restaurant_id:
        return [profile.restaurant_id]
    return []


def can_manage_restaurant(user, restaurant_id) -> bool:
    if not is_restaurant_staff(user):
        return False
    ids = managed_restaurant_ids(user)
    return ids is None or restaurant_id in ids


class IsStaff(BasePermission):
    def has_permission(self, request, view):
        return is_restaurant_staff(request.user)


class IsStaffOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or is_restaurant_staff(request.user)
