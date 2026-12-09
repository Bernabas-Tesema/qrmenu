"""URL configuration for qrmenu_backend project."""
from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import include, path, re_path
from django.views.static import serve


def _serve_spa(relative_path: str):
    dist_dir = settings.BASE_DIR.parent / 'frontend' / 'dist'
    target = dist_dir / relative_path
    if not target.exists():
        raise Http404('Frontend build not found.')
    return FileResponse(open(target, 'rb'), content_type='text/html')


def serve_admin_spa(request):
    return _serve_spa('admin/index.html')


def serve_customer_spa(request):
    return _serve_spa('index.html')


urlpatterns = [
    path('django-admin/', admin.site.urls),
    path('api/', include('menu.urls')),
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
]

if (settings.BASE_DIR.parent / 'frontend' / 'dist').exists():
    urlpatterns += [
        re_path(r'^admin(?:/.*)?$', serve_admin_spa),
        re_path(r'^(?!api/|media/|static/|django-admin/).*$', serve_customer_spa),
    ]
