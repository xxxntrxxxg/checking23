import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  decryptSensitivePayload,
  getPublicKeyPem,
  isEncryptedEnvelope,
} from './server/crypto';
import {
  applySecurityMiddleware,
  sanitizeFacebookCookies,
  validateFacebookTargetUrl,
  wipeCookiesInPlace,
  type CookieInput,
} from './server/security';
import { scrapeFacebookShares } from './server/scraper';
import { exportToGoogleSheets } from './server/sheets';
import {
  analyzeRawSharesWithDiagnostics,
  type AnalyticsDataset,
} from './src/utils/shareAnalytics';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPREADSHEET_ID_RE = /^[a-zA-Z0-9-_]{10,120}$/;

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // Security headers (Helmet) & rate limiting on /api/analyze
  applySecurityMiddleware(app);

  // 1. Trả về RSA-2048 Public Key (ephemeral trên RAM) cho E2E encryption phía trình duyệt
  app.get('/api/crypto/public-key', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ publicKey: getPublicKeyPem() });
  });

  // 2. Quét link bài viết / Reel Facebook (hỗ trợ payload mã hóa đầu cuối AES-256-GCM + RSA-OAEP)
  app.post('/api/analyze', async (req, res) => {
    let cookies: CookieInput[] = [];
    try {
      let payload: Record<string, unknown>;
      if (isEncryptedEnvelope(req.body)) {
        try {
          payload = decryptSensitivePayload<Record<string, unknown>>(req.body);
        } catch {
          res.status(400).json({
            error:
              'Không thể giải mã gói dữ liệu (khóa phiên máy chủ có thể đã xoay vòng). Vui lòng thử lại.',
          });
          return;
        }
      } else if (req.body && typeof req.body === 'object') {
        payload = req.body as Record<string, unknown>;
      } else {
        res.status(400).json({ error: 'Dữ liệu yêu cầu không hợp lệ.' });
        return;
      }

      const urlCheck = validateFacebookTargetUrl(payload.url);
      if (!urlCheck.valid || !urlCheck.normalized) {
        res.status(400).json({ error: urlCheck.error || 'Link Facebook không hợp lệ.' });
        return;
      }

      const maxSharesRaw = Number(payload.maxShares);
      const maxShares = Number.isFinite(maxSharesRaw)
        ? Math.min(Math.max(1, Math.floor(maxSharesRaw)), 1500)
        : 500;

      cookies = sanitizeFacebookCookies(payload.cookies);

      const scraped = await scrapeFacebookShares(urlCheck.normalized, {
        cookies,
        maxShares,
      });

      const diagnostics = analyzeRawSharesWithDiagnostics(scraped.meta, scraped.rawShares);
      res.json({
        ...diagnostics.dataset,
        rawShares: scraped.rawShares,
        meta: scraped.meta,
        rawTotal: diagnostics.rawTotal,
        duplicateCount: diagnostics.duplicateCount,
        invalidUrlCount: diagnostics.invalidUrlCount,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Không thể thu thập lượt chia sẻ từ Facebook. Vui lòng thử lại.';
      res.status(500).json({ error: message });
    } finally {
      wipeCookiesInPlace(cookies);
    }
  });

  // 3. Xuất báo cáo 2 tab sang Google Sheets bằng Bearer Access Token từ client-side OAuth
  app.post('/api/export-sheet', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1].trim()) {
      res.status(401).json({
        error: 'Vui lòng đăng nhập Google để cấp quyền xuất báo cáo sang Google Sheets.',
      });
      return;
    }

    const accessToken = match[1].trim();
    const { title, dataset, existingSpreadsheetId } = (req.body || {}) as {
      title?: string;
      dataset?: AnalyticsDataset;
      existingSpreadsheetId?: string | null;
    };

    if (
      !dataset ||
      typeof dataset !== 'object' ||
      !dataset.overview ||
      !Array.isArray(dataset.cleanShares) ||
      !Array.isArray(dataset.accountStats) ||
      !Array.isArray(dataset.groupStats)
    ) {
      res.status(400).json({ error: 'Thiếu dữ liệu phân tích hợp lệ để xuất Google Sheets.' });
      return;
    }

    const trimmedSheetId =
      typeof existingSpreadsheetId === 'string' && existingSpreadsheetId.trim()
        ? existingSpreadsheetId.trim()
        : null;

    if (trimmedSheetId && !SPREADSHEET_ID_RE.test(trimmedSheetId)) {
      res.status(400).json({ error: 'Spreadsheet ID không đúng định dạng Google Sheets.' });
      return;
    }

    try {
      const result = await exportToGoogleSheets({
        accessToken,
        title: typeof title === 'string' ? title.slice(0, 150) : undefined,
        dataset,
        existingSpreadsheetId: trimmedSheetId,
      });
      res.json(result);
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'code' in err
          ? Number((err as { code?: number }).code)
          : 500;
      if (status === 401 || status === 403) {
        res.status(401).json({
          error:
            'Phiên đăng nhập Google Sheets đã hết hạn hoặc thiếu quyền truy cập. Vui lòng đăng nhập lại.',
        });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Không thể xuất dữ liệu sang Google Sheets.';
      res.status(500).json({ error: message });
    }
  });

  // Vite middleware cho môi trường dev, hoặc phục vụ static dist/ cho production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ShareAudit server listening on http://localhost:${PORT}`);
  });
}

startServer();
