import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import rateLimit from 'express-rate-limit';
import db from './db.js';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
const PORT = process.env.PORT || 3001;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const server = http.createServer(app);

// ==========================================
// CORS STRICT & EN-TÊTES HTTP DE SÉCURITÉ
// ==========================================
const DEFAULT_PROD_ORIGINS = [
  'https://web-production-416f2217.up.railway.app'
];
const EXTRA_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const ALLOWED_ORIGINS = new Set([...DEFAULT_PROD_ORIGINS, ...EXTRA_ORIGINS]);

function isOriginAllowed(origin) {
  if (!origin) return true; // Requêtes même origine ou clients non-navigateur (MacroDroid)
  if (!IS_PRODUCTION) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return false;
}

const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) return callback(null, true);
    return callback(new Error('Origine non autorisée par CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true
};

const io = new Server(server, {
  cors: corsOptions
});

app.use(cors(corsOptions));

// 4 en-têtes HTTP de sécurité essentiels (+ Referrer-Policy)
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (IS_PRODUCTION) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://fonts.cdnfonts.com",
      "font-src 'self' data: https://fonts.gstatic.com https://fonts.cdnfonts.com",
      "img-src 'self' data: blob: https://res.cloudinary.com https://*.tile.openstreetmap.org https://images.unsplash.com",
      "media-src 'self' blob: https://res.cloudinary.com",
      "connect-src 'self' ws: wss: https://api.cloudinary.com https://res.cloudinary.com https://nominatim.openstreetmap.org",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
  );
  next();
});

app.use(express.json({
  limit: '20mb',
  verify: (req, res, buf) => {
    req.rawBody = buf.toString();
  }
}));
app.use(express.urlencoded({ limit: '20mb', extended: true }));
app.use(express.text({ type: ['text/*', 'application/text'] }));

// ==========================================
// AUTHENTIFICATION JWT & RBAC
// ==========================================
const FORBIDDEN_DEFAULT_SECRETS = new Set([
  'leci_super_secret_jwt_key_2026_restopremium',
  'resto_secret_2026',
  'changez_moi_en_production',
  'changez_moi_avec_une_cle_aleatoire_longue_en_production',
  'changez_moi_et_reporter_dans_macrodroid'
]);

function resolveServerSecret(envName, devFallback) {
  const value = (process.env[envName] || '').trim();
  if (IS_PRODUCTION) {
    if (!value || value.length < 32 || FORBIDDEN_DEFAULT_SECRETS.has(value)) {
      console.error(
        `❌ [Sécurité] Variable ${envName} manquante, trop courte (< 32 caractères) ou égale à une valeur par défaut en production.`
      );
      process.exit(1);
    }
    return value;
  }
  return value || devFallback;
}

const JWT_SECRET = resolveServerSecret('JWT_SECRET', 'dev_only_local_jwt_secret_not_for_prod');

export async function authenticateJwt(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ error: 'Accès non autorisé : jeton de session JWT manquant' });
  }

  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
  if (!token) {
    return res.status(401).json({ error: 'Format du jeton invalide (attendu: Bearer <token>)' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await db.getAdminUserById(decoded.id);

    if (!user) {
      return res.status(401).json({ error: 'Utilisateur introuvable ou compte supprimé' });
    }

    if (user.status === 'blocked') {
      return res.status(403).json({ error: 'Compte suspendu : votre accès a été bloqué par le gérant' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Votre session a expiré après inactivité. Veuillez vous reconnecter.', expired: true });
    }
    return res.status(401).json({ error: 'Jeton de session invalide' });
  }
}

export function requireRole(allowedRoles = ['gerant']) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentification requise' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Accès refusé : cette action est réservée au profil ${allowedRoles.join(' ou ')}.`
      });
    }
    next();
  };
}

export function signCustomerToken(member) {
  return jwt.sign(
    {
      role: 'client',
      phone: member.phone,
      name: member.name
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

export function authenticateCustomerJwt(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ error: 'Authentification client requise' });
  }
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
  if (!token) {
    return res.status(401).json({ error: 'Jeton client invalide' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== 'client' || !decoded.phone) {
      return res.status(403).json({ error: 'Accès réservé aux comptes clients' });
    }
    req.customer = { phone: decoded.phone, name: decoded.name };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Session expirée, veuillez vous reconnecter.', expired: true });
  }
}


// ==========================================
// RATE LIMITING (anti-DoS / anti-SMS bombing)
// Faille #11 de l'audit security.md
// ==========================================

// Limite stricte sur les webhooks : 30 requêtes / minute / IP
const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: 'Trop de requêtes. Limite : 30 par minute. Réessayez plus tard.'
  },
  handler: async (req, res, next, options) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    console.warn(`🚫 [Rate Limit] IP ${ip} bloquée sur ${req.path}`);

    // Log d'audit pour le rate limiting
    try {
      await db.logAuditEvent({
        eventType: 'RATE_LIMITED',
        ipAddress: ip,
        rawPayload: JSON.stringify(req.body)?.slice(0, 500),
        result: 'REJECTED',
        details: `IP ${ip} bloquée — dépassement de la limite de 30 req/min sur ${req.path}`
      });
    } catch (e) {}

    res.status(options.statusCode).json(options.message);
  }
});

// Limite générale API : 100 requêtes / minute / IP
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: 'Trop de requêtes API. Limite : 100 par minute.'
  }
});

// Limite stricte anti-brute-force Connexion Admin : 5 échecs / 15 minutes / IP
const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: 'Trop de tentatives de connexion échouées. Veuillez réessayer dans 15 minutes.'
  },
  handler: async (req, res, next, options) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    console.warn(`🚫 [Auth Rate Limit Admin] IP ${ip} bloquée sur ${req.path}`);
    try {
      await db.logAuditEvent({
        eventType: 'AUTH_RATE_LIMITED',
        ipAddress: ip,
        rawPayload: JSON.stringify({ email: req.body?.email || undefined }),
        result: 'REJECTED',
        details: `IP ${ip} bloquée — >5 échecs de connexion Admin en 15 min sur ${req.path}`
      });
    } catch (e) {}
    res.status(options.statusCode).json(options.message);
  }
});

// Limite anti-brute-force Connexion Fidélité Client : 10 échecs / 15 minutes / IP
const customerAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: 'Trop de tentatives de connexion échouées. Veuillez réessayer dans 15 minutes.'
  },
  handler: async (req, res, next, options) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    console.warn(`🚫 [Auth Rate Limit Client] IP ${ip} bloquée sur ${req.path}`);
    try {
      await db.logAuditEvent({
        eventType: 'CUSTOMER_AUTH_RATE_LIMITED',
        ipAddress: ip,
        rawPayload: JSON.stringify({ phone: req.body?.phone || undefined }),
        result: 'REJECTED',
        details: `IP ${ip} bloquée — >10 échecs de connexion Fidélité en 15 min sur ${req.path}`
      });
    } catch (e) {}
    res.status(options.statusCode).json(options.message);
  }
});

