import { Navigate, Outlet } from 'react-router-dom';
import { AdminSidebar } from '@/components/admin/Sidebar';
import { PageLoader } from '@/components/ui/Loading';
import { useAuth } from '@/contexts/AuthContext';
import { ScrollToTop } from '@/components/ScrollToTop';
import { OrdersProvider } from '@/contexts/OrdersContext';

export function AdminLayout() {
  const { user, loading, isAdmin, profile } = useAuth();

  if (loading) return <PageLoader text="Checking authentication..." />;

  if (!user || !isAdmin) {
    return <Navigate to="/login" replace />;
  }

  if (!profile?.restaurant_id) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center text-text-secondary">
        This account is not linked to a restaurant. Run{' '}
        <code className="mx-1 rounded bg-gray-100 px-1">python manage.py create_admin</code> for it.
      </div>
    );
  }

  return (
    <OrdersProvider restaurantId={profile.restaurant_id}>
      <div className="min-h-screen bg-gray-50">
        <ScrollToTop />
        <AdminSidebar />
        <div className="lg:pl-64">
          <Outlet />
        </div>
      </div>
    </OrdersProvider>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin } = useAuth();

  if (loading) return <PageLoader />;
  if (!user || !isAdmin) return <Navigate to="/login" replace />;

  return <>{children}</>;
}
