import { useMemo, useState } from 'react';
import { Copy, Check, RotateCcw, Trash2 } from 'lucide-react';
import { inspectBulkUrls } from '../utils/shareAnalytics';
import { SAMPLE_BULK_URLS } from '../utils/sampleData';

export function UrlNormalizerLabView() {
  const [inputUrls, setInputUrls] = useState(SAMPLE_BULK_URLS);
  const [copiedLine, setCopiedLine] = useState<number | null>(null);

  const results = useMemo(() => inspectBulkUrls(inputUrls), [inputUrls]);

  const summary = useMemo(() => {
    const uniqueCount = results.filter((r) => !r.isDuplicate && r.normalizedUrl).length;
    const duplicateCount = results.filter((r) => r.isDuplicate).length;
    const groupCount = results.filter((r) => !r.isDuplicate && Boolean(r.groupId)).length;
    return { total: results.length, uniqueCount, duplicateCount, groupCount };
  }, [results]);

  const handleCopy = async (text: string, lineNumber: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLine(lineNumber);
      setTimeout(() => setCopiedLine(null), 1500);
    } catch {
      setCopiedLine(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Kiểm tra chuẩn hóa URL & tách Group ID
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Kiểm thử trực tiếp hàm chuẩn hóa URL (giữ story_fbid & id cho permalink.php, bỏ tham số
              theo dõi fbclid / mibextid / dấu gạch chéo cuối) và trích xuất Group ID.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInputUrls(SAMPLE_BULK_URLS)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
              Nạp URL mẫu
            </button>
            <button
              type="button"
              onClick={() => setInputUrls('')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5 text-slate-500" />
              Xóa trống
            </button>
          </div>
        </div>

        <div className="p-5">
          <label htmlFor="bulk-url-input" className="block text-xs font-medium text-slate-700 mb-2">
            Danh sách URL cần kiểm tra (mỗi dòng 1 liên kết)
          </label>
          <textarea
            id="bulk-url-input"
            rows={6}
            value={inputUrls}
            onChange={(e) => setInputUrls(e.target.value)}
            placeholder="Dán các đường dẫn chia sẻ Facebook tại đây..."
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
            <span>
              Tổng dòng:{' '}
              <strong className="font-mono tabular-nums text-slate-900">{summary.total}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              URL duy nhất:{' '}
              <strong className="font-mono tabular-nums text-emerald-700">
                {summary.uniqueCount}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              Phát hiện trùng:{' '}
              <strong className="font-mono tabular-nums text-amber-700">
                {summary.duplicateCount}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              Nhóm duy nhất (có Group ID):{' '}
              <strong className="font-mono tabular-nums text-blue-700">
                {summary.groupCount}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Inspection Output Table */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" data-testid="url-lab-table">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-5 pr-2 w-14">Dòng</th>
                <th className="py-2.5 px-3">URL sau chuẩn hóa</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Group ID</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Phân loại</th>
                <th className="py-2.5 pl-3 pr-5 whitespace-nowrap">Trạng thái lọc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    Nhập ít nhất 1 liên kết ở ô phía trên để xem kết quả chuẩn hóa theo thời gian
                    thực.
                  </td>
                </tr>
              ) : (
                results.map((item) => (
                  <tr
                    key={`${item.lineNumber}-${item.rawUrl}`}
                    className={
                      item.isDuplicate ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50'
                    }
                  >
                    <td className="py-2.5 pl-5 pr-2 font-mono text-xs tabular-nums text-slate-500">
                      #{item.lineNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2 max-w-xl">
                        <span
                          title={item.normalizedUrl}
                          className="font-mono text-xs text-slate-900 truncate flex-1"
                        >
                          {item.normalizedUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.normalizedUrl, item.lineNumber)}
                          aria-label={`Sao chép URL chuẩn hóa dòng ${item.lineNumber}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                        >
                          {copiedLine === item.lineNumber ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <div
                        title={item.rawUrl}
                        className="mt-0.5 font-mono text-[11px] text-slate-400 truncate max-w-xl"
                      >
                        Gốc: {item.rawUrl}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {item.groupId || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          item.shareType === 'Nhóm'
                            ? 'font-medium text-blue-700'
                            : 'text-slate-600'
                        }
                      >
                        {item.shareType}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-xs whitespace-nowrap">
                      {item.isDuplicate ? (
                        <span className="font-medium text-amber-700">
                          Trùng dòng #{item.firstSeenLine} (sẽ loại)
                        </span>
                      ) : (
                        <span className="font-medium text-emerald-700">Hợp lệ (giữ lại)</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
