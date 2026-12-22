import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import dotenv from 'dotenv';
import crypto from 'crypto';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';

import Config from './_lib/models/Config.js';
import Category from './_lib/models/Category.js';
import Product from './_lib/models/Product.js';
import User from './_lib/models/User.js';
import Order from './_lib/models/Order.js';
import Setting from './_lib/models/Setting.js';
import Offer from './_lib/models/Offer.js';
import Blog from './_lib/models/Blog.js';
import seedData from './_lib/data/seedData.js';
import { generatePharmaChatReply, lookupVerifiedOrder, formatOrderSummary } from './_lib/chatEngine.js';
import { testAIProvider } from './_lib/aiClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load api/.env first, then project root .env (without overriding already-set vars)
dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const IS_PROD = process.env.NODE_ENV === 'production';
const JWT_ISSUER = 'pharmauniversal-api';
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME_MS = 15 * 60 * 1000;
// Pre-computed bcrypt hash for constant-time comparison when user email is not found
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKxGhuX6r6Y7w6r6Y7w6r6Y7w6r6Y7w6r6Y7W';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ORDER_STATUSES = ['Pending', 'Processing', 'Paid', 'Shipped', 'Delivered', 'Completed', 'Cancelled'];

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (IS_PROD) {
    throw new Error('FATAL: JWT_SECRET must be configured and at least 32 characters in production.');
  }
  if (!globalThis.__ephemeralJwtSecret) {
    globalThis.__ephemeralJwtSecret = crypto.randomBytes(48).toString('hex');
    console.warn('[SECURITY WARNING] JWT_SECRET missing or < 32 chars. Generated an ephemeral session secret.');
  }
  return globalThis.__ephemeralJwtSecret;
};

// Fail fast in production if JWT_SECRET is invalid
getJwtSecret();

// App Security Hardening
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        'https://www.googletagmanager.com',
        'https://www.google-analytics.com',
        'https://connect.facebook.net',
        'https://www.clarity.ms'
      ],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:', 'http:'],
      connectSrc: [
        "'self'",
        'https://www.google-analytics.com',
        'https://analytics.google.com',
        'https://region1.google-analytics.com',
        'https://www.googletagmanager.com',
        'https:',
        'wss:',
        'ws:'
      ],
      frameSrc: ["'self'", 'https://www.googletagmanager.com']
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Restricted CORS allowlist
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const devOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173', `http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`];
const allowedOrigins = new Set(IS_PROD ? configuredOrigins : [...configuredOrigins, ...devOrigins]);

app.use(cors((req, callback) => {
  const origin = req.header('Origin');
  // Allow same-origin / non-browser requests with no Origin header
  if (!origin) return callback(null, { origin: true, credentials: true });

  let isSameHost = false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = (req.header('x-forwarded-host') || req.get('host') || '').split(',')[0].trim().toLowerCase();
    if (requestHost && originHost === requestHost) {
      isSameHost = true;
    }
  } catch {
    isSameHost = false;
  }

  if (isSameHost || allowedOrigins.has(origin) || !IS_PROD) {
    return callback(null, {
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    });
  }

  return callback(new Error('CORS policy: Origin not allowed'));
}));

// Bounded body parsing
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: false, limit: '512kb' }));

// Prevent NoSQL operator injection and prototype pollution on request payloads
const sanitizeValue = (val) => {
  if (Array.isArray(val)) {
    return val.map(sanitizeValue);
  }
  if (val && typeof val === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(val)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
        continue;
      }
      clean[k] = sanitizeValue(v);
    }
    return clean;
  }
  return val;
};

app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  next();
});

// Rate Limiters
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' }
});

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many order submissions. Please try again later.' }
});

app.use('/api', apiLimiter);

// MongoDB Connection
mongoose.set('sanitizeFilter', true);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/pharmauniversal';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('MongoDB Connected');
    seedData();
  })
  .catch((err) => console.error('MongoDB Connection Error:', err.message));

// Helpers
const escapeHtml = (str) => String(str ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const pickFields = (source, allowedKeys) => {
  const result = {};
  if (!source || typeof source !== 'object') return result;
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
};

const signAuthToken = (user, expiresIn = '7d') => {
  return jwt.sign(
    { id: user._id.toString(), role: user.isAdmin ? 'admin' : 'user' },
    getJwtSecret(),
    { algorithm: 'HS256', issuer: JWT_ISSUER, expiresIn }
  );
};

const extractBearerToken = (req) => {
  const header = req.header('Authorization');
  if (!header || typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
};

const validateObjectId = (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid resource identifier.' });
  }
  next();
};

// Auth Middleware
const auth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER
    });

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Invalid or expired session.' });
    }

    req.user = user;
    req.token = token;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired session.' });
  }
};

// Admin Auth Middleware
const adminAuth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER
    });

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Invalid or expired session.' });
    }

    if (!user.isAdmin) {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    req.user = user;
    req.token = token;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired session.' });
  }
};

// Optional Auth helper for public routes that associate authenticated users
const getOptionalAuthenticatedUser = async (req) => {
  try {
    const token = extractBearerToken(req);
    if (!token) return null;
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER
    });
    return await User.findById(decoded.id);
  } catch {
    return null;
  }
};

