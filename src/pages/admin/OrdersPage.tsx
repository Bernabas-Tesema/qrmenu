import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  ChefHat,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  ReceiptText,
  RefreshCw,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { AdminHeader } from '@/components/admin/Sidebar';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { useOrders } from '@/contexts/OrdersContext';
import { updateOrderStatus } from '@/services/api';
import { cn, formatPrice, formatRelativeTime } from '@/utils';
import type { Order, OrderStatus } from '@/types';

const STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  new: { label: 'New', className: 'bg-red-100 text-red-700' },
  preparing: { label: 'Preparing', className: 'bg-amber-100 text-amber-800' },
  ready: { label: 'Ready', className: 'bg-blue-100 text-blue-700' },
  served: { label: 'Served', className: 'bg-green-100 text-green-700' },
  paid: { label: 'Paid', className: 'bg-gray-200 text-gray-700' },
  cancelled: { label: 'Cancelled', className: 'bg-gray-100 text-gray-500 line-through' },
};

const NEXT_STEP: Partial<Record<OrderStatus, { status: OrderStatus; label: string; icon: typeof ChefHat }>> = {
  new: { status: 'preparing', label: 'Accept & prepare', icon: ChefHat },
  preparing: { status: 'ready', label: 'Mark ready', icon: CheckCircle2 },
  ready: { status: 'served', label: 'Mark served', icon: UtensilsCrossed },
  served: { status: 'paid', label: 'Mark paid', icon: ReceiptText },
};

type Filter = 'active' | OrderStatus | 'done' | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'new', label: 'New' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'done', label: 'Completed today' },
  { key: 'all', label: 'All today' },
];

const ACTIVE: OrderStatus[] = ['new', 'preparing', 'ready'];

function matches(order: Order, filter: Filter): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return ACTIVE.includes(order.status);
  if (filter === 'done') return ['served', 'paid', 'cancelled'].includes(order.status);
  return order.status === filter;
}

