import './styles.css';
import './shop.css';
import './shop-pages.css';
import { state, loadShop, money, faNum, categoryName, productById, stockInfo, unitPrice, wholesaleApplies } from './store.js';
import { mountCompare, compareAdd } from './compare.js';
import { applyProductSeo } from './seo.js';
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

/* عکس‌های واقعی قطعه؛ اگر ثبت نشده باشد، مدل سه‌بعدی نشان داده می‌شود */
function productPhotos() {
  const list = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
  if (list.length) return list;
  return product.image ? [product.image] : [];
}

let photos = [];
let activePhoto = 0;

function renderGallery() {
  $('#pv-gallery').hidden = photos.length < 2;
  $('#pv-gallery').innerHTML = photos
    .slice(0, 8)
    .map(
      (src, index) =>
        `<button type="button" class="pv-thumb${index === activePhoto ? ' on' : ''}" data-photo="${index}" aria-label="عکس ${index + 1}"><img src="${src}" alt="${product.name} — عکس ${index + 1}" loading="lazy" /></button>`
    )
    .join('');
}

function showPhoto(index = 0) {
  activePhoto = Math.min(Math.max(0, index), Math.max(0, photos.length - 1));
  const image = $('#pv-image');
  image.src = photos[activePhoto];
  image.alt = product.name;
  image.hidden = false;
  $('#pv-loading').hidden = true;
  $('#pv-canvas').hidden = true;
  $('#pv-hint').hidden = true;
  $('#pv-tools').hidden = true;
  renderGallery();
  setMediaTab('photo');
}

async function show3D() {
  $('#pv-image').hidden = true;
  $('#pv-gallery').hidden = true;
  $('#pv-loading').hidden = true;
  $('#pv-canvas').hidden = false;
  $('#pv-hint').hidden = false;
  $('#pv-tools').hidden = false;
  setMediaTab('3d');
  if (viewer) {
    viewer.setConfig({ ...product.model, color: activeColor });
    return;
  }
  $('#pv-canvas').innerHTML = '<div class="media-loading">در حال آماده‌سازی نمایش سه‌بعدی…</div>';
  try {
    /* کتابخانهٔ سه‌بعدی فقط وقتی لازم است دانلود می‌شود */
    const { PartViewer } = await import('./viewer.js');
    $('#pv-canvas').innerHTML = '';
    viewer = new PartViewer($('#pv-canvas'), { ...product.model, color: activeColor }, { autoRotate: true });
  } catch (error) {
    console.warn(error);
    $('#pv-canvas').innerHTML = '<div class="media-loading">نمایش سه‌بعدی در این مرورگر فعال نیست؛ از عکس محصول استفاده کنید.</div>';
  }
}

/* قیمت واحد با احتساب قیمت عمده و نمایش آن */
function updatePrice() {
  if (!product) return;
  const price = $('#pv-price');
  const note = $('#pv-wholesale');
  price.textContent = product.inquiry ? 'قیمت استعلامی' : money(unitPrice(product, qty));
  price.classList.toggle('inquiry-price', product.inquiry);
  const hasWholesale = !product.inquiry && Number(product.wholesalePrice) > 0 && Number(product.wholesaleMin) >= 2;
  if (note) {
    note.hidden = !hasWholesale;
    if (hasWholesale) {
      note.textContent = wholesaleApplies(product, qty)
        ? `قیمت عمده برای ${faNum(qty)} عدد اعمال شد`
        : `از ${faNum(product.wholesaleMin)} عدد، هر ${money(product.wholesalePrice)}`;
    }
  }
}

function setMediaTab(mode) {
  document.querySelectorAll('[data-media]').forEach((button) => {
    button.classList.toggle('active', button.dataset.media === mode);
  });
}

/* روی موبایل و شبکهٔ کند، مدل سه‌بعدی تا وقتی کاربر خودش نخواهد دانلود نمی‌شود */
function lightViewer() {
  const connection = navigator.connection || {};
  return (
    window.innerWidth < 720 ||
    connection.saveData === true ||
    /(^|-)2g$/.test(connection.effectiveType || '') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function setupMedia() {
  photos = productPhotos();
  activePhoto = 0;
  if (photos.length) {
    $('#pv-tabs').hidden = false;
    showPhoto(0);
    return;
  }
  if (lightViewer()) {
    /* نسخهٔ سبک: تصویر جایگزین تا وقتی کاربر دکمهٔ سه‌بعدی را بزند */
    const image = $('#pv-image');
    image.src = thumbUrl(product);
    image.alt = product.name;
    image.hidden = false;
    $('#pv-loading').hidden = true;
    $('#pv-canvas').hidden = true;
    $('#pv-tabs').hidden = false;
    $('#pv-tabs').querySelector('[data-media="photo"]').hidden = true;
    setMediaTab('3d');
    return;
  }
  $('#pv-tabs').hidden = true;
  show3D();
}

$('#pv-tabs').addEventListener('click', (event) => {
  const button = event.target.closest('[data-media]');
  if (!button) return;
  if (button.dataset.media === 'photo') showPhoto(activePhoto);
  else show3D();
});

$('#pv-gallery').addEventListener('click', (event) => {
  const button = event.target.closest('[data-photo]');
  if (!button) return;
  showPhoto(Number(button.dataset.photo));
});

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

  applyProductSeo(product, settings);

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

  updatePrice();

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

const maxQty = () => Math.max(1, Math.min(99, Number(product?.stock) || 1));

$('#pv-plus').addEventListener('click', () => {
  qty = Math.min(maxQty(), qty + 1);
  $('#pv-qty').textContent = faNum(qty);
  updatePrice();
});
$('#pv-minus').addEventListener('click', () => {
  qty = Math.max(1, qty - 1);
  $('#pv-qty').textContent = faNum(qty);
  updatePrice();
});

$('#pv-compare')?.addEventListener('click', () => {
  if (product) compareAdd(product);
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
  mountCompare();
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
