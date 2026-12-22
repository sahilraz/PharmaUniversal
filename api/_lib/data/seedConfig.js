import Config from '../models/Config.js';

export const DEFAULT_CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar', rate: 1, localeCode: 'en-US', localeLabel: 'United States (USD)', flag: '🇺🇸', isActive: true },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', rate: 1.38, localeCode: 'en-US', localeLabel: 'Canada (CAD)', flag: '🇨🇦', isActive: true },
  { code: 'GBP', symbol: '£', name: 'British Pound', rate: 0.79, localeCode: 'en-GB', localeLabel: 'UK (GBP)', flag: '🇬🇧', isActive: true },
  { code: 'EUR', symbol: '€', name: 'Euro', rate: 0.92, localeCode: 'de', localeLabel: 'Europe (EUR)', flag: '🇪🇺', isActive: true },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', rate: 1.54, localeCode: 'en-US', localeLabel: 'Australia (AUD)', flag: '🇦🇺', isActive: true },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', rate: 85, localeCode: 'en-IN', localeLabel: 'India English (INR)', flag: '🇮🇳', isActive: true },
  { code: 'AED', symbol: 'د.إ ', name: 'UAE Dirham', rate: 3.67, localeCode: 'ar', localeLabel: 'UAE (AED)', flag: '🇦🇪', isActive: true },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rate: 152, localeCode: 'ja', localeLabel: 'Japan (JPY)', flag: '🇯🇵', isActive: true },
  { code: 'CHF', symbol: 'CHF ', name: 'Swiss Franc', rate: 0.88, localeCode: 'fr', localeLabel: 'Switzerland (CHF)', flag: '🇨🇭', isActive: true },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', rate: 1.34, localeCode: 'en-US', localeLabel: 'Singapore (SGD)', flag: '🇸🇬', isActive: true }
];

export const DEFAULT_BACKLINKS = [
  { label: 'FDA Drug Safety & Medications', url: 'https://www.fda.gov/drugs', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'MedlinePlus (NIH) Drug Info', url: 'https://medlineplus.gov/druginformation.html', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'DailyMed (NIH) Drug Labels', url: 'https://dailymed.nlm.nih.gov/', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'CDC Medication Safety', url: 'https://www.cdc.gov/medication-safety/', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'Mayo Clinic Drugs & Supplements', url: 'https://www.mayoclinic.org/drugs-supplements', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'WebMD Drugs & Medications', url: 'https://www.webmd.com/drugs/2/index', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'Drugs.com US Drug Reference', url: 'https://www.drugs.com/', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'SAMHSA National Helpline (US)', url: 'https://www.samhsa.gov/find-help/national-helpline', region: 'USA', rel: 'noopener noreferrer' }
];

export const DEFAULT_REGIONS = [
  { code: 'US', name: 'United States (Nationwide)', hreflang: 'en-US', cityFocus: 'All 50 US States', deliveryNote: 'Express 2-4 Day US Delivery', seoTitleSuffix: 'USA' },
  { code: 'US-NE', name: 'Northeast US', hreflang: 'en-US', cityFocus: 'New York, Boston, Philadelphia, NJ', deliveryNote: '2-3 Day Tracked US Shipping', seoTitleSuffix: 'Northeast USA' },
  { code: 'US-MW', name: 'Midwest US', hreflang: 'en-US', cityFocus: 'Chicago, Detroit, Minneapolis, Columbus', deliveryNote: '2-4 Day Tracked US Shipping', seoTitleSuffix: 'Midwest USA' },
  { code: 'US-W', name: 'West Coast US', hreflang: 'en-US', cityFocus: 'Los Angeles, San Francisco, Seattle, Phoenix', deliveryNote: '2-4 Day Tracked US Shipping', seoTitleSuffix: 'West Coast USA' },
  { code: 'US-S', name: 'South US', hreflang: 'en-US', cityFocus: 'Miami, Houston, Dallas, Atlanta', deliveryNote: '2-4 Day Tracked US Shipping', seoTitleSuffix: 'South USA' },
  { code: 'US-ES', name: 'United States (Español)', hreflang: 'es-US', cityFocus: 'Miami, Los Angeles, Houston, New York', deliveryNote: 'Envío Rápido 2-4 Días EE. UU.', seoTitleSuffix: 'EE. UU.' }
];

export const DEFAULT_US_SEO = {
  title: 'Pharma Universal | Online Pharmacy in USA for Quality Medications',
  description: 'PharmaUniversal is a trusted online pharmacy in the USA. Fast, discreet 2-4 day tracked US delivery for pain relief, anxiety, sleep aids & wellness medications.',
  keywords: 'pharmauniversal, pharma universal, online pharmacy USA, buy medicine online USA, pain relief medication USA, anxiety relief medication, sleep aids online USA, discreet US shipping, online pharmacy United States, fast US delivery'
};

async function seedConfig() {
  const config = await Config.findOne();
  if (!config) {
    await Config.create({
      siteName: 'Pharma Universal',
      tagline: 'Trusted US Online Pharmacy',
      logo: 'https://pharmauniversal.com/wp-content/uploads/2022/09/logo.png.webp',
      banners: [
        {
          image: 'https://pharmauniversal.com/wp-content/uploads/2023/08/pu-bnr-1.webp',
          title: 'Trusted US Online Pharmacy',
          subtitle: 'Fast, Discreet Tracked Delivery Across All 50 US States',
          link: '/shop',
          isActive: true
        }
      ],
      contact: {
        address: '230 Oxford Rd Kenilworth, IL 60043 USA',
        email: 'info@pharmauniversal.com',
        phone: '+1 (123) 456-7890',
        supportEmail: 'support@pharmauniversal.com'
      },
      seo: {
        ...DEFAULT_US_SEO,
        ogImage: '/og-image.jpg',
        autoDetectHostname: true,
        robotsDirective: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
        targetRegions: DEFAULT_REGIONS,
        backlinks: DEFAULT_BACKLINKS
      },
      localization: {
        defaultLanguage: 'en-US',
        enabledLanguages: ['en-US', 'es', 'en-GB', 'en-IN', 'fr', 'de', 'hi', 'ar', 'ja', 'pt']
      },
      currencies: DEFAULT_CURRENCIES,
      socialLinks: {
        facebook: 'https://facebook.com',
        twitter: 'https://twitter.com',
        instagram: 'https://instagram.com',
        vimeo: 'https://vimeo.com'
      }
    });
    console.log('Default US config seeded');
  } else {
    let dirty = false;
    if (!Array.isArray(config.currencies) || config.currencies.length === 0) {
      config.currencies = DEFAULT_CURRENCIES;
      dirty = true;
    }
    if (!config.seo?.backlinks || config.seo.backlinks.length <= 3) {
      config.seo = config.seo || {};
      config.seo.backlinks = DEFAULT_BACKLINKS;
      dirty = true;
    }
    if (!config.seo?.targetRegions || config.seo.targetRegions.length === 0) {
      config.seo = config.seo || {};
      config.seo.targetRegions = DEFAULT_REGIONS;
      dirty = true;
    }
    if (!config.seo?.robotsDirective) {
      config.seo = config.seo || {};
      config.seo.robotsDirective = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
      dirty = true;
    }
    if (dirty) {
      await config.save();
      console.log('Default US SEO config updated on existing config');
    }
  }
}

export default seedConfig;