// Email Helper
const sendOrderEmails = async (order) => {
  try {
    const smtpSetting = await Setting.findOne({ key: 'smtp_config' });
    const adminSetting = await Setting.findOne({ key: 'admin_notify_email' });

    if (!smtpSetting || !adminSetting) {
      console.log('Email settings missing. Skipping email.');
      return;
    }

    const transporter = nodemailer.createTransport({
      host: smtpSetting.value.host,
      port: smtpSetting.value.port,
      secure: smtpSetting.value.secure || false,
      auth: {
        user: smtpSetting.value.auth?.user,
        pass: smtpSetting.value.auth?.pass
      }
    });

    const orderRef = escapeHtml(order._id.toString().slice(-6).toUpperCase());
    const firstName = escapeHtml(order.billingDetails.firstName);
    const lastName = escapeHtml(order.billingDetails.lastName);
    const customerEmail = escapeHtml(order.billingDetails.email);
    const phone = escapeHtml(order.billingDetails.phone);
    const addressLine = escapeHtml(
      `${order.billingDetails.address}, ${order.billingDetails.city}, ${order.billingDetails.state} ${order.billingDetails.zip}`
    );
    const paymentMethod = escapeHtml(order.paymentMethod);

    const itemsRowsHtml = order.items.map((item) => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">${escapeHtml(item.name)} (${escapeHtml(item.selectedPackage?.name)})</td>
        <td style="padding: 10px; text-align: center; border-bottom: 1px solid #eee;">${Number(item.quantity)}</td>
        <td style="padding: 10px; text-align: right; border-bottom: 1px solid #eee;">$${(Number(item.selectedPackage?.price || 0) * Number(item.quantity)).toFixed(2)}</td>
      </tr>
    `).join('');

    const fromHeader = `"${smtpSetting.value.senderName || 'Pharmacy Universal'}" <${smtpSetting.value.senderEmail || smtpSetting.value.auth?.user}>`;

    const userMailOptions = {
      from: fromHeader,
      to: order.billingDetails.email,
      subject: `Order Received #${orderRef}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee;">
          <h2 style="color: #4CAF50;">Thank you for your order!</h2>
          <p>Hi ${firstName},</p>
          <p>We've received your order and it's being processed. Your order ID is <strong>#${orderRef}</strong>.</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <thead>
              <tr style="background: #f8f8f8;">
                <th style="padding: 10px; text-align: left; border-bottom: 2px solid #eee;">Product</th>
                <th style="padding: 10px; text-align: center; border-bottom: 2px solid #eee;">Qty</th>
                <th style="padding: 10px; text-align: right; border-bottom: 2px solid #eee;">Price</th>
              </tr>
            </thead>
            <tbody>${itemsRowsHtml}</tbody>
            <tfoot>
              <tr>
                <td colspan="2" style="padding: 10px; text-align: right; font-weight: bold;">Total:</td>
                <td style="padding: 10px; text-align: right; font-weight: bold; color: #4CAF50;">$${order.totalAmount.toFixed(2)}</td>
              </tr>
            </tfoot>
          </table>
          <p><strong>Payment Method:</strong> ${paymentMethod}</p>
          <p>If you have any questions, feel free to contact us.</p>
          <p>Best regards,<br/>Pharma Universal Team</p>
        </div>
      `
    };

    const adminMailOptions = {
      from: fromHeader,
      to: adminSetting.value,
      subject: `New Order Placed #${orderRef}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee;">
          <h2 style="color: #2196F3;">New Order Notification</h2>
          <p>A new order has been placed on the website.</p>
          <p><strong>Order ID:</strong> #${orderRef}</p>
          <p><strong>Customer:</strong> ${firstName} ${lastName} (${customerEmail})</p>
          <p><strong>Phone:</strong> ${phone}</p>
          <p><strong>Address:</strong> ${addressLine}</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <thead>
              <tr style="background: #f8f8f8;">
                <th style="padding: 10px; text-align: left; border-bottom: 2px solid #eee;">Product</th>
                <th style="padding: 10px; text-align: center; border-bottom: 2px solid #eee;">Qty</th>
                <th style="padding: 10px; text-align: right; border-bottom: 2px solid #eee;">Price</th>
              </tr>
            </thead>
            <tbody>${itemsRowsHtml}</tbody>
            <tfoot>
              <tr>
                <td colspan="2" style="padding: 10px; text-align: right; font-weight: bold;">Total:</td>
                <td style="padding: 10px; text-align: right; font-weight: bold; color: #2196F3;">$${order.totalAmount.toFixed(2)}</td>
              </tr>
            </tfoot>
          </table>
          <p><strong>Payment Method:</strong> ${paymentMethod}</p>
        </div>
      `
    };

    await transporter.sendMail(userMailOptions);
    await transporter.sendMail(adminMailOptions);
    console.log('Order emails sent successfully');
  } catch (err) {
    console.error('Error sending order emails:', err.message);
  }
};

// Shared login verification with lockout & constant-time check
const authenticateCredentials = async (emailRaw, passwordRaw) => {
  if (typeof emailRaw !== 'string' || typeof passwordRaw !== 'string') {
    return { status: 400, error: 'Email and password must be valid strings.' };
  }

  const email = emailRaw.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email) || passwordRaw.length === 0 || passwordRaw.length > 128) {
    return { status: 400, error: 'Please provide a valid email and password.' };
  }

  const user = await User.findOne({ email }).select('+password +failedLoginAttempts +lockUntil');

  if (!user) {
    await bcrypt.compare(passwordRaw, DUMMY_PASSWORD_HASH);
    return { status: 401, error: 'Invalid credentials' };
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    return { status: 429, error: 'Account temporarily locked due to multiple failed login attempts. Try again later.' };
  }

  const isMatch = await user.comparePassword(passwordRaw);
  if (!isMatch) {
    const attempts = (user.failedLoginAttempts || 0) + 1;
    const update = { failedLoginAttempts: attempts };
    if (attempts >= MAX_LOGIN_ATTEMPTS) {
      update.lockUntil = new Date(Date.now() + LOCK_TIME_MS);
    }
    await User.updateOne({ _id: user._id }, { $set: update });
    return { status: 401, error: 'Invalid credentials' };
  }

  if (user.failedLoginAttempts > 0 || user.lockUntil) {
    await User.updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0 }, $unset: { lockUntil: 1 } });
  }

  return { user };
};

// ===== PUBLIC STOREFRONT ROUTES =====

app.get('/api/config', async (_req, res) => {
  try {
    const config = await Config.findOne().select('-__v');
    res.json(config);
  } catch (err) {
    console.error('Error fetching config:', err.message);
    res.status(500).json({ message: 'Failed to load configuration' });
  }
});

app.get('/api/categories', async (_req, res) => {
  try {
    const categories = await Category.find().select('-__v');
    res.json(categories);
  } catch (err) {
    console.error('Error fetching categories:', err.message);
    res.status(500).json({ message: 'Failed to load categories' });
  }
});

app.get('/api/products', async (_req, res) => {
  try {
    const products = await Product.find().populate('category', '-__v').select('-__v');
    res.json(products);
  } catch (err) {
    console.error('Error fetching products:', err.message);
    res.status(500).json({ message: 'Failed to load products' });
  }
});

app.get('/api/offers', async (_req, res) => {
  try {
    const now = new Date();
    const offers = await Offer.find({ isActive: true })
      .sort({ priority: -1, createdAt: -1 })
      .select('-__v');
    const activeOffers = offers.filter((o) => !o.validUntil || new Date(o.validUntil) >= now);
    res.json(activeOffers);
  } catch (err) {
    console.error('Error fetching offers:', err.message);
    res.status(500).json({ message: 'Failed to load offers' });
  }
});

app.get('/api/blogs', async (_req, res) => {
  try {
    const blogs = await Blog.find({ isPublished: true }).sort({ publishedAt: -1, createdAt: -1 }).select('-__v');
    res.json(blogs);
  } catch (err) {
    console.error('Error fetching blogs:', err.message);
    res.status(500).json({ message: 'Failed to load blogs' });
  }
});

app.get('/api/blogs/:slug', async (req, res) => {
  try {
    const blog = await Blog.findOne({ slug: String(req.params.slug).toLowerCase(), isPublished: true }).select('-__v');
    if (!blog) return res.status(404).json({ message: 'Blog post not found' });
    res.json(blog);
  } catch (err) {
    console.error('Error fetching blog post:', err.message);
    res.status(500).json({ message: 'Failed to load blog post' });
  }
});

// ===== PHARMAASSIST AI CHAT & REAL-TIME SSE STREAM =====
const chatSseClients = new Set();

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false
});

const broadcastChatEvent = (eventType, payload, predicate = null) => {
  const serialized = `event: ${eventType}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of chatSseClients) {
    try {
      if (predicate && !predicate(client)) continue;
      client.res.write(serialized);
    } catch {
      chatSseClients.delete(client);
    }
  }
};

app.get('/api/chat/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const watchedOrderCode = typeof req.query.orderId === 'string' ? req.query.orderId.trim() : '';
  const watchedEmail = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

  let verifiedOrderId = null;
  if (watchedOrderCode && watchedEmail) {
    try {
      const lookup = await lookupVerifiedOrder(Order, {
        orderCode: watchedOrderCode,
        email: watchedEmail
      });
      if (lookup?.order?._id) {
        verifiedOrderId = lookup.order._id.toString();
      }
    } catch {
      // Ignore lookup failures on stream connect
    }
  }

  let verifiedUserId = null;
  const authHeader = req.header('Authorization');
  const queryToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (queryToken) {
    try {
      const decoded = jwt.verify(queryToken, getJwtSecret(), { issuer: JWT_ISSUER });
      if (decoded?.id) verifiedUserId = String(decoded.id);
    } catch {
      // Invalid optional token ignored
    }
  }

  const client = { res, orderId: verifiedOrderId, userId: verifiedUserId };
  chatSseClients.add(client);

  try {
    const [allProds, activeOfferCount] = await Promise.all([
      Product.find().select('isAvailable'),
      Offer.countDocuments({ isActive: true })
    ]);
    const inStockCount = allProds.filter((p) => p.isAvailable !== false).length;
    res.write(
      `event: connected\ndata: ${JSON.stringify({
        status: 'live',
        serverTime: new Date().toISOString(),
        inStockCount,
        activeOfferCount,
        watchingOrderId: verifiedOrderId
      })}\n\n`
    );
  } catch {
    res.write(`event: connected\ndata: ${JSON.stringify({ status: 'live', serverTime: new Date().toISOString() })}\n\n`);
  }

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
      chatSseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    chatSseClients.delete(client);
  });
});

