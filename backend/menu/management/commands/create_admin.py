from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from menu.models import Restaurant, StaffProfile


class Command(BaseCommand):
    help = 'Create or reset a restaurant admin login. Usage: create_admin EMAIL PASSWORD'

    def add_arguments(self, parser):
        parser.add_argument('email')
        parser.add_argument('password')
        parser.add_argument('--restaurant', default='daros-hotel', help='Restaurant slug')
        parser.add_argument('--name', default='', help='Full name')
        parser.add_argument('--role', default='admin', choices=['admin', 'staff'])

    def handle(self, *args, **opts):
        restaurant = Restaurant.objects.filter(slug=opts['restaurant']).first()
        if restaurant is None:
            raise CommandError(f"Restaurant '{opts['restaurant']}' not found. Run seed_menu first.")

        User = get_user_model()
        email = opts['email'].strip().lower()
        user = User.objects.filter(email__iexact=email).first()
        created = user is None
        if created:
            user = User(username=email, email=email)
        user.set_password(opts['password'])
        user.is_active = True
        user.is_staff = True  # allows /django-admin/ too
        user.save()

        StaffProfile.objects.update_or_create(
            user=user,
            defaults={'restaurant': restaurant, 'role': opts['role'], 'full_name': opts['name']},
        )
        verb = 'Created' if created else 'Updated'
        self.stdout.write(self.style.SUCCESS(f'{verb} {opts["role"]} {email} for {restaurant.name}'))
