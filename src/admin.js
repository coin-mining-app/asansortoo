import './styles.css';
import './admin.css';
import './admin-extra.css';
import {
  state,
  adminLogin,
  adminLogout,
  adminCheck,
  adminChangePassword,
  adminLoad,
  adminSaveProduct,
  adminDeleteProduct,
  adminSaveCategories,
  adminDeleteCategory,
  adminSaveSettings,
  adminSetOrderStatus,
  adminDeleteOrder,
  adminSaveOrder,
  adminSetMessageHandled,
  adminDeleteMessage,
  adminDeleteSubscriber,
  adminSaveCustomer,
  adminDeleteCustomer,
  adminBackup,
  adminRestore,
  adminReset,
  adminAlerts,
  adminSmsTest,
  adminBackups,
  adminRunBackup,
  adminDownloadBackup,
  uploadImage,
  money,
  faNum,
  categoryName,
  productById,
  makeId,
  KIND_LABELS,
  KIND_OPTIONS,
  ORDER_STATUSES,
} from './store.js';
import { KIND_FIELDS, FINISHES, defaultParams } from './partsModel.js';
import { PartViewer } from './viewer.js';
import { toast, $, $$, faDate, faDateTime, digits, phoneHref, whatsappHref, escapeHtml } from './ui.js';
import { thumbUrl } from './thumbs.js';

const shop = state();
let data = { products: [], categories: [], settings: {}, orders: [], messages: [], subscribers: [], customers: [] };

/* ================= helpers ================= */

const statusPill = (status) => {
  const cls = status === 'delivered' ? 'green' : status === 'canceled' ? 'red' : status === 'new' ? 'gold' : '';
  return `<span class="pill ${cls}">${ORDER_STATUSES[status] || status}</span>`;
};

async function guarded(action) {
  try {
    await action();
  } catch (error) {
    if (error.status === 401) {
      $('#login').classList.add('open');
      toast('نشست شما منقضی شده؛ دوباره وارد شوید.');
      return;
    }
    toast(error.message || 'خطایی رخ داد');
  }
}

/* ================= tabs ================= */

const TITLES = {
  dashboard: ['داشبورد', 'نمای کلی فروشگاه'],
  products: ['محصولات', 'افزودن، ویرایش و حذف قطعات'],
  orders: ['سفارش‌ها', 'ویرایش سفارش‌ها، اقلام و وضعیت ارسال'],
  customers: ['مشتریان', 'حساب‌های کاربری، خریداران و ویرایش اطلاعات'],
  messages: ['درخواست‌ها', 'استعلام قیمت، مشاوره و خبرنامه'],
  categories: ['دسته‌بندی‌ها', 'گروه‌بندی قطعات فروشگاه'],
  settings: ['تنظیمات سایت', 'متن‌ها، تماس، شرایط فروش و پشتیبان‌گیری'],
};