function OrderCard({ order }: { order: Order }) {
  const { replaceOrder } = useOrders();
  const [busy, setBusy] = useState<OrderStatus | null>(null);
  const next = NEXT_STEP[order.status];
  const meta = STATUS_META[order.status];
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);

  const setStatus = async (status: OrderStatus) => {
    if (status === 'cancelled' && !confirm(`Cancel order #${order.number} for table ${order.table_number}?`)) {
      return;
    }
    setBusy(status);
    try {
      replaceOrder(await updateOrderStatus(order.id, status));
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not update order');
    } finally {
      setBusy(null);
    }
  };

  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm',
        order.status === 'new' ? 'border-red-300 ring-2 ring-red-200' : 'border-border'
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-14 min-w-14 flex-col items-center justify-center rounded-xl bg-text-primary px-2 text-white">
            <span className="text-[10px] font-medium uppercase tracking-wider opacity-70">Table</span>
            <span className="text-xl font-bold leading-none">{order.table_number}</span>
          </div>
          <div>
            <p className="font-semibold text-text-primary">Order #{order.number}</p>
            <p className="flex items-center gap-1 text-xs text-text-secondary">
              <Clock className="h-3.5 w-3.5" />
              {formatRelativeTime(order.created_at)} ·{' '}
              {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
            {order.customer_name && (
              <p className="text-xs text-text-secondary">for {order.customer_name}</p>
            )}
          </div>
        </div>
        <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', meta.className)}>
          {meta.label}
        </span>
      </header>

      <ul className="flex-1 space-y-1.5 px-4 py-3">
        {order.items.map((line) => (
          <li key={line.id} className="flex items-start justify-between gap-3 text-sm">
            <span className="text-text-primary">
              <span className="mr-1.5 inline-block min-w-6 rounded bg-gray-100 px-1 text-center font-bold">
                {line.quantity}
              </span>
              {line.name}
              {line.name_am && <span className="ml-1.5 text-xs text-text-secondary">{line.name_am}</span>}
            </span>
            <span className="shrink-0 tabular-nums text-text-secondary">{formatPrice(line.subtotal)}</span>
          </li>
        ))}
      </ul>

      {order.note && (
        <p className="mx-4 mb-3 flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" />
          {order.note}
        </p>
      )}

      <footer className="border-t border-border px-4 py-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-text-secondary">
            {itemCount} item{itemCount === 1 ? '' : 's'}
            {order.language === 'am' && ' · ordered in Amharic'}
          </span>
          <span className="text-lg font-bold text-text-primary">{formatPrice(order.total)}</span>
        </div>
        {(next || ACTIVE.includes(order.status)) && (
          <div className="mt-3 flex gap-2">
            {next && (
              <Button
                className="flex-1"
                size="sm"
                loading={busy === next.status}
                disabled={busy !== null}
                onClick={() => setStatus(next.status)}
              >
                <next.icon className="h-4 w-4" />
                {next.label}
              </Button>
            )}
            {ACTIVE.includes(order.status) && (
              <Button
                variant="outline"
                size="sm"
                loading={busy === 'cancelled'}
                disabled={busy !== null}
                onClick={() => setStatus('cancelled')}
                aria-label="Cancel order"
                title="Cancel order"
              >
                <XCircle className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </footer>
    </article>
  );
}

export function OrdersPage() {
  const { orders, loading, error, refresh, lastUpdated, soundOn, setSoundOn } = useOrders();
  const [filter, setFilter] = useState<Filter>('active');
  const [table, setTable] = useState('');

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of FILTERS) c[f.key] = orders.filter((o) => matches(o, f.key)).length;
    return c;
  }, [orders]);

  // Tables with open orders, for the quick "by table" strip
  const openTables = useMemo(() => {
    const map = new Map<string, { count: number; total: number; hasNew: boolean }>();
    for (const o of orders) {
      if (!ACTIVE.includes(o.status) && o.status !== 'served') continue;
      const entry = map.get(o.table_number) ?? { count: 0, total: 0, hasNew: false };
      entry.count += 1;
      entry.total += o.total;
      entry.hasNew ||= o.status === 'new';
      map.set(o.table_number, entry);
    }
    return [...map.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], undefined, { numeric: true })
    );
  }, [orders]);

  const visible = orders
    .filter((o) => matches(o, filter))
    .filter((o) => !table || o.table_number === table)
    // Oldest active orders first so the kitchen works in order; history newest first
    .sort((a, b) =>
      filter === 'active' || ACTIVE.includes(filter as OrderStatus)
        ? a.created_at.localeCompare(b.created_at)
        : b.created_at.localeCompare(a.created_at)
    );

  return (
    <div>
      <AdminHeader
        title="Orders"
        action={
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 text-xs text-text-secondary sm:flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-success" />
              Live{lastUpdated && ` · ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSoundOn(!soundOn)}
              title={soundOn ? 'Mute new-order sound' : 'Play a sound for new orders'}
            >
              {soundOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              <span className="hidden sm:inline">{soundOn ? 'Sound on' : 'Sound off'}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => refresh()} aria-label="Refresh">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      <div className="space-y-5 p-6 lg:p-8">
        {error && (
          <div className="rounded-xl bg-error/10 px-4 py-3 text-sm text-error">{error}</div>
        )}

        {openTables.length > 0 && (
          <section>
            <h2 className="mb-2 font-sans text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Tables with open orders
            </h2>
            <div className="flex flex-wrap gap-2">
              {openTables.map(([number, info]) => (
                <button
                  key={number}
                  type="button"
                  onClick={() => setTable(table === number ? '' : number)}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition',
                    table === number
                      ? 'border-text-primary bg-text-primary text-white'
                      : 'border-border bg-white hover:border-primary',
                    info.hasNew && table !== number && 'border-red-300 bg-red-50'
                  )}
                >
                  <MapPin className="h-4 w-4" />
                  <span className="font-bold">Table {number}</span>
                  <span className="opacity-70">
                    {info.count} · {formatPrice(info.total)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                'rounded-full px-4 py-2 text-sm font-medium transition-colors',
                filter === f.key
                  ? 'bg-primary text-white'
                  : 'bg-white text-text-secondary ring-1 ring-border hover:text-text-primary'
              )}
            >
              {f.label}
              <span className="ml-1.5 opacity-70">{counts[f.key] ?? 0}</span>
            </button>
          ))}
          {table && (
            <button
              type="button"
              onClick={() => setTable('')}
              className="rounded-full bg-text-primary px-3 py-2 text-sm font-medium text-white"
            >
              Table {table} ✕
            </button>
          )}
        </div>

        {loading ? (
          <PageLoader text="Loading orders..." />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="h-8 w-8" />}
            title="No orders here"
            description={
              filter === 'active'
                ? 'New orders from guests appear here automatically, with their table number.'
                : 'Try another filter.'
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {visible.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
