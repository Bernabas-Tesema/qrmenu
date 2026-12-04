# QR Digital Menu & Table Ordering

A QR code menu and ordering system for hotels and restaurants. Guests scan the QR code on their table, browse the menu in **English or Amharic (አማርኛ)**, and order. Staff see each order live, with its **table number**, on the admin dashboard.

## Features

### Guest menu (mobile-first)
- Menu in English and Amharic. Dish and category names switch language, and the other language is shown underneath.
- A category bar that stays on screen while scrolling and highlights the current section, plus search in both languages.
- One-tap **Add** buttons with a − / + stepper, and a cart bar at the bottom of the screen.
- **Ordering with a table number.** The table is filled in automatically from the table's QR code. Guests can also pick it from a list or type it in, then add their name and a note for the kitchen.
- A live order status page (Received → Preparing → Ready → Served) that updates on its own.
- Reservations, an About page, and a Contact page.

### Admin dashboard
- **Orders board.** New orders appear within seconds, with a sound and a browser notification. Each card shows the **table number**, the items (with their Amharic names), the guest's note, and the total. One-click buttons move an order through Accept → Ready → Served → Paid, or cancel it. You can filter by status or by table.
- **Tables & QR.** Create tables and download or print one QR code per table. The printed sheet is bilingual.
- Menu items and categories have **Amharic fields**. Prices are in ETB, and you can mark items as available or sold out.
- A dashboard with new and active orders, today's sales, and recent activity.
- Reservations, contact messages, a media library, and restaurant settings.

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS |
| Backend | **Django 5 + Django REST Framework** (`backend/`) |
| Database | **PostgreSQL** |
| Auth | Django users + DRF token authentication |
| Images | Django media storage |

## Getting started

### 1. Database (PostgreSQL)

The easiest way is Docker:

```bash
docker compose up -d db
```

Or use your own PostgreSQL and create a database and user named `qrmenu`.

### 2. Backend (Django)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # edit DATABASE_URL if needed
python manage.py migrate
python manage.py seed_menu      # loads the Daros menu (with Amharic names) + tables 1–10
python manage.py create_admin admin@example.com 'a-strong-password'
python manage.py runserver
```

The API is now at http://127.0.0.1:8000/api/. Django's own admin is at `/django-admin/` (create a superuser with `python manage.py createsuperuser` if you want it).

Run the tests:

```bash
python manage.py test menu
```

### 3. Frontend

```bash
npm install
cp .env.example .env
npm run dev
```

| App | URL |
|-----|-----|
| Guest menu | http://localhost:5173/r/daros-hotel |
| Guest menu for table 5 (what a table QR opens) | http://localhost:5173/r/daros-hotel/menu?table=5 |
| Admin dashboard | http://localhost:5173/admin/login |

In development, Vite proxies `/api` and `/media` to Django on port 8000.

## How ordering works

1. The admin creates tables under **Admin → Tables & QR**, then prints the QR codes and puts one on each table.
2. A guest scans the code. The menu opens with that table already selected.
3. The guest adds dishes and taps **Place order**. The server recalculates prices from the database, so the browser can't change them.
4. The order appears on **Admin → Orders** with the table number, and a chime plays.
5. Staff move the order to *Preparing*, *Ready*, *Served*, then *Paid*. The guest's status page follows along.

If a restaurant has no tables configured, guests can type any table number. Once tables exist, an order must use one of them.

## API overview

| Method & path | Who | Purpose |
|---|---|---|
| `GET /api/restaurants/<slug-or-id>/` | public | Restaurant info |
| `GET /api/categories/?restaurant=` | public | Active categories |
| `GET /api/menu-items/?restaurant=&category=&available=1&search=` | public | Menu (search works in both languages) |
| `GET /api/tables/?restaurant=` | public | Active tables |
| `POST /api/orders/` | public | Place an order `{restaurant_id, table_number, items:[{menu_item_id, quantity}], customer_name?, note?, language?}` |
| `GET /api/orders/<id>/` | public (needs the order id) | Track an order |
| `GET /api/orders/?restaurant=&active=1&today=1&table=` | staff | List orders |
| `PATCH /api/orders/<id>/` | staff | `{status}` |
| `POST /api/auth/login/` | — | `{email, password}` → `{token, user}` |
| Categories, menu items, tables, reservations, messages, media | staff | Full create/update/delete |

Staff accounts can only see and manage their own restaurant.

## Deployment

- **Backend:** build `backend/Dockerfile` (it runs migrations and then gunicorn), or run `gunicorn config.wsgi` on any host with Python. Set `DJANGO_DEBUG=false`, `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DATABASE_URL`, `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`. Keep `backend/media/` on a persistent volume.
- **Frontend:** `npm run build` and serve `dist/` (the `vercel.json` rewrites still apply). Set `VITE_API_URL` to your API, for example `https://api.example.com/api`, and set `VITE_PUBLIC_SITE_URL` to the menu's domain so the QR codes point to production.

## Project structure

```
backend/
├── config/               # Django settings & URLs
└── menu/                 # Models, API views, serializers, tests
    ├── fixtures/daros_menu.json            # Seed menu (English + Amharic)
    └── management/commands/                # seed_menu, create_admin
src/
├── apps/                 # CustomerApp (index.html) & AdminApp (admin/index.html)
├── components/           # admin/, customer/, ui/
├── contexts/             # Auth, Cart (+ table), Orders (live admin feed), Language
├── i18n/translations.ts  # English & Amharic UI text
├── lib/http.ts           # Fetch client for the Django API
├── pages/                # admin/ & customer/ pages
└── services/api.ts       # API functions
```

## License

Private — for commercial restaurant deployment.
