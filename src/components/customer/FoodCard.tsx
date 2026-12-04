import { Link } from 'react-router-dom';
import { useState } from 'react';
import { cn, formatPrice, parseIngredients } from '@/utils';
import { displayMenuItemImage, menuItemImageErrorFallback } from '@/utils/menu-image';
import { PLACEHOLDER_IMAGE } from '@/data/item-images';
import type { MenuItem } from '@/types';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { AddToCartButton } from '@/components/customer/AddToCartButton';

interface FoodCardProps {
  item: MenuItem;
  className?: string;
  style?: React.CSSProperties;
}

function getFallbackChain(item: MenuItem, attempt: number): string {
  return menuItemImageErrorFallback(item, attempt) ?? PLACEHOLDER_IMAGE;
}

export function FoodCard({ item, className, style }: FoodCardProps) {
  const { slug } = useRestaurant();
  const { t, localize, translateCategory } = useLanguage();
  const isUnavailable = item.availability === 'unavailable';
  const name = localize(item, 'name');
  const ingredients = parseIngredients(localize(item, 'description'));
  const preview = ingredients.slice(0, 3).join(', ');
  const [imgSrc, setImgSrc] = useState(() => displayMenuItemImage(item));
  const [fallbackAttempt, setFallbackAttempt] = useState(0);

  const handleImgError = () => {
    const next = fallbackAttempt + 1;
    setFallbackAttempt(next);
    setImgSrc(getFallbackChain(item, next));
  };

  return (
    <Link
      to={`/r/${slug}/item/${item.id}`}
      className={cn(
        'group block overflow-hidden rounded-2xl border border-border bg-white shadow-sm',
        'transition-all duration-300 hover:shadow-lg hover:-translate-y-1',
        isUnavailable && 'opacity-60',
        className
      )}
      style={style}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
        <img
          src={imgSrc}
          alt={name}
          loading="lazy"
          onError={handleImgError}
          className={cn(
            'h-full w-full object-cover transition-transform duration-500 group-hover:scale-105',
            isUnavailable && 'grayscale'
          )}
        />
      </div>

      <div className="p-4">
        {item.category && (
          <span className="text-xs font-medium text-primary">{translateCategory(item.category)}</span>
        )}
        <h3 className="mt-1 font-display text-lg font-semibold text-text-primary group-hover:text-primary transition-colors">
          {name}
        </h3>
        {preview ? (
          <p className="mt-1.5 text-sm text-text-secondary line-clamp-2">
            <span className="font-medium text-text-primary">{t('ingredients')}: </span>
            {preview}
            {ingredients.length > 3 ? '…' : ''}
          </p>
        ) : null}
        <div className="mt-3 flex items-center justify-between">
          <p className="text-lg font-bold text-text-primary">{formatPrice(item.price)}</p>
          <AddToCartButton item={item} />
        </div>
      </div>
    </Link>
  );
}
