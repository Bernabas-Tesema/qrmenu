from django.contrib import admin
from django.db.models import Count

from .models import (
    ActivityLog,
    Category,
    ContactMessage,
    MenuItem,
    Order,
    OrderItem,
    Profile,
    Reservation,
    Restaurant,
)

admin.site.site_header = 'Moon Light Bar & Restaurant Admin'
admin.site.site_title = 'Moon Light QR Menu'
admin.site.index_title = 'Restaurant & Order Management'


@admin.register(Restaurant)
class RestaurantAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'phone', 'email', 'address', 'updated_at')
    search_fields = ('name', 'slug', 'phone', 'email', 'address')
    readonly_fields = ('id', 'created_at', 'updated_at')


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('email', 'full_name', 'role', 'restaurant', 'user', 'created_at')
    list_filter = ('role', 'restaurant')
    search_fields = ('email', 'full_name', 'user__username', 'user__email')
    autocomplete_fields = ('user', 'restaurant')
    readonly_fields = ('id', 'created_at')


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'restaurant', 'display_order', 'status', 'item_count', 'created_at')
    list_editable = ('display_order', 'status')
    list_filter = ('status', 'restaurant')
    search_fields = ('name',)
    ordering = ('display_order', 'name')
    readonly_fields = ('id', 'created_at')

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_item_count=Count('items'))

    @admin.display(description='Items', ordering='_item_count')
    def item_count(self, obj):
        return obj._item_count


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'restaurant', 'price', 'availability', 'display_order')
    list_editable = ('price', 'availability', 'display_order')
    list_filter = ('availability', 'category', 'restaurant')
    search_fields = ('name', 'description', 'category__name')
    autocomplete_fields = ('category', 'restaurant')
    ordering = ('category__display_order', 'display_order', 'name')
    readonly_fields = ('id', 'created_at', 'updated_at')


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    autocomplete_fields = ('menu_item',)
    fields = ('menu_item', 'item_name', 'unit_price', 'quantity')


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        'short_id',
        'table_number',
        'customer_name',
        'status',
        'total_amount',
        'restaurant',
        'created_at',
    )
    list_editable = ('status',)
    list_filter = ('status', 'restaurant', 'created_at')
    search_fields = ('id', 'table_number', 'customer_name', 'notes')
    inlines = [OrderItemInline]
    readonly_fields = ('id', 'total_amount', 'created_at', 'updated_at')
    actions = ('mark_preparing', 'mark_ready', 'mark_completed')

    @admin.display(description='Order #')
    def short_id(self, obj):
        return f'#{str(obj.id)[:8]}'

    @admin.action(description='Mark selected orders as Preparing')
    def mark_preparing(self, request, queryset):
        queryset.update(status='preparing')

    @admin.action(description='Mark selected orders as Ready')
    def mark_ready(self, request, queryset):
        queryset.update(status='ready')

    @admin.action(description='Mark selected orders as Completed')
    def mark_completed(self, request, queryset):
        queryset.update(status='completed')


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = (
        'guest_name',
        'guest_phone',
        'party_size',
        'reservation_date',
        'reservation_time',
        'table_number',
        'status',
        'created_at',
    )
    list_editable = ('status', 'table_number')
    list_filter = ('status', 'reservation_date', 'restaurant')
    search_fields = ('guest_name', 'guest_email', 'guest_phone', 'table_number', 'occasion')
    readonly_fields = ('id', 'created_at', 'updated_at')


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ('subject', 'name', 'email', 'phone', 'status', 'created_at')
    list_editable = ('status',)
    list_filter = ('status', 'restaurant', 'created_at')
    search_fields = ('subject', 'name', 'email', 'message')
    readonly_fields = ('id', 'created_at')


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display = ('action', 'entity_type', 'entity_id', 'user', 'restaurant', 'created_at')
    list_filter = ('action', 'entity_type', 'restaurant')
    search_fields = ('action', 'entity_type', 'details')
    readonly_fields = ('id', 'created_at')
