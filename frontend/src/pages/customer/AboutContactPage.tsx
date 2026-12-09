import { Link } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import {
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  Sparkles,
  Send,
} from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { createContactMessage } from '@/services/api';
import {
  ABOUT_COLLAGE_IMAGES,
  ABOUT_COMPANY_HEADING,
  HOTEL_WEBSITE_URL,
} from '@/data/hero-slides';
import {
  ABOUT_FEATURE_ICONS,
  ABOUT_PAGE_CITY,
  ABOUT_PAGE_FEATURES,
  ABOUT_PAGE_INTRO,
} from '@/data/about-page';

export function AboutPage() {
  const { restaurant } = useRestaurant();
  const { t } = useLanguage();
  const collageMain = ABOUT_COLLAGE_IMAGES[0];
  const collageSecondary = ABOUT_COLLAGE_IMAGES[1];

  return (
    <div className="bg-gray-50">
      {/* Page hero with dimmed header image */}
      <section className="relative overflow-hidden bg-[#1a1615] px-4 py-16 text-center sm:px-6 sm:py-20">
        <img
          src="/images/moonlight-exterior.jpg"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1a1615]/75 via-[#1a1615]/65 to-[#1a1615]/85" />
        <div className="relative mx-auto max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#E6C7A8]">
            {t('about')}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">
            {t('about')}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-white/80 sm:text-base">
            {ABOUT_COMPANY_HEADING} — Hawassa, Ethiopia
          </p>
        </div>
      </section>

      {/* Company intro + collage */}
      <section className="relative overflow-hidden bg-white py-14 sm:py-20">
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
                <p className="max-w-[11rem] text-sm font-medium leading-snug text-white sm:max-w-[13rem] sm:text-base">
                  {t('vastExperience')}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:pl-4">
            <p className="font-display text-base italic text-primary sm:text-lg">
              {t('aboutOurCompany')}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#262120] sm:text-4xl">
              {ABOUT_COMPANY_HEADING}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-text-secondary">{ABOUT_PAGE_INTRO}</p>
            <a
              href={HOTEL_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-2 rounded-xl border border-[#C89B6E]/60 bg-[#262120] px-8 py-3 text-xs font-semibold uppercase tracking-wider text-[#E6C7A8] transition-colors hover:bg-[#C89B6E] hover:text-[#1F1B1A]"
            >
              {t('discoverMore')}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* City highlight band */}
      <section className="border-y border-primary/20 bg-primary/10 px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#262120] sm:text-3xl">
            {t('arbaminchTitle')}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary">{ABOUT_PAGE_CITY}</p>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.2em] text-primary">
            {t('keyFeatures')}
          </p>
        </div>
      </section>

      {/* Feature cards */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {ABOUT_PAGE_FEATURES.map((feature, index) => {
            const Icon =
              ABOUT_FEATURE_ICONS[feature.icon as keyof typeof ABOUT_FEATURE_ICONS];
            return (
              <article
                key={feature.id}
                className="group overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <img
                    src={feature.image}
                    alt={feature.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1a1510]/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white shadow">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="font-display text-lg font-semibold text-white drop-shadow">
                      {feature.title}
                    </h3>
                  </div>
                </div>
                <div className="p-5">
                  <p className="text-sm leading-relaxed text-text-secondary">{feature.text}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-center rounded-2xl bg-[#1a1510] p-8 text-white shadow-sm sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-semibold">{t('visitDaros')}</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/75">
              {t('visitDarosBlurb')}
            </p>
            {restaurant?.address && (
              <p className="mt-4 flex items-start gap-2 text-sm text-white/70">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {restaurant.address}
              </p>
            )}
          </div>
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-0 lg:shrink-0">
            <Link
              to={`/r/${restaurant?.slug || 'daros-hotel'}/reservation`}
              className="inline-flex rounded-xl bg-[#C89B6E] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#1F1B1A] transition-colors hover:bg-[#D9B189]"
            >
              {t('findATable')}
            </Link>
            <Link
              to={`/r/${restaurant?.slug || 'daros-hotel'}/menu`}
              className="inline-flex rounded-xl border border-[#C89B6E] bg-[#262120] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[#E6C7A8] transition-colors hover:bg-[#C89B6E] hover:text-[#1F1B1A]"
            >
              {t('viewMenus')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const { restaurant, slug } = useRestaurant();
  const { t } = useLanguage();
  const basePath = `/r/${slug}`;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = t('requiredField');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = t('invalidEmail');
    if (!subject.trim()) next.subject = t('requiredField');
    if (!message.trim() || message.trim().length < 5) next.message = t('requiredField');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!restaurant || !validate()) return;

    setSending(true);
    try {
      await createContactMessage({
        restaurant_id: restaurant.id,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        subject: subject.trim(),
        message: message.trim(),
      });

      if (restaurant.email) {
        const mailSubject = encodeURIComponent(`[Daros Contact] ${subject.trim()}`);
        const mailBody = encodeURIComponent(
          [
            `From: ${name.trim()}`,
            `Email: ${email.trim()}`,
            phone.trim() ? `Phone: ${phone.trim()}` : '',
            '',
            message.trim(),
          ]
            .filter(Boolean)
            .join('\n')
        );
        window.open(`mailto:${restaurant.email}?subject=${mailSubject}&body=${mailBody}`, '_blank');
      }

      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } catch {
      setErrors({ form: t('contactFormFailed') });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-gray-50">
      <section className="relative overflow-hidden bg-[#1a1510] px-4 py-14 text-center sm:px-6 sm:py-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 30% 20%, rgba(241,178,51,0.35), transparent 45%)',
          }}
        />
        <div className="relative mx-auto max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-primary">
            {t('contact')}
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">
            {t('getInTouch')}
          </h1>
          <p className="mt-4 text-sm text-white/75 sm:text-base">{t('contactSubtitle')}</p>
          <Link
            to={`${basePath}/reservation`}
            className="mt-8 inline-flex bg-primary px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-primary-hover"
          >
            {t('findATable')}
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-5 lg:gap-10">
          {/* Contact details */}
          <div className="space-y-4 lg:col-span-2">
            <h2 className="font-display text-xl font-semibold text-text-primary">
              {t('contactDetails')}
            </h2>

            {restaurant?.address && (
              <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-primary/10 p-2.5">
                    <MapPin className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">{t('address')}</h3>
                    <p className="mt-1 text-sm text-text-secondary">{restaurant.address}</p>
                    {restaurant.google_maps_url && (
                      <a
                        href={restaurant.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:text-primary-hover"
                      >
                        {t('viewOnMap')} <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

            {restaurant?.phone && (
              <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-primary/10 p-2.5">
                    <Phone className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">{t('phone')}</h3>
                    <a
                      href={`tel:${restaurant.phone}`}
                      className="mt-1 block text-sm text-text-secondary hover:text-primary"
                    >
                      {restaurant.phone}
                    </a>
                  </div>
                </div>
              </div>
            )}

            {restaurant?.email && (
              <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-primary/10 p-2.5">
                    <Mail className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">{t('emailLabel')}</h3>
                    <a
                      href={`mailto:${restaurant.email}`}
                      className="mt-1 block break-all text-sm text-text-secondary hover:text-primary"
                    >
                      {restaurant.email}
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Message form */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-2">
                <Send className="h-5 w-5 text-primary" />
                <h2 className="font-display text-xl font-semibold text-text-primary">
                  {t('writeToUs')}
                </h2>
              </div>

              {sent ? (
                <div className="mt-8 rounded-xl bg-success/10 px-5 py-6 text-center">
                  <p className="font-medium text-success">{t('contactFormSuccess')}</p>
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="mt-4 text-sm font-medium text-primary hover:underline"
                  >
                    {t('sendMessage')}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label={t('nameLabel')}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      error={errors.name}
                      placeholder={t('nameLabel')}
                    />
                    <Input
                      label={t('emailLabel')}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      error={errors.email}
                      placeholder={t('emailLabel')}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label={t('phone')}
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t('ethiopiaPhoneHint')}
                    />
                    <Input
                      label={t('subjectLabel')}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      error={errors.subject}
                      placeholder={t('subjectLabel')}
                    />
                  </div>
                  <Textarea
                    label={t('messageLabel')}
                    rows={6}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    error={errors.message}
                    placeholder={t('messageLabel')}
                  />
                  {errors.form && <p className="text-xs text-error">{errors.form}</p>}
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-white transition-colors hover:bg-primary-hover disabled:opacity-60 sm:w-auto"
                  >
                    {sending ? t('loading') : t('sendMessage')}
                    {!sending && <Send className="h-4 w-4" />}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