// Appliquer le rate limiting
app.use('/api/webhooks', webhookLimiter);
app.use('/api/auth/login', adminAuthLimiter);
app.use('/api/auth/pin', adminAuthLimiter);
app.use('/api/loyalty/login', customerAuthLimiter);
app.use('/api', apiLimiter);

// Middleware de tolérance JSON mobile (SMS / MacroDroid avec retours à la ligne ou apostrophes)
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && (err.status === 400 || 'body' in err)) {
    console.warn('⚠️ [Webhook] JSON mobile mal formé. Réparation automatique...');
    const raw = String(req.rawBody || err.body || '');
    try {
      // Échapper uniquement les retours à la ligne bruts (sans casser les apostrophes ')
      const fixed = raw.replace(/\r\n/g, '\\n').replace(/[\r\n]/g, '\\n');
      req.body = JSON.parse(fixed);
      return next();
    } catch (e) {
      // Fallback extraction manuelle si un guillemet dans le SMS a cassé le JSON
      const msgMatch = raw.match(/"message"\s*:\s*"([\s\S]*?)"\s*(?:,\s*"sender"|\})/i);
      const senderMatch = raw.match(/"sender"\s*:\s*"([^"]*)"/i);
      req.body = {
        message: msgMatch ? msgMatch[1] : raw,
        sender: senderMatch ? senderMatch[1] : undefined
      };
      return next();
    }
  }
  next(err);
});

// ==========================================
// SOCKET.IO (TEMPS RÉEL)
// ==========================================
io.on('connection', (socket) => {
  socket.on('join:order', (orderId) => {
    if (orderId) socket.join(`order:${orderId}`);
  });

  socket.on('leave:order', (orderId) => {
    if (orderId) socket.leave(`order:${orderId}`);
  });

  socket.on('join:admin', async (rawToken) => {
    try {
      const token =
        (typeof rawToken === 'string' && rawToken.trim()) ||
        (typeof socket.handshake?.auth?.token === 'string' && socket.handshake.auth.token.trim()) ||
        '';
      if (!token) return;
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await db.getAdminUserById(decoded.id);
      if (!user || user.status === 'blocked') return;
      if (user.role === 'gerant' || user.role === 'employe') {
        socket.join('staff:admin');
      }
    } catch {
      // Token invalide ou expiré : accès refusé silencieusement
    }
  });
});

export function emitOrderCreated(order) {
  io.to('staff:admin').emit('order:created', order);
  io.to('staff:admin').emit('order:new', order);
}

export function emitOrderValidated(order) {
  io.to(`order:${order.id}`).emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
  io.to('staff:admin').emit('order:validated', order);
  io.to('staff:admin').emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
}

export function emitOrderCancelled(order) {
  io.to(`order:${order.id}`).emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
  io.to('staff:admin').emit('order:cancelled', order);
  io.to('staff:admin').emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
}

export function emitOrderExpired(orderId) {
  io.to(`order:${orderId}`).emit('order:status_changed', { orderId, statut: 'ANNULEE' });
  io.to('staff:admin').emit('order:expired', { id: orderId });
  io.to('staff:admin').emit('order:status_changed', { orderId, statut: 'ANNULEE' });
}

export function emitOrderReady(order) {
  io.to(`order:${order.id}`).emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
  io.to('staff:admin').emit('order:ready', order);
  io.to('staff:admin').emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
}

export function emitOrderDelivered(order) {
  io.to(`order:${order.id}`).emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
  io.to('staff:admin').emit('order:delivered', order);
  io.to('staff:admin').emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
}

// Notification spécifique : montant élevé en attente de vérification
export function emitHighValueFlagged(order) {
  io.to(`order:${order.id}`).emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
  io.to('staff:admin').emit('order:high_value_flagged', order);
}

// Vérification continue de l'expiration TTL (30 min)
setInterval(async () => {
  try {
    const expiredIds = await db.checkAndExpireOrders();
    if (expiredIds && expiredIds.length > 0) {
      for (const id of expiredIds) {
        emitOrderExpired(id);
      }
    }
  } catch (err) {}
}, 5000);

await db.initDb();

// ==========================================
// PARSER LEXICAL SMS (Orange Money, Moov Money, Wave BF)
// ==========================================
function parseFormattedAmount(rawVal) {
  if (!rawVal) return null;
  const cleaned = rawVal.trim().replace(/\s+/g, '');
  if (/^[0-9]+\.[0-9]{1,2}$/.test(cleaned)) {
    // Ex: 500.0 ou 1500.50 -> 500 ou 1501
    return Math.round(parseFloat(cleaned));
  }
  if (/^[0-9]+,[0-9]{1,2}$/.test(cleaned)) {
    // Ex: 500,00 ou 48182,00 (Moov Money) -> 500 ou 48182
    return Math.round(parseFloat(cleaned.replace(',', '.')));
  }
  if (/^[0-9]{1,3}(?:\.[0-9]{3})+$/.test(cleaned)) {
    // Milliers séparés par points (Wave: 6.700F, 15.000F, 1.250.000F)
    return parseInt(cleaned.replace(/\./g, ''), 10);
  }
  if (/^[0-9]{4,}\.[0-9]{3}$/.test(cleaned)) {
    // Solde avec 3 décimales (ex: 13068.185)
    return Math.round(parseFloat(cleaned));
  }
  const parsed = parseInt(cleaned.replace(/[^\d]/g, ''), 10);
  return !isNaN(parsed) && parsed > 0 ? parsed : null;
}