function switchTab(tab) {
  $$('.admin-nav-item').forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
  if (tab === 'orders') localStorage.setItem(SEEN_KEY, new Date().toISOString());
  $$('.tab-panel').forEach((panel) => panel.classList.toggle('active', panel.dataset.panel === tab));
  const [title, sub] = TITLES[tab] || TITLES.dashboard;
  $('#page-title').textContent = title;
  $('#page-sub').textContent = sub;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('#admin-nav').addEventListener('click', (event) => {
  const button = event.target.closest('[data-tab]');
  if (button) switchTab(button.dataset.tab);
});
document.body.addEventListener('click', (event) => {
  const go = event.target.closest('[data-goto]');
  if (go) switchTab(go.dataset.goto);
});
$$('[data-quick]').forEach((button) =>
  button.addEventListener('click', () => {
    if (button.dataset.quick === 'new-product') openEditor(null);
  })
);

/* ================= loading ================= */

function applyData(next) {
  data = next;
  shop.products = next.products;
  shop.categories = next.categories;
  shop.settings = next.settings;
  fillCategorySelects();
  renderProducts();
  renderOrders();
  renderCustomers();
  renderMessages();
  renderCategories();
  renderSettings();
  renderDashboard();
}

async function loadAll() {
  $('#save-state').textContent = 'در حال دریافت داده‌ها…';
  const next = await adminLoad();
  applyData(next);
  $('#save-state').textContent = 'متصل به سرور';
  startAlerts();
  loadBackups();
}

$('#refresh-data').addEventListener('click', () =>
  guarded(async () => {
    await loadAll();
    toast('داده‌ها به‌روز شد');
  })
);

/* ================= dashboard ================= */

function renderDashboard() {
  const stockValue = data.products.reduce((sum, product) => sum + product.price * product.stock, 0);
  const activeOrders = data.orders.filter((order) => order.status !== 'canceled');
  const revenue = activeOrders.reduce((sum, order) => sum + (order.total || 0), 0);
  const lowStock = data.products.filter((product) => product.stock <= 5);
  const openMessages = data.messages.filter((message) => !message.handled);

  const kpis = [
    { label: 'قطعات فروشگاه', value: faNum(data.products.length) },
    { label: 'ارزش موجودی انبار', value: money(stockValue) },
    { label: 'سفارش‌های ثبت‌شده', value: faNum(data.orders.length) },
    { label: 'جمع سفارش‌ها', value: money(revenue) },
    { label: 'درخواست‌های رسیدگی‌نشده', value: faNum(openMessages.length), danger: openMessages.length > 0 },
    { label: 'کم‌موجود / ناموجود', value: faNum(lowStock.length), danger: true },
  ];
  $('#kpi-grid').innerHTML = kpis
    .map((kpi) => `<div class="kpi${kpi.danger ? ' danger' : ''}"><span>${kpi.label}</span><b>${kpi.value}</b></div>`)
    .join('');

  $('#dash-orders').innerHTML = data.orders.length
    ? data.orders
        .slice(0, 4)
        .map(
          (order) => `
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(order.name) || 'سفارش'}</b>
          <small>${order.code} • ${faDate(order.at)} • ${faNum(order.items?.length || 0)} قلم</small>
        </div>
        <span class="row-price">${money(order.total)}</span>
        ${statusPill(order.status)}
      </div>`
        )
        .join('')
    : '<div class="muted-empty">هنوز سفارشی ثبت نشده است.</div>';

  $('#dash-messages').innerHTML = data.messages.length
    ? data.messages
        .slice(0, 4)
        .map(
          (message) => `
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(message.name)} • ${escapeHtml(message.phone)}</b>
          <small>${message.kind === 'inquiry' ? 'استعلام قیمت' : 'مشاوره'}${
            message.productName ? ` • ${message.productName}` : ''
          } • ${faDate(message.at)}</small>
        </div>
        <span class="pill ${message.handled ? 'green' : 'gold'}">${message.handled ? 'رسیدگی شد' : 'جدید'}</span>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">درخواستی ثبت نشده است.</div>';

  $('#nav-products-count').textContent = faNum(data.products.length);
  $('#nav-orders-count').textContent = faNum(data.orders.length);
  $('#nav-messages-count').textContent = faNum(openMessages.length);
}

/* ================= products ================= */

const productFilter = { q: '', cat: 'all', stock: 'all' };

function fillCategorySelects() {
  const options = data.categories.map((category) => `<option value="${category.key}">${category.name}</option>`).join('');
  $('#admin-filter').innerHTML = `<option value="all">همه دسته‌ها</option>${options}`;
  $('#p-category').innerHTML = options;
  $('#admin-filter').value = productFilter.cat;
}

function renderProducts() {
  const query = productFilter.q.trim().toLowerCase();
  const items = data.products.filter((product) => {
    if (productFilter.cat !== 'all' && product.category !== productFilter.cat) return false;
    if (productFilter.stock === 'in' && product.stock <= 0) return false;
    if (productFilter.stock === 'low' && (product.stock <= 0 || product.stock > 5)) return false;
    if (productFilter.stock === 'out' && product.stock > 0) return false;
    if (query && !`${product.name} ${product.sku || ''} ${product.desc || ''}`.toLowerCase().includes(query)) return false;
    return true;
  });

  $('#products-table tbody').innerHTML = items
    .map(
      (product) => `
      <tr>
        <td>
          <div class="product-cell">
            <img src="${thumbUrl(product)}" alt="${product.name}" loading="lazy" />
            <div><b>${product.name}</b><small>${KIND_LABELS[product.kind] || ''}</small></div>
          </div>
        </td>
        <td><span class="pill">${categoryName(product.category)}</span></td>
        <td>${product.inquiry ? '<span class="pill gold">استعلامی</span>' : money(product.price)}</td>
        <td>${
          product.stock <= 0
            ? '<span class="pill red">ناموجود</span>'
            : product.stock <= 5
              ? `<span class="pill gold">${faNum(product.stock)}</span>`
              : `<span class="pill green">${faNum(product.stock)}</span>`
        }</td>
        <td><span class="sku">${product.sku || '—'}</span></td>
        <td>
          <div class="row-actions">
            <button class="icon-btn" data-edit="${product.id}" title="ویرایش">✎</button>
            <a class="icon-btn" href="/product.html?id=${encodeURIComponent(product.id)}" target="_blank" title="دیدن در سایت">↗</a>
            <button class="icon-btn danger" data-del="${product.id}" title="حذف">🗑</button>
          </div>
        </td>
      </tr>`
    )
    .join('');

  $('#products-empty').hidden = items.length > 0;
  $('#products-summary').textContent = `${faNum(items.length)} از ${faNum(data.products.length)} قطعه`;
}

$('#admin-search').addEventListener('input', (event) => {
  productFilter.q = event.target.value;
  renderProducts();
});
$('#admin-filter').addEventListener('change', (event) => {
  productFilter.cat = event.target.value;
  renderProducts();
});
$('#admin-stock-filter').addEventListener('change', (event) => {
  productFilter.stock = event.target.value;
  renderProducts();
});
$('#new-product').addEventListener('click', () => openEditor(null));

$('#products-table').addEventListener('click', (event) => {
  const edit = event.target.closest('[data-edit]');
  const del = event.target.closest('[data-del]');
  if (edit) openEditor(edit.dataset.edit);
  if (del) removeProduct(del.dataset.del);
});

function removeProduct(id) {
  const product = productById(id);
  if (!product) return;
  if (!confirm(`قطعه «${product.name}» برای همیشه حذف شود؟`)) return;
  guarded(async () => {
    await adminDeleteProduct(id);
    data.products = shop.products;
    renderProducts();
    renderDashboard();
    toast('قطعه حذف شد');
  });
}

/* ================= categories ================= */

function renderCategories() {
  $('#category-list').innerHTML = data.categories
    .map((category) => {
      const count = data.products.filter((product) => product.category === category.key).length;
      return `
      <div class="row-item" data-cat="${category.key}">
        <div class="cat-row" style="flex:1">
          <input value="${category.name}" data-cat-name="${category.key}" aria-label="نام دسته" />
          <span class="pill">${faNum(count)} قطعه</span>
        </div>
        <div class="row-actions">
          <button class="icon-btn danger" data-cat-del="${category.key}" title="حذف دسته">🗑</button>
        </div>
      </div>`;
    })
    .join('');
}

$('#category-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = $('#category-name').value.trim();
  if (!name) return;
  const key = `cat-${Date.now().toString(36).slice(-5)}`;
  guarded(async () => {
    data.categories = await adminSaveCategories([...data.categories, { key, name }]);
    $('#category-name').value = '';
    fillCategorySelects();
    renderCategories();
    renderSettings();
    toast('دسته اضافه شد');
  });
});

$('#category-list').addEventListener('change', (event) => {
  const input = event.target.closest('[data-cat-name]');
  if (!input) return;
  const key = input.dataset.catName;
  const name = input.value.trim();
  if (!name) return;
  guarded(async () => {
    data.categories = await adminSaveCategories(data.categories.map((category) => (category.key === key ? { ...category, name } : category)));
    fillCategorySelects();
    renderProducts();
    toast('نام دسته ذخیره شد');
  });
});

$('#category-list').addEventListener('click', (event) => {
  const del = event.target.closest('[data-cat-del]');
  if (!del) return;
  const key = del.dataset.catDel;
  const count = data.products.filter((product) => product.category === key).length;
  if (count > 0) {
    toast(`این دسته ${faNum(count)} قطعه دارد؛ اول دستهٔ آن‌ها را تغییر دهید.`);
    return;
  }
  if (data.categories.length <= 1) {
    toast('حداقل یک دسته باید بماند.');
    return;
  }
  guarded(async () => {
    await adminDeleteCategory(key);
    data.categories = shop.categories;
    fillCategorySelects();
    renderCategories();
    toast('دسته حذف شد');
  });
});

/* ================= orders ================= */

const orderFilter = { status: 'all', q: '' };

function renderOrders() {
  const query = orderFilter.q.trim().toLowerCase();
  const items = data.orders.filter((order) => {
    if (orderFilter.status !== 'all' && order.status !== orderFilter.status) return false;
    if (query && !`${order.code} ${order.name} ${order.phone} ${order.city || ''}`.toLowerCase().includes(query)) return false;
    return true;
  });

  $('#orders-list').innerHTML = items.length
    ? items
        .map(
          (order) => `
      <div class="row-item order-row" data-order="${order.code}">
        <div class="row-main">
          <b>${escapeHtml(order.name)} • <a href="${phoneHref(order.phone)}">${escapeHtml(order.phone)}</a></b>
          <small>${order.code} • ${faDateTime(order.at)}${order.city ? ` • ${escapeHtml(order.city)}` : ''}</small>
          <small>${escapeHtml(order.address) || '—'}${order.postal ? ` • کد پستی ${escapeHtml(order.postal)}` : ''}</small>
          ${order.note ? `<small class="order-note">یادداشت: ${escapeHtml(order.note)}</small>` : ''}
          <div class="order-items">
            ${(order.items || [])
              .map((item) => `<span><span>${item.name} × ${faNum(item.qty)}</span><span>${money(item.price * item.qty)}</span></span>`)
              .join('')}
          </div>
        </div>
        <span class="row-price">${money(order.total)}</span>
        <select data-order-status="${order.code}" style="width: auto; min-width: 130px; height: 38px">
          ${Object.entries(ORDER_STATUSES)
            .map(([value, label]) => `<option value="${value}" ${order.status === value ? 'selected' : ''}>${label}</option>`)
            .join('')}
        </select>
        <button class="icon-btn" data-order-print="${order.code}" title="چاپ فاکتور">🖨</button>
        <button class="icon-btn" data-order-edit="${order.code}" title="ویرایش سفارش">✎</button>
        <button class="icon-btn danger" data-order-del="${order.code}" title="حذف سفارش">🗑</button>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">سفارشی با این فیلتر پیدا نشد.</div>';
}

$('#order-filter').addEventListener('change', (event) => {
  orderFilter.status = event.target.value;
  renderOrders();
});
$('#order-search').addEventListener('input', (event) => {
  orderFilter.q = event.target.value;
  renderOrders();
});

$('#orders-list').addEventListener('change', (event) => {
  const select = event.target.closest('[data-order-status]');
  if (!select) return;
  guarded(async () => {
    const updated = await adminSetOrderStatus(select.dataset.orderStatus, select.value);
    data.orders = data.orders.map((order) => (order.code === updated.code ? { ...order, status: updated.status } : order));
    renderDashboard();
    toast('وضعیت سفارش به‌روز شد');
  });
});

$('#orders-list').addEventListener('click', (event) => {
  const print = event.target.closest('[data-order-print]');
  if (print) {
    const order = data.orders.find((item) => item.code === print.dataset.orderPrint);
    if (order) printInvoice(order);
    return;
  }
  const edit = event.target.closest('[data-order-edit]');
  if (edit) {
    openOrderEditor(edit.dataset.orderEdit);
    return;
  }
  const del = event.target.closest('[data-order-del]');
  if (!del) return;
  if (!confirm('این سفارش حذف شود؟')) return;
  guarded(async () => {
    await adminDeleteOrder(del.dataset.orderDel);
    data.orders = data.orders.filter((order) => order.code !== del.dataset.orderDel);
    renderOrders();
    renderDashboard();
    toast('سفارش حذف شد');
  });
});

/* ================= customers ================= */

const customerFilter = { q: '' };

/* آمار هر شماره از سفارش‌ها؛ کلید هر سفارش شناسهٔ حساب یا شمارهٔ تماس است */
function customerStats() {
  const map = new Map();
  for (const order of data.orders) {
    const key = order.customerId || order.phoneKey || order.phone || order.code;
    const entry = map.get(key) || {
      key,
      name: order.name,
      phone: order.phone,
      city: order.city || '',
      count: 0,
      total: 0,
      last: order.at,
      lastCode: order.code,
    };
    entry.count += 1;
    if (order.status !== 'canceled') entry.total += order.total || 0;
    if (new Date(order.at) >= new Date(entry.last)) {
      entry.last = order.at;
      entry.lastCode = order.code;
      entry.name = order.name;
      entry.phone = order.phone;
      entry.city = order.city || entry.city;
    }
    map.set(key, entry);
  }
  return map;
}

/* حساب‌های ثبت‌نام‌شده + خریداران مهمان که فقط سفارش دارند */
function customerRows() {
  const stats = customerStats();
  const accounts = (data.customers || []).map((account) => {
    const stat = stats.get(account.id) || null;
    return {
      id: account.id,
      account,
      name: account.name,
      phone: account.phone || account.id,
      city: account.city || '',
      blocked: Boolean(account.blocked),
      count: stat?.count || 0,
      total: stat?.total || 0,
      last: stat?.last || account.at,
    };
  });
  const accountKeys = new Set(accounts.map((account) => account.id));
  const guests = [...stats.values()]
    .filter((stat) => !accountKeys.has(stat.key))
    .map((stat) => ({ id: stat.key, account: null, ...stat, blocked: false }));
  return { accounts, guests, all: [...accounts, ...guests] };
}

function renderCustomers() {
  const query = customerFilter.q.trim().toLowerCase();
  const { accounts, guests, all } = customerRows();
  const items = all.filter(
    (customer) => !query || `${customer.name} ${customer.phone} ${customer.city}`.toLowerCase().includes(query)
  );

  $('#nav-customers-count').textContent = faNum(all.length);
  $('#customers-summary').textContent = `${faNum(accounts.length)} حساب ساخته‌شده • ${faNum(guests.length)} خریدار مهمان`;

  $('#customers-list').innerHTML = items.length
    ? items
        .map((customer) =>
          customer.account
            ? `
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(customer.name)} • <a href="${phoneHref(customer.phone)}">${escapeHtml(customer.phone)}</a></b>
          <small>${customer.city ? `${escapeHtml(customer.city)} • ` : ''}${customer.account.email ? `${escapeHtml(customer.account.email)} • ` : ''}${faNum(customer.count)} سفارش • آخرین خرید ${faDate(customer.last)}</small>
        </div>
        <span class="pill ${customer.blocked ? 'red' : 'green'}">${customer.blocked ? 'غیرفعال' : 'حساب ساخته'}</span>
        <span class="row-price">${money(customer.total)}</span>
        <div class="row-actions">
          <button class="icon-btn" data-cust-edit="${escapeHtml(customer.id)}" title="ویرایش حساب">✎</button>
          <a class="icon-btn" href="${whatsappHref(customer.phone)}" target="_blank" rel="noopener" title="واتساپ">◉</a>
          <button class="btn ghost small" data-cust-orders="${escapeHtml(customer.phone)}">سفارش‌ها</button>
          <button class="icon-btn danger" data-cust-del="${escapeHtml(customer.id)}" title="حذف حساب">🗑</button>
        </div>
      </div>`
            : `
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(customer.name)} • <a href="${phoneHref(customer.phone)}">${escapeHtml(customer.phone)}</a></b>
          <small>${customer.city ? `${escapeHtml(customer.city)} • ` : ''}${faNum(customer.count)} سفارش • آخرین خرید ${faDate(customer.last)}</small>
        </div>
        <span class="pill">بدون حساب</span>
        <span class="row-price">${money(customer.total)}</span>
        <div class="row-actions">
          <a class="icon-btn" href="${whatsappHref(customer.phone)}" target="_blank" rel="noopener" title="واتساپ">◉</a>
          <button class="btn ghost small" data-cust-orders="${escapeHtml(customer.phone)}">سفارش‌ها</button>
        </div>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">هنوز مشتری‌ای ثبت نشده است.</div>';
}

$('#customer-search').addEventListener('input', (event) => {
  customerFilter.q = event.target.value;
  renderCustomers();
});

$('#customers-list').addEventListener('click', (event) => {
  const go = event.target.closest('[data-cust-orders]');
  if (go) {
    orderFilter.q = go.dataset.custOrders;
    orderFilter.status = 'all';
    $('#order-search').value = orderFilter.q;
    $('#order-filter').value = 'all';
    switchTab('orders');
    renderOrders();
    return;
  }
  const edit = event.target.closest('[data-cust-edit]');
  if (edit) {
    openCustomerEditor(edit.dataset.custEdit);
    return;
  }
  const del = event.target.closest('[data-cust-del]');
  if (!del) return;
  if (!confirm('حساب این مشتری حذف شود؟ سفارش‌های او در پنل می‌مانند.')) return;
  guarded(async () => {
    await adminDeleteCustomer(del.dataset.custDel);
    data.customers = (data.customers || []).filter((customer) => customer.id !== del.dataset.custDel);
    renderCustomers();
    renderDashboard();
    toast('حساب مشتری حذف شد');
  });
});

/* ---------------- customer editor ---------------- */

const customerModal = $('#customer-editor');
let editingCustomerId = null;

function openCustomerEditor(id) {
  const account = (data.customers || []).find((customer) => customer.id === id);
  if (!account) return;
  editingCustomerId = id;
  $('#cu-title').textContent = account.name || 'ویرایش حساب';
  $('#cu-sub').textContent = `ساخت حساب: ${faDate(account.at)} • ${faNum(account.id)}`;
  $('#cu-name').value = account.name || '';
  $('#cu-phone').value = account.phone || '';
  $('#cu-email').value = account.email || '';
  $('#cu-city').value = account.city || '';
  $('#cu-postal').value = account.postal || '';
  $('#cu-address').value = account.address || '';
  $('#cu-blocked').checked = Boolean(account.blocked);
  $('#cu-password').value = '';
  customerModal.classList.add('open');
  customerModal.setAttribute('aria-hidden', 'false');
}

function closeCustomerEditor() {
  customerModal.classList.remove('open');
  customerModal.setAttribute('aria-hidden', 'true');
}

$$('[data-cust-close]').forEach((element) => element.addEventListener('click', closeCustomerEditor));

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && customerModal.classList.contains('open')) closeCustomerEditor();
});

$('#customer-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!editingCustomerId) return;
  const payload = {
    name: $('#cu-name').value.trim(),
    phone: $('#cu-phone').value.trim(),
    email: $('#cu-email').value.trim(),
    city: $('#cu-city').value.trim(),
    postal: $('#cu-postal').value.trim(),
    address: $('#cu-address').value.trim(),
    blocked: $('#cu-blocked').checked,
  };
  const password = $('#cu-password').value.trim();
  if (password) payload.password = password;

  guarded(async () => {
    const saved = await adminSaveCustomer(editingCustomerId, payload);
    data.customers = (data.customers || []).map((customer) => (customer.id === saved.id ? saved : customer));
    closeCustomerEditor();
    renderCustomers();
    toast(password ? 'حساب و رمز مشتری ذخیره شد' : 'حساب مشتری ذخیره شد');
  });
});

/* ================= order editor ================= */

const orderModal = $('#order-editor');
let orderCode = null;
let orderItems = [];

function orderItemsTotal() {
  return orderItems.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
}

function renderOrderItems() {
  $('#order-edit-items').innerHTML = orderItems.length
    ? orderItems
        .map(
          (item, index) => `
      <div class="order-edit-item" data-oi="${index}">
        <div class="oei-head">
          <b>${escapeHtml(item.name)}</b>
          <span class="fine">${money((Number(item.price) || 0) * (Number(item.qty) || 0))}</span>
          <button type="button" class="icon-btn danger" data-oi-del="${index}" title="حذف قلم">×</button>
        </div>
        <div class="oei-fields">
          <label>تعداد<input type="number" min="1" max="999" value="${item.qty}" data-oi-qty="${index}" /></label>
          <label>قیمت واحد (تومان)<input type="number" min="0" step="1000" value="${item.price}" data-oi-price="${index}" /></label>
        </div>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">هیچ قلمی ندارد؛ از پایین اضافه کنید.</div>';
  $('#order-total').textContent = money(orderItemsTotal());
}

function fillOrderProductSelect() {
  $('#oi-product').innerHTML = data.products
    .filter((product) => !product.inquiry)
    .map((product) => `<option value="${product.id}">${escapeHtml(product.name)} — ${money(product.price)}</option>`)
    .join('');
}

function openOrderEditor(code) {
  const order = code ? data.orders.find((item) => item.code === code) : null;
  orderCode = order ? order.code : null;
  orderItems = order ? JSON.parse(JSON.stringify(order.items || [])) : [];

  $('#order-editor-title').textContent = order ? 'ویرایش سفارش' : 'سفارش جدید';
  $('#order-editor-code').textContent = order ? `${order.code} • ${faDateTime(order.at)}` : 'با ذخیره، کد سفارش ساخته می‌شود.';
  $('#o-name').value = order?.name || '';
  $('#o-phone').value = order?.phone || '';
  $('#o-city').value = order?.city || '';
  $('#o-postal').value = order?.postal || '';
  $('#o-address').value = order?.address || '';
  $('#o-note').value = order?.note || '';
  $('#o-status').innerHTML = Object.entries(ORDER_STATUSES)
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join('');
  $('#o-status').value = order?.status || 'new';
  $('#o-delete').hidden = !order;

  fillOrderProductSelect();
  renderOrderItems();

  orderModal.classList.add('open');
  orderModal.setAttribute('aria-hidden', 'false');
  setTimeout(() => $('#o-name').focus(), 60);
}

function closeOrderEditor() {
  orderModal.classList.remove('open');
  orderModal.setAttribute('aria-hidden', 'true');
}

$$('[data-order-close]').forEach((element) => element.addEventListener('click', closeOrderEditor));
$('#new-order').addEventListener('click', () => openOrderEditor(null));

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && orderModal.classList.contains('open')) closeOrderEditor();
});