const AI_PROVIDERS_KEY = 'ai_chat_providers';
const ALLOWED_AI_OPERATORS = new Set(['openrouter', 'gemini', 'openai', 'agentrouter', 'custom']);

const maskApiKey = (rawKey = '') => {
  const s = String(rawKey || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
};

const getStoredAIProviders = async () => {
  const doc = await Setting.findOne({ key: AI_PROVIDERS_KEY });
  return Array.isArray(doc?.value) ? doc.value : [];
};

const toMaskedProviders = (providers = []) =>
  providers.map((p) => ({
    id: p.id,
    label: p.label || '',
    provider: p.provider || 'openrouter',
    model: p.model || '',
    baseUrl: p.baseUrl || '',
    isActive: p.isActive !== false,
    hasKey: Boolean(p.apiKey && String(p.apiKey).trim()),
    maskedKey: maskApiKey(p.apiKey),
    apiKey: ''
  }));

app.post('/api/chat', chatLimiter, async (req, res) => {
  try {
    const { message, history, orderLookup, currencySymbol, currencyRate, currencyCode } = req.body || {};
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ message: 'Message text is required.' });
    }
    if (message.length > 1000) {
      return res.status(400).json({ message: 'Message must be 1000 characters or fewer.' });
    }

    const cfgDoc = await Config.findOne().select('aiChat');
    if (cfgDoc?.aiChat?.enabled === false) {
      return res.status(503).json({ message: 'AI chat assistant is currently disabled by administrator.' });
    }

    const [verifiedUser, aiProviders] = await Promise.all([
      getOptionalAuthenticatedUser(req),
      getStoredAIProviders()
    ]);

    const result = await generatePharmaChatReply({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      orderLookup: orderLookup && typeof orderLookup === 'object' ? orderLookup : null,
      user: verifiedUser,
      currencySymbol: typeof currencySymbol === 'string' ? currencySymbol.slice(0, 6) : '$',
      currencyRate: Number(currencyRate) > 0 ? Number(currencyRate) : 1,
      currencyCode: typeof currencyCode === 'string' ? currencyCode.slice(0, 6) : 'USD',
      aiProviders,
      models: { Product, Order, Offer, Config }
    });

    res.json({
      ...result,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('PharmaAssist chat error:', err.message);
    res.status(500).json({ message: 'Unable to process chat request right now.' });
  }
});

app.post('/api/chat/order-status', chatLimiter, async (req, res) => {
  try {
    const { orderId, email } = req.body || {};
    const verifiedUser = await getOptionalAuthenticatedUser(req);
    const lookup = await lookupVerifiedOrder(Order, {
      orderCode: orderId,
      email,
      user: verifiedUser
    });

    if (!lookup.order) {
      return res.status(404).json({
        message: 'No matching order found. Please verify your Order Number and billing email.'
      });
    }

    res.json({
      order: formatOrderSummary(lookup.order),
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Order status lookup error:', err.message);
    res.status(500).json({ message: 'Failed to look up order status.' });
  }
});

// Free translation proxy (Google Translate + MyMemory fallback over IPv4 + memory cache)
const translationCache = new Map();
const TRANSLATION_CACHE_MAX = 5000;
let gtBlockedUntil = 0;

const translateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false
});

const httpsGetJsonIPv4 = (url, timeoutMs = 3000) => {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { family: 4, timeout: timeoutMs }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const err = new Error(`HTTP ${res.statusCode}`);
          err.statusCode = res.statusCode;
          return reject(err);
        }
        try {
          resolve(JSON.parse(body));
        } catch (parseErr) {
          reject(parseErr);
        }
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    req.on('error', reject);
  });
};

