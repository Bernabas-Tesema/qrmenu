from decimal import Decimal
from rest_framework import serializers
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


class RestaurantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Restaurant
        fields = [
            'id',
            'slug',
            'name',
            'logo',
            'banner',
            'description',
            'phone',
            'email',
            'address',
            'opening_hours',
            'social_links',
            'google_maps_url',
            'welcome_message',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class ProfileSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.UUIDField(source='restaurant.id', allow_null=True, read_only=True)

    class Meta:
        model = Profile
        fields = [
            'id',
            'full_name',
            'email',
            'role',
            'restaurant_id',
            'avatar_url',
            'created_at',
        ]
        read_only_fields = ['id', 'email', 'role', 'restaurant_id', 'created_at']


class CategorySerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        queryset=Restaurant.objects.all(),
        source='restaurant',
    )

    class Meta:
        model = Category
        fields = [
            'id',
            'restaurant_id',
            'name',
            'image',
            'display_order',
            'status',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class MenuItemSerializer(serializers.ModelSerializer):
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        source='category',
    )
    restaurant_id = serializers.PrimaryKeyRelatedField(
        queryset=Restaurant.objects.all(),
        source='restaurant',
    )
    category = CategorySerializer(read_only=True)
    price = serializers.FloatField()

    class Meta:
        model = MenuItem
        fields = [
            'id',
            'category_id',
            'restaurant_id',
            'name',
            'description',
            'image',
            'price',
            'availability',
            'display_order',
            'created_at',
            'updated_at',
            'category',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'category']


class ReservationSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        queryset=Restaurant.objects.all(),
        source='restaurant',
    )

    class Meta:
        model = Reservation
        fields = [
            'id',
            'restaurant_id',
            'guest_name',
            'guest_email',
            'guest_phone',
            'party_size',
            'reservation_date',
            'reservation_time',
            'occasion',
            'message',
            'table_number',
            'status',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class ContactMessageSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        queryset=Restaurant.objects.all(),
        source='restaurant',
    )

    class Meta:
        model = ContactMessage
        fields = [
            'id',
            'restaurant_id',
            'name',
            'email',
            'phone',
            'subject',
            'message',
            'status',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class ActivityLogSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        queryset=Restaurant.objects.all(),
        source='restaurant',
    )
    user_id = serializers.SerializerMethodField()

    class Meta:
        model = ActivityLog
        fields = [
            'id',
            'restaurant_id',
            'user_id',
            'action',
            'entity_type',
            'entity_id',
            'details',
            'created_at',
        ]
        read_only_fields = ['id', 'user_id', 'created_at']

    def get_user_id(self, obj):
        if obj.user and hasattr(obj.user, 'profile'):
            return str(obj.user.profile.id)
        return str(obj.user_id) if obj.user_id else None


class OrderItemSerializer(serializers.ModelSerializer):
    menu_item_id = serializers.UUIDField(required=False, allow_null=True)
    unit_price = serializers.FloatField(required=False)

    class Meta:
        model = OrderItem
        fields = [
            'id',
            'menu_item_id',
            'item_name',
            'unit_price',
            'quantity',
        ]
        read_only_fields = ['id']
        extra_kwargs = {
            'item_name': {'required': False},
        }


class OrderSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        queryset=Restaurant.objects.all(),
        source='restaurant',
    )
    items = OrderItemSerializer(many=True)
    total_amount = serializers.FloatField(read_only=True)

    class Meta:
        model = Order
        fields = [
            'id',
            'restaurant_id',
            'table_number',
            'customer_name',
            'notes',
            'status',
            'total_amount',
            'items',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'total_amount', 'created_at', 'updated_at']

    def validate_table_number(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Table number is required.')
        return cleaned

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError('Order must contain at least one item.')
        return value

    def create(self, validated_data):
        items_data = validated_data.pop('items')
        validated_data['status'] = 'pending'
        order = Order.objects.create(**validated_data)

        total = Decimal('0.00')
        for entry in items_data:
            qty = max(1, int(entry.get('quantity', 1)))
            menu_item = None
            raw_menu_id = entry.get('menu_item_id')
            if raw_menu_id:
                menu_item = MenuItem.objects.filter(id=raw_menu_id).first()

            if menu_item:
                name = menu_item.name
                price = menu_item.price
            else:
                name = (entry.get('item_name') or 'Menu Item').strip()
                price = Decimal(str(entry.get('unit_price', 0)))

            OrderItem.objects.create(
                order=order,
                menu_item=menu_item,
                item_name=name,
                unit_price=price,
                quantity=qty,
            )
            total += price * qty

        order.total_amount = total
        order.save(update_fields=['total_amount'])
        return order
