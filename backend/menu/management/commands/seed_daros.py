import json
import os
import uuid
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from menu.models import Category, MenuItem, Profile, Restaurant

User = get_user_model()


def stable_uuid(raw_id: str) -> uuid.UUID:
    try:
        return uuid.UUID(str(raw_id))
    except ValueError:
        return uuid.uuid5(uuid.NAMESPACE_DNS, f'daros-qrmenu:{raw_id}')


class Command(BaseCommand):
    help = 'Seed Daros Hotel restaurant, menu categories, menu items, and default admin user.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--admin-email',
            default=os.getenv('DJANGO_ADMIN_EMAIL', 'admin@daroshotel.et'),
            help='Admin user email (default: admin@daroshotel.et)',
        )
        parser.add_argument(
            '--admin-password',
            default=os.getenv('DJANGO_ADMIN_PASSWORD', 'admin123456'),
            help='Admin user password (default: admin123456)',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        seed_path = Path(__file__).resolve().parent.parent.parent / 'seed_data.json'
        if not seed_path.exists():
            self.stderr.write(self.style.ERROR(f'Seed file not found: {seed_path}'))
            return

        payload = json.loads(seed_path.read_text(encoding='utf-8'))
        r_data = payload['restaurant']
        restaurant_id = stable_uuid(r_data['id'])

        restaurant, _ = Restaurant.objects.update_or_create(
            id=restaurant_id,
            defaults={
                'slug': r_data['slug'],
                'name': r_data['name'],
                'logo': r_data.get('logo'),
                'banner': r_data.get('banner'),
                'description': r_data.get('description'),
                'phone': r_data.get('phone'),
                'email': r_data.get('email'),
                'address': r_data.get('address'),
                'opening_hours': r_data.get('opening_hours') or {},
                'social_links': r_data.get('social_links') or {},
                'google_maps_url': r_data.get('google_maps_url'),
                'welcome_message': r_data.get('welcome_message'),
            },
        )

        category_map = {}
        for cat in payload['categories']:
            cat_uuid = stable_uuid(cat['id'])
            obj, _ = Category.objects.update_or_create(
                id=cat_uuid,
                defaults={
                    'restaurant': restaurant,
                    'name': cat['name'],
                    'image': cat.get('image'),
                    'display_order': cat.get('display_order', 0),
                    'status': cat.get('status', 'active'),
                },
            )
            category_map[cat['id']] = obj

        for item in payload['menu_items']:
            item_uuid = stable_uuid(item['id'])
            category_obj = category_map.get(item['category_id'])
            if not category_obj:
                continue
            MenuItem.objects.update_or_create(
                id=item_uuid,
                defaults={
                    'category': category_obj,
                    'restaurant': restaurant,
                    'name': item['name'],
                    'description': item.get('description'),
                    'image': item.get('image'),
                    'price': item.get('price', 0),
                    'availability': item.get('availability', 'available'),
                    'display_order': item.get('display_order', 0),
                },
            )

        admin_email = options['admin_email'].strip().lower()
        admin_password = options['admin_password']
        user, created = User.objects.get_or_create(
            email__iexact=admin_email,
            defaults={
                'username': admin_email,
                'email': admin_email,
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created:
            user.set_password(admin_password)
            user.save()
        else:
            user.is_staff = True
            user.is_superuser = True
            user.save(update_fields=['is_staff', 'is_superuser'])

        Profile.objects.update_or_create(
            user=user,
            defaults={
                'full_name': 'Daros Admin',
                'email': admin_email,
                'role': 'admin',
                'restaurant': restaurant,
            },
        )

        self.stdout.write(
            self.style.SUCCESS(
                f'Seeded {restaurant.name}: {len(category_map)} categories, '
                f'{len(payload["menu_items"])} menu items. Admin: {admin_email}'
            )
        )
