import fs from 'node:fs';
import { chromium } from 'playwright-core';
import type { RawShareItem, SharePostMeta } from '../src/utils/shareAnalytics';
import {
  isPrivateOrLoopbackHost,
  wipeCookiesInPlace,
  type CookieInput,
} from './security';

export interface ScrapeOptions {
  cookies?: CookieInput[];
  maxShares?: number;
  onProgress?: (progress: { extracted: number; maxShares: number }) => void;
}

export interface ScrapeResult {
  meta: SharePostMeta;
  rawShares: RawShareItem[];
}

function resolveChromiumExecutablePath(): string | undefined {
  const candidates = [
    process.env.CHROMIUM_EXECUTABLE_PATH,
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter((p): p is string => Boolean(p && p.trim()));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

/**
 * Thu thập danh sách lượt chia sẻ công khai từ link bài viết / Reel Facebook
 * Yêu cầu: truyền vào cookies tài khoản Facebook hợp lệ (storageState hoặc cookies JSON)
 */
export async function scrapeFacebookShares(
  targetUrl: string,
  { cookies = [], maxShares = 500, onProgress }: ScrapeOptions = {}
): Promise<ScrapeResult> {
  const safeMax = Math.min(Math.max(1, Math.floor(Number(maxShares) || 500)), 1500);
  const executablePath = resolveChromiumExecutablePath();

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const context = await browser.newContext({
    locale: 'vi-VN',
    viewport: { width: 1366, height: 900 },
  });

  if (cookies.length > 0) {
    await context.addCookies(cookies);
  }

  const page = await context.newPage();

  // Chặn mọi chuyển hướng sang IP nội bộ / loopback (SSRF guard)
  await page.route('**/*', (route) => {
    try {
      const reqUrl = new URL(route.request().url());
      if (isPrivateOrLoopbackHost(reqUrl.hostname)) {
        return route.abort('blockedbyclient');
      }
    } catch {
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });

  const collected = new Map<string, RawShareItem>();

  try {
    // 1. Điều hướng và lấy URL chuẩn hóa (xử lý link /share/r/...)
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(3000);
    const canonicalUrl = page.url().split('?')[0];

    // 2. Lấy tên trang đăng bài & tổng lượt share hiển thị
    const pageMeta = await page.evaluate(() => {
      const pageNameEl = document.querySelector('h2 a, strong a, h1');
      const shareBtn = Array.from(document.querySelectorAll('[role="button"], span')).find((el) =>
        /lượt chia sẻ|shares/i.test(el.textContent || '')
      );
      return {
        pageName: pageNameEl?.textContent ? pageNameEl.textContent.trim() : '',
        displayedShares: shareBtn?.textContent ? shareBtn.textContent.trim() : '',
      };
    });

    // 3. Click mở hộp thoại "Những người đã chia sẻ"
    const shareTrigger = page
      .locator('[role="button"]:has-text("chia sẻ"), [role="button"]:has-text("shares")')
      .first();

    try {
      await shareTrigger.click({ timeout: 15000 });
      await page.waitForSelector('[role="dialog"]', { timeout: 15000 });
    } catch {
      throw new Error(
        'Không thể mở danh sách người đã chia sẻ trên Facebook. Vui lòng kiểm tra bài viết ở chế độ công khai và cung cấp Cookies Facebook còn hiệu lực.'
      );
    }

    // 4. Cuộn trong dialog và trích xuất từng thẻ chia sẻ
    let stagnantRounds = 0;
    while (collected.size < safeMax && stagnantRounds < 6) {
      const prevCount = collected.size;

      const batch = await page.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"]');
        if (!dialog) return [];

        const cards = dialog.querySelectorAll(
          '[role="article"], [data-ad-preview="message"], div[class*="x1yztbdb"]'
        );
        const items: RawShareItem[] = [];

        cards.forEach((card) => {
          const links = Array.from(card.querySelectorAll('a[href]')) as HTMLAnchorElement[];
          const postLink = links.find((a) =>
            /\/posts\/|\/permalink\.php|\/groups\/\d+\/posts\//.test(a.href)
          );
          if (!postLink) return;

          const groupLink = links.find((a) =>
            /facebook\.com\/groups\/[^/]+\/?$/.test(a.href.split('?')[0])
          );
          const authorEl = card.querySelector('h3 a, h4 a, strong a');
          const timeText = postLink.textContent?.trim() || '';

          items.push({
            accountName: authorEl?.textContent ? authorEl.textContent.trim() : '',
            sharedAt: timeText,
            shareUrl: postLink.href,
            groupName: groupLink?.textContent ? groupLink.textContent.trim() : '',
          });
        });
        return items;
      });

      for (const item of batch) {
        if (item.shareUrl && !collected.has(item.shareUrl)) {
          collected.set(item.shareUrl, item);
        }
      }

      if (onProgress) {
        onProgress({ extracted: collected.size, maxShares: safeMax });
      }

      if (collected.size === prevCount) {
        stagnantRounds += 1;
      } else {
        stagnantRounds = 0;
      }

      // Cuộn container trong dialog với độ trễ ngẫu nhiên tránh checkpoint
      await page.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"]');
        const scrollables = dialog ? Array.from(dialog.querySelectorAll('div')) : [];
        const container = scrollables.find((el) => el.scrollHeight > el.clientHeight + 100);
        if (container) container.scrollTop = container.scrollHeight;
      });
      await page.waitForTimeout(1500 + Math.floor(Math.random() * 1200));
    }

    return {
      meta: {
        originalUrl: targetUrl,
        canonicalUrl,
        pageName: pageMeta.pageName,
        displayedShares: pageMeta.displayedShares,
      },
      rawShares: Array.from(collected.values()),
    };
  } finally {
    wipeCookiesInPlace(cookies);
    await browser.close();
  }
}
