import './styles.css';
import './shop.css';
import './shop-pages.css';
import { state, loadShop, money, faNum, categoryName, productById, stockInfo } from './store.js';
import { PartViewer } from './viewer.js';
import { addToCart } from './cart.js';
import { mountShell, bindNewsletter, toast, $ } from './ui.js';
import { thumbUrl } from './thumbs.js';

const shop = state();
let product = null;
let viewer = null;
let activeColor = null;
let qty = 1;

const query = new URLSearchParams(location.search);
const productId = query.get('id');

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

function renderSwatches() {
  const palette = product.palette?.length ? product.palette : [product.model?.color || '#c9a45f'];
  $('#pv-colors').innerHTML = palette
    .map(
      (color) =>
        `<button type="button" class="swatch${color === activeColor ? ' active' : ''}" data-color="${color}" aria-label="رنگ ${color}" style="background:radial-gradient(circle at 32% 28%, rgba(255,255,255,.5), transparent 46%), ${color}"></button>`
    )
    .join('');
}

function setupMedia() {
  if (product.image) {
    const image = $('#pv-image');
    image.src = product.image;
    image.alt = product.name;
    image.hidden = false;
    $('#pv-canvas').hidden = true;
    $('#pv-hint').hidden = true;
    $('#pv-spin').hidden = true;
    $('#pv-colors').closest('.media-tools').hidden = true;
    return;
  }
  try {
    viewer = new PartViewer($('#pv-canvas'), { ...product.model, color: activeColor }, { autoRotate: true });
  } catch (error) {
    console.warn(error);
    $('#pv-canvas').innerHTML = '<div class="empty" style="margin:24px;border:0">نمایش سه‌بعدی در این مرورگر فعال نیست.</div>';
  }
}

function renderRelated(related) {
  if (!related.length) return;
  $('#related-block').hidden = false;
  $('#related-grid').innerHTML = related
    .map(
      (item) => `
      <article class="card">
        <a class="card-media" href="/product.html?id=${encodeURIComponent(item.id)}">
          <img src="${thumbUrl(item)}" alt="${item.name}" loading="lazy" class="loaded" />
          <span class="badge">${categoryName(item.category)}</span>
        </a>
        <div class="card-body">
          <span class="sku">${item.sku || '—'}</span>
          <h3><a href="/product.html?id=${encodeURIComponent(item.id)}">${item.name}</a></h3>
          <div class="price-line">
            <b>${item.inquiry ? 'قیمت استعلامی' : money(item.price)}</b>
            <span class="stock-pill ${stockInfo(item.stock).cls}">${stockInfo(item.stock).text}</span>
          </div>
        </div>
      </article>`
    )
    .join('');
}

function renderProduct() {
  const settings = shop.settings;
  const stock = stockInfo(product.stock);

  document.title = `${product.name} | ${settings.brand}`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', product.desc || product.name);

  setText('#crumb-cat', categoryName(product.category));
  setText('#crumb-name', product.name);
  setText('#pv-cat', categoryName(product.category));
  setText('#pv-name', product.name);
  setText('#pv-sku', product.sku || '—');
  setText('#pv-sku-text', product.sku || '—');
  setText('#pv-desc', product.desc || '');
  setText('#pv-unit', `قیمت برای هر ${product.unit || 'عدد'}`);
  setText('#pv-long', product.desc || 'برای این قطعه توضیح تکمیلی ثبت نشده است؛ برای مشاورهٔ فنی با ما تماس بگیرید.');

  const stockElement = $('#pv-stock');
  stockElement.className = `stock-pill ${stock.cls}`;
  stockElement.textContent = stock.text;

  $('#pv-price').textContent = product.inquiry ? 'قیمت استعلامی' : money(product.price);
  $('#pv-price').classList.toggle('inquiry-price', product.inquiry);

  $('#pv-features').innerHTML = (product.features || []).map((feature) => `<li>${feature}</li>`).join('');

  const specs = product.specs || [];
  $('#pv-specs').innerHTML = specs
    .map(([key, value]) => `<div class="spec-row"><span>${key}</span><b>${value}</b></div>`)
    .join('');
  setText('#spec-count', specs.length ? `${faNum(specs.length)} ردیف` : '');
  if (!specs.length) $('#pv-specs').innerHTML = '<p class="fine">مشخصات فنی برای این قطعه ثبت نشده است.</p>';

  setText('#ship-text', settings.shippingText);
  setText('#warranty-text', settings.warrantyText);
  setText('#returns-text', settings.returnsText);

  const addButton = $('#pv-add');
  const buyButton = $('#pv-buy');
  const inquiryButton = $('#pv-inquiry');

  if (product.inquiry || product.stock <= 0) {
    addButton.hidden = true;
    buyButton.hidden = true;
    inquiryButton.classList.add('gold');
    inquiryButton.classList.remove('ghost');
    inquiryButton.textContent = product.stock <= 0 ? 'استعلام موجودی و قیمت' : 'استعلام قیمت';
  } else {
    inquiryButton.textContent = 'سؤال فنی / استعلام';
  }

  activeColor = product.model?.color || '#c9a45f';
  renderSwatches();
  setupMedia();

  $('#pv-qty').textContent = faNum(qty);
  setText('#inquiry-product', product.name);
}

