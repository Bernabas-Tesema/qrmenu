import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, ChefHat, Bell, UtensilsCrossed, MapPin, XCircle } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getOrder } from '@/services/api';
import { PageLoader } from '@/components/ui/Loading';
import { Button } from '@/components/ui/Button';
import { cn, formatPrice } from '@/utils';
import type { TranslationKey } from '@/i18n/translations';
import type { Order, OrderStatus } from '@/types';

const POLL_MS = 5000;
const FINISHED: OrderStatus[] = ['served', 'paid', 'cancelled'];

const STEPS: { status: OrderStatus; icon: typeof CheckCircle2 }[] = [
  { status: 'new', icon: CheckCircle2 },
  { status: 'preparing', icon: ChefHat },
  { status: 'ready', icon: Bell },
  { status: 'served', icon: UtensilsCrossed },
];

function stepIndex(status: OrderStatus): number {
  if (status === 'paid') return STEPS.length - 1;
  return STEPS.findIndex((s) => s.status === status);
}

export function OrderStatusPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { slug } = useRestaurant();
  const { t, localize, lang } = useLanguage();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let timer: number | undefined;

    const load = async () => {
      const data = await getOrder(orderId);
      if (cancelled) return;
      if (data) setOrder(data);
      setLoading(false);
      if (!data || !FINISHED.includes(data.status)) {
        timer = window.setTimeout(load, POLL_MS);
      }
    };
    load();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [orderId]);

  if (loading) return <PageLoader text={t('loading')} />;

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">{t('orderNotFound')}</h1>
        <Link to={`/r/${slug}/menu`} className="mt-4 inline-block text-primary hover:underline">
          {t('backToMenu')}
        </Link>
      </div>
    );
  }

  const current = stepIndex(order.status);
  const cancelled = order.status === 'cancelled';
  const placedAt = new Date(order.created_at).toLocaleTimeString(lang === 'am' ? 'am-ET' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-lg px-4 py-8">
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-black/5">
          {cancelled ? (
            <XCircle className="mx-auto h-14 w-14 text-error" />
          ) : (
            <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
          )}
          <h1 className="mt-3 text-2xl font-bold text-text-primary">
            {cancelled ? t('status_cancelled') : t('orderReceived')}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {cancelled ? t('orderCancelledBlurb') : t('orderReceivedBlurb')}
          </p>

          <div className="mt-5 flex items-center justify-center gap-3">
            <span className="rounded-full bg-gray-100 px-4 py-1.5 text-sm font-semibold text-text-primary">
              {t('orderNumber')} #{order.number}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-4 py-1.5 text-sm font-bold text-text-primary">
              <MapPin className="h-4 w-4 text-primary" />
              {t('table')} {order.table_number}
            </span>
          </div>

          {!cancelled && (
            <ol className="mt-8 grid grid-cols-4 gap-1">
              {STEPS.map(({ status, icon: Icon }, i) => {
                const done = i <= current;
                const active = i === current;
                return (
                  <li key={status} className="relative flex flex-col items-center">
                    {i > 0 && (
                      <span
                        className={cn(
                          'absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2',
                          done ? 'bg-primary' : 'bg-gray-200'
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        'relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                        done ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400',
                        active && 'ring-4 ring-primary/25'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span
                      className={cn(
                        'mt-2 text-xs font-medium',
                        done ? 'text-text-primary' : 'text-text-secondary'
                      )}
                    >
                      {t(`status_${status}` as TranslationKey)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="mt-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5">
          <div className="flex items-center justify-between text-sm text-text-secondary">
            <span>{t('yourOrder')}</span>
            <span>
              {t('orderPlacedAt')} {placedAt}
            </span>
          </div>
          <ul className="mt-3 divide-y divide-border">
            {order.items.map((line) => (
              <li key={line.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-text-primary">
                  <span className="mr-2 font-bold">{line.quantity}×</span>
                  {localize(line, 'name')}
                </span>
                <span className="text-sm font-medium tabular-nums text-text-secondary">
                  {formatPrice(line.subtotal)}
                </span>
              </li>
            ))}
          </ul>
          {order.note && (
            <p className="mt-3 rounded-xl bg-gray-50 px-4 py-2.5 text-sm italic text-text-secondary">
              “{order.note}”
            </p>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
            <span className="font-medium text-text-secondary">{t('total')}</span>
            <span className="text-xl font-bold text-text-primary">{formatPrice(order.total)}</span>
          </div>
          <p className="mt-2 text-xs text-text-secondary">{t('callWaiterNote')}</p>
        </div>

        <Link to={`/r/${slug}/menu`} className="mt-6 block">
          <Button variant="outline" className="w-full" size="lg">
            {t('orderMore')}
          </Button>
        </Link>
      </div>
    </div>
  );
}
