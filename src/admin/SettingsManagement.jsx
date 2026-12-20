import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Save, Mail, Globe, Loader2, CheckCircle, Info, Search,
  Image as ImageIcon, Layout, Languages, Plus, Trash2, Link2, Coins,
  Bot, KeyRound, Zap, ArrowUp, ArrowDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { LANGUAGES, FALLBACK_CURRENCIES } from '../context/LanguageContext';

const DEFAULT_MEDICAL_BACKLINKS = [
  { label: 'FDA Drug Safety & Information', url: 'https://www.fda.gov/drugs', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'NHS Medicines A-Z Guide', url: 'https://www.nhs.uk/medicines/', region: 'UK', rel: 'noopener noreferrer' },
  { label: 'MedlinePlus Drug Encyclopedia', url: 'https://medlineplus.gov/druginformation.html', region: 'Global', rel: 'noopener noreferrer' },
  { label: 'Drugs.com Medication Reference', url: 'https://www.drugs.com/', region: 'Global', rel: 'noopener noreferrer' },
  { label: 'Mayo Clinic Drugs & Supplements', url: 'https://www.mayoclinic.org/drugs-supplements', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'WebMD Drugs & Medications', url: 'https://www.webmd.com/drugs/2/index', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'NICE British National Formulary (BNF)', url: 'https://bnf.nice.org.uk/', region: 'UK', rel: 'noopener noreferrer' },
  { label: 'WHO Essential Medicines', url: 'https://www.who.int/groups/expert-committee-on-selection-and-use-of-essential-medicines', region: 'Global', rel: 'noopener noreferrer' }
];

const DEFAULT_CONFIG = {
  siteName: 'Pharma Universal',
  tagline: 'A Trusted Online Pharmacy',
  logo: '/logo.png',
  banners: [],
  heroContent: {
    welcomeTitle: 'WELCOME TO PHARMA UNIVERSAL',
    welcomeSubtitle: 'Highly Rated Pharmacy for Pain, Anxiety and Insomnia Treatment',
    welcomeDescription: '',
    offerWallTitle: 'Exclusive Pharmacy Offers',
    offerWallSubtitle: 'Save on verified treatments with our latest promotional codes and seasonal deals',
    categoriesTitle: 'No Prescription Needed: Unlocking Better Products and Peak Performance!',
    stepsTitle: 'Get Your Order In 3 Simple Steps',
    whyUsTitle: 'Why Choose Pharma Universal',
    blogSectionLabel: 'Blog Section',
    blogSectionTitle: 'Welcome to Our Online Pharmacy Blog',
    copyrightText: ''
  },
  contact: { address: '', email: '', phone: '', supportEmail: '' },
  seo: {
    title: '',
    description: '',
    keywords: '',
    ogImage: '',
    canonicalBaseUrl: '',
    autoDetectHostname: true,
    googleAnalyticsId: '',
    googleTagManagerId: '',
    googleSiteVerification: '',
    bingSiteVerification: '',
    yandexVerification: '',
    facebookPixelId: '',
    twitterHandle: '',
    robotsDirective: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    customHeadMeta: '',
    customBodyScripts: '',
    targetRegions: [],
    backlinks: []
  },
  localization: {
    defaultLanguage: 'en-GB',
    enabledLanguages: ['en-GB', 'en-IN', 'en-US', 'es', 'fr', 'de', 'hi', 'ar', 'ja', 'pt']
  },
  currencies: FALLBACK_CURRENCIES,
  aiChat: {
    enabled: true,
    assistantName: 'PharmaAssist AI',
    welcomeMessage:
      "Hi! I'm PharmaAssist AI for PharmaUniversal. Ask me about live medicine stock, dosages & concerns, prescriptions, refunds/policies, or real-time order & payment status."
  },
  socialLinks: { facebook: '', twitter: '', instagram: '', vimeo: '' }
};