$('#order-edit-items').addEventListener('input', (event) => {
  const qty = event.target.closest('[data-oi-qty]');
  const price = event.target.closest('[data-oi-price]');
  if (qty) orderItems[Number(qty.dataset.oiQty)].qty = Math.max(1, Number(qty.value) || 1);
  if (price) orderItems[Number(price.dataset.oiPrice)].price = Math.max(0, Number(price.value) || 0);
  if (qty || price) {
    const row = event.target.closest('[data-oi]');
    const item = orderItems[Number(row?.dataset.oi)];
    if (row && item) row.querySelector('.oei-head .fine').textContent = money((Number(item.price) || 0) * (Number(item.qty) || 0));
    $('#order-total').textContent = money(orderItemsTotal());
  }
});

$('#order-edit-items').addEventListener('click', (event) => {
  const del = event.target.closest('[data-oi-del]');
  if (!del) return;
  orderItems.splice(Number(del.dataset.oiDel), 1);
  renderOrderItems();
});

$('#oi-add').addEventListener('click', () => {
  const product = data.products.find((item) => item.id === $('#oi-product').value);
  if (!product) return;
  const qty = Math.max(1, Number($('#oi-qty').value) || 1);
  orderItems.push({ id: product.id, name: product.name, sku: product.sku || '', unit: product.unit || 'عدد', price: product.price, qty, color: product.model?.color || null });
  $('#oi-qty').value = 1;
  renderOrderItems();
});

