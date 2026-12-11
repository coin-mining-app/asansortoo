/* =========================================================
   سرور فروشگاه آسانسورتو: API + فایل‌های آپلودی + سرویس بیلد
   اجرا: node server/index.js   (پیش‌فرض روی پورت ۸۷۸۷)
   ========================================================= */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  db,
  UPLOAD_DIR,
  ApiError,
  ensureSeed,
  getSettings,
  getCategories,
  getProducts,
  getProduct,
  putProduct,
  deleteProduct,
  setCategories,
  deleteCategory,
  saveSettings,
  createOrder,
  listOrders,
  setOrderStatus,
  saveAdminOrder,
  removeOrder,
  trackOrder,
  createMessage,
  listMessages,
  setMessageHandled,
  removeMessage,
  addSubscriber,
  listSubscribers,
  removeSubscriber,
  createSession,
  sessionValid,
  destroySession,
  registerCustomer,
  loginCustomer,
  createCustomerSession,
  customerFromToken,
  destroyCustomerSession,
  updateCustomerProfile,
  changeCustomerPassword,
  listCustomers,
  saveAdminCustomer,
  deleteCustomer,
  publicCustomer,
  customerOrders,
  checkPassword,
  changePassword,
  backup,
  restoreBackup,
  resetStore,
  writeAutoBackup,
  listAutoBackups,
  readAutoBackup,
  lastBackupAt,
} from './db.js';
import { notifyOrder, notifyOrderStatus, smsStatus, smsLogs, sendSms, smsSettings } from './sms.js';

const PORT = Number(process.env.ARCA_API_PORT || process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const DIST = path.resolve('dist');
const MAX_BODY = 8 * 1024 * 1024;
const MAX_RESTORE_BODY = 64 * 1024 * 1024;

/* هدرهای امنیتی مرورگر برای همهٔ پاسخ‌ها */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};

ensureSeed();

/* ---------------- tiny helpers ---------------- */

const send = (res, status, payload, headers = {}) => {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    ...headers,
  });
  res.end(body);
};

const readBody = (req, limit = MAX_BODY) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new ApiError(413, 'حجم درخواست زیاد است.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new ApiError(400, 'داده‌های ارسالی معتبر نیست.'));
      }
    });
    req.on('error', reject);
  });

const bearer = (req) => {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
};

const requireAuth = (req) => {
  const token = bearer(req);
  if (!sessionValid(token)) throw new ApiError(401, 'برای این کار باید وارد پنل شوید.');
  return token;
};

/* محدودکنندهٔ سادهٔ درخواست‌ها (ضد حملهٔ رمز و اسپم فرم‌ها) */
const limits = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const entry = limits.get(key);
  if (!entry || entry.reset < now) {
    limits.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > max) throw new ApiError(429, 'تعداد درخواست‌ها زیاد است؛ چند دقیقه بعد دوباره تلاش کنید.');
}
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of limits) if (entry.reset < now) limits.delete(key);
}, 60_000).unref();

/* آدرس واقعی کاربر: آخرین مقدار هدر را پروکسی می‌نویسد و قابل جعل نیست */
const clientIp = (req) => {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return forwarded.length ? forwarded[forwarded.length - 1] : req.socket.remoteAddress || 'local';
};

const publicSettings = (settings) => ({
  ...settings,
  sms: { ...(settings.sms || {}), apiKey: '', hasKey: Boolean(settings.sms?.apiKey) },
});
const adminSettings = () => publicSettings(getSettings());

const publicProduct = (product) => ({
  id: product.id,
  name: product.name,
  sku: product.sku || '',
  category: product.category,
  kind: product.kind,
  price: product.price,
  unit: product.unit || 'عدد',
  stock: product.stock,
  inquiry: Boolean(product.inquiry),
  image: product.image || null,
  images: product.images || [],
  wholesalePrice: product.wholesalePrice || 0,
  wholesaleMin: product.wholesaleMin || 0,
  desc: product.desc || '',
  features: product.features || [],
  specs: product.specs || [],
  palette: product.palette || [],
  model: product.model,
  attrs: product.attrs || {},
});

/* ---------------- uploads ---------------- */

const IMAGE_TYPES = { png: 'png', jpeg: 'jpg', jpg: 'jpg', webp: 'webp' };

