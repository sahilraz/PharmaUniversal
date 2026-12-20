import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const GA_ID_RE = /^(G|UA|AW|DC)-[A-Z0-9-]+$/i;
const GTM_ID_RE = /^GTM-[A-Z0-9]+$/i;
const FB_PIXEL_RE = /^\d{5,30}$/;

const removeManagedNodes = (attrVal) => {
  document.querySelectorAll(`[data-pharma-seo="${attrVal}"]`).forEach((el) => el.remove());
};

const injectHtmlFragment = (htmlString, targetEl, attrVal) => {
  removeManagedNodes(attrVal);
  if (!htmlString || typeof htmlString !== 'string' || !htmlString.trim()) return;

  const template = document.createElement('template');
  template.innerHTML = htmlString.trim();

  Array.from(template.content.childNodes).forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) return;

    if (node.nodeName === 'SCRIPT') {
      const script = document.createElement('script');
      Array.from(node.attributes).forEach((attr) => {
        script.setAttribute(attr.name, attr.value);
      });
      if (node.textContent) script.textContent = node.textContent;
      script.setAttribute('data-pharma-seo', attrVal);
      targetEl.appendChild(script);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const clone = node.cloneNode(true);
      clone.setAttribute('data-pharma-seo', attrVal);
      targetEl.appendChild(clone);
    }
  });
};

const AnalyticsInjector = ({ config, isAdminRoute }) => {
  const location = useLocation();
  const seo = config?.seo;

  const gaId = (seo?.googleAnalyticsId || '').trim();
  const gtmId = (seo?.googleTagManagerId || '').trim();
  const fbPixelId = (seo?.facebookPixelId || '').trim();
  const customHeadMeta = seo?.customHeadMeta || '';
  const customBodyScripts = seo?.customBodyScripts || '';

  // Google Analytics 4 (gtag.js)
  useEffect(() => {
    if (isAdminRoute || !GA_ID_RE.test(gaId)) {
      removeManagedNodes('ga4');
      return;
    }

    if (!document.querySelector(`script[data-pharma-seo="ga4"][data-id="${gaId}"]`)) {
      removeManagedNodes('ga4');
      const external = document.createElement('script');
      external.async = true;
      external.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      external.setAttribute('data-pharma-seo', 'ga4');
      external.setAttribute('data-id', gaId);
      document.head.appendChild(external);

      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
      window.gtag('js', new Date());
      window.gtag('config', gaId, { send_page_view: false });
    }
  }, [gaId, isAdminRoute]);

  // Google Tag Manager
  useEffect(() => {
    if (isAdminRoute || !GTM_ID_RE.test(gtmId)) {
      removeManagedNodes('gtm');
      return;
    }

    if (!document.querySelector(`script[data-pharma-seo="gtm"][data-id="${gtmId}"]`)) {
      removeManagedNodes('gtm');
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });

      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
      script.setAttribute('data-pharma-seo', 'gtm');
      script.setAttribute('data-id', gtmId);
      document.head.appendChild(script);
    }
  }, [gtmId, isAdminRoute]);

  // Facebook / Meta Pixel
  useEffect(() => {
    if (isAdminRoute || !FB_PIXEL_RE.test(fbPixelId)) {
      removeManagedNodes('fb-pixel');
      return;
    }

    if (!document.querySelector(`script[data-pharma-seo="fb-pixel"][data-id="${fbPixelId}"]`)) {
      removeManagedNodes('fb-pixel');
      if (!window.fbq) {
        const fbq = function fbqFn() {
          if (fbq.callMethod) {
            fbq.callMethod.apply(fbq, arguments);
          } else {
            fbq.queue.push(arguments);
          }
        };
        fbq.push = fbq;
        fbq.loaded = true;
        fbq.version = '2.0';
        fbq.queue = [];
        window.fbq = fbq;
        window._fbq = fbq;
      }

      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      script.setAttribute('data-pharma-seo', 'fb-pixel');
      script.setAttribute('data-id', fbPixelId);
      document.head.appendChild(script);
      window.fbq('init', fbPixelId);
    }
  }, [fbPixelId, isAdminRoute]);

  // Track SPA route transitions for GA4 + Meta Pixel
  useEffect(() => {
    if (isAdminRoute) return;
    const pagePath = `${location.pathname}${location.search || ''}`;

    if (GA_ID_RE.test(gaId) && typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: pagePath,
        page_location: window.location.href,
        page_title: document.title
      });
    }

    if (FB_PIXEL_RE.test(fbPixelId) && typeof window.fbq === 'function') {
      window.fbq('track', 'PageView');
    }
  }, [location.pathname, location.search, gaId, fbPixelId, isAdminRoute]);

  // Admin-configured Custom Head Meta & Verification Scripts
  useEffect(() => {
    if (isAdminRoute) {
      removeManagedNodes('custom-head');
      return;
    }
    injectHtmlFragment(customHeadMeta, document.head, 'custom-head');
    return () => removeManagedNodes('custom-head');
  }, [customHeadMeta, isAdminRoute]);

  // Admin-configured Custom Body Scripts (e.g. Microsoft Clarity, chat widgets, remarketing)
  useEffect(() => {
    if (isAdminRoute) {
      removeManagedNodes('custom-body');
      return;
    }
    injectHtmlFragment(customBodyScripts, document.body, 'custom-body');
    return () => removeManagedNodes('custom-body');
  }, [customBodyScripts, isAdminRoute]);

  return null;
};

export default AnalyticsInjector;