$('#order-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!orderItems.length) {
    toast('حداقل یک قلم به سفارش اضافه کنید.');
    return;
  }
  const payload = {
    name: $('#o-name').value.trim(),
    phone: $('#o-phone').value.trim(),
    city: $('#o-city').value.trim(),
    postal: $('#o-postal').value.trim(),
    address: $('#o-address').value.trim(),
    note: $('#o-note').value.trim(),
    status: $('#o-status').value,
    items: orderItems,
  };
  if (!payload.name || !payload.phone) {
    toast('نام و شماره تماس را پر کنید.');
    return;
  }

  guarded(async () => {
    const saved = await adminSaveOrder(orderCode, payload);
    const index = data.orders.findIndex((order) => order.code === saved.code);
    if (index >= 0) data.orders[index] = saved;
    else data.orders.unshift(saved);
    closeOrderEditor();
    renderOrders();
    renderCustomers();
    renderDashboard();
    toast(orderCode ? 'سفارش به‌روز شد' : `سفارش ساخته شد: ${saved.code}`);
  });
});

$('#o-delete').addEventListener('click', () => {
  if (!orderCode) return;
  if (!confirm('این سفارش برای همیشه حذف شود؟')) return;
  guarded(async () => {
    await adminDeleteOrder(orderCode);
    data.orders = data.orders.filter((order) => order.code !== orderCode);
    closeOrderEditor();
    renderOrders();
    renderCustomers();
    renderDashboard();
    toast('سفارش حذف شد');
  });
});

/* ================= messages ================= */

