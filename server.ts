import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import os from 'os';
import crypto from 'crypto';
import {
  MenuItem,
  RestaurantOrder,
  CustomerLoyalty,
  CustomerProfile,
  StaffRole,
  ServiceRequest,
  OrderItem,
  PaymentMethod,
  CategoryId,
  ScannedMenuDraft,
} from './src/types/restaurant';
import { STAFF_USERS, RESTAURANT_INFO } from './src/data/seedData';
import {
  initDatabase,
  dbGetOrders,
  dbSaveOrder,
  dbGetMenuItems,
  dbAddMenuItem,
  dbUpdateMenuItem,
  dbDeleteMenuItem,
  dbToggleMenuItemAvailability,
  dbGetLoyaltyAccounts,
  dbSaveLoyaltyAccount,
  dbGetServiceRequests,
  dbSaveServiceRequest,
  dbResolveServiceRequest,
  dbResetDemo,
  dbGetDiagnostics,
  dbGetCustomerByPhone,
  dbGetCustomerByDeviceId,
  dbUpsertCustomer,
  dbGetAllCustomers,
} from './src/db/database';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));

// Standard Security Headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Health check endpoint
app.get(['/healthz', '/api/health'], (_req: Request, res: Response) => {
  res.status(200).json({ status: 'healthy', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

// ==========================================
// Validation & Sanitization Helpers
// ==========================================
function sanitizeText(str: any, maxLen: number = 250): string {
  if (!str || typeof str !== 'string') return '';
  return str.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function normalizePhone(raw: any): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length < 10 || digitsOnly.length > 15) return '';

  if (cleaned.startsWith('+')) {
    if (cleaned.startsWith('+91') && digitsOnly.length === 12) {
      const local = digitsOnly.slice(2);
      return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
    }
    return `+${digitsOnly}`;
  }
  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    const local = digitsOnly.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  const withoutZero = digitsOnly.replace(/^0+/, '');
  if (withoutZero.length === 10) {
    return `+91 ${withoutZero.slice(0, 5)} ${withoutZero.slice(5)}`;
  }
  return `+${digitsOnly}`;
}

function isValidEmail(email: string): boolean {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 100;
}

function isValidImageUrlOrData(img: any): boolean {
  if (!img || typeof img !== 'string') return false;
  const trimmed = img.trim();
  if (/^https?:\/\/.+/i.test(trimmed) && trimmed.length <= 1000) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= 2_500_000) {
    return true;
  }
  return false;
}

const DEFAULT_CATEGORY_IMAGES: Record<CategoryId, string> = {
  starters: 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=500&auto=format&fit=crop&q=80',
  mains: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=80',
  breads: 'https://images.unsplash.com/photo-1626074353765-517a681e40be?w=500&auto=format&fit=crop&q=80',
  beverages: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=500&auto=format&fit=crop&q=80',
  desserts: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=500&auto=format&fit=crop&q=80',
};

// ==========================================
// Security & Session Store (Server-Only Secrets)
// ==========================================
interface StaffSession {
  staffId: string;
  role: StaffRole;
  name: string;
  token: string;
  createdAt: number;
  expiresAt: number;
}
const staffSessions = new Map<string, StaffSession>();

function getServerRolePin(role: StaffRole): string {
  switch (role) {
    case 'waiter':
      return process.env.STAFF_WAITER_PIN || '1111';
    case 'kitchen':
      return process.env.STAFF_KITCHEN_PIN || '2222';
    case 'cashier':
      return process.env.STAFF_CASHIER_PIN || '3333';
    case 'manager':
      return process.env.STAFF_ADMIN_PIN || '4444';
  }
}

function timingSafeMatch(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    // Perform dummy comparison to avoid length timing leaks
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function createStaffToken(user: { id: string; role: StaffRole; name: string }, rememberDevice: boolean): string {
  const token = `st_${crypto.randomBytes(24).toString('hex')}`;
  const ttlMs = rememberDevice ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  staffSessions.set(token, {
    staffId: user.id,
    role: user.role,
    name: user.name,
    token,
    createdAt: Date.now(),
    expiresAt: Date.now() + ttlMs,
  });
  return token;
}

function getValidStaffSession(rawToken: string | null | undefined): StaffSession | null {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const clean = rawToken.replace(/^Bearer\s+/i, '').trim();
  const session = staffSessions.get(clean);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    staffSessions.delete(clean);
    return null;
  }
  return session;
}

function extractStaffSession(req: Request): StaffSession | null {
  const rawHeader = req.headers['authorization'] || req.headers['x-staff-token'];
  if (typeof rawHeader !== 'string') return null;
  return getValidStaffSession(rawHeader);
}

// Rate limiters
const orderSubmissionTimestamps = new Map<string, number[]>();
function isSpammingOrders(clientIp: string): boolean {
  const now = Date.now();
  const timestamps = (orderSubmissionTimestamps.get(clientIp) || []).filter(t => now - t < 60000);
  if (timestamps.length >= 8) return true;
  timestamps.push(now);
  orderSubmissionTimestamps.set(clientIp, timestamps);
  return false;
}

const loginAttemptTimestamps = new Map<string, number[]>();
function isRateLimitedLogin(clientIp: string): boolean {
  const now = Date.now();
  const timestamps = (loginAttemptTimestamps.get(clientIp) || []).filter(t => now - t < 5 * 60 * 1000);
  if (timestamps.length >= 15) return true;
  timestamps.push(now);
  loginAttemptTimestamps.set(clientIp, timestamps);
  return false;
}

const recallAttemptTimestamps = new Map<string, number[]>();
function isRateLimitedRecall(clientIp: string): boolean {
  const now = Date.now();
  const timestamps = (recallAttemptTimestamps.get(clientIp) || []).filter(t => now - t < 5 * 60 * 1000);
  if (timestamps.length >= 25) return true;
  timestamps.push(now);
  recallAttemptTimestamps.set(clientIp, timestamps);
  return false;
}

// Strict Staff Authorization Middleware (no unauthenticated bypass)
function requireStaffAuth(allowedRoles?: StaffRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const session = extractStaffSession(req);
    if (!session) {
      return res.status(401).json({ error: 'Staff authentication required' });
    }

    if (allowedRoles && !allowedRoles.includes(session.role) && session.role !== 'manager') {
      return res.status(403).json({ error: 'Insufficient permissions for this operation' });
    }

    (req as any).staff = session;
    next();
  };
}

// Privacy Helper: Strip guest phone numbers & emails when returning orders to non-staff clients
function sanitizeOrderForPublic(order: RestaurantOrder): RestaurantOrder {
  const firstName = (order.customerName || 'Guest').split(' ')[0];
  return {
    ...order,
    customerPhone: '',
    customerEmail: undefined,
    customerName: firstName,
  };
}

// ==========================================
// Real-Time Server-Sent Events (SSE) Engine
// ==========================================
type SseClient = { id: number; res: Response; isStaff: boolean };
const sseClients: SseClient[] = [];
let nextClientId = 1;

function broadcastSse(eventType: string, data: any) {
  for (let i = sseClients.length - 1; i >= 0; i--) {
    const client = sseClients[i];
    if (eventType === 'loyalty_updated' && !client.isStaff) {
      // Never broadcast loyalty directory with phone numbers to public guest connections
      continue;
    }

    let outbound = data;
    if (!client.isStaff && eventType === 'orders_updated' && data?.orders) {
      outbound = {
        ...data,
        orders: (data.orders as RestaurantOrder[]).map(sanitizeOrderForPublic),
        newOrder: data.newOrder ? sanitizeOrderForPublic(data.newOrder) : undefined,
        updatedOrder: data.updatedOrder ? sanitizeOrderForPublic(data.updatedOrder) : undefined,
      };
    }

    const payload = `event: ${eventType}\ndata: ${JSON.stringify(outbound)}\n\n`;
    try {
      client.res.write(payload);
    } catch {
      sseClients.splice(i, 1);
    }
  }
}

// SSE Connection Endpoint
app.get('/api/events', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });

  const staffToken = typeof req.query.staffToken === 'string' ? req.query.staffToken : undefined;
  const isStaff = Boolean(getValidStaffSession(staffToken));

  const clientId = nextClientId++;
  const clientObj: SseClient = { id: clientId, res, isStaff };
  sseClients.push(clientObj);

  res.write(`event: connected\ndata: ${JSON.stringify({ clientId, timestamp: new Date().toISOString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    const index = sseClients.findIndex(c => c.id === clientId);
    if (index !== -1) {
      sseClients.splice(index, 1);
    }
  });
});

// ==========================================
// REST API: Bootstrap State (Privacy-Scoped)
// ==========================================
app.get('/api/bootstrap', async (req: Request, res: Response) => {
  const staffSession = extractStaffSession(req);
  const orders = await dbGetOrders();
  const menuItems = await dbGetMenuItems();
  const serviceRequests = await dbGetServiceRequests();

  if (staffSession) {
    const loyaltyAccounts = await dbGetLoyaltyAccounts();
    const customers = await dbGetAllCustomers();
    return res.json({
      orders,
      menuItems,
      serviceRequests,
      loyaltyAccounts,
      customers,
      restaurantInfo: RESTAURANT_INFO,
    });
  }

  // Public guest view: never expose other guests' phone numbers, emails, or loyalty directory
  const publicOrders = orders.map(sanitizeOrderForPublic);
  const deviceId = typeof req.headers['x-device-id'] === 'string' ? req.headers['x-device-id'].trim() : '';

  let rememberedCustomer: { phone: string; name: string; email?: string } | null = null;
  let rememberedLoyalty: CustomerLoyalty | null = null;

  if (deviceId && deviceId.length >= 10) {
    const profile = await dbGetCustomerByDeviceId(deviceId);
    if (profile) {
      rememberedCustomer = {
        phone: profile.phone,
        name: profile.name,
        email: profile.email,
      };
      const allLoyalty = await dbGetLoyaltyAccounts();
      rememberedLoyalty = allLoyalty[profile.phone] || {
        phone: profile.phone,
        stampsCount: 0,
        threshold: RESTAURANT_INFO.stampTarget,
        rewardTitle: RESTAURANT_INFO.stampReward,
        history: [],
      };
    }
  }

  return res.json({
    orders: publicOrders,
    menuItems,
    serviceRequests: serviceRequests.filter(s => s.status === 'pending').map(s => ({ ...s })),
    loyaltyAccounts: rememberedLoyalty && rememberedCustomer ? { [rememberedCustomer.phone]: rememberedLoyalty } : {},
    rememberedCustomer,
    restaurantInfo: RESTAURANT_INFO,
  });
});

// ==========================================
// REST API: Customer Device & Phone Recall
// ==========================================
app.post('/api/customers/recall', async (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimitedRecall(clientIp)) {
    return res.status(429).json({ error: 'Too many lookup requests. Please wait a moment.' });
  }

  const rawPhone = typeof req.body.phone === 'string' ? req.body.phone : '';
  const deviceId = typeof req.body.deviceId === 'string' ? sanitizeText(req.body.deviceId, 80) : '';
  const tableNumber = typeof req.body.tableNumber === 'string' ? sanitizeText(req.body.tableNumber, 4).padStart(2, '0') : undefined;
  const rememberDevice = Boolean(req.body.rememberDevice);

  let profile: CustomerProfile | null = null;

  if (rawPhone) {
    const normalized = normalizePhone(rawPhone);
    if (!normalized) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    profile = await dbGetCustomerByPhone(normalized);
  } else if (deviceId && deviceId.length >= 10) {
    profile = await dbGetCustomerByDeviceId(deviceId);
  }

  if (!profile) {
    return res.json({ found: false });
  }

  if (rememberDevice && deviceId && !profile.deviceIds.includes(deviceId)) {
    profile = {
      ...profile,
      deviceIds: [deviceId, ...profile.deviceIds].slice(0, 5),
      lastTable: tableNumber || profile.lastTable,
      lastSeenAt: new Date().toISOString(),
    };
    await dbUpsertCustomer(profile);
  }

  const loyaltyAccounts = await dbGetLoyaltyAccounts();
  const loyalty = loyaltyAccounts[profile.phone] || {
    phone: profile.phone,
    stampsCount: 0,
    threshold: RESTAURANT_INFO.stampTarget,
    rewardTitle: RESTAURANT_INFO.stampReward,
    history: [],
  };

  return res.json({
    found: true,
    profile: {
      phone: profile.phone,
      name: profile.name,
      email: profile.email || '',
    },
    loyalty,
  });
});

app.post('/api/customers/checkin', async (req: Request, res: Response) => {
  const rawPhone = typeof req.body.phone === 'string' ? req.body.phone : '';
  const rawName = typeof req.body.name === 'string' ? req.body.name : '';
  const rawEmail = typeof req.body.email === 'string' ? req.body.email : '';
  const deviceId = typeof req.body.deviceId === 'string' ? sanitizeText(req.body.deviceId, 80) : '';
  const rememberDevice = Boolean(req.body.rememberDevice);
  const tableNumber = sanitizeText(String(req.body.tableNumber || '01'), 4).padStart(2, '0');

  const phone = normalizePhone(rawPhone);
  if (!phone) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }

  const name = sanitizeText(rawName, 50);
  if (name.length < 2 || /^\d+$/.test(name)) {
    return res.status(400).json({ error: 'Please enter your full name (2-50 characters).' });
  }

  const email = sanitizeText(rawEmail, 100);
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const existing = await dbGetCustomerByPhone(phone);
  let deviceIds = existing?.deviceIds || [];
  if (deviceId && deviceId.length >= 10) {
    if (rememberDevice) {
      deviceIds = [deviceId, ...deviceIds.filter(d => d !== deviceId)].slice(0, 5);
    } else {
      deviceIds = deviceIds.filter(d => d !== deviceId);
    }
  }

  const savedProfile = await dbUpsertCustomer({
    phone,
    name,
    email: email || existing?.email || '',
    deviceIds,
    lastTable: tableNumber,
    lastSeenAt: new Date().toISOString(),
  });

  const loyaltyAccounts = await dbGetLoyaltyAccounts();
  const loyalty = loyaltyAccounts[phone] || {
    phone,
    stampsCount: 0,
    threshold: RESTAURANT_INFO.stampTarget,
    rewardTitle: RESTAURANT_INFO.stampReward,
    history: [],
  };

  return res.json({
    profile: {
      phone: savedProfile.phone,
      name: savedProfile.name,
      email: savedProfile.email || '',
    },
    loyalty,
  });
});

// ==========================================
// REST API: Order Management
// ==========================================
app.post('/api/orders', async (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isSpammingOrders(clientIp)) {
    return res.status(429).json({ error: 'Order submission rate limit exceeded. Please wait a moment.' });
  }

  const { tableNumber, customerPhone, customerName, customerEmail, items, notes } = req.body;

  if (!tableNumber || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Missing required order details' });
  }

  const normalizedPhone = normalizePhone(customerPhone);
  if (!normalizedPhone) {
    return res.status(400).json({ error: 'A valid customer phone number is required to place an order.' });
  }

  const currentMenuItems = await dbGetMenuItems();
  const currentOrders = await dbGetOrders();

  let calculatedSubtotalPaise = 0;
  const validatedItems: OrderItem[] = [];

  for (const rawItem of items) {
    const menuItem = currentMenuItems.find(m => m.id === rawItem.itemId);
    if (!menuItem) {
      return res.status(400).json({ error: `Dish not found on menu: ${rawItem.name || rawItem.itemId}` });
    }

    if (!menuItem.isAvailable) {
      return res.status(400).json({
        error: `"${menuItem.name}" is currently sold out. Please remove it from your order.`,
      });
    }

    let lineUnitPricePaise = menuItem.pricePaise;

    if (rawItem.selectedPortion && menuItem.portionOptions) {
      const portion = menuItem.portionOptions.find(p => p.name === rawItem.selectedPortion);
      if (portion) {
        lineUnitPricePaise += portion.priceDeltaPaise;
      }
    }

    const validatedAddOns: string[] = [];
    if (Array.isArray(rawItem.selectedAddOns) && menuItem.addOns) {
      for (const addOnName of rawItem.selectedAddOns) {
        const matchedAddOn = menuItem.addOns.find(a => a.name === addOnName);
        if (matchedAddOn) {
          lineUnitPricePaise += matchedAddOn.pricePaise;
          validatedAddOns.push(matchedAddOn.name);
        }
      }
    }

    const quantity = Math.max(1, Math.min(20, Math.floor(Number(rawItem.quantity) || 1)));
    const lineTotalPaise = lineUnitPricePaise * quantity;
    calculatedSubtotalPaise += lineTotalPaise;

    validatedItems.push({
      itemId: menuItem.id,
      name: menuItem.name,
      quantity,
      itemPricePaise: lineUnitPricePaise,
      totalPricePaise: lineTotalPaise,
      selectedPortion: rawItem.selectedPortion,
      selectedAddOns: validatedAddOns,
      notes: sanitizeText(rawItem.notes || ''),
    });
  }

  const taxPaise = Math.round(calculatedSubtotalPaise * RESTAURANT_INFO.gstRate);
  const totalPaise = calculatedSubtotalPaise + taxPaise;

  const orderNumber = `R${1040 + currentOrders.length + 1}`;
  const cleanTable = sanitizeText(String(tableNumber), 4).padStart(2, '0');
  const cleanName = sanitizeText(String(customerName || 'Guest Diner'), 50);
  const cleanEmail = sanitizeText(String(customerEmail || ''), 100);
  const cleanGeneralNotes = sanitizeText(notes || '', 180);

  const newOrder: RestaurantOrder = {
    id: orderNumber,
    tableNumber: cleanTable,
    customerPhone: normalizedPhone,
    customerName: cleanName,
    customerEmail: cleanEmail,
    items: validatedItems.map(item => ({
      ...item,
      notes: cleanGeneralNotes
        ? `${item.notes ? item.notes + ' | ' : ''}${cleanGeneralNotes}`
        : item.notes,
    })),
    subtotalPaise: calculatedSubtotalPaise,
    taxPaise,
    totalPaise,
    orderStatus: 'WAITING_FOR_WAITER',
    paymentStatus: 'UNPAID',
    createdAt: new Date().toISOString(),
    stampAwarded: false,
  };

  await dbSaveOrder(newOrder);
  const updatedOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: updatedOrders, newOrder });

  return res.status(201).json(sanitizeOrderForPublic(newOrder));
});

// Waiter confirms order
app.patch('/api/orders/:id/confirm', requireStaffAuth(['waiter', 'manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const staff = (req as any).staff;

  const orders = await dbGetOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) return res.status(404).json({ error: 'Order not found' });

  const updatedOrder: RestaurantOrder = {
    ...orders[index],
    orderStatus: 'CONFIRMED',
    waiterAction: {
      staffId: staff.staffId,
      staffName: staff.name,
      confirmedAt: new Date().toISOString(),
    },
  };

  await dbSaveOrder(updatedOrder);
  const updatedOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: updatedOrders, updatedOrder });
  return res.json(updatedOrder);
});

// Waiter rejects order
app.patch('/api/orders/:id/reject', requireStaffAuth(['waiter', 'manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const staff = (req as any).staff;
  const reason = sanitizeText(req.body.reason || 'Floor verification failed', 150);

  const orders = await dbGetOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) return res.status(404).json({ error: 'Order not found' });

  const updatedOrder: RestaurantOrder = {
    ...orders[index],
    orderStatus: 'REJECTED',
    waiterAction: {
      staffId: staff.staffId,
      staffName: staff.name,
      confirmedAt: new Date().toISOString(),
      rejectionReason: reason,
    },
  };

  await dbSaveOrder(updatedOrder);
  const updatedOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: updatedOrders, updatedOrder });
  return res.json(updatedOrder);
});

// Kitchen starts cooking
app.patch('/api/orders/:id/prep', requireStaffAuth(['kitchen', 'manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const orders = await dbGetOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) return res.status(404).json({ error: 'Order not found' });

  const updatedOrder: RestaurantOrder = {
    ...orders[index],
    orderStatus: 'PREPARING',
    kitchenAction: {
      ...orders[index].kitchenAction,
      startedAt: new Date().toISOString(),
    },
  };

  await dbSaveOrder(updatedOrder);
  const updatedOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: updatedOrders, updatedOrder });
  return res.json(updatedOrder);
});

// Kitchen marks ready on pass
app.patch('/api/orders/:id/ready', requireStaffAuth(['kitchen', 'manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const orders = await dbGetOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) return res.status(404).json({ error: 'Order not found' });

  const updatedOrder: RestaurantOrder = {
    ...orders[index],
    orderStatus: 'READY',
    kitchenAction: {
      ...orders[index].kitchenAction,
      readyAt: new Date().toISOString(),
    },
  };

  await dbSaveOrder(updatedOrder);
  const updatedOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: updatedOrders, updatedOrder });
  return res.json(updatedOrder);
});

// Staff marks served to table
app.patch('/api/orders/:id/serve', requireStaffAuth(['waiter', 'kitchen', 'manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const orders = await dbGetOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) return res.status(404).json({ error: 'Order not found' });

  const updatedOrder: RestaurantOrder = {
    ...orders[index],
    orderStatus: 'SERVED',
  };

  await dbSaveOrder(updatedOrder);
  const updatedOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: updatedOrders, updatedOrder });
  return res.json(updatedOrder);
});

// Cashier records settlement & awards loyalty
app.post('/api/orders/:id/pay', requireStaffAuth(['cashier', 'manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const staff = (req as any).staff;
  const { method } = req.body;
  if (!['CASH', 'UPI', 'CARD'].includes(method)) {
    return res.status(400).json({ error: 'Invalid payment method' });
  }

  const orders = await dbGetOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) return res.status(404).json({ error: 'Order not found' });

  const order = orders[index];
  const isEligibleForStamp = order.totalPaise >= RESTAURANT_INFO.stampMinSpendPaise && !order.stampAwarded;

  const updatedOrder: RestaurantOrder = {
    ...order,
    paymentStatus: 'PAID',
    paymentMethod: method as PaymentMethod,
    cashierAction: {
      cashierId: staff.staffId,
      cashierName: staff.name,
      paidAt: new Date().toISOString(),
      tenderMethod: method as PaymentMethod,
    },
    stampAwarded: isEligibleForStamp ? true : order.stampAwarded,
  };

  await dbSaveOrder(updatedOrder);

  let loyaltyResult = null;
  if (isEligibleForStamp && order.customerPhone) {
    const accounts = await dbGetLoyaltyAccounts();
    const existing = accounts[order.customerPhone] || {
      phone: order.customerPhone,
      stampsCount: 0,
      threshold: RESTAURANT_INFO.stampTarget,
      rewardTitle: RESTAURANT_INFO.stampReward,
      history: [],
    };

    const updatedAccount: CustomerLoyalty = {
      ...existing,
      stampsCount: existing.stampsCount + 1,
      history: [
        {
          orderId: order.id,
          date: new Date().toISOString().split('T')[0],
          stampsDelta: 1,
          note: `Settled Bill at Table ${order.tableNumber} (₹${(order.totalPaise / 100).toFixed(0)})`,
        },
        ...existing.history,
      ],
    };

    await dbSaveLoyaltyAccount(updatedAccount);
    loyaltyResult = updatedAccount;
    const allAccounts = await dbGetLoyaltyAccounts();
    broadcastSse('loyalty_updated', { accounts: allAccounts });
  }

  const allOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: allOrders, updatedOrder });
  return res.json({ order: updatedOrder, loyalty: loyaltyResult });
});

// Customer review submission
app.post('/api/orders/:id/review', async (req: Request, res: Response) => {
  const { id } = req.params;
  const rating = Math.max(1, Math.min(5, Math.floor(Number(req.body.rating) || 5)));
  const comment = sanitizeText(req.body.comment || '', 500);
  if (!comment) return res.status(400).json({ error: 'Please write a short review message.' });

  const orders = await dbGetOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index === -1) return res.status(404).json({ error: 'Order not found' });

  const updatedOrder: RestaurantOrder = {
    ...orders[index],
    review: {
      rating,
      comment,
      createdAt: new Date().toISOString(),
    },
  };

  await dbSaveOrder(updatedOrder);
  const allOrders = await dbGetOrders();
  broadcastSse('orders_updated', { orders: allOrders, updatedOrder });
  return res.json(sanitizeOrderForPublic(updatedOrder));
});

// Customer service requests
app.post('/api/service-calls', async (req: Request, res: Response) => {
  const { tableNumber, type } = req.body;
  if (!tableNumber || !type) return res.status(400).json({ error: 'Missing parameters' });

  const cleanTable = sanitizeText(String(tableNumber), 4).padStart(2, '0');
  const cleanType = (['waiter', 'water', 'bill', 'cutlery'].includes(type) ? type : 'waiter') as any;

  const newCall: ServiceRequest = {
    id: `SC-${Date.now().toString().slice(-4)}`,
    tableNumber: cleanTable,
    type: cleanType,
    requestedAt: new Date().toISOString(),
    status: 'pending',
  };

  await dbSaveServiceRequest(newCall);
  const allCalls = await dbGetServiceRequests();
  broadcastSse('service_requested', { serviceRequests: allCalls, newCall });
  return res.status(201).json(newCall);
});

app.patch('/api/service-calls/:id/resolve', requireStaffAuth(['waiter', 'manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  await dbResolveServiceRequest(id);
  const allCalls = await dbGetServiceRequests();
  broadcastSse('service_requested', { serviceRequests: allCalls });
  return res.json({ success: true, serviceRequests: allCalls });
});

// ==========================================
// Menu Management & Menu Scanner (Authenticated)
// ==========================================
app.patch('/api/menu/:id/availability', requireStaffAuth(['manager', 'kitchen']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const { isAvailable } = req.body;

  const updatedItem = await dbToggleMenuItemAvailability(id, Boolean(isAvailable));
  if (!updatedItem) return res.status(404).json({ error: 'Item not found' });

  const allItems = await dbGetMenuItems();
  broadcastSse('menu_updated', { menuItems: allItems, updatedItem });
  return res.json(updatedItem);
});

function buildValidatedMenuItem(raw: any, indexOffset = 0): MenuItem | null {
  const name = sanitizeText(raw.name, 60);
  const category = ['starters', 'mains', 'breads', 'beverages', 'desserts'].includes(raw.category)
    ? (raw.category as CategoryId)
    : 'mains';
  const pricePaise =
    typeof raw.pricePaise === 'number'
      ? Math.round(raw.pricePaise)
      : typeof raw.priceRupees === 'number'
      ? Math.round(raw.priceRupees * 100)
      : 0;

  if (name.length < 2 || !Number.isFinite(pricePaise) || pricePaise < 100 || pricePaise > 5_000_000) {
    return null;
  }

  const spicyLevel = [0, 1, 2, 3].includes(Number(raw.spicyLevel)) ? (Number(raw.spicyLevel) as 0 | 1 | 2 | 3) : 0;
  const image = isValidImageUrlOrData(raw.image) ? raw.image.trim() : DEFAULT_CATEGORY_IMAGES[category];
  const categoryPrefix = category.slice(0, 3).toUpperCase();
  const id = `M-${categoryPrefix}-${Date.now().toString().slice(-4)}${indexOffset ? `-${indexOffset}` : ''}`;

  return {
    id,
    name,
    category,
    description: sanitizeText(raw.description || 'Freshly prepared to order.', 250),
    pricePaise,
    isVeg: raw.isVeg !== false,
    isAvailable: true,
    spicyLevel,
    image,
    portionOptions: Array.isArray(raw.portionOptions) ? raw.portionOptions : [],
    addOns: Array.isArray(raw.addOns) ? raw.addOns : [],
  };
}

app.post('/api/menu', requireStaffAuth(['manager']), async (req: Request, res: Response) => {
  const cleanItem = buildValidatedMenuItem(req.body);
  if (!cleanItem) {
    return res.status(400).json({ error: 'Invalid dish name, category, or price (₹1–₹50,000).' });
  }

  const savedItem = await dbAddMenuItem(cleanItem);
  const allItems = await dbGetMenuItems();
  broadcastSse('menu_updated', { menuItems: allItems, newItem: savedItem });
  return res.status(201).json(savedItem);
});

app.post('/api/menu/bulk', requireStaffAuth(['manager']), async (req: Request, res: Response) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (items.length === 0 || items.length > 60) {
    return res.status(400).json({ error: 'Provide between 1 and 60 dishes to publish.' });
  }

  const savedItems: MenuItem[] = [];
  for (let i = 0; i < items.length; i++) {
    const clean = buildValidatedMenuItem(items[i], i + 1);
    if (clean) {
      const saved = await dbAddMenuItem(clean);
      savedItems.push(saved);
    }
  }

  if (savedItems.length === 0) {
    return res.status(400).json({ error: 'No valid dishes found in submission.' });
  }

  const allItems = await dbGetMenuItems();
  broadcastSse('menu_updated', { menuItems: allItems });
  return res.status(201).json({ addedCount: savedItems.length, items: savedItems });
});

app.put('/api/menu/:id', requireStaffAuth(['manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const updates: Partial<MenuItem> = {};

  if (req.body.name !== undefined) {
    const cleanName = sanitizeText(req.body.name, 60);
    if (cleanName.length < 2) return res.status(400).json({ error: 'Dish name must be at least 2 characters.' });
    updates.name = cleanName;
  }
  if (req.body.category && ['starters', 'mains', 'breads', 'beverages', 'desserts'].includes(req.body.category)) {
    updates.category = req.body.category;
  }
  if (req.body.description !== undefined) updates.description = sanitizeText(req.body.description, 250);
  if (typeof req.body.pricePaise === 'number') {
    if (req.body.pricePaise < 100 || req.body.pricePaise > 5_000_000) {
      return res.status(400).json({ error: 'Price must be between ₹1 and ₹50,000.' });
    }
    updates.pricePaise = Math.round(req.body.pricePaise);
  }
  if (typeof req.body.isVeg === 'boolean') updates.isVeg = req.body.isVeg;
  if (typeof req.body.isAvailable === 'boolean') updates.isAvailable = req.body.isAvailable;
  if (typeof req.body.spicyLevel === 'number' && [0, 1, 2, 3].includes(req.body.spicyLevel)) {
    updates.spicyLevel = req.body.spicyLevel;
  }
  if (req.body.image !== undefined && isValidImageUrlOrData(req.body.image)) {
    updates.image = req.body.image.trim();
  }
  if (Array.isArray(req.body.portionOptions)) updates.portionOptions = req.body.portionOptions;
  if (Array.isArray(req.body.addOns)) updates.addOns = req.body.addOns;

  const updatedItem = await dbUpdateMenuItem(id, updates);
  if (!updatedItem) return res.status(404).json({ error: 'Item not found' });

  const allItems = await dbGetMenuItems();
  broadcastSse('menu_updated', { menuItems: allItems, updatedItem });
  return res.json(updatedItem);
});

app.delete('/api/menu/:id', requireStaffAuth(['manager']), async (req: Request, res: Response) => {
  const { id } = req.params;
  const success = await dbDeleteMenuItem(id);
  if (!success) return res.status(404).json({ error: 'Failed to delete item' });

  const allItems = await dbGetMenuItems();
  broadcastSse('menu_updated', { menuItems: allItems, deletedId: id });
  return res.json({ success: true, deletedId: id });
});

// ==========================================
// Staff Authentication (Server-Only Secrets)
// ==========================================
app.post('/api/auth/staff-login', (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimitedLogin(clientIp)) {
    return res.status(429).json({
      success: false,
      message: 'Too many failed sign-in attempts. Please wait a few minutes.',
    });
  }

  const pin = typeof req.body.pin === 'string' ? req.body.pin.trim() : '';
  const preferredRole = req.body.preferredRole as StaffRole | undefined;
  const rememberDevice = Boolean(req.body.rememberDevice);

  if (!pin || pin.length < 4 || pin.length > 32) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid 4+ character staff PIN or passcode.',
    });
  }

  const candidateRoles: StaffRole[] =
    preferredRole && ['waiter', 'kitchen', 'cashier', 'manager'].includes(preferredRole)
      ? [preferredRole]
      : ['waiter', 'kitchen', 'cashier', 'manager'];

  let matchedRole: StaffRole | null = null;
  for (const role of candidateRoles) {
    if (timingSafeMatch(pin, getServerRolePin(role))) {
      matchedRole = role;
      break;
    }
  }

  if (matchedRole) {
    const staffMeta = STAFF_USERS.find(u => u.role === matchedRole)!;
    const token = createStaffToken(staffMeta, rememberDevice);
    return res.json({
      success: true,
      token,
      user: {
        id: staffMeta.id,
        name: staffMeta.name,
        role: staffMeta.role,
        token,
        rememberDevice,
      },
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Incorrect PIN or passcode. Please check with your floor manager.',
  });
});

app.get('/api/auth/staff-verify', (req: Request, res: Response) => {
  const session = extractStaffSession(req);
  if (!session) {
    return res.status(401).json({ valid: false });
  }
  return res.json({
    valid: true,
    user: {
      id: session.staffId,
      name: session.name,
      role: session.role,
      token: session.token,
    },
  });
});

app.post('/api/auth/staff-logout', (req: Request, res: Response) => {
  const rawHeader = req.headers['authorization'] || req.headers['x-staff-token'];
  if (typeof rawHeader === 'string') {
    const clean = rawHeader.replace(/^Bearer\s+/i, '').trim();
    staffSessions.delete(clean);
  }
  res.json({ success: true });
});

// Reset demo data
app.post('/api/admin/reset-demo', requireStaffAuth(['manager']), async (_req: Request, res: Response) => {
  await dbResetDemo();
  const orders = await dbGetOrders();
  const menuItems = await dbGetMenuItems();
  const serviceRequests = await dbGetServiceRequests();
  broadcastSse('orders_updated', { orders });
  broadcastSse('menu_updated', { menuItems });
  broadcastSse('service_requested', { serviceRequests });
  res.json({ success: true });
});

// Admin Diagnostics (Staff-Only)
app.get('/api/admin/db-status', requireStaffAuth(['manager']), async (_req: Request, res: Response) => {
  try {
    const diagnostics = await dbGetDiagnostics();
    res.json(diagnostics);
  } catch {
    res.status(500).json({ error: 'Failed to load diagnostics' });
  }
});

// ==========================================
// AI Client & Smart Menu Scanner (Gemini -> Groq Fallback)
// ==========================================
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const groqApiKey = process.env.GROQ_API_KEY || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        timeout: 12000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

async function callGeminiWithFallback(
  contents: any,
  systemInstruction?: string,
  jsonMode = false
): Promise<string | null> {
  if (!ai) return null;
  const models = [
    ...(process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : []),
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite-preview',
    'gemini-flash-latest',
  ];
  for (const model of models) {
    try {
      const config: any = {};
      if (systemInstruction) config.systemInstruction = systemInstruction;
      if (jsonMode) config.responseMimeType = 'application/json';
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents,
          config: Object.keys(config).length > 0 ? config : undefined,
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`Gemini timeout (${model})`)), 12000)),
      ]);
      const text = (response.text || '').trim();
      if (text) return text;
    } catch (err: any) {
      const msg = err?.message || String(err);
      console.warn(`Gemini model ${model} failed: ${msg.slice(0, 180)}`);
    }
  }
  return null;
}

async function callGroqChat(
  messages: Array<{ role: 'system' | 'user'; content: any }>,
  hasImage: boolean
): Promise<string | null> {
  if (!groqApiKey) return null;

  const candidateModels = hasImage
    ? [
        process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b',
        'meta-llama/llama-4-scout-17b-16e-instruct',
      ]
    : [
        process.env.GROQ_TEXT_MODEL || 'llama-3.3-70b-versatile',
        'qwen/qwen3.8-27b',
      ];

  for (const model of candidateModels) {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqApiKey}`,
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.2,
          max_tokens: 2048,
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(`Groq model ${model} returned ${response.status}: ${errText.slice(0, 200)}`);
        continue;
      }

      const data: any = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === 'string' && content.trim()) {
        return content.trim();
      }
    } catch (err) {
      console.warn(`Groq request failed for ${model}:`, err);
    }
  }

  return null;
}

