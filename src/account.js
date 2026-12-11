import './styles.css';
import './shop.css';
import './shop-pages.css';
import './account.css';
import {
  loadShop,
  money,
  faNum,
  ORDER_STATUSES,
  customerLogin,
  customerRegister,
  customerLogout,
  customerMe,
  customerOrders,
  customerUpdateProfile,
  customerChangePassword,
} from './store.js';
import { mountShell, bindNewsletter, toast, $, $$, faDateTime, escapeHtml } from './ui.js';

let account = null;

function setTab(tab) {
  $$('.account-tab').forEach((button) => button.classList.toggle('active', button.dataset.accTab === tab));
  $$('[data-acc-panel]').forEach((panel) => (panel.hidden = panel.dataset.accPanel !== tab));
}

$$('.account-tab').forEach((button) => button.addEventListener('click', () => setTab(button.dataset.accTab)));

function renderAccount() {
  const guest = $('#account-guest');
  const panel = $('#account-panel');
  if (!account) {
    guest.hidden = false;
    panel.hidden = true;
    return;
  }
  guest.hidden = true;
  panel.hidden = false;
  $('#acc-name').textContent = account.name || 'مشتری';
  $('#acc-phone').textContent = `${account.phone || ''}${account.email ? ` • ${account.email}` : ''}`;
  $('#ap-name').value = account.name || '';
  $('#ap-phone').value = account.phone || '';
  $('#ap-email').value = account.email || '';
  $('#ap-city').value = account.city || '';
  $('#ap-postal').value = account.postal || '';
  $('#ap-address').value = account.address || '';
}

function renderOrders(orders) {
  $('#acc-orders-count').textContent = `${faNum(orders.length)} سفارش`;
  $('#acc-orders').innerHTML = orders.length
    ? orders
        .map(
          (order) => `
      <div class="row-item">
        <div class="row-main">
          <b>${escapeHtml(order.code)} • ${money(order.total)}</b>
          <small>${faDateTime(order.at)} • ${faNum((order.items || []).length)} قلم</small>
          <div class="order-items">
            ${(order.items || [])
              .map(
                (item) =>
                  `<span><span>${escapeHtml(item.name)} × ${faNum(item.qty)}</span><span>${money(item.price * item.qty)}</span></span>`
              )
              .join('')}
          </div>
        </div>
        <span class="pill ${order.status === 'delivered' ? 'green' : order.status === 'canceled' ? 'red' : ''}">${
            ORDER_STATUSES[order.status] || order.status
          }</span>
      </div>`
        )
        .join('')
    : '<div class="muted-empty">هنوز سفارشی با این حساب ثبت نشده است.</div>';
}

async function refresh() {
  account = await customerMe();
  renderAccount();
  if (account) {
    try {
      renderOrders(await customerOrders());
    } catch (error) {
      if (error.status !== 401) toast(error.message || 'سفارش‌ها خوانده نشد');
    }
  }
}

$('#account-login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    account = await customerLogin($('#al-phone').value.trim(), $('#al-password').value);
    event.target.reset();
    toast(`خوش آمدید، ${account.name}`);
    await refresh();
  } catch (error) {
    toast(error.message || 'ورود انجام نشد');
  } finally {
    button.disabled = false;
  }
});

$('#account-register-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    account = await customerRegister({
      name: $('#ar-name').value.trim(),
      phone: $('#ar-phone').value.trim(),
      password: $('#ar-password').value,
      email: $('#ar-email').value.trim(),
    });
    event.target.reset();
    toast('حساب شما ساخته شد');
    await refresh();
  } catch (error) {
    toast(error.message || 'ساخت حساب انجام نشد');
  } finally {
    button.disabled = false;
  }
});

$('#account-profile-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    account = await customerUpdateProfile({
      name: $('#ap-name').value.trim(),
      phone: $('#ap-phone').value.trim(),
      email: $('#ap-email').value.trim(),
      city: $('#ap-city').value.trim(),
      postal: $('#ap-postal').value.trim(),
      address: $('#ap-address').value.trim(),
    });
    renderAccount();
    toast('اطلاعات شما ذخیره شد');
  } catch (error) {
    toast(error.message || 'ذخیره اطلاعات انجام نشد');
  }
});

$('#account-password-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const current = $('#ac-current').value;
  const next = $('#ac-new').value;
  if (!current || !next) {
    toast('رمز فعلی و رمز تازه را وارد کنید.');
    return;
  }
  try {
    await customerChangePassword(current, next);
    event.target.reset();
    account = null;
    renderAccount();
    toast('رمز تغییر کرد؛ دوباره وارد شوید.');
  } catch (error) {
    toast(error.message || 'تغییر رمز انجام نشد');
  }
});

$('#account-logout').addEventListener('click', async () => {
  await customerLogout();
  account = null;
  renderAccount();
  setTab('login');
  toast('از حساب خارج شدید');
});

async function boot() {
  try {
    await loadShop();
  } catch {
    /* صفحهٔ حساب بدون کاتالوگ هم کار می‌کند */
  }
  mountShell();
  bindNewsletter();
  await refresh();
}

boot();
