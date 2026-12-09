import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { HOTEL_WEBSITE_URL } from '@/data/hero-slides';
import { DAROS_SOCIAL, DAROS_SOCIAL_ICONS, DAROS_TELEGRAM_HANDLE } from '@/constants/branding';

const SOCIAL_ICON_CLASS = 'block h-7 w-7 overflow-hidden rounded-md transition-opacity hover:opacity-90';

export function CustomerFooter() {
  const { restaurant, slug } = useRestaurant();
  const { t } = useLanguage();
  const basePath = `/r/${slug}`;
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const bookPhones = ['+251 901 725 572', '+251 461 810 518 / 19'];

  return (
    <footer className="relative bg-[#1a1a1c] text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 sm:py-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8 lg:px-8 lg:py-12">
        {/* Social */}
        <div>
          <p className="text-sm text-white/45">{t('connectSocial')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={DAROS_SOCIAL.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className={SOCIAL_ICON_CLASS}
              aria-label="Instagram"
            >
              <img
                src={DAROS_SOCIAL_ICONS.instagram}
                alt=""
                className="h-full w-full object-cover"
                draggable={false}
              />
            </a>
            <a
              href={DAROS_SOCIAL.tiktok}
              target="_blank"
              rel="noopener noreferrer"
              className={SOCIAL_ICON_CLASS}
              aria-label="TikTok"
            >
              <img
                src={DAROS_SOCIAL_ICONS.tiktok}
                alt=""
                className="h-full w-full object-cover"
                draggable={false}
              />
            </a>
            <a
              href={DAROS_SOCIAL.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className={SOCIAL_ICON_CLASS}
              aria-label="Telegram"
            >
              <img
                src={DAROS_SOCIAL_ICONS.telegram}
                alt=""
                className="h-full w-full object-cover"
                draggable={false}
              />
            </a>
          </div>
        </div>

        {/* Quick links */}
        <div>
          <h4 className="text-base font-bold text-white">{t('quickLinks')}</h4>
          <ul className="mt-4 space-y-2.5 font-display text-sm text-white/55">
            <li>
              <Link to={`${basePath}/about`} className="hover:text-primary">
                {t('aboutDaros')}
              </Link>
            </li>
            <li>
              <a
                href={`${HOTEL_WEBSITE_URL}#rooms`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary"
              >
                {t('ourBestRooms')}
              </a>
            </li>
            <li>
              <a
                href="https://www.darosinternationalhotel.com/gallery"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary"
              >
                {t('photoGallery')}
              </a>
            </li>
            <li>
              <a
                href="https://darosinternationalhotel.com/service"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary"
              >
                {t('service')}
              </a>
            </li>
            <li>
              <Link to={`${basePath}/menu`} className="hover:text-primary">
                {t('menu')}
              </Link>
            </li>
          </ul>
        </div>

        {/* Book online or call */}
        <div>
          <h4 className="text-base font-bold text-white">{t('bookOnlineOrCall')}</h4>
          <ul className="mt-4 space-y-2.5 font-display text-sm text-white/55">
            {bookPhones.map((p) => (
              <li key={p}>
                <a href={`tel:${p.replace(/\s|\//g, '')}`} className="hover:text-primary">
                  {p}
                </a>
              </li>
            ))}
            {restaurant?.phone && (
              <li>
                <a href={`tel:${restaurant.phone}`} className="hover:text-primary">
                  {restaurant.phone}
                </a>
              </li>
            )}
            <li>
              <a
                href={DAROS_SOCIAL.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-primary"
              >
                <img
                  src={DAROS_SOCIAL_ICONS.telegram}
                  alt=""
                  className="h-6 w-6 shrink-0 rounded-sm object-cover"
                  draggable={false}
                />
                <span>{DAROS_TELEGRAM_HANDLE}</span>
              </a>
            </li>
            <li>
              <Link to={`${basePath}/reservation`} className="text-primary hover:underline">
                {t('findATable')}
              </Link>
            </li>
          </ul>
        </div>

        {/* Location */}
        <div>
          <h4 className="text-base font-bold text-white">{t('ourLocation')}</h4>
          <p className="mt-4 font-display text-sm leading-relaxed text-white/55">
            {restaurant?.address || 'Arba Minch, South Region Ethiopia'}
          </p>
          {restaurant?.google_maps_url && (
            <a
              href={restaurant.google_maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
            >
              {t('viewOnMap')}
            </a>
          )}
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-white/40">
        <p>
          Copyright ©{new Date().getFullYear()} All rights reserved ♡{' '}
          <a
            href="https://t.me/kokotechsoln"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-400 hover:underline"
          >
            {t('developedBy')} KOKO tech soln
          </a>
        </p>
        <p className="mt-2 italic text-white/30">{t('priceNote')}</p>
      </div>

      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-24 right-5 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-lg transition-transform hover:scale-105 sm:bottom-8"
          aria-label="Back to top"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </footer>
  );
}