function normalizeScannedMenuArray(rawText: string): ScannedMenuDraft[] {
  // Strip optional markdown code fences or <think> tags
  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  const jsonSlice = arrayMatch ? arrayMatch[0] : cleaned;
  const parsed = JSON.parse(jsonSlice);
  if (!Array.isArray(parsed)) return [];

  return parsed
    .slice(0, 40)
    .map((item: any) => {
      const cat: CategoryId = ['starters', 'mains', 'breads', 'beverages', 'desserts'].includes(item.category)
        ? item.category
        : inferCategoryFromName(String(item.name || ''));
      const rawPrice = String(item.priceRupees ?? item.price ?? '').replace(/[^\d.]/g, '');
      const parsedPrice = parseFloat(rawPrice);
      return {
        name: sanitizeText(String(item.name || ''), 60),
        category: cat,
        priceRupees: Math.max(10, Math.min(50000, Math.round(Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 180))),
        description: sanitizeText(String(item.description || 'Freshly prepared to order.'), 200),
        isVeg: item.isVeg !== false,
        spicyLevel: [0, 1, 2, 3].includes(Number(item.spicyLevel)) ? (Number(item.spicyLevel) as 0 | 1 | 2 | 3) : 1,
        image: DEFAULT_CATEGORY_IMAGES[cat],
      };
    })
    .filter(d => d.name.length >= 2);
}

