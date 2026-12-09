import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageLoader } from '@/components/ui/Loading';
import { getImageUrl } from '@/utils';
import { DAROS_LOGO } from '@/constants/branding';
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
  'A welcoming dining destination in Hawassa, Ethiopia — great food, drinks, and memorable hospitality.';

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
  const { t } = useLanguage();
  const basePath = `/r/${slug}`;
  const isMobile = useIsMobile();
  const [slideIndex, setSlideIndex] = useState(0);

  const bannerFallback = getImageUrl(restaurant?.banner, HERO_SLIDE_IMAGES[0]);
  const slides = [
    bannerFallback,
    ...HERO_SLIDE_IMAGES.filter((src) => src !== bannerFallback && src !== restaurant?.banner),
  ];

  // Desktop only: rotate banner photos every 4 seconds. Mobile keeps the primary photo.
  useEffect(() => {
    if (isMobile || slides.length < 2) {
      setSlideIndex(0);
      return;
    }
    const id = window.setInterval(() => {
      setSlideIndex((i) => (i + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [isMobile, slides.length]);

  if (!restaurant) return <PageLoader />;

  const collageMain = ABOUT_COLLAGE_IMAGES[0];
  const collageSecondary = ABOUT_COLLAGE_IMAGES[1];
  const mobileBanner = HERO_MOBILE_BANNER;

  return (
    <div>
      {/* Hero — Moon Light Bar & Restaurant */}
      <section className="relative h-[68vh] min-h-[440px] overflow-hidden bg-[#1e1918] sm:h-[76vh] sm:min-h-[540px]">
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
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                i === slideIndex ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1a1615]/75 via-[#1a1615]/55 to-[#1a1615]/85" />
        <div className="relative flex h-full items-center justify-center">
          <div className="mx-auto w-full max-w-3xl px-4 text-center sm:px-6 lg:px-8">
            <div className="animate-slide-up">
              <img
                src={restaurant.logo || DAROS_LOGO}
                alt={restaurant.name}
                className="mx-auto mb-4 h-24 w-24 rounded-full border-2 border-[#C89B6E]/70 object-cover shadow-2xl sm:h-28 sm:w-28"
                draggable={false}
              />
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#E6C7A8] sm:text-sm">
                {t('welcomeTo')} · Hawassa
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-wide text-white sm:text-5xl md:text-6xl">
                {restaurant.name}
              </h1>
              {restaurant.welcome_message && (
                <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/90 line-clamp-3 sm:mt-5 sm:text-base sm:line-clamp-none">
                  {restaurant.welcome_message}
                </p>
              )}
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:mt-8 sm:flex-row sm:gap-4">
                <Link
                  to={`${basePath}/menu`}
                  className="inline-flex min-w-[170px] items-center justify-center rounded-xl bg-[#C89B6E] px-7 py-3.5 text-xs font-bold uppercase tracking-wider text-[#1F1B1A] shadow-lg transition-colors hover:bg-[#D9B189]"
                >
                  {t('viewMenus')}
                </Link>
                <Link
                  to={`${basePath}/reservation`}
                  className="inline-flex min-w-[170px] items-center justify-center rounded-xl border border-[#C89B6E] bg-[#262120]/80 px-7 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#E6C7A8] backdrop-blur-sm transition-colors hover:bg-[#C89B6E] hover:text-[#1F1B1A]"
                >
                  {t('findATable')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About & Signature Dishes */}
      <section className="bg-[#FAF7F4] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-[#262120] shadow-lg">
              <img
                src={collageMain}
                alt="Moon Light dishes"
                className="h-72 w-full object-cover sm:h-96"
              />
              {collageSecondary && (
                <img
                  src={collageSecondary}
                  alt="Moon Light Hawassa"
                  className="absolute bottom-3 right-3 hidden h-24 w-32 rounded-xl border-2 border-[#C89B6E] object-cover shadow-xl sm:block"
                />
              )}
              <div className="absolute bottom-3 left-3 rounded-lg bg-[#262120]/90 px-3 py-2 backdrop-blur-sm">
                <p className="max-w-[9rem] text-left text-xs font-medium leading-snug text-[#E6C7A8]">
                  {t('vastExperience')}
                </p>
              </div>
            </div>

            <div className="text-center md:text-left">
              <p className="font-display text-sm italic text-primary sm:text-base">
                {t('aboutOurCompany')}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-text-primary sm:text-3xl">
                {ABOUT_COMPANY_HEADING}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
                {HOME_ABOUT_BLURB}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3 md:justify-start">
                <Link
                  to={`${basePath}/menu`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#262120] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#E6C7A8] border border-[#C89B6E]/60 transition-colors hover:bg-[#C89B6E] hover:text-[#1F1B1A]"
                >
                  {t('viewMenus')}
                </Link>
                <a
                  href={HOTEL_WEBSITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#C89B6E]/70 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#262120] transition-colors hover:bg-[#262120] hover:text-[#E6C7A8]"
                >
                  {t('discoverMore')}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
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
                className="mt-6 inline-flex min-w-[160px] items-center justify-center rounded-xl bg-[#C89B6E] px-7 py-3 text-xs font-bold uppercase tracking-wider text-[#1F1B1A] shadow-lg transition-colors hover:bg-[#D9B189]"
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
