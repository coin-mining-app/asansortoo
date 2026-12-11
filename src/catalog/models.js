/* =========================================================
   مدل نمایشی هر قطعه: نوع درست شکل + اندازه‌های واقعی از مشخصات
   ========================================================= */

const DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC = '٠١٢٣٤٥٦٧٨٩';

function latin(text) {
  return String(text ?? '')
    .replace(/[۰-۹]/g, (d) => String(DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC.indexOf(d)));
}

const UNITS = {
  'میلیمتر': 0.001,
  'سانتیمتر': 0.01,
  'متر': 1,
  'اینچ': 0.0254,
  mm: 0.001,
  cm: 0.01,
};

function firstNumber(text) {
  const m = /(\d+(?:\.\d+)?)/.exec(latin(text));
  return m ? Number(m[1]) : null;
}

/* همهٔ اندازه‌های نوشته‌شده با واحد را به متر برمی‌گرداند */
function lengths(text) {
  const source = latin(text);
  const out = [];
  const re = /(\d+(?:\.\d+)?)\s*(میلیمتر|سانتیمتر|متر|اینچ|mm|cm)/g;
  let match;
  while ((match = re.exec(source))) out.push(Number(match[1]) * UNITS[match[2]]);
  return out;
}

function firstLength(text, fallback = null) {
  const list = lengths(text);
  return list.length ? list[0] : fallback;
}

/* ابعاد جدولی مثل «۲۵۰×۹۰۰ میلیمتر» یا «۱۱۰×۱۴۰ سانتیمتر» */
function dims(text) {
  const source = latin(text);
  const match = /(\d+(?:\.\d+)?)\s*[×xX*]\s*(\d+(?:\.\d+)?)(?:\s*[×xX*]\s*(\d+(?:\.\d+)?))?\s*(میلیمتر|سانتیمتر|متر|mm|cm)?/.exec(source);
  if (!match) return null;
  const values = [match[1], match[2], match[3]].filter(Boolean).map(Number);
  let unit = match[4] ? UNITS[match[4]] : null;
  if (!unit) unit = Math.max(...values) > 200 ? 0.001 : 0.01;
  return values.map((value) => value * unit);
}