const translateSingleText = async (text, targetLang) => {
  const cacheKey = `${targetLang}::${text}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  let translated = null;

  // 1. Try Google Translate free endpoint (skip temporarily if rate-limited)
  if (Date.now() > gtBlockedUntil) {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
      const data = await httpsGetJsonIPv4(url, 2500);
      const joined = Array.isArray(data?.[0]) ? data[0].map((item) => item?.[0] || '').join('') : '';
      if (joined) translated = joined;
    } catch (err) {
      if (err?.statusCode === 429) {
        gtBlockedUntil = Date.now() + 10 * 60 * 1000;
      }
    }
  }

  // 2. Fallback to MyMemory free API (up to 500 chars per query)
  if (!translated && text.length <= 500) {
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(`en|${targetLang}`)}`;
      const data = await httpsGetJsonIPv4(url, 3500);
      const candidate = data?.responseData?.translatedText;
      if (candidate && data?.responseStatus === 200 && !candidate.includes('MYMEMORY WARNING')) {
        translated = candidate;
      }
    } catch {
      // Return original text on network failure
    }
  }

  const finalResult = translated || text;
  if (translated) {
    if (translationCache.size >= TRANSLATION_CACHE_MAX) {
      const firstKey = translationCache.keys().next().value;
      translationCache.delete(firstKey);
    }
    translationCache.set(cacheKey, finalResult);
  }
  return finalResult;
};

app.post('/api/translate', translateLimiter, async (req, res) => {
  try {
    const { targetLang, texts } = req.body;
    if (typeof targetLang !== 'string' || !Array.isArray(texts)) {
      return res.status(400).json({ message: 'targetLang and texts[] are required.' });
    }

    const baseLang = targetLang.split('-')[0].toLowerCase();
    if (!baseLang || baseLang === 'en') {
      const identity = {};
      for (const item of texts.slice(0, 40)) {
        if (typeof item === 'string') identity[item] = item;
      }
      return res.json({ translations: identity });
    }

    const allowedTargets = new Set(['es', 'fr', 'de', 'hi', 'ar', 'ja', 'pt', 'it', 'nl', 'zh']);
    if (!allowedTargets.has(baseLang)) {
      return res.status(400).json({ message: 'Unsupported target language.' });
    }

    const uniqueTexts = [...new Set(
      texts.filter((t) => typeof t === 'string' && t.trim().length > 0 && t.length <= 1500)
    )].slice(0, 35);

    const results = await Promise.all(
      uniqueTexts.map(async (text) => [text, await translateSingleText(text, baseLang)])
    );

    res.json({ translations: Object.fromEntries(results) });
  } catch (err) {
    console.error('Translation proxy error:', err.message);
    res.status(500).json({ message: 'Translation failed' });
  }
});

// ===== AUTH ROUTES =====

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { firstName, lastName, email, password, phone, address, city, state, zip, country } = req.body;

    if (
      typeof firstName !== 'string' || !firstName.trim() ||
      typeof lastName !== 'string' || !lastName.trim() ||
      typeof email !== 'string' || !EMAIL_REGEX.test(email.trim().toLowerCase()) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128
    ) {
      return res.status(400).json({
        message: 'Valid firstName, lastName, email, and a password of at least 8 characters are required.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const user = new User({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      password,
      phone: typeof phone === 'string' ? phone.trim() : undefined,
      address: typeof address === 'string' ? address.trim() : undefined,
      city: typeof city === 'string' ? city.trim() : undefined,
      state: typeof state === 'string' ? state.trim() : undefined,
      zip: typeof zip === 'string' ? zip.trim() : undefined,
      country: typeof country === 'string' && country.trim() ? country.trim() : 'United States (US)',
      isAdmin: false
    });
    await user.save();

    const token = signAuthToken(user, '7d');
    res.status(201).json({ user: user.toJSON(), token });
  } catch (err) {
    console.error('Registration error:', err.message);
    res.status(500).json({ message: 'Registration failed' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const result = await authenticateCredentials(req.body.email, req.body.password);
    if (result.error) {
      return res.status(result.status).json({ message: result.error });
    }

    const token = signAuthToken(result.user, '7d');
    res.json({ user: result.user.toJSON(), token });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ message: 'Authentication failed' });
  }
});

