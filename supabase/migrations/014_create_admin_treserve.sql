-- Create Daros admin: treserve@darosinternationalhotel.com / password: 12345678
-- Run in Supabase → SQL Editor → New query → Run

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
  admin_email text := 'treserve@darosinternationalhotel.com';
  admin_password text := '12345678';
  admin_name text := 'treserve';
  restaurant_uuid uuid := 'b0000000-0000-0000-0000-000000000001';
  user_uuid uuid;
  instance uuid;
BEGIN
  SELECT id INTO user_uuid FROM auth.users WHERE email = admin_email LIMIT 1;

  SELECT COALESCE(
    (SELECT instance_id FROM auth.users LIMIT 1),
    '00000000-0000-0000-0000-000000000000'::uuid
  ) INTO instance;

  IF user_uuid IS NULL THEN
    user_uuid := gen_random_uuid();

    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      instance,
      user_uuid,
      'authenticated',
      'authenticated',
      admin_email,
      crypt(admin_password, gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'role', 'admin',
        'full_name', admin_name,
        'restaurant_id', restaurant_uuid::text
      ),
      NOW(),
      NOW(),
      '',
      '',
      '',
      ''
    );

    INSERT INTO auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      gen_random_uuid(),
      user_uuid,
      admin_email,
      jsonb_build_object('sub', user_uuid::text, 'email', admin_email),
      'email',
      NOW(),
      NOW(),
      NOW()
    );
  ELSE
    UPDATE auth.users
    SET
      encrypted_password = crypt(admin_password, gen_salt('bf')),
      email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
      raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
        'role', 'admin',
        'full_name', admin_name,
        'restaurant_id', restaurant_uuid::text
      ),
      updated_at = NOW()
    WHERE id = user_uuid;
  END IF;

  INSERT INTO public.profiles (id, full_name, role, restaurant_id)
  VALUES (user_uuid, admin_name, 'admin', restaurant_uuid)
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = 'admin',
    restaurant_id = EXCLUDED.restaurant_id;

  RAISE NOTICE 'Admin ready: % (password set to 12345678)', admin_email;
END $$;

-- Verify (optional — should return 1 row)
SELECT id, email, email_confirmed_at IS NOT NULL AS email_confirmed
FROM auth.users
WHERE email = 'treserve@darosinternationalhotel.com';

SELECT id, full_name, role, restaurant_id
FROM public.profiles
WHERE id = (SELECT id FROM auth.users WHERE email = 'treserve@darosinternationalhotel.com' LIMIT 1);
