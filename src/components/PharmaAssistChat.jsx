import React, { useEffect, useRef, useState, useCallback } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  X,
  Send,
  Package,
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  RotateCcw,
  Copy,
  Check,
  ShieldCheck,
  Radio,
  Search,
  Mail,
  Phone,
  FileText,
  ExternalLink
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const API_URL = import.meta.env.VITE_API_URL || '/api';
const STORAGE_KEY_MSGS = 'pharmaassist_messages_v1';
const STORAGE_KEY_ORDER = 'pharmaassist_tracked_order_v1';

const DEFAULT_QUICK_PROMPTS = [
  'Which medicines are in stock?',
  'Best medicine for pain relief',
  'Medicine for anxiety or sleep',
  'Check my order & payment status',
  'Prescriptions & safety guidelines',
  'Refund & returns policy',
  'Contact customer support'
];

const TOPIC_BAR_ITEMS = [
  { label: 'In-Stock Meds', query: 'Which medicines are in stock?' },
  { label: 'Order & Payment', query: 'Check my order & payment status' },
  { label: 'Prescriptions', query: 'How do prescriptions work?' },
  { label: 'Refunds', query: 'What is your refund and return policy?' },
  { label: 'Policies', query: 'Show delivery and privacy policies' },
  { label: 'Support', query: 'Contact customer support' }
];

const INITIAL_WELCOME = {
  id: 'welcome-1',
  role: 'assistant',
  text:
    "Hi! I'm **PharmaAssist AI** for **PharmaUniversal**.\n\n" +
    'Ask me about **live medicine stock**, **medicine details & dosages**, **in-stock recommendations by condition**, or **real-time order & payment status**.',
  quickReplies: DEFAULT_QUICK_PROMPTS.slice(0, 4),
  timestamp: new Date().toISOString()
};