function renderMessages() {
  $('#messages-list').innerHTML = data.messages.length
    ? data.messages
        .map(
          (message) => `
      <div class="row-item message-row">
        <div class="row-main">
          <b>${escapeHtml(message.name)} • <a href="${phoneHref(message.phone)}">${escapeHtml(message.phone)}</a></b>
          <small>
            <span class="pill ${message.kind === 'inquiry' ? 'gold' : ''}">${message.kind === 'inquiry' ? 'استعلام قیمت' : 'مشاوره'}</span>
            ${faDateTime(message.at)}
            ${message.email ? ` • ${escapeHtml(message.email)}` : ''}
          </small>
          ${message.productName ? `<small>قطعه: ${escapeHtml(message.productName)} • تعداد: ${faNum(message.qty)}</small>` : ''}
          ${message.text ? `<p class="message-text">${escapeHtml(message.text)}</p>` : ''}
        </div>
        <div class="row-actions message-actions">
          <a class="icon-btn" href="${whatsappHref(message.phone)}" target="_blank" rel="noopener" title="واتساپ">◉</a>
          <button class="btn ghost small" data-msg-handle="${message.id}" data-handled="${message.handled ? '1' : '0'}">
            ${message.handled ? 'بازگشت به جدید' : 'رسیدگی شد'}
          </button>
          <button class="icon-btn danger" data-msg-del="${message.id}" title="حذف">🗑</button>
        </div>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">هنوز درخواستی از مشتریان ثبت نشده است.</div>';

  $('#subs-count').textContent = `${faNum(data.subscribers.length)} عضو`;
  $('#subs-list').innerHTML = data.subscribers.length
    ? data.subscribers
        .map(
          (subscriber) => `
      <div class="row-item">
        <div class="row-main"><b>${escapeHtml(subscriber.email)}</b><small>${faDate(subscriber.at)}</small></div>
        <button class="icon-btn danger" data-sub-del="${subscriber.email}" title="حذف">🗑</button>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">هنوز کسی در خبرنامه عضو نشده است.</div>';
}

$('#messages-list').addEventListener('click', (event) => {
  const handle = event.target.closest('[data-msg-handle]');
  const del = event.target.closest('[data-msg-del]');
  if (handle) {
    guarded(async () => {
      const updated = await adminSetMessageHandled(handle.dataset.msgHandle, handle.dataset.handled !== '1');
      data.messages = data.messages.map((message) => (message.id === updated.id ? updated : message));
      renderMessages();
      renderDashboard();
    });
  }
  if (del) {
    if (!confirm('این درخواست حذف شود؟')) return;
    guarded(async () => {
      await adminDeleteMessage(del.dataset.msgDel);
      data.messages = data.messages.filter((message) => message.id !== del.dataset.msgDel);
      renderMessages();
      renderDashboard();
      toast('درخواست حذف شد');
    });
  }
});

$('#subs-list').addEventListener('click', (event) => {
  const del = event.target.closest('[data-sub-del]');
  if (!del) return;
  guarded(async () => {
    await adminDeleteSubscriber(del.dataset.subDel);
    data.subscribers = data.subscribers.filter((subscriber) => subscriber.email !== del.dataset.subDel);
    renderMessages();
    toast('ایمیل حذف شد');
  });
});

/* ================= settings ================= */

function renderSettings() {
  const settings = data.settings;
  $$('[data-setting]').forEach((element) => {
    const key = element.dataset.setting;
    const value = settings[key];
    if (key === 'faq') element.value = (value || []).map((item) => `${item.q}: ${item.a}`).join('\n');
    else element.value = Array.isArray(value) ? value.join('\n') : value ?? '';
  });

  /* ---- تنظیمات پیامک ---- */
  const sms = { ...(settings.sms || {}) };
  $('#s-sms-provider').value = sms.provider === 'kavenegar' ? 'kavenegar' : 'off';
  $('#s-sms-sender').value = sms.sender || '';
  $('#s-sms-admin').value = sms.adminMobile || '';
  $('#s-sms-order').value = sms.orderText || '';
  $('#s-sms-status').value = sms.statusText || '';
  $('#s-sms-admin-text').value = sms.adminText || '';
  $('#s-sms-key').value = '';
  $('#s-sms-key').placeholder = sms.hasKey ? 'کلید ذخیره شده است؛ برای تغییر، کلید تازه را بچسبانید' : 'کلید سرویس را بچسبانید';
  $('#sms-state').textContent = sms.provider === 'kavenegar' && sms.hasKey ? 'سرویس پیامک فعال است.' : 'سرویس پیامک خاموش است؛ پیامکی فرستاده نمی‌شود.';
  if (alerts?.sms) renderSmsLog();

  const stats = [...(settings.stats || [])];
  while (stats.length < 4) stats.push({ value: '', label: '' });
  $('#stats-fields').innerHTML = stats
    .slice(0, 4)
    .map(
      (item, index) => `
      <div class="stat-edit">
        <div class="field"><label>مقدار ${index + 1}</label><input data-stat="value" data-i="${index}" value="${item.value || ''}" /></div>
        <div class="field"><label>برچسب</label><input data-stat="label" data-i="${index}" value="${item.label || ''}" /></div>
      </div>`
    )
    .join('');

  const features = [...(settings.features || [])];
  while (features.length < 6) features.push({ title: '', text: '' });
  $('#features-fields').innerHTML = features
    .slice(0, 6)
    .map(
      (feature, index) => `
      <div class="feature-edit">
        <div class="field"><label>عنوان ${index + 1}</label><input data-feature="title" data-i="${index}" value="${feature.title || ''}" /></div>
        <div class="field"><label>توضیح</label><input data-feature="text" data-i="${index}" value="${feature.text || ''}" /></div>
      </div>`
    )
    .join('');
}

$('#settings-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const next = {};
  $$('[data-setting]').forEach((element) => {
    const key = element.dataset.setting;
    if (key === 'aboutPoints') next[key] = element.value.split('\n').map((line) => line.trim()).filter(Boolean);
    else if (key === 'faq') {
      next[key] = element.value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const at = line.search(/[:：|]/);
          return at < 0 ? null : { q: line.slice(0, at).trim(), a: line.slice(at + 1).trim() };
        })
        .filter((item) => item && item.q && item.a);
    } else next[key] = element.value;
  });

  const stats = [...(data.settings.stats || [])];
  $$('[data-stat]').forEach((element) => {
    const index = Number(element.dataset.i);
    stats[index] = { ...(stats[index] || {}), [element.dataset.stat]: element.value };
  });
  next.stats = stats;

  const features = [...(data.settings.features || [])];
  $$('[data-feature]').forEach((element) => {
    const index = Number(element.dataset.i);
    features[index] = { ...(features[index] || {}), [element.dataset.feature]: element.value };
  });
  next.features = features;

  next.sms = {
    provider: $('#s-sms-provider').value,
    apiKey: $('#s-sms-key').value.trim(),
    sender: $('#s-sms-sender').value.trim(),
    adminMobile: $('#s-sms-admin').value.trim(),
    notifyCustomer: true,
    notifyAdmin: true,
    orderText: $('#s-sms-order').value.trim(),
    statusText: $('#s-sms-status').value.trim(),
    adminText: $('#s-sms-admin-text').value.trim(),
  };

  const pass = $('#s-password').value.trim();
  const currentPass = $('#s-password-current').value.trim();

  if (pass && !currentPass) {
    toast('برای تغییر رمز، رمز فعلی را هم وارد کنید.');
    return;
  }

  guarded(async () => {
    data.settings = await adminSaveSettings(next);
    $('#settings-note').textContent = 'ذخیره شد ✓';
    setTimeout(() => ($('#settings-note').textContent = ''), 3000);
    toast('تنظیمات ذخیره شد');
    renderSettings();

    if (pass) {
      await adminChangePassword(currentPass, pass);
      toast('رمز تغییر کرد؛ دوباره وارد شوید.');
      setTimeout(() => location.reload(), 900);
    }
  });
});

