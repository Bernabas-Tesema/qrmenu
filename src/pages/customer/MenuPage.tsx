import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { UtensilsCrossed } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useMenuItems, useCategories, useDebounce } from '@/hooks';
import { SearchBar } from '@/components/ui/SearchBar';
import { PageLoader } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { AddToCartButton } from '@/components/customer/AddToCartButton';
import { cn, formatPrice, isPricingDescription } from '@/utils';
import { displayMenuItemImage, menuItemImageErrorFallback } from '@/utils/menu-image';
import type { Category, MenuItem } from '@/types';

function MenuItemRow({ item, basePath }: { item: MenuItem; basePath: string }) {
  const { t, localize, secondary } = useLanguage();
  const isUnavailable = item.availability === 'unavailable';
  const [imgSrc, setImgSrc] = useState(() => displayMenuItemImage(item));
  const [fallbackAttempt, setFallbackAttempt] = useState(0);

  const handleImgError = () => {
    const next = fallbackAttempt + 1;
    setFallbackAttempt(next);
    const fallback = menuItemImageErrorFallback(item, next);
    if (fallback) setImgSrc(fallback);
  };

  const name = localize(item, 'name');
  const subtitle = secondary(item, 'name');
  const description = localize(item, 'description');
  const showDescription = description && !isPricingDescription(description);

  return (
    <Link
      to={`${basePath}/item/${item.id}`}
      className={cn(
        'group flex gap-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 transition',
        'hover:shadow-md hover:ring-primary/30 sm:p-4',
        isUnavailable && 'opacity-60'
      )}
    >
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100 sm:h-28 sm:w-28">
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

      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="font-sans text-base font-semibold leading-snug text-text-primary sm:text-lg">
          {name}
        </h3>
        {subtitle && <p className="text-xs text-text-secondary sm:text-sm">{subtitle}</p>}
        {showDescription && (
          <p className="mt-1 line-clamp-2 text-sm text-text-secondary">{description}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <p className="text-base font-bold text-text-primary sm:text-lg">
            {item.price > 0 ? formatPrice(item.price) : t('priceOnRequest')}
          </p>
          <AddToCartButton item={item} />
        </div>
      </div>
    </Link>
  );
}

function CategoryChips({
  categories,
  activeId,
  onSelect,
}: {
  categories: Category[];
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const { translateCategory } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);

  // Keep the active chip visible while the guest scrolls through the menu
  useEffect(() => {
    if (!activeId || !containerRef.current) return;
    const chip = containerRef.current.querySelector<HTMLElement>(`[data-cat="${activeId}"]`);
    chip?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [activeId]);

  return (
    <div ref={containerRef} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          data-cat={cat.id}
          onClick={() => onSelect(cat.id)}
          className={cn(
            'shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors',
            activeId === cat.id
              ? 'bg-text-primary text-white'
              : 'bg-white text-text-secondary ring-1 ring-border hover:text-text-primary'
          )}
        >
          {translateCategory(cat)}
        </button>
      ))}
    </div>
  );
}

export function MenuPage() {
  const { restaurant, slug } = useRestaurant();
  const { t, translateCategory, localize } = useLanguage();
  const { items, loading } = useMenuItems(restaurant?.id);
  const { categories } = useCategories(restaurant?.id, true);
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const debouncedSearch = useDebounce(search);
  const basePath = `/r/${slug}`;
  const clickScrollRef = useRef(false);

  const grouped = useMemo(() => {
    let result = items;
    const q = debouncedSearch.trim().toLowerCase();
    if (q) {
      result = result.filter((i) =>
        [i.name, i.name_am, i.description, i.description_am, i.category?.name, i.category?.name_am]
          .filter(Boolean)
          .some((text) => text!.toLowerCase().includes(q))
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
        // Available items first, then by display order
        items: (byCategory.get(cat.id) || []).sort(
          (a, b) =>
            Number(a.availability === 'unavailable') - Number(b.availability === 'unavailable') ||
            a.display_order - b.display_order ||
            a.name.localeCompare(b.name)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [items, categories, debouncedSearch]);

  const totalItems = grouped.reduce((sum, g) => sum + g.items.length, 0);

  // Scroll-spy: highlight the category currently on screen
  useEffect(() => {
    if (grouped.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (clickScrollRef.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.getAttribute('data-section'));
      },
      { rootMargin: '-140px 0px -60% 0px' }
    );
    document.querySelectorAll('[data-section]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [grouped]);

  const scrollToCategory = (id: string) => {
    setActiveId(id);
    clickScrollRef.current = true;
    document.getElementById(`category-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => (clickScrollRef.current = false), 800);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="pt-6 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              {localize(restaurant, 'name')}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-text-primary sm:text-3xl">{t('ourMenu')}</h1>
          </div>
        </div>

        <div className="sticky top-16 z-30 -mx-4 space-y-3 border-b border-border/60 bg-gray-50/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t('searchPlaceholder')}
            className="w-full shadow-sm"
          />
          {grouped.length > 1 && (
            <CategoryChips
              categories={grouped.map((g) => g.category)}
              activeId={activeId}
              onSelect={scrollToCategory}
            />
          )}
        </div>

        {loading ? (
          <PageLoader text={t('loading')} />
        ) : totalItems === 0 ? (
          <EmptyState
            icon={<UtensilsCrossed className="h-8 w-8" />}
            title={t('noItemsFound')}
            description={search ? t('tryDifferentSearch') : t('menuComingSoon')}
          />
        ) : (
          <div className="space-y-10 pt-6 pb-10">
            {grouped.map(({ category, items: catItems }) => (
              <section
                key={category.id}
                id={`category-${category.id}`}
                data-section={category.id}
                className="scroll-mt-44"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-xl font-bold text-text-primary sm:text-2xl">
                    {translateCategory(category)}
                  </h2>
                  <span className="text-xs text-text-secondary">{catItems.length}</span>
                </div>

                <ul className="mt-4 space-y-3">
                  {catItems.map((item) => (
                    <li key={item.id}>
                      <MenuItemRow item={item} basePath={basePath} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <p className="pb-8 text-center text-xs italic text-text-secondary">{t('priceNote')}</p>
      </div>
    </div>
  );
}