$('#pv-colors').addEventListener('click', (event) => {
  const button = event.target.closest('[data-color]');
  if (!button || !product) return;
  activeColor = button.dataset.color;
  viewer?.setConfig({ ...product.model, color: activeColor });
  renderSwatches();
});

$('#pv-plus').addEventListener('click', () => {
  qty = Math.min(99, qty + 1);
  $('#pv-qty').textContent = faNum(qty);
});
$('#pv-minus').addEventListener('click', () => {
  qty = Math.max(1, qty - 1);
  $('#pv-qty').textContent = faNum(qty);
});
$('#pv-spin').addEventListener('click', (event) => {
  const active = event.currentTarget.classList.toggle('active');
  viewer?.setAutoRotate(active);
});

$('#pv-add').addEventListener('click', () => {
  if (!product) return;
  addToCart(product, activeColor, qty);
});

$('#pv-buy').addEventListener('click', () => {
  if (!product) return;
  addToCart(product, activeColor, qty);
  setTimeout(() => (location.href = '/checkout.html'), 350);
});

/* ---------------- inquiry ---------------- */

function openInquiry() {
  const modal = $('#inquiry-modal');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');
  $('#inquiry-status').textContent = 'درخواست شما در پنل فروشگاه ثبت می‌شود و کارشناس تماس می‌گیرد.';
  $('#inquiry-status').style.color = '';
}

function closeInquiry() {
  const modal = $('#inquiry-modal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('locked');
}

$('#pv-inquiry').addEventListener('click', openInquiry);
document.querySelectorAll('[data-close-inquiry]').forEach((element) => element.addEventListener('click', closeInquiry));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeInquiry();
});

$('#inquiry-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = $('#inquiry-status');
  const body = {
    kind: 'inquiry',
    productId: product.id,
    productName: product.name,
    name: $('#i-name').value.trim(),
    phone: $('#i-phone').value.trim(),
    qty: Number($('#i-qty').value) || 1,
    text: `${$('#i-city').value.trim() ? `شهر: ${$('#i-city').value.trim()} • ` : ''}${$('#i-note').value.trim()}`,
  };
  if (!body.name || !body.phone) {
    status.textContent = 'نام و شماره تماس را کامل کنید.';
    status.style.color = '#ff9c9c';
    return;
  }
  status.textContent = 'در حال ارسال…';
  try {
    const response = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'ارسال درخواست انجام نشد');
    status.textContent = 'درخواست ثبت شد. کارشناس فروش تماس می‌گیرد.';
    status.style.color = '#9ff0e2';
    toast('درخواست استعلام ثبت شد');
    setTimeout(closeInquiry, 1200);
  } catch (error) {
    status.textContent = error.message;
    status.style.color = '#ff9c9c';
  }
});

/* ---------------- boot ---------------- */

async function boot() {
  try {
    await loadShop();
  } catch (error) {
    document.getElementById('product-root').innerHTML = `<div class="empty">ارتباط با سرور برقرار نشد: ${error.message}</div>`;
    return;
  }
  mountShell();
  bindNewsletter();
  document.querySelectorAll('[data-phone]').forEach((element) => (element.textContent = shop.settings.phone));

  product = productById(productId);
  if (!product) {
    document.getElementById('product-root').innerHTML =
      '<div class="empty">این قطعه پیدا نشد یا حذف شده است. <a class="link-btn" href="/index.html#catalog">بازگشت به کاتالوگ</a></div>';
    return;
  }

  renderProduct();

  const related = shop.products
    .filter((item) => item.id !== product.id && item.category === product.category)
    .slice(0, 4);
  renderRelated(related);
}

boot();
