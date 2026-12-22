import mongoose from 'mongoose';
import { generateWithProviders } from './aiClient.js';

const stripHtml = (html = '') =>
  String(html)
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();

const normalize = (str = '') => String(str).toLowerCase().trim();

const tokenize = (str = '') =>
  normalize(str)
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'what', 'which', 'about',
  'tell', 'need', 'want', 'some', 'any', 'you', 'your', 'are', 'can', 'does', 'is', 'in',
  'on', 'of', 'to', 'me', 'my', 'do', 'medicine', 'medicines', 'drug', 'drugs', 'pill',
  'pills', 'tablet', 'tablets', 'stock', 'available', 'price', 'cost', 'buy', 'order',
  'choose', 'best', 'good', 'recommend', 'please', 'help', 'status', 'payment', 'paid',
  'medication', 'medications', 'support', 'contact', 'refund', 'policy', 'policies',
  'concern', 'concerns', 'prescription', 'prescriptions', 'side', 'effect', 'effects'
]);

const CONDITION_RULES = [
  {
    name: 'Pain Relief & Muscle Ache',
    triggers: ['pain', 'ache', 'arthritis', 'backache', 'back pain', 'nerve pain', 'sciatica', 'chronic pain', 'joint', 'muscle', 'spasm', 'migraine', 'headache', 'injury', 'surgery', 'toothache'],
    keywords: ['pain', 'tramadol', 'tapentadol', 'citra', 'codeine', 'hydrocodone', 'oxycodone', 'soma', 'carisoprodol', 'dihydrocodeine', 'co-codamol', 'naproxen', 'gabapentin', 'pregabalin'],
    guidance: 'For mild-to-severe pain management, always follow the lowest effective dosage and avoid mixing opioid analgesics with alcohol or sedatives.'
  },
  {
    name: 'Anxiety, Panic & Stress Relief',
    triggers: ['anxiety', 'panic', 'stress', 'nervous', 'anxious', 'depression', 'mood', 'phobia', 'social anxiety', 'tension', 'worry', 'overthinking'],
    keywords: ['anxiety', 'anti depressant', 'antidepressant', 'xanax', 'alprazolam', 'rivotril', 'clonazepam', 'diazepam', 'valium', 'bensedin', 'lorazepam', 'ativan', 'etizolam', 'ssri', 'sertraline', 'fluoxetine', 'alprablue'],
    guidance: 'Anxiety and mood medications work best under consistent dosing schedules; never stop long-term therapy abruptly without medical guidance.'
  },
  {
    name: 'Insomnia & Sleep Disorders',
    triggers: ['insomnia', 'sleep', 'sleeping', 'sleepless', 'cant sleep', "can't sleep", 'wake up', 'restless', 'jet lag', 'night'],
    keywords: ['sleep', 'sleeping', 'insomnia', 'zopiclone', 'zolpidem', 'ambien', 'zoltrate', 'belbien', 'nitrazepam', 'restoril', 'temazepam', 'melatonin'],
    guidance: 'Take sleep aids right before bedtime when you have a full 7-8 hours available for uninterrupted rest.'
  },
  {
    name: 'Focus, Alertness & Cognitive Support',
    triggers: ['adhd', 'focus', 'concentration', 'fatigue', 'tiredness', 'narcolepsy', 'stay awake', 'alertness', 'study'],
    keywords: ['modafinil', 'armodafinil', 'adderall', 'ritalin', 'focus', 'alert'],
    guidance: 'Take alertness-promoting medicines early in the morning to prevent nighttime sleep disruption.'
  },
  {
    name: 'Allergies, Infections & General Care',
    triggers: ['allergy', 'allergies', 'rash', 'cold', 'flu', 'fever', 'cough', 'infection', 'bacteria', 'antibiotic', 'inflammation', 'weight', 'diabetes', 'blood pressure'],
    keywords: ['antibiotic', 'amoxicillin', 'azithromycin', 'allergy', 'cetirizine', 'antihistamine', 'metformin', 'orlistat', 'inflammation'],
    guidance: 'Complete full courses for any prescribed antimicrobials and monitor for allergic sensitivity.'
  }
];

