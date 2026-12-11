import './styles.css';
import './shop.css';
import './shop-pages.css';
import {
  state,
  loadShop,
  money,
  faNum,
  categoryName,
  productById,
  searchText,
  normalize,
  stockInfo,
} from './store.js';
import { addToCart } from './cart.js';
import { mountShell, applyBrand, bindNewsletter, toast, $, $$ } from './ui.js';
import { thumbUrl } from './thumbs.js';
import { mountCompare, isCompared } from './compare.js';
import { applySiteSeo } from './seo.js';

const shop = state();

/* ---------------- settings ---------------- */

function applySettings() {
  const settings = shop.settings;
  $('#hero-badge').textContent = settings.heroBadge;
  $('#hero-title').textContent = settings.heroTitle;
  $('#hero-text').textContent = settings.heroText;
  $('#about-title').textContent = settings.aboutTitle;
  $('#about-text').textContent = settings.aboutText;
  $('#about-points').innerHTML = (settings.aboutPoints || []).map((point) => `<li>${point}</li>`).join('');
  $('#hero-trust-value').textContent = settings.stats?.[0]?.value || '۱۲۰۰+';
  $('#hero-trust-label').textContent = settings.stats?.[0]?.label || 'قطعه آماده ارسال';

  $('#stats').innerHTML = (settings.stats || [])
    .map((item) => `<div class="stat"><b>${item.value}</b><span>${item.label}</span></div>`)
    .join('');

  const icons = ['◈', '✦', '⚡', '☎', '▣', '✓', '⌂'];
  $('#features-grid').innerHTML = (settings.features || [])
    .map(
      (feature, index) => `
      <article class="feature">
        <span class="ico" aria-hidden="true">${icons[index % icons.length]}</span>
        <h3>${feature.title}</h3>
        <p>${feature.text}</p>
      </article>`
    )
    .join('');

  $('#about-panel').innerHTML =
    [
      { k: 'تعداد قطعات', v: `${faNum(shop.products.length)} قطعه` },
      { k: 'دسته‌بندی', v: `${faNum(shop.categories.length)} گروه` },
      { k: 'ارسال', v: 'سراسر کشور' },
      { k: 'گارانتی', v: '۱۲ تا ۲۴ ماه' },
    ]
      .map((row) => `<div class="kv"><span>${row.k}</span><b>${row.v}</b></div>`)
      .join('') +
    `<div class="about-note">هر قطعه عکس واقعی و مدل سه‌بعدی خودش را دارد؛ مدل را در صفحهٔ قطعه بچرخانید.</div>`;

  applyBrand();
  document.title = `${settings.brand} | ${settings.brandSub}`;
  applySiteSeo(settings);
}

/* ---------------- hero 3D ---------------- */

let featured = null;
let heroConfig = { kind: 'motor', color: '#c9a45f', finish: 'paint', params: {} };
let heroViewer = null;

/* نسخهٔ سبک بالای صفحه: یک عکس ثابت بدون بارگذاری کتابخانهٔ سه‌بعدی */
function showHeroStill() {
  const canvas = $('#hero-canvas');
  canvas.innerHTML = `<img class="stage-still-img" src="${thumbUrl(featured)}" alt="${featured.name}" />`;
  document.querySelector('.hero-stage')?.classList.add('stage-still');
  $('#hero-spin').hidden = true;
  $('#hero-colors').hidden = true;
}

