import json
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from menu.models import Category, DiningTable, MenuItem, Restaurant

DEFAULT_FIXTURE = Path(__file__).resolve().parents[2] / 'fixtures' / 'daros_menu.json'


class Command(BaseCommand):
    help = 'Load the restaurant, categories and menu items from a JSON fixture (idempotent).'

    def add_arguments(self, parser):
        parser.add_argument('--file', default=str(DEFAULT_FIXTURE))
        parser.add_argument('--tables', type=int, default=10,
                            help='Create tables 1..N if the restaurant has none (0 to skip).')

    @transaction.atomic
    def handle(self, *args, **opts):
        data = json.loads(Path(opts['file']).read_text(encoding='utf-8'))
        r = data['restaurant']
        restaurant, created = Restaurant.objects.update_or_create(
            slug=r['slug'], defaults={k: v for k, v in r.items() if k != 'slug'}
        )
        self.stdout.write(f"{'Created' if created else 'Updated'} restaurant {restaurant.name}")

        by_key = {}
        for c in data['categories']:
            cat, _ = Category.objects.update_or_create(
                restaurant=restaurant, name=c['name'],
                defaults={'name_am': c.get('name_am', ''), 'image': c.get('image'),
                          'display_order': c.get('display_order', 0)},
            )
            by_key[c['key']] = cat

        count = 0
        for i in data['items']:
            category = by_key[i['category']]
            MenuItem.objects.update_or_create(
                restaurant=restaurant, category=category, name=i['name'],
                defaults={
                    'name_am': i.get('name_am', ''),
                    'description': i.get('description'),
                    'description_am': i.get('description_am'),
                    'image': i.get('image'),
                    'price': i.get('price', 0),
                    'display_order': i.get('display_order', 0),
                },
            )
            count += 1

        if opts['tables'] and not restaurant.tables.exists():
            DiningTable.objects.bulk_create(
                DiningTable(restaurant=restaurant, number=str(n)) for n in range(1, opts['tables'] + 1)
            )
            self.stdout.write(f"Created tables 1–{opts['tables']}")

        self.stdout.write(self.style.SUCCESS(
            f'Seeded {len(by_key)} categories and {count} menu items.'))
