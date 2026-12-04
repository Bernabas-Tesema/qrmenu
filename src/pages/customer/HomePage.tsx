import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageLoader } from '@/components/ui/Loading';
import { getImageUrl } from '@/utils';
import {
  ABOUT_COLLAGE_IMAGES,
  ABOUT_COMPANY_HEADING,
  HERO_SLIDE_IMAGES,
  HERO_MOBILE_BANNER,
  RESERVATION_BG,
  HOTEL_WEBSITE_URL,
} from '@/data/hero-slides';

/** Short home-page about blurb (full story is on About page) */
const HOME_ABOUT_BLURB =
  'A luxurious haven in Arbaminch, Ethiopia — calm hospitality and memorable dining.';

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : true
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);

  return isMobile;
}

export function HomePage() {
  const { restaurant, slug } = useRestaurant();
  const { t, localize } = useLanguage();
  const basePath = `/r/${slug}`;
  const isMobile = useIsMobile();
  const [slideIndex, setSlideIndex] = useState(0);

  const bannerFallback = getImageUrl(restaurant?.banner, HERO_SLIDE_IMAGES[0]);
  const slides = [
    bannerFallback,
    ...HERO_SLIDE_IMAGES.filter((src) => src !== bannerFallback && src !== restaurant?.banner),
  ];

  // Desktop only: rotate banner photos. Mobile keeps the first photo only.
  useEffect(() => {
    if (isMobile || slides.length < 2) {
      setSlideIndex(0);
      return;
    }
    const id = window.setInterval(() => {
      setSlideIndex((i) => (i + 1) % slides.length);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isMobile, slides.length]);

  if (!restaurant) return <PageLoader />;

  const collageMain = ABOUT_COLLAGE_IMAGES[0];
  const mobileBanner = HERO_MOBILE_BANNER;

  return (
    <div>
      {/* Hero — mobile: hotel night photo; desktop: slideshow */}
      <section className="relative h-[60vh] min-h-[380px] overflow-hidden bg-[#1a1510] sm:h-[70vh] sm:min-h-[480px]">
        {isMobile ? (
          <img
            src={mobileBanner}
            alt={restaurant.name}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          slides.map((src, i) => (
            <img
              key={src}
              src={src}
              alt=""
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                i === slideIndex ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))
        )}
        <div className="absolute inset-0 bg-black/55" />
        <div className="relative flex h-full items-center justify-center">
          <div className="mx-auto w-full max-w-3xl px-4 text-center sm:px-6 lg:px-8">
            <div className="animate-slide-up">
              <p className="text-sm font-medium uppercase tracking-[0.2em] text-white sm:text-base">
                {t('welcomeTo')}
              </p>
              <h1 className="mt-2 whitespace-nowrap font-sans text-2xl font-bold uppercase tracking-wide text-white sm:text-4xl md:text-5xl lg:text-6xl">
                {restaurant.name}
              </h1>
              {localize(restaurant, 'welcome_message') && (
                <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/90 line-clamp-3 sm:mt-5 sm:text-base sm:line-clamp-none">
                  {localize(restaurant, 'welcome_message')}
                </p>
              )}
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:mt-8 sm:flex-row sm:gap-4">
                <Link
                  to={`${basePath}/menu`}
                  className="inline-flex min-w-[160px] items-center justify-center bg-primary px-6 py-3 text-xs font-semibold uppercase tracking-wider text-text-primary transition-colors hover:bg-primary-hover"
                >
                  {t('viewMenus')}
                </Link>
                <Link
                  to={`${basePath}/reservation`}
                  className="inline-flex min-w-[160px] items-center justify-center border border-primary bg-transparent px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-primary/10"
                >
                  {t('findATable')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About — compact + centered (no image on mobile) */}
      <section className="bg-white px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="relative mx-auto mb-5 hidden w-full overflow-hidden sm:mb-6 sm:block">
            <img
              src={collageMain}
              alt=""
              className="h-auto w-full object-contain shadow-md lg:h-[60vh] lg:object-cover"
            />
            <div className="absolute bottom-3 left-3 bg-[#2a2a2a] px-3 py-2">
              <p className="max-w-[9rem] text-left text-xs font-medium leading-snug text-white">
                {t('vastExperience')}
              </p>
            </div>
          </div>
          <p className="font-display text-sm italic text-primary sm:text-base">
            {t('aboutOurCompany')}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#1e3a5f] sm:text-3xl">
            {ABOUT_COMPANY_HEADING}
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-text-secondary">
            {HOME_ABOUT_BLURB}
          </p>
          <a
            href={HOTEL_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 bg-primary px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-primary-hover"
          >
            {t('discoverMore')}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      {/* Reservation — text overlaid on Daros dining room photo */}
      <section className="relative overflow-hidden">
        <div className="relative min-h-[420px] sm:min-h-[480px]">
          <img
            src={RESERVATION_BG}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          {/* Light edge-to-center tint — photo stays visible at the sides */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(13,10,8,0.55)_0%,rgba(13,10,8,0.2)_50%,rgba(13,10,8,0.08)_100%)]" />
          <div className="relative z-10 flex min-h-[420px] items-center justify-center px-5 py-10 text-center sm:min-h-[480px] sm:px-8">
            <div className="max-w-md rounded-2xl border border-white/20 bg-black/25 px-6 py-8 shadow-lg backdrop-blur-[3px] sm:px-8">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]">
                {t('bookATable')}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.9)] sm:text-4xl">
                {t('reservation')}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.88)] sm:text-base">
                {t('reservationIntro')}
              </p>
              <div className="mt-4 space-y-2 text-sm text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.88)] sm:text-base">
                <p>
                  <span className="font-bold text-primary">{t('lunch')}: </span>
                  {t('lunchHours')}
                </p>
                <p>
                  <span className="font-bold text-primary">{t('dinner')}: </span>
                  {t('dinnerHours')}
                </p>
              </div>
              <Link
                to={`${basePath}/reservation`}
                className="mt-6 inline-flex min-w-[160px] items-center justify-center bg-primary px-7 py-3 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-primary-hover"
              >
                {t('findATable')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
