import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, ArrowRight, Sparkles, Clock, TicketPercent } from 'lucide-react';
import { Link } from 'react-router-dom';

const MOBILE_SLIDE_INTERVAL = 3800;

const slideVariants = {
  enter: (direction) => ({
    x: direction > 0 ? '100%' : '-100%',
    opacity: 0.25
  }),
  center: {
    x: 0,
    opacity: 1
  },
  exit: (direction) => ({
    x: direction > 0 ? '-100%' : '100%',
    opacity: 0.25
  })
};

const OfferCard = ({ offer, idx, copiedId, onCopy, compact = false }) => {
  const accent = offer.accentColor || '#7CB342';
  const idKey = offer._id || `offer-${idx}`;
  const isCopied = copiedId === idKey;
  const href = offer.link || '/shop';
  const isExternal = /^https?:\/\//i.test(href);

  const ctaContent = (
    <>
      <span>Claim</span>
      <ArrowRight size={13} className="group-hover/cta:translate-x-0.5 transition-transform" />
    </>
  );

  const ctaClass =
    'group/cta inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-primary text-white text-[11px] font-heading! font-bold uppercase tracking-wider transition-colors shrink-0';

  return (
    <div className="relative h-full bg-white rounded-2xl border border-gray-100 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between overflow-hidden group font-display">
      <div className="h-1 w-full" style={{ backgroundColor: accent }} />

      <div className={compact ? 'p-3.5 pb-2.5' : 'p-4 pb-3'}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className="px-2.5 py-0.5 rounded-full text-[10px] font-heading! font-bold uppercase tracking-wider text-white truncate max-w-[55%]"
            style={{ backgroundColor: accent }}
          >
            {offer.badgeText || 'OFFER'}
          </span>
          <span className="text-base sm:text-lg font-heading! font-black text-gray-900 tracking-tight text-right notranslate shrink-0">
            {offer.discountText}
          </span>
        </div>

        <h3 className="text-sm sm:text-[15px] font-heading! font-bold text-gray-900 leading-snug line-clamp-1 group-hover:text-primary transition-colors">
          {offer.title}
        </h3>

        {offer.subtitle && (
          <p className="text-xs text-gray-500 font-display leading-snug mt-1 line-clamp-1">
            {offer.subtitle}
          </p>
        )}
      </div>

      {/* Perforated Coupon Divider */}
      <div className="relative flex items-center px-3">
        <div className="w-3 h-3 -ml-4.5 rounded-full bg-gray-50 border border-gray-100 shrink-0" />
        <div className="flex-1 border-t border-dashed border-gray-200 mx-1.5" />
        <div className="w-3 h-3 -mr-4.5 rounded-full bg-gray-50 border border-gray-100 shrink-0" />
      </div>

      <div className="px-3.5 py-2.5 bg-gray-50/60 flex items-center justify-between gap-2">
        {offer.code ? (
          <button
            type="button"
            onClick={() => onCopy(idKey, offer.code)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-gray-300 bg-white hover:border-primary text-[11px] font-display font-bold tracking-wider text-gray-900 cursor-pointer transition-colors min-w-0"
            title="Copy promo code"
          >
            <TicketPercent size={13} className="text-primary shrink-0" />
            <span className="truncate notranslate">{offer.code}</span>
            {isCopied ? (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-display font-bold text-primary shrink-0">
                <Check size={11} /> Copied
              </span>
            ) : (
              <Copy size={11} className="text-gray-400 shrink-0" />
            )}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 text-[10px] font-heading! font-bold text-gray-500 uppercase tracking-wider">
            {offer.validUntil ? (
              <>
                <Clock size={11} className="text-primary" />
                {new Date(offer.validUntil).toLocaleDateString()}
              </>
            ) : (
              'Auto-Applied'
            )}
          </span>
        )}

        {isExternal ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={ctaClass}>
            {ctaContent}
          </a>
        ) : (
          <Link to={href} className={ctaClass}>
            {ctaContent}
          </Link>
        )}
      </div>
    </div>
  );
};

