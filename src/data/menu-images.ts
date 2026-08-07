import {
  getMenuItemImageByName,
  CATEGORY_IMAGES,
  CATEGORY_ID_TO_NAME,
  getGuaranteedFallbackImage,
} from '@/data/item-images';
import type { MenuItem } from '@/types';

function isCustomUpload(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.includes('/storage/v1/object/') ||
    trimmed.includes('.supabase.co/storage/') ||
    trimmed.includes('/menu-images/') ||
    (trimmed.startsWith('/images/') && !trimmed.includes('placeholder'))
  );
}

export function isAdminUploadedImage(url?: string | null): boolean {
  return Boolean(url && isCustomUpload(url));
}

/** Pick the image URL to show customers (admin upload always wins) */
export function getMenuItemDisplayImage(
  item: Pick<MenuItem, 'name' | 'category_id' | 'image'> & {
    category?: { name: string } | null;
  }
): string {
  return resolveMenuItemImage(
    item.name,
    item.category_id,
    item.image,
    item.category?.name
  );
}

/** Stored admin upload wins; otherwise use name/category fallbacks */
export function resolveMenuItemImage(
  name: string,
  categoryId?: string,
  storedImage?: string | null,
  categoryName?: string
): string {
  const stored = storedImage?.trim();
  if (stored && isCustomUpload(stored)) return stored;

  const mapped = getMenuItemImageByName(name);
  if (mapped) return mapped;

  if (stored) return stored;

  const resolvedCategoryName =
    categoryName || (categoryId ? CATEGORY_ID_TO_NAME[categoryId] : undefined);
  if (resolvedCategoryName && CATEGORY_IMAGES[resolvedCategoryName]) {
    return CATEGORY_IMAGES[resolvedCategoryName];
  }

  return getGuaranteedFallbackImage(name);
}

export function resolveCategoryImage(categoryName: string, storedImage?: string | null): string {
  if (storedImage && isCustomUpload(storedImage)) return storedImage;
  return CATEGORY_IMAGES[categoryName] || getGuaranteedFallbackImage(categoryName);
}

export { CATEGORY_IMAGES };
