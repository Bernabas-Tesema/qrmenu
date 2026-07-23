import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { UtensilsCrossed } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useMenuItems, useCategories, useDebounce } from '@/hooks';
import { SearchBar } from '@/components/ui/SearchBar';
import { PageLoader } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { formatPrice, parseIngredients } from '@/utils';
import { resolveMenuItemImage } from '@/data/menu-images';
import {
  getMenuItemImageByName,
  CATEGORY_ID_TO_NAME,
  CATEGORY_IMAGES,
  PLACEHOLDER_IMAGE,
} from '@/data/item-images';
import type { MenuItem } from '@/types';

function MenuListItem({
  item,
  categoryName,
  basePath,
  priceOnRequest,
}: {
  item: MenuItem;
  categoryName: string;
  basePath: string;
  priceOnRequest: string;
}) {
  const isUnavailable = item.availability === 'unavailable';
  const ingredients = parseIngredients(item.description);
  const preview = ingredients.slice(0, 4).join(', ');
  const [imgSrc, setImgSrc] = useState(() =>
    resolveMenuItemImage(item.name, item.category_id, item.image)
  );
  const [fallbackAttempt, setFallbackAttempt] = useState(0);

  const handleImgError = () => {
    const next = fallbackAttempt + 1;
    setFallbackAttempt(next);
    if (next === 1) {
      setImgSrc(
        getMenuItemImageByName(item.name) ||
          resolveMenuItemImage(item.name, item.category_id, null)
      );
      return;
    }
    const cat = CATEGORY_ID_TO_NAME[item.category_id];
    if (next === 2 && cat && CATEGORY_IMAGES[cat]) {
      setImgSrc(CATEGORY_IMAGES[cat]);
      return;
    }
    setImgSrc(PLACEHOLDER_IMAGE);
  };

  return (
    <Link
      to={`${basePath}/item/${item.id}`}
      className={`group flex items-center gap-4 rounded-2xl border border-border bg-white p-3 shadow-sm transition-all hover:shadow-md sm:gap-5 sm:p-4 ${
        isUnavailable ? 'opacity-60' : ''
      }`}
    >
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gray-100 ring-2 ring-primary/15 sm:h-20 sm:w-20">
        <img
          src={imgSrc}
          alt={item.name}
          loading="lazy"
          onError={handleImgError}
          className={`h-full w-full object-cover ${isUnavailable ? 'grayscale' : ''}`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-primary">
            {categoryName}
          </span>
          <Badge variant={isUnavailable ? 'error' : 'success'} className="sm:hidden">
            {isUnavailable ? 'Unavailable' : 'Available'}
          </Badge>
        </div>
        <h3 className="mt-0.5 truncate font-display text-base font-semibold text-text-primary transition-colors group-hover:text-primary sm:text-lg">
          {item.name}
        </h3>
        {preview ? (
          <p className="mt-1 line-clamp-1 text-sm text-text-secondary">
            <span className="font-medium text-text-primary">Ingredients: </span>
            {preview}
            {ingredients.length > 4 ? '…' : ''}
          </p>
        ) : item.description ? (
          <p className="mt-1 line-clamp-1 text-sm text-text-secondary">{item.description}</p>
        ) : null}
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-base font-bold text-primary sm:text-lg">
            {item.price > 0 ? formatPrice(item.price) : priceOnRequest}
          </p>
          <span className="hidden text-xs font-medium text-primary sm:inline">
            View details →
          </span>
        </div>
      </div>

      <div className="hidden shrink-0 self-start sm:block">
        <Badge variant={isUnavailable ? 'error' : 'success'}>
          {isUnavailable ? 'Unavailable' : 'Available'}
        </Badge>
      </div>
    </Link>
  );
}

export function MenuPage() {
  const { restaurant, slug } = useRestaurant();
  const { t, translateCategory } = useLanguage();
  const { items, loading } = useMenuItems(restaurant?.id, undefined, { availableOnly: true });
  const { categories } = useCategories(restaurant?.id, true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const basePath = `/r/${slug}`;

  const grouped = useMemo(() => {
    let result = items;

    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      result = result.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.description?.toLowerCase().includes(q) ||
          i.category?.name.toLowerCase().includes(q)
      );
    }

    const byCategory = new Map<string, MenuItem[]>();
    for (const item of result) {
      const list = byCategory.get(item.category_id) || [];
      list.push(item);
      byCategory.set(item.category_id, list);
    }

    return categories
      .map((cat) => ({
        category: cat,
        items: (byCategory.get(cat.id) || []).sort(
          (a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [items, categories, debouncedSearch]);

  const totalItems = grouped.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-primary">
            {t('menu')}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold text-text-primary sm:text-4xl">
            {t('ourMenu')}
          </h1>
          <p className="mt-3 text-sm text-text-secondary">{t('menuSubtitle')}</p>
        </div>

        <div className="mt-8">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t('searchPlaceholder')}
            className="w-full"
          />
        </div>

        {loading ? (
          <PageLoader text={t('loading')} />
        ) : totalItems === 0 ? (
          <EmptyState
            icon={<UtensilsCrossed className="h-8 w-8" />}
            title="No items found"
            description={search ? 'Try a different search term' : 'Menu items will appear here soon'}
          />
        ) : (
          <div className="mt-10 space-y-10">
            {grouped.map(({ category, items: catItems }) => (
              <section key={category.id} id={`category-${category.id}`}>
                <h2 className="border-b border-primary/30 pb-2 font-display text-xl font-semibold text-text-primary sm:text-2xl">
                  {translateCategory(category.name)}
                </h2>

                <ul className="mt-5 space-y-3">
                  {catItems.map((item) => (
                    <li key={item.id}>
                      <MenuListItem
                        item={item}
                        categoryName={translateCategory(category.name)}
                        basePath={basePath}
                        priceOnRequest={t('priceOnRequest')}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <p className="mt-12 text-center text-xs italic text-text-secondary">{t('priceNote')}</p>
      </div>
    </div>
  );
}
