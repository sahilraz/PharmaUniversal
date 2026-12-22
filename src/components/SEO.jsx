import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const DEFAULT_REGIONS = [
  { code: 'US', name: 'United States (Nationwide)', hreflang: 'en-US', cityFocus: 'All 50 States', deliveryNote: 'Express 2-4 Day US Delivery' },
  { code: 'US-ES', name: 'United States (Español)', hreflang: 'es-US', cityFocus: 'Miami, Los Angeles, Houston, New York', deliveryNote: 'Envío Rápido 2-4 Días EE. UU.' }
];

export const DEFAULT_US_BACKLINKS = [
  { label: 'FDA Drug Safety & Medications', url: 'https://www.fda.gov/drugs', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'MedlinePlus (NIH) Drug Info', url: 'https://medlineplus.gov/druginformation.html', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'DailyMed (NIH) Drug Labels', url: 'https://dailymed.nlm.nih.gov/', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'CDC Medication Safety', url: 'https://www.cdc.gov/medication-safety/', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'Mayo Clinic Drugs & Supplements', url: 'https://www.mayoclinic.org/drugs-supplements', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'WebMD Drugs & Medications', url: 'https://www.webmd.com/drugs/2/index', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'Drugs.com US Drug Reference', url: 'https://www.drugs.com/', region: 'USA', rel: 'noopener noreferrer' },
  { label: 'SAMHSA National Helpline (US)', url: 'https://www.samhsa.gov/find-help/national-helpline', region: 'USA', rel: 'noopener noreferrer' }
];

const stripHtml = (val = '') =>
  String(val)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();

