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
  buffer: `
    <rect x="132" y="300" width="136" height="24" rx="6"/>
    <rect x="156" y="180" width="88" height="120" rx="8"/>
    <path d="M200 180v-52"/>
    <rect x="168" y="108" width="64" height="14" rx="6"/>
    <path d="M164 210h72M164 234h72M164 258h72"/>`,
  tools: `
    <path d="M186 300V150"/>
    <path d="M164 150h44l-6-34h-32z"/>
    <path d="M168 116h8v-18h-8zM196 116h8v-18h-8z"/>
    <rect x="172" y="262" width="28" height="48" rx="12"/>`,
  gearbox: `
    <rect x="108" y="156" width="150" height="128" rx="12"/>
    <path d="M258 220h48"/>
    <circle cx="258" cy="220" r="34"/>
    <path d="M108 220H78M140 156v-28h34"/>
    <path d="M120 284v20h24M246 284v20h-24"/>`,
  hydraulic: `
    <rect x="92" y="196" width="216" height="124" rx="10"/>
    <rect x="120" y="150" width="112" height="56" rx="26"/>
    <path d="M232 178h52M232 196h34"/>
    <circle cx="286" cy="150" r="18"/>
    <path d="M140 320v16M258 320v16"/>`,
  cable: `
    <circle cx="186" cy="200" r="94"/>
    <circle cx="186" cy="200" r="52"/>
    <circle cx="186" cy="200" r="20"/>
    <path d="M280 200c46 0 46 34 46 62s-24 40-56 40"/>`,
  device: `
    <rect x="116" y="112" width="168" height="168" rx="12"/>
    <rect x="140" y="140" width="120" height="26" rx="5"/>
    <path d="M140 196h56M140 220h56"/>
    <circle cx="236" cy="200" r="9"/>
    <circle cx="236" cy="232" r="9"/>
    <path d="M136 280h128"/>`,
  fastener: `
    <path d="M172 92h56l-8 44h-40z"/>
    <path d="M182 136v168M192 136v168M202 136v168M212 136v168"/>
    <path d="M160 304h88l-8 34h-72z"/>
    <circle cx="200" cy="92" r="10"/>`,
  bearing: `
    <circle cx="200" cy="200" r="102"/>
    <circle cx="200" cy="200" r="56"/>
    <circle cx="200" cy="200" r="26"/>
    <path d="M200 148v-14M262 178l12-8M262 222l12 8M200 252v14M138 222l-12 8M138 178l-12-8"/>`,
  fluid: `
    <path d="M132 132h136v188a12 12 0 0 1-12 12H144a12 12 0 0 1-12-12z"/>
    <path d="M170 132v-22h60v22"/>
    <path d="M160 204h80M160 232h80M160 260h44"/>`,
  disc: `
    <circle cx="200" cy="200" r="104"/>
    <circle cx="200" cy="200" r="30"/>
    <circle cx="200" cy="200" r="66"/>
    <path d="M200 104v34M200 262v34M104 200h34M262 200h34"/>`,
  cylinder: `
    <rect x="152" y="184" width="96" height="150" rx="8"/>
    <path d="M152 334h96M200 184v-84"/>
    <rect x="172" y="84" width="56" height="18" rx="6"/>
    <path d="M248 214h28v26h-28"/>`,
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
