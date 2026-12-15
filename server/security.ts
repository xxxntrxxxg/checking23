import type { Express } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

export interface CookieInput {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

const ALLOWED_FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'mbasic.facebook.com',
  'web.facebook.com',
  'fb.watch',
  'www.fb.watch',
]);

const PRIVATE_OR_LOOPBACK_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\./,
  /^\[?::1\]?$/,
  /^\[?fe80:/i,
  /^\[?fc/i,
  /^\[?fd/i,
];

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return PRIVATE_OR_LOOPBACK_HOST_PATTERNS.some((re) => re.test(clean));
}

/**
 * Kiểm tra URL đầu vào chỉ cho phép domain Facebook hợp lệ (chống SSRF)
 */
export function validateFacebookTargetUrl(rawUrl: unknown): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, error: 'Vui lòng cung cấp link bài viết hoặc Reel Facebook.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Đường dẫn URL không hợp lệ.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Chỉ hỗ trợ giao thức http:// hoặc https://.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (isPrivateOrLoopbackHost(hostname) || !ALLOWED_FACEBOOK_HOSTS.has(hostname)) {
    return {
      valid: false,
      error:
        'Chỉ hỗ trợ liên kết thuộc tên miền Facebook (facebook.com, m.facebook.com, fb.watch).',
    };
  }

  return { valid: true, normalized: parsed.toString() };
}

/**
 * Chuẩn hóa mảng cookies Facebook truyền vào Playwright
 */
export function sanitizeFacebookCookies(rawCookies: unknown): CookieInput[] {
  if (!Array.isArray(rawCookies)) return [];
  const sanitized: CookieInput[] = [];

  for (const item of rawCookies.slice(0, 80)) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const name = typeof c.name === 'string' ? c.name.trim() : '';
    const value = typeof c.value === 'string' ? c.value : '';
    if (!name || !value) continue;

    const rawDomain = typeof c.domain === 'string' ? c.domain.trim().toLowerCase() : '.facebook.com';
    if (!rawDomain.endsWith('facebook.com')) continue;

    const sameSiteRaw = typeof c.sameSite === 'string' ? c.sameSite.toLowerCase() : '';
    let sameSite: 'Strict' | 'Lax' | 'None' | undefined;
    if (sameSiteRaw === 'strict') sameSite = 'Strict';
    else if (sameSiteRaw === 'lax') sameSite = 'Lax';
    else if (sameSiteRaw === 'none' || sameSiteRaw === 'no_restriction') sameSite = 'None';

    sanitized.push({
      name,
      value,
      domain: rawDomain.startsWith('.') ? rawDomain : `.${rawDomain}`,
      path: typeof c.path === 'string' && c.path.startsWith('/') ? c.path : '/',
      httpOnly: Boolean(c.httpOnly),
      secure: c.secure !== false,
      ...(sameSite ? { sameSite } : {}),
    });
  }

  return sanitized;
}

export function applySecurityMiddleware(app: Express): void {
  // 1. Thiết lập HTTP Security Headers (tương thích iframe preview và Google Sign-In popup)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  // 2. Giới hạn tần suất gọi API tránh lạm dụng tài nguyên & khóa tài khoản
  const analyzeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 phút
    max: 10, // Tối đa 10 lần quét / IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Quá nhiều yêu cầu phân tích. Vui lòng thử lại sau 15 phút.' },
  });
  app.use('/api/analyze', analyzeLimiter);
}

/**
 * Xóa sạch dữ liệu cookies trong bộ nhớ sau khi Playwright chạy xong
 */
export function wipeCookiesInPlace(cookiesArray: unknown): void {
  if (!Array.isArray(cookiesArray)) return;
  for (const c of cookiesArray) {
    if (c && typeof c === 'object') {
      const rec = c as Record<string, unknown>;
      rec.value = '';
      rec.name = '';
    }
  }
  cookiesArray.length = 0;
}
