import { Minus, Plus } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/utils';
import type { MenuItem } from '@/types';

interface AddToCartButtonProps {
  item: MenuItem;
  size?: 'sm' | 'lg';
  className?: string;
}

/** "Add" pill that turns into a − qty + stepper once the item is in the cart. */
export function AddToCartButton({ item, size = 'sm', className }: AddToCartButtonProps) {
  const { addItem, removeItem, getQuantity } = useCart();
  const { t } = useLanguage();
  const qty = getQuantity(item.id);
  const isUnavailable = item.availability === 'unavailable';

  // Buttons often live inside a <Link>; don't navigate when tapping them.
  const stop = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const add = (e: React.MouseEvent) => {
    stop(e);
    addItem({
      id: item.id,
      name: item.name,
      name_am: item.name_am,
      price: item.price,
      image: item.image,
    });
  };

  const remove = (e: React.MouseEvent) => {
    stop(e);
    removeItem(item.id);
  };

  const big = size === 'lg';

  if (isUnavailable) {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full bg-gray-100 font-semibold text-text-secondary',
          big ? 'px-5 py-2.5 text-sm' : 'px-3 py-1.5 text-xs',
          className
        )}
      >
        {t('soldOut')}
      </span>
    );
  }

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={add}
        disabled={item.price <= 0}
        className={cn(
          'inline-flex items-center gap-1 rounded-full bg-primary font-semibold text-white shadow-sm',
          'transition hover:bg-primary-hover active:scale-95 disabled:opacity-40',
          big ? 'px-6 py-3 text-base' : 'px-3.5 py-1.5 text-sm',
          className
        )}
        aria-label={`${t('add')} ${item.name}`}
      >
        <Plus className={big ? 'h-5 w-5' : 'h-4 w-4'} />
        {t('add')}
      </button>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full bg-primary text-white shadow-sm',
        big ? 'gap-2 p-1.5' : 'gap-1 p-1',
        className
      )}
      onClick={stop}
    >
      <button
        type="button"
        onClick={remove}
        className={cn('rounded-full hover:bg-white/20 active:scale-90', big ? 'p-2' : 'p-1')}
        aria-label={t('removeFromCart')}
      >
        <Minus className={big ? 'h-5 w-5' : 'h-4 w-4'} />
      </button>
      <span
        className={cn('text-center font-bold tabular-nums', big ? 'min-w-8 text-lg' : 'min-w-5 text-sm')}
        aria-live="polite"
      >
        {qty}
      </span>
      <button
        type="button"
        onClick={add}
        className={cn('rounded-full hover:bg-white/20 active:scale-90', big ? 'p-2' : 'p-1')}
        aria-label={t('addToCart')}
      >
        <Plus className={big ? 'h-5 w-5' : 'h-4 w-4'} />
      </button>
    </div>
  );
}