$('#export-data').addEventListener('click', () =>
  guarded(async () => {
    const backup = await adminBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `arca-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    toast('نسخه پشتیبان دانلود شد');
  })
);

$('#import-data').addEventListener('click', () => $('#import-file').click());

$('#import-file').addEventListener('change', (event) => {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (!confirm('داده‌های فعلی این سایت (محصولات، سفارش‌ها، پیام‌ها، خبرنامه و عکس‌ها) با محتوای این فایل جایگزین شود؟')) return;
  guarded(async () => {
    let payload;
    try {
      payload = JSON.parse(await file.text());
    } catch {
      throw new Error('فایل پشتیبان خوانده نشد؛ همان فایل JSON پنل را انتخاب کنید.');
    }
    const result = await adminRestore(payload);
    await loadAll();
    toast(`بازیابی شد: ${faNum(result.products)} قطعه، ${faNum(result.orders)} سفارش، ${faNum(result.uploads)} عکس`);
  });
});

$('#reset-data').addEventListener('click', () => {
  if (!confirm('همهٔ محصولات، دسته‌ها، سفارش‌ها، درخواست‌ها و تنظیمات به حالت اولیه برگردد؟ این کار قابل بازگشت نیست.')) return;
  guarded(async () => {
    await adminReset();
    await loadAll();
    toast('فروشگاه به حالت اولیه بازنشانی شد');
  });
});

/* ================= editor ================= */

const editorModal = $('#editor');
let editingId = null;
let editorViewer = null;
let formModel = null;
let palette = [];
let palettePick = 0;
let images = [];
const MAX_PHOTOS = 8;

const kindSelectOptions = () => KIND_OPTIONS.map((kind) => `<option value="${kind.value}">${kind.label}</option>`).join('');
const finishSelectOptions = () =>
  Object.entries(FINISHES)
    .map(([key, finish]) => `<option value="${key}">${finish.label}</option>`)
    .join('');

function renderKindParams() {
  const fields = KIND_FIELDS[formModel.kind] || [];
  $('#kind-params').innerHTML = fields
    .map((field) => {
      if (field.type === 'bool') {
        return `<label class="param-toggle">
          <span>${field.label}</span>
          <span class="switch"><input type="checkbox" data-param-toggle="${field.key}" ${
            formModel.params[field.key] ? 'checked' : ''
          } /><span></span></span>
        </label>`;
      }
      const value = formModel.params[field.key] ?? field.min;
      return `<div class="param-row">
        <span>${field.label}</span>
        <input type="range" min="${field.min}" max="${field.max}" step="${field.step}" value="${value}" data-param="${field.key}" />
        <b data-param-value="${field.key}">${Number(value).toLocaleString('fa-IR')} ${field.unit || ''}</b>
      </div>`;
    })
    .join('');
}

function renderPaletteEditor() {
  $('#p-palette').innerHTML =
    palette
      .map(
        (color, index) =>
          `<button type="button" class="swatch${index === palettePick ? ' on' : ''}" data-palette="${index}" data-color="${color}" title="${color}" style="background:radial-gradient(circle at 32% 28%, rgba(255,255,255,.5), transparent 46%), ${color}"><span></span>${
            palette.length > 1 ? `<i class="pick-del" data-pick-del="${index}" title="حذف رنگ">×</i>` : ''
          }</button>`
      )
      .join('') + '<input type="color" id="palette-add" value="#c9a45f" title="افزودن رنگ" />';
}

/* گالری عکس‌های واقعی؛ عکس اول، عکس اصلی کارت فروشگاه است */
function renderPhotoGrid() {
  $('#p-photos').innerHTML = images.length
    ? images
        .map(
          (src, index) => `
      <figure class="photo-item${index === 0 ? ' main' : ''}">
        <img src="${src}" alt="عکس ${index + 1}" />
        ${index === 0 ? '<figcaption>عکس اصلی</figcaption>' : `<button type="button" class="photo-main" data-photo-main="${index}">اصلی شود</button>`}
        <button type="button" class="photo-del" data-photo-del="${index}" title="حذف عکس">×</button>
      </figure>`
        )
        .join('')
    : '<p class="fine">هنوز عکسی ثبت نشده؛ مدل سه‌بعدی نمایش داده می‌شود.</p>';
  $('#p-photo-count').textContent = images.length ? `${faNum(images.length)} از ${faNum(MAX_PHOTOS)} عکس` : '';
  $('#p-image-input').disabled = images.length >= MAX_PHOTOS;
}

function syncEditorViewer() {
  if (!formModel) return;
  if (!editorViewer) {
    editorViewer = new PartViewer($('#editor-canvas'), copy(formModel), { autoRotate: true });
  } else {
    editorViewer.setConfig(copy(formModel));
  }
}

const copy = (value) => JSON.parse(JSON.stringify(value));

function readFormModel() {
  formModel.kind = $('#p-kind').value;
  formModel.color = $('#p-color').value;
  formModel.finish = $('#p-finish').value;
  return formModel;
}

function openEditor(id) {
  editingId = id || null;
  const product = id ? productById(id) : null;

  $('#p-category').innerHTML = data.categories.map((category) => `<option value="${category.key}">${category.name}</option>`).join('');
  $('#p-kind').innerHTML = kindSelectOptions();
  $('#p-finish').innerHTML = finishSelectOptions();

  if (product) {
    $('#editor-mode').textContent = 'ویرایش قطعه';
    $('#editor-title').textContent = product.name;
    $('#p-name').value = product.name;
    $('#p-sku').value = product.sku || '';
    $('#p-category').value = product.category;
    $('#p-price').value = product.price;
    $('#p-inquiry').checked = Boolean(product.inquiry);
    $('#p-unit').value = product.unit || 'عدد';
    $('#p-stock').value = product.stock ?? 0;
    $('#p-wholesale').value = product.wholesalePrice || '';
    $('#p-wholesale-min').value = product.wholesaleMin || '';
    $('#p-kind').value = product.model?.kind || 'motor';
    $('#p-desc').value = product.desc || '';
    $('#p-features').value = (product.features || []).join('\n');
    $('#p-specs').value = (product.specs || []).map(([key, value]) => `${key}: ${value}`).join('\n');
    $('#p-color').value = product.model?.color || '#c9a45f';
    $('#p-finish').value = product.model?.finish || 'paint';
    formModel = {
      kind: product.model?.kind || 'motor',
      color: product.model?.color || '#c9a45f',
      finish: product.model?.finish || 'paint',
      params: { ...defaultParams(product.model?.kind || 'motor'), ...(product.model?.params || {}) },
    };
    palette = product.palette?.length ? [...product.palette] : [formModel.color];
    palettePick = 0;
    images = Array.isArray(product.images) && product.images.length ? [...product.images] : product.image ? [product.image] : [];
    $('#p-delete').hidden = false;
  } else {
    $('#editor-mode').textContent = 'قطعه جدید';
    $('#editor-title').textContent = 'افزودن قطعه';
    $('#product-form').reset();
    $('#p-category').selectedIndex = 0;
    $('#p-kind').value = 'motor';
    $('#p-finish').value = 'paint';
    $('#p-color').value = '#c9a45f';
    $('#p-unit').value = 'عدد';
    $('#p-stock').value = 10;
    $('#p-wholesale').value = '';
    $('#p-wholesale-min').value = '';
    $('#p-price').value = 10000000;
    $('#p-inquiry').checked = false;
    formModel = { kind: 'motor', color: '#c9a45f', finish: 'paint', params: defaultParams('motor') };
    palette = ['#c9a45f', '#1f242b', '#c8d0d8'];
    palettePick = 0;
    images = [];
    $('#p-delete').hidden = true;
  }

  renderKindParams();
  renderPaletteEditor();
  renderPhotoGrid();
  syncEditorViewer();

  editorModal.classList.add('open');
  editorModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');
  requestAnimationFrame(() => editorViewer?.resize());
}

function closeEditor() {
  editorModal.classList.remove('open');
  editorModal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('locked');
}

$$('[data-close="editor"]').forEach((element) => element.addEventListener('click', closeEditor));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && editorModal.classList.contains('open')) closeEditor();
});

$('#p-kind').addEventListener('change', () => {
  formModel.kind = $('#p-kind').value;
  formModel.params = defaultParams(formModel.kind);
  renderKindParams();
  syncEditorViewer();
});

$('#p-color').addEventListener('input', () => {
  formModel.color = $('#p-color').value;
  if (!palette.length) palette = [formModel.color];
  palette[palettePick] = formModel.color;
  renderPaletteEditor();
  syncEditorViewer();
});

$('#p-finish').addEventListener('change', () => {
  formModel.finish = $('#p-finish').value;
  syncEditorViewer();
});

$('#kind-params').addEventListener('input', (event) => {
  const range = event.target.closest('[data-param]');
  const toggle = event.target.closest('[data-param-toggle]');
  if (range) {
    const key = range.dataset.param;
    formModel.params[key] = Number(range.value);
    const field = (KIND_FIELDS[formModel.kind] || []).find((item) => item.key === key);
    const label = $(`[data-param-value="${key}"]`);
    if (label) label.textContent = `${Number(range.value).toLocaleString('fa-IR')} ${field?.unit || ''}`;
    syncEditorViewer();
  }
  if (toggle) {
    formModel.params[toggle.dataset.paramToggle] = toggle.checked;
    syncEditorViewer();
  }
});

$('#p-palette').addEventListener('click', (event) => {
  const del = event.target.closest('[data-pick-del]');
  if (del) {
    palette.splice(Number(del.dataset.pickDel), 1);
    if (palettePick >= palette.length) palettePick = palette.length - 1;
    renderPaletteEditor();
    return;
  }
  const swatch = event.target.closest('[data-palette]');
  if (!swatch) return;
  palettePick = Number(swatch.dataset.palette);
  formModel.color = palette[palettePick];
  $('#p-color').value = palette[palettePick];
  renderPaletteEditor();
  syncEditorViewer();
});

$('#p-palette').addEventListener('input', (event) => {
  if (event.target.id !== 'palette-add') return;
  const color = event.target.value;
  if (!palette.includes(color)) palette.push(color);
  palettePick = palette.indexOf(color);
  formModel.color = color;
  $('#p-color').value = color;
  renderPaletteEditor();
  syncEditorViewer();
});

$('#editor-reset-model').addEventListener('click', () => {
  formModel.params = defaultParams(formModel.kind);
  renderKindParams();
  syncEditorViewer();
  toast('مدل به حالت پیشنهادی برگشت');
});

/* ---------------- image upload ---------------- */

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function prepareImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('فایل انتخابی تصویر نیست.');
  if (file.size > 12 * 1024 * 1024) throw new Error('حجم فایل اصلی زیاد است (حداکثر ۱۲ مگابایت).');
  const original = await fileToDataUrl(file);
  const image = await loadImage(original);
  const max = 1400;
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.86);
}

$('#p-image-input').addEventListener('change', async (event) => {
  const files = [...(event.target.files || [])];
  if (!files.length) return;
  const room = MAX_PHOTOS - images.length;
  if (room <= 0) {
    toast(`حداکثر ${faNum(MAX_PHOTOS)} عکس برای هر قطعه.`);
    event.target.value = '';
    return;
  }
  for (const file of files.slice(0, room)) {
    try {
      toast(`در حال آماده‌سازی عکس ${file.name}…`);
      const dataUrl = await prepareImage(file);
      const url = await uploadImage(dataUrl);
      images.push(url);
      renderPhotoGrid();
    } catch (error) {
      toast(`${file.name}: ${error.message || 'بارگذاری انجام نشد'}`);
    }
  }
  event.target.value = '';
  if (images.length) toast('عکس‌های قطعه بارگذاری شد');
});

$('#p-photos').addEventListener('click', (event) => {
  const del = event.target.closest('[data-photo-del]');
  if (del) {
    images.splice(Number(del.dataset.photoDel), 1);
    renderPhotoGrid();
    return;
  }
  const main = event.target.closest('[data-photo-main]');
  if (!main) return;
  const index = Number(main.dataset.photoMain);
  const [picked] = images.splice(index, 1);
  images.unshift(picked);
  renderPhotoGrid();
});

/* ---------------- save / delete ---------------- */

$('#p-delete').addEventListener('click', () => {
  if (!editingId) return;
  const product = productById(editingId);
  if (!product) return;
  if (!confirm(`قطعه «${product.name}» حذف شود؟`)) return;
  guarded(async () => {
    await adminDeleteProduct(editingId);
    data.products = shop.products;
    closeEditor();
    renderProducts();
    renderCategories();
    renderDashboard();
    toast('قطعه حذف شد');
  });
});

$('#product-form').addEventListener('submit', (event) => {
  event.preventDefault();
  readFormModel();
  const name = $('#p-name').value.trim();
  const price = Number($('#p-price').value);
  if (!name) {
    toast('نام قطعه را وارد کنید');
    return;
  }
  if (!Number.isFinite(price) || price < 0) {
    toast('قیمت معتبر وارد کنید');
    return;
  }

  const existing = editingId ? productById(editingId) : null;
  const product = {
    id: existing?.id || makeId('pt'),
    name,
    sku: $('#p-sku').value.trim() || existing?.sku || '',
    category: $('#p-category').value,
    kind: formModel.kind,
    price,
    inquiry: $('#p-inquiry').checked,
    unit: $('#p-unit').value.trim() || 'عدد',
    stock: Math.max(0, Number($('#p-stock').value) || 0),
    wholesalePrice: Math.max(0, Number($('#p-wholesale').value) || 0),
    wholesaleMin: Math.max(0, Math.floor(Number($('#p-wholesale-min').value) || 0)),
    images: [...images],
    image: images[0] || null,
    desc: $('#p-desc').value.trim(),
    features: $('#p-features')
      .value.split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    specs: $('#p-specs')
      .value.split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const at = line.search(/[:：|]/);
        if (at < 0) return [line, ''];
        return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
      })
      .filter(([key, value]) => key && value),
    palette: palette.length ? [...palette] : [formModel.color],
    model: {
      kind: formModel.kind,
      color: formModel.color,
      finish: formModel.finish,
      params: { ...formModel.params },
    },
  };

  guarded(async () => {
    await adminSaveProduct(product);
    data.products = shop.products;
    closeEditor();
    fillCategorySelects();
    renderProducts();
    renderCategories();
    renderDashboard();
    toast(existing ? 'قطعه ذخیره شد' : 'قطعه جدید اضافه شد');
  });
});

/* ================= invoice ================= */

const PRINT_STATUS = { new: 'جدید', processing: 'در حال پردازش', shipped: 'ارسال شده', delivered: 'تحویل شده', canceled: 'لغو شده' };

function printInvoice(order) {
  const settings = data.settings || {};
  const rows = (order.items || [])
    .map(
      (item, index) => `
      <tr>
        <td>${faNum(index + 1)}</td>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.sku || '—')}</td>
        <td>${faNum(item.qty)}</td>
        <td>${money(item.price)}</td>
        <td>${money(item.price * item.qty)}</td>
      </tr>`
    )
    .join('');

  $('#print-area').innerHTML = `
    <div class="print-head">
      <div>
        <h1>${escapeHtml(settings.brand || 'آسانسورتو')}</h1>
        <p>${escapeHtml(settings.brandSub || 'قطعات آسانسور')} • ${escapeHtml(settings.phone || '')}</p>
      </div>
      <div class="print-meta">
        <b>فاکتور فروش</b>
        <span>شماره: ${escapeHtml(order.code)}</span>
        <span>تاریخ: ${faDate(order.at)}</span>
        <span>وضعیت: ${PRINT_STATUS[order.status] || order.status}</span>
      </div>
    </div>
    <div class="print-customer">
      <p><b>خریدار:</b> ${escapeHtml(order.name)}</p>
      <p><b>موبایل:</b> ${escapeHtml(order.phone)}</p>
      <p><b>شهر:</b> ${escapeHtml(order.city || '—')}</p>
      <p><b>نشانی:</b> ${escapeHtml(order.address || '—')}</p>
      ${order.postal ? `<p><b>کد پستی:</b> ${escapeHtml(order.postal)}</p>` : ''}
    </div>
    <table class="print-table">
      <thead><tr><th>ردیف</th><th>نام قطعه</th><th>کد</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="5">جمع کل</td><td>${money(order.total)}</td></tr></tfoot>
    </table>
    ${order.note ? `<p class="print-note">یادداشت: ${escapeHtml(order.note)}</p>` : ''}
    <p class="print-note">هزینهٔ ارسال پس از تأیید سفارش اعلام می‌شود. این برگه فاکتور رسمی مالیاتی نیست.</p>
    <div class="print-sign"><span>مهر و امضای فروشنده</span><span>امضای خریدار</span></div>`;

  window.print();
}

window.addEventListener('afterprint', () => {
  const area = $('#print-area');
  if (area) area.innerHTML = '';
});

$('#o-print').addEventListener('click', () => {
  const order = orderCode ? data.orders.find((item) => item.code === orderCode) : null;
  if (order) printInvoice(order);
  else toast('اول سفارش را ذخیره کنید، بعد فاکتور بگیرید.');
});

/* ================= automatic backups ================= */

let backupFiles = [];

function renderBackups(lastAt) {
  $('#backup-state').textContent = lastAt
    ? `آخرین نسخهٔ خودکار: ${faDateTime(lastAt)}`
    : 'هنوز نسخهٔ خودکاری ساخته نشده است.';
  $('#backup-list').innerHTML = backupFiles.length
    ? backupFiles
        .map(
          (file) => `
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(file.name)}</b>
          <small>${faDateTime(file.at)} • ${faNum(Math.max(1, Math.round(file.size / 1024)))} کیلوبایت</small>
        </div>
        <div class="row-actions">
          <button class="btn ghost small" data-backup-dl="${escapeHtml(file.name)}">دریافت فایل</button>
        </div>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">نسخهٔ خودکاری هنوز ذخیره نشده است.</div>';
}

