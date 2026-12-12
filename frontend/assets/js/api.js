/* Same-origin API client. Session cookies are HttpOnly and never exposed to JS. */
async function api(path, { method = 'GET', body, auth = true } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), path.startsWith('/api/ai/') ? 55000 : 12000);
  try {
    let res;
    try {
      res = await fetch(path, {
        method, credentials: 'same-origin', signal: controller.signal,
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch (cause) {
      // Нет сети или истёк таймаут: fetch бросает TypeError / AbortError
      throw apiError(0, String(cause?.message || cause), path);
    }
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw apiError(res.status, payload.detail, path);
    }
    return res.status === 204 ? null : res.json();
  } finally {
    clearTimeout(timer);
  }
}

/* Ошибка API — на языке интерфейса. Сервер отвечает по-русски, проверка полей
   (pydantic) — по-английски: «value is not a valid email address…». Известные
   случаи получают свой ключ error.*, остальные — общую фразу. Исходный ответ
   остаётся в err.detail, а непонятный — ещё и в консоли */
function apiErrorKey(status, detail, path = '') {
  const items = Array.isArray(detail) ? detail : [];
  const fields = items.map(e => String(e?.loc?.[e.loc.length - 1] ?? ''));
  const text = (items.length ? items.map(e => e?.msg).join(' ') : String(detail ?? '')).toLowerCase();
  if (!status) return 'error.network';
  if (status === 401) return path.startsWith('/api/auth/login') ? 'error.credentials' : 'error.session';
  if (status === 403) return 'error.forbidden';
  if (status === 404) return 'error.notFound';
  if (status === 409) return text.includes('email') ? 'error.emailTaken' : 'error.conflict';
  if (status === 429) return 'error.rateLimit';
  if (status >= 500) return 'error.server';
  if (status === 400 && path.startsWith('/api/profile/password')) return 'error.currentPassword';
  if (status === 400 || status === 422) {
    if (fields.includes('email')) return 'error.email';
    if (fields.some(f => f.includes('password'))) return 'error.password';
    return 'error.validation';
  }
  return 'error.generic';
}

function apiError(status, detail, path) {
  const key = apiErrorKey(status, detail, path);
  const raw = Array.isArray(detail) ? detail.map(e => e?.msg).join('; ') : String(detail ?? `HTTP ${status}`);
  if (key === 'error.generic' || key === 'error.server' || key === 'error.network') {
    console.warn(`API ${status || 'offline'} ${path}:`, raw);
  }
  const say = typeof t === 'function' ? t : k => k;
  return Object.assign(new Error(say(key)), { status, key, detail: raw });
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>'"]/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);
}

/* Первая графема строки. name[0] режет эмодзи пополам («🦊 Fox» → пустой
   квадрат), поэтому идём по графемам, а без Segmenter — хотя бы по кодовым точкам */
function firstGrapheme(value) {
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(str)) return segment;
  }
  return [...str][0];
}

function safeURL(value) {
  try {
    const url = new URL(String(value), location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '#';
  } catch { return '#'; }
}
