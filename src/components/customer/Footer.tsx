import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Facebook, Instagram, MessageCircle, Youtube } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { HOTEL_WEBSITE_URL } from '@/data/hero-slides';

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .55.04.81.11v-3.55a6.37 6.37 0 0 0-.81-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V9.32a8.27 8.27 0 0 0 4.84 1.56V7.42a4.85 4.85 0 0 1-1.08-.73z" />
    </svg>
  );
}

export function CustomerFooter() {
  const { restaurant, slug } = useRestaurant();
  const { t } = useLanguage();
  const basePath = `/r/${slug}`;
  const social = restaurant?.social_links;
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const bookPhones = ['+251 901 725 572', '+251 461 810 518 / 19'];
  const bookEmails = [
    'reservation@darosinternationalhotel.com',
    restaurant?.email || 'info@darosinternationalhotel.com',
  ];

  return (
    <footer className="relative bg-[#1a1a1c] text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 sm:py-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8 lg:px-8 lg:py-12">
        {/* Brand + social */}
        <div>
          {restaurant?.logo ? (
            <img
              src={restaurant.logo}
              alt={restaurant.name}
              className="h-16 w-16 rounded-full object-contain bg-white/5 p-1"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#1e3a5f] font-display text-2xl font-bold text-primary">
              DH
            </div>
          )}
          <p className="mt-4 text-sm text-white/45">{t('connectSocial')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {social?.facebook && (
              <a
                href={social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center bg-white/10 text-white transition-colors hover:bg-primary hover:text-text-primary"
                aria-label="Facebook"
              >
                <Facebook className="h-4 w-4" />
              </a>
            )}
            {social?.instagram && (
              <a
                href={social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center bg-white/10 text-white transition-colors hover:bg-primary hover:text-text-primary"
                aria-label="Instagram"
              >
                <Instagram className="h-4 w-4" />
              </a>
            )}
            {social?.tiktok && (
              <a
                href={social.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center bg-white/10 text-white transition-colors hover:bg-primary hover:text-text-primary"
                aria-label="TikTok"
              >
                <TikTokIcon className="h-4 w-4" />
              </a>
            )}
            {social?.youtube && (
              <a
                href={social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center bg-white/10 text-white transition-colors hover:bg-primary hover:text-text-primary"
                aria-label="YouTube"
              >
                <Youtube className="h-4 w-4" />
              </a>
            )}
            {social?.whatsapp && (
              <a
                href={social.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center bg-white/10 text-white transition-colors hover:bg-primary hover:text-text-primary"
                aria-label="WhatsApp"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
            )}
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
            {bookEmails.map((em) => (
              <li key={em}>
                <a href={`mailto:${em}`} className="break-all hover:text-primary">
                  {em}
                </a>
              </li>
            ))}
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
