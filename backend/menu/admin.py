from django.contrib import admin

from .models import (
    ActivityLog, Category, ContactMessage, DiningTable, MediaFile, MenuItem, Order, OrderItem,
    Reservation, Restaurant, StaffProfile,
)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ['menu_item', 'name', 'name_am', 'unit_price', 'quantity']


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ['number', 'table_number', 'status', 'total', 'customer_name', 'created_at']
    list_filter = ['status', 'restaurant']
    search_fields = ['table_number', 'customer_name']
    inlines = [OrderItemInline]


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ['name', 'name_am', 'category', 'price', 'availability']
    list_filter = ['category', 'availability']
    search_fields = ['name', 'name_am']


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'name_am', 'display_order', 'status']


@admin.register(DiningTable)
class DiningTableAdmin(admin.ModelAdmin):
    list_display = ['number', 'label', 'seats', 'is_active', 'restaurant']


admin.site.register([Restaurant, StaffProfile, Reservation, ContactMessage, ActivityLog, MediaFile])
