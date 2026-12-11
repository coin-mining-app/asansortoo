/* =========================================================
   پایگاه دادهٔ فروشگاه (SQLite داخلی Node) + دادهٔ اولیه
   ========================================================= */
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_PRODUCTS } from '../src/catalog/index.js';
import { SEED_CATEGORIES, DEFAULT_SETTINGS } from '../src/defaults.js';

export const DATA_DIR = process.env.ARCA_DATA_DIR || path.resolve('data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'arca.sqlite'));

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS categories (
    key TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders (
    code TEXT PRIMARY KEY,
    at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    at TEXT NOT NULL,
    kind TEXT NOT NULL,
    handled INTEGER NOT NULL DEFAULT 0,
    data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS subscribers (email TEXT PRIMARY KEY, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, at TEXT NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    at TEXT NOT NULL,
    data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customer_sessions (
    token TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    at TEXT NOT NULL,
    expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sms_log (
    id TEXT PRIMARY KEY,
    at TEXT NOT NULL,
    phone TEXT NOT NULL,
    text TEXT NOT NULL,
    kind TEXT NOT NULL,
    ok INTEGER NOT NULL DEFAULT 0,
    error TEXT NOT NULL DEFAULT ''
  );
`);

/* ---------------- helpers ---------------- */

const FA_DIGITS = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

export function toLatinDigits(input) {
  return String(input ?? '').replace(/[۰-۹٠-٩]/g, (d) => FA_DIGITS[d] || d);
}

const CAPACITY_KEYS = new Set(['بار نامی', 'ظرفیت', 'ظرفیت بار', 'بار تحمل', 'بار طراحی', 'تحمل بار', 'ظرفیت وزنه']);
const SPEED_KEYS = new Set(['سرعت نامی', 'سرعت مجاز', 'سرعت عملکرد', 'سرعت']);
const POWER_KEYS = new Set(['توان موتور', 'توان']);

/* استخراج مشخصات ساختاریافته از جدول مشخصات فارسی، برای فیلتر پیشرفته */
export function deriveAttrs(product) {
  let capacity = null;
  let speed = null;
  let power = null;
  for (const [key, value] of product.specs || []) {
    const k = String(key).trim();
    const v = toLatinDigits(value);
    if (capacity == null && CAPACITY_KEYS.has(k)) {
      const m = v.match(/(\d{2,5})\s*(?:کیلوگرم|kg)/i);
      if (m) capacity = Number(m[1]);
    }
    if (speed == null && SPEED_KEYS.has(k)) {
      const m = v.match(/(\d+(?:\.\d+)?)\s*متر\s*بر\s*ثانیه/);
      if (m) speed = Number(m[1]);
    }
    if (power == null && POWER_KEYS.has(k)) {
      const m = v.match(/(\d+(?:\.\d+)?)\s*کیلووات/);
      if (m) power = Number(m[1]);
    }
  }
  return { capacity, speed, power };
}

function normalizeProduct(raw, sort) {
  const product = { ...raw, sort };
  product.stock = Math.max(0, Number(product.stock) || 0);
  product.price = Math.max(0, Number(product.price) || 0);
  product.inquiry = Boolean(product.inquiry);
  /* عکس‌های واقعی قطعه؛ عکس اصلی همان عکس اول است */
  const images = (Array.isArray(product.images) ? product.images : [])
    .filter((url) => typeof url === 'string' && url.trim())
    .map((url) => url.trim())
    .slice(0, 8);
  if (typeof product.image === 'string' && product.image.trim() && !images.includes(product.image.trim())) {
    images.unshift(product.image.trim());
  }
  product.images = images.slice(0, 8);
  product.image = product.images[0] || null;
  /* قیمت عمده: برای تعداد حداقل مشخص، قیمت واحد کمتر */
  const wholesalePrice = Math.max(0, Number(product.wholesalePrice) || 0);
  const wholesaleMin = Math.max(0, Math.floor(Number(product.wholesaleMin) || 0));
  const useWholesale = wholesalePrice > 0 && wholesaleMin >= 2 && wholesalePrice < (Number(product.price) || 0);
  product.wholesalePrice = useWholesale ? wholesalePrice : 0;
  product.wholesaleMin = useWholesale ? wholesaleMin : 0;
  product.attrs = deriveAttrs(product);
  return product;
}

/* ---------------- seed / migration ---------------- */

export const SEED_VERSION = 6;

const metaGet = (key) => db.prepare('SELECT value FROM meta WHERE key = ?').get(key)?.value ?? null;
const metaSet = (key, value) => db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

function seedProducts() {
  const seedIds = new Set(SEED_PRODUCTS.map((p) => p.id));
  const existing = db.prepare('SELECT id FROM products').all().map((row) => row.id);
  const custom = existing.filter((id) => !seedIds.has(id));

  if (custom.length) {
    /* قطعاتی که ادمین ساخته است سر جای خود می‌مانند */
    const keep = db.prepare('SELECT id, data, sort FROM products WHERE id = ?');
    const saved = custom.map((id) => keep.get(id));
    db.exec('DELETE FROM products');
    const insert = db.prepare('INSERT INTO products (id, data, sort, updated_at) VALUES (?, ?, ?, ?)');
    const now = new Date().toISOString();
    saved.forEach((row, i) => insert.run(row.id, row.data, 1000 + row.sort + i, now));
  } else {
    db.exec('DELETE FROM products');
  }

  const insert = db.prepare('INSERT OR REPLACE INTO products (id, data, sort, updated_at) VALUES (?, ?, ?, ?)');
  const now = new Date().toISOString();
  SEED_PRODUCTS.forEach((product, index) => {
    insert.run(product.id, JSON.stringify(normalizeProduct(product, index)), index, now);
  });
}

function seedCategories() {
  const insert = db.prepare(
    'INSERT INTO categories (key, name, sort) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET sort = excluded.sort'
  );
  SEED_CATEGORIES.forEach((category, index) => insert.run(category.key, category.name, index));
}

export function ensureSeed() {
  seedCategories();

  if (!metaGet('admin_password')) metaSet('admin_password', hashPassword(process.env.ARCA_ADMIN_PASSWORD || 'arca1234'));

  const version = Number(metaGet('seed_version')) || 0;
  if (version < SEED_VERSION) {
    seedProducts();
    metaSet('seed_version', SEED_VERSION);
  }

  if (!db.prepare('SELECT id FROM settings WHERE id = 1').get()) {
    db.prepare('INSERT INTO settings (id, data) VALUES (1, ?)').run(JSON.stringify(DEFAULT_SETTINGS));
  }

  migrateBrandName();
  migrateCopy();
  migrateStats();
}

/* آمار صفحهٔ اول را با تعداد واقعی قطعات و دسته‌ها هم‌خوان می‌کند */
function migrateStats() {
  if (metaGet('stats_v1')) return;
  const stored = getSettings();
  const stats = Array.isArray(stored.stats) ? stored.stats : [];
  const old = stats.some((item) => item.value === '۱۲۰۰+' || item.value === '۷');
  if (old) {
    stored.stats = DEFAULT_SETTINGS.stats.map((item) => ({ ...item }));
    db.prepare('UPDATE settings SET data = ? WHERE id = 1').run(JSON.stringify(stored));
  }
  metaSet('stats_v1', '1');
}

/* یک‌بار متن قدیمی «همه با مدل سه‌بعدی زنده» را با متن هم‌خوان با عکس واقعی عوض می‌کند */
const OLD_HERO_TEXT =
  'موتور گیرلس، فلکه، درب اتوماتیک، تابلو کنترل و ریل راهنما؛ همه با مدل سه‌بعدی زنده و مشخصات فنی. قطعه را بچرخانید، رنگش را عوض کنید و بعد سفارش دهید.';
const NEW_HERO_TEXT =
  'موتور گیرلس، فلکه، درب اتوماتیک، تابلو کنترل و ریل راهنما؛ با عکس واقعی، مدل سه‌بعدی و مشخصات فنی. عکس را ببینید، مدل را در صفحهٔ قطعه بچرخانید و بعد سفارش دهید.';

function migrateCopy() {
  if (metaGet('content_v3')) return;
  const stored = getSettings();
  if (stored.heroText && stored.heroText.trim() === OLD_HERO_TEXT) {
    stored.heroText = NEW_HERO_TEXT;
    db.prepare('UPDATE settings SET data = ? WHERE id = 1').run(JSON.stringify(stored));
  }
  metaSet('content_v3', '1');
}

/* یک‌بار نام قدیمی برند (آرکا) را در تنظیمات ذخیره‌شده به نام جدید تغییر می‌دهد. */
function migrateBrandName() {
  if (metaGet('brand_name_v2')) return;
  const stored = getSettings();
  const fixed = JSON.parse(JSON.stringify(stored).replace(/آرکا/g, 'آسانسورتو'));
  if (fixed.email === 'sales@arca-parts.ir') fixed.email = 'sales@asansortoo.ir';
  db.prepare('UPDATE settings SET data = ? WHERE id = 1').run(JSON.stringify(fixed));
  metaSet('brand_name_v2', '1');
}

/* ---------------- reads ---------------- */

export function getSettings() {
  const row = db.prepare('SELECT data FROM settings WHERE id = 1').get();
  let stored = {};
  try {
    stored = row ? JSON.parse(row.data) : {};
  } catch {
    stored = {};
  }
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function getCategories() {
  return db.prepare('SELECT key, name FROM categories ORDER BY sort, key').all().map((row) => ({ key: row.key, name: row.name }));
}

export function getProducts() {
  return db
    .prepare('SELECT data FROM products ORDER BY sort, id')
    .all()
    .map((row) => JSON.parse(row.data));
}

export function getProduct(id) {
  const row = db.prepare('SELECT data FROM products WHERE id = ?').get(id);
  return row ? JSON.parse(row.data) : null;
}

export function putProduct(product) {
  const existing = getProduct(product.id);
  const sort = existing?.sort ?? (db.prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM products').get().s || 0);
  /* ویرایش جزئی نباید فیلدهای دیگر قطعه را پاک کند */
  const merged = existing ? { ...existing, ...product } : product;
  const clean = normalizeProduct(merged, sort);
  db.prepare('INSERT OR REPLACE INTO products (id, data, sort, updated_at) VALUES (?, ?, ?, ?)').run(
    clean.id,
    JSON.stringify(clean),
    sort,
    new Date().toISOString()
  );
  return clean;
}

export function deleteProduct(id) {
  return db.prepare('DELETE FROM products WHERE id = ?').run(id).changes > 0;
}

export function setCategories(list) {
  const insert = db.prepare('INSERT OR REPLACE INTO categories (key, name, sort) VALUES (?, ?, ?)');
  list.forEach((category, index) => insert.run(category.key, category.name, index));
  return getCategories();
}

export function deleteCategory(key) {
  return db.prepare('DELETE FROM categories WHERE key = ?').run(key).changes > 0;
}

export function saveSettings(settings) {
  const merged = { ...getSettings(), ...settings };
  db.prepare('UPDATE settings SET data = ? WHERE id = 1').run(JSON.stringify(merged));
  return merged;
}

/* ---------------- orders ---------------- */

const normalizePhone = (phone) => toLatinDigits(phone).replace(/[^\d+]/g, '').replace(/^\+98/, '0');

/* قیمت هر واحد با احتساب قیمت عمده */
export function unitPrice(product, qty) {
  const count = Number(qty) || 1;
  const wholesale = Number(product?.wholesalePrice) || 0;
  const min = Number(product?.wholesaleMin) || 0;
  if (wholesale > 0 && min >= 2 && count >= min) return wholesale;
  return Number(product?.price) || 0;
}

/* موجودی انبار: مقدار را کم یا زیاد می‌کند و هیچ‌وقت منفی نمی‌شود */
function changeStock(id, delta) {
  const product = getProduct(id);
  if (!product) return;
  putProduct({ id, stock: Math.max(0, (Number(product.stock) || 0) + delta) });
}

function stockCounts(items) {
  const map = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const id = String(item?.id || '');
    if (!id) continue;
    map.set(id, (map.get(id) || 0) + (Number(item.qty) || 0));
  }
  return map;
}

function applyStock(counts, sign) {
  for (const [id, qty] of counts) if (qty) changeStock(id, sign * qty);
}

/* اگر سفارش لغو یا حذف شود، موجودی برگردد */
function restoreOrderStock(order) {
  if (!order?.stockApplied) return false;
  applyStock(stockCounts(order.items), 1);
  return true;
}

export function createOrder({ name, phone, city, address, postal, note, shipping, items, customerId }) {
  const products = new Map(getProducts().map((p) => [p.id, p]));
  const cleanItems = [];
  for (const item of Array.isArray(items) ? items : []) {
    const product = products.get(item.id);
    if (!product || product.inquiry) continue;
    const qty = Math.max(1, Math.min(99, Number(item.qty) || 1));
    cleanItems.push({
      id: product.id,
      name: product.name,
      sku: product.sku || '',
      unit: product.unit || 'عدد',
      price: unitPrice(product, qty),
      qty,
      color: item.color || product.model?.color || null,
    });
  }
  if (!cleanItems.length) throw new ApiError(400, 'سبد خرید خالی است یا همهٔ اقلام استعلامی هستند.');

  /* قبل از ثبت، موجودی کافی بودن قطعات را بررسی می‌کنیم */
  const wanted = stockCounts(cleanItems);
  const shortages = [];
  for (const [id, qty] of wanted) {
    const product = products.get(id);
    if (!product) continue;
    if ((Number(product.stock) || 0) < qty) shortages.push(`${product.name} (${Number(product.stock) || 0} عدد)`);
  }
  if (shortages.length) {
    throw new ApiError(409, `موجودی این قطعات کافی نیست: ${shortages.join('، ')}`);
  }

  const total = cleanItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const code = `ARC-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 9)}`;
  const order = {
    code,
    at: new Date().toISOString(),
    status: 'new',
    name: String(name || '').trim().slice(0, 80),
    phone: String(phone || '').trim().slice(0, 20),
    phoneKey: normalizePhone(phone),
    city: String(city || '').trim().slice(0, 60),
    address: String(address || '').trim().slice(0, 500),
    postal: String(postal || '').trim().slice(0, 20),
    note: String(note || '').trim().slice(0, 500),
    shipping: String(shipping || 'pist').slice(0, 20),
    items: cleanItems,
    total,
    customerId: customerId ? String(customerId) : null,
  };
  if (!order.name || !order.phone) throw new ApiError(400, 'نام و شماره تماس الزامی است.');
  db.prepare('INSERT INTO orders (code, at, status, data) VALUES (?, ?, ?, ?)').run(
    order.code,
    order.at,
    order.status,
    JSON.stringify(order)
  );
  /* با ثبت سفارش، موجودی انبار کم می‌شود */
  applyStock(wanted, -1);
  order.stockApplied = true;
  db.prepare('UPDATE orders SET data = ? WHERE code = ?').run(JSON.stringify(order), order.code);
  return order;
}

export function listOrders() {
  return db
    .prepare('SELECT data FROM orders ORDER BY at DESC')
    .all()
    .map((row) => JSON.parse(row.data));
}

export function setOrderStatus(code, status) {
  const row = db.prepare('SELECT data FROM orders WHERE code = ?').get(code);
  if (!row) return null;
  const previous = JSON.parse(row.data);
  const order = { ...previous, status };

  /* لغو سفارش موجودی را برمی‌گرداند؛ برگشت از لغو دوباره کم می‌کند */
  if (status === 'canceled' && previous.status !== 'canceled') {
    if (restoreOrderStock(previous)) order.stockApplied = false;
  } else if (status !== 'canceled' && previous.status === 'canceled' && !order.stockApplied) {
    applyStock(stockCounts(order.items), -1);
    order.stockApplied = true;
  }

  db.prepare('UPDATE orders SET status = ?, data = ? WHERE code = ?').run(status, JSON.stringify(order), code);
  return order;
}

const ORDER_STATUS_KEYS = ['new', 'processing', 'shipped', 'delivered', 'canceled'];

/* ویرایش کامل سفارش از پنل ادمین؛ با کد خالی، سفارش تازه ساخته می‌شود */
export function saveAdminOrder(code, patch = {}) {
  const key = String(code || '').trim().toUpperCase();
  const row = key ? db.prepare('SELECT data FROM orders WHERE code = ?').get(key) : null;
  if (key && !row) return null;

  const base = row
    ? JSON.parse(row.data)
    : { code: `ARC-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 9)}`, at: new Date().toISOString(), status: 'new', items: [], total: 0 };

  const products = new Map(getProducts().map((product) => [product.id, product]));
  const items = Array.isArray(patch.items)
    ? patch.items
        .map((item) => {
          const product = products.get(String(item.id || ''));
          const name = product ? product.name : String(item.name || '').trim().slice(0, 120);
          const qty = Math.max(1, Math.min(999, Number(item.qty) || 1));
          const price =
            item.price === undefined || item.price === null || item.price === ''
              ? unitPrice(product, qty)
              : Math.max(0, Math.round(Number(item.price) || 0));
          if (!name) return null;
          return {
            id: product ? product.id : String(item.id || `custom-${Math.random().toString(36).slice(2, 7)}`),
            name,
            sku: product?.sku || String(item.sku || '').slice(0, 40),
            unit: product?.unit || String(item.unit || 'عدد').slice(0, 20),
            price,
            qty,
            color: item.color || product?.model?.color || null,
          };
        })
        .filter(Boolean)
    : base.items;

  if (!items.length) throw new ApiError(400, 'سفارش باید حداقل یک قلم داشته باشد.');

  const status = ORDER_STATUS_KEYS.includes(patch.status) ? patch.status : base.status;
  const str = (value, max, fallback = '') => (value === undefined ? fallback : String(value).trim().slice(0, max));

  const order = {
    ...base,
    status,
    name: str(patch.name, 80, base.name),
    phone: str(patch.phone, 20, base.phone),
    city: str(patch.city, 60, base.city || ''),
    address: str(patch.address, 500, base.address || ''),
    postal: str(patch.postal, 20, base.postal || ''),
    note: str(patch.note, 500, base.note || ''),
    shipping: str(patch.shipping, 20, base.shipping || 'pist'),
    items,
    total: items.reduce((sum, item) => sum + item.price * item.qty, 0),
  };
  order.phoneKey = normalizePhone(order.phone);
  if (!order.name || !order.phone) throw new ApiError(400, 'نام و شماره تماس الزامی است.');

  /* موجودی: سفارش دستی جدید کم می‌کند و ویرایش فقط تفاوت اقلام را اعمال می‌کند */
  const newCounts = stockCounts(items);
  if (!row) {
    applyStock(newCounts, -1);
    order.stockApplied = true;
  } else if (base.stockApplied) {
    const oldCounts = stockCounts(base.items);
    for (const id of new Set([...oldCounts.keys(), ...newCounts.keys()])) {
      changeStock(id, (oldCounts.get(id) || 0) - (newCounts.get(id) || 0));
    }
  }

  db.prepare('INSERT OR REPLACE INTO orders (code, at, status, data) VALUES (?, ?, ?, ?)').run(
    order.code,
    order.at,
    order.status,
    JSON.stringify(order)
  );
  return order;
}

export function removeOrder(code) {
  const row = db.prepare('SELECT data FROM orders WHERE code = ?').get(code);
  if (row) restoreOrderStock(JSON.parse(row.data));
  return db.prepare('DELETE FROM orders WHERE code = ?').run(code).changes > 0;
}

export function trackOrder(code, phone) {
  const row = db.prepare('SELECT data FROM orders WHERE code = ?').get(String(code || '').trim().toUpperCase());
  if (!row) return null;
  const order = JSON.parse(row.data);
  if (order.phoneKey !== normalizePhone(phone)) return null;
  return order;
}

/* ---------------- messages / newsletter ---------------- */

export function createMessage({ kind, name, phone, email, productId, productName, qty, text }) {
  const id = crypto.randomBytes(8).toString('hex');
  const message = {
    id,
    at: new Date().toISOString(),
    kind: kind === 'inquiry' ? 'inquiry' : 'contact',
    name: String(name || '').trim().slice(0, 80),
    phone: String(phone || '').trim().slice(0, 20),
    email: String(email || '').trim().slice(0, 120),
    productId: productId ? String(productId).slice(0, 80) : null,
    productName: productName ? String(productName).slice(0, 200) : null,
    qty: Math.max(1, Math.min(999, Number(qty) || 1)),
    text: String(text || '').trim().slice(0, 1000),
    handled: false,
  };
  if (!message.name || !message.phone) throw new ApiError(400, 'نام و شماره تماس الزامی است.');
  db.prepare('INSERT INTO messages (id, at, kind, handled, data) VALUES (?, ?, ?, 0, ?)').run(
    id,
    message.at,
    message.kind,
    JSON.stringify(message)
  );
  return message;
}

export function listMessages() {
  return db
    .prepare('SELECT data FROM messages ORDER BY at DESC')
    .all()
    .map((row) => JSON.parse(row.data));
}

export function setMessageHandled(id, handled) {
  const row = db.prepare('SELECT data FROM messages WHERE id = ?').get(id);
  if (!row) return null;
  const message = { ...JSON.parse(row.data), handled: Boolean(handled) };
  db.prepare('UPDATE messages SET handled = ?, data = ? WHERE id = ?').run(handled ? 1 : 0, JSON.stringify(message), id);
  return message;
}

export function removeMessage(id) {
  return db.prepare('DELETE FROM messages WHERE id = ?').run(id).changes > 0;
}

/* ---------------- پیامک ---------------- */

export function logSms({ at, phone, text, kind, ok, error }) {
  const id = crypto.randomBytes(8).toString('hex');
  db.prepare('INSERT INTO sms_log (id, at, phone, text, kind, ok, error) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    id,
    at || new Date().toISOString(),
    String(phone || ''),
    String(text || ''),
    String(kind || 'order'),
    ok ? 1 : 0,
    String(error || '')
  );
  /* گزارش فقط ۲۰۰ ردیف آخر را نگه می‌دارد */
  db.prepare('DELETE FROM sms_log WHERE id NOT IN (SELECT id FROM sms_log ORDER BY at DESC LIMIT 200)').run();
  return id;
}

export function listSmsLogs(limit = 30) {
  return db
    .prepare('SELECT at, phone, text, kind, ok, error FROM sms_log ORDER BY at DESC LIMIT ?')
    .all(Math.max(1, Math.min(200, Number(limit) || 30)))
    .map((row) => ({ at: row.at, phone: row.phone, text: row.text, kind: row.kind, ok: Boolean(row.ok), error: row.error }));
}

export function addSubscriber(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) throw new ApiError(400, 'ایمیل معتبر نیست.');
  db.prepare('INSERT OR IGNORE INTO subscribers (email, at) VALUES (?, ?)').run(clean, new Date().toISOString());
  return clean;
}

export function listSubscribers() {
  return db.prepare('SELECT email, at FROM subscribers ORDER BY at DESC').all();
}

export function removeSubscriber(email) {
  return db.prepare('DELETE FROM subscribers WHERE email = ?').run(email).changes > 0;
}

/* ---------------- customer accounts ---------------- */

const customerId = (phone) => normalizePhone(phone).replace(/\D/g, '');

const validPhone = (key) => /^\d{8,15}$/.test(key);

function customerFromRow(row) {
  if (!row) return null;
  let data = {};
  try {
    data = JSON.parse(row.data);
  } catch {
    data = {};
  }
  return { id: row.id, at: row.at, ...data };
}

function saveCustomer(customer) {
  const record = { ...customer, at: customer.at || new Date().toISOString() };
  db.prepare('INSERT OR REPLACE INTO customers (id, at, data) VALUES (?, ?, ?)').run(record.id, record.at, JSON.stringify(record));
  return record;
}

/* خروجی عمومی حساب؛ رمز هرگز به مرورگر نمی‌رود */
export function publicCustomer(customer) {
  if (!customer) return null;
  const { passwordHash, ...safe } = customer;
  return { ...safe, hasPassword: Boolean(passwordHash) };
}

export function getCustomer(id) {
  const key = String(id || '').replace(/\D/g, '');
  if (!key) return null;
  return customerFromRow(db.prepare('SELECT id, data, at FROM customers WHERE id = ?').get(key));
}

export function listCustomers() {
  return db
    .prepare('SELECT id, data, at FROM customers ORDER BY at DESC')
    .all()
    .map(customerFromRow);
}

const cleanName = (value) => String(value || '').trim().slice(0, 80);
const cleanText = (value, max) => String(value || '').trim().slice(0, max);

function passwordError(password) {
  const text = String(password || '');
  if (text.length < 6) return 'رمز باید حداقل ۶ کاراکتر باشد.';
  if (text.length > 100) return 'رمز طولانی‌تر از ۱۰۰ کاراکتر است.';
  return null;
}

export function registerCustomer({ name, phone, password, email, city, address, postal }) {
  const id = customerId(phone);
  if (!validPhone(id)) throw new ApiError(400, 'شماره موبایل معتبر وارد کنید.');
  const error = passwordError(password);
  if (error) throw new ApiError(400, error);
  if (!cleanName(name)) throw new ApiError(400, 'نام و نام خانوادگی را وارد کنید.');
  if (getCustomer(id)) throw new ApiError(409, 'با این شماره قبلاً حساب ساخته شده است. وارد شوید.');

  const customer = saveCustomer({
    id,
    at: new Date().toISOString(),
    name: cleanName(name),
    phone: String(phone || '').trim().slice(0, 20),
    email: cleanText(email, 120),
    city: cleanText(city, 60),
    address: cleanText(address, 300),
    postal: cleanText(postal, 20),
    blocked: false,
    passwordHash: hashPassword(password),
  });
  return customer;
}

export function loginCustomer(phone, password) {
  const customer = getCustomer(customerId(phone));
  if (!customer || !verifyPassword(password, customer.passwordHash)) return null;
  if (customer.blocked) throw new ApiError(403, 'حساب شما غیرفعال شده است؛ با پشتیبانی تماس بگیرید.');
  return customer;
}

export function createCustomerSession(id) {
  const token = crypto.randomBytes(24).toString('hex');
  const expires = Date.now() + 30 * 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO customer_sessions (token, customer_id, at, expires) VALUES (?, ?, ?, ?)').run(
    token,
    String(id),
    new Date().toISOString(),
    expires
  );
  return token;
}

export function customerFromToken(token) {
  if (!token) return null;
  const row = db.prepare('SELECT customer_id, expires FROM customer_sessions WHERE token = ?').get(token);
  if (!row) return null;
  if (row.expires < Date.now()) {
    db.prepare('DELETE FROM customer_sessions WHERE token = ?').run(token);
    return null;
  }
  const customer = getCustomer(row.customer_id);
  if (!customer || customer.blocked) return null;
  return customer;
}

export function destroyCustomerSession(token) {
  if (token) db.prepare('DELETE FROM customer_sessions WHERE token = ?').run(token);
}

export function destroyCustomerSessions(id) {
  db.prepare('DELETE FROM customer_sessions WHERE customer_id = ?').run(String(id));
}

/* مشتری خودش نام، ایمیل، شهر و نشانی را عوض می‌کند */
export function updateCustomerProfile(id, patch = {}) {
  const customer = getCustomer(id);
  if (!customer) return null;
  const next = {
    ...customer,
    name: patch.name === undefined ? customer.name : cleanName(patch.name) || customer.name,
    email: patch.email === undefined ? customer.email || '' : cleanText(patch.email, 120),
    city: patch.city === undefined ? customer.city || '' : cleanText(patch.city, 60),
    address: patch.address === undefined ? customer.address || '' : cleanText(patch.address, 300),
    postal: patch.postal === undefined ? customer.postal || '' : cleanText(patch.postal, 20),
    phone: patch.phone === undefined ? customer.phone : cleanText(patch.phone, 20),
  };
  return saveCustomer(next);
}

export function changeCustomerPassword(id, currentPassword, password) {
  const customer = getCustomer(id);
  if (!customer) throw new ApiError(404, 'حساب پیدا نشد.');
  if (!verifyPassword(currentPassword, customer.passwordHash)) throw new ApiError(400, 'رمز فعلی درست نیست.');
  const error = passwordError(password);
  if (error) throw new ApiError(400, error);
  const next = saveCustomer({ ...customer, passwordHash: hashPassword(password) });
  db.prepare('DELETE FROM customer_sessions WHERE customer_id = ?').run(String(id));
  return next;
}

/* ویرایش حساب از پنل ادمین: نام، شماره، نشانی، مسدودکردن و رمز تازه */
export function saveAdminCustomer(id, patch = {}) {
  const customer = getCustomer(String(id || '').replace(/\D/g, ''));
  if (!customer) return null;

  const next = {
    ...customer,
    name: patch.name === undefined ? customer.name : cleanName(patch.name) || customer.name,
    phone: patch.phone === undefined ? customer.phone : cleanText(patch.phone, 20),
    email: patch.email === undefined ? customer.email || '' : cleanText(patch.email, 120),
    city: patch.city === undefined ? customer.city || '' : cleanText(patch.city, 60),
    address: patch.address === undefined ? customer.address || '' : cleanText(patch.address, 300),
    postal: patch.postal === undefined ? customer.postal || '' : cleanText(patch.postal, 20),
    blocked: patch.blocked === undefined ? Boolean(customer.blocked) : Boolean(patch.blocked),
  };

  if (patch.password) {
    const error = passwordError(patch.password);
    if (error) throw new ApiError(400, error);
    next.passwordHash = hashPassword(patch.password);
    destroyCustomerSessions(customer.id);
  }
  if (next.blocked && !customer.blocked) destroyCustomerSessions(customer.id);

  return saveCustomer(next);
}

export function deleteCustomer(id) {
  const key = String(id || '').replace(/\D/g, '');
  destroyCustomerSessions(key);
  return db.prepare('DELETE FROM customers WHERE id = ?').run(key).changes > 0;
}

/* سفارش‌های یک حساب: با شناسهٔ حساب یا شمارهٔ تماس */
export function customerOrders(id) {
  const key = String(id || '').replace(/\D/g, '');
  return listOrders().filter((order) => order.customerId === key || (!order.customerId && order.phoneKey === key));
}

/* ---------------- sessions ---------------- */

export function createSession() {
  const token = crypto.randomBytes(24).toString('hex');
  const expires = Date.now() + 7 * 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO sessions (token, at, expires) VALUES (?, ?, ?)').run(token, new Date().toISOString(), expires);
  return token;
}

export function sessionValid(token) {
  if (!token) return false;
  const row = db.prepare('SELECT expires FROM sessions WHERE token = ?').get(token);
  if (!row) return false;
  if (row.expires < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return false;
  }
  return true;
}

export function destroySession(token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function checkPassword(password) {
  return verifyPassword(password, metaGet('admin_password'));
}

export function changePassword(currentPassword, password) {
  if (!checkPassword(currentPassword)) throw new ApiError(400, 'رمز فعلی درست نیست.');
  if (String(password).length < 6) throw new ApiError(400, 'رمز جدید باید حداقل ۶ کاراکتر باشد.');
  if (String(password) === String(currentPassword)) throw new ApiError(400, 'رمز جدید باید با رمز فعلی متفاوت باشد.');
  metaSet('admin_password', hashPassword(password));
  db.exec('DELETE FROM sessions');
}

export function getMeta() {
  return {
    seedVersion: Number(metaGet('seed_version')) || 0,
    startedAt: metaGet('started_at'),
  };
}

/* ---------------- backup / reset ---------------- */

const UPLOAD_MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

/* عکس‌های آپلودی به‌صورت base64 داخل نسخهٔ پشتیبان می‌آیند تا انتقال کامل باشد */
export function readUploads() {
  const files = {};
  for (const name of fs.readdirSync(UPLOAD_DIR)) {
    const mime = UPLOAD_MIME[path.extname(name).toLowerCase()];
    if (!mime) continue;
    const full = path.join(UPLOAD_DIR, name);
    const stat = fs.statSync(full);
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024) continue;
    files[name] = `data:${mime};base64,${fs.readFileSync(full).toString('base64')}`;
  }
  return files;
}

export function backup() {
  return {
    exportedAt: new Date().toISOString(),
    products: getProducts(),
    categories: getCategories(),
    settings: getSettings(),
    orders: listOrders(),
    messages: listMessages(),
    subscribers: listSubscribers(),
    customers: listCustomers(),
    uploads: readUploads(),
  };
}

/* ---------------- پشتیبان خودکار روزانه ---------------- */

export const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const BACKUP_NAME = /^arca-\d{4}-\d{2}-\d{2}\.json$/;

/* یک نسخهٔ کامل از فروشگاه می‌سازد و فقط ۷ نسخهٔ آخر را نگه می‌دارد */
export function writeAutoBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const name = `arca-${new Date().toISOString().slice(0, 10)}.json`;
  fs.writeFileSync(path.join(BACKUP_DIR, name), JSON.stringify(backup()));
  const files = fs.readdirSync(BACKUP_DIR).filter((file) => BACKUP_NAME.test(file)).sort();
  for (const file of files.slice(0, Math.max(0, files.length - 7))) fs.unlinkSync(path.join(BACKUP_DIR, file));
  metaSet('last_backup', new Date().toISOString());
  return { name, size: fs.statSync(path.join(BACKUP_DIR, name)).size };
}

export function listAutoBackups() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((file) => BACKUP_NAME.test(file))
    .sort()
    .reverse()
    .map((name) => {
      const stat = fs.statSync(path.join(BACKUP_DIR, name));
      return { name, size: stat.size, at: stat.mtime.toISOString() };
    });
}

export function readAutoBackup(name) {
  const safe = path.basename(String(name || ''));
  if (!BACKUP_NAME.test(safe)) return null;
  const full = path.join(BACKUP_DIR, safe);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
}

export function lastBackupAt() {
  return metaGet('last_backup');
}

/* بازگرداندن یک نسخهٔ پشتیبان روی همین سرور (مثلاً نسخهٔ منتشرشده) */
export function restoreBackup(payload) {
  const data = payload && typeof payload === 'object' ? payload : {};
  const products = Array.isArray(data.products) ? data.products : [];
  if (!products.length) throw new ApiError(400, 'فایل پشتیبان معتبر نیست یا محصولی ندارد.');

  const orders = Array.isArray(data.orders) ? data.orders : [];
  const messages = Array.isArray(data.messages) ? data.messages : [];
  const subscribers = Array.isArray(data.subscribers) ? data.subscribers : [];

  db.exec('DELETE FROM products; DELETE FROM categories; DELETE FROM orders; DELETE FROM messages; DELETE FROM subscribers;');

  for (const product of products) if (product && product.id) putProduct(product);
  if (Array.isArray(data.categories) && data.categories.length) setCategories(data.categories);
  if (data.settings && typeof data.settings === 'object') saveSettings(data.settings);

  const insertOrder = db.prepare('INSERT OR REPLACE INTO orders (code, at, status, data) VALUES (?, ?, ?, ?)');
  for (const order of orders) {
    if (!order || !order.code) continue;
    const at = order.at || new Date().toISOString();
    insertOrder.run(order.code, at, order.status || 'new', JSON.stringify(order));
  }

  const insertMessage = db.prepare('INSERT OR REPLACE INTO messages (id, at, kind, handled, data) VALUES (?, ?, ?, ?, ?)');
  for (const message of messages) {
    if (!message || !message.id) continue;
    const at = message.at || new Date().toISOString();
    insertMessage.run(message.id, at, message.kind === 'inquiry' ? 'inquiry' : 'contact', message.handled ? 1 : 0, JSON.stringify(message));
  }

  const insertSubscriber = db.prepare('INSERT OR IGNORE INTO subscribers (email, at) VALUES (?, ?)');
  for (const subscriber of subscribers) {
    const email = String(subscriber?.email || '').trim().toLowerCase();
    if (email) insertSubscriber.run(email, subscriber.at || new Date().toISOString());
  }

  /* حساب‌های مشتری فقط وقتی در فایل پشتیبان باشند بازگردانده می‌شوند */
  const customers = Array.isArray(data.customers) ? data.customers : null;
  if (customers) {
    db.exec('DELETE FROM customers; DELETE FROM customer_sessions;');
    for (const customer of customers) {
      if (!customer || !customer.id) continue;
      saveCustomer({
        id: String(customer.id).replace(/\D/g, ''),
        at: customer.at || new Date().toISOString(),
        name: cleanName(customer.name) || 'مشتری',
        phone: cleanText(customer.phone, 20),
        email: cleanText(customer.email, 120),
        city: cleanText(customer.city, 60),
        address: cleanText(customer.address, 300),
        postal: cleanText(customer.postal, 20),
        blocked: Boolean(customer.blocked),
        passwordHash: typeof customer.passwordHash === 'string' ? customer.passwordHash : '',
      });
    }
  }

  let uploadCount = 0;
  const uploads = data.uploads && typeof data.uploads === 'object' ? data.uploads : {};
  for (const [name, dataUrl] of Object.entries(uploads)) {
    const safe = path.basename(String(name));
    if (!/^[A-Za-z0-9._-]+$/.test(safe)) continue;
    const match = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl || ''));
    if (!match) continue;
    const buffer = Buffer.from(match[2], 'base64');
    if (!buffer.length || buffer.length > 4 * 1024 * 1024) continue;
    fs.writeFileSync(path.join(UPLOAD_DIR, safe), buffer);
    uploadCount += 1;
  }

  metaSet('seed_version', SEED_VERSION);
  return {
    ok: true,
    products: products.length,
    orders: orders.length,
    messages: messages.length,
    subscribers: subscribers.length,
    customers: customers ? customers.length : 0,
    uploads: uploadCount,
  };
}

export function resetStore() {
  db.exec('DELETE FROM orders; DELETE FROM messages; DELETE FROM subscribers; DELETE FROM products; DELETE FROM categories; DELETE FROM settings;');
  metaSet('seed_version', 0);
  ensureSeed();
  return { ok: true };
}

/* ---------------- errors ---------------- */

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export { normalizePhone };