const specValue = (product, pattern) => {
  const row = (product.specs || []).find(([key]) => pattern.test(String(key)));
  return row ? row[1] : '';
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round = (value, digits = 3) => Number(Number(value).toFixed(digits));

/* ---------------- نوع شکل هر قطعه ---------------- */

const RULES = [
  [/واحد قدرت|پاور پک|واحد هیدرولیک|موتور و پمپ هیدرولیک|پمپ هیدرولیک/, 'hydraulic'],
  [/^موتور/, 'motor'],
  [/گیربکس/, 'gearbox'],
  [/^جک هیدرولیک|^جک بالابر/, 'cylinder'],
  [/^سیم گاورنر/, 'rope'],
  [/^سیم‌بکسل/, 'rope'],
  [/کابل|شیلنگ|زنجیر|داکت|^سیم افشان|^سیم /, 'cable'],
  [/پاراشوت|ترمز ایمنی|کفشک ایمنی|فنر پاراشوت/, 'safety'],
  [/ضربه‌گیر/, 'buffer'],
  [/^کابین/, 'cabin'],
  [/^هندریل|^نرده|^دستگیره/, 'cylinder'],
  [/^شاسی|^قاب وزنه|^قاب کابین|^تابلو آینه|^آینه|^پنل کابین|^سقف|^کف |^کفپوش|^وزنه|^برچسب|^دریچه|^صندلی|^پاخور/, 'panel'],
  [/^درب|لته درب/, 'door'],
  [/^ریل/, 'rail'],
  [/^فلکه/, 'sheave'],
  [/^گاورنر/, 'sheave'],
  [/^بلبرینگ|^یاتاقان|^کاسه نمد|^کویل ترمز/, 'bearing'],
  [/^چرخ‌دنده/, 'disc'],
  [/^فن/, 'disc'],
  [/^کوپلینگ/, 'disc'],
  [/^ترمز/, 'disc'],
  [/^گیج فشار/, 'disc'],
  [/^فیلتر/, 'cylinder'],
  [/^مخزن|^روغن|^گریس|اسپری/, 'fluid'],
  [/^تابلو کنترل|^تابلو فرمان|^تابلو COP|^تابلو LOP|^تابلو اعلام|قاب پنل فرمان/, 'panel'],
  [/نمایشگر|LCD|سگمنت/, 'panel'],
  [/کنتاکتور|رله|برد|ماژول|فیوز|مقاومت|لودسل|سنسور|ترانس|اینورتر|درایو|ARD|UPS|یو پی اس|باتری|اینترکام|میکروفن|بلندگو|زنگ|آلارم|کلید|دکمه|چشمی|قفل|انکودر|چراغ/, 'device'],
  [/^محور/, 'cylinder'],
  [/^آویز درب/, 'disc'],
  [/اپراتور درب/, 'gearbox'],
  [/^بست|^پیچ|^انکر|^قید|^کفشک|^آویز|^استاپ|^گلند|^ترمینال|^سوکت|^کلیپس|^لرزه‌گیر|^گریپ|^براکت|^دستهٔ آزادسازی|^سیل |^تسمه|^فنر/, 'fastener'],
];

const CATEGORY_DEFAULT = {
  motor: 'motor',
  sheave: 'sheave',
  door: 'door',
  panel: 'panel',
  rail: 'rail',
  safety: 'safety',
  cabin: 'cabin',
  cable: 'cable',
  tools: 'tools',
  gearbox: 'gearbox',
};

export function resolveKind(product) {
  if (product.category === 'tools') return 'tools';
  const name = String(product.name || '').trim();
  for (const [pattern, kind] of RULES) {
    if (pattern.test(name)) return kind;
  }
  return CATEGORY_DEFAULT[product.category] || 'device';
}

const FINISH_DEFAULT = {
  sheave: 'steel',
  rail: 'steel',
  bearing: 'steel',
  fastener: 'steel',
  engine: 'paint',
  cable: 'plastic',
  fluid: 'plastic',
  device: 'plastic',
  cylinder: 'steel',
  disc: 'steel',
};

/* ---------------- اندازه‌های واقعی ---------------- */

function paramsFor(kind, product) {
  const name = String(product.name || '');
  const val = (pattern) => specValue(product, pattern);

  switch (kind) {
    case 'motor': {
      const kw = firstNumber(/(\d+(?:\.\d+)?)\s*کیلووات/.exec(latin(name))?.[0]) || firstNumber(val(/توان/)) || 4;
      const flat = /تخت/.test(name);
      return {
        bodyD: round(clamp(0.22 + kw * 0.017, 0.24, 0.52)),
        bodyL: round(clamp((flat ? 0.32 : 0.36) + kw * 0.026, 0.38, 0.8)),
        withSheave: true,
      };
    }
    case 'sheave': {
      const diameter =
        firstLength(val(/قطر خارجی|قطر فلکه|^قطر$/)) ||
        firstLength(/(\d+(?:\.\d+)?)\s*میلی‌متر/.exec(latin(name))?.[0]) ||
        0.32;
      const grooves = firstNumber(val(/تعداد شیار/)) || firstNumber(latin(name).match(/(\d+)\s*شیار/)?.[0]) || 4;
      return {
        diameter: round(clamp(diameter, 0.12, 0.7)),
        width: round(clamp(0.05 + grooves * 0.012, 0.05, 0.16)),
        grooves: Math.round(clamp(grooves, 2, 8)),
      };
    }
    case 'rope': {
      const ropeD = firstLength(val(/قطر سیم|^قطر$/)) || 0.01;
      return { ropeD: round(clamp(ropeD, 0.006, 0.03)), coilR: 0.24, turns: 9 };
    }
    case 'door': {
      const width = firstLength(val(/عرض دهانه/)) || 0.9;
      const height = firstLength(val(/ارتفاع/)) || 2;
      const leaves = /[۳۴] لته/.test(name) ? 4 : 2;
      return {
        width: round(clamp(width, 0.8, 1.8)),
        height: round(clamp(height, 1.9, 2.5)),
        leaves,
        glass: /شیشه/.test(name),
      };
    }
    case 'panel': {
      const plain = /پنل کابین|سقف|کف |کفپوش|آینه|وزنه|برچسب|دریچه|صندلی|شاسی|قاب کابین|قاب وزنه|قاب پنل/.test(name);
      const size = dims(val(/ابعاد/)) || [];
      const width = plain ? size[0] || 0.6 : size[0] || 0.5;
      const height = plain ? size[1] || 0.9 : size[1] || 0.72;
      return {
        width: round(clamp(width, 0.15, 1.2)),
        height: round(clamp(height, 0.2, 1.6)),
        depth: plain ? 0.04 : round(clamp((size[2] || 0.2), 0.08, 0.4)),
        screen: /نمایشگر|LCD|سگمنت/.test(name),
        plain,
      };
    }
    case 'rail': {
      const profile = Number(latin(name).match(/T\s*(\d{2,3})/i)?.[1]) || 90;
      return {
        length: round(clamp(firstLength(val(/طول شاخه|^طول$/)) || 2.6, 0.3, 5)),
        width: round(clamp(profile / 1000, 0.04, 0.16)),
        thickness: 0.012,
      };
    }
    case 'buffer': {
      const height = firstLength(val(/ارتفاع/)) || 0.8;
      const capacity = firstNumber(val(/ظرفیت/)) || 1000;
      return {
        height: round(clamp(height, 0.3, 1.2)),
        diameter: round(clamp(0.1 + capacity * 0.00006, 0.1, 0.28)),
      };
    }
    case 'safety': {
      return { width: 0.2, height: round(clamp(firstLength(val(/ارتفاع/)) || 0.3, 0.15, 0.5)) };
    }
    case 'cabin': {
      const size = dims(val(/ابعاد داخلی|ابعاد/)) || [];
      return {
        width: round(clamp(size[0] || 1.1, 0.9, 2.2)),
        depth: round(clamp(size[1] || 1.4, 1, 2.6)),
        height: round(clamp(firstLength(val(/ارتفاع کابین/)) || 2.2, 2, 2.8)),
      };
    }
    case 'device': {
      const size = dims(val(/ابعاد/)) || [];
      return {
        width: round(clamp(size[0] || 0.09, 0.04, 0.5)),
        height: round(clamp(size[1] || 0.09, 0.04, 0.6)),
        depth: round(clamp(size[2] || 0.06, 0.02, 0.3)),
      };
    }
    case 'fastener': {
      const size = firstLength(val(/قطر/)) || 0.012;
      return {
        size: round(clamp(size, 0.006, 0.03)),
        length: round(clamp(firstLength(val(/طول/)) || size * 4, 0.02, 0.3)),
      };
    }
    case 'bearing': {
      const outerD = firstLength(val(/قطر خارجی/)) || 0.09;
      const innerD = firstLength(val(/قطر داخلی/)) || outerD * 0.5;
      return {
        outerD: round(clamp(outerD, 0.04, 0.25)),
        innerD: round(clamp(innerD, 0.015, 0.15)),
        width: 0.022,
      };
    }
    case 'gearbox': {
      const kw = firstNumber(val(/توان ورودی|توان/)) || firstNumber(latin(name).match(/(\d+(?:\.\d+)?)\s*کیلووات/)?.[0]) || 5.5;
      return {
        bodyW: round(clamp(0.24 + kw * 0.014, 0.2, 0.5)),
        bodyH: round(clamp(0.22 + kw * 0.016, 0.2, 0.55)),
      };
    }
    case 'hydraulic': {
      const litres = firstNumber(val(/مخزن|ظرفیت مخزن/)) || 60;
      return { tankL: Math.round(clamp(litres, 30, 120)) };
    }
    case 'cable': {
      const cableD = firstLength(val(/قطر سیم|^قطر$/)) || 0.012;
      return {
        cableD: round(clamp(cableD, 0.004, 0.03)),
        coilR: 0.16,
        turns: 8,
      };
    }
    case 'fluid': {
      const raw = val(/حجم|ظرفیت/);
      const value = firstNumber(raw) || 5;
      const volume = /میلی‌لیتر/.test(raw) ? value / 1000 : value;
      return { volume: round(clamp(volume, 0.2, 60), 2) };
    }
    case 'disc': {
      const pair = /آویز درب|هانگر/.test(name);
      const diameter = firstLength(val(/قطر/)) || (pair ? 0.07 : 0.2);
      return {
        diameter: round(clamp(diameter, 0.06, 0.5)),
        thickness: pair ? 0.012 : 0.02,
        teeth: /چرخ‌دنده|دنده/.test(name),
        blades: /^فن/.test(name),
        caliper: /^ترمز/.test(name),
        pair,
      };
    }
    case 'cylinder': {
      return {
        diameter: round(clamp(firstLength(val(/قطر پیستون|^قطر$/)) || 0.08, 0.03, 0.3)),
        length: round(clamp(firstLength(val(/ارتفاع کورس|^طول$/)) || 0.5, 0.1, 1.2)),
        stages: /[۳] مرحله|سه‌مرحله/.test(name) ? 3 : /[۲] مرحله|دومرحله/.test(name) ? 2 : 1,
        lying: /هندریل|نرده|دستگیره/.test(name),
      };
    }
    case 'tools': {
      return { length: round(clamp(firstLength(val(/طول/)) || 0.32, 0.12, 0.6)) };
    }
    default:
      return {};
  }
}

/* مدل نهایی یک قطعه؛ اندازه‌های دست‌نویس معتبر می‌مانند */
export function accurateModel(product) {
  const old = product.model || {};
  const kind = resolveKind(product);
  const keepParams = old.kind === kind && old.params && Object.keys(old.params).length > 0;
  const params = keepParams ? { ...old.params } : paramsFor(kind, product);
  return {
    kind,
    color: old.color || product.palette?.[0] || '#c9a45f',
    finish: old.finish || FINISH_DEFAULT[kind] || 'paint',
    params,
  };
}

/* برای بررسی: اندازه‌های خارج از بازه را پیدا می‌کند */
export function modelIssues(product) {
  const model = product.model || {};
  const problems = [];
  if (!model.kind) problems.push('بدون نوع');
  const params = model.params || {};
  if (!Object.keys(params).length) problems.push('بدون اندازه');
  Object.entries(params).forEach(([key, value]) => {
    if (typeof value === 'number' && (!Number.isFinite(value) || value <= 0)) problems.push(`${key} نامعتبر`);
  });
  return problems;
}
