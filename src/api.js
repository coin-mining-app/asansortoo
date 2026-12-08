/* ارتباط با سرور فروشگاه — همهٔ دادهٔ واقعی از این‌جا می‌آید */
const TOKEN_KEY = 'arca_admin_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export async function api(path, { method = 'GET', body, admin = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (admin && token) headers.Authorization = `Bearer ${token}`;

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
