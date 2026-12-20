import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

const LanguageContext = createContext();

export const LANGUAGES = [
  { code: 'en-GB', label: 'English (UK)', short: 'UK', flag: '🇬🇧', region: 'UK & London' },
  { code: 'en-IN', label: 'English (India)', short: 'IN', flag: '🇮🇳', region: 'India' },
  { code: 'en-US', label: 'English (US)', short: 'US', flag: '🇺🇸', region: 'USA' },
  { code: 'es', label: 'Español', short: 'ES', flag: '🇪🇸', region: 'Spain / EU' },
  { code: 'fr', label: 'Français', short: 'FR', flag: '🇫🇷', region: 'France / EU' },
  { code: 'de', label: 'Deutsch', short: 'DE', flag: '🇩🇪', region: 'Germany / EU' },
  { code: 'hi', label: 'हिन्दी (Hindi)', short: 'HI', flag: '🇮🇳', region: 'India' },
  { code: 'ar', label: 'العربية (Arabic)', short: 'AR', flag: '🇦🇪', region: 'UAE' },
  { code: 'ja', label: '日本語 (Japanese)', short: 'JA', flag: '🇯🇵', region: 'Japan' },
  { code: 'pt', label: 'Português', short: 'PT', flag: '🇵🇹', region: 'Global' }
];

export const FALLBACK_CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar', rate: 1, localeCode: 'en-GB', localeLabel: 'UK English (USD)', flag: '🇬🇧', isActive: true },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', rate: 85, localeCode: 'en-IN', localeLabel: 'India English (INR)', flag: '🇮🇳', isActive: true },
  { code: 'GBP', symbol: '£', name: 'British Pound', rate: 0.79, localeCode: 'en-GB', localeLabel: 'UK / London (GBP)', flag: '🇬🇧', isActive: true },
  { code: 'EUR', symbol: '€', name: 'Euro', rate: 0.92, localeCode: 'de', localeLabel: 'Europe (EUR)', flag: '🇪🇺', isActive: true },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', rate: 1.38, localeCode: 'en-US', localeLabel: 'Canada (CAD)', flag: '🇨🇦', isActive: true },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', rate: 1.54, localeCode: 'en-GB', localeLabel: 'Australia (AUD)', flag: '🇦🇺', isActive: true },
  { code: 'AED', symbol: 'د.إ ', name: 'UAE Dirham', rate: 3.67, localeCode: 'ar', localeLabel: 'UAE (AED)', flag: '🇦🇪', isActive: true },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rate: 152, localeCode: 'ja', localeLabel: 'Japan (JPY)', flag: '🇯🇵', isActive: true },
  { code: 'CHF', symbol: 'CHF ', name: 'Swiss Franc', rate: 0.88, localeCode: 'fr', localeLabel: 'Switzerland (CHF)', flag: '🇨🇭', isActive: true },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', rate: 1.34, localeCode: 'en-GB', localeLabel: 'Singapore (SGD)', flag: '🇸🇬', isActive: true }
];

const TRANSLATIONS = {
  'en-US': {
    nav_home: 'HOME',
    nav_about: 'ABOUT US',
    nav_why_shop: 'Why shop with us',
    nav_safe_payment: 'Safe Payment',
    nav_faq: 'FAQ',
    nav_how_it_works: 'HOW IT WORKS',
    nav_contact: 'CONTACT US',
    nav_blog: 'BLOG',
    search_placeholder: 'Search for medicines...',
    select_options: 'SELECT OPTIONS',
    compare: 'Compare',
    comparing: 'Comparing',
    no_medicines: 'No medicines available',
    shop_now: 'Shop Now',
    offer_wall_badge: 'Special Deals',
    copy_code: 'Copy Code',
    copied: 'Copied!',
    claim_offer: 'Claim Offer',
    valid_until: 'Valid until',
    read_more: 'Read More',
    useful_pages: 'Useful Pages',
    top_sellers: 'Top Sellers',
    secured_by: 'Secured By',
    regions_served: 'Regions Served',
    trusted_resources: 'Trusted Health Resources'
  }
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
};

export const LanguageProvider = ({ config, isAdminRoute = false, children }) => {
  const enabledCodes = useMemo(() => {
    const list = config?.localization?.enabledLanguages;
    return Array.isArray(list) && list.length > 0 ? list : LANGUAGES.map((l) => l.code);
  }, [config]);

  const currencies = useMemo(() => {
    const list = config?.currencies;
    const raw = Array.isArray(list) && list.length > 0 ? list : FALLBACK_CURRENCIES;
    return raw.filter((c) => c && c.isActive !== false).slice(0, 10);
  }, [config]);

  const defaultLang = config?.localization?.defaultLanguage || 'en-GB';
  const defaultCurrency = currencies[0]?.code || 'USD';

  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem('siteLanguage') || defaultLang;
    } catch {
      return defaultLang;
    }
  });

  const [currencyCode, setCurrencyCode] = useState(() => {
    try {
      return localStorage.getItem('siteCurrency') || defaultCurrency;
    } catch {
      return defaultCurrency;
    }
  });

  useEffect(() => {
    if (!enabledCodes.includes(language)) {
      setLanguage(enabledCodes[0] || 'en-GB');
    }
  }, [enabledCodes, language]);

  useEffect(() => {
    if (currencies.length > 0 && !currencies.some((c) => c.code === currencyCode)) {
      setCurrencyCode(currencies[0].code);
    }
  }, [currencies, currencyCode]);

  useEffect(() => {
    try {
      localStorage.setItem('siteLanguage', language);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = isAdminRoute ? 'en' : language;
  }, [language, isAdminRoute]);

  useEffect(() => {
    try {
      localStorage.setItem('siteCurrency', currencyCode);
    } catch {
      // ignore storage errors
    }
  }, [currencyCode]);

  const availableLanguages = useMemo(
    () => LANGUAGES.filter((l) => enabledCodes.includes(l.code)),
    [enabledCodes]
  );

  const currentLanguageObj = useMemo(
    () => LANGUAGES.find((l) => l.code === language) || LANGUAGES[0],
    [language]
  );

  const activeCurrency = useMemo(
    () => currencies.find((c) => c.code === currencyCode) || currencies[0] || FALLBACK_CURRENCIES[0],
    [currencies, currencyCode]
  );

  const applyPreset = useCallback((currencyItem) => {
    if (!currencyItem) return;
    setCurrencyCode(currencyItem.code);
    if (currencyItem.localeCode && enabledCodes.includes(currencyItem.localeCode)) {
      setLanguage(currencyItem.localeCode);
    }
  }, [enabledCodes]);

  const convertPrice = useCallback((usdAmount) => {
    const num = Number(usdAmount) || 0;
    const rate = Number(activeCurrency?.rate) || 1;
    return num * rate;
  }, [activeCurrency]);

  const formatPrice = useCallback((usdAmount) => {
    const converted = convertPrice(usdAmount);
    const decimals = activeCurrency?.code === 'JPY' ? 0 : 2;
    const formattedNumber = converted.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return `${activeCurrency?.symbol || '$'}${formattedNumber}`;
  }, [convertPrice, activeCurrency]);

  const t = (key) => {
    return TRANSLATIONS['en-US'][key] || key;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        availableLanguages,
        currentLanguageObj,
        currencies,
        currencyCode,
        setCurrencyCode,
        activeCurrency,
        applyPreset,
        convertPrice,
        formatPrice,
        t
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};
