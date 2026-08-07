import {
  getMenuItemDisplayImage,
  isAdminUploadedImage,
} from '@/data/menu-images';
import { PLACEHOLDER_IMAGE } from '@/data/item-images';
import type { MenuItem } from '@/types';

type MenuItemLike = Pick<MenuItem, 'name' | 'category_id' | 'image'> & {
  category?: { name: string } | null;
};

/** Image shown on the customer menu */
export function displayMenuItemImage(item: MenuItemLike): string {
  return getMenuItemDisplayImage(item);
}

/** When an image fails, keep admin uploads visible (placeholder) — don't swap to stock photos */
export function menuItemImageErrorFallback(
  item: MenuItemLike,
  attempt: number
): string | null {
  if (isAdminUploadedImage(item.image)) {
    return PLACEHOLDER_IMAGE;
  }

  if (attempt === 0) {
    return getMenuItemDisplayImage({ ...item, image: null });
  }

  return attempt >= 2 ? PLACEHOLDER_IMAGE : null;
}
