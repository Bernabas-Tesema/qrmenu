from django.db import transaction
from rest_framework import serializers

from .models import (
    ActivityLog,
    Category,
    ContactMessage,
    DiningTable,
    MediaFile,
    MenuItem,
    Order,
    OrderItem,
    Reservation,
    Restaurant,
)

MAX_ORDER_LINES = 50
MAX_LINE_QUANTITY = 50


class RestaurantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Restaurant
        fields = [
            'id', 'slug', 'name', 'name_am', 'logo', 'banner', 'description', 'description_am',
            'phone', 'email', 'address', 'opening_hours', 'social_links', 'google_maps_url',
            'welcome_message', 'welcome_message_am', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class CategorySerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        source='restaurant', queryset=Restaurant.objects.all()
    )

    class Meta:
        model = Category
        fields = [
            'id', 'restaurant_id', 'name', 'name_am', 'image', 'display_order', 'status',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class MenuItemSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        source='restaurant', queryset=Restaurant.objects.all()
    )
    category_id = serializers.PrimaryKeyRelatedField(
        source='category', queryset=Category.objects.all()
    )
    category = CategorySerializer(read_only=True)
    price = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)

    class Meta:
        model = MenuItem
        fields = [
            'id', 'restaurant_id', 'category_id', 'category', 'name', 'name_am', 'description',
            'description_am', 'image', 'price', 'availability', 'display_order', 'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate(self, attrs):
        restaurant = attrs.get('restaurant') or getattr(self.instance, 'restaurant', None)
        category = attrs.get('category') or getattr(self.instance, 'category', None)
        if restaurant and category and category.restaurant_id != restaurant.id:
            raise serializers.ValidationError(
                {'category_id': 'Category belongs to a different restaurant.'}
            )
        return attrs


class DiningTableSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        source='restaurant', queryset=Restaurant.objects.all()
    )

    class Meta:
        model = DiningTable
        fields = ['id', 'restaurant_id', 'number', 'label', 'seats', 'is_active', 'created_at']
        read_only_fields = ['id', 'created_at']

    def validate_number(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Table number is required.')
        return value

    def validate(self, attrs):
        restaurant = attrs.get('restaurant') or getattr(self.instance, 'restaurant', None)
        number = attrs.get('number')
        if restaurant and number:
            clash = DiningTable.objects.filter(restaurant=restaurant, number__iexact=number)
            if self.instance:
                clash = clash.exclude(pk=self.instance.pk)
            if clash.exists():
                raise serializers.ValidationError({'number': f'Table {number} already exists.'})
        return attrs


class OrderItemSerializer(serializers.ModelSerializer):
    menu_item_id = serializers.UUIDField(read_only=True)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ['id', 'menu_item_id', 'name', 'name_am', 'unit_price', 'quantity', 'subtotal']


class OrderSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.UUIDField(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'number', 'restaurant_id', 'table_number', 'customer_name', 'note', 'language',
            'status', 'total', 'items', 'created_at', 'updated_at',
        ]
        read_only_fields = fields


class OrderStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = ['status']


class OrderLineInput(serializers.Serializer):
    menu_item_id = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_LINE_QUANTITY)


class OrderCreateSerializer(serializers.Serializer):
    """Customer-facing order placement. Prices always come from the database."""

    restaurant_id = serializers.PrimaryKeyRelatedField(queryset=Restaurant.objects.all())
    table_number = serializers.CharField(max_length=20)
    customer_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    note = serializers.CharField(max_length=500, required=False, allow_blank=True)
    language = serializers.ChoiceField(choices=['en', 'am'], required=False, default='en')
    items = OrderLineInput(many=True)

    def validate_table_number(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Please enter your table number.')
        return value

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError('Your order is empty.')
        if len(value) > MAX_ORDER_LINES:
            raise serializers.ValidationError('Too many different items in one order.')
        return value

    def validate(self, attrs):
        restaurant = attrs['restaurant_id']

        tables = DiningTable.objects.filter(restaurant=restaurant, is_active=True)
        if tables.exists():
            match = tables.filter(number__iexact=attrs['table_number']).first()
            if not match:
                raise serializers.ValidationError(
                    {'table_number': f"Table {attrs['table_number']} does not exist."}
                )
            attrs['table_number'] = match.number

        # Merge duplicate lines and resolve menu items.
        quantities: dict = {}
        for line in attrs['items']:
            key = line['menu_item_id']
            quantities[key] = quantities.get(key, 0) + line['quantity']

        menu_items = {
            mi.id: mi
            for mi in MenuItem.objects.filter(restaurant=restaurant, id__in=quantities.keys())
        }
        resolved = []
        for item_id, qty in quantities.items():
            mi = menu_items.get(item_id)
            if mi is None:
                raise serializers.ValidationError({'items': 'One of the items no longer exists.'})
            if mi.availability != 'available':
                raise serializers.ValidationError({'items': f'{mi.name} is currently unavailable.'})
            if qty > MAX_LINE_QUANTITY:
                raise serializers.ValidationError({'items': f'Too many of {mi.name}.'})
            resolved.append((mi, qty))
        attrs['resolved_items'] = resolved
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        # Lock the restaurant row so order numbers stay sequential under concurrency.
        restaurant = Restaurant.objects.select_for_update().get(pk=validated_data['restaurant_id'].pk)
        last = Order.objects.filter(restaurant=restaurant).order_by('-number').first()
        order = Order.objects.create(
            restaurant=restaurant,
            number=(last.number + 1) if last else 1,
            table_number=validated_data['table_number'],
            customer_name=validated_data.get('customer_name', '').strip(),
            note=validated_data.get('note', '').strip(),
            language=validated_data.get('language', 'en'),
        )
        total = 0
        lines = []
        for mi, qty in validated_data['resolved_items']:
            lines.append(
                OrderItem(
                    order=order, menu_item=mi, name=mi.name, name_am=mi.name_am,
                    unit_price=mi.price, quantity=qty,
                )
            )
            total += mi.price * qty
        OrderItem.objects.bulk_create(lines)
        order.total = total
        order.save(update_fields=['total'])
        return order


class ReservationSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        source='restaurant', queryset=Restaurant.objects.all()
    )

    class Meta:
        model = Reservation
        fields = [
            'id', 'restaurant_id', 'guest_name', 'guest_email', 'guest_phone', 'party_size',
            'reservation_date', 'reservation_time', 'occasion', 'message', 'table_number',
            'status', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class ReservationCreateSerializer(ReservationSerializer):
    party_size = serializers.IntegerField(min_value=1, max_value=50)

    class Meta(ReservationSerializer.Meta):
        read_only_fields = ['id', 'created_at', 'updated_at', 'status', 'table_number']


class ContactMessageSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.PrimaryKeyRelatedField(
        source='restaurant', queryset=Restaurant.objects.all()
    )

    class Meta:
        model = ContactMessage
        fields = [
            'id', 'restaurant_id', 'name', 'email', 'phone', 'subject', 'message', 'status',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class ActivityLogSerializer(serializers.ModelSerializer):
    restaurant_id = serializers.UUIDField(read_only=True)
    user_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = ActivityLog
        fields = [
            'id', 'restaurant_id', 'user_id', 'action', 'entity_type', 'entity_id', 'details',
            'created_at',
        ]
        read_only_fields = fields


class MediaFileSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = MediaFile
        fields = ['id', 'url', 'folder', 'created_at']

    def get_url(self, obj):
        request = self.context.get('request')
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url