function initHero() {
  featured = shop.products.find((product) => product.kind === 'motor') || shop.products[0];
  if (!featured) return;
  heroConfig = JSON.parse(JSON.stringify(featured.model));
  $('#hero-open').href = `/product.html?id=${encodeURIComponent(featured.id)}`;
  renderHeroSwatches();

  /* روی موبایل، شبکهٔ کند و حالت «کم‌مصرف» مدل سه‌بعدی بارگذاری نمی‌شود */
  const connection = navigator.connection || {};
  const lightMode =
    window.innerWidth < 720 ||
    connection.saveData === true ||
    /(^|-)2g$/.test(connection.effectiveType || '') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (lightMode) {
    showHeroStill();
    return;
  }

  /* سه‌بعدی فقط پس از نمایش اولیهٔ صفحه و به‌صورت جداگانه دانلود می‌شود */
  const start = async () => {
    if (heroViewer) return;
    try {
      const { PartViewer } = await import('./viewer.js');
      heroViewer = new PartViewer($('#hero-canvas'), heroConfig, { autoRotate: true });
    } catch (error) {
      console.warn('3D unavailable', error);
      showHeroStill();
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 900);
}

function renderHeroSwatches() {
  const palette = featured?.palette?.length ? featured.palette : ['#c9a45f', '#1f242b', '#c8d0d8'];
  $('#hero-colors').innerHTML = palette
    .map(
      (color) =>
        `<button type="button" class="swatch${color === heroConfig.color ? ' active' : ''}" data-hero-color="${color}" aria-label="رنگ ${color}" style="background:radial-gradient(circle at 32% 28%, rgba(255,255,255,.5), transparent 46%), ${color}"></button>`
    )
    .join('');
}

$('#hero-colors').addEventListener('click', (event) => {
  const button = event.target.closest('[data-hero-color]');
  if (!button) return;
  heroConfig.color = button.dataset.heroColor;
  heroViewer?.setConfig(heroConfig);
  renderHeroSwatches();
});

$('#hero-spin').addEventListener('click', (event) => {
  const active = event.currentTarget.classList.toggle('active');
  heroViewer?.setAutoRotate(active);
});

/* ---------------- catalog ---------------- */

const PAGE_SIZE = 24;
const grid = $('#product-grid');
const list = {
  cat: 'all',
  q: '',
  sort: 'default',
  capacity: 'all',
  speed: 'all',
  priceMax: null,
  inStock: false,
  visible: PAGE_SIZE,
};

function priceCeiling() {
  const prices = shop.products.filter((product) => !product.inquiry).map((product) => product.price);
  return prices.length ? Math.max(...prices) : 0;
}

function initFilters() {
  const capacities = [...new Set(shop.products.map((product) => product.attrs?.capacity).filter(Boolean))].sort((a, b) => a - b);
  const speeds = [...new Set(shop.products.map((product) => product.attrs?.speed).filter(Boolean))].sort((a, b) => a - b);

  $('#f-capacity').innerHTML =
    '<option value="all">همه</option>' +
    capacities.map((value) => `<option value="${value}">${faNum(value)} کیلوگرم</option>`).join('');
  $('#f-speed').innerHTML =
    '<option value="all">همه</option>' + speeds.map((value) => `<option value="${value}">${faNum(value)} متر بر ثانیه</option>`).join('');

  const ceiling = priceCeiling();
  const slider = $('#f-price');
  slider.max = String(Math.max(1, Math.round(ceiling / 1_000_000)));
  slider.value = slider.max;
  list.priceMax = null;
  updatePriceLabel();
}

function updatePriceLabel() {
  const label = $('#f-price-label');
  if (!list.priceMax) label.textContent = 'همه';
  else label.textContent = `تا ${money(list.priceMax)}`;
}

function currentProducts() {
  const query = normalize(list.q);
  let items = shop.products.filter((product) => {
    if (list.cat !== 'all' && product.category !== list.cat) return false;
    if (list.capacity !== 'all' && String(product.attrs?.capacity ?? '') !== list.capacity) return false;
    if (list.speed !== 'all' && String(product.attrs?.speed ?? '') !== list.speed) return false;
    if (list.inStock && Number(product.stock) <= 0) return false;
    if (list.priceMax && !product.inquiry && product.price > list.priceMax) return false;
    if (query && !searchText(product).includes(query)) return false;
    return true;
  });

  if (list.sort === 'cheap') items = [...items].sort((a, b) => (a.inquiry ? Infinity : a.price) - (b.inquiry ? Infinity : b.price));
  if (list.sort === 'expensive') items = [...items].sort((a, b) => b.price - a.price);
  if (list.sort === 'stock') items = [...items].sort((a, b) => b.stock - a.stock);
  if (list.sort === 'newest') items = [...items].reverse();
  return items;
}

function renderFilterChips() {
  const chips = [{ key: 'all', name: 'همه قطعات' }, ...shop.categories];
  $('#filters').innerHTML = chips
    .map(
      (category) =>
        `<button class="filter${list.cat === category.key ? ' active' : ''}" data-filter="${category.key}">${category.name}</button>`
    )
    .join('');
}

function renderCategoryStrip() {
  const icons = ['⚙', '◉', '▤', '▣', '⌗', '⛨', '⌂'];
  $('#category-strip').innerHTML = shop.categories
    .map((category, index) => {
      const count = shop.products.filter((product) => product.category === category.key).length;
      return `
        <button class="category-card${list.cat === category.key ? ' active' : ''}" data-filter="${category.key}">
          <span class="cat-ico" aria-hidden="true">${icons[index % icons.length]}</span>
          <b>${category.name}</b>
          <small>${faNum(count)} قطعه</small>
        </button>`;
    })
    .join('');
}

function cardHTML(product) {
  const stock = stockInfo(product.stock);
  const price = product.inquiry ? '<b class="inquiry-price">قیمت استعلامی</b>' : `<b>${money(product.price)}</b>`;
  const action = product.inquiry
    ? `<a class="btn gold" href="/product.html?id=${encodeURIComponent(product.id)}">استعلام قیمت</a>`
    : `<button class="btn gold" data-add="${product.id}" ${product.stock <= 0 ? 'disabled' : ''}>افزودن به سبد</button>`;

  return `
    <article class="card">
      <button type="button" class="cmp-btn${isCompared(product.id) ? ' on' : ''}" data-compare="${product.id}" title="افزودن به مقایسه" aria-label="افزودن ${product.name} به مقایسه">⇄</button>
      <a class="card-media" href="/product.html?id=${encodeURIComponent(product.id)}" aria-label="صفحهٔ ${product.name}">
        <img src="${thumbUrl(product)}" alt="${product.name}" loading="lazy" class="loaded" />
        <span class="badge">${categoryName(product.category)}</span>
      </a>
      <div class="card-body">
        <span class="sku">${product.sku || '—'}</span>
        <h3><a href="/product.html?id=${encodeURIComponent(product.id)}">${product.name}</a></h3>
        <p>${product.desc || ''}</p>
        <div class="price-line">
          ${price}
          <span class="stock-pill ${stock.cls}">${stock.text}</span>
        </div>
        <div class="card-foot">
          <div class="card-actions">
            <a class="btn ghost" href="/product.html?id=${encodeURIComponent(product.id)}">مشخصات</a>
            ${action}
          </div>
        </div>
      </div>
    </article>`;
}

function renderCatalog(resetPage = false) {
  if (resetPage) list.visible = PAGE_SIZE;
  const all = currentProducts();
  const items = all.slice(0, list.visible);

  grid.innerHTML = all.length
    ? items.map(cardHTML).join('')
    : `<div class="empty">قطعه‌ای با این مشخصات پیدا نشد. فیلترها را پاک کنید یا عبارت دیگری جست‌وجو کنید.</div>`;

  $('#catalog-count').textContent = all.length
    ? `${faNum(all.length)} قطعه${all.length > items.length ? ` • نمایش ${faNum(items.length)}` : ''}`
    : 'نتیجه‌ای پیدا نشد';
  const more = $('#load-more');
  more.hidden = all.length <= items.length;
  more.textContent = `نمایش ${faNum(Math.min(PAGE_SIZE, all.length - items.length))} قطعهٔ بیشتر`;
}

function renderAll() {
  renderFilterChips();
  renderCategoryStrip();
  renderCatalog(true);
}

$('#filters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  list.cat = button.dataset.filter;
  renderAll();
});