const OfferWall = ({ offers = [], config }) => {
  const [copiedId, setCopiedId] = useState(null);
  const [[activeSlide, direction], setSlideState] = useState([0, 1]);
  const [isPaused, setIsPaused] = useState(false);

  const validOffers = Array.isArray(offers) ? offers : [];
  const totalSlides = validOffers.length;

  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return undefined;
    const timer = setInterval(() => {
      setSlideState(([prev]) => [(prev + 1) % totalSlides, 1]);
    }, MOBILE_SLIDE_INTERVAL);
    return () => clearInterval(timer);
  }, [totalSlides, isPaused]);

  if (totalSlides === 0) {
    return null;
  }

  const sectionTitle = config?.heroContent?.offerWallTitle || 'Exclusive Pharmacy Offers';
  const sectionSubtitle =
    config?.heroContent?.offerWallSubtitle ||
    'Verified savings, express shipping perks & multi-pack deals across USA, UK & Worldwide.';

  const handleCopy = (id, code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const paginate = (dir) => {
    setSlideState(([prev]) => [(prev + dir + totalSlides) % totalSlides, dir]);
  };

  const safeSlide = activeSlide % totalSlides;
  const currentOffer = validOffers[safeSlide];

  const desktopCols =
    validOffers.length === 1
      ? 'md:grid-cols-1 max-w-md mx-auto'
      : validOffers.length === 2
        ? 'md:grid-cols-2'
        : validOffers.length >= 4
          ? 'md:grid-cols-2 lg:grid-cols-4'
          : 'md:grid-cols-3';

  return (
    <section
      aria-label="Exclusive Pharmacy Offers"
      className="py-5 sm:py-7 bg-linear-to-b from-gray-50/90 to-white border-b border-gray-100 font-display"
    >
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-primary text-[11px] font-heading! font-bold uppercase tracking-[0.16em] shrink-0">
              <Sparkles size={13} />
              <span>Deals</span>
            </div>
            <h2 className="text-lg sm:text-xl lg:text-2xl font-heading! font-black text-gray-900 uppercase tracking-tight truncate">
              {sectionTitle}
            </h2>
            <p className="hidden lg:block text-xs text-gray-500 font-display truncate max-w-md">
              {sectionSubtitle}
            </p>
          </div>

          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gray-900 hover:bg-primary text-white text-[11px] font-heading! font-bold uppercase tracking-wider transition-colors self-start sm:self-auto shrink-0"
          >
            All Deals <ArrowRight size={13} />
          </Link>
        </div>

        {/* Mobile View: Smooth Auto-Sliding + Manual Swipeable Carousel */}
        <div
          className="md:hidden relative overflow-hidden rounded-2xl"
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div className="relative min-h-[148px] w-full overflow-hidden">
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={currentOffer._id || `mobile-offer-${safeSlide}`}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                drag={totalSlides > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_e, { offset, velocity }) => {
                  const swipe = Math.abs(offset.x) * velocity.x;
                  if (offset.x < -45 || swipe < -4000) {
                    paginate(1);
                  } else if (offset.x > 45 || swipe > 4000) {
                    paginate(-1);
                  }
                }}
                className="w-full cursor-grab active:cursor-grabbing"
              >
                <OfferCard
                  offer={currentOffer}
                  idx={safeSlide}
                  copiedId={copiedId}
                  onCopy={handleCopy}
                  compact
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Desktop & Tablet View: Compact Responsive Grid */}
        <div className={`hidden md:grid ${desktopCols} gap-3.5`}>
          {validOffers.slice(0, 4).map((offer, idx) => (
            <OfferCard
              key={offer._id || `desktop-offer-${idx}`}
              offer={offer}
              idx={idx}
              copiedId={copiedId}
              onCopy={handleCopy}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default OfferWall;
