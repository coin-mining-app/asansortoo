import './styles.css';
import './shop.css';
import './shop-pages.css';
import { loadShop, money, faNum, ORDER_STATUSES } from './store.js';
import { mountShell, toast, faDate, $ } from './ui.js';

const FLOW = ['new', 'processing', 'shipped', 'delivered'];
const STEP_LABELS = { new: 'ثبت شد', processing: 'در حال آماده‌سازی', shipped: 'ارسال شد', delivered: 'تحویل شد' };

function renderTimeline(status) {
  const wrap = $('#timeline');
  if (status === 'canceled') {
    wrap.innerHTML = '<div class="timeline-canceled">این سفارش لغو شده است. برای اطلاعات بیشتر با پشتیبانی تماس بگیرید.</div>';
    return;
  }
  const current = Math.max(0, FLOW.indexOf(status));
  wrap.innerHTML = FLOW.map((step, index) => {
    const stateClass = index < current ? 'done' : index === current ? 'active' : '';
    return `<div class="tl-step ${stateClass}">
      <span class="tl-dot">${index < current ? '✓' : faNum(index + 1)}</span>
      <b>${STEP_LABELS[step]}</b>
    </div>`;
  }).join('');
}

function renderOrder(order) {
  const result = $('#order-result');
  result.hidden = false;
  $('#res-code').textContent = `سفارش ${order.code}`;
  $('#res-date').textContent = `ثبت‌شده در ${faDate(order.at)}`;
  const pill = $('#res-status');
  pill.textContent = ORDER_STATUSES[order.status] || order.status;
  pill.className = `pill ${order.status === 'delivered' ? 'green' : order.status === 'canceled' ? 'red' : 'gold'}`;

  renderTimeline(order.status);

  $('#res-items').innerHTML = (order.items || [])
    .map((item) => `<span><span>${item.name} × ${faNum(item.qty)}</span><span>${money(item.price * item.qty)}</span></span>`)
    .join('');
  $('#res-total').textContent = money(order.total);
  $('#order-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function search(code, phone) {
  const status = $('#track-status');
  status.textContent = 'در حال بررسی…';
  status.style.color = '';
  try {
    const response = await fetch(`/api/orders/track?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'سفارش پیدا نشد');
    renderOrder(data.order);
    status.textContent = '';
  } catch (error) {
    $('#order-result').hidden = true;
    status.textContent = error.message;
    status.style.color = '#ff9c9c';
  }
}

$('#track-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const code = $('#t-code').value.trim();
  const phone = $('#t-phone').value.trim();
  if (!code || !phone) {
    toast('کد سفارش و شماره موبایل را وارد کنید.');
    return;
  }
  search(code, phone);
});

async function boot() {
  try {
    await loadShop();
  } catch {
    /* صفحهٔ پیگیری بدون دادهٔ فروشگاه هم کار می‌کند */
  }
  mountShell();
  document.querySelectorAll('[data-phone]').forEach((element) => (element.textContent = '۰۲۱-۸۸۸۸۰۰۰۰'));

  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  let phone = '';
  try {
    const last = JSON.parse(sessionStorage.getItem('arca_last_order') || '{}');
    if (last.code === code) phone = last.phone || '';
  } catch {
    /* ignore */
  }
  if (code) {
    $('#t-code').value = code;
    if (phone) {
      $('#t-phone').value = phone;
      search(code, phone);
    } else {
      $('#t-phone').focus();
    }
  }
}

boot();
