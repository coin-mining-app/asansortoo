import './styles.css';
import './shop.css';
import './shop-pages.css';
import { state, loadShop, money, faNum, customerMe, unitPrice, wholesaleApplies } from './store.js';
import { getCustomerToken } from './api.js';
import { getCart, cartRows, cartTotal, clearCart, renderCart } from './cart.js';
import { mountShell, bindNewsletter, toast, digits, $ } from './ui.js';
import { thumbUrl } from './thumbs.js';

const shop = state();
const CUSTOMER_KEY = 'arca_customer_v1';

function renderSummary() {
  const rows = cartRows();
  const layout = $('#checkout-layout');
  const empty = $('#checkout-empty');

  if (!rows.length) {
    layout.hidden = true;
    empty.hidden = false;
    return;
  }

  $('#summary-items').innerHTML = rows
    .map(
      (row) => `
      <div class="summary-item">
        <img src="${thumbUrl(row.product)}" alt="${row.product.name}" />
        <div>
          <b>${row.product.name}</b>
          <small>${faNum(row.qty)} ${row.product.unit || 'عدد'}${row.color ? ' • رنگ انتخابی' : ''}${
            wholesaleApplies(row.product, row.qty) ? ' • قیمت عمده' : ''
          }</small>
        </div>
        <span>${row.product.inquiry ? 'استعلامی' : money(unitPrice(row.product, row.qty) * row.qty)}</span>
      </div>`
    )
    .join('');

  const total = cartTotal();
  $('#summary-count').textContent = `${faNum(rows.reduce((sum, row) => sum + row.qty, 0))} قلم`;
  $('#summary-total').textContent = money(total);
  $('#summary-payable').textContent = money(total);

  const warn = $('#summary-warn');
  if (warn) warn.hidden = !rows.some((row) => row.product.inquiry);
}

/* اطلاعات قبلی خرید و حساب کاربری، فیلدها را پر می‌کند */
async function restoreCustomer() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || '{}');
  } catch {
    saved = {};
  }
  if (getCustomerToken()) {
    try {
      const account = await customerMe();
      if (account) saved = { ...saved, ...account };
    } catch {
      /* بدون حساب هم خرید ممکن است */
    }
  }
  if (saved.name) $('#c-name').value = saved.name;
  if (saved.phone) $('#c-phone').value = saved.phone;
  if (saved.city) $('#c-city').value = saved.city;
  if (saved.address) $('#c-address').value = saved.address;
  if (saved.postal) $('#c-postal').value = saved.postal;
}

$('#checkout-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#checkout-submit');
  const rows = cartRows().filter((row) => !row.product.inquiry);

  if (!rows.length) {
    toast('سبد خرید خالی است یا فقط قطعهٔ استعلامی دارد.');
    return;
  }

  const payload = {
    name: $('#c-name').value.trim(),
    phone: $('#c-phone').value.trim(),
    city: $('#c-city').value.trim(),
    address: $('#c-address').value.trim(),
    postal: $('#c-postal').value.trim(),
    note: $('#c-note').value.trim(),
    shipping: document.querySelector('input[name="shipping"]:checked')?.value || 'pist',
    items: rows.map((row) => ({ id: row.product.id, qty: row.qty, color: row.color })),
  };

  if (!payload.name || !payload.phone || !payload.city || !payload.address) {
    toast('نام، موبایل، شهر و آدرس را کامل کنید.');
    return;
  }
  if (digits(payload.phone).replace(/\D/g, '').length < 8) {
    toast('شماره موبایل معتبر وارد کنید.');
    return;
  }

  button.disabled = true;
  button.textContent = 'در حال ثبت…';

  try {
    const headers = { 'Content-Type': 'application/json' };
    const customerToken = getCustomerToken();
    if (customerToken) headers.Authorization = `Bearer ${customerToken}`;
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'ثبت سفارش انجام نشد');

    try {
      localStorage.setItem(
        CUSTOMER_KEY,
        JSON.stringify({ name: payload.name, phone: payload.phone, city: payload.city, address: payload.address, postal: payload.postal })
      );
      sessionStorage.setItem('arca_last_order', JSON.stringify({ code: data.order.code, phone: payload.phone }));
    } catch {
      /* ignore */
    }

    clearCart();
    renderCart();
    $('#checkout-layout').hidden = true;
    $('#order-success').hidden = false;
    $('#success-code').textContent = data.order.code;
    $('#success-text').textContent = `مبلغ کالاها ${money(data.order.total)} است. کد سفارش را نگه دارید؛ برای پیگیری به صفحهٔ پیگیری سفارش بروید.`;
    $('#success-track').href = `/track.html?code=${encodeURIComponent(data.order.code)}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('سفارش با موفقیت ثبت شد');
  } catch (error) {
    toast(error.message || 'ثبت سفارش انجام نشد');
  } finally {
    button.disabled = false;
    button.textContent = 'ثبت نهایی سفارش';
  }
});

async function boot() {
  try {
    await loadShop();
  } catch (error) {
    document.getElementById('checkout-empty').hidden = false;
    document.getElementById('checkout-empty').textContent = `ارتباط با سرور برقرار نشد: ${error.message}`;
    document.getElementById('checkout-layout').hidden = true;
    return;
  }
  mountShell();
  bindNewsletter();
  await restoreCustomer();
  renderSummary();
  document.querySelectorAll('[data-phone]').forEach((element) => (element.textContent = shop.settings.phone));
  document.addEventListener('cart:change', renderSummary);
}

boot();
