/* =========================================================
   دادهٔ فروشگاه — از سرور خوانده می‌شود و بین صفحه‌ها مشترک است
   ========================================================= */
import { api, setToken, getToken, getCustomerToken, setCustomerToken } from './api.js';
import {
  DEFAULT_SETTINGS,
  SEED_CATEGORIES,
  KIND_LABELS,
  KIND_OPTIONS,
  ORDER_STATUSES,
  money,
  faNum,
} from './defaults.js';

export { DEFAULT_SETTINGS, SEED_CATEGORIES, KIND_LABELS, KIND_OPTIONS, ORDER_STATUSES, money, faNum };

const shop = {
  products: [],
  categories: SEED_CATEGORIES.map((category) => ({ ...category })),
  settings: { ...DEFAULT_SETTINGS },
  loaded: false,
};

export function state() {
  return shop;
}

/* ---------------- public ---------------- */

export async function loadShop() {
  const data = await api('/shop');
  shop.products = (data.products || []).map((product) => ({
    ...product,
    image: product.image || null,
    images: Array.isArray(product.images) ? product.images : [],
  }));
  shop.categories = Array.isArray(data.categories) && data.categories.length ? data.categories : SEED_CATEGORIES.map((c) => ({ ...c }));
  shop.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  shop.loaded = true;
  return shop;
}

export async function loadProduct(id) {
  return api(`/products/${encodeURIComponent(id)}`);
}

export function categoryName(key) {
  return shop.categories.find((category) => category.key === key)?.name || 'سایر';
}

export function productById(id) {
  return shop.products.find((product) => product.id === id) || null;
}

export function productCountByCategory(key) {
  return shop.products.filter((product) => product.category === key).length;
}

export function makeId(prefix = 'pt') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/* جست‌وجوی فارسی‌پسند: ی/ي، ک/ك، نیم‌فاصله و ارقام فارسی/عربی */
const DIGITS = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

