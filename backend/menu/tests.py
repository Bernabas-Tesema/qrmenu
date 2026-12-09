import io
import json
from pathlib import Path
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Category, MenuItem, Restaurant


class MenuBackendAPITests(APITestCase):
    def setUp(self):
        from django.core.management import call_command
        call_command('seed_daros', admin_email='admin@daroshotel.et', admin_password='testpassword123')
        self.restaurant = Restaurant.objects.get(slug='daros-hotel')

    def _auth_admin(self):
        res = self.client.post(
            '/api/auth/login/',
            {'email': 'admin@daroshotel.et', 'password': 'testpassword123'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_public_restaurant_categories_and_items(self):
        r_res = self.client.get('/api/restaurants/slug/daros-hotel/')
        self.assertEqual(r_res.status_code, status.HTTP_200_OK)
        self.assertEqual(r_res.data['name'], 'Moon Light Bar & Restaurant')

        c_res = self.client.get(f'/api/categories/?restaurant_id={self.restaurant.id}&active_only=true')
        self.assertEqual(c_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(c_res.data), 19)

        m_res = self.client.get(f'/api/menu-items/?restaurant_id={self.restaurant.id}&available_only=true')
        self.assertEqual(m_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(m_res.data), 176)
        self.assertIsInstance(m_res.data[0]['price'], (int, float))
        self.assertIn('category', m_res.data[0])

    def test_admin_auth_and_crud(self):
        # Unauthenticated write should fail
        unauth = self.client.post(
            '/api/categories/',
            {'restaurant_id': str(self.restaurant.id), 'name': 'Test Cat'},
            format='json',
        )
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        login_data = self._auth_admin()
        self.assertEqual(login_data['user']['role'], 'admin')

        me_res = self.client.get('/api/auth/me/')
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)

        # Create category
        cat_res = self.client.post(
            '/api/categories/',
            {
                'restaurant_id': str(self.restaurant.id),
                'name': 'Chef Specials',
                'display_order': 99,
                'status': 'active',
            },
            format='json',
        )
        self.assertEqual(cat_res.status_code, status.HTTP_201_CREATED)
        cat_id = cat_res.data['id']

        # Create menu item
        item_res = self.client.post(
            '/api/menu-items/',
            {
                'restaurant_id': str(self.restaurant.id),
                'category_id': cat_id,
                'name': 'Special Tibs',
                'description': 'Sizzling beef',
                'price': 850.5,
                'availability': 'available',
                'display_order': 1,
            },
            format='json',
        )
        self.assertEqual(item_res.status_code, status.HTTP_201_CREATED)
        item_id = item_res.data['id']

        # Search
        search_res = self.client.get(
            f'/api/menu-items/?restaurant_id={self.restaurant.id}&available_only=true&q=Special%20Tibs'
        )
        self.assertEqual(search_res.status_code, status.HTTP_200_OK)
        self.assertTrue(any(i['id'] == item_id for i in search_res.data))

        # Dashboard stats
        stats_res = self.client.get(f'/api/dashboard/stats/?restaurant_id={self.restaurant.id}')
        self.assertEqual(stats_res.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_res.data['totalCategories'], 20)
        self.assertEqual(stats_res.data['totalMenuItems'], 177)

    def test_reservations_and_contact_messages(self):
        # Public reservation create
        res = self.client.post(
            '/api/reservations/',
            {
                'restaurant_id': str(self.restaurant.id),
                'guest_name': 'Abebe Bikila',
                'guest_email': 'abebe@example.com',
                'guest_phone': '+251911000000',
                'party_size': 4,
                'reservation_date': '2026-12-20',
                'reservation_time': '19:00',
                'occasion': 'Dinner',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        res_id = res.data['id']

        # Public lookup
        lookup = self.client.get(
            f'/api/reservations/lookup/?restaurant_id={self.restaurant.id}&email=abebe@example.com'
        )
        self.assertEqual(lookup.status_code, status.HTTP_200_OK)
        self.assertEqual(len(lookup.data), 1)

        # Public contact message
        msg_res = self.client.post(
            '/api/contact-messages/',
            {
                'restaurant_id': str(self.restaurant.id),
                'name': 'Guest',
                'email': 'guest@example.com',
                'subject': 'Question',
                'message': 'Do you have vegan options?',
            },
            format='json',
        )
        self.assertEqual(msg_res.status_code, status.HTTP_201_CREATED)

        # Admin update reservation
        self._auth_admin()
        patch_res = self.client.patch(
            f'/api/reservations/{res_id}/',
            {'status': 'confirmed', 'table_number': 'T-12'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['status'], 'confirmed')
        self.assertEqual(patch_res.data['table_number'], 'T-12')

    def test_media_upload_list_delete(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=Path(tmpdir)):
                self._auth_admin()
                buf = io.BytesIO()
                Image.new('RGB', (10, 10), color='red').save(buf, format='PNG')
                buf.seek(0)
                upload = SimpleUploadedFile('test.png', buf.read(), content_type='image/png')

                up_res = self.client.post(
                    '/api/media/',
                    {'file': upload, 'folder': 'menu-items'},
                    format='multipart',
                )
                self.assertEqual(up_res.status_code, status.HTTP_201_CREATED)
                url = up_res.data['url']
                self.assertTrue(url.startswith('/media/menu-items/'))

                list_res = self.client.get('/api/media/?folder=menu-items')
                self.assertEqual(list_res.status_code, status.HTTP_200_OK)
                self.assertIn(url, list_res.data['urls'])

                del_res = self.client.delete('/api/media/', {'url': url}, format='json')
                self.assertEqual(del_res.status_code, status.HTTP_200_OK)
                list_after = self.client.get('/api/media/?folder=menu-items')
                self.assertNotIn(url, list_after.data['urls'])

    def test_customer_order_and_admin_management(self):
        first_item = MenuItem.objects.filter(restaurant=self.restaurant).first()
        self.assertIsNotNone(first_item)

        # Public order creation with table number
        order_res = self.client.post(
            '/api/orders/',
            {
                'restaurant_id': str(self.restaurant.id),
                'table_number': '12',
                'customer_name': 'Kebede',
                'notes': 'Less spicy',
                'items': [
                    {'menu_item_id': str(first_item.id), 'quantity': 2},
                ],
            },
            format='json',
        )
        self.assertEqual(order_res.status_code, status.HTTP_201_CREATED)
        order_id = order_res.data['id']
        self.assertEqual(order_res.data['table_number'], '12')
        self.assertEqual(order_res.data['status'], 'pending')
        self.assertAlmostEqual(order_res.data['total_amount'], float(first_item.price) * 2)

        # Unauthenticated list should fail
        unauth = self.client.get(f'/api/orders/?restaurant_id={self.restaurant.id}')
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        # Admin sees order and updates status
        self._auth_admin()
        list_res = self.client.get(f'/api/orders/?restaurant_id={self.restaurant.id}')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)

        patch_res = self.client.patch(
            f'/api/orders/{order_id}/',
            {'status': 'preparing'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['status'], 'preparing')
