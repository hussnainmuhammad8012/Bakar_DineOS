/**
 * POS-009 — i18n foundation (English + Urdu toggle)
 *
 * Simple key-based translation with RTL support for Urdu.
 * POS uses a toggle in the header bar; persisted in localStorage.
 */
import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

export type Locale = 'en' | 'ur';

interface I18nContextValue {
  locale: Locale;
  t: (key: string) => string;
  setLocale: (locale: Locale) => void;
  isRtl: boolean;
}

// ── Translation dictionaries ────────────────────────────────────────────────

const translations: Record<Locale, Record<string, string>> = {
  en: {
    // Navigation
    'nav.orders': 'Orders',
    'nav.menu': 'Menu',
    'nav.tables': 'Tables',
    'nav.reports': 'Reports',
    'nav.settings': 'Settings',
    'nav.shift': 'Shift',
    'nav.logout': 'Logout',

    // Order flow
    'order.new': 'New Order',
    'order.hold': 'Hold',
    'order.save': 'Save',
    'order.print': 'Print',
    'order.pay': 'Pay',
    'order.void': 'Void',
    'order.cancel': 'Cancel',
    'order.subtotal': 'Subtotal',
    'order.tax': 'Tax',
    'order.total': 'Total',
    'order.discount': 'Discount',
    'order.service_charge': 'Service Charge',
    'order.items': 'Items',
    'order.dine_in': 'Dine In',
    'order.takeaway': 'Takeaway',
    'order.delivery': 'Delivery',

    // Payment
    'payment.cash': 'Cash',
    'payment.card': 'Card',
    'payment.online': 'Online',
    'payment.split': 'Split Payment',
    'payment.change': 'Change',
    'payment.amount_received': 'Amount Received',
    'payment.complete': 'Complete Payment',

    // Shift
    'shift.open': 'Open Shift',
    'shift.close': 'Close Shift',
    'shift.opening_float': 'Opening Float',
    'shift.cash_count': 'Cash Count',
    'shift.denomination': 'Denomination',
    'shift.expected': 'Expected',
    'shift.actual': 'Actual',
    'shift.difference': 'Difference',

    // Common
    'common.search': 'Search',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.confirm': 'Confirm',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.add': 'Add',
    'common.qty': 'Qty',
    'common.price': 'Price',
    'common.name': 'Name',
    'common.offline': 'Offline',
    'common.online': 'Online',
    'common.syncing': 'Syncing...',
    'common.pending': 'Pending',
  },

  ur: {
    // Navigation
    'nav.orders': 'آرڈرز',
    'nav.menu': 'مینیو',
    'nav.tables': 'ٹیبلز',
    'nav.reports': 'رپورٹس',
    'nav.settings': 'سیٹنگز',
    'nav.shift': 'شفٹ',
    'nav.logout': 'لاگ آؤٹ',

    // Order flow
    'order.new': 'نیا آرڈر',
    'order.hold': 'ہولڈ',
    'order.save': 'محفوظ',
    'order.print': 'پرنٹ',
    'order.pay': 'ادائیگی',
    'order.void': 'واپس',
    'order.cancel': 'منسوخ',
    'order.subtotal': 'ذیلی کل',
    'order.tax': 'ٹیکس',
    'order.total': 'کل',
    'order.discount': 'رعایت',
    'order.service_charge': 'سروس چارج',
    'order.items': 'آئٹمز',
    'order.dine_in': 'ڈائن ان',
    'order.takeaway': 'ٹیک اوے',
    'order.delivery': 'ڈلیوری',

    // Payment
    'payment.cash': 'نقد',
    'payment.card': 'کارڈ',
    'payment.online': 'آن لائن',
    'payment.split': 'تقسیم ادائیگی',
    'payment.change': 'واپسی',
    'payment.amount_received': 'وصول شدہ رقم',
    'payment.complete': 'ادائیگی مکمل',

    // Shift
    'shift.open': 'شفٹ شروع',
    'shift.close': 'شفٹ بند',
    'shift.opening_float': 'ابتدائی رقم',
    'shift.cash_count': 'نقدی گنتی',
    'shift.denomination': 'کرنسی نوٹ',
    'shift.expected': 'متوقع',
    'shift.actual': 'اصل',
    'shift.difference': 'فرق',

    // Common
    'common.search': 'تلاش',
    'common.save': 'محفوظ',
    'common.cancel': 'منسوخ',
    'common.confirm': 'تصدیق',
    'common.delete': 'حذف',
    'common.edit': 'ترمیم',
    'common.add': 'شامل',
    'common.qty': 'تعداد',
    'common.price': 'قیمت',
    'common.name': 'نام',
    'common.offline': 'آف لائن',
    'common.online': 'آن لائن',
    'common.syncing': 'ہم آہنگی...',
    'common.pending': 'زیر التوا',
  },
};

// ── Context ─────────────────────────────────────────────────────────────────

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  t: (key) => key,
  setLocale: () => {},
  isRtl: false,
});

export function useI18n() {
  return useContext(I18nContext);
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('pos-locale') as Locale) ?? 'en';
    }
    return 'en';
  });

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    if (typeof window !== 'undefined') {
      localStorage.setItem('pos-locale', newLocale);
      document.documentElement.dir = newLocale === 'ur' ? 'rtl' : 'ltr';
      document.documentElement.lang = newLocale;
    }
  }, []);

  const t = useCallback((key: string): string => {
    return translations[locale]?.[key] ?? translations['en']?.[key] ?? key;
  }, [locale]);

  const value = useMemo(() => ({
    locale,
    t,
    setLocale,
    isRtl: locale === 'ur',
  }), [locale, t, setLocale]);

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

/**
 * Language toggle button for the POS header.
 */
export function LanguageToggle() {
  const { locale, setLocale } = useI18n();

  return (
    <button
      onClick={() => setLocale(locale === 'en' ? 'ur' : 'en')}
      style={{
        padding: '6px 12px',
        borderRadius: '6px',
        border: '1px solid var(--c-border, #444)',
        background: 'transparent',
        color: 'var(--c-text-primary, #fff)',
        cursor: 'pointer',
        fontSize: '13px',
        fontWeight: 600,
      }}
      title={locale === 'en' ? 'Switch to Urdu' : 'Switch to English'}
    >
      {locale === 'en' ? 'اُردو' : 'EN'}
    </button>
  );
}
