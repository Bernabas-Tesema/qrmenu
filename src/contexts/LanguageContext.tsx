import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  translations,
  categoryNamesAm,
  type Lang,
  type TranslationKey,
} from '@/i18n/translations';

interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey) => string;
  /** Category name in the current language. Accepts a category object or a plain name. */
  translateCategory: (category: string | { name: string; name_am?: string | null }) => string;
  /** Pick `field_am` in Amharic mode when it has a value, otherwise `field`. */
  localize: <T extends object>(obj: T | null | undefined, field: keyof T & string) => string;
  /** The other language's text, shown as a subtitle (e.g. English name under Amharic). */
  secondary: <T extends object>(obj: T | null | undefined, field: keyof T & string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'daros-lang';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'am' ? 'am' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang === 'am' ? 'am' : 'en';
  }, [lang]);

  const setLang = (next: Lang) => setLangState(next);

  const t = (key: TranslationKey) => translations[lang][key] ?? translations.en[key];

  const read = (obj: object | null | undefined, key: string): string => {
    if (!obj) return '';
    const value = (obj as Record<string, unknown>)[key];
    return typeof value === 'string' ? value.trim() : value == null ? '' : String(value);
  };

  const localize = <T extends object>(obj: T | null | undefined, field: keyof T & string) => {
    const base = read(obj, field);
    if (lang !== 'am') return base;
    return read(obj, `${field}_am`) || base;
  };

  const secondary = <T extends object>(obj: T | null | undefined, field: keyof T & string) => {
    const base = read(obj, field);
    const am = read(obj, `${field}_am`);
    if (!am || am === base) return '';
    return lang === 'am' ? base : am;
  };

  const translateCategory = (category: string | { name: string; name_am?: string | null }) => {
    const name = typeof category === 'string' ? category : category.name;
    if (lang !== 'am') return name;
    const stored = typeof category === 'string' ? '' : category.name_am?.trim();
    return stored || categoryNamesAm[name] || name;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, translateCategory, localize, secondary }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