app.post('/api/auth/admin/login', authLimiter, async (req, res) => {
  try {
    const result = await authenticateCredentials(req.body.email, req.body.password);
    if (result.error) {
      return res.status(result.status).json({ message: result.error });
    }

    if (!result.user.isAdmin) {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const token = signAuthToken(result.user, '12h');
    res.json({ user: result.user.toJSON(), token });
  } catch (err) {
    console.error('Admin login error:', err.message);
    res.status(500).json({ message: 'Authentication failed' });
  }
});

app.get('/api/auth/me', auth, async (req, res) => {
  res.json(req.user.toJSON());
});

app.patch('/api/auth/profile', auth, async (req, res) => {
  const allowedUpdates = ['firstName', 'lastName', 'phone', 'address', 'city', 'state', 'zip', 'country'];
  const updates = Object.keys(req.body);
  const isValidOperation = updates.length > 0 && updates.every((update) => allowedUpdates.includes(update));

  if (!isValidOperation) {
    return res.status(400).json({ message: 'Invalid updates!' });
  }

  try {
    for (const update of updates) {
      if (typeof req.body[update] !== 'string') {
        return res.status(400).json({ message: `Field ${update} must be a string.` });
      }
      req.user[update] = req.body[update].trim();
    }
    await req.user.save();
    res.json(req.user.toJSON());
  } catch (err) {
    console.error('Profile update error:', err.message);
    res.status(400).json({ message: 'Failed to update profile' });
  }
});

// ===== ORDER ROUTES =====

app.post('/api/orders', orderLimiter, async (req, res) => {
  try {
    const { items, billingDetails, paymentMethod } = req.body;

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ message: 'Order must contain between 1 and 50 items.' });
    }

    if (
      !billingDetails || typeof billingDetails !== 'object' ||
      typeof billingDetails.firstName !== 'string' || !billingDetails.firstName.trim() ||
      typeof billingDetails.lastName !== 'string' || !billingDetails.lastName.trim() ||
      typeof billingDetails.email !== 'string' || !EMAIL_REGEX.test(billingDetails.email.trim()) ||
      typeof billingDetails.address !== 'string' || !billingDetails.address.trim() ||
      typeof billingDetails.city !== 'string' || !billingDetails.city.trim() ||
      typeof billingDetails.state !== 'string' || !billingDetails.state.trim() ||
      typeof billingDetails.zip !== 'string' || !billingDetails.zip.trim()
    ) {
      return res.status(400).json({ message: 'Complete and valid billing details are required.' });
    }

    const verifiedUser = await getOptionalAuthenticatedUser(req);

    // Recompute all item prices and totalAmount on the server from DB Product records
    const productIds = items
      .map((i) => i?.product)
      .filter((id) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id));

    if (productIds.length !== items.length) {
      return res.status(400).json({ message: 'One or more products have invalid IDs.' });
    }

    const dbProducts = await Product.where('_id').in(productIds);
    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    const verifiedItems = [];
    let computedTotal = 0;

    for (const item of items) {
      const dbProduct = productMap.get(String(item.product));
      if (!dbProduct || dbProduct.isAvailable === false) {
        return res.status(400).json({ message: 'One or more products are unavailable.' });
      }

      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
        return res.status(400).json({ message: 'Invalid item quantity.' });
      }

      const requestedPkgName = String(item.selectedPackage?.label || item.selectedPackage?.name || '').trim();
      const requestedPkgPrice = item.selectedPackage?.price;
      const matchedPkg =
        dbProduct.packages.find(
          (pkg) => pkg.label?.trim() === requestedPkgName && (requestedPkgPrice === undefined || Number(pkg.price) === Number(requestedPkgPrice))
        ) || dbProduct.packages.find((pkg) => pkg.label?.trim() === requestedPkgName);
      if (!matchedPkg) {
        return res.status(400).json({ message: `Invalid package selected for ${dbProduct.name}.` });
      }

      computedTotal += Number(matchedPkg.price) * qty;
      verifiedItems.push({
        product: dbProduct._id,
        name: dbProduct.name,
        image: dbProduct.image,
        selectedPackage: {
          name: matchedPkg.label.trim(),
          price: Number(matchedPkg.price)
        },
        quantity: qty
      });
    }

    const sanitizedBilling = {
      firstName: billingDetails.firstName.trim(),
      lastName: billingDetails.lastName.trim(),
      email: billingDetails.email.trim().toLowerCase(),
      phone: typeof billingDetails.phone === 'string' ? billingDetails.phone.trim() : '',
      address: billingDetails.address.trim(),
      city: billingDetails.city.trim(),
      state: billingDetails.state.trim(),
      zip: billingDetails.zip.trim(),
      country: typeof billingDetails.country === 'string' && billingDetails.country.trim()
        ? billingDetails.country.trim()
        : 'United States (US)'
    };

    const order = new Order({
      user: verifiedUser ? verifiedUser._id : null,
      items: verifiedItems,
      billingDetails: sanitizedBilling,
      totalAmount: Number(computedTotal.toFixed(2)),
      paymentMethod: typeof paymentMethod === 'string' && paymentMethod.trim()
        ? paymentMethod.trim().slice(0, 100)
        : 'Direct Bank Transfer'
    });

    await order.save();
    sendOrderEmails(order);

    res.status(201).json(order);
  } catch (err) {
    console.error('Order creation error:', err.message);
    res.status(500).json({ message: 'Failed to place order' });
  }
});

app.get('/api/orders/my-orders', auth, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Fetch my-orders error:', err.message);
    res.status(500).json({ message: 'Failed to load orders' });
  }
});

const CONFIG_FIELDS = ['siteName', 'tagline', 'logo', 'banners', 'heroContent', 'contact', 'seo', 'localization', 'currencies', 'aiChat', 'socialLinks'];

// Admin-protected config & settings endpoints
app.post('/api/config', adminAuth, async (req, res) => {
  try {
    const allowedConfig = pickFields(req.body, CONFIG_FIELDS);
    let config = await Config.findOne();
    if (!config) {
      config = new Config(allowedConfig);
    } else {
      Object.assign(config, allowedConfig);
    }
    await config.save();
    res.json(config);
  } catch (err) {
    console.error('Save config error:', err.message);
    res.status(400).json({ message: 'Failed to update configuration' });
  }
});

app.post('/api/settings', adminAuth, async (req, res) => {
  try {
    const { key, value, description } = req.body;
    if (typeof key !== 'string' || !key.trim() || value === undefined) {
      return res.status(400).json({ message: 'Valid setting key and value are required.' });
    }
    let setting = await Setting.findOne({ key: key.trim() });

    if (setting) {
      setting.value = value;
      if (typeof description === 'string') setting.description = description;
    } else {
      setting = new Setting({
        key: key.trim(),
        value,
        description: typeof description === 'string' ? description : undefined
      });
    }

    await setting.save();
    res.json(setting);
  } catch (err) {
    console.error('Save setting error:', err.message);
    res.status(400).json({ message: 'Failed to save setting' });
  }
});

app.get('/api/settings/:key', adminAuth, async (req, res) => {
  try {
    if (String(req.params.key) === AI_PROVIDERS_KEY) {
      return res.status(403).json({ message: 'Use /api/admin/ai-config for AI provider credentials.' });
    }
    const setting = await Setting.findOne({ key: String(req.params.key) });
    if (!setting) return res.status(404).json({ message: 'Setting not found' });
    res.json(setting);
  } catch (err) {
    console.error('Get setting error:', err.message);
    res.status(500).json({ message: 'Failed to load setting' });
  }
});

// ===== ADMIN API ROUTES =====

app.get('/api/admin/stats', adminAuth, async (_req, res) => {
  try {
    const [totalOrders, totalProducts, totalUsers, totalCategories, revenueAgg, recentOrders] = await Promise.all([
      Order.countDocuments(),
      Product.countDocuments(),
      User.countDocuments(),
      Category.countDocuments(),
      Order.aggregate([{ $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }]),
      Order.find().sort({ createdAt: -1 }).limit(5)
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;

    res.json({
      stats: {
        totalOrders,
        totalProducts,
        totalUsers,
        totalCategories,
        totalRevenue
      },
      recentOrders
    });
  } catch (err) {
    console.error('Stats error:', err.message);
    res.status(500).json({ message: 'Failed to load dashboard statistics' });
  }
});

// Admin Products CRUD
app.get('/api/admin/products', adminAuth, async (_req, res) => {
  try {
    const products = await Product.find().populate('category');
    res.json(products);
  } catch (err) {
    console.error('Admin products error:', err.message);
    res.status(500).json({ message: 'Failed to load products' });
  }
});

const PRODUCT_FIELDS = [
  'name', 'fullName', 'slug', 'image', 'category',
  'isAvailable', 'onFooter', 'onSale', 'features', 'packages', 'tags', 'description'
];

app.post('/api/admin/products', adminAuth, async (req, res) => {
  try {
    const payload = pickFields(req.body, PRODUCT_FIELDS);
    const product = new Product(payload);
    await product.save();
    broadcastChatEvent('stock_updated', {
      action: 'created',
      productId: product._id?.toString(),
      name: product.name,
      slug: product.slug,
      inStock: product.isAvailable !== false,
      timestamp: new Date().toISOString()
    });
    res.status(201).json(product);
  } catch (err) {
    console.error('Create product error:', err.message);
    res.status(400).json({ message: 'Failed to create product' });
  }
});

app.put('/api/admin/products/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const payload = pickFields(req.body, PRODUCT_FIELDS);
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    );
    if (!product) return res.status(404).json({ message: 'Product not found' });
    broadcastChatEvent('stock_updated', {
      action: 'updated',
      productId: product._id?.toString(),
      name: product.name,
      slug: product.slug,
      inStock: product.isAvailable !== false,
      timestamp: new Date().toISOString()
    });
    res.json(product);
  } catch (err) {
    console.error('Update product error:', err.message);
    res.status(400).json({ message: 'Failed to update product' });
  }
});