$('#category-strip').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  list.cat = button.dataset.filter;
  renderAll();
  document.getElementById('catalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

let searchTimer = null;
$('#search').addEventListener('input', (event) => {
  list.q = event.target.value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => renderCatalog(true), 180);
});

$('#sort').addEventListener('change', (event) => {
  list.sort = event.target.value;
  renderCatalog(true);
});

$('#f-capacity').addEventListener('change', (event) => {
  list.capacity = event.target.value;
  renderCatalog(true);
});
$('#f-speed').addEventListener('change', (event) => {
  list.speed = event.target.value;
  renderCatalog(true);
});
$('#f-stock').addEventListener('change', (event) => {
  list.inStock = event.target.checked;
  renderCatalog(true);
});

$('#f-price').addEventListener('input', (event) => {
  const ceiling = Number(event.target.max) * 1_000_000;
  const value = Number(event.target.value) * 1_000_000;
  list.priceMax = value >= ceiling ? null : value;
  updatePriceLabel();
  renderCatalog(true);
});

$('#f-reset').addEventListener('click', () => {
  Object.assign(list, { cat: 'all', q: '', sort: 'default', capacity: 'all', speed: 'all', priceMax: null, inStock: false });
  $('#search').value = '';
  $('#sort').value = 'default';
  $('#f-capacity').value = 'all';
  $('#f-speed').value = 'all';
  $('#f-stock').checked = false;
  const slider = $('#f-price');
  slider.value = slider.max;
  updatePriceLabel();
  renderAll();
});

$('#load-more').addEventListener('click', () => {
  list.visible += PAGE_SIZE;
  renderCatalog();
});

grid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-add]');
  if (!button) return;
  const product = productById(button.dataset.add);
  if (!product) return;
  if (product.stock <= 0) {
    toast('این قطعه فعلاً ناموجود است؛ برای موجودی تماس بگیرید.');
    return;
  }
  addToCart(product, product.model?.color, 1);
});

/* ---------------- boot ---------------- */

function showServerError(error) {
  const banner = document.createElement('div');
  banner.className = 'sys-banner';
  banner.innerHTML = `<b>ارتباط با سرور فروشگاه برقرار نشد.</b> ${error.message} <button type="button" class="chip-btn" onclick="location.reload()">تلاش دوباره</button>`;
  document.body.prepend(banner);
}

async function boot() {
  try {
    await loadShop();
  } catch (error) {
    showServerError(error);
    return;
  }
  mountShell();
  mountCompare();
  applySettings();
  initHero();
  initFilters();
  renderAll();
  bindNewsletter();
}

boot();
