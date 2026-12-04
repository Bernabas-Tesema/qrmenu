import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { getTables, placeOrder } from '@/services/api';
import { formatPrice } from '@/utils';
import { Button } from '@/components/ui/Button';
import type { DiningTable } from '@/types';

export function CartBar() {
  const {
    items,
    total,
    count,
    addItem,
    removeItem,
    clearCart,
    tableNumber,
    setTableNumber,
    rememberOrder,
  } = useCart();
  const { t, lang, localize } = useLanguage();
  const { restaurant, slug } = useRestaurant();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [tables, setTables] = useState<DiningTable[] | null>(null);
  const [editingTable, setEditingTable] = useState(!tableNumber);
  const [customerName, setCustomerName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !restaurant || tables !== null) return;
    getTables(restaurant.id)
      .then(setTables)
      .catch(() => setTables([]));
  }, [open, restaurant, tables]);

  useEffect(() => {
    if (open) setEditingTable(!tableNumber);
  }, [open]);

  // Lock page scroll behind the sheet
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (count === 0 && !open) return null;

  const submit = async () => {
    if (!restaurant) return;
    if (!tableNumber.trim()) {
      setError(t('tableRequired'));
      setEditingTable(true);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const order = await placeOrder({
        restaurant_id: restaurant.id,
        table_number: tableNumber,
        customer_name: customerName.trim(),
        note: note.trim(),
        language: lang,
        items: items.map((i) => ({ menu_item_id: i.id, quantity: i.quantity })),
      });
      rememberOrder(order.id);
      clearCart();
      setNote('');
      setOpen(false);
      navigate(`/r/${slug}/order/${order.id}`);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t('orderFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const hasTableList = tables !== null && tables.length > 0;

  return (
    <>
      {count > 0 && !open && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-4 sm:pb-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mx-auto flex w-full max-w-lg items-center gap-3 rounded-2xl bg-text-primary px-4 py-3.5 text-white shadow-2xl transition active:scale-[0.99]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-text-primary">
              {count}
            </span>
            <span className="flex-1 text-left text-base font-semibold">{t('viewOrder')}</span>
            <span className="text-base font-bold">{formatPrice(total)}</span>
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
                <ShoppingBag className="h-5 w-5 text-primary" />
                {t('yourOrder')}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-text-secondary hover:bg-gray-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {items.length === 0 ? (
                <p className="px-5 py-10 text-center text-text-secondary">{t('emptyCart')}</p>
              ) : (
                <ul className="divide-y divide-border px-5">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 py-3">
                      {item.image ? (
                        <img src={item.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-gray-100" />
                      )}
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/r/${slug}/item/${item.id}`}
                          onClick={() => setOpen(false)}
                          className="block truncate font-medium text-text-primary hover:text-primary"
                        >
                          {localize(item, 'name')}
                        </Link>
                        <p className="text-sm text-text-secondary">
                          {formatPrice(item.price * item.quantity)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-gray-100 p-1">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="rounded-full p-1.5 hover:bg-white"
                          aria-label={t('removeFromCart')}
                        >
                          {item.quantity === 1 ? <Trash2 className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                        </button>
                        <span className="w-6 text-center text-sm font-bold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => addItem(item)}
                          className="rounded-full p-1.5 hover:bg-white"
                          aria-label={t('addToCart')}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {items.length > 0 && (
                <div className="space-y-4 border-t border-border bg-gray-50 px-5 py-5">
                  {/* Table */}
                  <div>
                    <label htmlFor="order-table" className="text-sm font-semibold text-text-primary">
                      {t('tableNumber')} <span className="text-error">*</span>
                    </label>
                    {!editingTable && tableNumber ? (
                      <div className="mt-2 flex items-center justify-between rounded-xl bg-white px-4 py-3 ring-1 ring-border">
                        <span className="flex items-center gap-2 text-base font-bold text-text-primary">
                          <MapPin className="h-5 w-5 text-primary" />
                          {t('table')} {tableNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingTable(true)}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          {t('change')}
                        </button>
                      </div>
                    ) : hasTableList ? (
                      <select
                        id="order-table"
                        value={tableNumber}
                        onChange={(e) => {
                          setTableNumber(e.target.value);
                          setError('');
                        }}
                        className="mt-2 w-full rounded-xl border border-border bg-white px-4 py-3 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        <option value="">{t('selectTable')}</option>
                        {tables!.map((tbl) => (
                          <option key={tbl.id} value={tbl.number}>
                            {t('table')} {tbl.number}
                            {tbl.label ? ` — ${tbl.label}` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="order-table"
                        inputMode="text"
                        maxLength={20}
                        value={tableNumber}
                        onChange={(e) => {
                          setTableNumber(e.target.value);
                          setError('');
                        }}
                        placeholder={t('enterTable')}
                        className="mt-2 w-full rounded-xl border border-border bg-white px-4 py-3 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    )}
                    {editingTable && <p className="mt-1.5 text-xs text-text-secondary">{t('tableHint')}</p>}
                  </div>

                  <div>
                    <label htmlFor="order-name" className="text-sm font-medium text-text-primary">
                      {t('yourNameOptional')}
                    </label>
                    <input
                      id="order-name"
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="mt-2 w-full rounded-xl border border-border bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="order-note" className="text-sm font-medium text-text-primary">
                      {t('notesOptional')}
                    </label>
                    <textarea
                      id="order-note"
                      rows={2}
                      maxLength={500}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={t('notesPlaceholder')}
                      className="mt-2 w-full resize-none rounded-xl border border-border bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-border px-5 py-4">
              {error && (
                <p className="mb-3 rounded-xl bg-error/10 px-4 py-2.5 text-sm text-error" role="alert">
                  {error}
                </p>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-text-secondary">{t('total')}</span>
                <span className="text-2xl font-bold text-text-primary">{formatPrice(total)}</span>
              </div>
              <p className="mt-1 text-xs text-text-secondary">{t('priceNote')}</p>
              <Button
                className="mt-4 w-full"
                size="lg"
                onClick={submit}
                loading={submitting}
                disabled={items.length === 0}
              >
                {submitting ? t('placingOrder') : `${t('placeOrder')} · ${formatPrice(total)}`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
