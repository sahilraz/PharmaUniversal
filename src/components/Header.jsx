import React, { useState, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, ShoppingCart, X, ChevronRight, Globe } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SearchProductItem } from "./ProductSection";
import { useCart } from "../context/CartContext";
import { useLanguage } from "../context/LanguageContext";

/** Keeps wheel scrolling strictly inside navbar dropdowns without scrolling the main page. */
const ScrollIsolatedBox = ({ className = "", onMouseLeave, children }) => {
  const boxRef = useRef(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (el.scrollHeight > el.clientHeight) {
        el.scrollTop += e.deltaY;
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  return (
    <div ref={boxRef} onMouseLeave={onMouseLeave} className={`overscroll-contain ${className}`}>
      {children}
    </div>
  );
};

const Header = ({ config, categories, products }) => {
  const [hoveredItem, setHoveredItem] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { cartCount, setIsCartOpen } = useCart();
  const {
    language,
    setLanguage,
    availableLanguages,
    currentLanguageObj,
    currencies,
    currencyCode,
    setCurrencyCode,
    activeCurrency,
    applyPreset,
    t
  } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;

  // Get dynamic categories (First 3 with different starting letters)
  const dynamicCategories = useMemo(() => {
    const seenLetters = new Set();
    const filtered = [];
    
    for (const cat of (categories || [])) {
      if (!cat?.name) continue;
      const firstLetter = cat.name.charAt(0).toUpperCase();
      if (!seenLetters.has(firstLetter)) {
        seenLetters.add(firstLetter);
        filtered.push(cat);
      }
      if (filtered.length === 3) break;
    }
    return filtered;
  }, [categories]);

  const navLinks = useMemo(() => {
    const baseLinks = [
      { name: t('nav_home'), key: 'HOME', href: "/" },
      {
        name: t('nav_about'),
        key: 'ABOUT US',
        href: "/about",
        hasDropdown: true,
        subLinks: [
          { name: t('nav_why_shop'), href: "/why-shop-with-us" },
          { name: t('nav_safe_payment'), href: "/safe-payment" },
        ],
      },
    ];

    const categoryLinks = dynamicCategories.map(cat => ({
      name: cat.label?.toUpperCase() || cat.name.toUpperCase(),
      key: cat.slug,
      href: `/product-category/${cat.slug}`,
      categorySlug: cat.slug,
      hasDropdown: true
    }));

    const footerLinks = [
      { name: t('nav_faq'), key: 'FAQ', href: '/faq' },
      { name: t('nav_how_it_works'), key: 'HOW IT WORKS', href: '/how-it-works' },
      { name: t('nav_contact'), key: 'CONTACT US', href: '/contact-us' },
    ];

    return [...baseLinks, ...categoryLinks, ...footerLinks];
  }, [dynamicCategories, language]);

  // Live Search Logic
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();
    return (products || []).filter(p => 
      (p?.name || '').toLowerCase().includes(query) || 
      p?.category?.name?.toLowerCase().includes(query) ||
      (typeof p?.category === 'string' && p.category.toLowerCase().includes(query))
    ).slice(0, 5); // Limit live results
  }, [searchQuery, products]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      navigate(`/?s=${encodeURIComponent(searchQuery)}&post_type=product`);
    }
  };

  const renderDropdown = (link) => {
    if (link.subLinks) {
      return (
        <div className="py-2 min-w-50">
          {link.subLinks.map((sub, idx) => (
            <Link
              key={idx}
              to={sub.href}
              className={`flex items-center justify-between px-6 py-3 text-sm font-semibold text-gray-700 hover:text-primary hover:bg-gray-50 transition-all group ${
                idx !== link.subLinks.length - 1 ? 'border-b border-gray-50' : ''
              }`}
            >
              {sub.name}
              <ChevronRight size={14} className="opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
            </Link>
          ))}
        </div>
      );
    }

    if (link.categorySlug) {
      const categoryProducts = (products || []).filter(p => {
        const cat = p.category;
        if (cat && typeof cat === 'object') {
          return cat.slug === link.categorySlug;
        }
        // Fallback if category is just an ID (shouldn't happen if populated)
        const foundCat = categories?.find(c => c._id === cat || c.slug === link.categorySlug);
        return foundCat?.slug === link.categorySlug;
      });

      if (categoryProducts.length === 0) return null;

      return (
        <div className="py-2 min-w-50">
          {categoryProducts.map((product, idx) => {
            const productPath = `/shop/${product.slug}`;
            const isProductActive = currentPath === productPath;
            
            return (
              <Link
                key={idx}
                to={productPath}
                className={`flex items-center justify-between px-6 py-3 text-sm font-semibold transition-all group ${
                  isProductActive ? 'text-primary bg-primary/5' : 'text-gray-700 hover:text-primary hover:bg-gray-50'
                } ${idx !== categoryProducts.length - 1 ? 'border-b border-gray-50' : ''}`}
              >
                {product.name}
                <ChevronRight size={14} className="opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
              </Link>
            );
          })}
        </div>
      );
    }
    return null;
  };

  return (
    <>
      <header className="sticky top-0 z-100 w-full bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm font-display">
        <div className="container mx-auto px-4 max-w-7xl">
          <div className="flex h-20 items-center justify-between gap-4">
            
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2">
              <div className="flex flex-col leading-tight">
                <img src={config?.logo} alt={config?.siteName} className="h-12 w-auto" />
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-4 xl:gap-6 justify-between relative">
              {navLinks.map((link) => {
              const isParentActive = currentPath === link.href;
              let isChildActive = false;

              // Fix: Home should not be active on search results
              if (link.key === 'HOME' && location.search.includes('s=')) {
                // Not active
              } else if (link.key === 'ABOUT US') {
                isChildActive = ['/why-shop-with-us', '/safe-payment'].includes(currentPath);
              } else if (link.categorySlug) {
                const categoryProducts = (products || []).filter(p => {
                  const cat = p.category;
                  if (cat && typeof cat === 'object') {
                    return cat.slug === link.categorySlug;
                  }
                  const foundCat = categories?.find(c => c._id === cat);
                  return foundCat?.slug === link.categorySlug;
                });
                isChildActive = categoryProducts.some(p => `/shop/${p.slug}` === currentPath);
              }

              const isActive = (link.key === 'HOME' && currentPath === '/' && !location.search.includes('s=')) || 
                               (link.key !== 'HOME' && (isParentActive || isChildActive));
                const isHovered = hoveredItem === link.key;

                return (
                  <div
                    key={link.key}
                    className="relative group"
                    onMouseEnter={() => setHoveredItem(link.key)}
                    onMouseLeave={() => setHoveredItem(null)}
                  >
                    <Link
                      to={link.href}
                      className={`text-sm xl:text-[15px] font-bold transition-colors py-4 font-heading! whitespace-nowrap ${
                        isActive || isHovered ? "text-primary" : "text-gray-900"
                      }`}
                    >
                      {link.name}
                    </Link>

                    {/* Dropdown Card */}
                    <AnimatePresence>
                      {link.hasDropdown && isHovered && (
                        <motion.div
                          initial={{ opacity: 0, y: -8, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.97 }}
                          transition={{ duration: 0.16, ease: "easeOut" }}
                          className="absolute top-full left-0 pt-2 z-50 min-w-60"
                        >
                          <div className="relative bg-white shadow-2xl rounded-xl border border-gray-100">
                            <div className="absolute -top-1.5 left-6 w-3 h-3 bg-white border-t border-l border-gray-100 rotate-45"></div>
                            <ScrollIsolatedBox className="relative bg-white z-10 font-display rounded-xl max-h-[min(26rem,calc(100vh-7.5rem))] overflow-y-auto admin-scrollbar">
                              {renderDropdown(link)}
                            </ScrollIsolatedBox>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </nav>

            {/* Icons & Language / Currency Switcher */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Language & Currency Switcher (notranslate so selector labels stay crisp) */}
              <div className="relative notranslate font-display" translate="no">
                <button
                  type="button"
                  onClick={() => setIsLangOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200 hover:border-primary text-xs font-display font-bold text-gray-700 hover:text-primary transition-colors cursor-pointer bg-white whitespace-nowrap"
                  aria-label="Select Language and Currency"
                >
                  <span>{(language || 'en').split('-')[0].toLowerCase()}</span>
                  <span className="text-gray-300">-</span>
                  <span className="text-primary font-black font-heading!">{(activeCurrency?.symbol || '$').trim()}</span>
                </button>
                {isLangOpen && (
                  <ScrollIsolatedBox
                    onMouseLeave={() => setIsLangOpen(false)}
                    className="absolute right-0 mt-2 w-72 max-w-[92vw] max-h-[calc(100vh-7.5rem)] overflow-y-auto admin-scrollbar bg-white rounded-2xl shadow-2xl border border-gray-100 p-4 z-50 space-y-4 font-display"
                  >
                    <div>
                      <p className="text-[10px] font-heading! font-black uppercase tracking-widest text-gray-400 mb-2">
                        Site Language
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {availableLanguages.map((lang) => (
                          <button
                            key={lang.code}
                            type="button"
                            onClick={() => {
                              setLanguage(lang.code);
                              setIsLangOpen(false);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-display font-bold border transition-all cursor-pointer ${
                              language === lang.code
                                ? 'bg-primary text-white border-primary'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-primary'
                            }`}
                          >
                            {lang.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-gray-100">
                      <p className="text-[10px] font-heading! font-black uppercase tracking-widest text-gray-400 mb-2">
                        Currency
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {currencies.map((cur) => {
                          const sym = (cur.symbol || '').trim();
                          const label = sym && sym !== cur.code ? `${sym} ${cur.code}` : cur.code;
                          return (
                            <button
                              key={cur.code}
                              type="button"
                              onClick={() => {
                                setCurrencyCode(cur.code);
                                setIsLangOpen(false);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-display font-bold border transition-all cursor-pointer ${
                                currencyCode === cur.code
                                  ? 'bg-gray-900 text-white border-gray-900'
                                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-900'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </ScrollIsolatedBox>
                )}
              </div>

              <button
                onClick={() => setIsSearchOpen(true)}
                className="p-2 text-gray-600 hover:text-primary transition-colors cursor-pointer"
              >
                <Search size={20} strokeWidth={2.5} />
              </button>
              <button 
                onClick={() => setIsCartOpen(true)}
                className="relative p-2.5 text-gray-600 hover:text-primary transition-colors cursor-pointer border border-primary/40 rounded-full group hover:border-primary"
              >
                <ShoppingCart
                  fill="currentColor"
                  size={18}
                  strokeWidth={2.5}
                  className="text-gray-600 group-hover:text-primary"
                />
                {cartCount > 0 && (
                  <span className="absolute top-0 -right-1.5 bg-primary text-white text-[9px] font-black px-1.5 py-0.5 rounded-full shadow-sm">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Search Side Panel Overlay */}
      <AnimatePresence>
        {isSearchOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSearchOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-200"
            />

            {/* Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-full max-w-100 bg-white shadow-2xl z-210 flex flex-col font-display"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-100">
                <h3 className="text-lg font-black font-heading! uppercase tracking-wider text-gray-900">
                  Search
                </h3>
                <button
                  onClick={() => setIsSearchOpen(false)}
                  className="p-2 text-gray-400 hover:text-black transition-colors cursor-pointer"
                >
                  <X size={24} />
                </button>
              </div>

              {/* Search Input Area */}
              <div className="p-6">
                <form onSubmit={handleSearchSubmit} className="relative group">
                  <input
                    autoFocus
                    type="text"
                    placeholder={t('search_placeholder')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-4 pr-12 text-sm outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all font-medium"
                  />
                  <button
                    type="submit"
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors cursor-pointer"
                  >
                    <Search size={20} strokeWidth={2.5} />
                  </button>
                </form>

                {/* Results Section */}
                <div className="mt-8">
                  {searchQuery && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                          {searchResults.length > 0
                            ? "Live Results"
                            : "No Results Found"}
                        </span>
                        {searchResults.length > 0 && (
                          <button
                            onClick={handleSearchSubmit}
                            className="text-[10px] font-black uppercase text-primary hover:underline cursor-pointer"
                          >
                            View All
                          </button>
                        )}
                      </div>

                      {searchResults.map((product) => (
                        <SearchProductItem
                          key={product._id}
                          product={product}
                          onClick={() => setIsSearchOpen(false)}
                        />
                      ))}

                      {searchResults.length === 0 && searchQuery && (
                        <div className="py-10 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                          <p className="text-sm text-gray-500 font-medium">
                            No products matching "{searchQuery}"
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Info */}
              <div className="mt-auto p-6 bg-gray-50/50 border-t border-gray-100">
                <p className="text-[11px] text-gray-400 text-center leading-relaxed">
                  Start typing to see products in real-time. Press Enter to view
                  full results.
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Header;
