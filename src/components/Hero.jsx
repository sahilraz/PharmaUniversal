import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import bannerBg from '../assets/media/pu-bnr-1.webp';

const AUTO_SWIPE_INTERVAL_MS = 4500;
const SWIPE_THRESHOLD_PX = 50;

const Hero = ({ config }) => {
  const banners = useMemo(() => {
    const configured = (config?.banners || []).filter((b) => b && b.image && b.isActive !== false);
    if (configured.length > 0) return configured;
    return [
      {
        image: bannerBg,
        title: config?.siteName || 'Pharma Universal',
        subtitle: config?.tagline || '',
        link: '/shop'
      }
    ];
  }, [config]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const timerRef = useRef(null);
  const isMultiple = banners.length > 1;

  // Clamp index if admin changes banner count
  useEffect(() => {
    if (currentIndex >= banners.length) {
      setCurrentIndex(0);
    }
  }, [banners.length, currentIndex]);

  // Auto-swipe when multiple banners exist
  useEffect(() => {
    if (!isMultiple || isDragging) return;

    timerRef.current = setInterval(() => {
      setDirection(1);
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, AUTO_SWIPE_INTERVAL_MS);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isMultiple, banners.length, isDragging, currentIndex]);

  const handleDragEnd = (_event, info) => {
    setIsDragging(false);
    if (!isMultiple) return;

    if (info.offset.x < -SWIPE_THRESHOLD_PX) {
      setDirection(1);
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    } else if (info.offset.x > SWIPE_THRESHOLD_PX) {
      setDirection(-1);
      setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length);
    }
  };

  const activeBanner = banners[currentIndex] || banners[0];

  const renderBannerContent = (banner) => {
    const imgElement = (
      <img
        src={banner.image}
        alt={banner.title || 'Pharmacy Banner'}
        draggable={false}
        className="w-full h-full object-cover select-none"
      />
    );

    const overlay = (banner.title || banner.subtitle) && banners.length > 1 ? (
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/65 via-black/25 to-transparent p-6 md:p-10 pointer-events-none">
        {banner.title && (
          <h2 className="text-white text-xl md:text-3xl font-heading! font-black uppercase tracking-tight drop-shadow">
            {banner.title}
          </h2>
        )}
        {banner.subtitle && (
          <p className="text-white/90 text-xs md:text-sm font-display mt-1 max-w-2xl drop-shadow">
            {banner.subtitle}
          </p>
        )}
      </div>
    ) : null;

    const targetLink = banner.link || '/shop';
    const isExternal = /^https?:\/\//i.test(targetLink);

    if (isExternal) {
      return (
        <a href={targetLink} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
          {imgElement}
          {overlay}
        </a>
      );
    }

    return (
      <Link
        to={targetLink}
        onClick={(e) => {
          if (isDragging) e.preventDefault();
        }}
        className="block w-full h-full"
      >
        {imgElement}
        {overlay}
      </Link>
    );
  };

  const variants = {
    enter: (dir) => ({
      x: dir > 0 ? '100%' : '-100%',
      opacity: 0.4
    }),
    center: {
      x: 0,
      opacity: 1
    },
    exit: (dir) => ({
      x: dir > 0 ? '-100%' : '100%',
      opacity: 0.4
    })
  };

  return (
    <section className="py-6 lg:py-12 bg-white">
      <div className="container mx-auto px-4 max-w-6xl">
        <div
          className={`relative overflow-hidden rounded-[30px] aspect-16/6 md:aspect-16/5 lg:aspect-16/6.5 shadow-2xl bg-gray-100 ${
            isMultiple ? 'cursor-grab active:cursor-grabbing touch-pan-y' : ''
          }`}
        >
          {isMultiple ? (
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={currentIndex}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragStart={() => setIsDragging(true)}
                onDragEnd={handleDragEnd}
                className="absolute inset-0 w-full h-full"
              >
                {renderBannerContent(activeBanner)}
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="absolute inset-0 w-full h-full">
              {renderBannerContent(activeBanner)}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Hero;