const truncateMeta = (text = '', max = 160) => {
  const clean = stripHtml(text);
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max - 3);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}...`;
};

const parseUsAddress = (rawAddress = '') => {
  const fallback = {
    '@type': 'PostalAddress',
    streetAddress: '230 Oxford Rd',
    addressLocality: 'Kenilworth',
    addressRegion: 'IL',
    postalCode: '60043',
    addressCountry: 'US'
  };
  const trimmed = String(rawAddress || '').trim();
  if (!trimmed) return fallback;

  // Match typical US format: "230 Oxford Rd Kenilworth, IL 60043 USA"
  const m = trimmed.match(/^(.*?)[,\s]+([A-Za-z\s]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)/);
  if (m) {
    return {
      '@type': 'PostalAddress',
      streetAddress: m[1].trim(),
      addressLocality: m[2].trim(),
      addressRegion: m[3].trim(),
      postalCode: m[4].trim(),
      addressCountry: 'US'
    };
  }
  return {
    '@type': 'PostalAddress',
    streetAddress: trimmed,
    addressCountry: 'US'
  };
};

const SEO = ({
  title,
  description,
  keywords,
  image,
  url,
  type = 'website',
  product = null,
  breadcrumbs = null,
  faqItems = null,
  itemList = null,
  article = null,
  config
}) => {
  const { pathname, search } = useLocation();
  const { language, activeCurrency, convertPrice } = useLanguage();

  const siteTitle = config?.siteName || 'Pharma Universal';
  const tagline = config?.tagline || 'Online Pharmacy in USA for Quality Medications';
  const isHomePage = !title || title.toLowerCase() === 'home';
  const configuredTitle = (config?.seo?.title || '').trim();
  const rawTitle = isHomePage
    ? (configuredTitle && configuredTitle.length <= 100 ? configuredTitle : `${siteTitle} | ${tagline}`)
    : `${title} | ${siteTitle}`;
  const fullTitle = rawTitle.slice(0, 120);

  const siteDescription = truncateMeta(
    description ||
      config?.seo?.description ||
      'Shop quality pain relief, anxiety, and sleep medications online with fast, discreet tracked shipping across all 50 US states and USD checkout.',
    160
  );

  const siteKeywords =
    keywords ||
    config?.seo?.keywords ||
    'US online pharmacy, buy medicine online USA, pain relief medication USA, anxiety relief tablets, sleep aids online USA, discreet US shipping, online pharmacy United States';

  const autoDetect = config?.seo?.autoDetectHostname !== false;
  const configuredBase = config?.seo?.canonicalBaseUrl?.replace(/\/+$/, '');
  const baseUrl = (!autoDetect && configuredBase) ? configuredBase : window.location.origin;

  const routePath = url || `${pathname}${search || ''}`;
  const canonicalUrl = routePath === '/' ? `${baseUrl}/` : `${baseUrl}${routePath}`;

  const rawOgImage = image || config?.seo?.ogImage || config?.logo || '/logo.png';
  const resolvedImage = rawOgImage.startsWith('http')
    ? rawOgImage
    : `${baseUrl}${rawOgImage.startsWith('/') ? '' : '/'}${rawOgImage}`;

  const rawRegions = (config?.seo?.targetRegions && config.seo.targetRegions.length > 0)
    ? config.seo.targetRegions
    : DEFAULT_REGIONS;

  // Deduplicate hreflang entries (multiple US hub regions may share en-US)
  const uniqueHreflangs = [];
  const seenHreflang = new Set();
  for (const r of rawRegions) {
    const code = (r?.hreflang || '').trim();
    if (code && !seenHreflang.has(code.toLowerCase())) {
      seenHreflang.add(code.toLowerCase());
      uniqueHreflangs.push(code);
    }
  }
  if (!seenHreflang.has('en-us')) {
    uniqueHreflangs.unshift('en-US');
  }

  const effectiveLang = language || 'en-US';
  const ogLocale = effectiveLang.replace('-', '_');
  const robotsContent =
    config?.seo?.robotsDirective ||
    'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  const twitterHandle = (config?.seo?.twitterHandle || '').trim();
  const formattedTwitterHandle = twitterHandle
    ? (twitterHandle.startsWith('@') ? twitterHandle : `@${twitterHandle}`)
    : '';

  const socialSameAs = [
    config?.socialLinks?.facebook,
    config?.socialLinks?.twitter,
    config?.socialLinks?.instagram,
    config?.socialLinks?.vimeo
  ].filter((link) => typeof link === 'string' && link.startsWith('http') && link !== 'https://facebook.com' && link !== 'https://twitter.com' && link !== 'https://instagram.com' && link !== 'https://vimeo.com');

  const backlinks = Array.isArray(config?.seo?.backlinks) && config.seo.backlinks.length > 0
    ? config.seo.backlinks
    : DEFAULT_US_BACKLINKS;

  const postalAddress = parseUsAddress(config?.contact?.address);

  const areaServed = [
    { '@type': 'Country', name: 'United States' },
    ...rawRegions
      .filter((r) => r?.name && !/^united states/i.test(r.name))
      .map((r) => ({ '@type': 'Place', name: r.cityFocus ? `${r.name} (${r.cityFocus})` : r.name }))
  ];

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': ['Pharmacy', 'MedicalOrganization'],
    name: siteTitle,
    alternateName: ['PharmaUniversal', 'Pharma Universal', 'Pharma Universal USA'],
    url: baseUrl,
    logo: config?.logo?.startsWith('http') ? config.logo : `${baseUrl}${config?.logo || '/logo.png'}`,
    image: resolvedImage,
    description: siteDescription,
    address: postalAddress,
    priceRange: '$$',
    currenciesAccepted: 'USD',
    areaServed,
    medicalSpecialty: 'Pharmacy',
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: config?.contact?.phone || '+1-123-456-7890',
      email: config?.contact?.supportEmail || config?.contact?.email || 'support@pharmauniversal.com',
      contactType: 'customer service',
      areaServed: 'US',
      availableLanguage: ['English', 'Spanish']
    },
    ...(socialSameAs.length > 0 ? { sameAs: socialSameAs } : {})
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'PharmaUniversal',
    alternateName: [siteTitle, 'Pharma Universal USA'],
    url: baseUrl,
    inLanguage: effectiveLang,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/?s={search_term_string}&post_type=product`,
      'query-input': 'required name=search_term_string'
    }
  };

  const siteNavigationSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Site Navigation',
    itemListElement: [
      { '@type': 'SiteNavigationElement', position: 1, name: 'Shop All Medications', url: `${baseUrl}/shop` },
      { '@type': 'SiteNavigationElement', position: 2, name: 'Pain Medications', url: `${baseUrl}/product-category/pain-treatment` },
      { '@type': 'SiteNavigationElement', position: 3, name: 'Anxiety Medications', url: `${baseUrl}/product-category/anxiety` },
      { '@type': 'SiteNavigationElement', position: 4, name: 'Sleeping Pills', url: `${baseUrl}/product-category/sleeping-pills` },
      { '@type': 'SiteNavigationElement', position: 5, name: 'Anti Depressants', url: `${baseUrl}/product-category/anti-depressants` },
      { '@type': 'SiteNavigationElement', position: 6, name: 'US Delivery Policy', url: `${baseUrl}/delivery-policy` },
      { '@type': 'SiteNavigationElement', position: 7, name: 'FAQ', url: `${baseUrl}/faq` },
      { '@type': 'SiteNavigationElement', position: 8, name: 'Contact Us', url: `${baseUrl}/contact-us` }
    ]
  };

  const medicalWebPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    name: fullTitle,
    url: canonicalUrl,
    description: siteDescription,
    inLanguage: effectiveLang,
    audience: {
      '@type': 'PeopleAudience',
      geographicArea: {
        '@type': 'Country',
        name: 'United States'
      }
    },
    specialty: {
      '@type': 'MedicalSpecialty',
      name: 'Pharmacy'
    },
    citation: backlinks
      .filter((b) => b?.url)
      .map((b) => ({
        '@type': 'CreativeWork',
        name: b.label,
        url: b.url
      }))
  };

  const breadcrumbSchema = breadcrumbs && breadcrumbs.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: b.name,
          item: b.path === '/' ? `${baseUrl}/` : `${baseUrl}${b.path}`
        }))
      }
    : null;

  const productPrices = product?.packages?.map((p) => Number(p.price)).filter((n) => !Number.isNaN(n)) || [];
  const cleanProductDesc = stripHtml(product?.description || '') || siteDescription;
  const productSchema = product
    ? {
        '@context': 'https://schema.org',
        '@type': ['Product', 'Drug'],
        name: product.fullName || product.name,
        nonProprietaryName: product.name,
        image: product.image,
        description: cleanProductDesc.slice(0, 500),
        sku: product.slug,
        category: product.category?.name || 'Medicines',
        brand: { '@type': 'Brand', name: siteTitle },
        offers: {
          '@type': 'AggregateOffer',
          url: canonicalUrl,
          priceCurrency: activeCurrency?.code || 'USD',
          lowPrice: productPrices.length ? convertPrice(Math.min(...productPrices)).toFixed(2) : '0.00',
          highPrice: productPrices.length ? convertPrice(Math.max(...productPrices)).toFixed(2) : '0.00',
          offerCount: productPrices.length || 1,
          availability: product.isAvailable !== false ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          shippingDetails: {
            '@type': 'OfferShippingDetails',
            shippingDestination: {
              '@type': 'DefinedRegion',
              addressCountry: 'US'
            },
            deliveryTime: {
              '@type': 'ShippingDeliveryTime',
              handlingTime: {
                '@type': 'QuantitativeValue',
                minValue: 0,
                maxValue: 1,
                unitCode: 'DAY'
              },
              transitTime: {
                '@type': 'QuantitativeValue',
                minValue: 2,
                maxValue: 4,
                unitCode: 'DAY'
              }
            }
          },
          hasMerchantReturnPolicy: {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'US',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnDays: 30,
            returnMethod: 'https://schema.org/ReturnByMail',
            returnFees: 'https://schema.org/FreeReturn'
          }
        }
      }
    : null;

  const itemListSchema = Array.isArray(itemList) && itemList.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: (title && title.toLowerCase() !== 'home') ? title : 'Popular US Medications',
        numberOfItems: itemList.length,
        itemListElement: itemList.slice(0, 20).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Product',
            name: item.fullName || item.name,
            url: item.slug ? `${baseUrl}/shop/${item.slug}` : canonicalUrl,
            ...(item.image ? { image: item.image } : {}),
            ...(item.description ? { description: truncateMeta(item.description, 160) } : {})
          }
        }))
      }
    : null;

  const faqSchema = Array.isArray(faqItems) && faqItems.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqItems
          .filter((f) => f?.question && f?.answer)
          .map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: stripHtml(f.answer)
            }
          }))
      }
    : null;

  const articleSchema = article
    ? {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: article.title,
        description: truncateMeta(article.excerpt || siteDescription, 160),
        image: article.image || resolvedImage,
        inLanguage: effectiveLang,
        datePublished: article.publishedAt || article.createdAt,
        dateModified: article.updatedAt || article.publishedAt || article.createdAt,
        author: {
          '@type': 'Person',
          name: article.author || `${siteTitle} Editorial Team`
        },
        publisher: {
          '@type': 'Organization',
          name: siteTitle,
          logo: {
            '@type': 'ImageObject',
            url: config?.logo?.startsWith('http') ? config.logo : `${baseUrl}${config?.logo || '/logo.png'}`
          }
        },
        mainEntityOfPage: canonicalUrl
      }
    : null;

  return (
    <Helmet defer={false}>
      <html lang={effectiveLang} />
      <title>{fullTitle}</title>
      <meta name="description" content={siteDescription} />
      {siteKeywords && <meta name="keywords" content={siteKeywords} />}
      <meta name="robots" content={robotsContent} />
      <meta name="googlebot" content={robotsContent} />
      <meta name="language" content={effectiveLang} />
      <meta name="distribution" content="global" />
      <meta name="rating" content="general" />
      <meta name="geo.region" content="US" />
      <meta name="geo.placename" content="United States" />
      <meta name="target_country" content="US" />
      <link rel="canonical" href={canonicalUrl} />

      {/* Search Engine Webmaster Verification Codes */}
      {config?.seo?.googleSiteVerification && (
        <meta name="google-site-verification" content={config.seo.googleSiteVerification.trim()} />
      )}
      {config?.seo?.bingSiteVerification && (
        <meta name="msvalidate.01" content={config.seo.bingSiteVerification.trim()} />
      )}
      {config?.seo?.yandexVerification && (
        <meta name="yandex-verification" content={config.seo.yandexVerification.trim()} />
      )}

      {/* Deduplicated US & configured hreflang tags */}
      {uniqueHreflangs.map((hreflang) => (
        <link
          key={hreflang}
          rel="alternate"
          hrefLang={hreflang}
          href={canonicalUrl}
        />
      ))}
      <link rel="alternate" hrefLang="x-default" href={canonicalUrl} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={product ? 'product' : article ? 'article' : type} />
      <meta property="og:site_name" content={siteTitle} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={siteDescription} />
      <meta property="og:image" content={resolvedImage} />
      <meta property="og:locale" content={ogLocale} />
      {uniqueHreflangs
        .filter((h) => h.replace('-', '_') !== ogLocale)
        .map((h) => (
          <meta key={`og-${h}`} property="og:locale:alternate" content={h.replace('-', '_')} />
        ))}

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={canonicalUrl} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={siteDescription} />
      <meta name="twitter:image" content={resolvedImage} />
      {formattedTwitterHandle && <meta name="twitter:site" content={formattedTwitterHandle} />}
      {formattedTwitterHandle && <meta name="twitter:creator" content={formattedTwitterHandle} />}

      {/* Structured Data JSON-LD */}
      <script type="application/ld+json">{JSON.stringify(organizationSchema)}</script>
      <script type="application/ld+json">{JSON.stringify(websiteSchema)}</script>
      <script type="application/ld+json">{JSON.stringify(siteNavigationSchema)}</script>
      <script type="application/ld+json">{JSON.stringify(medicalWebPageSchema)}</script>
      {breadcrumbSchema && (
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
      )}
      {productSchema && (
        <script type="application/ld+json">{JSON.stringify(productSchema)}</script>
      )}
      {itemListSchema && (
        <script type="application/ld+json">{JSON.stringify(itemListSchema)}</script>
      )}
      {faqSchema && (
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      )}
      {articleSchema && (
        <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>
      )}
    </Helmet>
  );
};

export default SEO;
