import { useState } from 'react';
import {
  Search,
  Lock,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type { RawShareItem, SharePostMeta } from '../utils/shareAnalytics';
import {
  encryptSensitivePayload,
  fetchServerPublicKey,
} from '../utils/clientCrypto';

interface LinkScannerPanelProps {
  onScrapeSuccess: (payload: {
    meta: SharePostMeta;
    rawShares: RawShareItem[];
    duplicateCount: number;
  }) => void;
  onSwitchToManualImport: () => void;
}

export function LinkScannerPanel({
  onScrapeSuccess,
  onSwitchToManualImport,
}: LinkScannerPanelProps) {
  const [url, setUrl] = useState('');
  const [maxShares, setMaxShares] = useState(500);
  const [showCookies, setShowCookies] = useState(false);
  const [cookiesText, setCookiesText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError('Vui lòng dán link bài viết hoặc Reel Facebook trước khi phân tích.');
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmedUrl);
    } catch {
      setError('Đường dẫn URL không hợp lệ. Vui lòng dán đầy đủ dạng https://www.facebook.com/...');
      return;
    }

    const host = parsedUrl.hostname.toLowerCase();
    if (!host.endsWith('facebook.com') && host !== 'fb.watch' && host !== 'www.fb.watch') {
      setError('Chỉ hỗ trợ liên kết thuộc tên miền Facebook (facebook.com hoặc fb.watch).');
      return;
    }

    let parsedCookies: Array<Record<string, unknown>> = [];
    if (cookiesText.trim()) {
      try {
        const raw = JSON.parse(cookiesText.trim());
        if (Array.isArray(raw)) {
          parsedCookies = raw;
        } else if (raw && typeof raw === 'object' && Array.isArray(raw.cookies)) {
          parsedCookies = raw.cookies;
        } else {
          setError('Cookies cần là mảng JSON (hoặc đối tượng storageState có trường "cookies").');
          return;
        }
      } catch {
        setError('Định dạng JSON của Cookies không hợp lệ. Vui lòng kiểm tra lại.');
        return;
      }
    }

    setLoading(true);
    try {
      const publicKeyPem = await fetchServerPublicKey();
      const envelope = await encryptSensitivePayload(
        {
          url: trimmedUrl,
          maxShares: Number(maxShares),
          cookies: parsedCookies,
        },
        publicKeyPem
      );

      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(envelope),
      });

      const data = (await res.json()) as {
        meta?: SharePostMeta;
        rawShares?: RawShareItem[];
        duplicateCount?: number;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Không thể trích xuất danh sách lượt chia sẻ từ liên kết này.');
        return;
      }

      // Xóa chuỗi cookies trên form sau khi gửi thành công
      setCookiesText('');
      onScrapeSuccess({
        meta: data.meta || { originalUrl: trimmedUrl },
        rawShares: Array.isArray(data.rawShares) ? data.rawShares : [],
        duplicateCount: Number(data.duplicateCount || 0),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi khi kết nối máy chủ phân tích.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h1 className="text-lg font-semibold text-slate-900">
            Quét trực tiếp link bài viết / Reel Facebook
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Thu thập danh sách lượt chia sẻ công khai bằng trình duyệt không giao diện, tự động
            chuẩn hóa URL, lọc trùng và gom nhóm theo Group ID.
          </p>
        </div>

        <form onSubmit={handleAnalyze} className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="flex-1">
              <label htmlFor="fb-target-url" className="sr-only">
                Link bài viết hoặc Reel Facebook
              </label>
              <input
                id="fb-target-url"
                type="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Dán link bài viết hoặc Reel Facebook (vd: https://www.facebook.com/share/r/...)"
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="fb-max-shares" className="sr-only">
                Giới hạn số lượt trích xuất
              </label>
              <select
                id="fb-max-shares"
                value={maxShares}
                onChange={(e) => setMaxShares(Number(e.target.value))}
                className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value={200}>Tối đa 200 lượt</option>
                <option value={500}>Tối đa 500 lượt</option>
                <option value={1500}>Tối đa 1.500 lượt</option>
              </select>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang trích xuất...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Phân tích link
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Optional Cookies Disclosure (E2E Encrypted) */}
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowCookies((prev) => !prev)}
              aria-expanded={showCookies}
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
            >
              <Lock className="h-3.5 w-3.5 text-slate-500" />
              <span>Cookies phiên Facebook (tùy chọn — khuyến nghị để đọc danh sách share)</span>
              {showCookies ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>

            {showCookies && (
              <div className="mt-3 space-y-2">
                <label htmlFor="fb-cookies-json" className="block text-xs text-slate-500">
                  Dán mảng JSON cookies hoặc tệp storageState (chỉ giữ cookie thuộc domain
                  facebook.com). Dữ liệu được mã hóa đầu cuối trên trình duyệt trước khi gửi và xóa
                  sạch khỏi bộ nhớ máy chủ ngay sau khi quét xong.
                </label>
                <textarea
                  id="fb-cookies-json"
                  rows={5}
                  value={cookiesText}
                  onChange={(e) => {
                    setCookiesText(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder='[{"name": "c_user", "value": "...", "domain": ".facebook.com"}, {"name": "xs", "value": "...", "domain": ".facebook.com"}]'
                  className="w-full rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Safeguards summary strip (clean unboxed text) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>
                Mã hóa đầu cuối AES-256-GCM + RSA-OAEP · Xóa cookies khỏi RAM sau khi quét · Giới
                hạn 10 lượt/15 phút
              </span>
            </span>
            <button
              type="button"
              onClick={onSwitchToManualImport}
              className="font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Hoặc dán dữ liệu JSON / CSV thủ công
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
