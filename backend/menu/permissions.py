from rest_framework.permissions import BasePermission


class IsRestaurantAdminOrStaff(BasePermission):
    """Allow access to authenticated users with admin/staff role or superuser."""

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.is_staff:
            return True
        profile = getattr(user, 'profile', None)
        return bool(profile and profile.role in ('admin', 'staff'))
