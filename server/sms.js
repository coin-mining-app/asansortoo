/* =========================================================
   پیامک سفارش‌ها (اختیاری)
   با کاوه‌نگار کار می‌کند. اگر کلید API تنظیم نشده باشد،
   هیچ پیامکی فرستاده نمی‌شود و فقط در گزارش ثبت می‌شود.
   ========================================================= */
import { getSettings, logSms, listSmsLogs } from './db.js';
import { ORDER_STATUSES } from '../src/defaults.js';

const FA_DIGITS = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

const toLatin = (value) => String(value ?? '').replace(/[۰-۹]/g, (d) => FA_DIGITS[d] || d);

/* شماره ایران را به شکل ۰۹xxxxxxxxx می‌برد */
export function mobileOf(phone) {
  const digits = toLatin(phone).replace(/\D/g, '');
  if (digits.startsWith('98') && digits.length >= 12) return `0${digits.slice(2)}`;
  if (digits.startsWith('9') && digits.length === 10) return `0${digits}`;
  return digits;
}

const faNumber = (value) => Number(value || 0).toLocaleString('fa-IR');

export function smsSettings() {
  const sms = getSettings().sms || {};
  return {
    provider: sms.provider === 'kavenegar' ? 'kavenegar' : 'off',
    apiKey: String(sms.apiKey || ''),
    sender: String(sms.sender || ''),
    adminMobile: String(sms.adminMobile || ''),
    notifyCustomer: sms.notifyCustomer !== false,
    notifyAdmin: sms.notifyAdmin !== false,
    orderText: String(sms.orderText || 'سفارش {code} ثبت شد. مبلغ {total} تومان. پیگیری: {link}'),
    statusText: String(sms.statusText || 'وضعیت سفارش {code}: {status}'),
    adminText: String(sms.adminText || 'سفارش تازه {code} از {name} — {total} تومان'),
  };
}

export function smsStatus() {
  const sms = smsSettings();
  return {
    provider: sms.provider,
    sender: sms.sender,
    adminMobile: sms.adminMobile,
    ready: sms.provider === 'kavenegar' && Boolean(sms.apiKey) && Boolean(sms.sender),
    hasKey: Boolean(sms.apiKey),
  };
}

const fill = (template, order, extra = {}) =>
  String(template || '')
    .replace(/\{code\}/g, order.code || '')
    .replace(/\{name\}/g, order.name || '')
    .replace(/\{total\}/g, faNumber(order.total))
    .replace(/\{status\}/g, extra.status || ORDER_STATUSES[order.status] || order.status || '')
    .replace(/\{link\}/g, extra.link || 'asansortoo.ir/track.html');

/* ارسال یک پیامک؛ نتیجه در گزارش ثبت می‌شود و هیچ خطایی به کاربر نمی‌رسد */
export async function sendSms(phone, text, kind = 'order') {
  const sms = smsSettings();
  const mobile = mobileOf(phone);
  const entry = { at: new Date().toISOString(), phone: mobile, text: String(text || '').slice(0, 500), kind };

  if (!mobile || mobile.length < 11) {
    logSms({ ...entry, ok: false, error: 'شماره موبایل معتبر نیست.' });
    return { ok: false, error: 'شماره موبایل معتبر نیست.' };
  }
  if (sms.provider !== 'kavenegar' || !sms.apiKey) {
    logSms({ ...entry, ok: false, error: 'سرویس پیامک تنظیم نشده است.' });
    return { ok: false, error: 'سرویس پیامک تنظیم نشده است.' };
  }

  const url = new URL(`https://api.kavenegar.com/v1/${encodeURIComponent(sms.apiKey)}/sms/send.json`);
  url.searchParams.set('receptor', mobile);
  url.searchParams.set('message', entry.text);
  if (sms.sender) url.searchParams.set('sender', sms.sender);

  try {
    const response = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(9000) });
    const body = await response.json().catch(() => ({}));
    const status = body?.return?.status;
    if (!response.ok || (status && status !== 200)) {
      const message = body?.return?.message || `خطای سرویس پیامک (${response.status})`;
      logSms({ ...entry, ok: false, error: message });
      return { ok: false, error: message };
    }
    logSms({ ...entry, ok: true, error: '' });
    return { ok: true };
  } catch (error) {
    const message = error?.name === 'TimeoutError' ? 'سرویس پیامک پاسخ نداد.' : 'ارسال پیامک انجام نشد.';
    logSms({ ...entry, ok: false, error: message });
    return { ok: false, error: message };
  }
}

/* پیامک تأیید سفارش برای مشتری و خبر سفارش تازه برای مدیر */
export async function notifyOrder(order) {
  const sms = smsSettings();
  const jobs = [];
  if (sms.notifyCustomer && mobileOf(order.phone)) {
    jobs.push(sendSms(order.phone, fill(sms.orderText, order), 'order'));
  }
  if (sms.notifyAdmin && mobileOf(sms.adminMobile)) {
    jobs.push(sendSms(sms.adminMobile, fill(sms.adminText, order), 'admin'));
  }
  await Promise.all(jobs);
}

/* پیامک تغییر وضعیت سفارش */
export async function notifyOrderStatus(order) {
  const sms = smsSettings();
  if (!sms.notifyCustomer || !mobileOf(order.phone)) return;
  await sendSms(order.phone, fill(sms.statusText, order, { status: ORDER_STATUSES[order.status] || order.status }), 'status');
}

export function smsLogs(limit = 30) {
  return listSmsLogs(limit);
}
