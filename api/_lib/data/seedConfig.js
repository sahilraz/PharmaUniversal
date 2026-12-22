import Config from '../models/Config.js';

export const DEFAULT_CURRENCIES = [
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

export const DEFAULT_BACKLINKS = [
  { label: 'FDA Drug Safety & Medications', url: 'https://www.fda.gov/drugs', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'NHS Medicines A-Z Guide', url: 'https://www.nhs.uk/medicines/', region: 'UK & London', rel: 'noopener noreferrer' },
  { label: 'MedlinePlus NIH Drug Info', url: 'https://medlineplus.gov/druginformation.html', region: 'USA & Global', rel: 'noopener noreferrer' },
  { label: 'Drugs.com Medication Guide', url: 'https://www.drugs.com/', region: 'Global', rel: 'noopener noreferrer' },
  { label: 'Mayo Clinic Drugs & Supplements', url: 'https://www.mayoclinic.org/drugs-supplements', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'WebMD Drugs & Medications', url: 'https://www.webmd.com/drugs/2/index', region: 'Global', rel: 'noopener noreferrer' },
  { label: 'NICE BNF Prescribing Guide', url: 'https://bnf.nice.org.uk/', region: 'UK & London', rel: 'noopener noreferrer' },
  { label: 'WHO Essential Medicines', url: 'https://www.who.int/groups/expert-committee-on-selection-and-use-of-essential-medicines', region: 'Global', rel: 'noopener noreferrer' }
];

export const DEFAULT_REGIONS = [
  { code: 'US', name: 'United States', hreflang: 'en-US', cityFocus: 'New York, Chicago, Los Angeles', deliveryNote: 'Express 2-4 Day US Delivery', seoTitleSuffix: 'USA' },
  { code: 'GB', name: 'United Kingdom & London', hreflang: 'en-GB', cityFocus: 'London, Manchester, Birmingham', deliveryNote: 'Next-Day & Express UK Dispatch', seoTitleSuffix: 'UK & London' },
  { code: 'CA', name: 'Canada', hreflang: 'en-CA', cityFocus: 'Toronto, Vancouver', deliveryNote: 'Tracked Express Shipping', seoTitleSuffix: 'Canada' },
  { code: 'AU', name: 'Australia', hreflang: 'en-AU', cityFocus: 'Sydney, Melbourne', deliveryNote: 'Fast International Shipping', seoTitleSuffix: 'Australia' },
  { code: 'EU', name: 'Europe', hreflang: 'de', cityFocus: 'Berlin, Paris, Madrid', deliveryNote: 'Discreet EU Fulfillment', seoTitleSuffix: 'Europe' }
];

async function seedConfig() {
  const config = await Config.findOne();
  if (!config) {
    await Config.create({
      siteName: 'Pharma Universal',
      tagline: 'A Trusted Online Pharmacy',
      logo: 'https://pharmauniversal.com/wp-content/uploads/2022/09/logo.png.webp',
      banners: [
        {
          image: 'https://pharmauniversal.com/wp-content/uploads/2023/08/pu-bnr-1.webp',
          title: 'Trusted Online Pharmacy',
          subtitle: 'Fast Discreet Delivery Across USA, UK, London & Worldwide',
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
        title: 'Pharma Universal - Trusted Online Pharmacy USA, UK & London',
        description: 'Buy verified pain relief, anxiety, and insomnia medications online with fast discreet delivery across the USA, UK, London, Canada, and Europe.',
        keywords: 'online pharmacy USA, online pharmacy UK, London online pharmacy, buy pain medication online, sleeping pills online UK USA, anxiety medication delivery, zopiclone, tramadol, alprazolam, diazepam, tapentadol, carisoprodol',
        ogImage: '/og-image.jpg',
        autoDetectHostname: true,
        robotsDirective: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
        targetRegions: DEFAULT_REGIONS,
        backlinks: DEFAULT_BACKLINKS
      },
      localization: {
        defaultLanguage: 'en-GB',
        enabledLanguages: ['en-GB', 'en-IN', 'en-US', 'es', 'fr', 'de', 'hi', 'ar', 'ja', 'pt']
      },
      currencies: DEFAULT_CURRENCIES,
      socialLinks: {
        facebook: 'https://facebook.com',
        twitter: 'https://twitter.com',
        instagram: 'https://instagram.com',
        vimeo: 'https://vimeo.com'
      }
    });
    console.log('Default config seeded');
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
      console.log('Default currencies & SEO backlinks updated on existing config');
    }
  }
}

export default seedConfig;
