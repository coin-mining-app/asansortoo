/* عناصر مشترک همهٔ صفحه‌ها: اعلان، سبد خرید، دکمه‌های تماس شناور، خبرنامه */
import { state, faNum } from './store.js';
import { mountCart, renderCart, openCart } from './cart.js';

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const DIGITS = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

export function digits(input) {
  return String(input ?? '').replace(/[۰-۹٠-٩]/g, (d) => DIGITS[d] || d);
}

/* متن ورودی کاربر را قبل از گذاشتن در HTML بی‌خطر می‌کند */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function phoneHref(phone) {
  const clean = digits(phone).replace(/[^\d+]/g, '');
  return `tel:${clean}`;
}

export function whatsappHref(phone, text = '') {
  let clean = digits(phone).replace(/[^\d]/g, '');
  if (clean.startsWith('0098')) clean = clean.slice(4);
  else if (clean.startsWith('98')) clean = clean.slice(2);
  else if (clean.startsWith('0')) clean = clean.slice(1);
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/98${clean}${query}`;
}

export function toast(message) {
  let wrap = document.getElementById('toasts');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'toasts';
    wrap.className = 'toasts';
    document.body.appendChild(wrap);
  }
  const element = document.createElement('div');
  element.className = 'toast';
  element.textContent = message;
  wrap.appendChild(element);
  setTimeout(() => element.remove(), 3600);
}

export function faDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return '—';
  }
}

export function faDateTime(iso) {
  try {
    return new Date(iso).toLocaleString('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

/* ---------------- contact buttons ---------------- */

function mountContactFab() {
  if (document.querySelector('.contact-fab')) return;
  const settings = state().settings;
  const wa = whatsappHref(settings.whatsapp || settings.mobile || settings.phone, 'سلام، دربارهٔ قطعات آسانسور سؤال داشتم.');
  const call = phoneHref(settings.mobile || settings.phone);
  const wrap = document.createElement('div');
  wrap.className = 'contact-fab';
  wrap.innerHTML = `
    <a class="fab-btn fab-wa" href="${wa}" target="_blank" rel="noopener" aria-label="گفت‌وگو در واتساپ" title="واتساپ">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.8 14.09c-.25.7-1.44 1.34-1.99 1.39-.55.05-1.07.24-3.6-.75-3.04-1.2-4.96-4.3-5.11-4.5-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.19 1.04-2.49.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.06.91 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.65-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.35.07.12.07.72-.18 1.42Z"/></svg>
    </a>
    <a class="fab-btn fab-call" href="${call}" aria-label="تماس تلفنی" title="تماس تلفنی">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5Z" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </a>`;
  document.body.appendChild(wrap);
}

/* ---------------- brand & links from settings ---------------- */

export function applyBrand() {
  const settings = state().settings;
  $$('[data-brand]').forEach((el) => (el.textContent = settings.brand));
  $$('[data-brand-sub]').forEach((el) => (el.textContent = settings.brandSub));
  $$('[data-phone]').forEach((el) => (el.textContent = settings.phone));
  $$('[data-phone-link]').forEach((el) => (el.href = phoneHref(settings.phone)));
  $$('[data-mobile]').forEach((el) => (el.textContent = settings.mobile));
  $$('[data-mobile-link]').forEach((el) => (el.href = phoneHref(settings.mobile || settings.phone)));
  $$('[data-wa-link]').forEach((el) => (el.href = whatsappHref(settings.whatsapp || settings.mobile, 'سلام، از فروشگاه آسانسورتو تماس می‌گیرم.')));
  $$('[data-email]').forEach((el) => (el.textContent = settings.email));
  $$('[data-email-link]').forEach((el) => (el.href = `mailto:${settings.email}`));
  $$('[data-address]').forEach((el) => (el.textContent = settings.address));
  $$('[data-hours]').forEach((el) => (el.textContent = settings.hours));
  $$('[data-year]').forEach((el) => (el.textContent = '۱۴۰۵'));
}

/* ---------------- shell ---------------- */

export function mountShell() {
  mountCart();
  mountContactFab();
  applyBrand();

  document.querySelectorAll('[data-open-cart]').forEach((button) =>
    button.addEventListener('click', (event) => {
      event.preventDefault();
      openCart();
    })
  );

  document.addEventListener('cart:change', (event) => {
    renderCart();
    if (event.detail?.added) toast(`${event.detail.added.name} به سبد خرید اضافه شد`);
    if (event.detail?.removed) toast('قطعه از سبد حذف شد');
  });

  const menuButton = document.getElementById('menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (menuButton && mobileMenu) {
    menuButton.addEventListener('click', () => mobileMenu.classList.toggle('open'));
    mobileMenu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => mobileMenu.classList.remove('open')));
  }

  renderCart();
}

/* ---------------- newsletter ---------------- */

export function bindNewsletter(formSelector = '[data-newsletter]') {
  $$(formSelector).forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = form.querySelector('input[type="email"]');
      const button = form.querySelector('button[type="submit"]');
      const email = input?.value.trim();
      if (!email) return;
      button.disabled = true;
      try {
        const response = await fetch('/api/newsletter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'ثبت ایمیل انجام نشد');
        form.reset();
        toast('ایمیل شما در خبرنامه ثبت شد');
      } catch (error) {
        toast(error.message || 'ثبت ایمیل انجام نشد');
      } finally {
        button.disabled = false;
      }
    });
  });
}

export { faNum };
