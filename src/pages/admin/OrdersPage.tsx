import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Hash,
  MessageSquare,
  ShoppingBag,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { AdminHeader } from '@/components/admin/Sidebar';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/contexts/AuthContext';
import {
  SOBANA_RESTAURANT_ID,
  deleteOrder,
  subscribeToOrders,
  updateOrderStatus,
} from '@/services/api';
import { formatPrice, formatRelativeTime } from '@/utils';
import type { Order, OrderStatus } from '@/types';

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function statusVariant(status: OrderStatus): 'warning' | 'success' | 'error' | 'default' {
  if (status === 'pending' || status === 'preparing') return 'warning';
  if (status === 'ready' || status === 'completed') return 'success';
  if (status === 'cancelled') return 'error';
  return 'default';
}

export function OrdersAdminPage() {
  const { profile } = useAuth();
  const restaurantId = profile?.restaurant_id || SOBANA_RESTAURANT_ID;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeToOrders(restaurantId, (data) => {
      setOrders(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [restaurantId]);

  const filtered = useMemo(
    () => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)),
    [orders, filter]
  );

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders]
  );

  const handleStatusChange = async (id: string, status: OrderStatus) => {
    setBusyId(id);
    try {
      const updated = await updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Failed to update order status');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this order?')) return;
    setBusyId(id);
    try {
      await deleteOrder(id);
      setOrders((prev) => prev.filter((o) => o.id !== id));
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Failed to delete order');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <AdminHeader
        title="Table Orders"
        action={
          pendingCount > 0 ? (
            <Badge variant="warning" className="px-3 py-1 text-xs">
              {pendingCount} pending
            </Badge>
          ) : undefined
        }
      />

      <div className="p-6 lg:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'pending', 'preparing', 'ready', 'completed', 'cancelled'] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-xl px-4 py-2 text-sm font-medium capitalize transition-colors ${
                    filter === tab
                      ? 'bg-primary text-white'
                      : 'border border-border bg-white text-text-secondary hover:bg-gray-50'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>
          <p className="text-xs text-text-secondary">
            Auto-updates every few seconds when customers place orders
          </p>
        </div>

        {loading ? (
          <PageLoader />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-12 w-12" />}
            title="No orders yet"
            description="When customers submit orders from the menu with their table number, they will appear here automatically."
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((order) => (
              <Card key={order.id}>
                <CardBody className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-sm font-bold text-primary">
                          <Hash className="h-3.5 w-3.5" />
                          Table {order.table_number}
                        </span>
                        <Badge variant={statusVariant(order.status)} className="capitalize">
                          {order.status}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
                          <Clock className="h-3.5 w-3.5" />
                          {formatRelativeTime(order.created_at)}
                        </span>
                      </div>

                      {order.customer_name && (
                        <p className="flex items-center gap-1.5 text-sm text-text-primary">
                          <User className="h-4 w-4 text-text-secondary" />
                          {order.customer_name}
                        </p>
                      )}

                      {order.notes && (
                        <p className="flex items-start gap-1.5 text-sm text-text-secondary">
                          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{order.notes}</span>
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-text-secondary">Total</p>
                      <p className="text-xl font-bold text-primary">
                        {formatPrice(order.total_amount)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-gray-50/70 p-3">
                    <ul className="divide-y divide-border text-sm">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between py-1.5 first:pt-0 last:pb-0"
                        >
                          <span className="font-medium text-text-primary">
                            {item.quantity}x {item.item_name}
                          </span>
                          <span className="text-text-secondary">
                            {formatPrice(item.unit_price * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap gap-2">
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleStatusChange(order.id, 'preparing')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                        >
                          <ChefHat className="h-3.5 w-3.5" />
                          Start Preparing
                        </button>
                      )}
                      {(order.status === 'pending' || order.status === 'preparing') && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleStatusChange(order.id, 'ready')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Ready
                        </button>
                      )}
                      {order.status !== 'completed' && order.status !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleStatusChange(order.id, 'completed')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-success px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Complete
                        </button>
                      )}
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleStatusChange(order.id, 'cancelled')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-error/30 px-3 py-1.5 text-xs font-semibold text-error hover:bg-error/5 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Select
                        options={STATUS_OPTIONS}
                        value={order.status}
                        disabled={busyId === order.id}
                        onChange={(e) =>
                          handleStatusChange(order.id, e.target.value as OrderStatus)
                        }
                        className="w-36"
                      />
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleDelete(order.id)}
                        className="rounded-xl p-2 text-error hover:bg-error/5 disabled:opacity-50"
                        aria-label="Delete order"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
