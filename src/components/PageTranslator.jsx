import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { useLanguage } from '../context/LanguageContext';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'SVG']);
const STORAGE_PREFIX = 'pharma_tr_v1_';

// Tracks each Text node's original English string without altering DOM node structure
const originalTextMap = new WeakMap();
const trackedNodes = new Set();

const loadCache = (baseLang) => {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${baseLang}`);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const saveCache = (baseLang, cacheObj) => {
  try {
    const entries = Object.entries(cacheObj).slice(-600);
    localStorage.setItem(`${STORAGE_PREFIX}${baseLang}`, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore quota errors
  }
};

const shouldSkipText = (text) => {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 2) return true;
  // Skip pure numbers, prices, symbols, dates, codes
  if (/^[\d\s.,$€£₹¥+\-*/%():×•|#@!?]+$/.test(trimmed)) return true;
  if (/^[A-Z0-9_-]{3,20}$/.test(trimmed) && /\d/.test(trimmed)) return true; // promo codes like WELCOME15
  return false;
};

const isInsideNotranslate = (node) => {
  let el = node.parentElement;
  while (el) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.classList?.contains('notranslate') || el.getAttribute('translate') === 'no') return true;
    el = el.parentElement;
  }
  return false;
};

const collectTextNodes = (rootEl) => {
  if (!rootEl) return [];
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (!node.parentElement) return NodeFilter.FILTER_REJECT;
      if (isInsideNotranslate(node)) return NodeFilter.FILTER_REJECT;
      const original = originalTextMap.has(node) ? originalTextMap.get(node) : node.nodeValue;
      if (shouldSkipText(original || '')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodes = [];
  let current;
  while ((current = walker.nextNode())) {
    if (!originalTextMap.has(current)) {
      originalTextMap.set(current, current.nodeValue);
      trackedNodes.add(current);
    }
    nodes.push(current);
  }
  return nodes;
};

const restoreOriginalTexts = () => {
  trackedNodes.forEach((node) => {
    if (!node.isConnected) {
      trackedNodes.delete(node);
      return;
    }
    const orig = originalTextMap.get(node);
    if (typeof orig === 'string' && node.nodeValue !== orig) {
      node.nodeValue = orig;
    }
  });
};

const PageTranslator = ({ isAdminRoute }) => {
  const { language } = useLanguage();
  const { pathname, search } = useLocation();
  const observerRef = useRef(null);
  const timerRef = useRef(null);
  const apiUrl = import.meta.env.VITE_API_URL || '/api';

  useEffect(() => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const baseLang = (language || 'en').split('-')[0].toLowerCase();

    // Admin panel ALWAYS stays in English
    if (isAdminRoute || baseLang === 'en') {
      restoreOriginalTexts();
      return;
    }

    let cancelled = false;
    const cache = loadCache(baseLang);

    const translatePageNodes = async () => {
      if (cancelled) return;
      const rootEl = document.getElementById('root');
      if (!rootEl) return;

      const nodes = collectTextNodes(rootEl);
      const missingMap = new Map(); // trimmedOriginal -> [nodes]

      nodes.forEach((node) => {
        const orig = originalTextMap.get(node);
        if (!orig) return;
        const trimmed = orig.trim();
        if (cache[trimmed]) {
          const leading = orig.match(/^\s*/)?.[0] || '';
          const trailing = orig.match(/\s*$/)?.[0] || '';
          const nextVal = `${leading}${cache[trimmed]}${trailing}`;
          if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
        } else {
          if (!missingMap.has(trimmed)) missingMap.set(trimmed, []);
          missingMap.get(trimmed).push(node);
        }
      });

      const missingTexts = Array.from(missingMap.keys());
      if (missingTexts.length === 0) return;

      // Batch requests of up to 30 strings
      for (let i = 0; i < missingTexts.length; i += 30) {
        if (cancelled) return;
        const batch = missingTexts.slice(i, i + 30);
        try {
          const res = await axios.post(`${apiUrl}/translate`, {
            targetLang: baseLang,
            texts: batch
          });
          if (cancelled) return;

          const map = res.data?.translations || {};
          let cacheUpdated = false;

          for (const src of batch) {
            const tr = map[src];
            if (typeof tr === 'string' && tr.trim()) {
              cache[src] = tr;
              cacheUpdated = true;
              const targetNodes = missingMap.get(src) || [];
              targetNodes.forEach((node) => {
                if (!node.isConnected) return;
                const orig = originalTextMap.get(node);
                if (!orig) return;
                const leading = orig.match(/^\s*/)?.[0] || '';
                const trailing = orig.match(/\s*$/)?.[0] || '';
                const nextVal = `${leading}${tr}${trailing}`;
                if (node.nodeValue !== nextVal) {
                  node.nodeValue = nextVal;
                }
              });
            }
          }
          if (cacheUpdated) saveCache(baseLang, cache);
        } catch {
          // Silently keep original text if translation API is unreachable
        }
      }
    };

    // Initial translation pass after render
    timerRef.current = setTimeout(translatePageNodes, 80);

    // Observe newly mounted/updated DOM regions on storefront navigation/modals
    const rootEl = document.getElementById('root');
    if (rootEl) {
      observerRef.current = new MutationObserver(() => {
        if (cancelled) return;
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(translatePageNodes, 180);
      });
      observerRef.current.observe(rootEl, { childList: true, subtree: true });
    }

    return () => {
      cancelled = true;
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [language, isAdminRoute, pathname, search, apiUrl]);

  return null;
};

export default PageTranslator;
