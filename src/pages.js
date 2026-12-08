import './styles.css';
import './shop.css';
import './shop-pages.css';
import { state, loadShop, faNum } from './store.js';
import { mountShell, bindNewsletter, toast, $ } from './ui.js';

const shop = state();

function renderAbout() {
  const settings = shop.settings;
  const set = (selector, value) => {
    const element = $(selector);
    if (element) element.textContent = value;
  };

  set('#about-title', settings.aboutTitle);
  set('#about-text', settings.aboutText);
  set('#ship-text', settings.shippingText);
  set('#warranty-text', settings.warrantyText);
  set('#returns-text', settings.returnsText);
  set('#about-count', `${faNum(shop.products.length)} قطعه`);
  set('#about-cats', `${faNum(shop.categories.length)} گروه`);

  const points = $('#about-points');
  if (points) points.innerHTML = (settings.aboutPoints || []).map((point) => `<li>${point}</li>`).join('');

  const stats = $('#about-stats');
  if (stats) {
    stats.innerHTML = (settings.stats || [])
      .map((item) => `<div class="stat"><b>${item.value}</b><span>${item.label}</span></div>`)
      .join('');
  }

  const faq = $('#faq-list');
  if (faq) {
    faq.innerHTML = (settings.faq || [])
      .map(
        (item) => `
        <details class="acc">
          <summary>${item.q}</summary>
          <p>${item.a}</p>
        </details>`
      )
      .join('');
  }
}

/* ---------------- contact form ---------------- */

const contactForm = $('#contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = $('#contact-status');
    const payload = {
      kind: 'contact',
      name: $('#k-name').value.trim(),
      phone: $('#k-phone').value.trim(),
      email: $('#k-email').value.trim(),
      text: `${$('#k-subject').value} — ${$('#k-text').value.trim()}`,
    };
    if (!payload.name || !payload.phone) {
      status.textContent = 'نام و شماره تماس را کامل کنید.';
      status.style.color = '#ff9c9c';
      return;
    }
    status.textContent = 'در حال ارسال…';
    status.style.color = '';
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'ارسال درخواست انجام نشد');
      contactForm.reset();
      status.textContent = 'درخواست شما ثبت شد. کارشناس ما تماس می‌گیرد.';
      status.style.color = '#9ff0e2';
      toast('درخواست مشاوره ثبت شد');
    } catch (error) {
      status.textContent = error.message;
      status.style.color = '#ff9c9c';
    }
  });
}

async function boot() {
  try {
    await loadShop();
  } catch (error) {
    toast(`ارتباط با سرور برقرار نشد: ${error.message}`);
  }
  mountShell();
  bindNewsletter();
  renderAbout();
}

boot();