app.delete('/api/admin/products/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    broadcastChatEvent('stock_updated', {
      action: 'deleted',
      productId: product._id?.toString(),
      name: product.name,
      slug: product.slug,
      inStock: false,
      timestamp: new Date().toISOString()
    });
    res.json({ message: 'Product deleted' });
  } catch (err) {
    console.error('Delete product error:', err.message);
    res.status(500).json({ message: 'Failed to delete product' });
  }
});

// Admin Categories CRUD
const CATEGORY_FIELDS = ['name', 'label', 'slug', 'image'];

app.get('/api/admin/categories', adminAuth, async (_req, res) => {
  try {
    const categories = await Category.find();
    res.json(categories);
  } catch (err) {
    console.error('Admin categories error:', err.message);
    res.status(500).json({ message: 'Failed to load categories' });
  }
});

app.post('/api/admin/categories', adminAuth, async (req, res) => {
  try {
    const payload = pickFields(req.body, CATEGORY_FIELDS);
    const category = new Category(payload);
    await category.save();
    res.status(201).json(category);
  } catch (err) {
    console.error('Create category error:', err.message);
    res.status(400).json({ message: 'Failed to create category' });
  }
});

app.put('/api/admin/categories/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const payload = pickFields(req.body, CATEGORY_FIELDS);
    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    );
    if (!category) return res.status(404).json({ message: 'Category not found' });
    res.json(category);
  } catch (err) {
    console.error('Update category error:', err.message);
    res.status(400).json({ message: 'Failed to update category' });
  }
});

app.delete('/api/admin/categories/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found' });
    res.json({ message: 'Category deleted' });
  } catch (err) {
    console.error('Delete category error:', err.message);
    res.status(500).json({ message: 'Failed to delete category' });
  }
});

// Admin Orders CRUD
app.get('/api/admin/orders', adminAuth, async (_req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Admin orders error:', err.message);
    res.status(500).json({ message: 'Failed to load orders' });
  }
});

app.put('/api/admin/orders/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const { status } = req.body;
    if (typeof status !== 'string' || !ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status.' });
    }
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true, runValidators: true }
    );
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const summary = formatOrderSummary(order);
    const targetOrderId = order._id?.toString();
    const targetUserId = order.user?.toString() || null;
    broadcastChatEvent(
      'order_updated',
      { order: summary, timestamp: new Date().toISOString() },
      (client) =>
        (client.orderId && client.orderId === targetOrderId) ||
        (client.userId && targetUserId && client.userId === targetUserId)
    );
    res.json(order);
  } catch (err) {
    console.error('Update order error:', err.message);
    res.status(400).json({ message: 'Failed to update order' });
  }
});

app.delete('/api/admin/orders/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json({ message: 'Order deleted' });
  } catch (err) {
    console.error('Delete order error:', err.message);
    res.status(500).json({ message: 'Failed to delete order' });
  }
});

// Admin Users CRUD
app.get('/api/admin/users', adminAuth, async (_req, res) => {
  try {
    const users = await User.find();
    res.json(users);
  } catch (err) {
    console.error('Admin users error:', err.message);
    res.status(500).json({ message: 'Failed to load users' });
  }
});

app.put('/api/admin/users/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const allowedUserFields = ['firstName', 'lastName', 'phone', 'address', 'city', 'state', 'zip', 'country', 'isAdmin'];
    const payload = pickFields(req.body, allowedUserFields);

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) return res.status(404).json({ message: 'User not found' });

    if (Object.prototype.hasOwnProperty.call(payload, 'isAdmin')) {
      if (typeof payload.isAdmin !== 'boolean') {
        return res.status(400).json({ message: 'isAdmin must be a boolean.' });
      }
      if (payload.isAdmin === false) {
        if (targetUser._id.toString() === req.user._id.toString()) {
          return res.status(400).json({ message: 'You cannot revoke your own admin privileges.' });
        }
        const adminCount = await User.countDocuments({ isAdmin: true });
        if (targetUser.isAdmin && adminCount <= 1) {
          return res.status(400).json({ message: 'Cannot remove the last administrator.' });
        }
      }
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    );
    res.json(user);
  } catch (err) {
    console.error('Update user error:', err.message);
    res.status(400).json({ message: 'Failed to update user' });
  }
});

