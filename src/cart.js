/* سبد خرید — در مرورگر مشتری نگه داشته می‌شود و هنگام ثبت سفارش به سرور می‌رود */
import { money, faNum, categoryName, productById, stockInfo, unitPrice, wholesaleApplies } from './store.js';
import { thumbUrl } from './thumbs.js';

const CART_KEY = 'arca_cart_v2';

function readCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((item) => item && item.productId && item.qty > 0) : [];
  } catch {
    return [];
  }
}

let items = readCart();

function persist() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

export function getCart() {
  return items;
}

export function cartRows() {
  return items
    .map((item) => {
      const product = productById(item.productId);
      return product ? { ...item, product } : null;
    })
    .filter(Boolean);
}

export function cartCount() {
  return items.reduce((sum, item) => sum + item.qty, 0);
}

export function cartTotal() {
  return cartRows().reduce((sum, row) => sum + (row.product.inquiry ? 0 : unitPrice(row.product, row.qty) * row.qty), 0);
}

export function hasInquiryItems() {
  return cartRows().some((row) => row.product.inquiry);
}

function changed(detail = {}) {
  persist();
  document.dispatchEvent(new CustomEvent('cart:change', { detail }));
}

const stockCap = (product) => Math.max(1, Math.min(99, Number(product?.stock) || 0));

export function addToCart(product, color, qty = 1) {
  const key = `${product.id}|${color || product.model?.color || ''}`;
  const cap = stockCap(product);
  const existing = items.find((item) => item.key === key);
  if (existing) existing.qty = Math.min(cap, existing.qty + qty);
  else
    items.push({
      key,
      productId: product.id,
      color: color || product.model?.color || '',
      qty: Math.max(1, Math.min(cap, qty)),
    });
  changed({ added: product });
}

export function setQty(key, qty) {
  const item = items.find((entry) => entry.key === key);
  if (!item) return;
  item.qty = Math.max(1, Math.min(stockCap(productById(item.productId)), qty));
  changed();
}

export function removeItem(key) {
  items = items.filter((item) => item.key !== key);
  changed({ removed: true });
}

export function clearCart() {
  items = [];
  changed();
}

export function openCart() {
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return;
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');
  renderCart();
}

export function closeCart() {
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return;
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('locked');
}

/* ---------------- drawer ---------------- */

export function cartDrawerMarkup() {
  return `
  <aside class="drawer" id="cart-drawer" aria-hidden="true">
    <div class="drawer-backdrop" data-close-cart></div>
    <div class="drawer-panel" role="dialog" aria-modal="true" aria-label="سبد خرید">
      <div class="drawer-head">
        <div>
          <span class="eyebrow"><i></i> سفارش</span>
          <h2>سبد خرید</h2>
        </div>
        <button class="modal-close" data-close-cart aria-label="بستن">×</button>
      </div>
      <div class="drawer-body">
        <div id="cart-items" class="quote-items"></div>
        <div class="quote-total">
          <span>جمع سبد</span>
          <b id="cart-total">۰ تومان</b>
        </div>
        <a class="btn gold full" id="cart-checkout" href="/checkout.html">ادامه و تکمیل سفارش</a>
        <p class="fine" id="cart-note">هزینه ارسال پس از تأیید سفارش و به‌صورت تلفنی اعلام می‌شود.</p>
      </div>
    </div>
  </aside>`;
}

export function renderCart() {
  const wrap = document.getElementById('cart-items');
  if (!wrap) return;
  const rows = cartRows();

  wrap.innerHTML = rows.length
    ? rows
        .map(
          (row) => `
      <div class="quote-item" data-key="${row.key}">
        <img src="${thumbUrl(row.product)}" alt="${row.product.name}" loading="lazy" />
        <div class="qi-body">
          <b>${row.product.name}</b>
          <small>${categoryName(row.product.category)} • ${
            row.product.inquiry ? 'قیمت استعلامی' : money(unitPrice(row.product, row.qty))
          }${wholesaleApplies(row.product, row.qty) ? ' • قیمت عمده' : ''}</small>
          <span class="stock-pill ${stockInfo(row.product.stock).cls}">${stockInfo(row.product.stock).text}</span>
        </div>
        <div class="qi-actions">
          <div class="qty">
            <button type="button" data-dec="${row.key}" aria-label="کمتر">−</button>
            <b>${faNum(row.qty)}</b>
            <button type="button" data-inc="${row.key}" aria-label="بیشتر">+</button>
          </div>
          <button type="button" class="qi-del" data-remove="${row.key}" aria-label="حذف">×</button>
        </div>
      </div>`
        )
        .join('')
    : `<div class="quote-empty">سبد خرید خالی است.<br />از کاتالوگ قطعه اضافه کنید.</div>`;

  const totalEl = document.getElementById('cart-total');
  if (totalEl) {
    totalEl.textContent = money(cartTotal());
    if (hasInquiryItems()) totalEl.textContent += ' + استعلامی';
  }
  const checkout = document.getElementById('cart-checkout');
  if (checkout) {
    checkout.classList.toggle('disabled', rows.length === 0);
    checkout.setAttribute('aria-disabled', rows.length === 0 ? 'true' : 'false');
  }
  document.querySelectorAll('[data-cart-count]').forEach((badge) => {
    const count = cartCount();
    badge.textContent = faNum(count);
    badge.classList.toggle('zero', count === 0);
  });
}

export function mountCart() {
  if (document.getElementById('cart-drawer')) return;
  document.body.insertAdjacentHTML('beforeend', cartDrawerMarkup());

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-cart]')) {
      event.preventDefault();
      openCart();
      return;
    }
    if (event.target.closest('[data-close-cart]')) {
      event.preventDefault();
      closeCart();
      return;
    }
    const inc = event.target.closest('[data-inc]');
    const dec = event.target.closest('[data-dec]');
    const remove = event.target.closest('[data-remove]');
    if (inc || dec || remove) {
      const key = (inc || dec || remove).dataset.inc || (inc || dec || remove).dataset.dec || (inc || dec || remove).dataset.remove;
      const row = items.find((item) => item.key === key);
      if (!row) return;
      if (remove) removeItem(key);
      else setQty(key, row.qty + (inc ? 1 : -1));
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeCart();
  });

  renderCart();
}
