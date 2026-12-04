from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.test import APITestCase

from .models import Category, DiningTable, MenuItem, Order, Restaurant, StaffProfile


class BaseTest(APITestCase):
    def setUp(self):
        cache.clear()  # reset throttling between tests
        self.restaurant = Restaurant.objects.create(slug='daros-hotel', name='Daros')
        self.other = Restaurant.objects.create(slug='other', name='Other')
        self.cat = Category.objects.create(restaurant=self.restaurant, name='Soup', name_am='ሾርባ')
        self.hidden_cat = Category.objects.create(
            restaurant=self.restaurant, name='Hidden', status='inactive'
        )
        self.soup = MenuItem.objects.create(
            restaurant=self.restaurant, category=self.cat, name='Lentil Soup',
            name_am='የምስር ሾርባ', price=Decimal('280'),
        )
        self.tea = MenuItem.objects.create(
            restaurant=self.restaurant, category=self.cat, name='Tea', price=Decimal('50'),
        )
        self.sold_out = MenuItem.objects.create(
            restaurant=self.restaurant, category=self.cat, name='Fish Soup', price=Decimal('300'),
            availability='unavailable',
        )
        DiningTable.objects.create(restaurant=self.restaurant, number='5')
        DiningTable.objects.create(restaurant=self.restaurant, number='VIP-1')

        User = get_user_model()
        self.admin = User.objects.create_user('admin@daros.et', 'admin@daros.et', 'pw-123456!')
        StaffProfile.objects.create(user=self.admin, restaurant=self.restaurant)
        self.outsider = User.objects.create_user('x@other.et', 'x@other.et', 'pw-123456!')
        StaffProfile.objects.create(user=self.outsider, restaurant=self.other)

    def login(self, user):
        self.client.force_authenticate(user)

    def place(self, **overrides):
        payload = {
            'restaurant_id': str(self.restaurant.id),
            'table_number': '5',
            'items': [
                {'menu_item_id': str(self.soup.id), 'quantity': 2},
                {'menu_item_id': str(self.tea.id), 'quantity': 1},
            ],
        }
        payload.update(overrides)
        return self.client.post('/api/orders/', payload, format='json')


class PublicMenuTests(BaseTest):
    def test_menu_is_public_and_bilingual(self):
        res = self.client.get(f'/api/menu-items/?restaurant={self.restaurant.id}&available=1')
        self.assertEqual(res.status_code, 200)
        names = {i['name']: i for i in res.json()}
        self.assertIn('Lentil Soup', names)
        self.assertNotIn('Fish Soup', names)
        self.assertEqual(names['Lentil Soup']['name_am'], 'የምስር ሾርባ')
        self.assertEqual(names['Lentil Soup']['price'], 280.0)

    def test_inactive_categories_hidden_from_public(self):
        res = self.client.get(f'/api/categories/?restaurant={self.restaurant.id}')
        self.assertEqual([c['name'] for c in res.json()], ['Soup'])

    def test_search_matches_amharic(self):
        res = self.client.get(f'/api/menu-items/?restaurant={self.restaurant.id}&search=ምስር')
        self.assertEqual([i['name'] for i in res.json()], ['Lentil Soup'])

    def test_restaurant_by_slug(self):
        res = self.client.get('/api/restaurants/daros-hotel/')
        self.assertEqual(res.json()['id'], str(self.restaurant.id))

    def test_anonymous_cannot_edit_menu(self):
        res = self.client.patch(f'/api/menu-items/{self.soup.id}/', {'price': 1}, format='json')
        self.assertEqual(res.status_code, 401)


