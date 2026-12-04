import { Link, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Menu, X, Home, UtensilsCrossed, Grid3X3, Info, Phone, MapPin, Receipt } from 'lucide-react';
import { cn } from '@/utils';
import { useRestaurant } from '@/contexts/RestaurantContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { LanguageSwitch } from '@/components/ui/LanguageSwitch';
import { DAROS_LOGO } from '@/constants/branding';

export function CustomerNavbar() {
  const { slug } = useRestaurant();
  const { t } = useLanguage();
  const { tableNumber, recentOrderIds } = useCart();
  const latestOrderId = recentOrderIds[0];
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const basePath = `/r/${slug}`;

  const navLinks = [
    { to: '', label: t('home'), icon: Home },
    { to: 'menu', label: t('menu'), icon: UtensilsCrossed },
    { to: 'categories', label: t('categories'), icon: Grid3X3 },
    { to: 'about', label: t('about'), icon: Info },
    { to: 'contact', label: t('contact'), icon: Phone },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const isActive = (path: string) => {
    const full = path ? `${basePath}/${path}` : basePath;
    return location.pathname === full || location.pathname === `${full}/`;
  };

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-40 transition-all duration-300',
        scrolled ? 'bg-white/95 backdrop-blur-md shadow-sm' : 'bg-white/80 backdrop-blur-sm'
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to={basePath} className="flex items-center">
          <img
            src={DAROS_LOGO}
            alt="Daros Hotel"
            className="h-14 w-auto max-w-[160px] object-contain sm:h-16 sm:max-w-[180px]"
            draggable={false}
          />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map(({ to, label }) => (
            <Link
              key={to}
              to={to ? `${basePath}/${to}` : basePath}
              className={cn(
                'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                isActive(to)
                  ? 'text-primary bg-primary/10'
                  : 'text-text-secondary hover:text-primary hover:bg-primary/5'
              )}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitch />
          {tableNumber && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-text-primary">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              {t('table')} {tableNumber}
            </span>
          )}
          {latestOrderId && (
            <Link
              to={`${basePath}/order/${latestOrderId}`}
              className="rounded-full p-2 text-text-primary hover:bg-primary/10"
              aria-label={t('myOrders')}
              title={t('myOrders')}
            >
              <Receipt className="h-5 w-5" />
            </Link>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-2 text-text-primary md:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-border bg-white px-4 py-4 md:hidden animate-slide-up">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to ? `${basePath}/${to}` : basePath}
              className={cn(
                'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors',
                isActive(to) ? 'text-primary bg-primary/10' : 'text-text-secondary hover:bg-gray-50'
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
