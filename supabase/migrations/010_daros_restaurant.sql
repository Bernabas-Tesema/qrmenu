-- Daros Hotel restaurant record (required before saving menu in admin)
-- Run AFTER 001_initial_schema.sql and 002_rls_policies.sql

INSERT INTO restaurants (
  id,
  slug,
  name,
  logo,
  banner,
  description,
  phone,
  email,
  address,
  welcome_message,
  opening_hours,
  social_links,
  google_maps_url
) VALUES (
  'b0000000-0000-0000-0000-000000000001',
  'daros-hotel',
  'Daros Hotel Service PLC',
  '/images/daros-logo.png',
  '/images/daros-banner.jpg',
  'Welcome to Daros Hotel Arba Minch — enjoy our full restaurant menu featuring traditional Ethiopian dishes, international cuisine, fresh seafood, pizza, pasta, and premium beverages.',
  '+251 912 549 009',
  'info@daroshotel.et',
  'Arba Minch, Ethiopia',
  'We serve traditional Ethiopian dishes, international cuisine, fresh seafood, pizza, pasta, and premium beverages with locally inspired hospitality.',
  '{"monday":"6:00 AM - 11:00 PM","tuesday":"6:00 AM - 11:00 PM","wednesday":"6:00 AM - 11:00 PM","thursday":"6:00 AM - 11:00 PM","friday":"6:00 AM - 12:00 AM","saturday":"6:00 AM - 12:00 AM","sunday":"7:00 AM - 11:00 PM"}',
  '{"facebook":"https://www.facebook.com/daroshotel","instagram":"https://www.instagram.com/daroshotel","whatsapp":"https://wa.me/251912549009"}',
  'https://maps.google.com/?q=Daros+International+Hotel+Arba+Minch'
)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  logo = EXCLUDED.logo,
  banner = EXCLUDED.banner,
  description = EXCLUDED.description,
  phone = EXCLUDED.phone,
  email = EXCLUDED.email,
  address = EXCLUDED.address,
  welcome_message = EXCLUDED.welcome_message,
  opening_hours = EXCLUDED.opening_hours,
  social_links = EXCLUDED.social_links,
  google_maps_url = EXCLUDED.google_maps_url;

-- Link admin users to this restaurant
UPDATE profiles
SET restaurant_id = 'b0000000-0000-0000-0000-000000000001'
WHERE role IN ('admin', 'staff');
