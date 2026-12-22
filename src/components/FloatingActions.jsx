import React, { Suspense, lazy, useEffect, useState, useRef } from 'react';
import { MessageSquare, ArrowUp, Mail } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PharmaAssistChat = lazy(() => import('./PharmaAssistChat'));

const FloatingActions = ({ config }) => {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [liveChatEnabled, setLiveChatEnabled] = useState(config?.aiChat?.enabled !== false);
  const constraintsRef = useRef(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    setLiveChatEnabled(config?.aiChat?.enabled !== false);
    if (config?.aiChat?.enabled === false) {
      setIsChatOpen(false);
    }
  }, [config?.aiChat?.enabled]);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const handleChatClick = () => {
    if (isDraggingRef.current) return;
    setIsChatOpen(true);
  };

  return (
    <>
      {/* Constraint Boundary for Dragging */}
      <div ref={constraintsRef} className="fixed inset-0 pointer-events-none z-50 overflow-hidden" />

      {/* Scroll To Top Button */}
      <AnimatePresence>
        {showScrollTop && !isChatOpen && (
          <motion.button
            initial={{ opacity: 0, y: 30, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.8 }}
            transition={{ duration: 0.25 }}
            onClick={scrollToTop}
            className="fixed bottom-0 right-0 z-50 w-12 h-12 bg-gray-700 text-white shadow-2xl flex items-center justify-center hover:bg-lime-500 transition-colors duration-300 cursor-pointer"
          >
            <ArrowUp strokeWidth={4} size={22} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Support Mail Button (Draggable) */}
      {!isChatOpen && (
        <motion.div
          drag
          dragConstraints={constraintsRef}
          dragElastic={0.1}
          whileDrag={{ scale: 1.1, cursor: 'grabbing' }}
          className="fixed bottom-12 left-6 z-60 pointer-events-auto"
        >
          <a
            href={`mailto:${config?.contact?.supportEmail}`}
            className="bg-blue-500 text-white p-4 rounded-full shadow-2xl flex items-center justify-center cursor-pointer hover:bg-blue-600 transition-colors"
            aria-label="Email support"
          >
            <Mail size={28} className="pointer-events-none" />
          </a>
        </motion.div>
      )}

      {/* AI Chat temporarily hidden — remove "hidden" class below to re-enable */}
      <div className="hidden">
        {/* Support Chat Button (Draggable, opens PharmaAssist AI when enabled by admin) */}
        {liveChatEnabled && !isChatOpen && (
          <motion.div
            drag
            dragConstraints={constraintsRef}
            dragElastic={0.1}
            whileDrag={{ scale: 1.05, cursor: 'grabbing' }}
            onDragStart={() => {
              isDraggingRef.current = true;
            }}
            onDragEnd={() => {
              setTimeout(() => {
                isDraggingRef.current = false;
              }, 120);
            }}
            onClick={handleChatClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleChatClick();
              }
            }}
            aria-label="Open PharmaAssist AI Chat"
            className="fixed bottom-12 right-6 z-60 flex gap-2 items-center pointer-events-auto cursor-pointer select-none"
          >
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white px-4 py-2 rounded-xl shadow-xl flex items-center gap-2 border border-gray-100 hover:border-primary/40 transition-colors whitespace-nowrap"
            >
              <span className="text-[15px] font-display font-semibold text-gray-700 pointer-events-none">
                Chat with us 👋
              </span>
            </motion.div>

            <div className="w-14 h-14 bg-[#2B34E1] hover:bg-primary rounded-full flex items-center justify-center text-white shadow-2xl hover:scale-110 transition-all">
              <MessageSquare fill="currentColor" size={28} className="pointer-events-none" />
            </div>
          </motion.div>
        )}

        {/* PharmaAssist AI Live Chat Popup (Full screen on mobile, bottom-right floating on desktop) */}
        {liveChatEnabled && (
          <Suspense fallback={null}>
            <PharmaAssistChat
              isOpen={isChatOpen}
              onClose={() => setIsChatOpen(false)}
              onRemoteToggle={(enabled) => setLiveChatEnabled(enabled)}
              config={config}
            />
          </Suspense>
        )}
      </div>
    </>
  );
};

export default FloatingActions;
