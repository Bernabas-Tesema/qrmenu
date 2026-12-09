import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Send } from 'lucide-react';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { PageLoader } from '@/components/ui/Loading';
import { createReservation, lookupReservationsByEmail } from '@/services/api';
import { RESERVATION_BG } from '@/data/hero-slides';
import { cn } from '@/utils';
import type { Reservation } from '@/types';

type Step = 1 | 2 | 3 | 4;

const PEOPLE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const LUNCH_SLOTS = [
  '12:00 PM',
  '12:30 PM',
  '1:00 PM',
  '1:30 PM',
  '2:00 PM',
  '2:30 PM',
  '3:00 PM',
  '3:30 PM',
];

const DINNER_SLOTS = [
  '6:00 PM',
  '6:30 PM',
  '7:00 PM',
  '7:30 PM',
  '8:00 PM',
  '8:30 PM',
  '9:00 PM',
  '9:30 PM',
  '10:00 PM',
  '10:30 PM',
];

const OCCASIONS = [
  'Birthday',
  'Anniversary',
  'Business',
  'Date night',
  'Family gathering',
  'Other',
] as const;

const STEP_ACCENT = '#1a1510';

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatShortDate(d: Date) {
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatPeopleLabel(n: number) {
  return n === 1 ? '1 person' : `${n} people`;
}

export function ReservationPage() {
  const { restaurant, slug } = useRestaurant();
  const { t } = useLanguage();
  const basePath = `/r/${slug}`;

  const [step, setStep] = useState<Step>(1);
  const [people, setPeople] = useState<number | null>(null);
  const [date, setDate] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [occasion, setOccasion] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupResults, setLookupResults] = useState<Reservation[] | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const scrollToContent = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    scrollToContent();
  }, [step, submitted]);

  const today = useMemo(() => startOfDay(new Date()), []);

  const calendarDays = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [monthCursor]);

  const monthLabel = monthCursor.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!restaurant || !lookupEmail.trim()) return;
    setLookupLoading(true);
    try {
      const rows = await lookupReservationsByEmail(restaurant.id, lookupEmail.trim());
      setLookupResults(rows);
    } catch (error) {
      console.error('Failed to look up reservations', error);
      setLookupResults([]);
    } finally {
      setLookupLoading(false);
    }
  };

  if (!restaurant) return <PageLoader />;

  const steps = [
    {
      id: 1 as Step,
      label: people ? formatPeopleLabel(people) : t('stepPeople'),
      done: people !== null,
    },
    {
      id: 2 as Step,
      label: date ? formatShortDate(date) : t('stepDate'),
      done: date !== null,
    },
    {
      id: 3 as Step,
      label: time || t('stepTime'),
      done: time !== null,
    },
    {
      id: 4 as Step,
      label: t('stepSubmit'),
      done: submitted,
    },
  ];

  const selectPeople = (n: number) => {
    setPeople(n);
    setStep(2);
  };

  const selectDate = (d: Date) => {
    if (startOfDay(d) < today) return;
    setDate(d);
    setStep(3);
  };

  const selectTime = (slot: string) => {
    setTime(slot);
    setStep(4);
  };

  const validateSubmit = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = t('requiredField');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = t('invalidEmail');
    if (!phone.trim()) next.phone = t('requiredField');
    if (!accepted) next.terms = t('acceptTermsRequired');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateSubmit() || !people || !date || !time) return;

    setSubmitting(true);
    setErrors({});

    try {
      await createReservation({
        restaurant_id: restaurant.id,
        guest_name: name.trim(),
        guest_email: email.trim(),
        guest_phone: phone.trim(),
        party_size: people,
        reservation_date: date.toISOString().slice(0, 10),
        reservation_time: time,
        occasion: occasion || undefined,
        message: message.trim() || undefined,
      });
      setSubmitted(true);
      // Ensure confirmation is visible above the bottom cart bar
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : t('reservationSaveFailed');
      setErrors({ form: message });
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div ref={topRef} className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6">
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: STEP_ACCENT }}
        >
          <Check className="h-8 w-8" />
        </div>
        <h1 className="mt-6 font-display text-3xl font-semibold text-text-primary">
          {t('bookingConfirmed')}
        </h1>
        <p className="mt-3 text-text-secondary">{t('bookingConfirmedBlurb')}</p>
        <p className="mt-6 text-sm text-text-primary">
          {formatPeopleLabel(people!)} · {formatShortDate(date!)} · {time}
        </p>
        <p className="mt-4 text-sm text-text-secondary">{t('tableNumberPendingHint')}</p>
        <Link
          to={basePath}
          className="mt-10 inline-flex rounded-lg px-6 py-3 text-sm font-semibold text-white"
          style={{ backgroundColor: STEP_ACCENT }}
        >
          {t('home')}
        </Link>

        <div className="mt-12 border-t border-border pt-8 text-left">
          <h3 className="text-center text-lg font-semibold text-text-primary">
            {t('checkMyBooking')}
          </h3>
          <p className="mt-2 text-center text-sm text-text-secondary">
            {t('checkMyBookingHint')}
          </p>
          <form onSubmit={handleLookup} className="mt-5 flex flex-col gap-3 sm:flex-row">
            <input
              type="email"
              required
              value={lookupEmail}
              onChange={(e) => setLookupEmail(e.target.value)}
              placeholder={t('emailLabel')}
              className="flex-1 rounded-md border border-gray-300 px-3 py-2.5 text-sm focus:border-[#1a1510] focus:outline-none focus:ring-1 focus:ring-[#1a1510]"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="rounded-md px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: STEP_ACCENT }}
            >
              {lookupLoading ? t('loading') : t('checkStatus')}
            </button>
          </form>

          {lookupResults && (
            <div className="mt-5 space-y-3">
              {lookupResults.length === 0 ? (
                <p className="text-center text-sm text-text-secondary">{t('noBookingsFound')}</p>
              ) : (
                lookupResults.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-border bg-white p-4 text-sm shadow-sm"
                  >
                    <p className="font-semibold text-text-primary">
                      {r.reservation_date} · {r.reservation_time} · {r.party_size}{' '}
                      {r.party_size === 1 ? 'guest' : 'guests'}
                    </p>
                    <p className="mt-1 capitalize text-text-secondary">
                      {t('statusLabel')}: <span className="font-medium">{r.status}</span>
                    </p>
                    {r.status === 'confirmed' && r.table_number ? (
                      <p className="mt-2 text-base font-bold text-primary">
                        {t('yourTableNumber')}: {r.table_number}
                      </p>
                    ) : r.status === 'pending' ? (
                      <p className="mt-2 text-text-secondary">{t('awaitingTableAssignment')}</p>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={topRef}>
      <section className="relative overflow-hidden">
        <div className="relative min-h-[220px] sm:min-h-[280px]">
          <img
            src={RESERVATION_BG}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(13,10,8,0.55)_0%,rgba(13,10,8,0.2)_50%,rgba(13,10,8,0.08)_100%)]" />
          <div className="relative z-10 flex min-h-[220px] flex-col items-center justify-center px-4 py-10 text-center sm:min-h-[280px] sm:px-6">
            <div className="max-w-lg rounded-2xl border border-white/20 bg-black/25 px-6 py-6 shadow-lg backdrop-blur-[3px] sm:px-8">
              <h1 className="font-display text-2xl font-semibold text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.9)] sm:text-3xl">
                {t('bookATableAt')}{' '}
                <span className="font-bold">{restaurant.name}</span>
              </h1>
              {restaurant.address && (
                <p className="mt-2 text-sm text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.88)] sm:text-base">
                  {restaurant.address}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-lg px-4 py-8 sm:px-6 lg:py-12">
      {/* Stepper */}
      <div>
        <div className="relative flex justify-between">
          <div className="absolute left-6 right-6 top-5 h-px bg-gray-200" />
          {steps.map((s) => {
            const active = step === s.id;
            const complete = s.done && s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id < step) setStep(s.id);
                }}
                className="relative z-10 flex w-16 flex-col items-center gap-2"
              >
                <span
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition-colors',
                    complete || active
                      ? 'text-white'
                      : 'bg-gray-200 text-text-secondary'
                  )}
                  style={
                    complete || active
                      ? { backgroundColor: STEP_ACCENT }
                      : undefined
                  }
                >
                  {complete ? <Check className="h-5 w-5" /> : s.id}
                </span>
                <span
                  className={cn(
                    'text-center text-xs font-medium leading-tight',
                    active || complete ? 'text-text-primary' : 'text-gray-400'
                  )}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 1 — People */}
      {step === 1 && (
        <div className="mt-12">
          <p className="text-center text-sm text-text-secondary">
            {restaurant.name}
            {restaurant.address ? ` — ${restaurant.address}` : ''}
          </p>
          <p className="mt-4 text-center text-sm leading-relaxed text-text-secondary">
            {t('reservationDepositNote')}
          </p>
          <h2 className="mt-10 text-center text-2xl font-medium text-text-primary">
            {t('howManyPeople')}
          </h2>
          <div className="mt-8 grid grid-cols-4 gap-3 sm:gap-4">
            {PEOPLE_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => selectPeople(n)}
                className={cn(
                  'flex h-14 w-full items-center justify-center rounded-full text-base font-medium transition-colors',
                  people === n
                    ? 'text-white'
                    : 'bg-gray-100 text-text-primary hover:bg-gray-200'
                )}
                style={people === n ? { backgroundColor: STEP_ACCENT } : undefined}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 2 — Date */}
      {step === 2 && (
        <div className="mt-12">
          <h2 className="text-center text-2xl font-medium text-text-primary">
            {t('whichDay')}
          </h2>
          <div className="mt-8 flex items-center justify-between px-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() =>
                setMonthCursor(
                  new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1)
                )
              }
              className="rounded-full p-2 text-text-secondary hover:bg-gray-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="text-sm font-semibold text-text-primary">{monthLabel}</p>
            <button
              type="button"
              aria-label="Next month"
              onClick={() =>
                setMonthCursor(
                  new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1)
                )
              }
              className="rounded-full p-2 text-text-secondary hover:bg-gray-100"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-medium text-text-secondary">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((d, i) => {
              if (!d) return <div key={`e-${i}`} />;
              const disabled = startOfDay(d) < today;
              const selected = date ? sameDay(d, date) : false;
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  disabled={disabled}
                  onClick={() => selectDate(d)}
                  className={cn(
                    'mx-auto flex h-10 w-10 items-center justify-center rounded-full text-sm transition-colors',
                    disabled && 'cursor-not-allowed text-gray-300',
                    !disabled && !selected && 'text-text-secondary hover:bg-gray-100',
                    selected && 'font-semibold text-white'
                  )}
                  style={selected ? { backgroundColor: STEP_ACCENT } : undefined}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 3 — Time */}
      {step === 3 && (
        <div className="mt-12">
          <h2 className="text-center text-2xl font-medium text-text-primary">
            {t('whichTime')}
          </h2>

          <div className="mt-10">
            <h3 className="text-center text-sm font-semibold text-text-primary">{t('lunch')}</h3>
            <div className="mt-4 grid grid-cols-4 gap-3">
              {LUNCH_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => selectTime(slot)}
                  className={cn(
                    'rounded-full py-3 text-xs font-medium transition-colors sm:text-sm',
                    time === slot
                      ? 'text-white'
                      : 'bg-gray-100 text-text-primary hover:bg-gray-200'
                  )}
                  style={time === slot ? { backgroundColor: STEP_ACCENT } : undefined}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-10">
            <h3 className="text-center text-sm font-semibold text-text-primary">{t('dinner')}</h3>
            <div className="mt-4 grid grid-cols-4 gap-3">
              {DINNER_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => selectTime(slot)}
                  className={cn(
                    'rounded-full py-3 text-xs font-medium transition-colors sm:text-sm',
                    time === slot
                      ? 'text-white'
                      : 'bg-gray-100 text-text-primary hover:bg-gray-200'
                  )}
                  style={time === slot ? { backgroundColor: STEP_ACCENT } : undefined}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {restaurant.phone && (
            <p className="mt-8 text-center text-xs leading-relaxed text-text-secondary">
              {t('needHelpBooking')}{' '}
              <a href={`tel:${restaurant.phone}`} className="font-medium text-text-primary underline">
                {restaurant.phone}
              </a>
            </p>
          )}
        </div>
      )}

      {/* Step 4 — Submit */}
      {step === 4 && (
        <form onSubmit={handleSubmit} className="mt-12 space-y-5">
          <h2 className="text-xl font-medium text-text-primary">{t('yourContactInfo')}</h2>

          <FloatingField
            label={t('nameLabel')}
            value={name}
            onChange={setName}
            error={errors.name}
          />
          <FloatingField
            label={t('emailLabel')}
            type="email"
            value={email}
            onChange={setEmail}
            error={errors.email}
          />
          <FloatingField
            label={t('phone')}
            type="tel"
            value={phone}
            onChange={setPhone}
            error={errors.phone}
            hint={t('ethiopiaPhoneHint')}
          />
          <FloatingField
            label={t('messageOptional')}
            value={message}
            onChange={setMessage}
            multiline
          />

          <div className="relative">
            <select
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="peer w-full appearance-none rounded-md border border-gray-300 bg-white px-3 pb-2.5 pt-5 text-sm text-text-primary focus:border-[#1a1510] focus:outline-none focus:ring-1 focus:ring-[#1a1510]"
            >
              <option value="">{t('selectOptional')}</option>
              {OCCASIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <label className="pointer-events-none absolute left-3 top-1.5 text-xs text-text-secondary">
              {t('occasion')}
            </label>
            <p className="mt-1 text-xs text-text-secondary">{t('selectAnOption')}</p>
          </div>

          <label className="flex items-start gap-3 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300"
            />
            <span>
              {t('acceptTermsPrefix')}{' '}
              <a href={`${basePath}/about`} className="underline">
                {t('termsAndConditions')}
              </a>
            </span>
          </label>
          {errors.terms && <p className="text-xs text-error">{errors.terms}</p>}
          {errors.form && <p className="text-xs text-error">{errors.form}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: STEP_ACCENT }}
          >
            {submitting ? t('loading') : t('submitBooking')}
            {!submitting && <Send className="h-4 w-4" />}
          </button>
        </form>
      )}

      {/* Guest booking status / table number lookup */}
      <div className="mt-14 border-t border-border pt-10">
        <h3 className="text-center text-lg font-semibold text-text-primary">
          {t('checkMyBooking')}
        </h3>
        <p className="mt-2 text-center text-sm text-text-secondary">
          {t('checkMyBookingHint')}
        </p>
        <form onSubmit={handleLookup} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input
            type="email"
            required
            value={lookupEmail}
            onChange={(e) => setLookupEmail(e.target.value)}
            placeholder={t('emailLabel')}
            className="flex-1 rounded-md border border-gray-300 px-3 py-2.5 text-sm focus:border-[#1a1510] focus:outline-none focus:ring-1 focus:ring-[#1a1510]"
          />
          <button
            type="submit"
            disabled={lookupLoading}
            className="rounded-md px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            style={{ backgroundColor: STEP_ACCENT }}
          >
            {lookupLoading ? t('loading') : t('checkStatus')}
          </button>
        </form>

        {lookupResults && (
          <div className="mt-5 space-y-3">
            {lookupResults.length === 0 ? (
              <p className="text-center text-sm text-text-secondary">{t('noBookingsFound')}</p>
            ) : (
              lookupResults.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-border bg-white p-4 text-sm shadow-sm"
                >
                  <p className="font-semibold text-text-primary">
                    {r.reservation_date} · {r.reservation_time} · {r.party_size}{' '}
                    {r.party_size === 1 ? 'guest' : 'guests'}
                  </p>
                  <p className="mt-1 capitalize text-text-secondary">
                    {t('statusLabel')}: <span className="font-medium">{r.status}</span>
                  </p>
                  {r.status === 'confirmed' && r.table_number ? (
                    <p className="mt-2 text-base font-bold text-primary">
                      {t('yourTableNumber')}: {r.table_number}
                    </p>
                  ) : r.status === 'pending' ? (
                    <p className="mt-2 text-text-secondary">{t('awaitingTableAssignment')}</p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

function FloatingField({
  label,
  value,
  onChange,
  error,
  hint,
  type = 'text',
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  type?: string;
  multiline?: boolean;
}) {
  const shared =
    'peer w-full rounded-md border border-gray-300 bg-white px-3 pb-2.5 pt-5 text-sm text-text-primary placeholder-transparent focus:border-[#1a1510] focus:outline-none focus:ring-1 focus:ring-[#1a1510]';

  return (
    <div>
      <div className="relative">
        {multiline ? (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={label}
            rows={3}
            className={cn(shared, 'resize-y')}
          />
        ) : (
          <input
            type={type}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={label}
            className={shared}
          />
        )}
        <label className="pointer-events-none absolute left-3 top-1.5 text-xs text-text-secondary">
          {label}
        </label>
      </div>
      {error && <p className="mt-1 text-xs text-error">{error}</p>}
      {hint && !error && <p className="mt-1 text-xs text-text-secondary">{hint}</p>}
    </div>
  );
}