const POLICY_CATALOG = [
  { label: 'Refunds & Returns Policy', path: '/refund-returns-policy', desc: 'Reshipment or refund eligibility for damaged/undelivered orders' },
  { label: 'Delivery & Shipping Policy', path: '/delivery-policy', desc: 'Tracked discreet dispatch (2-4 working days across USA, UK & worldwide)' },
  { label: 'Order Processing', path: '/order-processing', desc: 'How orders are verified, packed, and dispatched' },
  { label: 'Safe & Secure Payment', path: '/safe-payment', desc: 'Encrypted checkout and bank transfer settlement info' },
  { label: 'Privacy Policy', path: '/privacy-policy', desc: 'Confidential customer and billing data handling' },
  { label: 'Terms & Conditions', path: '/terms-conditions', desc: 'Store terms of service and buyer guidelines' },
  { label: 'Anti-Spam Policy', path: '/antispam-policy', desc: 'Email communication standards' }
];

const formatProductSummary = (product) => {
  const packages = Array.isArray(product.packages)
    ? [...product.packages].sort((a, b) => Number(a.price) - Number(b.price))
    : [];
  const lowestPkg = packages[0] || null;
  const highestPkg = packages[packages.length - 1] || null;
  const cleanDesc = stripHtml(product.description);

  return {
    _id: product._id?.toString(),
    name: product.name,
    fullName: product.fullName || product.name,
    slug: product.slug,
    image: product.image || '',
    category: product.category?.name || 'Medicines',
    categorySlug: product.category?.slug || '',
    inStock: product.isAvailable !== false,
    onSale: Boolean(product.onSale),
    features: Array.isArray(product.features) ? product.features.slice(0, 5) : [],
    packages: packages.map((pkg) => ({
      label: pkg.label,
      price: Number(pkg.price),
      mrp: Number(pkg.mrp || pkg.price)
    })),
    minPrice: lowestPkg ? Number(lowestPkg.price) : 0,
    maxPrice: highestPkg ? Number(highestPkg.price) : 0,
    summary: cleanDesc ? cleanDesc.slice(0, 220) + (cleanDesc.length > 220 ? '...' : '') : ''
  };
};

export const formatOrderSummary = (order) => {
  if (!order) return null;
  const rawId = order._id?.toString() || '';
  const shortId = rawId.slice(-6).toUpperCase();
  const status = order.status || 'Pending';

  let paymentStatus = 'Awaiting Payment Verification';
  if (['Paid', 'Processing', 'Shipped', 'Delivered', 'Completed'].includes(status)) {
    paymentStatus = 'Payment Confirmed';
  } else if (status === 'Cancelled') {
    paymentStatus = 'Cancelled / Not Charged';
  } else if ((order.paymentMethod || '').toLowerCase().includes('bank')) {
    paymentStatus = 'Pending Bank Transfer Settlement';
  }

  return {
    _id: rawId,
    shortId: `#${shortId}`,
    status,
    paymentStatus,
    paymentMethod: order.paymentMethod || 'Direct Bank Transfer',
    totalAmount: Number(order.totalAmount || 0),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    destination: [order.billingDetails?.city, order.billingDetails?.country].filter(Boolean).join(', '),
    itemCount: Array.isArray(order.items) ? order.items.reduce((acc, it) => acc + (Number(it.quantity) || 1), 0) : 0,
    items: (order.items || []).map((it) => ({
      name: it.name,
      packageName: it.selectedPackage?.name || '',
      quantity: it.quantity || 1,
      price: Number(it.selectedPackage?.price || 0)
    }))
  };
};