class OrderTests(BaseTest):
    def test_customer_places_order_with_table(self):
        res = self.place(customer_name='Abebe', note='No onion')
        self.assertEqual(res.status_code, 201, res.content)
        body = res.json()
        self.assertEqual(body['table_number'], '5')
        self.assertEqual(body['number'], 1)
        self.assertEqual(body['status'], 'new')
        self.assertEqual(body['total'], 610.0)
        self.assertEqual(len(body['items']), 2)

        # Customer can track by id without logging in
        track = self.client.get(f"/api/orders/{body['id']}/")
        self.assertEqual(track.status_code, 200)

    def test_prices_come_from_database(self):
        res = self.place(items=[
            {'menu_item_id': str(self.tea.id), 'quantity': 2, 'unit_price': 1},
        ])
        self.assertEqual(res.json()['total'], 100.0)

    def test_duplicate_lines_are_merged(self):
        res = self.place(items=[
            {'menu_item_id': str(self.tea.id), 'quantity': 1},
            {'menu_item_id': str(self.tea.id), 'quantity': 2},
        ])
        self.assertEqual(res.json()['items'][0]['quantity'], 3)

    def test_table_is_required_and_must_exist(self):
        self.assertEqual(self.place(table_number='  ').status_code, 400)
        res = self.place(table_number='99')
        self.assertEqual(res.status_code, 400)
        self.assertIn('table_number', res.json())

    def test_table_match_is_case_insensitive(self):
        res = self.place(table_number='vip-1')
        self.assertEqual(res.json()['table_number'], 'VIP-1')

    def test_any_table_allowed_when_none_configured(self):
        DiningTable.objects.all().delete()
        self.assertEqual(self.place(table_number='Garden 3').status_code, 201)

    def test_unavailable_or_foreign_items_rejected(self):
        res = self.place(items=[{'menu_item_id': str(self.sold_out.id), 'quantity': 1}])
        self.assertEqual(res.status_code, 400)
        foreign_cat = Category.objects.create(restaurant=self.other, name='X')
        foreign = MenuItem.objects.create(
            restaurant=self.other, category=foreign_cat, name='X', price=1
        )
        res = self.place(items=[{'menu_item_id': str(foreign.id), 'quantity': 1}])
        self.assertEqual(res.status_code, 400)

    def test_empty_order_rejected(self):
        self.assertEqual(self.place(items=[]).status_code, 400)

    def test_order_numbers_increment(self):
        self.place()
        self.assertEqual(self.place().json()['number'], 2)

    def test_admin_sees_orders_with_table_and_updates_status(self):
        order_id = self.place().json()['id']
        self.assertEqual(self.client.get('/api/orders/').status_code, 401)

        self.login(self.admin)
        res = self.client.get(f'/api/orders/?restaurant={self.restaurant.id}&active=1')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()[0]['table_number'], '5')
        self.assertEqual(res.json()[0]['items'][0]['name'], 'Lentil Soup')

        res = self.client.patch(f'/api/orders/{order_id}/', {'status': 'preparing'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Order.objects.get(pk=order_id).status, 'preparing')

    def test_staff_of_other_restaurant_cannot_see_or_change_orders(self):
        order_id = self.place().json()['id']
        self.login(self.outsider)
        self.assertEqual(self.client.get('/api/orders/').json(), [])
        res = self.client.patch(f'/api/orders/{order_id}/', {'status': 'paid'}, format='json')
        self.assertEqual(res.status_code, 404)

    def test_customer_cannot_change_status(self):
        order_id = self.place().json()['id']
        res = self.client.patch(f'/api/orders/{order_id}/', {'status': 'paid'}, format='json')
        self.assertEqual(res.status_code, 401)


class AdminTests(BaseTest):
    def test_login_returns_token_and_profile(self):
        res = self.client.post(
            '/api/auth/login/', {'email': 'ADMIN@daros.et', 'password': 'pw-123456!'},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['user']['restaurant_id'], str(self.restaurant.id))
        token = res.json()['token']
        me = self.client.get('/api/auth/me/', HTTP_AUTHORIZATION=f'Token {token}')
        self.assertEqual(me.status_code, 200)

    def test_bad_login(self):
        res = self.client.post(
            '/api/auth/login/', {'email': 'admin@daros.et', 'password': 'nope'}, format='json'
        )
        self.assertEqual(res.status_code, 400)

    def test_admin_creates_bilingual_item(self):
        self.login(self.admin)
        res = self.client.post('/api/menu-items/', {
            'restaurant_id': str(self.restaurant.id), 'category_id': str(self.cat.id),
            'name': 'Shiro', 'name_am': 'ሽሮ', 'price': 200,
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()['name_am'], 'ሽሮ')

    def test_outsider_cannot_edit_other_restaurant_menu(self):
        self.login(self.outsider)
        res = self.client.post('/api/menu-items/', {
            'restaurant_id': str(self.restaurant.id), 'category_id': str(self.cat.id),
            'name': 'Hack', 'price': 1,
        }, format='json')
        self.assertEqual(res.status_code, 403)

    def test_tables_crud_and_duplicates(self):
        self.login(self.admin)
        payload = {'restaurant_id': str(self.restaurant.id), 'number': '12'}
        self.assertEqual(self.client.post('/api/tables/', payload, format='json').status_code, 201)
        self.assertEqual(self.client.post('/api/tables/', payload, format='json').status_code, 400)

    def test_dashboard_counts_orders(self):
        self.place()
        self.login(self.admin)
        res = self.client.get(f'/api/dashboard/?restaurant={self.restaurant.id}')
        self.assertEqual(res.json()['newOrders'], 1)
        self.assertEqual(res.json()['revenueToday'], 610.0)

    def test_reservation_flow(self):
        res = self.client.post('/api/reservations/', {
            'restaurant_id': str(self.restaurant.id), 'guest_name': 'Sara',
            'guest_email': 'sara@example.com', 'guest_phone': '0911', 'party_size': 2,
            'reservation_date': '2026-12-24', 'reservation_time': '19:00', 'status': 'confirmed',
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()['status'], 'pending')
        found = self.client.post('/api/reservations/lookup/', {
            'restaurant_id': str(self.restaurant.id), 'email': 'SARA@example.com',
        }, format='json')
        self.assertEqual(len(found.json()), 1)


class MediaTests(BaseTest):
    def _png(self, name='ok.png'):
        import io

        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image

        buf = io.BytesIO()
        Image.new('RGB', (10, 10), 'orange').save(buf, 'PNG')
        return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')

    def test_upload_and_delete(self):
        import shutil
        import tempfile

        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        with self.settings(MEDIA_ROOT=tmp):
            self.login(self.admin)
            res = self.client.post('/api/media/', {'file': self._png(), 'folder': 'uploads'})
            self.assertEqual(res.status_code, 201, res.content)
            url = res.json()['url']
            res = self.client.post('/api/media/delete-by-url/', {'url': url}, format='json')
            self.assertEqual(res.status_code, 204)

    def test_rejects_fake_image(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        self.login(self.admin)
        fake = SimpleUploadedFile('x.png', b'not an image', content_type='image/png')
        res = self.client.post('/api/media/', {'file': fake})
        self.assertEqual(res.status_code, 400)

    def test_anonymous_cannot_upload(self):
        res = self.client.post('/api/media/', {'file': self._png()})
        self.assertEqual(res.status_code, 401)
