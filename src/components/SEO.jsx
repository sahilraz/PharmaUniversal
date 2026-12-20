import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const DEFAULT_REGIONS = [
  { code: 'US', name: 'United States', hreflang: 'en-US' },
  { code: 'GB', name: 'United Kingdom & London', hreflang: 'en-GB' },
  { code: 'CA', name: 'Canada', hreflang: 'en-CA' },
  { code: 'AU', name: 'Australia', hreflang: 'en-AU' },
  { code: 'EU', name: 'European Union', hreflang: 'en' }
];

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

  const siteTitle = config?.siteName || 'PharmaUniversal';
  const tagline = config?.tagline || 'Trusted Online Pharmacy USA, UK, London & Worldwide';
  const fullTitle = title ? `${title} | ${siteTitle}` : `${siteTitle} - ${tagline}`;
  const siteDescription =
    description ||
    config?.seo?.description ||
    'Order authentic prescription-grade and OTC medicines online from a trusted pharmacy serving the USA, UK, London, Canada & Australia with fast, discreet tracked delivery.';
  const siteKeywords =
    keywords ||
    config?.seo?.keywords ||
    'buy medicines online, online pharmacy USA, UK online pharmacy, London pharmacy delivery, pain relief medication, anxiety medication, sleeping pills, generic medicines, pharmacy universal';

  const autoDetect = config?.seo?.autoDetectHostname !== false;
  const configuredBase = config?.seo?.canonicalBaseUrl?.replace(/\/+$/, '');
  const baseUrl = (!autoDetect && configuredBase) ? configuredBase : window.location.origin;

  const routePath = url || `${pathname}${search || ''}`;
  const canonicalUrl = routePath === '/' ? `${baseUrl}/` : `${baseUrl}/#${routePath}`;

  const rawOgImage = image || config?.seo?.ogImage || config?.logo || '/logo.png';
  const resolvedImage = rawOgImage.startsWith('http')
    ? rawOgImage
    : `${baseUrl}${rawOgImage.startsWith('/') ? '' : '/'}${rawOgImage}`;

  const regions = (config?.seo?.targetRegions && config.seo.targetRegions.length > 0)
    ? config.seo.targetRegions
    : DEFAULT_REGIONS;

  const ogLocale = language.replace('-', '_');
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
  ].filter((link) => typeof link === 'string' && link.startsWith('http'));

  const areaServed = [
    { '@type': 'Country', name: 'United States' },
    { '@type': 'Country', name: 'United Kingdom' },
    { '@type': 'City', name: 'London' },
    { '@type': 'Country', name: 'Canada' },
    { '@type': 'Country', name: 'Australia' },
    ...regions
      .filter((r) => !['US', 'GB', 'CA', 'AU'].includes(r.code))
      .map((r) => ({ '@type': 'Place', name: r.cityFocus ? `${r.name} (${r.cityFocus})` : r.name }))
  ];

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': ['Pharmacy', 'MedicalOrganization'],
    name: siteTitle,
    url: baseUrl,
    logo: config?.logo?.startsWith('http') ? config.logo : `${baseUrl}${config?.logo || '/logo.png'}`,
    description: siteDescription,
    areaServed,
    medicalSpecialty: 'Pharmacy',
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: config?.contact?.phone || '+1-123-456-7890',
      email: config?.contact?.supportEmail || config?.contact?.email || 'support@pharmauniversal.com',
      contactType: 'customer service',
      areaServed: ['US', 'GB', 'CA', 'AU', 'EU'],
      availableLanguage: ['English', 'Spanish', 'French', 'German', 'Hindi', 'Arabic', 'Japanese', 'Portuguese']
    },
    ...(socialSameAs.length > 0 ? { sameAs: socialSameAs } : {})
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteTitle,
    url: baseUrl,
    inLanguage: language,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/#/?s={search_term_string}&post_type=product`,
      'query-input': 'required name=search_term_string'
    }
  };

  const medicalWebPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    name: fullTitle,
    url: canonicalUrl,
    description: siteDescription,
    inLanguage: language,
    specialty: {
      '@type': 'MedicalSpecialty',
      name: 'Pharmacy'
    },
    ...(Array.isArray(config?.seo?.backlinks) && config.seo.backlinks.length > 0
      ? {
          citation: config.seo.backlinks
            .filter((b) => b?.url)
            .map((b) => ({
              '@type': 'CreativeWork',
              name: b.label,
              url: b.url
            }))
        }
      : {})
  };

  const breadcrumbSchema = breadcrumbs && breadcrumbs.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: b.name,
          item: b.path === '/' ? `${baseUrl}/` : `${baseUrl}/#${b.path}`
        }))
      }
    : null;

  const productPrices = product?.packages?.map((p) => Number(p.price)).filter((n) => !Number.isNaN(n)) || [];
  const productSchema = product
    ? {
        '@context': 'https://schema.org',
        '@type': ['Product', 'Drug'],
        name: product.fullName || product.name,
        nonProprietaryName: product.name,
        image: product.image,
        description: product.description || siteDescription,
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
          availability: product.isAvailable !== false ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
        }
      }
    : null;

  const itemListSchema = Array.isArray(itemList) && itemList.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: title || 'Featured Medicines Catalog',
        numberOfItems: itemList.length,
        itemListElement: itemList.slice(0, 20).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.fullName || item.name,
          url: item.slug ? `${baseUrl}/#/shop/${item.slug}` : canonicalUrl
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
              text: f.answer
            }
          }))
      }
    : null;

  const articleSchema = article
    ? {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: article.title,
        description: article.excerpt || siteDescription,
        image: article.image || resolvedImage,
        datePublished: article.publishedAt || article.createdAt,
        dateModified: article.updatedAt || article.publishedAt || article.createdAt,
        author: {
          '@type': 'Person',
          name: article.author || `${siteTitle} Editorial`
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
      <html lang={language} />
      <title>{fullTitle}</title>
      <meta name="description" content={siteDescription} />
      {siteKeywords && <meta name="keywords" content={siteKeywords} />}
      <meta name="robots" content={robotsContent} />
      <meta name="googlebot" content={robotsContent} />
      <meta name="distribution" content="global" />
      <meta name="rating" content="general" />
      <meta name="geo.region" content="US;GB;GB-LND;CA;AU;EU" />
      <meta name="geo.placename" content="United States, United Kingdom, London, Canada, Australia" />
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

      {/* Multi-country / Multi-language hreflang tags */}
      {regions.map((region) => (
        <link
          key={region.hreflang}
          rel="alternate"
          hrefLang={region.hreflang}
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
      {regions.map((r) => (
        <meta key={`og-${r.hreflang}`} property="og:locale:alternate" content={r.hreflang.replace('-', '_')} />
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