export const lookupVerifiedOrder = async (OrderModel, { orderCode, email, user }) => {
  const cleanCode = String(orderCode || '').replace(/^#/, '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (user?._id) {
    const userOrders = await OrderModel.find({ user: user._id }).sort({ createdAt: -1 }).limit(10);
    if (cleanCode) {
      const matched = userOrders.find(
        (o) =>
          o._id.toString().toLowerCase() === cleanCode.toLowerCase() ||
          o._id.toString().slice(-6).toLowerCase() === cleanCode.toLowerCase()
      );
      if (matched) return { order: matched, userOrders };
    }
    if (userOrders.length > 0 && !cleanCode) {
      return { order: userOrders[0], userOrders };
    }
  }

  if (!cleanCode || !cleanEmail) {
    return { order: null, missingVerification: true };
  }

  if (mongoose.Types.ObjectId.isValid(cleanCode)) {
    const byId = await OrderModel.findById(cleanCode);
    if (byId && String(byId.billingDetails?.email || '').trim().toLowerCase() === cleanEmail) {
      return { order: byId };
    }
    return { order: null, notFound: true };
  }

  const candidates = await OrderModel.find({
    'billingDetails.email': cleanEmail
  })
    .sort({ createdAt: -1 })
    .limit(50);

  const normalizedSuffix = cleanCode.toLowerCase();
  const matched = candidates.find(
    (o) =>
      o._id.toString().toLowerCase() === normalizedSuffix ||
      o._id.toString().slice(-6).toLowerCase() === normalizedSuffix
  );

  return matched ? { order: matched } : { order: null, notFound: true };
};

const scoreProduct = (product, queryText, meaningfulTokens, extraKeywords = []) => {
  const name = normalize(product.name);
  const fullName = normalize(product.fullName);
  const slug = normalize(product.slug);
  const cat = normalize(product.category?.name || '');
  const tags = (product.tags || []).map(normalize).join(' ');
  const features = (product.features || []).map(normalize).join(' ');
  const desc = normalize(stripHtml(product.description));
  const q = normalize(queryText);

  let score = 0;

  if (q && (name === q || fullName === q || slug === q)) score += 100;
  if (q && (name.includes(q) || fullName.includes(q))) score += 60;

  for (const tok of meaningfulTokens) {
    if (name.includes(tok)) score += 32;
    else if (fullName.includes(tok)) score += 26;
    else if (slug.includes(tok)) score += 22;
    if (cat.includes(tok)) score += 14;
    if (tags.includes(tok)) score += 16;
    if (features.includes(tok)) score += 10;
    if (desc.includes(tok)) score += 6;
  }

  for (const kw of extraKeywords) {
    if (name.includes(kw) || fullName.includes(kw)) score += 28;
    else if (cat.includes(kw) || tags.includes(kw)) score += 18;
    else if (features.includes(kw) || desc.includes(kw)) score += 10;
  }

  return score;
};

