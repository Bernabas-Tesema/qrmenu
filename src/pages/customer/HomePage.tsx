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
  ABOUT_COMPANY_TEXT,
  HERO_SLIDE_IMAGES,
  HOTEL_WEBSITE_URL,
  RESERVATION_TABLE_IMAGES,
} from '@/data/hero-slides';

export function HomePage() {
  const { restaurant, slug } = useRestaurant();
  const { t } = useLanguage();
  const basePath = `/r/${slug}`;
  const [slideIndex, setSlideIndex] = useState(0);

  const bannerFallback = getImageUrl(restaurant?.banner, HERO_SLIDE_IMAGES[0]);
  const slides = [
    bannerFallback,
    ...HERO_SLIDE_IMAGES.filter((src) => src !== bannerFallback && src !== restaurant?.banner),
  ];

  useEffect(() => {
    if (slides.length < 2) return;
    const id = window.setInterval(() => {
      setSlideIndex((i) => (i + 1) % slides.length);
    }, 1000);
    return () => window.clearInterval(id);
  }, [slides.length]);

  if (!restaurant) return <PageLoader />;

  const collageMain = ABOUT_COLLAGE_IMAGES[0];
  const collageSecondary = ABOUT_COLLAGE_IMAGES[1];

  return (
    <div>
      {/* Hero slideshow */}
      <section className="relative h-[70vh] min-h-[480px] overflow-hidden bg-[#1a1510]">
        {slides.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
              i === slideIndex ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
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
              {restaurant.welcome_message && (
                <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-white/90 sm:text-base">
                  {restaurant.welcome_message}
                </p>
              )}
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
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

      {/* About our company — previous collage layout */}
      <section className="relative overflow-hidden bg-white py-16 sm:py-20">
        <div
          className="pointer-events-none absolute left-0 top-12 h-40 w-40 opacity-40"
          style={{
            backgroundImage: 'radial-gradient(circle, #d1d5db 1.5px, transparent 1.5px)',
            backgroundSize: '14px 14px',
          }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
          <div className="relative mx-auto w-full max-w-lg lg:mx-0">
            <div className="relative">
              <img
                src={collageMain}
                alt=""
                className="aspect-[4/3] w-full object-cover shadow-lg"
              />
              <img
                src={collageSecondary}
                alt=""
                className="absolute -bottom-6 -right-4 hidden w-[55%] border-4 border-white object-cover shadow-xl sm:block sm:-right-8"
              />
              <div className="absolute bottom-4 left-0 bg-[#2a2a2a] px-5 py-3 sm:bottom-8">
                <p className="max-w-[10rem] text-sm font-medium leading-snug text-white sm:max-w-[12rem] sm:text-base">
                  {t('vastExperience')}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:pl-4">
            <p className="font-display text-base italic text-primary sm:text-lg">
              {t('aboutOurCompany')}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#1e3a5f] sm:text-4xl">
              {ABOUT_COMPANY_HEADING}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-text-secondary">
              {ABOUT_COMPANY_TEXT}
            </p>
            <a
              href={HOTEL_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-2 bg-primary px-8 py-3 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-primary-hover"
            >
              {t('discoverMore')}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* Reservation — larger box + stacked table images */}
      <section className="relative bg-white py-12 sm:py-16 lg:py-20">
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative grid items-center gap-8 lg:grid-cols-12 lg:gap-0">
            {/* Larger reservation text box */}
            <div className="relative z-20 lg:col-span-5 lg:pr-0">
              <div className="bg-white px-8 py-12 text-center shadow-md sm:px-10 sm:py-14 lg:-mr-10 lg:px-12 lg:py-16">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">
                  {t('bookATable')}
                </p>
                <h2 className="mt-4 font-display text-3xl font-bold text-[#1e3a5f] sm:text-4xl">
                  {t('reservation')}
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-text-secondary sm:text-base">
                  {t('reservationIntro')}
                </p>
                <div className="mt-6 space-y-3 text-sm text-text-secondary">
                  <p>
                    <span className="font-semibold text-[#1e3a5f]">{t('lunch')}</span>
                    <br />
                    {t('lunchHours')}
                  </p>
                  <p>
                    <span className="font-semibold text-[#1e3a5f]">{t('dinner')}</span>
                    <br />
                    {t('dinnerHours')}
                  </p>
                </div>
                <Link
                  to={`${basePath}/reservation`}
                  className="mt-8 inline-flex min-w-[180px] items-center justify-center bg-primary px-8 py-3.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-primary-hover"
                >
                  {t('findATable')}
                </Link>
              </div>
            </div>

            {/* Table images: base + overlay top-right */}
            <div className="relative z-10 lg:col-span-7">
              <div className="relative aspect-[4/3] w-full sm:aspect-[16/10]">
                <img
                  src={RESERVATION_TABLE_IMAGES.base}
                  alt=""
                  className="h-full w-full object-cover shadow-lg"
                />
                <img
                  src={RESERVATION_TABLE_IMAGES.overlay}
                  alt=""
                  className="absolute -top-4 right-0 w-[42%] border-4 border-white object-cover shadow-xl sm:-top-6 sm:right-4 sm:w-[38%] lg:-top-8 lg:right-6"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
