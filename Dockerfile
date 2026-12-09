# Stage 1: Build React + Vite frontend (customer + admin)
FROM node:22-alpine AS frontend-builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY admin ./admin
COPY public ./public
COPY src ./src
RUN npm run build

# Stage 2: Python + Django backend serving API, Jazzmin, and built SPA
FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend
COPY --from=frontend-builder /app/dist ./dist

WORKDIR /app/backend
RUN python manage.py collectstatic --noinput

EXPOSE 8000
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py seed_daros && gunicorn qrmenu_backend.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2"]