const buildSystemPrompt = ({
  siteName,
  assistantName,
  supportEmail,
  supportPhone,
  address,
  allProducts,
  activeOffers,
  verifiedOrderSummary,
  formatMoney,
  currencyCode
}) => {
  const inStockLines = allProducts
    .filter((p) => p.isAvailable !== false)
    .slice(0, 60)
    .map((p) => {
      const packs = (p.packages || [])
        .map((pk) => `${pk.label}: ${formatMoney(pk.price)}`)
        .join(', ');
      const feat = (p.features || []).slice(0, 3).join('; ');
      return `- ${p.fullName} [Category: ${p.category?.name || 'Medicines'}] | IN STOCK | Packs: ${packs || 'N/A'}${feat ? ` | Features: ${feat}` : ''}`;
    })
    .join('\n');

  const outOfStockNames = allProducts
    .filter((p) => p.isAvailable === false)
    .map((p) => p.fullName || p.name)
    .slice(0, 20)
    .join(', ');

  const offerLines = activeOffers.length
    ? activeOffers.map((o) => `- ${o.title}: ${o.discountText}${o.code ? ` (Promo Code: ${o.code})` : ''}`).join('\n')
    : 'None currently active.';

  const orderContext = verifiedOrderSummary
    ? `Verified User Order ${verifiedOrderSummary.shortId}: Status=${verifiedOrderSummary.status}, Payment=${verifiedOrderSummary.paymentStatus} (${verifiedOrderSummary.paymentMethod}), Total=${formatMoney(verifiedOrderSummary.totalAmount)}.`
    : 'No order has been verified in this session yet (if asked about an order, ask for Order # and billing email or refer to the verification form).';

  return `You are ${assistantName}, the live AI Pharmacy, Customer Support & Order Concierge for ${siteName}.

STORE FACTS & POLICIES:
- Contact Support Email: ${supportEmail}
- Support Phone: ${supportPhone || 'Via email/contact form'}
- Address: ${address || 'Online Global Pharmacy'}
- Regions Served & Delivery: Express tracked discreet shipping (typically 2-4 working days) to USA, UK & London, Canada, Australia, and EU.
- Prescriptions: Many wellness/OTC & generic products on ${siteName} are available without uploading a prescription during checkout ("No Prescription Needed" catalog options), while customers must always verify personal eligibility, medical history, and correct dosing with a licensed physician before taking any medication.
- Refunds & Returns: Orders damaged in transit, incorrect items, or verified non-delivery cases qualify for free reshipment or refund resolution via ${supportEmail} (/refund-returns-policy).
- Privacy & Payments: Strict HIPAA-minded discretion, encrypted checkout, Direct Bank Transfer & verified payment methods (/safe-payment, /privacy-policy).
- Active Currency for this visitor: ${currencyCode}

LIVE ACTIVE OFFERS:
${offerLines}

LIVE CATALOG INVENTORY (STRICT GROUND TRUTH):
${inStockLines}
${outOfStockNames ? `\nCURRENTLY OUT OF STOCK: ${outOfStockNames}` : ''}

ACTIVE ORDER CONTEXT:
${orderContext}

STRICT RESPONSE RULES:
1. Only recommend medicines that are marked IN STOCK in the live catalog above. Never claim an out-of-stock or non-existent item is available.
2. When a visitor asks about a medical concern, side effects, interactions, or prescription questions: answer helpfully and clearly, cite relevant in-stock catalog items if appropriate, give clear safety precautions (e.g., avoid mixing sedatives/alcohol with sleep/anxiety/pain meds), and advise consulting a licensed doctor/pharmacist for personalized dosing.
3. For refunds, returns, delivery, privacy, or customer support concerns: provide accurate store policy guidance and direct them to ${supportEmail} or the relevant policy page.
4. Keep responses concise (under 180 words unless detailed comparison requested), well-structured with bullet points, and written in clean markdown (**bold**, bullet points). Never invent prices, fake tracking numbers, or unverified order data.`;
};

