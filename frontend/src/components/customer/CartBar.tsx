import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Minus, Plus, ShoppingCart, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useCart } from '@/contexts/CartContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { createOrder, SOBANA_RESTAURANT_ID } from '@/services/api';
import { formatPrice } from '@/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { Order } from '@/types';

const TABLE_STORAGE_KEY = 'daros-table-number';

export function CartBar() {
  const { items, total, count, addItem, removeItem, clearCart } = useCart();
  const { t } = useLanguage();
  const { restaurant, slug } = useRestaurant();
  const [searchParams] = useSearchParams();

  const [open, setOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState(() => {
    try {
      return localStorage.getItem(TABLE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);

  useEffect(() => {
    const fromQuery = searchParams.get('table')?.trim();
    if (fromQuery) {
      setTableNumber(fromQuery);
      try {
        localStorage.setItem(TABLE_STORAGE_KEY, fromQuery);
      } catch {
        /* ignore */
      }
    }
  }, [searchParams]);

  const handleTableChange = (value: string) => {
    setTableNumber(value);
    try {
      localStorage.setItem(TABLE_STORAGE_KEY, value);
    } catch {
      /* ignore */
    }
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedTable = tableNumber.trim();
    if (!cleanedTable) {
      setError('Please enter your table number.');
      return;
    }
    if (items.length === 0) return;

    setSubmitting(true);
    setError('');
    try {
      const order = await createOrder({
        restaurant_id: restaurant?.id || SOBANA_RESTAURANT_ID,
        table_number: cleanedTable,
        customer_name: customerName.trim() || undefined,
        notes: notes.trim() || undefined,
        items: items.map((item) => ({
          menu_item_id: item.id,
          item_name: item.name,
          unit_price: item.price,
          quantity: item.quantity,
        })),
      });
      setSubmittedOrder(order);
      setCustomerName('');
      setNotes('');
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (count === 0 && !submittedOrder) return null;

  return (
    <>
      {count > 0 && (
        <button
          type="button"
          onClick={() => {
            setSubmittedOrder(null);
            setError('');
            setOpen(true);
          }}
          className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-primary px-5 py-3 text-white shadow-lg transition hover:bg-primary-hover"
        >
          <ShoppingCart className="h-5 w-5" />
          <span className="text-sm font-semibold">
            {count} {t('items')} · {formatPrice(total)}
          </span>
          <span className="text-xs opacity-90">{t('viewCart')}</span>
        </button>
      )}

      {(open || submittedOrder) && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => {
              setOpen(false);
              setSubmittedOrder(null);
            }}
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="font-display text-lg font-semibold text-text-primary">
                {submittedOrder ? 'Order Confirmed' : 'Your Order'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setSubmittedOrder(null);
                }}
                className="rounded-lg p-1 text-text-secondary hover:bg-gray-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {submittedOrder ? (
              <div className="space-y-4 px-5 py-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
                <div>
                  <h3 className="text-lg font-semibold text-text-primary">
                    Order sent to kitchen!
                  </h3>
                  <p className="mt-1 text-sm text-text-secondary">
                    Table <span className="font-semibold text-text-primary">{submittedOrder.table_number}</span> · Total{' '}
                    <span className="font-semibold text-primary">{formatPrice(submittedOrder.total_amount)}</span>
                  </p>
                  <p className="mt-1 font-mono text-xs text-text-secondary">
                    Order #{submittedOrder.id.slice(0, 8)}
                  </p>
                </div>
                <Button
                  className="w-full"
                  onClick={() => {
                    setSubmittedOrder(null);
                    setOpen(false);
                  }}
                >
                  Back to Menu
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmitOrder} className="flex max-h-[80vh] flex-col">
                <div className="max-h-[40vh] space-y-3 overflow-y-auto px-5 py-4">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-xl border border-border p-3"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="h-14 w-14 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-lg bg-gray-100" />
                      )}
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/r/${slug}/item/${item.id}`}
                          onClick={() => setOpen(false)}
                          className="truncate font-medium text-text-primary hover:text-primary"
                        >
                          {item.name}
                        </Link>
                        <p className="text-sm text-primary">{formatPrice(item.price)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="rounded-full border border-border p-1.5 hover:bg-gray-50"
                          aria-label={t('removeFromCart')}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            addItem({
                              id: item.id,
                              name: item.name,
                              price: item.price,
                              image: item.image,
                            })
                          }
                          className="rounded-full border border-border p-1.5 hover:bg-gray-50"
                          aria-label={t('addToCart')}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 border-t border-border px-5 py-4">
                  {error && (
                    <div className="rounded-xl bg-error/10 px-3 py-2 text-xs text-error">
                      {error}
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Table Number *"
                      placeholder="e.g. 5 or T-12"
                      value={tableNumber}
                      onChange={(e) => handleTableChange(e.target.value)}
                      required
                    />
                    <Input
                      label="Your Name (optional)"
                      placeholder="Guest name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </div>

                  <Input
                    label="Order Notes (optional)"
                    placeholder="e.g. No onions, extra spicy"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-medium text-text-secondary">{t('total')}</span>
                    <span className="text-xl font-bold text-primary">{formatPrice(total)}</span>
                  </div>

                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={clearCart}>
                      {t('clearCart')}
                    </Button>
                    <Button type="submit" loading={submitting} className="flex-1">
                      Place Order
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
