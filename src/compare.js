/* مقایسهٔ قطعات: تا سه قطعه کنار هم در یک جدول */
import { state, productById, money, faNum, categoryName, stockInfo, unitPrice } from './store.js';
import { toast, $ } from './ui.js';
import { thumbUrl } from './thumbs.js';

const KEY = 'arca_compare_v1';
const MAX = 3;

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

function write(ids) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

function changed() {
  document.dispatchEvent(new Event('compare:change'));
}

export function isCompared(id) {
  return read().includes(id);
}

export function compareAdd(product) {
  if (!product?.id) return;
  const ids = read();
  if (ids.includes(product.id)) {
    toast('این قطعه در فهرست مقایسه است.');
    return;
  }
  if (ids.length >= MAX) {
    toast(`برای مقایسه حداکثر ${faNum(MAX)} قطعه را انتخاب کنید.`);
    return;
  }
  write([...ids, product.id]);
  toast(`${product.name} به مقایسه اضافه شد`);
  changed();
}

export function compareRemove(id) {
  write(read().filter((item) => item !== id));
  changed();
}

/* ───────────── bar and modal ───────────── */

function markup() {
  return `
  <div class="cmp-bar" id="cmp-bar" hidden>
    <div class="cmp-bar-info">
      <b id="cmp-title">مقایسهٔ قطعات</b>
      <div class="cmp-chips" id="cmp-chips"></div>
    </div>
    <div class="cmp-bar-actions">
      <button type="button" class="btn gold small" id="cmp-open">مقایسه کن</button>
      <button type="button" class="chip-btn" id="cmp-clear">پاک کردن</button>
    </div>
  </div>

  <div class="modal" id="cmp-modal" aria-hidden="true">
    <div class="modal-backdrop" data-cmp-close></div>
    <div class="modal-panel cmp-panel" role="dialog" aria-modal="true">
      <button class="modal-close" data-cmp-close aria-label="بستن">×</button>
      <h2>مقایسهٔ قطعات</h2>
      <p class="fine">ویژگی‌ها کنار هم آمده‌اند تا انتخاب راحت‌تر شود.</p>
      <div class="cmp-table" id="cmp-table"></div>
    </div>
  </div>`;
}

function renderBar() {
  const ids = read();
  const bar = $('#cmp-bar');
  if (!bar) return 0;
  bar.hidden = ids.length === 0;
  $('#cmp-title').textContent = `مقایسهٔ ${faNum(ids.length)} قطعه`;
  $('#cmp-chips').innerHTML = ids
    .map((id) => {
      const product = productById(id);
      if (!product) return '';
      return `<span class="cmp-chip"><img src="${thumbUrl(product)}" alt="" />${product.name}<button type="button" data-cmp-remove="${product.id}" aria-label="حذف">×</button></span>`;
    })
    .join('');
  return ids.length;
}

function specRows(products) {
  const keys = [];
  for (const product of products) {
    for (const [key] of product.specs || []) if (!keys.includes(key)) keys.push(key);
  }
  const rows = [
    ['قیمت', (product) => (product.inquiry ? 'استعلامی' : money(unitPrice(product, product.wholesaleMin || 1)))],
    ['دسته', (product) => categoryName(product.category)],
    ['کد قطعه', (product) => product.sku || '—'],
    ['موجودی', (product) => stockInfo(product.stock).text],
  ];
  for (const key of keys) {
    rows.push([key, (product) => (product.specs || []).find(([k]) => k === key)?.[1] || '—']);
  }
  return rows;
}

function renderTable() {
  const wrap = $('#cmp-table');
  if (!wrap) return;
  const products = read().map(productById).filter(Boolean);
  if (!products.length) {
    wrap.innerHTML = '<div class="muted-empty">قطعه‌ای برای مقایسه انتخاب نشده است.</div>';
    return;
  }
  const rows = specRows(products);
  wrap.innerHTML = `
    <table class="cmp-grid">
      <thead>
        <tr>
          <th></th>
          ${products
            .map(
              (product) => `
            <th>
              <img src="${thumbUrl(product)}" alt="${product.name}" />
              <a href="/product.html?id=${encodeURIComponent(product.id)}">${product.name}</a>
              <button type="button" class="cmp-remove" data-cmp-remove="${product.id}">حذف از مقایسه</button>
            </th>`
            )
            .join('')}
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            ([label, value]) =>
              `<tr><th>${label}</th>${products.map((product) => `<td>${value(product)}</td>`).join('')}</tr>`
          )
          .join('')}
      </tbody>
    </table>`;
}

export function mountCompare() {
  if (state().products.length === 0) return;
  if (!document.getElementById('cmp-bar')) document.body.insertAdjacentHTML('beforeend', markup());

  document.addEventListener('compare:change', () => {
    renderBar();
    renderTable();
    document.querySelectorAll('[data-compare]').forEach((button) => {
      button.classList.toggle('on', isCompared(button.dataset.compare));
    });
  });

  document.addEventListener('click', (event) => {
    const add = event.target.closest('[data-compare]');
    if (add) {
      event.preventDefault();
      compareAdd(productById(add.dataset.compare));
      return;
    }
    const remove = event.target.closest('[data-cmp-remove]');
    if (remove) {
      event.preventDefault();
      compareRemove(remove.dataset.cmpRemove);
      return;
    }
    if (event.target.closest('#cmp-open')) {
      renderTable();
      const modal = $('#cmp-modal');
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('locked');
      return;
    }
    if (event.target.closest('#cmp-clear')) {
      write([]);
      changed();
      return;
    }
    if (event.target.closest('[data-cmp-close]')) {
      const modal = $('#cmp-modal');
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('locked');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const modal = $('#cmp-modal');
    if (modal?.classList.contains('open')) {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('locked');
    }
  });

  renderBar();
}