const AI_OPERATORS = [
  { id: 'openrouter', label: 'OpenRouter', defaultModel: 'openai/gpt-4o-mini', placeholderUrl: 'https://openrouter.ai/api/v1/chat/completions' },
  { id: 'gemini', label: 'Google Gemini', defaultModel: 'gemini-2.0-flash', placeholderUrl: 'Google Generative AI REST API' },
  { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-4o-mini', placeholderUrl: 'https://api.openai.com/v1/chat/completions' },
  { id: 'agentrouter', label: 'Agent Router', defaultModel: 'gpt-4o-mini', placeholderUrl: 'https://agentrouter.org/v1/chat/completions' },
  { id: 'custom', label: 'Custom OpenAI-Compatible', defaultModel: 'gpt-4o-mini', placeholderUrl: 'https://your-gateway.com/v1/chat/completions' }
];

const TABS = [
  { id: 'general', label: 'General & Contact', icon: Globe },
  { id: 'banners', label: 'Home Banners', icon: ImageIcon },
  { id: 'content', label: 'Titles & Copy', icon: Layout },
  { id: 'seo', label: 'SEO, Countries & Backlinks', icon: Search },
  { id: 'aichat', label: 'AI Chat & Keys', icon: Bot },
  { id: 'currencies', label: 'Currencies & Rates', icon: Coins },
  { id: 'languages', label: 'Languages', icon: Languages },
  { id: 'integrations', label: 'Social & SMTP', icon: Mail }
];

const SettingsManagement = () => {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [aiProviders, setAiProviders] = useState([]);
  const [aiTestResults, setAiTestResults] = useState({});
  const [testingProviderId, setTestingProviderId] = useState(null);
  const [settings, setSettings] = useState([]);
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  const token = localStorage.getItem('adminToken');
  const apiUrl = import.meta.env.VITE_API_URL || '/api';

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [configRes, settingsRes, aiRes] = await Promise.all([
          axios.get(`${apiUrl}/config`),
          axios.get(`${apiUrl}/admin/settings`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`${apiUrl}/admin/ai-config`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: null }))
        ]);
        const d = configRes.data || {};
        const aiData = aiRes?.data || {};
        setConfig({
          ...DEFAULT_CONFIG,
          ...d,
          heroContent: { ...DEFAULT_CONFIG.heroContent, ...(d.heroContent || {}) },
          contact: { ...DEFAULT_CONFIG.contact, ...(d.contact || {}) },
          seo: {
            ...DEFAULT_CONFIG.seo,
            ...(d.seo || {}),
            targetRegions: Array.isArray(d.seo?.targetRegions) ? d.seo.targetRegions : [],
            backlinks: Array.isArray(d.seo?.backlinks) ? d.seo.backlinks : []
          },
          localization: {
            ...DEFAULT_CONFIG.localization,
            ...(d.localization || {}),
            enabledLanguages: Array.isArray(d.localization?.enabledLanguages)
              ? d.localization.enabledLanguages
              : DEFAULT_CONFIG.localization.enabledLanguages
          },
          currencies: Array.isArray(d.currencies) && d.currencies.length > 0
            ? d.currencies
            : FALLBACK_CURRENCIES,
          aiChat: {
            ...DEFAULT_CONFIG.aiChat,
            ...(d.aiChat || {}),
            ...(aiData.aiChat || {})
          },
          socialLinks: { ...DEFAULT_CONFIG.socialLinks, ...(d.socialLinks || {}) },
          banners: Array.isArray(d.banners) ? d.banners : []
        });
        setAiProviders(Array.isArray(aiData.providers) ? aiData.providers : []);
        setSettings(Array.isArray(settingsRes.data) ? settingsRes.data : []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  const handleConfigChange = (e, section = null) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;
    if (section) {
      setConfig((prev) => ({
        ...prev,
        [section]: { ...prev[section], [name]: val }
      }));
    } else {
      setConfig((prev) => ({ ...prev, [name]: val }));
    }
  };

  const handleSaveConfig = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const [, aiSaveRes] = await Promise.all([
        axios.put(`${apiUrl}/admin/config`, config, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.put(
          `${apiUrl}/admin/ai-config`,
          { aiChat: config.aiChat, providers: aiProviders },
          { headers: { Authorization: `Bearer ${token}` } }
        )
      ]);
      if (Array.isArray(aiSaveRes?.data?.providers)) {
        setAiProviders(aiSaveRes.data.providers);
      }
      setMessage({ text: 'CMS, AI Chat & Site Configuration saved successfully!', type: 'success' });
    } catch {
      setMessage({ text: 'Error saving configuration', type: 'error' });
    } finally {
      setSaving(false);
      setTimeout(() => setMessage({ text: '', type: '' }), 3500);
    }
  };

  // AI Provider Helpers
  const addAiProvider = () => {
    setAiProviders((prev) => [
      ...prev,
      {
        id: `ai_${Date.now()}_${prev.length}`,
        label: `AI Key #${prev.length + 1}`,
        provider: 'openrouter',
        model: 'openai/gpt-4o-mini',
        baseUrl: '',
        apiKey: '',
        hasKey: false,
        maskedKey: '',
        isActive: true
      }
    ]);
  };

  const updateAiProvider = (idx, field, val) => {
    setAiProviders((prev) => {
      const next = [...prev];
      const item = { ...next[idx], [field]: val };
      if (field === 'provider') {
        const meta = AI_OPERATORS.find((op) => op.id === val);
        if (meta && !item.model) item.model = meta.defaultModel;
      }
      next[idx] = item;
      return next;
    });
  };

  const moveAiProvider = (idx, dir) => {
    setAiProviders((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [removed] = next.splice(idx, 1);
      next.splice(target, 0, removed);
      return next;
    });
  };

  const removeAiProvider = (idx) => {
    setAiProviders((prev) => prev.filter((_, i) => i !== idx));
  };

  const testAiProvider = async (prov) => {
    setTestingProviderId(prov.id);
    try {
      const res = await axios.post(`${apiUrl}/admin/ai-config/test`, prov, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAiTestResults((prev) => ({
        ...prev,
        [prov.id]: { ok: true, msg: `Connected (${res.data.latencyMs}ms): "${res.data.sample}"` }
      }));
    } catch (err) {
      setAiTestResults((prev) => ({
        ...prev,
        [prov.id]: { ok: false, msg: err.response?.data?.message || 'Connection test failed' }
      }));
    } finally {
      setTestingProviderId(null);
    }
  };

  const handleSettingUpdate = async (key, value) => {
    try {
      await axios.post(`${apiUrl}/settings`, { key, value }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSettings((prev) => prev.map((s) => (s.key === key ? { ...s, value } : s)));
      setMessage({ text: `${key} updated successfully!`, type: 'success' });
    } catch {
      setMessage({ text: `Error updating ${key}`, type: 'error' });
    } finally {
      setTimeout(() => setMessage({ text: '', type: '' }), 3000);
    }
  };

  // Banner Helpers
  const addBanner = () => {
    setConfig((prev) => ({
      ...prev,
      banners: [...prev.banners, { image: '', title: '', subtitle: '', link: '/shop', isActive: true }]
    }));
  };
  const updateBanner = (idx, field, val) => {
    const updated = [...config.banners];
    updated[idx] = { ...updated[idx], [field]: val };
    setConfig((prev) => ({ ...prev, banners: updated }));
  };
  const removeBanner = (idx) => {
    setConfig((prev) => ({ ...prev, banners: prev.banners.filter((_, i) => i !== idx) }));
  };

  // Region Helpers
  const addRegion = () => {
    setConfig((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        targetRegions: [
          ...prev.seo.targetRegions,
          { code: 'GB', name: 'United Kingdom & London', hreflang: 'en-GB', cityFocus: 'London', deliveryNote: 'Express UK Delivery', seoTitleSuffix: 'UK & London' }
        ]
      }
    }));
  };
  const updateRegion = (idx, field, val) => {
    const updated = [...config.seo.targetRegions];
    updated[idx] = { ...updated[idx], [field]: val };
    setConfig((prev) => ({ ...prev, seo: { ...prev.seo, targetRegions: updated } }));
  };
  const removeRegion = (idx) => {
    setConfig((prev) => ({
      ...prev,
      seo: { ...prev.seo, targetRegions: prev.seo.targetRegions.filter((_, i) => i !== idx) }
    }));
  };

  // Backlink Helpers
  const addBacklink = () => {
    setConfig((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        backlinks: [...prev.seo.backlinks, { label: '', url: 'https://', region: 'USA & UK', rel: 'noopener noreferrer' }]
      }
    }));
  };
  const updateBacklink = (idx, field, val) => {
    const updated = [...config.seo.backlinks];
    updated[idx] = { ...updated[idx], [field]: val };
    setConfig((prev) => ({ ...prev, seo: { ...prev.seo, backlinks: updated } }));
  };
  const removeBacklink = (idx) => {
    setConfig((prev) => ({
      ...prev,
      seo: { ...prev.seo, backlinks: prev.seo.backlinks.filter((_, i) => i !== idx) }
    }));
  };
  const restoreDefaultBacklinks = () => {
    setConfig((prev) => ({
      ...prev,
      seo: { ...prev.seo, backlinks: DEFAULT_MEDICAL_BACKLINKS }
    }));
  };

  // Language Toggle
  const toggleLanguage = (code) => {
    const current = config.localization.enabledLanguages || [];
    const exists = current.includes(code);
    if (exists && current.length === 1) return; // keep at least 1 language
    const next = exists ? current.filter((c) => c !== code) : [...current, code];
    setConfig((prev) => ({
      ...prev,
      localization: {
        ...prev.localization,
        enabledLanguages: next,
        defaultLanguage: next.includes(prev.localization.defaultLanguage) ? prev.localization.defaultLanguage : next[0]
      }
    }));
  };

  // Currency Helpers (max 10)
  const addCurrency = () => {
    if ((config.currencies || []).length >= 10) return;
    setConfig((prev) => ({
      ...prev,
      currencies: [
        ...(prev.currencies || []),
        { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', rate: 1.66, localeCode: 'en-GB', localeLabel: 'New Zealand (NZD)', flag: '🇳🇿', isActive: true }
      ]
    }));
  };
  const updateCurrency = (idx, field, val) => {
    const updated = [...(config.currencies || [])];
    updated[idx] = { ...updated[idx], [field]: field === 'rate' ? Number(val) || 0 : val };
    setConfig((prev) => ({ ...prev, currencies: updated }));
  };
  const removeCurrency = (idx) => {
    if ((config.currencies || []).length <= 1) return;
    setConfig((prev) => ({ ...prev, currencies: prev.currencies.filter((_, i) => i !== idx) }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full py-20">
        <Loader2 className="animate-spin text-primary" size={48} />
      </div>
    );
  }

  const smtpSetting = settings.find((s) => s.key === 'smtp_config');
  const notifySetting = settings.find((s) => s.key === 'admin_notify_email');

  return (
    <div className="space-y-6 max-w-6xl pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading! font-black text-gray-900">CMS, SEO, Languages &amp; Currencies</h1>
          <p className="text-sm text-gray-500">Control banners, titles, international SEO, backlinks, currency conversion rates, and SMTP.</p>
        </div>
        <button
          onClick={handleSaveConfig}
          disabled={saving}
          className="flex items-center gap-2 bg-linear-to-r from-primary to-secondary hover:opacity-95 text-white px-7 py-3 rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg shadow-primary/25 transition-all disabled:opacity-70 cursor-pointer self-start"
        >
          {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
          Save All Changes
        </button>
      </div>

      {message.text && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-2xl flex items-center gap-3 ${
            message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-600 border border-red-200'
          }`}
        >
          {message.type === 'success' ? <CheckCircle size={20} /> : <Info size={20} />}
          <p className="text-sm font-semibold">{message.text}</p>
        </motion.div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-gray-100 shadow-2xs">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active ? 'bg-linear-to-r from-primary to-secondary text-white shadow-md shadow-primary/20' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: General & Contact */}
      {activeTab === 'general' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Brand Identity</h2>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Site Name</label>
              <input type="text" name="siteName" value={config.siteName} onChange={handleConfigChange} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Tagline</label>
              <input type="text" name="tagline" value={config.tagline || ''} onChange={handleConfigChange} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Logo URL</label>
              <input type="text" name="logo" value={config.logo} onChange={handleConfigChange} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Contact Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Email</label>
                <input type="email" name="email" value={config.contact.email} onChange={(e) => handleConfigChange(e, 'contact')} className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Phone</label>
                <input type="text" name="phone" value={config.contact.phone} onChange={(e) => handleConfigChange(e, 'contact')} className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm" />
              </div>
              <div className="col-span-full">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Support Email</label>
                <input type="email" name="supportEmail" value={config.contact.supportEmail} onChange={(e) => handleConfigChange(e, 'contact')} className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm" />
              </div>
              <div className="col-span-full">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Office Address</label>
                <textarea name="address" value={config.contact.address} onChange={(e) => handleConfigChange(e, 'contact')} rows="2" className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm" />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Home Banners Carousel */}
      {activeTab === 'banners' && (
        <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Home Banner Carousel</h2>
              <p className="text-xs text-slate-500">Add 1 banner for a static hero, or 2+ banners for automatic + swipeable carousel (no arrows or dots).</p>
            </div>
            <button type="button" onClick={addBanner} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold cursor-pointer self-start">
              <Plus size={15} /> Add Banner
            </button>
          </div>

          {config.banners.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 text-center text-sm text-slate-500">
              No custom banners added yet (default fallback banner is displayed). Click "Add Banner" to configure custom slides.
            </div>
          ) : (
            <div className="space-y-4">
              {config.banners.map((banner, idx) => (
                <div key={idx} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-3 h-24 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                    {banner.image ? (
                      <img src={banner.image} alt={banner.title || `Banner ${idx + 1}`} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="text-slate-300" size={28} />
                    )}
                  </div>
                  <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" placeholder="Banner Image URL *" value={banner.image} onChange={(e) => updateBanner(idx, 'image', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs sm:col-span-2" />
                    <input type="text" placeholder="Overlay Title (optional)" value={banner.title || ''} onChange={(e) => updateBanner(idx, 'title', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                    <input type="text" placeholder="Target Link (e.g. /shop)" value={banner.link || ''} onChange={(e) => updateBanner(idx, 'link', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                    <input type="text" placeholder="Overlay Subtitle (optional)" value={banner.subtitle || ''} onChange={(e) => updateBanner(idx, 'subtitle', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs sm:col-span-2" />
                  </div>
                  <div className="md:col-span-1 flex md:flex-col items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={banner.isActive !== false} onChange={(e) => updateBanner(idx, 'isActive', e.target.checked)} />
                      On
                    </label>
                    <button type="button" onClick={() => removeBanner(idx)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Home Titles & Copy */}
      {activeTab === 'content' && (
        <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <h2 className="text-lg font-bold text-slate-900">Homepage Headings & Copy</h2>
            <p className="text-xs text-slate-500">Customize all major section titles and descriptions across the storefront.</p>
          </div>
          {[
            ['welcomeTitle', 'Welcome Heading'],
            ['welcomeSubtitle', 'Welcome Subheading'],
            ['offerWallTitle', 'Offer Wall Title'],
            ['offerWallSubtitle', 'Offer Wall Subtitle'],
            ['categoriesTitle', 'Categories Section Title'],
            ['stepsTitle', '3 Simple Steps Title'],
            ['whyUsTitle', 'Why Choose Us Title'],
            ['blogSectionLabel', 'Blog Section Label'],
            ['blogSectionTitle', 'Blog Section Title'],
            ['copyrightText', 'Footer Copyright Override (leave blank for auto)']
          ].map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{label}</label>
              <input
                type="text"
                name={key}
                value={config.heroContent[key] || ''}
                onChange={(e) => handleConfigChange(e, 'heroContent')}
                className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm"
              />
            </div>
          ))}
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Welcome Intro Paragraph</label>
            <textarea
              name="welcomeDescription"
              rows="3"
              value={config.heroContent.welcomeDescription || ''}
              onChange={(e) => handleConfigChange(e, 'heroContent')}
              className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm"
            />
          </div>
        </section>
      )}

      {/* TAB 4: SEO, Countries & Backlinks */}
      {activeTab === 'seo' && (
        <div className="space-y-6">
          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Global & Host-Aware SEO</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Default Meta Title</label>
                <input type="text" name="title" value={config.seo.title} onChange={(e) => handleConfigChange(e, 'seo')} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">OG Image URL</label>
                <input type="text" name="ogImage" value={config.seo.ogImage} onChange={(e) => handleConfigChange(e, 'seo')} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Meta Description</label>
                <textarea name="description" rows="2" value={config.seo.description} onChange={(e) => handleConfigChange(e, 'seo')} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SEO Keywords (comma-separated)</label>
                <input type="text" name="keywords" value={config.seo.keywords} onChange={(e) => handleConfigChange(e, 'seo')} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Robots Meta Directive</label>
                <input
                  type="text"
                  name="robotsDirective"
                  value={config.seo.robotsDirective || ''}
                  onChange={(e) => handleConfigChange(e, 'seo')}
                  placeholder="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
                  className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono"
                />
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" name="autoDetectHostname" checked={config.seo.autoDetectHostname !== false} onChange={(e) => handleConfigChange(e, 'seo')} />
                Auto-configure canonical URLs, sitemap & robots.txt from live hostname
              </label>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Override Canonical Base URL (optional)</label>
                <input type="text" name="canonicalBaseUrl" value={config.seo.canonicalBaseUrl || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="https://yourdomain.com" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Google Analytics, Search Verification &amp; Custom Meta Scripts</h2>
              <p className="text-xs text-slate-500">Injected dynamically on public storefront pages (automatically disabled inside Admin Panel).</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Google Analytics 4 ID (GA4)</label>
                <input type="text" name="googleAnalyticsId" value={config.seo.googleAnalyticsId || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="G-XXXXXXXXXX" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Google Tag Manager ID (GTM)</label>
                <input type="text" name="googleTagManagerId" value={config.seo.googleTagManagerId || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="GTM-XXXXXXX" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Google Search Console Verification</label>
                <input type="text" name="googleSiteVerification" value={config.seo.googleSiteVerification || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="google-site-verification token" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Bing Webmaster Verification (msvalidate.01)</label>
                <input type="text" name="bingSiteVerification" value={config.seo.bingSiteVerification || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="Bing verification token" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Yandex Verification Code</label>
                <input type="text" name="yandexVerification" value={config.seo.yandexVerification || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="Yandex token" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Facebook / Meta Pixel ID</label>
                <input type="text" name="facebookPixelId" value={config.seo.facebookPixelId || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="123456789012345" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Twitter / X Handle</label>
                <input type="text" name="twitterHandle" value={config.seo.twitterHandle || ''} onChange={(e) => handleConfigChange(e, 'seo')} placeholder="@pharmauniversal" className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Custom Head Meta Tags &amp; Verification Scripts</label>
                <textarea
                  name="customHeadMeta"
                  rows="3"
                  value={config.seo.customHeadMeta || ''}
                  onChange={(e) => handleConfigChange(e, 'seo')}
                  placeholder='<meta name="ahrefs-site-verification" content="..." />'
                  className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-xs font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Custom Body Analytics / Tracking Scripts</label>
                <textarea
                  name="customBodyScripts"
                  rows="3"
                  value={config.seo.customBodyScripts || ''}
                  onChange={(e) => handleConfigChange(e, 'seo')}
                  placeholder='<script async src="https://..."></script>'
                  className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-xs font-mono"
                />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Target Countries & Cities (hreflang & Geo SEO)</h2>
                <p className="text-xs text-slate-500">Configure regional targets such as USA, UK & London, Canada, Europe.</p>
              </div>
              <button type="button" onClick={addRegion} className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold cursor-pointer">
                <Plus size={14} /> Add Region
              </button>
            </div>
            <div className="space-y-3">
              {config.seo.targetRegions.map((reg, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center bg-slate-50 p-3 rounded-xl">
                  <input type="text" placeholder="Code (US/GB)" value={reg.code} onChange={(e) => updateRegion(idx, 'code', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <input type="text" placeholder="Region Name" value={reg.name} onChange={(e) => updateRegion(idx, 'name', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <input type="text" placeholder="hreflang (en-GB)" value={reg.hreflang} onChange={(e) => updateRegion(idx, 'hreflang', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <input type="text" placeholder="Cities (London, NY)" value={reg.cityFocus || ''} onChange={(e) => updateRegion(idx, 'cityFocus', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <input type="text" placeholder="Delivery Note" value={reg.deliveryNote || ''} onChange={(e) => updateRegion(idx, 'deliveryNote', e.target.value)} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <button type="button" onClick={() => removeRegion(idx)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg justify-self-end cursor-pointer">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Link2 size={18} /> Regional Backlinks & Health Authority Links</h2>
                <p className="text-xs text-slate-500">Displayed in the footer and indexed for multi-region trust signals.</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={restoreDefaultBacklinks} className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer">
                  Load Medical Authorities
                </button>
                <button type="button" onClick={addBacklink} className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold cursor-pointer">
                  <Plus size={14} /> Add Backlink
                </button>
              </div>
            </div>
            <div className="space-y-3">
              {config.seo.backlinks.map((bl, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded-xl">
                  <input type="text" placeholder="Anchor Label" value={bl.label} onChange={(e) => updateBacklink(idx, 'label', e.target.value)} className="sm:col-span-4 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <input type="url" placeholder="https://..." value={bl.url} onChange={(e) => updateBacklink(idx, 'url', e.target.value)} className="sm:col-span-5 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <input type="text" placeholder="Region (UK/USA)" value={bl.region || ''} onChange={(e) => updateBacklink(idx, 'region', e.target.value)} className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs" />
                  <button type="button" onClick={() => removeBacklink(idx)} className="sm:col-span-1 p-2 text-red-500 hover:bg-red-50 rounded-lg justify-self-end cursor-pointer">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB: AI Chat & Multi-Provider API Keys */}
      {activeTab === 'aichat' && (
        <div className="space-y-6">
          <section className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-heading! font-bold text-gray-900 flex items-center gap-2">
                  <Bot size={20} className="text-primary" /> Storefront AI Chat Widget Control
                </h2>
                <p className="text-xs text-gray-500">
                  Turn the floating &quot;Chat with us&quot; AI assistant button on or off across the storefront in real time.
                </p>
              </div>
              <label className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-gray-50 border border-gray-200 cursor-pointer self-start sm:self-auto">
                <input
                  type="checkbox"
                  name="enabled"
                  checked={config.aiChat?.enabled !== false}
                  onChange={(e) => handleConfigChange(e, 'aiChat')}
                  className="w-4 h-4 accent-primary"
                />
                <span className={`text-xs font-black uppercase tracking-wider ${config.aiChat?.enabled !== false ? 'text-emerald-700' : 'text-red-600'}`}>
                  {config.aiChat?.enabled !== false ? 'Chat Enabled on Storefront' : 'Chat Disabled (Hidden)'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Assistant Name</label>
                <input
                  type="text"
                  name="assistantName"
                  value={config.aiChat?.assistantName || 'PharmaAssist AI'}
                  onChange={(e) => handleConfigChange(e, 'aiChat')}
                  placeholder="PharmaAssist AI"
                  className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Welcome Greeting Message</label>
                <textarea
                  name="welcomeMessage"
                  rows="2"
                  value={config.aiChat?.welcomeMessage || ''}
                  onChange={(e) => handleConfigChange(e, 'aiChat')}
                  className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm"
                />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-heading! font-bold text-gray-900 flex items-center gap-2">
                  <KeyRound size={19} className="text-primary" /> AI Operator API Keys &amp; Models (Automatic Failover)
                </h2>
                <p className="text-xs text-gray-500">
                  Add as many keys as needed for OpenRouter, Google Gemini, OpenAI, Agent Router, or custom endpoints. Keys are tried in priority order from top to bottom.
                </p>
              </div>
              <button
                type="button"
                onClick={addAiProvider}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold cursor-pointer self-start shrink-0"
              >
                <Plus size={15} /> Add AI API Key
              </button>
            </div>

            {aiProviders.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">No external AI API keys configured yet</p>
                <p className="text-xs text-slate-500">
                  PharmaAssist AI currently uses built-in live MongoDB inventory &amp; policy intelligence. Add an OpenRouter, Gemini, OpenAI, or Agent Router key for full conversational LLM reasoning on any open-ended question.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {aiProviders.map((prov, idx) => {
                  const opMeta = AI_OPERATORS.find((o) => o.id === prov.provider) || AI_OPERATORS[0];
                  const testInfo = aiTestResults[prov.id];
                  return (
                    <div key={prov.id || idx} className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-gray-900 text-white text-[10px] font-black uppercase">
                            Priority #{idx + 1}
                          </span>
                          {prov.hasKey && (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Saved: {prov.maskedKey}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moveAiProvider(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 disabled:opacity-40 cursor-pointer"
                            title="Move Higher Priority"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveAiProvider(idx, 1)}
                            disabled={idx === aiProviders.length - 1}
                            className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 disabled:opacity-40 cursor-pointer"
                            title="Move Lower Priority"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={prov.isActive !== false}
                              onChange={(e) => updateAiProvider(idx, 'isActive', e.target.checked)}
                            />
                            Active
                          </label>
                          <button
                            type="button"
                            onClick={() => testAiProvider(prov)}
                            disabled={testingProviderId === prov.id}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                          >
                            <Zap size={12} />
                            {testingProviderId === prov.id ? 'Testing...' : 'Test Key'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeAiProvider(idx)}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                            title="Remove API Key"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Operator / Provider</label>
                          <select
                            value={prov.provider || 'openrouter'}
                            onChange={(e) => updateAiProvider(idx, 'provider', e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold"
                          >
                            {AI_OPERATORS.map((op) => (
                              <option key={op.id} value={op.id}>{op.label}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Model Name</label>
                          <input
                            type="text"
                            value={prov.model || ''}
                            onChange={(e) => updateAiProvider(idx, 'model', e.target.value)}
                            placeholder={opMeta.defaultModel}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">API Key</label>
                          <input
                            type="password"
                            value={prov.apiKey || ''}
                            onChange={(e) => updateAiProvider(idx, 'apiKey', e.target.value)}
                            placeholder={prov.hasKey ? `${prov.maskedKey} (leave blank to keep)` : 'Paste secret API key...'}
                            autoComplete="new-password"
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Label (Optional)</label>
                          <input
                            type="text"
                            value={prov.label || ''}
                            onChange={(e) => updateAiProvider(idx, 'label', e.target.value)}
                            placeholder="e.g. Primary Router"
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                          />
                        </div>

                        {['agentrouter', 'custom', 'openrouter', 'openai'].includes(prov.provider) && (
                          <div className="sm:col-span-2 lg:col-span-4">
                            <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                              Endpoint / Base URL {prov.provider === 'custom' ? '(Required)' : '(Optional override)'}
                            </label>
                            <input
                              type="url"
                              value={prov.baseUrl || ''}
                              onChange={(e) => updateAiProvider(idx, 'baseUrl', e.target.value)}
                              placeholder={opMeta.placeholderUrl}
                              className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono"
                            />
                          </div>
                        )}
                      </div>

                      {testInfo && (
                        <div className={`px-3 py-2 rounded-xl text-xs font-medium ${testInfo.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-600 border border-red-200'}`}>
                          {testInfo.msg}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4.5: Currencies & Conversion Rates */}
      {activeTab === 'currencies' && (
        <section className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-heading! font-bold text-gray-900">Currencies &amp; Conversion Rates (Max 10)</h2>
              <p className="text-xs text-gray-500">
                Set conversion rates relative to 1 USD (e.g., USD = 1, INR = 85, GBP = 0.79). Click &quot;Save All Changes&quot; to publish.
              </p>
            </div>
            {(config.currencies || []).length < 10 && (
              <button
                type="button"
                onClick={addCurrency}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold cursor-pointer self-start"
              >
                <Plus size={14} /> Add Currency
              </button>
            )}
          </div>

          <div className="space-y-3">
            {(config.currencies || []).map((cur, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                <input
                  type="text"
                  placeholder="Flag"
                  value={cur.flag || ''}
                  onChange={(e) => updateCurrency(idx, 'flag', e.target.value)}
                  className="sm:col-span-1 bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-center text-sm"
                />
                <input
                  type="text"
                  placeholder="Code (USD)"
                  value={cur.code || ''}
                  onChange={(e) => updateCurrency(idx, 'code', e.target.value.toUpperCase())}
                  className="sm:col-span-1 bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-mono font-bold uppercase"
                />
                <input
                  type="text"
                  placeholder="Symbol ($)"
                  value={cur.symbol || ''}
                  onChange={(e) => updateCurrency(idx, 'symbol', e.target.value)}
                  className="sm:col-span-1 bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold"
                />
                <input
                  type="text"
                  placeholder="Preset Label (UK English (USD))"
                  value={cur.localeLabel || ''}
                  onChange={(e) => updateCurrency(idx, 'localeLabel', e.target.value)}
                  className="sm:col-span-3 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs"
                />
                <select
                  value={cur.localeCode || 'en-GB'}
                  onChange={(e) => updateCurrency(idx, 'localeCode', e.target.value)}
                  className="sm:col-span-2 bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.label}</option>
                  ))}
                </select>
                <div className="sm:col-span-2 flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-gray-400">Rate:</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.001"
                    value={cur.rate}
                    onChange={(e) => updateCurrency(idx, 'rate', e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-mono font-bold"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-end gap-2">
                  <label className="flex items-center gap-1 text-[11px] font-bold text-gray-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cur.isActive !== false}
                      onChange={(e) => updateCurrency(idx, 'isActive', e.target.checked)}
                    />
                    On
                  </label>
                  <button
                    type="button"
                    onClick={() => removeCurrency(idx)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 5: Languages */}
      {activeTab === 'languages' && (
        <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Multi-Language & Regional Localization</h2>
            <p className="text-xs text-slate-500">Enable or disable languages available in the storefront header switcher.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {LANGUAGES.map((lang) => {
              const enabled = config.localization.enabledLanguages.includes(lang.code);
              return (
                <label
                  key={lang.code}
                  className={`p-4 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                    enabled ? 'border-blue-500 bg-blue-50/40' : 'border-slate-100 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{lang.flag}</span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{lang.label}</p>
                      <p className="text-xs text-slate-500">{lang.region}</p>
                    </div>
                  </div>
                  <input type="checkbox" checked={enabled} onChange={() => toggleLanguage(lang.code)} className="w-4 h-4" />
                </label>
              );
            })}
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Default Site Language</label>
            <select
              name="defaultLanguage"
              value={config.localization.defaultLanguage}
              onChange={(e) => handleConfigChange(e, 'localization')}
              className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm"
            >
              {LANGUAGES.filter((l) => config.localization.enabledLanguages.includes(l.code)).map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>
          </div>
        </section>
      )}

      {/* TAB 6: Social & SMTP */}
      {activeTab === 'integrations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Social Media Links</h2>
            {['facebook', 'twitter', 'instagram', 'vimeo'].map((key) => (
              <div key={key}>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{key}</label>
                <input type="text" name={key} value={config.socialLinks[key] || ''} onChange={(e) => handleConfigChange(e, 'socialLinks')} className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm" />
              </div>
            ))}
          </section>

          <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Email Configuration (SMTP)</h2>
            {smtpSetting ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="col-span-full">
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SMTP Host</label>
                  <input
                    type="text"
                    defaultValue={smtpSetting.value?.host || ''}
                    onBlur={(e) => handleSettingUpdate('smtp_config', { ...smtpSetting.value, host: e.target.value })}
                    className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SMTP Port</label>
                  <input
                    type="number"
                    defaultValue={smtpSetting.value?.port || 587}
                    onBlur={(e) => handleSettingUpdate('smtp_config', { ...smtpSetting.value, port: parseInt(e.target.value, 10) })}
                    className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Sender Name</label>
                  <input
                    type="text"
                    defaultValue={smtpSetting.value?.senderName || ''}
                    onBlur={(e) => handleSettingUpdate('smtp_config', { ...smtpSetting.value, senderName: e.target.value })}
                    className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SMTP User</label>
                  <input
                    type="text"
                    defaultValue={smtpSetting.value?.auth?.user || ''}
                    onBlur={(e) => handleSettingUpdate('smtp_config', { ...smtpSetting.value, auth: { ...smtpSetting.value.auth, user: e.target.value } })}
                    className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SMTP Password</label>
                  <input
                    type="password"
                    defaultValue={smtpSetting.value?.auth?.pass || ''}
                    onBlur={(e) => handleSettingUpdate('smtp_config', { ...smtpSetting.value, auth: { ...smtpSetting.value.auth, pass: e.target.value } })}
                    className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm"
                  />
                </div>
                <div className="col-span-full">
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Notification Email</label>
                  <input
                    type="email"
                    defaultValue={notifySetting?.value || ''}
                    onBlur={(e) => handleSettingUpdate('admin_notify_email', e.target.value)}
                    className="w-full bg-slate-50 rounded-xl py-2 px-3 text-sm"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">SMTP settings have not been initialized yet.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default SettingsManagement;