const renderInlineFormatting = (text) => {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`|~~[^~]+~~|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx} className="font-bold text-gray-900">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-gray-100 text-primary font-display font-bold text-[11px] notranslate">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return <del key={idx} className="text-gray-400">{part.slice(2, -2)}</del>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx} className="text-gray-600">{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const FormattedMessageText = ({ text }) => {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1 text-[13px] leading-relaxed font-display text-gray-700">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        return <div key={i}>{renderInlineFormatting(line)}</div>;
      })}
    </div>
  );
};

const getStatusBadgeClasses = (status = '') => {
  const s = status.toLowerCase();
  if (['paid', 'delivered', 'completed'].includes(s)) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (['processing', 'shipped'].includes(s)) {
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }
  if (s === 'cancelled') {
    return 'bg-red-50 text-red-700 border-red-200';
  }
  return 'bg-amber-50 text-amber-700 border-amber-200';
};

const PharmaAssistChat = ({ isOpen, onClose, onRemoteToggle, config }) => {
  const { activeCurrency, formatPrice } = useLanguage();
  const siteName = config?.siteName || 'PharmaUniversal';
  const assistantName = config?.aiChat?.assistantName || 'PharmaAssist AI';
  const customWelcomeText = config?.aiChat?.welcomeMessage?.trim();

  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY_MSGS);
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // ignore
    }
    return [
      customWelcomeText
        ? { ...INITIAL_WELCOME, text: customWelcomeText }
        : INITIAL_WELCOME
    ];
  });

  const [trackedOrder, setTrackedOrder] = useState(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY_ORDER);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [liveStatus, setLiveStatus] = useState('connecting');
  const [liveInStockCount, setLiveInStockCount] = useState(null);
  const [liveToast, setLiveToast] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);

  // Order lookup form state
  const [verifyOrderId, setVerifyOrderId] = useState(trackedOrder?.orderId || '');
  const [verifyEmail, setVerifyEmail] = useState(trackedOrder?.email || '');
  const [isVerifyingOrder, setIsVerifyingOrder] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  const scrollBoxRef = useRef(null);
  const inputRef = useRef(null);

  // Persist messages & tracked order cleanly per session
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY_MSGS, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    try {
      if (trackedOrder) {
        sessionStorage.setItem(STORAGE_KEY_ORDER, JSON.stringify(trackedOrder));
      } else {
        sessionStorage.removeItem(STORAGE_KEY_ORDER);
      }
    } catch {
      // ignore
    }
  }, [trackedOrder]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (!isOpen) return;
    const el = scrollBoxRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isSending, isOpen]);

  // Focus input when opened on desktop
  useEffect(() => {
    if (isOpen && window.innerWidth >= 768) {
      setTimeout(() => inputRef.current?.focus(), 180);
    }
  }, [isOpen]);

  // Prevent scroll bleed from chat messages onto page body
  useEffect(() => {
    const el = scrollBoxRef.current;
    if (!el || !isOpen) return;
    const handleWheel = (e) => {
      e.stopPropagation();
      const atTop = el.scrollTop === 0 && e.deltaY < 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
      if (atTop || atBottom) {
        e.preventDefault();
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [isOpen]);

  const showTemporaryToast = useCallback((text) => {
    setLiveToast(text);
    setTimeout(() => {
      setLiveToast((prev) => (prev === text ? null : prev));
    }, 5000);
  }, []);

  // Real-time Server-Sent Events subscription when chat is open
  useEffect(() => {
    if (!isOpen) return undefined;

    const params = new URLSearchParams();
    if (trackedOrder?.orderId && trackedOrder?.email) {
      params.set('orderId', trackedOrder.orderId);
      params.set('email', trackedOrder.email);
    }

    const streamUrl = `${API_URL}/chat/stream${params.toString() ? `?${params.toString()}` : ''}`;
    let evtSource;

    try {
      evtSource = new EventSource(streamUrl);

      evtSource.addEventListener('connected', (e) => {
        setLiveStatus('live');
        try {
          const data = JSON.parse(e.data);
          if (typeof data.inStockCount === 'number') {
            setLiveInStockCount(data.inStockCount);
          }
        } catch {
          // ignore
        }
      });

      evtSource.addEventListener('order_updated', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (!data?.order) return;
          const ord = data.order;
          setMessages((prev) => [
            ...prev,
            {
              id: `live-ord-${Date.now()}`,
              role: 'assistant',
              isLiveUpdate: true,
              text:
                `**Live Order Update** for **${ord.shortId}**:\n` +
                `• **Order Status:** ${ord.status}\n` +
                `• **Payment Status:** ${ord.paymentStatus}`,
              order: ord,
              timestamp: data.timestamp || new Date().toISOString()
            }
          ]);
        } catch {
          // ignore
        }
      });

      evtSource.addEventListener('stock_updated', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data?.name) {
            showTemporaryToast(
              `Live Inventory: ${data.name} is now ${data.inStock ? 'In Stock' : 'Out of Stock'}`
            );
          }
        } catch {
          // ignore
        }
      });

      evtSource.addEventListener('offer_updated', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data?.title && data?.isActive) {
            showTemporaryToast(`New Promo Live: ${data.title} (${data.discountText})`);
          }
        } catch {
          // ignore
        }
      });

      evtSource.addEventListener('chat_config_updated', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data?.enabled === false) {
            onRemoteToggle?.(false);
            onClose?.();
          }
        } catch {
          // ignore
        }
      });

      evtSource.onerror = () => {
        setLiveStatus('reconnecting');
      };
    } catch {
      setLiveStatus('offline');
    }

    return () => {
      evtSource?.close();
    };
  }, [isOpen, trackedOrder?.orderId, trackedOrder?.email, showTemporaryToast]);

  const sendMessage = async (textOverride = null) => {
    const text = String(textOverride !== null ? textOverride : inputValue).trim();
    if (!text || isSending) return;

    if (textOverride === null) {
      setInputValue('');
    }

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    const recentHistory = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text
    }));

    try {
      const res = await axios.post(`${API_URL}/chat`, {
        message: text,
        history: recentHistory,
        orderLookup: trackedOrder,
        currencySymbol: activeCurrency?.symbol || '$',
        currencyRate: activeCurrency?.rate || 1,
        currencyCode: activeCurrency?.code || 'USD'
      });

      const data = res.data || {};
      if (data.order?._id && verifyEmail) {
        setTrackedOrder({
          orderId: data.order._id,
          email: verifyEmail.trim().toLowerCase()
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'I checked our live pharmacy records for you.',
          poweredBy: data.poweredBy || null,
          products: data.products || [],
          offers: data.offers || [],
          order: data.order || null,
          supportCard: data.supportCard || null,
          policyLinks: data.policyLinks || [],
          requiresOrderVerification: Boolean(data.requiresOrderVerification),
          quickReplies: data.quickReplies || [],
          timestamp: data.timestamp || new Date().toISOString()
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            err.response?.data?.message ||
            'Sorry, I had trouble reaching live pharmacy inventory right now. Please try again in a moment.',
          quickReplies: ['Which medicines are in stock?', 'Show active promo codes'],
          timestamp: new Date().toISOString()
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleOrderVerifySubmit = async (e) => {
    e.preventDefault();
    const cleanId = verifyOrderId.trim();
    const cleanEmail = verifyEmail.trim().toLowerCase();
    if (!cleanId || !cleanEmail) {
      setVerifyError('Please enter both your Order Number and Billing Email.');
      return;
    }

    setVerifyError('');
    setIsVerifyingOrder(true);
    try {
      const res = await axios.post(`${API_URL}/chat/order-status`, {
        orderId: cleanId,
        email: cleanEmail
      });

      const ord = res.data?.order;
      if (ord) {
        setTrackedOrder({ orderId: ord._id, email: cleanEmail });
        setMessages((prev) => [
          ...prev,
          {
            id: `ord-${Date.now()}`,
            role: 'assistant',
            text:
              `Verified live details for **${ord.shortId}**:\n` +
              `• **Order Status:** ${ord.status}\n` +
              `• **Payment Status:** ${ord.paymentStatus}\n` +
              `Real-time SSE tracking is now active for this order.`,
            order: ord,
            quickReplies: ['Show active promo codes', 'Which medicines are in stock?'],
            timestamp: new Date().toISOString()
          }
        ]);
      }
    } catch (err) {
      setVerifyError(
        err.response?.data?.message || 'No matching order found for that Order # and email.'
      );
    } finally {
      setIsVerifyingOrder(false);
    }
  };

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const resetConversation = () => {
    setMessages([{ ...INITIAL_WELCOME, timestamp: new Date().toISOString() }]);
    setTrackedOrder(null);
    setVerifyOrderId('');
    setVerifyEmail('');
    setVerifyError('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          role="dialog"
          aria-label="PharmaAssist AI Live Pharmacy Concierge"
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 md:inset-auto md:bottom-6 md:right-6 w-full h-dvh md:w-102.5 lg:w-110 md:h-[min(640px,calc(100vh-3rem))] bg-white md:rounded-3xl shadow-2xl border-0 md:border md:border-gray-200/90 z-220 flex flex-col overflow-hidden font-display"
        >
          {/* Header */}
          <div className="bg-linear-to-r from-[#0b1f15] via-[#133322] to-[#0f172a] text-white px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3 shrink-0 shadow-sm">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/30 shrink-0 relative">
                <Sparkles size={20} />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0b1f15] ${
                    liveStatus === 'live'
                      ? 'bg-emerald-400 animate-pulse'
                      : liveStatus === 'reconnecting'
                        ? 'bg-amber-400'
                        : 'bg-gray-400'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-heading! font-black tracking-tight text-white truncate">
                    {assistantName}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-heading! font-bold uppercase tracking-wider text-emerald-300 shrink-0">
                    <Radio size={10} className={liveStatus === 'live' ? 'animate-pulse' : ''} />
                    {liveStatus === 'live' ? 'Live' : 'Sync'}
                  </span>
                </div>
                <p className="text-[11px] text-gray-300 font-display truncate">
                  {siteName} Concierge
                  {liveInStockCount !== null ? ` • ${liveInStockCount} In Stock` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={resetConversation}
                className="p-2 rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={16} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Close chat"
                aria-label="Close chat"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Real-time Notification Strip */}
          <AnimatePresence>
            {liveToast && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="bg-emerald-50 border-b border-emerald-100 px-4 py-2 text-[11px] font-display font-semibold text-emerald-800 flex items-center gap-2 shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
                <span className="truncate">{liveToast}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Messages Feed */}
          <div
            ref={scrollBoxRef}
            className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 bg-gray-50/70 admin-scrollbar"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 shadow-xs ${
                      isUser
                        ? 'bg-primary text-white rounded-br-sm'
                        : msg.isLiveUpdate
                          ? 'bg-emerald-50 border border-emerald-200 text-gray-800 rounded-bl-sm'
                          : 'bg-white border border-gray-100 text-gray-800 rounded-bl-sm'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-[13px] font-display font-medium leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </p>
                    ) : (
                      <FormattedMessageText text={msg.text} />
                    )}

                    {/* Product Stock & Recommendation Cards */}
                    {Array.isArray(msg.products) && msg.products.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {msg.products.map((prod) => (
                          <div
                            key={prod._id || prod.slug}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 border border-gray-100 hover:border-primary/40 transition-colors"
                          >
                            {prod.image ? (
                              <img
                                src={prod.image}
                                alt={prod.name}
                                className="w-12 h-12 rounded-lg object-contain bg-white border border-gray-100 shrink-0 p-1"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                                <Package size={18} />
                              </div>
                            )}

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="text-xs font-heading! font-bold text-gray-900 truncate">
                                  {prod.name}
                                </h4>
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-heading! font-bold uppercase ${
                                    prod.inStock
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : 'bg-red-100 text-red-700'
                                  }`}
                                >
                                  {prod.inStock ? <CheckCircle2 size={9} /> : <XCircle size={9} />}
                                  {prod.inStock ? 'In Stock' : 'Out'}
                                </span>
                              </div>
                              <p className="text-[11px] font-display text-gray-500 truncate">
                                {prod.category} • From{' '}
                                <span className="font-bold text-gray-900 notranslate">
                                  {formatPrice(prod.minPrice)}
                                </span>
                              </p>
                            </div>

                            <Link
                              to={`/shop/${prod.slug}`}
                              onClick={() => {
                                if (window.innerWidth < 768) onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-900 hover:bg-primary text-white text-[10px] font-heading! font-bold uppercase tracking-wider transition-colors shrink-0"
                            >
                              View <ArrowRight size={11} />
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Active Offers Cards */}
                    {Array.isArray(msg.offers) && msg.offers.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {msg.offers.map((offer, i) => (
                          <div
                            key={offer._id || i}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-heading! font-bold text-gray-900 truncate">
                                {offer.title}
                              </p>
                              <p className="text-[11px] font-heading! font-black text-primary notranslate">
                                {offer.discountText}
                              </p>
                            </div>
                            {offer.code && (
                              <button
                                type="button"
                                onClick={() => handleCopyCode(offer.code)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-dashed border-primary text-[11px] font-display font-bold text-gray-900 cursor-pointer shrink-0 notranslate"
                              >
                                <span>{offer.code}</span>
                                {copiedCode === offer.code ? (
                                  <Check size={12} className="text-primary" />
                                ) : (
                                  <Copy size={11} className="text-gray-400" />
                                )}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Live Order & Payment Status Card */}
                    {msg.order && (
                      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-heading! font-black text-gray-900">
                            Order {msg.order.shortId}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-heading! font-bold uppercase border ${getStatusBadgeClasses(
                              msg.order.status
                            )}`}
                          >
                            {msg.order.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="bg-white p-2 rounded-lg border border-slate-100">
                            <span className="text-[9px] font-heading! font-bold uppercase text-gray-400 flex items-center gap-1">
                              <CreditCard size={10} /> Payment
                            </span>
                            <p className="font-display font-bold text-gray-800 mt-0.5 leading-tight">
                              {msg.order.paymentStatus}
                            </p>
                          </div>
                          <div className="bg-white p-2 rounded-lg border border-slate-100">
                            <span className="text-[9px] font-heading! font-bold uppercase text-gray-400 flex items-center gap-1">
                              <Clock size={10} /> Total
                            </span>
                            <p className="font-display font-black text-primary mt-0.5 notranslate">
                              {formatPrice(msg.order.totalAmount)}
                            </p>
                          </div>
                        </div>

                        {Array.isArray(msg.order.items) && msg.order.items.length > 0 && (
                          <div className="text-[11px] text-gray-600 space-y-0.5 border-t border-slate-200/70 pt-2">
                            {msg.order.items.slice(0, 3).map((it, idx) => (
                              <div key={idx} className="flex justify-between gap-2">
                                <span className="truncate">
                                  {it.name} ({it.packageName}) × {it.quantity}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Secure Order Verification Mini Form */}
                    {msg.requiresOrderVerification && (
                      <form
                        onSubmit={handleOrderVerifySubmit}
                        className="mt-3 p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-2"
                      >
                        <div className="flex items-center gap-1.5 text-[10px] font-heading! font-bold uppercase tracking-wider text-gray-600">
                          <ShieldCheck size={13} className="text-primary" />
                          <span>Verify Order &amp; Payment Status</span>
                        </div>
                        <input
                          type="text"
                          value={verifyOrderId}
                          onChange={(e) => setVerifyOrderId(e.target.value)}
                          placeholder="Order # (e.g. #A1B2C3)"
                          className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-xs font-display outline-none focus:border-primary"
                        />
                        <input
                          type="email"
                          value={verifyEmail}
                          onChange={(e) => setVerifyEmail(e.target.value)}
                          placeholder="Billing email used at checkout"
                          className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-xs font-display outline-none focus:border-primary"
                        />
                        {verifyError && (
                          <p className="text-[11px] text-red-600 font-medium">{verifyError}</p>
                        )}
                        <button
                          type="submit"
                          disabled={isVerifyingOrder}
                          className="w-full py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-heading! font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                        >
                          <Search size={13} />
                          {isVerifyingOrder ? 'Checking Live Status...' : 'Track Order & Payment'}
                        </button>
                      </form>
                    )}

                    {/* Support & Contact Card */}
                    {msg.supportCard && (
                      <div className="mt-3 p-3 rounded-xl bg-blue-50/70 border border-blue-200/70 space-y-2">
                        <p className="text-[10px] font-heading! font-bold uppercase tracking-wider text-blue-800">
                          Direct Support &amp; Escalation
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {msg.supportCard.supportEmail && (
                            <a
                              href={`mailto:${msg.supportCard.supportEmail}?subject=${encodeURIComponent(`Support Request - ${siteName}`)}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-heading! font-bold transition-colors"
                            >
                              <Mail size={12} /> Email Support
                            </a>
                          )}
                          {msg.supportCard.phone && (
                            <a
                              href={`tel:${msg.supportCard.phone}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-blue-800 text-[11px] font-display font-bold hover:border-blue-400 transition-colors notranslate"
                            >
                              <Phone size={12} /> {msg.supportCard.phone}
                            </a>
                          )}
                          <Link
                            to={msg.supportCard.contactPath || '/contact-us'}
                            onClick={() => {
                              if (window.innerWidth < 768) onClose();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-primary text-white text-[11px] font-heading! font-bold transition-colors"
                          >
                            Contact Form <ArrowRight size={11} />
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* Policy & Prescription Links */}
                    {Array.isArray(msg.policyLinks) && msg.policyLinks.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {msg.policyLinks.map((pl) => (
                          <Link
                            key={pl.path}
                            to={pl.path}
                            onClick={() => {
                              if (window.innerWidth < 768) onClose();
                            }}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 hover:bg-primary/5 border border-gray-200 hover:border-primary/40 transition-colors group"
                          >
                            <div className="min-w-0 flex items-start gap-2">
                              <FileText size={14} className="text-primary shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-xs font-heading! font-bold text-gray-900 group-hover:text-primary truncate">
                                  {pl.label}
                                </p>
                                {pl.desc && (
                                  <p className="text-[10px] font-display text-gray-500 truncate">
                                    {pl.desc}
                                  </p>
                                )}
                              </div>
                            </div>
                            <ExternalLink size={12} className="text-gray-400 group-hover:text-primary shrink-0" />
                          </Link>
                        ))}
                      </div>
                    )}

                    {msg.poweredBy?.model && (
                      <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-end">
                        <span className="text-[9px] font-display font-semibold text-gray-400 uppercase tracking-wider notranslate">
                          AI • {msg.poweredBy.provider} ({msg.poweredBy.model})
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Quick Reply Suggestions */}
                  {!isUser && Array.isArray(msg.quickReplies) && msg.quickReplies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2 max-w-[95%]">
                      {msg.quickReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => sendMessage(qr)}
                          disabled={isSending}
                          className="px-2.5 py-1 rounded-full bg-white hover:bg-primary hover:text-white border border-gray-200 hover:border-primary text-[11px] font-display font-semibold text-gray-700 transition-colors cursor-pointer"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start">
                <div className="bg-white border border-gray-100 rounded-2xl rounded-bl-sm px-4 py-3 shadow-xs flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
                  <span className="text-[11px] font-display text-gray-400 ml-1">
                    Checking live pharmacy data...
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Topic Shortcut Bar */}
          <div className="px-3 py-2 bg-white border-t border-gray-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {TOPIC_BAR_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => sendMessage(item.query)}
                disabled={isSending}
                className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-primary hover:text-white text-[10px] font-heading! font-bold uppercase tracking-wider text-gray-600 whitespace-nowrap transition-colors cursor-pointer shrink-0"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-gray-100 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about stock, medicines, or order status..."
              className="flex-1 bg-gray-50 border border-gray-200 focus:border-primary focus:bg-white rounded-xl px-3.5 py-2.5 text-xs sm:text-[13px] font-display outline-none transition-all"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isSending}
              aria-label="Send message"
              className="p-2.5 rounded-xl bg-primary hover:bg-primary-hover disabled:bg-gray-200 disabled:text-gray-400 text-white transition-colors cursor-pointer shrink-0"
            >
              <Send size={18} />
            </button>
          </form>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

export default PharmaAssistChat;