export function parsePaymentNotification(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return { amount: null, senderPhone: null, senderName: null, transactionRef: null, codeReference: null };
  }

  const text = rawText.trim();

  // 1. Montant (priorité au montant juste après "recu" / "reçu" / "reu" pour ignorer le solde)
  // Gère Orange ('500.0 FCFA'), Moov ('500,00 FCFA'), Wave ('6.700F')
  let amount = null;
  const receivedAmountMatch = text.match(
    /(?:re[cç]?u|montant|payer|pay[eé]|somme)\s*:?\s*([\d\s.,]+)\s*(?:FCFA|F\s*CFA|XOF|F\b)/i
  );
  if (receivedAmountMatch && receivedAmountMatch[1]) {
    amount = parseFormattedAmount(receivedAmountMatch[1]);
  } else {
    const genericAmountMatch = text.match(/([\d\s.,]+)\s*(?:FCFA|F\s*CFA|XOF|DT|Dinar|F\b)/i);
    if (genericAmountMatch && genericAmountMatch[1]) {
      amount = parseFormattedAmount(genericAmountMatch[1]);
    }
  }

  // 2. Numéro de téléphone expéditeur & Nom client
  let senderPhone = null;
  let senderName = null;

  // Format Wave : "De TRAORE MYA\n(+2250777073256)" ou "De NOM (+226 77 12 12 89)"
  const waveSenderMatch = text.match(/\bDe\s+([^\n(]*?)\s*\(\s*\+?([\d\s.-]{8,22})\s*\)/i);
  // Format Orange Money : "du 46545478,KISWENDSIDA ENOCH."
  const omSenderMatch = text.match(/(?:du|de)\s+(?:\+?226|00226)?([0-9]{8})\s*,\s*([^.\n]+?)\./i);
  // Format Moov Money : "de credit du 22673921094 via MOOV Money."
  const moovSenderMatch = text.match(/(?:du|de)\s+(?:\+?226|00226)?([0-9]{8})\b/i);

  if (waveSenderMatch) {
    senderName = waveSenderMatch[1].trim() || null;
    const digits = waveSenderMatch[2].replace(/\D/g, '');
    if (digits.startsWith('226') && digits.length === 11) {
      senderPhone = digits.slice(3);
    } else if (digits.startsWith('00226') && digits.length === 13) {
      senderPhone = digits.slice(5);
    } else if (digits.length > 8) {
      senderPhone = digits.slice(-8);
    } else {
      senderPhone = digits;
    }
  } else if (omSenderMatch) {
    senderPhone = omSenderMatch[1];
    senderName = omSenderMatch[2] ? omSenderMatch[2].trim() : null;
  } else if (moovSenderMatch) {
    senderPhone = moovSenderMatch[1];
  } else {
    // Fallback téléphone général (en évitant "+infos: 80001257")
    const stripped = text.replace(/\+?infos?\s*:?\s*\d+/gi, '');
    const phoneMatch = stripped.match(/(?:de|du|exp[eé]diteur|client|num[eé]ro)\s*:?\s*(?:\+?226|00226)?\s*([0-9]\d[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2})/i);
    if (phoneMatch && phoneMatch[1]) {
      senderPhone = phoneMatch[1].replace(/[\s.-]/g, '');
    }
  }

  // 3. Référence Transaction
  // Orange Money: "Trans ID: PP261125.0010.25788355"
  // Moov Money:   "Ref : DKM2OFE4KU, Vous avez recu..."
  // Wave:         dernière ligne après "Avec Orabank" (ex: "xot-28k0cgg602w2w" ou "TBYMUFDQFFX6I52AQ")
  let transactionRef = null;
  const omRefMatch = text.match(/(?:Trans(?:\.|\s+)?ID|R[eé]f(?:\.|\s+)?Trans(?:action)?|ID(?:\.|\s+)?Trans(?:action)?|TxId|Transaction\s*(?:N[°o]|ID|Ref)?)\s*:?\s*([A-Za-z0-9_.-]+)/i);
  const moovRefMatch = text.match(/(?:^|[\s,])R[eé]f\s*:\s*([A-Za-z0-9_-]{6,32})\b/i);
  const waveRefMatch = text.match(/Avec\s+[A-Za-zÀ-ÿ]+\s+([A-Za-z0-9_-]{8,32})\b/i);

  if (omRefMatch && omRefMatch[1]) {
    transactionRef = omRefMatch[1].trim().replace(/[.,;:]+$/, '');
  } else if (moovRefMatch && moovRefMatch[1]) {
    transactionRef = moovRefMatch[1].trim().replace(/[.,;:]+$/, '');
  } else if (waveRefMatch && waveRefMatch[1]) {
    transactionRef = waveRefMatch[1].trim().replace(/[.,;:]+$/, '');
  }

  // 4. Code Référence Marchand (ex: "ref K9X2", "Code: K9X2") — ne pas confondre avec la Ref Moov
  let codeReference = null;
  const codeRefMatch = text.match(/(?:code\s*r[eé]f(?:[eé]rence)?|code)\s*:?\s*([A-Za-z0-9]{4,8})\b/i);
  if (codeRefMatch && codeRefMatch[1]) {
    const candidate = codeRefMatch[1].trim().toUpperCase();
    if (!transactionRef || candidate !== transactionRef.toUpperCase()) {
      codeReference = candidate;
    }
  }

  return { amount, senderPhone, senderName, transactionRef, codeReference };
}

// ==========================================
// WEBHOOK RECONCILIATION (avec audit intégré)
// ==========================================
const WEBHOOK_SECRET = resolveServerSecret('WEBHOOK_SECRET', 'dev_only_local_webhook_secret');

