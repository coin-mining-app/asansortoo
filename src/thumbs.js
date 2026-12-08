/* تصویر قطعه: عکس واقعی آپلودشده یا یک تصویر جایگزین سبک (بدون three.js) */
const cache = new Map();

const PALETTE = {
  motor: ['#3a2f1c', '#dcb56d'],
  sheave: ['#22303c', '#8fc3d8'],
  rope: ['#232a33', '#aab6c4'],
  door: ['#26313a', '#c6ced6'],
  panel: ['#1d2a2e', '#6ad9c8'],
  rail: ['#2b2f36', '#c9d2dc'],
  safety: ['#33232a', '#e0a3a3'],
  cabin: ['#2b261d', '#e6cfa3'],
};

function placeholder(kind) {
  const key = kind || 'motor';
  if (cache.has(key)) return cache.get(key);
  const [from, to] = PALETTE[key] || PALETTE.motor;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${from}"/>
        <stop offset="1" stop-color="#070a0f"/>
      </linearGradient>
      <radialGradient id="r" cx="40%" cy="30%" r="70%">
        <stop offset="0" stop-color="${to}" stop-opacity=".55"/>
        <stop offset="1" stop-color="${to}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="400" fill="url(#g)"/>
    <rect width="400" height="400" fill="url(#r)"/>
    <g fill="none" stroke="${to}" stroke-opacity=".8" stroke-width="9" stroke-linecap="round">
      <circle cx="200" cy="196" r="78"/>
      <circle cx="200" cy="196" r="26"/>
      <path d="M200 92v-22M200 322v-22M96 196H74M326 196h-22M126 122l-16-16M290 286l16 16M274 122l16-16M110 286l-16 16"/>
    </g>
  </svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}

export function thumbUrl(product) {
  if (product && typeof product.image === 'string' && product.image) return product.image;
  return placeholder(product?.kind);
}

export function placeholderFor(kind) {
  return placeholder(kind);
}
