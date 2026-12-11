/* ارتباط با سرور فروشگاه — همهٔ دادهٔ واقعی از این‌جا می‌آید */
const TOKEN_KEY = 'arca_admin_token';
const CUSTOMER_TOKEN_KEY = 'arca_customer_token';

function readToken(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeToken(key, token) {
  try {
    if (token) localStorage.setItem(key, token);
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function getToken() {
  return readToken(TOKEN_KEY);
}

export function setToken(token) {
  writeToken(TOKEN_KEY, token);
}

export function getCustomerToken() {
  return readToken(CUSTOMER_TOKEN_KEY);
}

export function setCustomerToken(token) {
  writeToken(CUSTOMER_TOKEN_KEY, token);
}

export async function api(path, { method = 'GET', body, admin = false, customer = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = admin ? getToken() : customer ? getCustomerToken() : '';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    const error = new Error('ارتباط با سرور برقرار نشد. اتصال اینترنت یا اجرای سرور را بررسی کنید.');
    error.offline = true;
    throw error;
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const error = new Error(data.error || `خطای سرور (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const isOffline = (error) => Boolean(error && error.offline);