export function verifyWebhookSecret(req) {
  const secretHeader = req.headers['x-webhook-secret'] || req.headers['x-secret-token'];
  const secretQuery = req.query.secret;
  const provided = String(secretHeader || secretQuery || '');
  if (!provided || !WEBHOOK_SECRET) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(WEBHOOK_SECRET, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function handleWebhook(req, res) {
  const timestamp = new Date().toISOString();
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';

  console.log(`📥 [Webhook Orange Money - ${timestamp}] Requête reçue :`, {
    path: req.path,
    ip: clientIp,
    body: req.body
  });

  // Log d'audit : réception du webhook
  await db.logAuditEvent({
    eventType: 'WEBHOOK_RECEIVED',
    ipAddress: clientIp,
    rawPayload: JSON.stringify(req.body),
    result: 'PENDING',
    details: `Webhook reçu sur ${req.path} depuis IP ${clientIp}`
  });

  if (!verifyWebhookSecret(req)) {
    console.warn(`⛔ [Webhook] Rejet : Secret invalide ou absent (IP: ${clientIp})`);

    // Log d'audit : rejet secret
    await db.logAuditEvent({
      eventType: 'SECRET_REJECTED',
      ipAddress: clientIp,
      rawPayload: JSON.stringify(req.body),
      result: 'REJECTED',
      details: `Secret webhook invalide ou absent depuis IP ${clientIp}`
    });

    return res.status(401).json({
      success: false,
      error: "Accès non autorisé : header 'x-webhook-secret' manquant ou invalide"
    });
  }

  try {
    const rawMessage = typeof req.body === 'string'
      ? req.body
      : (req.body?.message || req.body?.sms_body || req.body?.text || '');

    const explicitSender = req.body?.sender || req.body?.sms_number || req.body?.phone;
    const explicitAmount = req.body?.amount || req.body?.montant;
    const explicitRef = req.body?.ref || req.body?.transaction_id || req.body?.txId || req.body?.transactionRef;
    const explicitCodeRef = req.body?.codeReference || req.body?.code_reference;

    const parsed = parsePaymentNotification(rawMessage);

    const finalAmount = explicitAmount ? parseInt(explicitAmount, 10) : parsed.amount;
    // Si explicitSender n'est pas un numéro (ex: "OrangeMoney"), utiliser parsed.senderPhone extrait du SMS
    const cleanExplicit = explicitSender ? String(explicitSender).replace(/\D/g, '') : '';
    const finalSender = cleanExplicit.length >= 8 ? cleanExplicit.slice(-8) : parsed.senderPhone;
    const finalRef = explicitRef || parsed.transactionRef;
    const finalCodeRef = explicitCodeRef ? String(explicitCodeRef).trim().toUpperCase() : parsed.codeReference;
    const finalSenderName = parsed.senderName || null;

    console.log(`🔍 [Webhook Orange Money] Données réconciliées :`, {
      amount: finalAmount,
      senderPhone: finalSender,
      transactionRef: finalRef,
      codeReference: finalCodeRef
    });

    const reconciliation = await db.reconcilePaymentWebhook({
      rawMessage,
      senderPhone: finalSender,
      senderName: finalSenderName,
      amount: finalAmount,
      transactionRef: finalRef,
      codeReference: finalCodeRef,
      ipAddress: clientIp
    });

    // Gestion des différents cas de réconciliation
    if (reconciliation.matched && !reconciliation.duplicate) {
      if (reconciliation.highValue) {
        // Montant élevé → notification spéciale au staff
        console.log(`⚠️ [Webhook] Commande ${reconciliation.order.id} — MONTANT ÉLEVÉ (${reconciliation.order.montantTotal} FCFA). En attente de vérification manuelle.`);
        emitHighValueFlagged(reconciliation.order);
      } else {
        // Validation normale
        console.log(`✅ [Webhook] Commande ${reconciliation.order.id} validée ! Diffusion temps réel...`);
        emitOrderValidated(reconciliation.order);
        // Crédit automatique des points de fidélité
        try {
          const credited = await db.creditOrderPoints(reconciliation.order);
          if (credited) {
            console.log(`🎁 [Fidélité] Points crédités pour ${credited.name} (${credited.phone}) : Total ${credited.points} pts (Palier ${credited.tier})`);
          }
        } catch (e) {
          console.error('[Fidélité] Erreur crédit points:', e);
        }
      }
    } else if (reconciliation.unmatchedPaymentCreated) {
      io.to('staff:admin').emit('payment:unmatched', {
        amount: finalAmount,
        senderPhone: finalSender,
        transactionRef: finalRef,
        receivedAt: new Date().toISOString()
      });
    }

    return res.json({
      success: true,
      matched: reconciliation.matched,
      duplicate: reconciliation.duplicate || false,
      highValue: reconciliation.highValue || false,
      matchedBy: reconciliation.matchedBy || null,
      order: reconciliation.order || null,
      parsed: {
        amount: finalAmount,
        senderPhone: finalSender,
        transactionRef: finalRef,
        codeReference: finalCodeRef
      },
      message: reconciliation.message
    });
  } catch (err) {
    console.error("❌ [Webhook] Erreur :", err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

app.post([
  '/api/webhooks/orange-money',
  '/api/webhooks/orange-money/:restaurantId',
  '/api/webhooks/orange-money-notification'
], handleWebhook);

// ==========================================
// ROUTES REST COMMANDES
// ==========================================

// Santé
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', server: 'Les Douceurs de Lê Ci Payment API', time: new Date() });
});

// Créer une commande (avec codeReference et TTL 30 min)
// La commande n'apparaît dans le Dashboard qu'à partir du moment où le client saisit le nom et le numéro de transfert
app.post('/api/orders', async (req, res) => {
  try {
    const order = await db.createOrder(req.body || {});
    if (order.payerPhone && String(order.payerPhone).trim()) {
      emitOrderCreated(order);
    }
    res.status(201).json(order);
  } catch (err) {
    console.error('❌ [POST /api/orders] Erreur création commande:', err);
    res.status(400).json({ error: err.message || 'Erreur lors de la création de la commande' });
  }
});

// Mettre à jour une commande encore EN_ATTENTE_DE_PAIEMENT (modifications panier avant paiement)
app.put('/api/orders/:id', async (req, res) => {
  try {
    const order = await db.updatePendingOrder(req.params.id, req.body || {});
    if (order && order.payerPhone && String(order.payerPhone).trim()) {
      io.to('staff:admin').emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
    }
    io.to(`order:${order.id}`).emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
    res.json(order);
  } catch (err) {
    const status = err.statusCode || 400;
    res.status(status).json({ error: err.message || 'Erreur lors de la mise à jour de la commande' });
  }
});

// Liste des commandes (avec filtre de statut) — Gérant & Employé uniquement
// Une commande EN_ATTENTE_DE_PAIEMENT n'apparaît dans le Dashboard qu'à partir du moment où le client a saisi le nom et le numéro de transfert
app.get('/api/orders', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const allOrders = await db.getAllOrders();
    const orders = allOrders.filter(o => {
      if (o.statut === 'EN_ATTENTE_DE_PAIEMENT') {
        return Boolean(o.payerPhone && String(o.payerPhone).trim());
      }
      return true;
    });
    const { status } = req.query;
    if (status) {
      return res.json(orders.filter(o => o.statut === status));
    }
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Détail commande
app.get('/api/orders/:id', async (req, res) => {
  try {
    const order = await db.getOrderById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande non trouvée' });

    const remainingSeconds = order.expiresAt
      ? Math.max(0, Math.floor((new Date(order.expiresAt).getTime() - Date.now()) / 1000))
      : 0;

    res.json({
      ...order,
      remainingSeconds,
      tempsRestantSecondes: remainingSeconds
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Statut commande (Polling 3s)
app.get('/api/orders/:id/status', async (req, res) => {
  try {
    const order = await db.getOrderById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande non trouvée' });

    const remainingSeconds = order.expiresAt
      ? Math.max(0, Math.floor((new Date(order.expiresAt).getTime() - Date.now()) / 1000))
      : 0;

    res.json({
      id: order.id,
      statut: order.statut,
      codeReference: order.codeReference,
      transactionRef: order.transactionRef,
      montantTotal: order.montantTotal,
      expiresAt: order.expiresAt,
      paidAt: order.paidAt,
      remainingSeconds,
      order
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mise à jour informations paiement mobile (nom payeur, numéro transfert, opérateur)
// C'est à ce moment précis que la commande apparaît dans le Dashboard en attente de validation
app.post('/api/orders/:id/payment-info', async (req, res) => {
  try {
    const { payerName, payerPhone, paymentMethod } = req.body;
    const ipAddress = req.ip || req.socket?.remoteAddress || 'unknown';
    const order = await db.updateOrderPaymentInfo(req.params.id, { payerName, payerPhone, paymentMethod, ipAddress });

    if (order && order.autoValidated) {
      if (order.highValue) {
        emitHighValueFlagged(order);
      } else {
        emitOrderValidated(order);
        try {
          await db.creditOrderPoints(order);
        } catch (e) {}
      }
    } else if (order) {
      emitOrderCreated(order);
      io.to('staff:admin').emit('order:status_changed', { orderId: order.id, statut: order.statut, order });
    }

    res.json({ success: true, order, autoValidated: order.autoValidated || false });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// POINT 10 (validAuto.md) : PAIEMENT AVEC UN AUTRE NUMÉRO (OtherPaymentView)
// ==========================================

// Rate limiting dédié pour /api/pay (§10.4.3 : max 10 req / min / IP)
const payTokenIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Trop de tentatives. Veuillez patienter une minute avant de réessayer.'
  }
});

// Rate limiting par token en mémoire (§10.4.3 : max 10 tentatives / heure / token)
const tokenAttemptsMap = new Map();
function checkTokenRateLimit(token) {
  const now = Date.now();
  const key = String(token || '').slice(0, 64);
  const record = tokenAttemptsMap.get(key) || { count: 0, resetAt: now + 60 * 60 * 1000 };
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + 60 * 60 * 1000;
  }
  record.count += 1;
  tokenAttemptsMap.set(key, record);
  return record.count <= 10;
}

// Middleware d'en-têtes de sécurité pour /api/pay (§10.4.3)
function setPaySecurityHeaders(req, res, next) {
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
}

// Générer / récupérer le token de paiement sécurisé pour une commande active
app.post('/api/orders/:id/pay-token', async (req, res) => {
  try {
    const result = await db.ensureOrderPayToken(req.params.id);
    res.json({
      success: true,
      payToken: result.payToken,
      expiresAt: result.expiresAt,
      url: `/pay/${result.payToken}`
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Consulter les informations minimales d'une commande via son token (§10.4.2 - Zéro PII)
app.get('/api/pay/:token', setPaySecurityHeaders, payTokenIpLimiter, async (req, res) => {
  try {
    const info = await db.getOrderByPayToken(req.params.token);
    if (!info) {
      return res.status(404).json({ error: 'Lien invalide ou expiré' });
    }
    res.json(info);
  } catch (err) {
    res.status(404).json({ error: 'Lien invalide ou expiré' });
  }
});

// Ajouter un nouveau numéro payeur autorisé via OtherPaymentView (§10.2.2 & §10.4.3 + Rattrapage 30 min)
app.post('/api/pay/:token/payer-numbers', setPaySecurityHeaders, payTokenIpLimiter, async (req, res) => {
  try {
    if (!checkTokenRateLimit(req.params.token)) {
      return res.status(429).json({ error: 'Trop de tentatives pour ce lien de paiement. Réessayez plus tard.' });
    }

    const ipAddress = req.ip || req.socket?.remoteAddress || 'unknown';
    const { phone } = req.body || {};
    const result = await db.addOrderPayerNumberByToken(req.params.token, { phone, ipAddress });

    if (result.autoValidated && result.order) {
      if (result.highValue) {
        emitHighValueFlagged(result.order);
      } else {
        emitOrderValidated(result.order);
        try {
          await db.creditOrderPoints(result.order);
        } catch (e) {}
      }
    } else if (result.order) {
      io.to('staff:admin').emit('order:status_changed', {
        orderId: result.order.id,
        statut: result.order.statut,
        order: result.order
      });
    }

    res.json({
      success: true,
      phone: result.phone,
      reference: result.reference,
      codeReference: result.codeReference,
      amount: result.amount,
      status: result.status,
      expiresAt: result.expiresAt,
      payerNumbersCount: result.payerNumbersCount,
      maxPayerNumbers: result.maxPayerNumbers,
      autoValidated: result.autoValidated || false
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Lien invalide ou expiré' });
  }
});

// Liste des numéros payeurs autorisés d'une commande (pour le Dashboard / KDS)
app.get('/api/orders/:id/payer-numbers', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const numbers = await db.getOrderPayerNumbers(req.params.id);
    res.json({ success: true, numbers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Liste des paiements orphelins (unmatched_payments) pour le caissier (§10.9 point 6)
app.get('/api/unmatched-payments', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const payments = await db.getUnmatchedPayments();
    res.json({ success: true, payments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Associer manuellement un paiement orphelin à une commande (§10.9 point 6)
app.post('/api/unmatched-payments/:id/resolve', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const { orderId } = req.body || {};
    if (!orderId) return res.status(400).json({ error: 'Veuillez sélectionner une commande à associer' });

    const updatedOrder = await db.resolveUnmatchedPayment(req.params.id, orderId);
    emitOrderValidated(updatedOrder);
    try {
      await db.creditOrderPoints(updatedOrder);
    } catch (e) {}

    res.json({
      success: true,
      message: `Paiement associé avec succès à la commande ${orderId}`,
      order: updatedOrder
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Annulation client
app.post('/api/orders/:id/cancel', async (req, res) => {
  try {
    const order = await db.cancelOrder(req.params.id);
    emitOrderCancelled(order);
    res.json({ success: true, message: 'Commande annulée', order });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Validation manuelle (Caisse / Admin)
app.post('/api/orders/:id/validate', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const order = await db.validateOrder(req.params.id);
    emitOrderValidated(order);
    try {
      await db.creditOrderPoints(order);
    } catch (e) {}
    res.json({ success: true, message: 'Commande validée manuellement', order });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Marquer comme prête
app.post('/api/orders/:id/finish', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const order = await db.finishOrder(req.params.id);
    emitOrderReady(order);
    res.json({ success: true, message: 'Commande prête', order });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Marquer comme livrée / récupérée
app.post('/api/orders/:id/deliver', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const order = await db.deliverOrder(req.params.id);
    emitOrderDelivered(order);
    res.json({ success: true, message: 'Commande livrée / récupérée', order });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// ROUTES MONTANT ÉLEVÉ (vérification manuelle)
// ==========================================

// Approuver un paiement de montant élevé
app.post('/api/orders/:id/approve-high-value', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const order = await db.approveHighValue(req.params.id);
    emitOrderValidated(order);
    try {
      await db.creditOrderPoints(order);
    } catch (e) {}
    res.json({
      success: true,
      message: `Commande ${order.id} approuvée manuellement (montant élevé : ${order.montantTotal} FCFA)`,
      order
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Rejeter un paiement de montant élevé
app.post('/api/orders/:id/reject-high-value', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const order = await db.rejectHighValue(req.params.id);
    emitOrderCancelled(order);
    res.json({
      success: true,
      message: `Commande ${order.id} rejetée (montant élevé suspect)`,
      order
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// ROUTES JOURNAL D'AUDIT (Gérant uniquement)
// ==========================================

// Consulter les logs d'audit (gérant)
app.get('/api/audit-logs', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { eventType, result, orderId, limit, offset } = req.query;
    const logs = await db.getAuditLogs({
      eventType,
      result,
      orderId,
      limit: limit ? parseInt(limit, 10) : 100,
      offset: offset ? parseInt(offset, 10) : 0
    });
    res.json({ success: true, count: logs.length, logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Statistiques d'audit (gérant)
app.get('/api/audit-stats', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const stats = await db.getAuditStats();
    res.json({ success: true, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ==========================================
// ROUTES PROGRAMME DE FIDÉLISATION (Paramétrable par le gérant)
// ==========================================


// Inscription au programme de fidélité & Compte Client (Portail 1 après commande ou Portail 2)
app.post('/api/loyalty/register', async (req, res) => {
  try {
    const { phone, name, pin, defaultAddress, orderId } = req.body;
    const member = await db.registerLoyaltyMember({ phone, name, pin, defaultAddress, orderId });
    const token = signCustomerToken(member);
    res.status(201).json({
      success: true,
      member,
      token,
      message: 'Compte client et fidélité créé avec succès !'
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Connexion à l'espace client & fidélité (Téléphone + Code PIN à 4 chiffres)
app.post('/api/loyalty/login', async (req, res) => {
  try {
    const { phone, pin, name } = req.body;
    const result = await db.loginLoyaltyMember({ phone, pin, name });
    if (!result) {
      return res.status(404).json({ success: false, error: 'Aucun compte trouvé pour ce numéro. Créez votre compte ci-dessous.' });
    }
    if (result.needsPinSetup) {
      return res.json({
        success: false,
        needsPinSetup: true,
        member: result.member,
        message: 'Définissez un code PIN à 4 chiffres pour activer votre compte client.'
      });
    }
    const token = signCustomerToken(result.member);
    res.json({ success: true, member: result.member, token });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Profil client connecté (Compte Client = Compte Fidélité)
app.get('/api/customer/me', authenticateCustomerJwt, async (req, res) => {
  try {
    const member = await db.getLoyaltyMember(req.customer.phone);
    if (!member) {
      return res.status(404).json({ error: 'Compte client introuvable' });
    }
    res.json({ success: true, member });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mise à jour du profil client (nom, adresse par défaut, code PIN)
app.put('/api/customer/profile', authenticateCustomerJwt, async (req, res) => {
  try {
    const { name, defaultAddress, currentPin, newPin } = req.body;
    const member = await db.updateLoyaltyProfile(req.customer.phone, {
      name,
      defaultAddress,
      currentPin,
      newPin
    });
    const token = signCustomerToken(member);
    res.json({ success: true, member, token, message: 'Profil mis à jour avec succès.' });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Historique des commandes du client connecté
app.get('/api/customer/orders', authenticateCustomerJwt, async (req, res) => {
  try {
    const orders = await db.getCustomerOrders(req.customer.phone);
    res.json({ success: true, orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Obtenir la configuration actuelle du programme
app.get('/api/loyalty/settings', async (req, res) => {
  try {
    const settings = await db.getLoyaltySettings();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mettre à jour la configuration du programme (Gérant uniquement)
app.put('/api/loyalty/settings', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const updated = await db.updateLoyaltySettings(req.body);
    res.json({ success: true, message: 'Paramètres de fidélité enregistrés', settings: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Consulter le solde et statut d'un membre par téléphone
app.get('/api/loyalty/member/:phone', async (req, res) => {
  try {
    const member = await db.getLoyaltyMember(req.params.phone);
    if (!member) {
      return res.status(404).json({ error: 'Membre non trouvé' });
    }
    res.json(member);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Obtenir tous les membres (Gérant & Employé — module Fidélité)
app.get('/api/loyalty/members', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const members = await db.getAllLoyaltyMembers();
    res.json(members);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ajout manuel d'une commande / points sur la carte d'un client (Gérant uniquement)
app.post('/api/admin/loyalty/add-order', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { phone, amountFcfa, reason } = req.body || {};
    const member = await db.creditLoyaltyOrderStamp({ phone, amountFcfa, reason });
    res.json({ success: true, member });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Réinitialisation du code de sécurité (PIN) d'un client fidélité (Gérant uniquement)
app.post('/api/admin/loyalty/reset-pin', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { phone } = req.body || {};
    const member = await db.resetLoyaltyMemberPin(phone);
    await db.logAuditEvent({
      eventType: 'LOYALTY_PIN_RESET',
      ipAddress: req.ip || req.socket?.remoteAddress || 'unknown',
      rawPayload: JSON.stringify({ phone: member.phone, byUserId: req.user?.id, byUserEmail: req.user?.email }),
      result: 'SUCCESS',
      details: `Code de sécurité fidélité réinitialisé pour ${member.name} (${member.phone}) par ${req.user?.name || req.user?.email}`
    });
    res.json({ success: true, member });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Utiliser des points pour une réduction (Panier — client authentifié uniquement, anti-IDOR)
app.post('/api/loyalty/redeem', authenticateCustomerJwt, async (req, res) => {
  try {
    const { pointsToRedeem, orderId } = req.body || {};
    const result = await db.redeemPoints({
      phone: req.customer.phone,
      pointsToRedeem: Number(pointsToRedeem),
      orderId
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Ajustement manuel de points par le gérant
app.post('/api/loyalty/adjust', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { phone, name, pointsDelta, reason } = req.body;
    const member = await db.adjustMemberPoints({
      phone,
      name,
      pointsDelta: Number(pointsDelta),
      reason
    });
    res.json({ success: true, message: 'Points ajustés avec succès', member });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// CATALOGUE DE RÉCOMPENSES & ÉCHANGES (NIVEAU 1)
// ==========================================

// Catalogue public des récompenses actives (Espace client)
app.get('/api/loyalty/rewards', async (req, res) => {
  try {
    const rewards = await db.getLoyaltyRewards({ includeInactive: false });
    res.json(rewards || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Catalogue complet côté Admin (actives + désactivées)
app.get('/api/admin/loyalty/rewards', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const rewards = await db.getLoyaltyRewards({ includeInactive: true });
    res.json(rewards || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Créer une récompense (Gérant uniquement)
app.post('/api/admin/loyalty/rewards', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const reward = await db.createLoyaltyReward(req.body || {});
    res.status(201).json({ success: true, reward });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Modifier / activer / désactiver une récompense (Gérant uniquement)
app.put('/api/admin/loyalty/rewards/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const reward = await db.updateLoyaltyReward(Number(req.params.id), req.body || {});
    res.json({ success: true, reward });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Supprimer une récompense (Gérant uniquement)
app.delete('/api/admin/loyalty/rewards/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    await db.deleteLoyaltyReward(Number(req.params.id));
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Échanger une récompense contre des points (Client connecté uniquement — anti-IDOR)
app.post('/api/loyalty/rewards/:id/claim', authenticateCustomerJwt, async (req, res) => {
  try {
    const result = await db.claimRewardCoupon({
      phone: req.customer.phone,
      rewardId: Number(req.params.id)
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Liste des coupons / récompenses échangées (Admin)
app.get('/api/admin/loyalty/coupons', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const coupons = await db.getAllLoyaltyCoupons();
    res.json(coupons || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Valider un code récompense côté boutique (Gérant & Employé)
app.post('/api/admin/loyalty/coupons/validate', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const { code } = req.body || {};
    const result = await db.validateCouponCode({
      code,
      staffName: req.user?.name || req.user?.email || 'Personnel'
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


// ==========================================

// ==========================================
// ROUTES PRODUITS & CATÉGORIES DE PLATS (CRUD GÉRANCE)
// ==========================================

// Liste des catégories de plats
app.get('/api/product-categories', async (req, res) => {
  try {
    const categories = await db.getProductCategories();
    res.json({ success: true, categories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ajouter une nouvelle catégorie de plats
app.post('/api/product-categories', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { name } = req.body || {};
    const categories = await db.addProductCategory(name);
    res.status(201).json({ success: true, categories, message: 'Catégorie ajoutée avec succès !' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Modifier une catégorie de plats
app.put('/api/product-categories/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { name } = req.body || {};
    const categories = await db.updateProductCategory(req.params.id, name);
    res.json({ success: true, categories, message: 'Catégorie modifiée avec succès !' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Supprimer une catégorie de plats
app.delete('/api/product-categories/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const categories = await db.deleteProductCategory(req.params.id);
    res.json({ success: true, categories, message: 'Catégorie supprimée' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Liste des sous-catégories de plats (optionnellement filtrées par ?category=...)
app.get('/api/product-subcategories', async (req, res) => {
  try {
    const category = req.query.category ? String(req.query.category) : null;
    const subcategories = await db.getProductSubcategories(category);
    res.json({ success: true, subcategories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ajouter une nouvelle sous-catégorie pour une catégorie de plats
app.post('/api/product-subcategories', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { category_name, name, theme, image } = req.body || {};
    const subcategories = await db.addProductSubcategory(category_name, name, theme, image);
    res.status(201).json({ success: true, subcategories, message: 'Sous-catégorie ajoutée avec succès !' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Modifier une sous-catégorie de plats
app.put('/api/product-subcategories/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { category_name, name, theme, image } = req.body || {};
    const subcategories = await db.updateProductSubcategory(req.params.id, { category_name, name, theme, image });
    res.json({ success: true, subcategories, message: 'Sous-catégorie modifiée avec succès !' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Supprimer une sous-catégorie de plats
app.delete('/api/product-subcategories/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const subcategories = await db.deleteProductSubcategory(req.params.id);
    res.json({ success: true, subcategories, message: 'Sous-catégorie supprimée' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Liste des plats (avec filtre disponible)
app.get('/api/products', async (req, res) => {
  try {
    const onlyAvailable = req.query.available === 'true';
    const products = await db.getAllProducts({ onlyAvailable });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Détail d'un plat
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await db.getProductById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Plat introuvable' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ajouter un nouveau plat
app.post('/api/products', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const product = await db.createProduct(req.body);
    res.status(201).json({ success: true, product, message: 'Plat ajouté au menu avec succès !' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Modifier un plat existant (Gérant uniquement)
app.put('/api/products/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const product = await db.updateProduct(req.params.id, req.body);
    res.json({ success: true, product, message: 'Plat mis à jour avec succès !' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Masquer ou activer un plat uniquement (Gérant & Employé)
app.patch('/api/products/:id/availability', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const isAvailable = Boolean(req.body?.is_available);
    const product = await db.updateProduct(req.params.id, { is_available: isAvailable });
    res.json({
      success: true,
      product,
      message: isAvailable ? 'Plat activé avec succès' : 'Plat masqué avec succès'
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Supprimer un plat
app.delete('/api/products/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const result = await db.deleteProduct(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// ROUTES STATISTIQUES ADMINISTRATEUR
// ==========================================


// ==========================================
// AUTHENTIFICATION FORTE (EMAIL + PASSWORD + JWT)
// ==========================================

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Adresse email et mot de passe requis' });
    }

    const user = await db.getAdminUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Identifiants invalides (email ou mot de passe incorrect)' });
    }

    if (user.status === 'blocked') {
      return res.status(403).json({ error: 'Ce compte a été bloqué par la direction. Veuillez contacter le gérant.' });
    }

    const passwordValid = bcrypt.compareSync(password, user.password_hash);
    if (!passwordValid) {
      return res.status(401).json({ error: 'Identifiants invalides (email ou mot de passe incorrect)' });
    }

    // Mise à jour de la dernière connexion
    await db.updateAdminUserLastLogin(user.id);

    // Signature du token JWT valide 4 heures
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      JWT_SECRET,
      { expiresIn: '4h' }
    );

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status
    };

    console.log(`🔐 [Auth] Connexion réussie pour ${safeUser.email} (Rôle: ${safeUser.role})`);
    res.json({
      success: true,
      token,
      user: safeUser,
      expiresIn: '4h'
    });
  } catch (err) {
    console.error('Erreur login:', err);
    res.status(500).json({ error: 'Erreur lors de la tentative de connexion' });
  }
});

app.get('/api/auth/me', authenticateJwt, (req, res) => {
  res.json({ success: true, user: req.user });
});

app.put('/api/auth/me', authenticateJwt, async (req, res) => {
  try {
    const { currentPassword, name, email, newPassword } = req.body || {};
    const updatedUser = await db.updateAdminUserCredentials(req.user.id, {
      currentPassword,
      name,
      email,
      newPassword
    });

    const token = jwt.sign(
      { id: updatedUser.id, email: updatedUser.email, name: updatedUser.name, role: updatedUser.role },
      JWT_SECRET,
      { expiresIn: '4h' }
    );

    res.json({
      success: true,
      token,
      user: updatedUser,
      message: 'Vos identifiants ont été mis à jour avec succès'
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// GESTION DU PERSONNEL & ÉQUIPE (RÉSERVÉ GÉRANT)
// ==========================================

app.get('/api/admin/users', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const users = await db.getAllAdminUsers();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/users', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const newUser = await db.createAdminUser({ name, email, password, role });
    res.json({ success: true, user: newUser, message: 'Membre d\'équipe créé avec succès' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/admin/users/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { name, email, role, password } = req.body;
    const updated = await db.updateAdminUser(Number(req.params.id), { name, email, role, password });
    res.json({ success: true, user: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/admin/users/:id/status', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { status } = req.body;
    const updated = await db.updateAdminUserStatus(Number(req.params.id), status);
    res.json({ success: true, user: updated, message: `Statut du compte mis à jour (${status})` });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/admin/users/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    await db.deleteAdminUser(Number(req.params.id));
    res.json({ success: true, message: 'Compte supprimé définitivement' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/admin/detailed-stats', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const stats = await db.getAdminDetailedStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ROUTES AUTHENTIFICATION PAR CODE PIN & EMPLOYÉS
// ==========================================

// Vérification du code PIN (Connexion Admin / Personnel)
app.post('/api/auth/pin', async (req, res) => {
  try {
    const { pin } = req.body;
    if (!pin) {
      return res.status(400).json({ success: false, error: 'Code PIN requis' });
    }

    const employee = await db.verifyStaffPin(pin);
    if (!employee) {
      return res.status(401).json({ success: false, error: 'Code PIN invalide' });
    }

    console.log(`🔓 [Auth PIN] Connexion réussie : ${employee.name} (Rôle: ${employee.role})`);
    res.json({ success: true, employee });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Liste des employés (Gérant uniquement)
app.get('/api/employees', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const employees = await db.getAllEmployees();
    res.json(employees);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ajouter un employé (Gérant uniquement)
app.post('/api/employees', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { name, pin, role } = req.body;
    const employee = await db.addEmployee({ name, pin, role });
    res.status(201).json({ success: true, employee });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Supprimer un employé (Gérant uniquement)
app.delete('/api/employees/:id', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const result = await db.deleteEmployee(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Enregistrer manuellement une visite client en caisse (Gérant & Employé)
app.post('/api/loyalty/record-visit', authenticateJwt, requireRole(['gerant', 'employe']), async (req, res) => {
  try {
    const { phone, name, staffName } = req.body;
    const member = await db.recordClientVisit({ phone, name, staffName });
    res.json({ success: true, message: 'Visite enregistrée (+5 points)', member });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


// ==========================================

// ==========================================

// ==========================================
// CONFIGURATION DE LA LIVRAISON AU KILOMÈTRE
// ==========================================
app.get('/api/delivery/settings', async (req, res) => {
  try {
    const settings = await db.getDeliverySettings();
    res.json({
      success: true,
      ...settings
    });
  } catch (err) {
    console.error('Erreur lecture paramètres livraison:', err);
    res.status(500).json({ success: false, error: 'Erreur serveur paramètres livraison' });
  }
});

app.put('/api/delivery/settings', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { price_per_km, min_fee, free_threshold, origin_lat, origin_lng, origin_address, is_active, neighborhoods } = req.body;
    const updated = await db.updateDeliverySettings({
      price_per_km,
      min_fee,
      free_threshold,
      origin_lat,
      origin_lng,
      origin_address,
      is_active,
      neighborhoods
    });
    res.json({
      success: true,
      settings: updated,
      message: 'Paramètres de livraison mis à jour avec succès'
    });
  } catch (err) {
    console.error('Erreur mise à jour livraison:', err);
    res.status(500).json({ success: false, error: err.message || 'Erreur mise à jour livraison' });
  }
});

app.post('/api/delivery/calculate', async (req, res) => {
  try {
    const { customerLat, customerLng, totalCartAmount, manualDistanceKm } = req.body;
    const result = await db.calculateDeliveryFee({
      customerLat,
      customerLng,
      totalCartAmount: Number(totalCartAmount) || 0,
      manualDistanceKm
    });
    res.json(result);
  } catch (err) {
    console.error('Erreur calcul livraison:', err);
    res.status(500).json({ success: false, error: 'Erreur calcul frais livraison' });
  }
});

// BANDEAU D'ANNONCE / PROMOTIONS DÉFILANT
// ==========================================
app.get('/api/announcement', async (req, res) => {
  try {
    const banner = await db.getAnnouncementBanner();
    const now = new Date();
    let isVisible = Boolean(banner.is_active);

    if (isVisible && !banner.is_permanent) {
      if (banner.start_date && new Date(banner.start_date) > now) {
        isVisible = false;
      }
      if (banner.end_date && new Date(banner.end_date) < now) {
        isVisible = false;
      }
    }

    res.json({
      success: true,
      ...banner,
      is_permanent: Boolean(banner.is_permanent),
      is_active: Boolean(banner.is_active),
      is_currently_visible: isVisible
    });
  } catch (err) {
    console.error('Erreur lecture bandeau :', err);
    res.status(500).json({ error: 'Erreur lors de la récupération du bandeau' });
  }
});

app.put('/api/announcement', authenticateJwt, requireRole(['gerant']), async (req, res) => {
  try {
    const { message, is_permanent, start_date, end_date, text_color, bg_color, is_active } = req.body;
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Le message du bandeau est obligatoire' });
    }

    const updated = await db.updateAnnouncementBanner({
      message: message.trim(),
      is_permanent: is_permanent !== undefined ? Boolean(is_permanent) : true,
      start_date: start_date || '',
      end_date: end_date || '',
      text_color: text_color || '#FFFFFF',
      bg_color: bg_color || '#3B0764',
      is_active: is_active !== undefined ? Boolean(is_active) : true
    });

    res.json({
      success: true,
      banner: {
        ...updated,
        is_permanent: Boolean(updated.is_permanent),
        is_active: Boolean(updated.is_active)
      },
      message: 'Bandeau promotionnel mis à jour avec succès !'
    });
  } catch (err) {
    console.error('Erreur mise à jour bandeau :', err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour du bandeau' });
  }
});

// ==========================================
// CLOUDINARY — UPLOAD DIRECT SIGNÉ (OBJECT STORAGE + CDN)
// ==========================================

function getCloudinaryConfig() {
  let cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  let apiKey = String(process.env.CLOUDINARY_API_KEY || '').trim();
  let apiSecret = String(process.env.CLOUDINARY_API_SECRET || '').trim();

  const rawUrl = String(process.env.CLOUDINARY_URL || '').trim();
  if ((!cloudName || !apiKey || !apiSecret) && rawUrl.startsWith('cloudinary://')) {
    try {
      const parsed = new URL(rawUrl);
      cloudName = cloudName || parsed.hostname || '';
      apiKey = apiKey || decodeURIComponent(parsed.username || '');
      apiSecret = apiSecret || decodeURIComponent(parsed.password || '');
    } catch {}
  }

  const baseFolder = String(process.env.CLOUDINARY_FOLDER || 'le-ci').trim().replace(/^\/+|\/+$/g, '') || 'le-ci';
  return {
    configured: Boolean(cloudName && apiKey && apiSecret),
    cloudName,
    apiKey,
    apiSecret,
    baseFolder
  };
}

function buildCloudinarySignaturePayload(subfolder, extraParams = {}) {
  const cfg = getCloudinaryConfig();
  if (!cfg.configured) {
    return { configured: false };
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `${cfg.baseFolder}/${subfolder}`;
  const signedParams = {
    folder,
    ...extraParams,
    timestamp
  };
  const paramString = Object.keys(signedParams)
    .filter((k) => signedParams[k] !== undefined && signedParams[k] !== null && signedParams[k] !== '')
    .sort()
    .map((k) => `${k}=${signedParams[k]}`)
    .join('&');
  const signature = crypto.createHash('sha1').update(`${paramString}${cfg.apiSecret}`).digest('hex');

  return {
    configured: true,
    cloudName: cfg.cloudName,
    apiKey: cfg.apiKey,
    timestamp,
    signature,
    folder,
    ...(extraParams.tags ? { tags: extraParams.tags } : {}),
    uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`
  };
}

app.get('/api/uploads/status', (req, res) => {
  const cfg = getCloudinaryConfig();
  res.json({
    configured: cfg.configured,
    provider: cfg.configured ? 'cloudinary' : 'local_fallback'
  });
});

// Signature upload pour le Dashboard Gérant (catalogue produits)
app.post('/api/admin/uploads/sign', authenticateJwt, requireRole(['gerant']), (req, res) => {
  try {
    res.json(buildCloudinarySignaturePayload('products'));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Signature upload publique pour les clients (gâteaux sur mesure / inspirations)
app.post('/api/uploads/sign-client', (req, res) => {
  try {
    res.json(buildCloudinarySignaturePayload('custom-orders', { tags: 'client_order' }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DISTRIBUTION DU FRONTEND (SPA VITE/REACT) EN PRODUCTION
// ==========================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

if (fs.existsSync(distPath)) {
  console.log('📦 [Static] Distribution du build frontend depuis :', distPath);
  app.use(express.static(distPath, {
    setHeaders: (res, filePath) => {
      // Les assets hachés peuvent être mis en cache, mais jamais index.html
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    }
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  console.warn('⚠️ [Static] Dossier dist introuvable ! Exécutez npm run build.');
}

const isTest = process.env.NODE_ENV === 'test' || Boolean(process.argv[1] && process.argv[1].includes('test'));
if (!isTest) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 [Les Douceurs de Lê Ci] Serveur de paiement démarré sur http://localhost:${PORT}`);
    console.log(`🛡️ [Sécurité] Rate limiting actif — Webhooks: 30 req/min, API: 100 req/min`);
    console.log(`📋 [Audit] Journal d'audit actif — GET /api/audit-logs pour consulter`);
  });
}

export { app, server, io };