function inferCategoryFromName(text: string): CategoryId {
  const t = text.toLowerCase();
  if (/chai|tea|coffee|lassi|shake|juice|soda|mojito|lime|water|drink|cola/.test(t)) return 'beverages';
  if (/naan|roti|paratha|kulcha|rice|biryani|pulao|chapati|bread/.test(t)) return 'breads';
  if (/jamun|rasmalai|ice cream|kulfi|halwa|cake|brownie|dessert|sweet|kheer/.test(t)) return 'desserts';
  if (/tikka|roll|chaat|pakora|samosa|soup|salad|kebab|starter|crispy|manchurian/.test(t)) return 'starters';
  return 'mains';
}

function parseMenuTextDeterministic(rawText: string): ScannedMenuDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length >= 3);

  const drafts: ScannedMenuDraft[] = [];
  for (const line of lines.slice(0, 40)) {
    // Match patterns like "Paneer Tikka - ₹240", "Butter Naan 50", "Dal Tadka : Rs. 190"
    const match = line.match(/^([A-Za-z0-9\s&()'\/,-]{2,55}?)\s*(?:[-–:|]\s*|\s+)(?:₹|rs\.?|inr)?\s*(\d{2,5})(?:\.\d{1,2})?(?:\s*\/-)?$/i);
    if (match) {
      const name = sanitizeText(match[1], 60);
      const priceRupees = parseInt(match[2], 10);
      if (name.length >= 2 && priceRupees >= 10 && priceRupees <= 50000) {
        const category = inferCategoryFromName(name);
        const isNonVeg = /\b(chicken|mutton|fish|prawn|egg|lamb|meat|keema|beef|pork)\b/i.test(name);
        drafts.push({
          name,
          category,
          priceRupees,
          description: `Freshly prepared ${name}.`,
          isVeg: !isNonVeg,
          spicyLevel: /\b(spicy|mirch|chili|chilli|vindaloo|kolhapuri)\b/i.test(name) ? 2 : 1,
          image: DEFAULT_CATEGORY_IMAGES[category],
        });
      }
    }
  }
  return drafts;
}

app.post('/api/admin/scan-menu', requireStaffAuth(['manager']), async (req: Request, res: Response) => {
  const { imageDataUrl, menuText } = req.body;
  const cleanText = typeof menuText === 'string' ? menuText.trim().slice(0, 8000) : '';
  const hasImage = typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:image/');

  // Fast path: if text-only menu lines match standard "Dish - Price" format, parse instantly
  if (!hasImage && cleanText) {
    const quickParsed = parseMenuTextDeterministic(cleanText);
    if (quickParsed.length > 0) {
      return res.json({ items: quickParsed, source: 'text_parser' });
    }
  }

  const extractionInstruction = `Extract all food & beverage menu items from this restaurant menu${cleanText ? ` text:\n${cleanText}` : ' image'}.
Return ONLY a valid JSON array of objects, with no markdown code fences or extra prose.
Each object must have:
- "name": string (dish name, max 50 chars)
- "category": one of "starters", "mains", "breads", "beverages", "desserts"
- "priceRupees": integer (price in INR, e.g. 240; estimate sensible INR price if missing)
- "description": short 1-sentence appetizing description
- "isVeg": boolean (true if vegetarian, false if meat/chicken/fish/egg)
- "spicyLevel": integer 0, 1, 2, or 3`;

  // 1. Priority 1: Gemini AI (tries gemini-2.5-flash, gemini-3.8-flash, gemini-2.5-flash-lite)
  if (ai && (hasImage || cleanText)) {
    try {
      const parts: any[] = [];
      if (hasImage) {
        const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          });
        }
      }
      parts.push({ text: extractionInstruction });

      const geminiRaw = await callGeminiWithFallback([{ role: 'user', parts }], undefined, true);
      if (geminiRaw) {
        const normalized = normalizeScannedMenuArray(geminiRaw);
        if (normalized.length > 0) {
          return res.json({ items: normalized, source: 'gemini_vision' });
        }
      }
    } catch (err) {
      console.warn('Gemini menu scan failed or hit quota, trying Groq fallback:', err);
    }
  }

  // 2. Priority 2: Groq API fallback (when Gemini limit is over or key not set)
  if (groqApiKey && (hasImage || cleanText)) {
    try {
      const userContent: any = hasImage
        ? [
            { type: 'text', text: extractionInstruction },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ]
        : extractionInstruction;

      const groqRaw = await callGroqChat(
        [
          { role: 'system', content: 'You extract structured JSON menu arrays accurately.' },
          { role: 'user', content: userContent },
        ],
        hasImage
      );

      if (groqRaw) {
        const normalized = normalizeScannedMenuArray(groqRaw);
        if (normalized.length > 0) {
          return res.json({ items: normalized, source: 'groq_vision' });
        }
      }
    } catch (err) {
      console.warn('Groq menu scan failed, falling back to text parser:', err);
    }
  }

  // 3. Priority 3: Deterministic text parser fallback
  if (cleanText) {
    const parsedFromText = parseMenuTextDeterministic(cleanText);
    if (parsedFromText.length > 0) {
      return res.json({ items: parsedFromText, source: 'text_parser' });
    }
  }

  const hasAnyAiKey = Boolean(ai || groqApiKey);
  return res.status(hasAnyAiKey && hasImage ? 503 : 400).json({
    error: hasAnyAiKey
      ? 'AI Vision is temporarily busy or could not read that image. Try again in a moment, add GROQ_API_KEY in .env for backup OCR, or paste menu lines below.'
      : 'Image OCR requires GEMINI_API_KEY or GROQ_API_KEY in server .env. You can still paste menu lines (e.g. "Paneer Tikka - 240") to auto-parse instantly.',
  });
});