app.delete('/api/admin/users/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) return res.status(404).json({ message: 'User not found' });

    if (targetUser._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own account.' });
    }
    if (targetUser.isAdmin) {
      const adminCount = await User.countDocuments({ isAdmin: true });
      if (adminCount <= 1) {
        return res.status(400).json({ message: 'Cannot delete the last administrator.' });
      }
    }

    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error('Delete user error:', err.message);
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

app.put('/api/admin/users/:id/password', adminAuth, validateObjectId, async (req, res) => {
  try {
    const { password } = req.body;
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.password = password;
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error('Update password error:', err.message);
    res.status(400).json({ message: 'Failed to update password' });
  }
});

// Admin Settings & Config
app.get('/api/admin/settings', adminAuth, async (_req, res) => {
  try {
    const settings = await Setting.find();
    res.json(settings.filter((s) => s.key !== AI_PROVIDERS_KEY));
  } catch (err) {
    console.error('Admin settings error:', err.message);
    res.status(500).json({ message: 'Failed to load settings' });
  }
});

app.put('/api/admin/config', adminAuth, async (req, res) => {
  try {
    const payload = pickFields(req.body, CONFIG_FIELDS);
    let config = await Config.findOne();
    if (!config) {
      config = new Config(payload);
    } else {
      Object.assign(config, payload);
    }
    await config.save();
    broadcastChatEvent('chat_config_updated', {
      enabled: config?.aiChat?.enabled !== false,
      assistantName: config?.aiChat?.assistantName || 'PharmaAssist AI',
      timestamp: new Date().toISOString()
    });
    res.json(config);
  } catch (err) {
    console.error('Admin config update error:', err.message);
    res.status(400).json({ message: 'Failed to update configuration' });
  }
});

// Admin AI Chat Toggle & Multi-Provider API Keys
app.get('/api/admin/ai-config', adminAuth, async (_req, res) => {
  try {
    const [config, providers] = await Promise.all([
      Config.findOne().select('aiChat'),
      getStoredAIProviders()
    ]);
    res.json({
      aiChat: {
        enabled: config?.aiChat?.enabled !== false,
        assistantName: config?.aiChat?.assistantName || 'PharmaAssist AI',
        welcomeMessage: config?.aiChat?.welcomeMessage || ''
      },
      providers: toMaskedProviders(providers)
    });
  } catch (err) {
    console.error('Admin AI config load error:', err.message);
    res.status(500).json({ message: 'Failed to load AI configuration' });
  }
});

app.put('/api/admin/ai-config', adminAuth, async (req, res) => {
  try {
    const { aiChat, providers } = req.body || {};
    let config = await Config.findOne();
    if (!config) config = new Config();

    if (aiChat && typeof aiChat === 'object') {
      config.aiChat = {
        enabled: aiChat.enabled !== false,
        assistantName: typeof aiChat.assistantName === 'string' && aiChat.assistantName.trim()
          ? aiChat.assistantName.trim().slice(0, 80)
          : 'PharmaAssist AI',
        welcomeMessage: typeof aiChat.welcomeMessage === 'string'
          ? aiChat.welcomeMessage.trim().slice(0, 600)
          : config.aiChat?.welcomeMessage || ''
      };
      await config.save();
    }

    const existing = await getStoredAIProviders();
    const existingById = new Map(existing.map((p) => [String(p.id), p]));

    const nextProviders = Array.isArray(providers)
      ? providers
          .filter((p) => p && typeof p === 'object')
          .slice(0, 50)
          .map((p, idx) => {
            const op = String(p.provider || 'openrouter').toLowerCase().trim();
            const safeOp = ALLOWED_AI_OPERATORS.has(op) ? op : 'openrouter';
            const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `ai_${Date.now()}_${idx}`;
            const prev = existingById.get(id);
            const incomingKey = typeof p.apiKey === 'string' ? p.apiKey.trim() : '';
            return {
              id,
              label: typeof p.label === 'string' ? p.label.trim().slice(0, 80) : '',
              provider: safeOp,
              model: typeof p.model === 'string' ? p.model.trim().slice(0, 140) : '',
              baseUrl: typeof p.baseUrl === 'string' ? p.baseUrl.trim().slice(0, 300) : '',
              apiKey: incomingKey || prev?.apiKey || '',
              isActive: p.isActive !== false
            };
          })
      : existing;

    let setting = await Setting.findOne({ key: AI_PROVIDERS_KEY });
    if (!setting) {
      setting = new Setting({
        key: AI_PROVIDERS_KEY,
        value: nextProviders,
        description: 'Configured AI operator keys & models for PharmaAssist AI'
      });
    } else {
      setting.value = nextProviders;
    }
    await setting.save();

    broadcastChatEvent('chat_config_updated', {
      enabled: config?.aiChat?.enabled !== false,
      assistantName: config?.aiChat?.assistantName || 'PharmaAssist AI',
      timestamp: new Date().toISOString()
    });

    res.json({
      aiChat: config.aiChat,
      providers: toMaskedProviders(nextProviders)
    });
  } catch (err) {
    console.error('Admin AI config save error:', err.message);
    res.status(400).json({ message: 'Failed to save AI configuration' });
  }
});

app.post('/api/admin/ai-config/test', adminAuth, async (req, res) => {
  try {
    const { id, provider, model, baseUrl, apiKey } = req.body || {};
    const existing = await getStoredAIProviders();
    const saved = id ? existing.find((p) => String(p.id) === String(id)) : null;

    const resolvedKey = (typeof apiKey === 'string' && apiKey.trim()) || saved?.apiKey || '';
    if (!resolvedKey) {
      return res.status(400).json({ message: 'Enter an API key first before testing.' });
    }

    const result = await testAIProvider({
      provider: provider || saved?.provider || 'openrouter',
      model: model || saved?.model || '',
      baseUrl: baseUrl !== undefined ? baseUrl : saved?.baseUrl || '',
      apiKey: resolvedKey
    });

    res.json(result);
  } catch (err) {
    console.error('AI provider test error:', err.message);
    res.status(400).json({ message: err.message || 'AI provider connection test failed.' });
  }
});

// Admin Offers CRUD
const OFFER_FIELDS = ['title', 'subtitle', 'code', 'discountText', 'badgeText', 'link', 'image', 'accentColor', 'validUntil', 'isActive', 'priority'];

app.get('/api/admin/offers', adminAuth, async (_req, res) => {
  try {
    const offers = await Offer.find().sort({ priority: -1, createdAt: -1 });
    res.json(offers);
  } catch (err) {
    console.error('Admin offers error:', err.message);
    res.status(500).json({ message: 'Failed to load offers' });
  }
});

app.post('/api/admin/offers', adminAuth, async (req, res) => {
  try {
    const payload = pickFields(req.body, OFFER_FIELDS);
    const offer = new Offer(payload);
    await offer.save();
    broadcastChatEvent('offer_updated', {
      action: 'created',
      title: offer.title,
      discountText: offer.discountText,
      code: offer.code || '',
      isActive: offer.isActive !== false,
      timestamp: new Date().toISOString()
    });
    res.status(201).json(offer);
  } catch (err) {
    console.error('Create offer error:', err.message);
    res.status(400).json({ message: 'Failed to create offer' });
  }
});

app.put('/api/admin/offers/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const payload = pickFields(req.body, OFFER_FIELDS);
    const offer = await Offer.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    );
    if (!offer) return res.status(404).json({ message: 'Offer not found' });
    broadcastChatEvent('offer_updated', {
      action: 'updated',
      title: offer.title,
      discountText: offer.discountText,
      code: offer.code || '',
      isActive: offer.isActive !== false,
      timestamp: new Date().toISOString()
    });
    res.json(offer);
  } catch (err) {
    console.error('Update offer error:', err.message);
    res.status(400).json({ message: 'Failed to update offer' });
  }
});