async function loadBackups() {
  try {
    const result = await adminBackups();
    backupFiles = result.backups || [];
    renderBackups(result.lastAt);
  } catch {
    renderBackups(null);
  }
}

$('#backup-now').addEventListener('click', () =>
  guarded(async () => {
    const result = await adminRunBackup();
    backupFiles = result.backups || [];
    renderBackups(result.lastAt);
    toast('نسخهٔ پشتیبان ساخته شد');
  })
);

$('#backup-list').addEventListener('click', (event) => {
  const download = event.target.closest('[data-backup-dl]');
  if (!download) return;
  guarded(async () => {
    const blob = await adminDownloadBackup(download.dataset.backupDl);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = download.dataset.backupDl;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  });
});

/* ================= alerts ================= */

const SEEN_KEY = 'arca_admin_seen_orders';
let alerts = null;
let lastLatestAt = null;
let alertsTimer = null;

function renderAlerts() {
  if (!alerts) return;
  const fresh = alerts.orders?.fresh || 0;
  const badge = $('#nav-orders-new');
  badge.hidden = fresh <= 0;
  badge.textContent = `${faNum(fresh)} تازه`;

  const rows = [];
  if (fresh) {
    rows.push(`
      <div class="row-item">
        <div class="row-main">
          <b>${faNum(fresh)} سفارش تازه ثبت شده است</b>
          <small>آخرین سفارش: ${escapeHtml(alerts.orders?.latestCode || '—')}</small>
        </div>
        <button class="btn gold small" data-goto="orders">بررسی سفارش‌ها</button>
      </div>`);
  }
  if (alerts.messages) {
    rows.push(`
      <div class="row-item">
        <div class="row-main">
          <b>${faNum(alerts.messages)} درخواست رسیدگی‌نشده</b>
          <small>استعلام قیمت یا مشاورهٔ فنی</small>
        </div>
        <button class="btn ghost small" data-goto="messages">دیدن درخواست‌ها</button>
      </div>`);
  }
  for (const product of alerts.lowStock || []) {
    rows.push(`
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(product.name)}</b>
          <small>${product.sku ? `کد ${escapeHtml(product.sku)} • ` : ''}${
            Number(product.stock) <= 0 ? 'ناموجود شده' : `تنها ${faNum(product.stock)} عدد در انبار`
          }</small>
        </div>
        <button class="btn ghost small" data-alert-edit="${product.id}">ویرایش موجودی</button>
      </div>`);
  }

  $('#dash-alerts').innerHTML = rows.length
    ? rows.join('')
    : '<div class="muted-empty">همه چیز مرتب است؛ سفارش تازه یا قطعهٔ کم‌موجود ندارید.</div>';
}