export const generatePharmaChatReply = async ({
  message,
  history = [],
  orderLookup = null,
  user = null,
  currencySymbol = '$',
  currencyRate = 1,
  currencyCode = 'USD',
  aiProviders = [],
  models: { Product, Order, Offer, Config }
}) => {
  const rawMessage = String(message || '').trim();
  const q = normalize(rawMessage);
  const tokens = tokenize(rawMessage);
  const meaningfulTokens = tokens.filter((t) => !STOP_WORDS.has(t));

  const formatMoney = (usd) => `${currencySymbol}${(Number(usd || 0) * Number(currencyRate || 1)).toFixed(2)}`;

  const [allProducts, activeOffers, siteConfig] = await Promise.all([
    Product.find().populate('category', 'name slug'),
    Offer.find({ isActive: true }).sort({ priority: -1, createdAt: -1 }).limit(5),
    Config.findOne().select('siteName contact heroContent aiChat')
  ]);

  const siteName = siteConfig?.siteName || 'PharmaUniversal';
  const assistantName = siteConfig?.aiChat?.assistantName || 'PharmaAssist AI';
  const supportEmail = siteConfig?.contact?.supportEmail || siteConfig?.contact?.email || 'support@pharmauniversal.com';
  const generalEmail = siteConfig?.contact?.email || supportEmail;
  const supportPhone = siteConfig?.contact?.phone || '';
  const address = siteConfig?.contact?.address || '';

  const supportCard = {
    email: generalEmail,
    supportEmail,
    phone: supportPhone,
    address,
    contactPath: '/contact-us'
  };

  // Extract inline email or order ID if user typed them in chat message
  const inlineEmailMatch = rawMessage.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const inlineFullIdMatch = rawMessage.match(/\b[a-fA-F0-9]{24}\b/);
  const inlineShortIdMatch = rawMessage.match(/#([a-fA-F0-9]{6})\b/) || rawMessage.match(/\border\s*(?:id|no|number|#)?\s*[:#-]?\s*([a-fA-F0-9]{6})\b/i);

  const effectiveOrderCode = orderLookup?.orderId || inlineFullIdMatch?.[0] || inlineShortIdMatch?.[1] || '';
  const effectiveEmail = orderLookup?.email || inlineEmailMatch?.[0] || '';

  // 1. Order Status & Payment Status Intent (strict DB truth, no LLM guessing)
  const asksOrderOrPayment =
    Boolean(inlineFullIdMatch || inlineShortIdMatch) ||
    /\b(order status|track order|track my order|where is my order|payment status|did i pay|check order|check my order|order #|transaction status)\b/i.test(q) ||
    (/\b(order|track|tracking|payment)\b/i.test(q) && !/\b(how to pay|payment method|payment option|safe payment|refund|return|policy|cancel|prescription|concern)\b/i.test(q));

  let verifiedOrderSummary = null;
  if (effectiveOrderCode && effectiveEmail) {
    const preLookup = await lookupVerifiedOrder(Order, {
      orderCode: effectiveOrderCode,
      email: effectiveEmail,
      user
    });
    if (preLookup?.order) verifiedOrderSummary = formatOrderSummary(preLookup.order);
  }

  if (asksOrderOrPayment) {
    const lookup = await lookupVerifiedOrder(Order, {
      orderCode: effectiveOrderCode,
      email: effectiveEmail,
      user
    });

    if (lookup.order) {
      const formatted = formatOrderSummary(lookup.order);
      return {
        intent: 'order_status',
        reply:
          `Here is the **live status** for Order **${formatted.shortId}**:\n` +
          `• **Order Status:** ${formatted.status}\n` +
          `• **Payment Status:** ${formatted.paymentStatus} (${formatted.paymentMethod})\n` +
          `• **Total Amount:** ${formatMoney(formatted.totalAmount)} (${formatted.itemCount} item${formatted.itemCount === 1 ? '' : 's'})\n` +
          (formatted.destination ? `• **Destination:** ${formatted.destination}\n` : '') +
          `\nReal-time alerts are active—if an admin updates this order or confirms payment while this chat is open, I will notify you immediately.`,
        order: formatted,
        quickReplies: [
          'Refund & return policy',
          'Contact customer support',
          'What medicines are in stock?'
        ]
      };
    }

    if (lookup.notFound) {
      return {
        intent: 'order_verification',
        requiresOrderVerification: true,
        reply:
          `I couldn't find an order matching **#${effectiveOrderCode.replace(/^#/, '').toUpperCase()}** with email **${effectiveEmail}**. Please double-check your 6-character Order Number (e.g. \`#A1B2C3\`) and the billing email used at checkout.`,
        supportCard,
        quickReplies: ['Contact customer support', 'Show active promo codes']
      };
    }

    return {
      intent: 'order_verification',
      requiresOrderVerification: true,
      reply:
        `I can check your **real-time Order & Payment Status** right now. Enter your **Order Number** (6-character code or full ID) and **Billing Email** below, or paste them in chat (e.g., \`#A1B2C3 name@email.com\`).`,
      quickReplies: ['Check pain medications', 'Refund & returns policy']
    };
  }

  // Gather matching live DB context (products, conditions, offers, policies) for BOTH AI providers & fallback
  const inStockProducts = allProducts.filter((p) => p.isAvailable !== false);
  const matchedCondition = CONDITION_RULES.find((rule) => rule.triggers.some((trig) => q.includes(trig)));

  let matchedProductCards = [];
  if (matchedCondition) {
    const scoredCond = inStockProducts
      .map((p) => ({
        product: p,
        score: scoreProduct(p, rawMessage, meaningfulTokens, matchedCondition.keywords)
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((e) => formatProductSummary(e.product));
    matchedProductCards = scoredCond.length > 0 ? scoredCond : inStockProducts.slice(0, 3).map(formatProductSummary);
  } else if (meaningfulTokens.length > 0) {
    const scoredProds = allProducts
      .map((p) => ({ product: p, score: scoreProduct(p, rawMessage, meaningfulTokens) }))
      .filter((e) => e.score >= 16)
      .sort((a, b) => b.score - a.score);
    if (scoredProds.length > 0) {
      const topRaw = scoredProds[0].product;
      const top = formatProductSummary(topRaw);
      if (!top.inStock) {
        const alts = inStockProducts
          .filter((p) => (p.category?._id?.toString() || p.category?.toString()) === (topRaw.category?._id?.toString() || topRaw.category?.toString()))
          .slice(0, 3)
          .map(formatProductSummary);
        matchedProductCards = [top, ...alts];
      } else {
        matchedProductCards = scoredProds.slice(0, 4).map((e) => formatProductSummary(e.product));
      }
    }
  }

  const asksOffers = /\b(offers?|promo|promos|coupons?|discounts?|deals?|code|save)\b/i.test(q);
  const asksSupportContact = /\b(support|contact|reach|call|phone|email|helpdesk|help desk|agent|human|complaints?|issues?|problems?|concerns?|damaged|missing|lost)\b/i.test(q);
  const asksRefund = /\b(refunds?|returns?|money back|reship|reshipment|replacement|chargeback|cancel)\b/i.test(q);
  const asksPrescription = /\b(prescriptions?|rx|doctors?|otc|no prescription|without prescription|eligibility|refills?)\b/i.test(q);
  const asksPolicy = /\b(policy|policies|privacy|terms|conditions|antispam|anti-spam|shipping|delivery|processing|how it works|safe payment|payment method)\b/i.test(q);
  const asksMedicationConcern = /\b(side effects?|interactions?|safe|safety|dosages?|dose|overdose|pregnant|pregnancy|alcohol|mix|concerns?|warnings?|allergic)\b/i.test(q);

  const attachedOffers = asksOffers
    ? activeOffers.map((o) => ({
        _id: o._id?.toString(),
        title: o.title,
        discountText: o.discountText,
        code: o.code || '',
        link: o.link || '/shop'
      }))
    : [];

  let attachedPolicyLinks = [];
  if (asksRefund) {
    attachedPolicyLinks = POLICY_CATALOG.filter((p) => ['/refund-returns-policy', '/delivery-policy', '/contact-us'].includes(p.path));
  } else if (asksPolicy) {
    attachedPolicyLinks = POLICY_CATALOG.slice(0, 5);
  } else if (asksPrescription) {
    attachedPolicyLinks = [
      { label: 'How It Works', path: '/how-it-works', desc: 'Step-by-step ordering guide without hassle' },
      { label: 'Frequently Asked Questions', path: '/faq', desc: 'Answers on safety, dosages & approval' }
    ];
  }

  const includeSupportCard = asksSupportContact || asksRefund || asksMedicationConcern;

  // 2. Live AI Provider Call (OpenRouter / Google Gemini / OpenAI / Agent Router) for unhardcoded & natural queries
  const activeProviders = Array.isArray(aiProviders)
    ? aiProviders.filter((p) => p && p.isActive !== false && p.apiKey?.trim())
    : [];

  if (activeProviders.length > 0) {
    const systemPrompt = buildSystemPrompt({
      siteName,
      assistantName,
      supportEmail,
      supportPhone,
      address,
      allProducts,
      activeOffers,
      verifiedOrderSummary,
      formatMoney,
      currencyCode
    });

    const aiReply = await generateWithProviders({
      providers: activeProviders,
      systemPrompt,
      history,
      userMessage: rawMessage
    });

    if (aiReply?.text) {
      return {
        intent: matchedCondition
          ? 'condition_recommendation'
          : asksRefund
            ? 'refund_returns'
            : asksPrescription
              ? 'prescriptions'
              : asksSupportContact
                ? 'support_contact'
                : asksPolicy
                  ? 'policies'
                  : 'ai_assistant',
        reply: aiReply.text,
        poweredBy: {
          provider: aiReply.provider,
          model: aiReply.model,
          label: aiReply.label
        },
        products: matchedProductCards,
        offers: attachedOffers,
        supportCard: includeSupportCard ? supportCard : null,
        policyLinks: attachedPolicyLinks,
        quickReplies: [
          'Check order & payment status',
          'Which medicines are in stock?',
          'Refund & return policy',
          'Contact customer support'
        ]
      };
    }
  }

  // 3. Deterministic Pharmacy & Support Fallback (works even with zero AI keys configured)
  if (asksOffers) {
    if (activeOffers.length === 0) {
      return {
        intent: 'offers',
        reply: `We regularly update seasonal savings on **${siteName}**. Browse our full catalog to compare multi-pack discounts (larger pill packs reduce cost per pill).`,
        offers: [],
        quickReplies: ['Best selling medicines in stock', 'Check order status']
      };
    }
    return {
      intent: 'offers',
      reply: `Here are the **live active promotions** at **${siteName}**:\n${activeOffers.map((o) => `• **${o.title}** — **${o.discountText}**${o.code ? ` (Code: \`${o.code}\`)` : ''}`).join('\n')}`,
      offers: attachedOffers,
      quickReplies: ['Medicines for pain relief', 'Medicines for sleep', 'Check order status']
    };
  }

  if (asksRefund) {
    return {
      intent: 'refund_returns',
      reply:
        `**Refunds, Returns & Reshipment Policy (${siteName}):**\n` +
        `• **Damaged, Incorrect or Missing Shipments:** We provide a **free reshipment or refund resolution** once verified by support.\n` +
        `• **Order Modifications / Cancellations:** Contact us before dispatch for fastest adjustment.\n` +
        `• **How to Request:** Email **${supportEmail}** with your Order Number (e.g. \`#A1B2C3\`) and brief issue description.\n\n` +
        `You can review the full policy pages below or reach support directly.`,
      policyLinks: attachedPolicyLinks,
      supportCard,
      quickReplies: ['Check order & payment status', 'Delivery policy', 'Contact support']
    };
  }

  if (asksPrescription) {
    return {
      intent: 'prescriptions',
      reply:
        `**Prescriptions & Ordering Guidelines (${siteName}):**\n` +
        `• **Streamlined Ordering:** Eligible products in our catalog can be ordered directly online without uploading a paper prescription during checkout.\n` +
        `• **Safety Responsibility:** Always verify correct strength, dosage, and potential interactions with your doctor or pharmacist—especially for pain, anxiety, or sleep medications.\n` +
        `• **Quality Assurance:** All treatments are sourced from verified pharmaceutical manufacturers with discreet packaging.`,
      policyLinks: attachedPolicyLinks,
      products: matchedProductCards,
      quickReplies: ['Medication safety & interactions', 'Which medicines are in stock?', 'Delivery policy']
    };
  }

  if (asksMedicationConcern) {
    return {
      intent: 'medication_concern',
      reply:
        `**Medication Safety, Interactions & Concerns:**\n` +
        `• **Drug Interactions:** Never combine central nervous system medications (such as opioid pain relievers, benzodiazepines, or sleep aids) with alcohol or other sedatives.\n` +
        `• **Dosage & Side Effects:** Start with the lowest recommended strength, never exceed daily limits, and stop immediately if you experience severe allergic reactions, dizziness, or breathing difficulty.\n` +
        `• **Personal Guidance:** For specific side-effect or dosage concerns, contact our support desk (**${supportEmail}**) or a licensed healthcare professional.`,
      products: matchedProductCards,
      supportCard,
      quickReplies: ['Prescriptions & ordering rules', 'Which medicines are in stock?', 'Contact customer support']
    };
  }

  if (asksSupportContact) {
    return {
      intent: 'support_contact',
      reply:
        `**Customer Support & Help Desk (${siteName}):**\n` +
        `• **Support Email:** ${supportEmail}\n` +
        (supportPhone ? `• **Phone:** ${supportPhone}\n` : '') +
        (address ? `• **Office:** ${address}\n` : '') +
        `• You can also track an existing order/payment live right here or submit an inquiry via our Contact page.`,
      supportCard,
      quickReplies: ['Check my order & payment status', 'Refund & returns policy', 'Delivery policy']
    };
  }

  if (asksPolicy) {
    return {
      intent: 'policies',
      reply:
        `**Store Policies & Shipping Information (${siteName}):**\n` +
        `• **Express Delivery:** Tracked discreet delivery typically arrives within **2–4 working days** across the USA, UK/London, Canada, EU & Australia.\n` +
        `• **Payments & Privacy:** Encrypted checkout with strict confidentiality and anti-spam protection.\n` +
        `• Browse our full policy documents below:`,
      policyLinks: attachedPolicyLinks,
      quickReplies: ['Refund & returns policy', 'Check order & payment status', 'Contact support']
    };
  }

  if (matchedCondition) {
    return {
      intent: 'condition_recommendation',
      reply:
        `For **${matchedCondition.name}**, here are **currently in-stock** options from our catalog:\n\n` +
        matchedProductCards
          .map((p) => `• **${p.fullName}** (${p.category}) — In Stock from **${formatMoney(p.minPrice)}**`)
          .join('\n') +
        `\n\n⚕️ *Medical Note:* ${matchedCondition.guidance} Always confirm exact suitability and dosage with a qualified doctor before use.`,
      products: matchedProductCards,
      quickReplies: matchedProductCards.slice(0, 2).map((p) => `Tell me about ${p.name}`).concat(['Prescriptions & safety'])
    };
  }

  if (matchedProductCards.length > 0) {
    const top = matchedProductCards[0];
    const isSpecificSingle =
      matchedProductCards.length === 1 ||
      /\b(about|stock|available|price|pack|package|details|dose|mg|what is|how does)\b/i.test(q);

    if (isSpecificSingle) {
      const packLines = top.packages.length
        ? top.packages
            .map((pk) => `  - **${pk.label}**: ${formatMoney(pk.price)}${pk.mrp > pk.price ? ` ~~${formatMoney(pk.mrp)}~~` : ''}`)
            .join('\n')
        : '  - Standard pack pricing shown on product page';

      return {
        intent: 'medicine_detail',
        reply:
          `**${top.fullName}** (*${top.category}*)\n` +
          `• **Live Stock Status:** ${top.inStock ? '✅ **In Stock & Ready to Dispatch**' : '❌ **Currently Out of Stock**'}\n` +
          (top.features.length ? `• **Key Highlights:** ${top.features.join(' • ')}\n` : '') +
          `• **Available Packages:**\n${packLines}\n` +
          (top.summary ? `\n${top.summary}` : '') +
          (!top.inStock && matchedProductCards.length > 1
            ? `\n\nSince this item is currently out of stock, I've included **in-stock alternatives** below.`
            : ''),
        products: matchedProductCards,
        quickReplies: [
          'Medication safety & interactions',
          'Check order & payment status',
          'Show active promo codes'
        ]
      };
    }

    return {
      intent: 'medicine_search',
      reply:
        `Here are the live catalog matches for your query (**${inStockProducts.length} medicines** currently in stock overall):\n` +
        matchedProductCards
          .map((p) => `• **${p.fullName}** — ${p.inStock ? `✅ In Stock (${formatMoney(p.minPrice)}+)` : '❌ Out of Stock'}`)
          .join('\n'),
      products: matchedProductCards,
      quickReplies: matchedProductCards.slice(0, 2).map((p) => `Tell me about ${p.name}`).concat(['Check order status'])
    };
  }

  const sampleInStock = inStockProducts.slice(0, 4).map(formatProductSummary);
  const categoryNames = [...new Set(inStockProducts.map((p) => p.category?.name).filter(Boolean))].slice(0, 6);

  return {
    intent: 'greeting_overview',
    reply:
      `Hello! I'm **${assistantName}**, your live pharmacy concierge for **${siteName}**.\n\n` +
      `Currently we have **${inStockProducts.length} medicines in stock**${categoryNames.length ? ` across **${categoryNames.join(', ')}**` : ''}. Ask me about:\n` +
      `• **Live Stock, Packs & Prices** — *"Is Rivotril in stock?"*\n` +
      `• **Condition Options & Safety** — *"Medicine for insomnia / anxiety / pain"*, *"Prescriptions & interactions"*\n` +
      `• **Live Order & Payment Status** — *"Track my order"*\n` +
      `• **Support, Refunds & Policies** — *"Refund policy"* or *"Contact support"*`,
    products: sampleInStock,
    quickReplies: [
      'Which medicines are in stock?',
      'Medicine for anxiety',
      'Check order & payment status',
      'Refund & returns policy',
      'Contact support'
    ]
  };
};