app.delete('/api/admin/offers/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const offer = await Offer.findByIdAndDelete(req.params.id);
    if (!offer) return res.status(404).json({ message: 'Offer not found' });
    res.json({ message: 'Offer deleted' });
  } catch (err) {
    console.error('Delete offer error:', err.message);
    res.status(500).json({ message: 'Failed to delete offer' });
  }
});

// Admin Blogs CRUD
const BLOG_FIELDS = ['title', 'slug', 'excerpt', 'content', 'image', 'author', 'category', 'tags', 'isPublished', 'publishedAt'];

app.get('/api/admin/blogs', adminAuth, async (_req, res) => {
  try {
    const blogs = await Blog.find().sort({ publishedAt: -1, createdAt: -1 });
    res.json(blogs);
  } catch (err) {
    console.error('Admin blogs error:', err.message);
    res.status(500).json({ message: 'Failed to load blogs' });
  }
});

app.post('/api/admin/blogs', adminAuth, async (req, res) => {
  try {
    const payload = pickFields(req.body, BLOG_FIELDS);
    if (!payload.slug && typeof payload.title === 'string') {
      payload.slug = payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }
    const blog = new Blog(payload);
    await blog.save();
    res.status(201).json(blog);
  } catch (err) {
    console.error('Create blog error:', err.message);
    res.status(400).json({ message: 'Failed to create blog post' });
  }
});

app.put('/api/admin/blogs/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const payload = pickFields(req.body, BLOG_FIELDS);
    const blog = await Blog.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    );
    if (!blog) return res.status(404).json({ message: 'Blog post not found' });
    res.json(blog);
  } catch (err) {
    console.error('Update blog error:', err.message);
    res.status(400).json({ message: 'Failed to update blog post' });
  }
});

app.delete('/api/admin/blogs/:id', adminAuth, validateObjectId, async (req, res) => {
  try {
    const blog = await Blog.findByIdAndDelete(req.params.id);
    if (!blog) return res.status(404).json({ message: 'Blog post not found' });
    res.json({ message: 'Blog post deleted' });
  } catch (err) {
    console.error('Delete blog error:', err.message);
    res.status(500).json({ message: 'Failed to delete blog post' });
  }
});

// ===== DYNAMIC HOST-AWARE SEO ENDPOINTS =====

const resolveBaseUrl = (req, config) => {
  if (config?.seo?.autoDetectHostname === false && config?.seo?.canonicalBaseUrl) {
    return config.seo.canonicalBaseUrl.replace(/\/+$/, '');
  }
  const proto = (req.header('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const host = (req.header('x-forwarded-host') || req.get('host') || 'localhost:5000').split(',')[0].trim();
  return `${proto}://${host}`;
};

app.get('/robots.txt', async (req, res) => {
  try {
    const config = await Config.findOne().select('seo');
    const baseUrl = resolveBaseUrl(req, config);
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  } catch {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /api/\n');
  }
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const [config, rawProducts, categories, blogs] = await Promise.all([
      Config.findOne().select('seo localization'),
      Product.find().select('slug updatedAt isAvailable'),
      Category.find().select('slug'),
      Blog.find({ isPublished: true }).select('slug updatedAt publishedAt')
    ]);
    const products = rawProducts.filter((p) => p.isAvailable !== false);

    const baseUrl = resolveBaseUrl(req, config);
    const rawRegions = config?.seo?.targetRegions?.length
      ? config.seo.targetRegions
      : [{ hreflang: 'en-US' }, { hreflang: 'es-US' }];
    const regions = [];
    const seenHreflangs = new Set();
    for (const r of rawRegions) {
      const h = (r?.hreflang || '').trim();
      if (h && !seenHreflangs.has(h.toLowerCase())) {
        seenHreflangs.add(h.toLowerCase());
        regions.push({ hreflang: h });
      }
    }
    if (!seenHreflangs.has('en-us')) {
      regions.unshift({ hreflang: 'en-US' });
    }

    const staticPaths = [
      '/', '/shop', '/about', '/faq', '/how-it-works', '/contact-us',
      '/why-shop-with-us', '/safe-payment', '/delivery-policy',
      '/privacy-policy', '/terms-conditions', '/refund-returns-policy',
      '/order-processing', '/blog', '/refer-a-friend'
    ];

    const urlEntries = [
      ...staticPaths.map((p) => ({ loc: `${baseUrl}${p}`, priority: p === '/' ? '1.0' : '0.8', lastmod: new Date().toISOString() })),
      ...categories.map((c) => ({ loc: `${baseUrl}/product-category/${encodeURIComponent(c.slug)}`, priority: '0.85', lastmod: new Date().toISOString() })),
      ...products.map((p) => ({ loc: `${baseUrl}/shop/${encodeURIComponent(p.slug)}`, priority: '0.9', lastmod: (p.updatedAt || new Date()).toISOString() })),
      ...blogs.map((b) => ({ loc: `${baseUrl}/blog?post=${encodeURIComponent(b.slug)}`, priority: '0.75', lastmod: (b.updatedAt || b.publishedAt || new Date()).toISOString() }))
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urlEntries.map((entry) => `  <url>
    <loc>${escapeHtml(entry.loc)}</loc>
    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${entry.priority}</priority>
${regions.map((r) => `    <xhtml:link rel="alternate" hreflang="${escapeHtml(r.hreflang)}" href="${escapeHtml(entry.loc)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeHtml(entry.loc)}" />
  </url>`).join('\n')}
</urlset>`;

    res.set('Cache-Control', 'public, max-age=3600');
    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  } catch (err) {
    console.error('Sitemap error:', err.message);
    res.status(500).type('text/plain').send('Failed to generate sitemap');
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

// ===== SERVE VITE FRONTEND =====

const distPath = path.join(__dirname, '../dist');

app.use(express.static(distPath));

app.use((_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

// Global error handler
app.use((err, _req, res, _next) => {
  if (err?.message?.startsWith('CORS policy:')) {
    return res.status(403).json({ message: err.message });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON payload.' });
  }
  console.error('Unhandled server error:', err?.message || err);
  return res.status(500).json({ message: 'Internal server error' });
});

// Start Server
if (!process.env.VERCEL && !process.env.NETLIFY) {
  app.listen(PORT, () => {
    console.log(`Backend Api Server running on http://localhost:${PORT}`);
  });
}

export default app;