export function normalize(input) {
  return String(input ?? '')
    .replace(/[۰-۹٠-٩]/g, (digit) => DIGITS[digit] || digit)
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[^\w\u0600-\u06FF.+/ -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function searchText(product) {
  const specs = (product.specs || []).map(([key, value]) => `${key} ${value}`).join(' ');
  return normalize(
    `${product.name || ''} ${product.sku || ''} ${product.desc || ''} ${categoryName(product.category)} ${specs} ${(product.features || []).join(' ')}`
  );
}

/* قیمت هر واحد با احتساب قیمت عمده */
export function unitPrice(product, qty) {
  const count = Number(qty) || 1;
  const wholesale = Number(product?.wholesalePrice) || 0;
  const min = Number(product?.wholesaleMin) || 0;
  if (wholesale > 0 && min >= 2 && count >= min) return wholesale;
  return Number(product?.price) || 0;
}

export function wholesaleApplies(product, qty) {
  return unitPrice(product, qty) < (Number(product?.price) || 0);
}

export function stockInfo(stock) {
  const count = Number(stock) || 0;
  if (count <= 0) return { cls: 'out', text: 'ناموجود' };
  if (count <= 5) return { cls: 'low', text: `تنها ${faNum(count)} ${'عدد'}` };
  return { cls: '', text: 'موجود در انبار' };
}

/* ---------------- auth ---------------- */

export const hasToken = () => Boolean(getToken());

export async function adminLogin(password) {
  const data = await api('/auth/login', { method: 'POST', body: { password } });
  setToken(data.token);
  return data;
}

export async function adminLogout() {
  try {
    await api('/auth/logout', { method: 'POST', admin: true });
  } catch {
    /* ignore */
  }
  setToken('');
}

export async function adminCheck() {
  if (!getToken()) return false;
  try {
    const data = await api('/auth/me', { admin: true });
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

export async function adminChangePassword(current, password) {
  await api('/admin/password', { method: 'POST', body: { current, password }, admin: true });
  setToken('');
}

/* ---------------- customer accounts ---------------- */

export const hasCustomerToken = () => Boolean(getCustomerToken());

export async function customerRegister(payload) {
  const data = await api('/customer/register', { method: 'POST', body: payload });
  setCustomerToken(data.token);
  return data.customer;
}

export async function customerLogin(phone, password) {
  const data = await api('/customer/login', { method: 'POST', body: { phone, password } });
  setCustomerToken(data.token);
  return data.customer;
}

export async function customerLogout() {
  try {
    await api('/customer/logout', { method: 'POST', customer: true });
  } catch {
    /* ignore */
  }
  setCustomerToken('');
}

export async function customerMe() {
  if (!getCustomerToken()) return null;
  try {
    const data = await api('/customer/me', { customer: true });
    return data.customer || null;
  } catch {
    setCustomerToken('');
    return null;
  }
}

export async function customerOrders() {
  const data = await api('/customer/orders', { customer: true });
  return data.orders || [];
}

export async function customerUpdateProfile(patch) {
  const data = await api('/customer/profile', { method: 'PATCH', body: patch, customer: true });
  return data.customer;
}

export async function customerChangePassword(current, password) {
  await api('/customer/password', { method: 'POST', body: { current, password }, customer: true });
  setCustomerToken('');
}

/* ---------------- admin data ---------------- */

export async function adminLoad() {
  const data = await api('/admin/catalog', { admin: true });
  shop.products = data.products || [];
  shop.categories = data.categories?.length ? data.categories : SEED_CATEGORIES.map((c) => ({ ...c }));
  shop.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  shop.loaded = true;
  return {
    products: shop.products,
    categories: shop.categories,
    settings: shop.settings,
    orders: data.orders || [],
    messages: data.messages || [],
    subscribers: data.subscribers || [],
    customers: data.customers || [],
  };
}

export async function adminSaveProduct(product) {
  const exists = Boolean(productById(product.id));
  const data = await api(exists ? `/admin/products/${encodeURIComponent(product.id)}` : '/admin/products', {
    method: exists ? 'PUT' : 'POST',
    body: product,
    admin: true,
  });
  const saved = data.product;
  const index = shop.products.findIndex((item) => item.id === saved.id);
  if (index >= 0) shop.products[index] = saved;
  else shop.products.unshift(saved);
  return saved;
}

export async function adminDeleteProduct(id) {
  await api(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE', admin: true });
  shop.products = shop.products.filter((product) => product.id !== id);
}

export async function adminSaveCategories(list) {
  const data = await api('/admin/categories', { method: 'PUT', body: { categories: list }, admin: true });
  shop.categories = data.categories || list;
  return shop.categories;
}

export async function adminDeleteCategory(key) {
  await api(`/admin/categories/${encodeURIComponent(key)}`, { method: 'DELETE', admin: true });
  shop.categories = shop.categories.filter((category) => category.key !== key);
}

export async function adminSaveSettings(settings) {
  const data = await api('/admin/settings', { method: 'PUT', body: { settings }, admin: true });
  shop.settings = { ...DEFAULT_SETTINGS, ...data.settings };
  return shop.settings;
}

export async function adminOrders() {
  const data = await api('/admin/orders', { admin: true });
  return data.orders || [];
}

export async function adminAlerts() {
  return api('/admin/alerts', { admin: true });
}

export async function adminSmsTest(phone) {
  return api('/admin/sms/test', { method: 'POST', body: { phone }, admin: true });
}

export async function adminSetOrderStatus(code, status) {
  const data = await api(`/admin/orders/${encodeURIComponent(code)}`, { method: 'PATCH', body: { status }, admin: true });
  return data.order;
}

export async function adminDeleteOrder(code) {
  await api(`/admin/orders/${encodeURIComponent(code)}`, { method: 'DELETE', admin: true });
}

export async function adminSaveOrder(code, order) {
  const data = code
    ? await api(`/admin/orders/${encodeURIComponent(code)}`, { method: 'PATCH', body: order, admin: true })
    : await api('/admin/orders', { method: 'POST', body: order, admin: true });
  return data.order;
}

export async function adminSaveCustomer(id, patch) {
  const data = await api(`/admin/customers/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch, admin: true });
  return data.customer;
}

export async function adminDeleteCustomer(id) {
  await api(`/admin/customers/${encodeURIComponent(id)}`, { method: 'DELETE', admin: true });
}

export async function adminMessages() {
  const data = await api('/admin/messages', { admin: true });
  return { messages: data.messages || [], subscribers: data.subscribers || [] };
}

export async function adminSetMessageHandled(id, handled) {
  const data = await api(`/admin/messages/${encodeURIComponent(id)}`, { method: 'PATCH', body: { handled }, admin: true });
  return data.message;
}

export async function adminDeleteMessage(id) {
  await api(`/admin/messages/${encodeURIComponent(id)}`, { method: 'DELETE', admin: true });
}

export async function adminDeleteSubscriber(email) {
  await api(`/admin/subscribers/${encodeURIComponent(email)}`, { method: 'DELETE', admin: true });
}

export async function adminBackup() {
  return api('/admin/backup', { admin: true });
}

export async function adminReset() {
  await api('/admin/reset', { method: 'POST', admin: true });
}

export async function adminBackups() {
  return api('/admin/backups', { admin: true });
}

export async function adminRunBackup() {
  return api('/admin/backups', { method: 'POST', admin: true });
}

export async function adminDownloadBackup(name) {
  const response = await fetch(`/api/admin/backups/${encodeURIComponent(name)}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!response.ok) throw new Error('دریافت نسخهٔ پشتیبان انجام نشد.');
  return response.blob();
}

export async function adminRestore(payload) {
  return api('/admin/restore', { method: 'POST', body: payload, admin: true });
}

export async function uploadImage(dataUrl) {
  const data = await api('/admin/uploads', { method: 'POST', body: { dataUrl }, admin: true });
  return data.url;
}
