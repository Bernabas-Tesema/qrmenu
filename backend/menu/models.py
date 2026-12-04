import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models


class TimeStampedModel(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Restaurant(TimeStampedModel):
    slug = models.SlugField(max_length=120, unique=True)
    name = models.CharField(max_length=200)
    name_am = models.CharField(max_length=200, blank=True)
    logo = models.CharField(max_length=500, blank=True, null=True)
    banner = models.CharField(max_length=500, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    description_am = models.TextField(blank=True, null=True)
    phone = models.CharField(max_length=50, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    address = models.CharField(max_length=300, blank=True, null=True)
    opening_hours = models.JSONField(blank=True, null=True)
    social_links = models.JSONField(blank=True, null=True)
    google_maps_url = models.URLField(max_length=500, blank=True, null=True)
    welcome_message = models.TextField(blank=True, null=True)
    welcome_message_am = models.TextField(blank=True, null=True)

    def __str__(self):
        return self.name


class StaffProfile(models.Model):
    """Links a Django user to the restaurant they manage."""

    ROLE_CHOICES = [('admin', 'Admin'), ('staff', 'Staff')]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='staff_profile'
    )
    restaurant = models.ForeignKey(
        Restaurant, on_delete=models.CASCADE, related_name='staff', null=True, blank=True
    )
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='admin')
    full_name = models.CharField(max_length=200, blank=True)
    avatar_url = models.CharField(max_length=500, blank=True, null=True)

    def __str__(self):
        return f'{self.user} ({self.role})'


class Category(TimeStampedModel):
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive')]

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='categories')
    name = models.CharField(max_length=150)
    name_am = models.CharField(max_length=150, blank=True)
    image = models.CharField(max_length=500, blank=True, null=True)
    display_order = models.IntegerField(default=0)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')

    class Meta:
        ordering = ['display_order', 'name']
        verbose_name_plural = 'categories'

    def __str__(self):
        return self.name


class MenuItem(TimeStampedModel):
    AVAILABILITY_CHOICES = [('available', 'Available'), ('unavailable', 'Unavailable')]

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='menu_items')
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='items')
    name = models.CharField(max_length=200)
    name_am = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True, null=True)
    description_am = models.TextField(blank=True, null=True)
    image = models.CharField(max_length=500, blank=True, null=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0'))
    availability = models.CharField(
        max_length=12, choices=AVAILABILITY_CHOICES, default='available'
    )
    display_order = models.IntegerField(default=0)

    class Meta:
        ordering = ['display_order', 'name']

    def __str__(self):
        return self.name


class DiningTable(TimeStampedModel):
    """A physical table. Each table gets its own QR code that pre-fills the table number."""

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='tables')
    number = models.CharField(max_length=20)
    label = models.CharField(max_length=100, blank=True)
    seats = models.PositiveSmallIntegerField(default=4)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['number']
        constraints = [
            models.UniqueConstraint(fields=['restaurant', 'number'], name='unique_table_number')
        ]

    def __str__(self):
        return f'Table {self.number}'


class Order(TimeStampedModel):
    STATUS_CHOICES = [
        ('new', 'New'),
        ('preparing', 'Preparing'),
        ('ready', 'Ready'),
        ('served', 'Served'),
        ('paid', 'Paid'),
        ('cancelled', 'Cancelled'),
    ]
    ACTIVE_STATUSES = ('new', 'preparing', 'ready')

    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='orders')
    number = models.PositiveIntegerField(editable=False, default=0)
    table_number = models.CharField(max_length=20)
    customer_name = models.CharField(max_length=120, blank=True)
    note = models.TextField(blank=True, max_length=500)
    language = models.CharField(max_length=2, default='en')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='new')
    total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0'))

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['restaurant', 'status', '-created_at'])]

    def __str__(self):
        return f'Order #{self.number} — table {self.table_number}'


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    menu_item = models.ForeignKey(MenuItem, on_delete=models.SET_NULL, null=True, blank=True)
    # Snapshot of the item at order time so later menu edits don't change history.
    name = models.CharField(max_length=200)
    name_am = models.CharField(max_length=200, blank=True)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    @property
    def subtotal(self) -> Decimal:
        return self.unit_price * self.quantity

    def __str__(self):
        return f'{self.quantity} × {self.name}'


class Reservation(TimeStampedModel):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('cancelled', 'Cancelled'),
        ('completed', 'Completed'),
    ]

    restaurant = models.ForeignKey(
        Restaurant, on_delete=models.CASCADE, related_name='reservations'
    )
    guest_name = models.CharField(max_length=150)
    guest_email = models.EmailField()
    guest_phone = models.CharField(max_length=50)
    party_size = models.PositiveSmallIntegerField()
    reservation_date = models.DateField()
    reservation_time = models.CharField(max_length=20)
    occasion = models.CharField(max_length=100, blank=True, null=True)
    message = models.TextField(blank=True, null=True)
    table_number = models.CharField(max_length=20, blank=True, null=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')

    class Meta:
        ordering = ['-created_at']


class ContactMessage(models.Model):
    STATUS_CHOICES = [('new', 'New'), ('read', 'Read'), ('replied', 'Replied')]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='messages')
    name = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=50, blank=True, null=True)
    subject = models.CharField(max_length=200)
    message = models.TextField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='new')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class ActivityLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    restaurant = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name='activity')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    action = models.CharField(max_length=100)
    entity_type = models.CharField(max_length=50)
    entity_id = models.CharField(max_length=64, blank=True, null=True)
    details = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class MediaFile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    restaurant = models.ForeignKey(
        Restaurant, on_delete=models.CASCADE, related_name='media', null=True, blank=True
    )
    file = models.ImageField(upload_to='uploads/%Y/%m/')
    folder = models.CharField(max_length=50, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