function renderSmsLog() {
  const logs = alerts?.sms?.logs || [];
  $('#sms-log').innerHTML = logs.length
    ? logs
        .slice(0, 6)
        .map(
          (log) => `
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(log.phone)}</b>
          <small>${escapeHtml(log.text)}</small>
          <small>${faDateTime(log.at)}${log.error ? ` • ${escapeHtml(log.error)}` : ''}</small>
        </div>
        <span class="pill ${log.ok ? 'green' : 'red'}">${log.ok ? 'فرستاده شد' : 'نفرستاد'}</span>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">هنوز پیامکی ثبت نشده است.</div>';
}

async function refreshAlerts({ notify = false } = {}) {
  try {
    alerts = await adminAlerts();
  } catch {
    return;
  }
  renderAlerts();
  if (alerts.sms) renderSmsLog();

  if (notify) {
    const latest = alerts.orders?.latestAt || null;
    if (lastLatestAt && latest && latest !== lastLatestAt && alerts.orders?.latestCode) {
      toast(`سفارش تازه: ${alerts.orders.latestCode}`);
    }
  }
  lastLatestAt = alerts.orders?.latestAt || lastLatestAt;
  localStorage.setItem(SEEN_KEY, new Date().toISOString());
}

function startAlerts() {
  clearInterval(alertsTimer);
  refreshAlerts();
  alertsTimer = setInterval(() => refreshAlerts({ notify: true }), 60_000);
}

$('#alerts-refresh').addEventListener('click', () =>
  guarded(async () => {
    await refreshAlerts({ notify: false });
    toast('هشدارها به‌روز شد');
  })
);

$('#dash-alerts').addEventListener('click', (event) => {
  const edit = event.target.closest('[data-alert-edit]');
  if (!edit) return;
  switchTab('products');
  openEditor(edit.dataset.alertEdit);
});

$('#sms-test').addEventListener('click', () =>
  guarded(async () => {
    if ($('#s-sms-key').value.trim()) {
      toast('اول تنظیمات را ذخیره کنید، بعد پیامک آزمایشی بفرستید.');
      return;
    }
    const phone = $('#s-sms-admin').value.trim();
    $('#sms-state').textContent = 'در حال ارسال پیامک آزمایشی…';
    const result = await adminSmsTest(phone);
    if (result.sms) alerts = { ...(alerts || {}), sms: result.sms };
    renderSmsLog();
    $('#sms-state').textContent = 'پیامک آزمایشی فرستاده شد ✓';
    toast('پیامک آزمایشی فرستاده شد');
  })
);

/* ================= auth ================= */

function showLogin(message) {
  $('#login').classList.add('open');
  if (message) {
    $('#login-hint').textContent = message;
    $('#login-hint').style.color = '#ff9c9c';
  }
}

function hideLogin() {
  $('#login').classList.remove('open');
}

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await adminLogin($('#login-pass').value);
    $('#login-pass').value = '';
    hideLogin();
    await loadAll();
    switchTab('dashboard');
    toast('خوش آمدید');
  } catch (error) {
    showLogin(error.message || 'ورود انجام نشد');
  } finally {
    button.disabled = false;
  }
});

$('#logout').addEventListener('click', async () => {
  await adminLogout();
  location.reload();
});

async function boot() {
  if (await adminCheck()) {
    hideLogin();
    guarded(async () => {
      await loadAll();
      switchTab('dashboard');
    });
  } else {
    showLogin();
    fillCategorySelects();
  }
}

boot();
