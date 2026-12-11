/* تصویر سبک قطعه: عکس واقعی آپلودشده یا یک تصویر جایگزین SVG (بدون three.js) */
const cache = new Map();

/* شکل سادهٔ هر نوع قطعه؛ سبک و بدون بارگذاری کتابخانهٔ سه‌بعدی */
const SHAPES = {
  motor: `
    <rect x="118" y="150" width="164" height="104" rx="22"/>
    <circle cx="282" cy="202" r="62"/>
    <circle cx="282" cy="202" r="22"/>
    <path d="M118 180h-26M118 224h-26"/>`,
  sheave: `
    <circle cx="200" cy="200" r="92"/>
    <circle cx="200" cy="200" r="62"/>
    <circle cx="200" cy="200" r="20"/>
    <path d="M200 108v-18M200 310v-18M108 200H90M310 200h18"/>`,
  rope: `
    <path d="M120 96c56 34 56 78 0 112s-56 78 0 112"/>
    <path d="M172 96c56 34 56 78 0 112s-56 78 0 112"/>
    <path d="M224 96c56 34 56 78 0 112s-56 78 0 112"/>
    <path d="M276 96c56 34 56 78 0 112s-56 78 0 112"/>`,
  door: `
    <rect x="110" y="96" width="84" height="208" rx="10"/>
    <rect x="206" y="96" width="84" height="208" rx="10"/>
    <path d="M200 108v184"/>`,
  panel: `
    <rect x="104" y="112" width="192" height="176" rx="16"/>
    <rect x="132" y="140" width="136" height="60" rx="8"/>
    <circle cx="158" cy="234" r="13"/>
    <circle cx="200" cy="234" r="13"/>
    <circle cx="242" cy="234" r="13"/>`,
  rail: `
    <path d="M150 74h100v34h-33v218h-34V108h-33z"/>`,
  safety: `
    <path d="M200 88 318 138v78c0 62-52 104-118 118-66-14-118-56-118-118v-78z"/>
    <path d="M200 150v96"/>`,
  cabin: `
    <rect x="88" y="84" width="224" height="216" rx="14"/>
    <path d="M200 84v216M88 196h224"/>`,
};

/* رنگ خیلی تیره روی پس‌زمینهٔ تیره دیده نمی‌شود؛ به سفید نزدیکش می‌کنیم */
function visibleColor(color) {
  const hex = String(color || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return '#c9a45f';
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lighten = (amount) => rgb.map((value) => Math.round(value + (255 - value) * amount));
  let out = rgb;
  for (let step = 0; step <= 4; step += 1) {
    const [r, g, b] = out;
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (luminance >= 0.52) break;
    out = lighten(0.22);
  }
  return `#${out.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function draw(product) {
  const kind = product?.kind || product?.model?.kind || 'motor';
  const accent = visibleColor(product?.model?.color || product?.palette?.[0]);
  const shape = SHAPES[kind] || SHAPES.motor;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#1b2230"/>
        <stop offset="1" stop-color="#070a0f"/>
      </linearGradient>
      <radialGradient id="r" cx="46%" cy="34%" r="62%">
        <stop offset="0" stop-color="${accent}" stop-opacity=".28"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="400" fill="url(#g)"/>
    <rect width="400" height="400" fill="url(#r)"/>
    <g fill="none" stroke="${accent}" stroke-opacity=".92" stroke-width="8"
       stroke-linecap="round" stroke-linejoin="round">${shape}</g>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function thumbUrl(product) {
  if (product && typeof product.image === 'string' && product.image) return product.image;
  const list = Array.isArray(product?.images) ? product.images : [];
  if (list.length) return list[0];
  const kind = product?.kind || product?.model?.kind || 'motor';
  const key = `${kind}|${product?.model?.color || product?.palette?.[0] || ''}`;
  if (cache.has(key)) return cache.get(key);
  const url = draw(product);
  cache.set(key, url);
  return url;
}

export function placeholderFor(kind) {
  return thumbUrl({ kind });
}