function saveUpload(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp);base64,([a-zA-Z0-9+/=\s]+)$/.exec(String(dataUrl || ''));
  if (!match) throw new ApiError(400, 'فقط تصویر PNG، JPG یا WebP قابل بارگذاری است.');
  const ext = IMAGE_TYPES[match[1].toLowerCase()];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length < 200) throw new ApiError(400, 'تصویر خیلی کوچک است.');
  if (buffer.length > 3.5 * 1024 * 1024) throw new ApiError(413, 'حجم تصویر باید کمتر از ۳ مگابایت باشد.');
  const file = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, file), buffer);
  return `/api/uploads/${file}`;
}

function serveUpload(req, res, file) {
  const safe = path.basename(decodeURIComponent(file));
  const full = path.join(UPLOAD_DIR, safe);
  if (!full.startsWith(UPLOAD_DIR) || !fs.existsSync(full)) return send(res, 404, { error: 'تصویر پیدا نشد.' });
  const ext = path.extname(full).toLowerCase();
  const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable', ...SECURITY_HEADERS });
  fs.createReadStream(full).pipe(res);
}

/* ---------------- API ---------------- */

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const method = req.method || 'GET';
  const route = `${method} ${pathname}`;

  if (route === 'GET /api/health') return send(res, 200, { ok: true, time: new Date().toISOString() });

  if (route === 'GET /api/shop') {
    const { sms, ...shopSettings } = getSettings();
    return send(res, 200, {
      products: getProducts(),
      categories: getCategories(),
      settings: shopSettings,
      meta: { now: new Date().toISOString() },
    });
  }

  if (pathname.startsWith('/api/uploads/')) return serveUpload(req, res, pathname.slice('/api/uploads/'.length));

  const productMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
  if (route.startsWith('GET /api/products/') && productMatch) {
    const product = getProduct(decodeURIComponent(productMatch[1]));
    if (!product) throw new ApiError(404, 'قطعه پیدا نشد.');
    const related = getProducts()
      .filter((item) => item.id !== product.id && item.category === product.category)
      .slice(0, 4)
      .map(publicProduct);
    return send(res, 200, { product: publicProduct(product), related });
  }

  if (route === 'POST /api/orders') {
    rateLimit(`order:${clientIp(req)}`, 12, 10 * 60_000);
    const body = await readBody(req);
    const customer = customerFromToken(bearer(req));
    const order = createOrder({ ...body, customerId: customer?.id });
    /* پیامک در پس‌زمینه فرستاده می‌شود تا ثبت سفارش معطل نماند */
    notifyOrder(order).catch((error) => console.warn('[sms]', error?.message || error));
    return send(res, 201, { ok: true, order: { code: order.code, at: order.at, total: order.total, items: order.items, status: order.status } });
  }

  if (route === 'GET /api/orders/track') {
    const order = trackOrder(searchParams.get('code'), searchParams.get('phone'));
    if (!order) throw new ApiError(404, 'سفارشی با این کد و شماره تماس پیدا نشد.');
    const { phoneKey, ...safe } = order;
    return send(res, 200, { order: safe });
  }

  if (route === 'POST /api/messages') {
    rateLimit(`msg:${clientIp(req)}`, 10, 10 * 60_000);
    const body = await readBody(req);
    const message = createMessage(body);
    return send(res, 201, { ok: true, id: message.id });
  }

  if (route === 'POST /api/newsletter') {
    rateLimit(`news:${clientIp(req)}`, 10, 10 * 60_000);
    const body = await readBody(req);
    return send(res, 201, { ok: true, email: addSubscriber(body.email) });
  }

  /* ---------- customer accounts ---------- */

  if (route === 'POST /api/customer/register') {
    rateLimit(`creg:${clientIp(req)}`, 6, 30 * 60_000);
    const body = await readBody(req);
    const customer = registerCustomer(body);
    const token = createCustomerSession(customer.id);
    return send(res, 201, { ok: true, token, customer: publicCustomer(customer) });
  }

  if (route === 'POST /api/customer/login') {
    rateLimit(`clogin:${clientIp(req)}`, 12, 15 * 60_000);
    const body = await readBody(req);
    const customer = loginCustomer(body.phone, body.password || '');
    if (!customer) throw new ApiError(401, 'شماره موبایل یا رمز ورود درست نیست.');
    const token = createCustomerSession(customer.id);
    return send(res, 200, { ok: true, token, customer: publicCustomer(customer) });
  }

  if (route === 'POST /api/customer/logout') {
    destroyCustomerSession(bearer(req));
    return send(res, 200, { ok: true });
  }

  if (route === 'GET /api/customer/me') {
    const customer = customerFromToken(bearer(req));
    if (!customer) throw new ApiError(401, 'برای دیدن حساب، وارد شوید.');
    return send(res, 200, { ok: true, customer: publicCustomer(customer) });
  }

  if (route === 'GET /api/customer/orders') {
    const customer = customerFromToken(bearer(req));
    if (!customer) throw new ApiError(401, 'برای دیدن سفارش‌ها، وارد شوید.');
    const orders = customerOrders(customer.id).map(({ phoneKey, ...order }) => order);
    return send(res, 200, { ok: true, orders });
  }

  if (route === 'PATCH /api/customer/profile') {
    const customer = customerFromToken(bearer(req));
    if (!customer) throw new ApiError(401, 'برای ویرایش حساب، وارد شوید.');
    const body = await readBody(req);
    const updated = updateCustomerProfile(customer.id, body);
    return send(res, 200, { ok: true, customer: publicCustomer(updated) });
  }

  if (route === 'POST /api/customer/password') {
    rateLimit(`cpass:${clientIp(req)}`, 8, 15 * 60_000);
    const customer = customerFromToken(bearer(req));
    if (!customer) throw new ApiError(401, 'برای تغییر رمز، وارد شوید.');
    const body = await readBody(req);
    changeCustomerPassword(customer.id, body.current || '', body.password || '');
    return send(res, 200, { ok: true, relogin: true });
  }

  if (route === 'POST /api/auth/login') {
    rateLimit(`login:${clientIp(req)}`, 8, 15 * 60_000);
    const body = await readBody(req);
    if (!checkPassword(body.password || '')) throw new ApiError(401, 'رمز ورود اشتباه است.');
    const token = createSession();
    return send(res, 200, { ok: true, token });
  }

  if (route === 'POST /api/auth/logout') {
    destroySession(bearer(req));
    return send(res, 200, { ok: true });
  }

  if (route === 'GET /api/auth/me') {
    return send(res, 200, { ok: sessionValid(bearer(req)) });
  }

  /* ---------- admin ---------- */

  if (pathname.startsWith('/api/admin/')) {
    requireAuth(req);

    if (route === 'POST /api/admin/password') {
      rateLimit(`pass:${clientIp(req)}`, 10, 15 * 60_000);
      const body = await readBody(req);
      changePassword(body.current || '', body.password || '');
      return send(res, 200, { ok: true, relogin: true });
    }

    if (route === 'GET /api/admin/orders') return send(res, 200, { orders: listOrders() });

    if (route === 'GET /api/admin/customers') {
      return send(res, 200, { customers: listCustomers().map(publicCustomer) });
    }

    const customerAdminMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)$/);
    if (customerAdminMatch && method === 'PATCH') {
      const body = await readBody(req);
      const updated = saveAdminCustomer(decodeURIComponent(customerAdminMatch[1]), body);
      if (!updated) throw new ApiError(404, 'حساب مشتری پیدا نشد.');
      return send(res, 200, { ok: true, customer: publicCustomer(updated) });
    }
    if (customerAdminMatch && method === 'DELETE') {
      deleteCustomer(decodeURIComponent(customerAdminMatch[1]));
      return send(res, 200, { ok: true });
    }

    if (route === 'POST /api/admin/orders') {
      const body = await readBody(req);
      const order = saveAdminOrder(null, body);
      return send(res, 201, { ok: true, order });
    }

    const orderMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)$/);
    if (orderMatch && method === 'PATCH') {
      const body = await readBody(req);
      const code = decodeURIComponent(orderMatch[1]);
      const before = listOrders().find((item) => item.code === code);
      const simple = Object.keys(body).length === 1 && typeof body.status === 'string';
      const order = simple ? setOrderStatus(code, body.status) : saveAdminOrder(code, body);
      if (!order) throw new ApiError(404, 'سفارش پیدا نشد.');
      /* فقط وقتی وضعیت عوض شود، پیامک برای مشتری می‌رود */
      if (before && order.status !== before.status) {
        notifyOrderStatus(order).catch((error) => console.warn('[sms]', error?.message || error));
      }
      return send(res, 200, { ok: true, order });
    }
    if (orderMatch && method === 'DELETE') {
      removeOrder(decodeURIComponent(orderMatch[1]));
      return send(res, 200, { ok: true });
    }

    if (route === 'GET /api/admin/messages') return send(res, 200, { messages: listMessages(), subscribers: listSubscribers() });

    const messageMatch = pathname.match(/^\/api\/admin\/messages\/([^/]+)$/);
    if (messageMatch && method === 'PATCH') {
      const body = await readBody(req);
      const message = setMessageHandled(decodeURIComponent(messageMatch[1]), body.handled);
      if (!message) throw new ApiError(404, 'پیام پیدا نشد.');
      return send(res, 200, { ok: true, message });
    }
    if (messageMatch && method === 'DELETE') {
      removeMessage(decodeURIComponent(messageMatch[1]));
      return send(res, 200, { ok: true });
    }

    const subMatch = pathname.match(/^\/api\/admin\/subscribers\/(.+)$/);
    if (subMatch && method === 'DELETE') {
      removeSubscriber(decodeURIComponent(subMatch[1]));
      return send(res, 200, { ok: true });
    }

    if (route === 'GET /api/admin/catalog') {
      return send(res, 200, {
        products: getProducts(),
        categories: getCategories(),
        settings: adminSettings(),
        orders: listOrders(),
        messages: listMessages(),
        subscribers: listSubscribers(),
        customers: listCustomers().map(publicCustomer),
      });
    }

    if (route === 'POST /api/admin/products') {
      const body = await readBody(req);
      if (!body.name) throw new ApiError(400, 'نام قطعه الزامی است.');
      const id = body.id || `pt-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
      const product = putProduct({ ...body, id });
      return send(res, 201, { ok: true, product });
    }

    const productAdminMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (productAdminMatch && method === 'PUT') {
      const body = await readBody(req);
      const id = decodeURIComponent(productAdminMatch[1]);
      if (!getProduct(id)) throw new ApiError(404, 'قطعه پیدا نشد.');
      const product = putProduct({ ...body, id });
      return send(res, 200, { ok: true, product });
    }
    if (productAdminMatch && method === 'DELETE') {
      deleteProduct(decodeURIComponent(productAdminMatch[1]));
      return send(res, 200, { ok: true });
    }

    if (route === 'PUT /api/admin/categories') {
      const body = await readBody(req);
      const list = (body.categories || []).filter((c) => c && c.key && c.name).map((c) => ({ key: c.key, name: String(c.name).slice(0, 60) }));
      return send(res, 200, { ok: true, categories: setCategories(list) });
    }

    const categoryMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
    if (categoryMatch && method === 'DELETE') {
      const key = decodeURIComponent(categoryMatch[1]);
      if (getProducts().some((p) => p.category === key)) throw new ApiError(400, 'این دسته قطعه دارد؛ اول دستهٔ آن قطعات را تغییر دهید.');
      return send(res, 200, { ok: true, deleted: deleteCategory(key) });
    }

    if (route === 'PUT /api/admin/settings') {
      const body = await readBody(req);
      const incoming = { ...(body.settings || {}) };
      /* کلید پیامک هرگز به مرورگر برنمی‌گردد؛ اگر خالی بیاید، کلید قبلی می‌ماند */
      if (incoming.sms) {
        const current = getSettings().sms || {};
        const sms = { ...current, ...incoming.sms };
        if (!String(incoming.sms.apiKey || '').trim()) sms.apiKey = current.apiKey || '';
        incoming.sms = sms;
      }
      return send(res, 200, { ok: true, settings: publicSettings(saveSettings(incoming)) });
    }

    if (route === 'GET /api/admin/alerts') {
      const orders = listOrders();
      const products = getProducts();
      return send(res, 200, {
        orders: {
          total: orders.length,
          fresh: orders.filter((order) => order.status === 'new').length,
          latestCode: orders[0]?.code || null,
          latestAt: orders[0]?.at || null,
        },
        lowStock: products
          .filter((product) => Number(product.stock) <= 3)
          .map((product) => ({ id: product.id, name: product.name, sku: product.sku || '', stock: product.stock }))
          .slice(0, 12),
        messages: listMessages().filter((message) => !message.handled).length,
        sms: { ...smsStatus(), logs: smsLogs(12) },
      });
    }

    if (route === 'POST /api/admin/sms/test') {
      const body = await readBody(req);
      const settings = smsSettings();
      const phone = String(body.phone || settings.adminMobile || '').trim();
      if (!phone) throw new ApiError(400, 'اول موبایل مدیر را در تنظیمات پیامک بگذارید.');
      const result = await sendSms(phone, 'پیامک آزمایشی آسانسورتو: ارتباط با سرویس پیامک برقرار است.', 'test');
      if (!result.ok) throw new ApiError(400, result.error || 'ارسال پیامک آزمایشی انجام نشد.');
      return send(res, 200, { ok: true, logs: smsLogs(12), sms: { ...smsStatus(), logs: smsLogs(12) } });
    }

    if (route === 'POST /api/admin/uploads') {
      const body = await readBody(req);
      return send(res, 201, { ok: true, url: saveUpload(body.dataUrl) });
    }

    if (route === 'GET /api/admin/backup') return send(res, 200, backup());

    if (route === 'GET /api/admin/backups') {
      return send(res, 200, { backups: listAutoBackups(), lastAt: lastBackupAt() });
    }

    if (route === 'POST /api/admin/backups') {
      const result = writeAutoBackup();
      return send(res, 201, { ok: true, backup: result, backups: listAutoBackups(), lastAt: lastBackupAt() });
    }

    const backupMatch = pathname.match(/^\/api\/admin\/backups\/([^/]+)$/);
    if (backupMatch && method === 'GET') {
      const body = readAutoBackup(decodeURIComponent(backupMatch[1]));
      if (!body) throw new ApiError(404, 'نسخهٔ پشتیبان پیدا نشد.');
      return send(res, 200, body, { 'Content-Disposition': `attachment; filename="${decodeURIComponent(backupMatch[1])}"` });
    }

    if (route === 'POST /api/admin/restore') {
      const body = await readBody(req, MAX_RESTORE_BODY);
      return send(res, 200, restoreBackup(body));
    }

    if (route === 'POST /api/admin/reset') {
      return send(res, 200, resetStore());
    }
  }

  throw new ApiError(404, 'آدرس API وجود ندارد.');
}

/* ---------------- static files (production) ---------------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('سرور API آسانسورتو در حال اجراست. برای دیدن سایت، dev server ویت را اجرا کنید (npm run dev).');
    return;
  }
  let relative = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  if (!path.extname(relative)) relative = `${relative.replace(/\/$/, '')}/index.html`;
  const full = path.join(DIST, relative);
  if (!full.startsWith(DIST) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<meta charset="utf-8"><p style="font-family:sans-serif">صفحه پیدا نشد.</p>');
    return;
  }
  const ext = path.extname(full).toLowerCase();
  const isHashed = relative.includes('/assets/');
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': isHashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...SECURITY_HEADERS,
  });
  fs.createReadStream(full).pipe(res);
}

/* ---------------- server ---------------- */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/sitemap.xml') {
      res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', ...SECURITY_HEADERS });
      res.end(sitemapXml());
    } else if (url.pathname === '/robots.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
      res.end(robotsTxt());
    } else if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url.pathname);
    }
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    if (status === 500) console.error('[api]', error);
    if (!res.headersSent) send(res, status, { error: error.message || 'خطای سرور' });
  }
});

/* ---------------- پشتیبان خودکار روزانه ---------------- */

function runDailyBackup() {
  try {
    const last = lastBackupAt();
    const today = new Date().toISOString().slice(0, 10);
    if (last && last.slice(0, 10) === today) return;
    const result = writeAutoBackup();
    console.log(`[backup] نسخهٔ روزانه ساخته شد: ${result.name}`);
  } catch (error) {
    console.error('[backup]', error?.message || error);
  }
}

/* ---------------- نقشهٔ سایت و robots ---------------- */

const SITE_URL = String(process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'https://asansortoo.onrender.com').replace(/\/$/, '');

function sitemapXml() {
  const pages = ['/', '/index.html#catalog', '/about.html', '/contact.html', '/track.html', '/account.html'];
  const products = getProducts().filter((product) => product.id);
  const urls = [
    ...pages.map((page) => ({ loc: `${SITE_URL}${page}`, priority: page === '/' ? '1.0' : '0.6' })),
    ...products.map((product) => ({ loc: `${SITE_URL}/product.html?id=${encodeURIComponent(product.id)}`, priority: '0.8' })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((url) => `  <url><loc>${url.loc}</loc><priority>${url.priority}</priority></url>`)
    .join('\n')}\n</urlset>\n`;
}

function robotsTxt() {
  return `User-agent: *\nDisallow: /admin.html\nDisallow: /api/\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}

server.listen(PORT, HOST, () => {
  const count = getProducts().length;
  console.log(`[arca] API آماده است: http://${HOST}:${PORT}  (${count} قطعه)`);
  setTimeout(runDailyBackup, 8000);
  setInterval(runDailyBackup, 6 * 60 * 60 * 1000).unref();
});

const shutdown = () => {
  server.close(() => {
    try {
      db.close();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