// Staff-Only Network / QR Config
function getLocalNetworkIp(): string {
  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address;
        }
      }
    }
  } catch {
    // fallback
  }
  return 'localhost';
}

app.get('/api/config', requireStaffAuth(['manager', 'waiter', 'cashier', 'kitchen']), (req: Request, res: Response) => {
  const localIp = getLocalNetworkIp();
  const localNetworkUrl = `http://${localIp}:${PORT}`;
  const renderExternalUrl = process.env.RENDER_EXTERNAL_URL || '';
  const envUrl = process.env.APP_URL || '';
  const originHeader = `${req.protocol}://${req.get('host')}`;
  const activeSharedUrl = envUrl || renderExternalUrl || originHeader || localNetworkUrl;

  res.json({
    localNetworkUrl,
    sharedAppUrl: activeSharedUrl,
    devAppUrl: `http://localhost:${PORT}`,
  });
});

// AI Review Assistant
const aiRequestLogs: Record<string, number[]> = {};
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const maxRequests = 10;
  const timestamps = (aiRequestLogs[ip] || []).filter(t => now - t < windowMs);
  if (timestamps.length >= maxRequests) return true;
  timestamps.push(now);
  aiRequestLogs[ip] = timestamps;
  return false;
}

app.post('/api/ai/review-assistant', async (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      reviewText: 'Service busy: please write your review directly or try again shortly.',
      source: 'rate_limit_fallback',
    });
  }

  try {
    const { mode, roughNotes, orderedDishes, rating, style, guestName } = req.body;

    const styleInstructions =
      {
        foodie: 'rich culinary descriptions, focusing on aroma, textures, spice levels, and cooking technique',
        warm: 'warm, natural, friendly, conversational tone like a personal recommendation to a close friend',
        crisp: 'concise, punchy, clear, highlighting speed of service, food taste, and overall value',
        family: 'wholesome, welcoming, highlighting a relaxed atmosphere, polite staff, and shared dishes',
      }[style as string] || 'warm, natural, conversational, and genuinely human';

    const prompt =
      mode === 'enhance'
        ? `Transform these rough restaurant notes into a warm, natural 2-4 sentence first-person review:\nNotes: "${sanitizeText(roughNotes, 300)}"\nDishes: ${(orderedDishes || []).join(', ')}\nRating: ${rating || 5}/5\nTone: ${styleInstructions}\nOutput ONLY the review text.`
        : `Write a natural, genuine 2-4 sentence dining review for ${RESTAURANT_INFO.name}.\nGuest: ${sanitizeText(guestName || 'A diner', 40)}\nDishes: ${(orderedDishes || []).join(', ')}\nRating: ${rating || 5}/5\nTone: ${styleInstructions}\nOutput ONLY the review text.`;

    // 1. Try Gemini first (with multi-model fallback)
    if (ai) {
      const text = await callGeminiWithFallback(
        prompt,
        'You write authentic, natural restaurant guest reviews without clichés.'
      );
      if (text) {
        return res.json({ reviewText: text, source: 'gemini' });
      }
    }

    // 2. Fallback to Groq if Gemini is unavailable or rate-limited
    if (groqApiKey) {
      const groqText = await callGroqChat(
        [
          { role: 'system', content: 'You write authentic, natural restaurant guest reviews without clichés.' },
          { role: 'user', content: prompt },
        ],
        false
      );
      if (groqText) {
        return res.json({
          reviewText: groqText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim(),
          source: 'groq',
        });
      }
    }

    // 3. Template fallback
    const dishesStr = orderedDishes && orderedDishes.length > 0 ? orderedDishes.join(' and ') : 'the dishes';
    const fallbackText =
      mode === 'enhance' && roughNotes
        ? `We had a wonderful dining experience here! ${String(roughNotes).trim()} In particular, ${dishesStr} stood out with fresh flavors and great balance.`
        : `Had a great meal at ${RESTAURANT_INFO.name}! We ordered ${dishesStr}, and everything arrived hot and freshly prepared. Attentive tableside service too.`;
    return res.json({
      reviewText: fallbackText,
      source: 'template_fallback',
    });
  } catch (error) {
    console.error('Review generation error:', error);
    const dishesStr = req.body.orderedDishes?.join(' & ') || 'the food';
    return res.json({
      reviewText: `Thoroughly enjoyed our meal at ${RESTAURANT_INFO.name}. ${dishesStr} was freshly prepared and delicious, and the service was prompt.`,
      source: 'fallback_error_recovery',
    });
  }
});

async function startServer() {
  await initDatabase();
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Restaurant server running on port ${PORT}`);
  });
}

startServer();
