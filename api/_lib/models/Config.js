import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema({
  image: { type: String, required: true },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  link: { type: String, default: '/shop' },
  isActive: { type: Boolean, default: true }
}, { _id: false });

const backlinkSchema = new mongoose.Schema({
  label: { type: String, required: true },
  url: { type: String, required: true },
  region: { type: String, default: 'Global' },
  rel: { type: String, default: 'noopener noreferrer' }
}, { _id: false });

const targetRegionSchema = new mongoose.Schema({
  code: { type: String, required: true },
  name: { type: String, required: true },
  hreflang: { type: String, required: true },
  cityFocus: { type: String, default: '' },
  deliveryNote: { type: String, default: '' },
  seoTitleSuffix: { type: String, default: '' }
}, { _id: false });

const currencySchema = new mongoose.Schema({
  code: { type: String, required: true, uppercase: true, trim: true },
  symbol: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  rate: { type: Number, required: true, default: 1 },
  localeCode: { type: String, default: 'en-US' },
  localeLabel: { type: String, default: '' },
  flag: { type: String, default: '🌐' },
  isActive: { type: Boolean, default: true }
}, { _id: false });

const configSchema = new mongoose.Schema({
  siteName: { type: String, default: 'Pharma Universal' },
  tagline: { type: String, default: 'A Trusted Online Pharmacy' },
  logo: { type: String, default: '/logo.png' },
  banners: { type: [bannerSchema], default: [] },
  heroContent: {
    welcomeTitle: { type: String, default: 'WELCOME TO PHARMA UNIVERSAL' },
    welcomeSubtitle: { type: String, default: 'Highly Rated Pharmacy for Pain, Anxiety and Insomnia Treatment' },
    welcomeDescription: {
      type: String,
      default: 'Committed to providing customers across all 50 US states with reliable, affordable, and discreetly delivered medications for pain relief, anxiety, and sleep wellness.'
    },
    offerWallTitle: { type: String, default: 'Exclusive Pharmacy Offers' },
    offerWallSubtitle: { type: String, default: 'Save on verified treatments with our latest promotional codes and seasonal deals' },
    categoriesTitle: { type: String, default: 'No Prescription Needed: Unlocking Better Products and Peak Performance!' },
    stepsTitle: { type: String, default: 'Get Your Order In 3 Simple Steps' },
    whyUsTitle: { type: String, default: 'Why Choose Pharma Universal' },
    blogSectionLabel: { type: String, default: 'Blog Section' },
    blogSectionTitle: { type: String, default: 'Welcome to Our Online Pharmacy Blog' },
    copyrightText: { type: String, default: '' }
  },
  contact: {
    address: { type: String, default: '230 Oxford Rd Kenilworth, IL 60043 USA' },
    email: { type: String, default: 'info@pharmauniversal.com' },
    phone: { type: String, default: '+1 (123) 456-7890' },
    supportEmail: { type: String, default: 'support@pharmauniversal.com' }
  },
  seo: {
    title: { type: String, default: 'Pharma Universal | Online Pharmacy in USA for Quality Medications' },
    description: { type: String, default: 'PharmaUniversal is a trusted online pharmacy in the USA. Fast, discreet 2-4 day tracked US delivery for pain relief, anxiety, sleep aids & wellness medications.' },
    keywords: { type: String, default: 'pharmauniversal, pharma universal, online pharmacy USA, buy medicine online USA, pain relief medication USA, anxiety relief medication, sleep aids online USA, discreet US shipping, online pharmacy United States, fast US delivery' },
    ogImage: { type: String, default: '/og-image.jpg' },
    canonicalBaseUrl: { type: String, default: '' },
    autoDetectHostname: { type: Boolean, default: true },
    googleAnalyticsId: { type: String, default: '' },
    googleTagManagerId: { type: String, default: '' },
    googleSiteVerification: { type: String, default: '' },
    bingSiteVerification: { type: String, default: '' },
    yandexVerification: { type: String, default: '' },
    facebookPixelId: { type: String, default: '' },
    twitterHandle: { type: String, default: '' },
    robotsDirective: { type: String, default: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1' },
    customHeadMeta: { type: String, default: '' },
    customBodyScripts: { type: String, default: '' },
    targetRegions: { type: [targetRegionSchema], default: [] },
    backlinks: { type: [backlinkSchema], default: [] }
  },
  localization: {
    defaultLanguage: { type: String, default: 'en-US' },
    enabledLanguages: { type: [String], default: ['en-US', 'es', 'en-GB', 'en-IN', 'fr', 'de', 'hi', 'ar', 'ja', 'pt'] }
  },
  currencies: { type: [currencySchema], default: [] },
  aiChat: {
    enabled: { type: Boolean, default: true },
    assistantName: { type: String, default: 'PharmaAssist AI' },
    welcomeMessage: {
      type: String,
      default:
        "Hi! I'm PharmaAssist AI for PharmaUniversal. Ask me about live medicine stock, dosages & concerns, prescriptions, refunds/policies, or real-time order & payment status."
    }
  },
  socialLinks: {
    facebook: { type: String, default: '#' },
    twitter: { type: String, default: '#' },
    instagram: { type: String, default: '#' },
    vimeo: { type: String, default: '#' }
  }
});

const Config = mongoose.model('Config', configSchema);
export default Config;
