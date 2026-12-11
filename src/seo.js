/* اطلاعات صفحه برای گوگل: عنوان، توضیح، نشانی ثابت و دادهٔ ساختاریافته */
const SITE_NAME = 'آسانسورتو';

function meta(selector, attrs) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    for (const [key, value] of Object.entries(attrs)) tag.setAttribute(key, value);
    document.head.appendChild(tag);
    return tag;
  }
  for (const [key, value] of Object.entries(attrs)) if (key !== 'name' && key !== 'property') tag.setAttribute(key, value);
  return tag;
}

function setMetaName(name, content) {
  const tag = meta(`meta[name="${name}"]`, { name, content });
  tag.setAttribute('content', content);
}

function setMetaProperty(property, content) {
  const tag = meta(`meta[property="${property}"]`, { property, content });
  tag.setAttribute('content', content);
}

function setCanonical(url) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setJsonLd(id, data) {
  let script = document.getElementById(id);
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

const absolute = (url) => {
  if (!url) return '';
  try {
    return new URL(url, location.origin).toString();
  } catch {
    return url;
  }
};

/* ---------------- product page ---------------- */

export function applyProductSeo(product, settings) {
  const brand = settings?.brand || SITE_NAME;
  const url = absolute(`/product.html?id=${encodeURIComponent(product.id)}`);
  const title = `${product.name} | ${brand}`;
  const description = (product.desc || product.name).slice(0, 300);
  const image = absolute(product.images?.[0] || product.image || '');

  document.title = title;
  setMetaName('description', description);
  setCanonical(url);
  setMetaProperty('og:type', 'product');
  setMetaProperty('og:title', title);
  setMetaProperty('og:description', description);
  setMetaProperty('og:url', url);
  setMetaProperty('og:site_name', brand);
  if (image) setMetaProperty('og:image', image);
  setMetaName('twitter:card', image ? 'summary_large_image' : 'summary');
  setMetaName('twitter:title', title);
  setMetaName('twitter:description', description);

  const availability = Number(product.stock) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku || product.id,
    description,
    category: product.category,
    ...(image ? { image: [image] } : {}),
    brand: { '@type': 'Brand', name: brand },
    offers: product.inquiry
      ? {
          '@type': 'Offer',
          availability,
          priceCurrency: 'IRR',
          url,
          seller: { '@type': 'Organization', name: brand },
          description: 'قیمت به‌صورت استعلامی اعلام می‌شود.',
        }
      : {
          '@type': 'Offer',
          price: Number(product.price) || 0,
          priceCurrency: 'IRR',
          availability,
          url,
          seller: { '@type': 'Organization', name: brand },
        },
  };
  setJsonLd('ld-product', data);
}

/* ---------------- home / shop pages ---------------- */

export function applySiteSeo(settings) {
  const brand = settings?.brand || SITE_NAME;
  const url = absolute('/');
  const description =
    (settings?.heroText || 'فروشگاه قطعات آسانسور با عکس واقعی، مدل سه‌بعدی و مشخصات فنی.').slice(0, 300);

  setCanonical(url);
  setMetaProperty('og:type', 'website');
  setMetaProperty('og:title', `${brand} | ${settings?.brandSub || 'قطعات آسانسور'}`);
  setMetaProperty('og:description', description);
  setMetaProperty('og:url', url);
  setMetaProperty('og:site_name', brand);
  setMetaName('twitter:card', 'summary');
  setMetaName('twitter:description', description);

  setJsonLd('ld-org', {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: brand,
    description,
    url,
    telephone: settings?.phone || undefined,
    email: settings?.email || undefined,
    address: settings?.address ? { '@type': 'PostalAddress', streetAddress: settings.address, addressCountry: 'IR' } : undefined,
  });
}
