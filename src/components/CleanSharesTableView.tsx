import { useMemo, useState } from 'react';
import {
  Search,
  Copy,
  Check,
  ExternalLink,
  ArrowUpDown,
  Download,
  FileJson,
  ClipboardCopy,
  X,
  Upload,
} from 'lucide-react';
import {
  safeExternalHref,
  type AnalyticsDiagnostics,
  type ShareType,
} from '../utils/shareAnalytics';
import {
  buildCleanSharesTsv,
  exportCleanSharesCsv,
  exportDatasetJson,
} from '../utils/exporters';

export type DetailsSubView = 'clean' | 'dropped';
type TypeFilter = 'all' | ShareType;
type SortKey = 'default' | 'accountName' | 'sharedAt' | 'shareType' | 'groupName';

interface CleanSharesTableViewProps {
  diagnostics: AnalyticsDiagnostics;
  sessionName: string;
  initialSubView?: DetailsSubView;
  initialSearch?: string;
  onClearExternalFilter: () => void;
  onNavigateToImport: () => void;
  onNotify: (message: string) => void;
}

export function CleanSharesTableView({
  diagnostics,
  sessionName,
  initialSubView = 'clean',
  initialSearch = '',
  onClearExternalFilter,
  onNavigateToImport,
  onNotify,
}: CleanSharesTableViewProps) {
  const { dataset, droppedRecords, duplicateCount, invalidUrlCount } = diagnostics;
  const { cleanShares } = dataset;

  const [subView, setSubView] = useState<DetailsSubView>(initialSubView);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sortKey, setSortKey] = useState<SortKey>('default');
  const [sortAsc, setSortAsc] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Sync external drill-down changes when props change via key or direct state
  const activeSearch = searchQuery;

  const filteredCleanShares = useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    let list = cleanShares.filter((row) => {
      if (typeFilter !== 'all' && row.shareType !== typeFilter) return false;
      if (!q) return true;
      return (
        row.accountName.toLowerCase().includes(q) ||
        row.groupName.toLowerCase().includes(q) ||
        row.groupId.toLowerCase().includes(q) ||
        row.shareUrl.toLowerCase().includes(q) ||
        row.sharedAt.toLowerCase().includes(q)
      );
    });

    if (sortKey !== 'default') {
      list = [...list].sort((a, b) => {
        const valA = a[sortKey].toLowerCase();
        const valB = b[sortKey].toLowerCase();
        const cmp = valA.localeCompare(valB, 'vi');
        return sortAsc ? cmp : -cmp;
      });
    }
    return list;
  }, [cleanShares, typeFilter, activeSearch, sortKey, sortAsc]);

  const filteredDropped = useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    if (!q) return droppedRecords;
    return droppedRecords.filter(
      (item) =>
        item.accountName.toLowerCase().includes(q) ||
        item.rawUrl.toLowerCase().includes(q) ||
        item.normalizedUrl.toLowerCase().includes(q) ||
        item.groupName.toLowerCase().includes(q)
    );
  }, [droppedRecords, activeSearch]);

  const toggleSort = (key: Exclude<SortKey, 'default'>) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleCopyRowUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1500);
    } catch {
      onNotify('Không thể truy cập bộ nhớ tạm của trình duyệt.');
    }
  };

  const handleCopyTsv = async () => {
    try {
      const tsv = buildCleanSharesTsv(dataset);
      await navigator.clipboard.writeText(tsv);
      onNotify(`Đã sao chép ${cleanShares.length} dòng TSV (sẵn sàng dán vào Google Sheets / Excel).`);
    } catch {
      onNotify('Không thể sao chép TSV vào bộ nhớ tạm.');
    }
  };

  const handleExportCsv = () => {
    const filename = exportCleanSharesCsv(dataset, sessionName);
    onNotify(`Đã tải xuống ${filename}`);
  };

  const handleExportJson = () => {
    const filename = exportDatasetJson(dataset, sessionName);
    onNotify(`Đã tải xuống ${filename}`);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setSortKey('default');
    onClearExternalFilter();
  };

  if (diagnostics.rawTotal === 0) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Danh sách chi tiết lượt share đang trống
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Hãy nhập dữ liệu thô để hệ thống lọc trùng URL, tách Group ID và tạo bảng Tab 1 chuẩn mẫu.
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onNavigateToImport}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors"
          >
            <Upload className="h-4 w-4" />
            Nhập dữ liệu thô
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {/* Header row with title and export buttons */}
      <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Tab 1 — Danh sách chi tiết lượt chia sẻ
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            <span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {cleanShares.length}
              </span>{' '}
              lượt sạch đã chuẩn hóa URL
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              <span className="font-mono tabular-nums font-medium text-amber-700">
                {duplicateCount}
              </span>{' '}
              trùng lặp
            </span>
            {invalidUrlCount > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span>
                  <span className="font-mono tabular-nums font-medium text-red-700">
                    {invalidUrlCount}
                  </span>{' '}
                  thiếu URL
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyTsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardCopy className="h-3.5 w-3.5 text-slate-500" />
            Sao chép TSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Xuất CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
          >
            <FileJson className="h-3.5 w-3.5 text-slate-500" />
            Xuất JSON
          </button>
        </div>
      </div>

      {/* Filter toolbar: Segmented mode switch + Segmented type filter + Search */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/60 px-5 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Sub-view segmented control */}
          <div
            role="tablist"
            aria-label="Chế độ xem danh sách"
            className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'clean'}
              onClick={() => setSubView('clean')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                subView === 'clean'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Đã lọc trùng ({cleanShares.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'dropped'}
              onClick={() => setSubView('dropped')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                subView === 'dropped'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bản ghi bị loại ({droppedRecords.length})
            </button>
          </div>

          {/* ShareType segmented filter (only in clean view) */}
          {subView === 'clean' && (
            <div
              role="group"
              aria-label="Lọc theo loại chia sẻ"
              className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5"
            >
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'Nhóm', label: 'Nhóm' },
                  { id: 'Trang cá nhân / Trang', label: 'Trang cá nhân / Trang' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={typeFilter === opt.id}
                  onClick={() => setTypeFilter(opt.id)}
                  className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === opt.id
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Search input */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={activeSearch}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tài khoản, nhóm, Group ID, URL..."
              aria-label="Tìm kiếm trong danh sách lượt share"
              className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            {activeSearch && (
              <button
                type="button"
                onClick={resetFilters}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table Content */}
      {subView === 'clean' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" data-testid="clean-shares-table">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-4 pr-2 w-10">STT</th>
                <th className="py-2.5 px-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('accountName')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 whitespace-nowrap"
                  >
                    Tài khoản
                    <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('sharedAt')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 whitespace-nowrap"
                  >
                    Thời gian
                    <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('shareType')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 whitespace-nowrap"
                  >
                    Loại chia sẻ
                    <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('groupName')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 whitespace-nowrap"
                  >
                    Tên nhóm
                    <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Group ID</th>
                <th className="py-2.5 pl-2.5 pr-4">URL đã chuẩn hóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredCleanShares.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    <div>Không có bản ghi nào khớp với điều kiện lọc hiện tại.</div>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-2 text-xs font-medium text-blue-700 hover:underline"
                    >
                      Xóa bộ lọc
                    </button>
                  </td>
                </tr>
              ) : (
                filteredCleanShares.map((row, index) => (
                  <tr key={row.shareUrl} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 pl-4 pr-2 font-mono text-xs tabular-nums text-slate-400">
                      {index + 1}
                    </td>
                    <td className="py-2.5 px-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {row.accountName}
                    </td>
                    <td className="py-2.5 px-2.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {row.sharedAt || '—'}
                    </td>
                    <td className="py-2.5 px-2.5 text-xs whitespace-nowrap">
                      <span
                        className={
                          row.shareType === 'Nhóm'
                            ? 'font-medium text-blue-700'
                            : 'text-slate-600'
                        }
                      >
                        {row.shareType}
                      </span>
                    </td>
                    <td
                      title={row.groupName || undefined}
                      className="py-2.5 px-2.5 text-slate-800 max-w-[170px] truncate"
                    >
                      {row.groupName || '—'}
                    </td>
                    <td
                      title={row.groupId || undefined}
                      className="py-2.5 px-2.5 font-mono text-xs tabular-nums text-slate-500 max-w-[130px] truncate"
                    >
                      {row.groupId || '—'}
                    </td>
                    <td className="py-2.5 pl-2.5 pr-4">
                      <div className="flex items-center gap-1.5 max-w-[230px]">
                        <span
                          title={row.shareUrl}
                          className="font-mono text-xs text-slate-600 truncate flex-1"
                        >
                          {row.shareUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyRowUrl(row.shareUrl)}
                          aria-label={`Sao chép URL dòng ${index + 1}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-700"
                        >
                          {copiedUrl === row.shareUrl ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {safeExternalHref(row.shareUrl) && (
                          <a
                            href={safeExternalHref(row.shareUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Mở URL dòng ${index + 1}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-700"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" data-testid="dropped-shares-table">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-5 pr-2 whitespace-nowrap">Dòng thô</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Lý do loại</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Tài khoản</th>
                <th className="py-2.5 px-3">URL gốc trong đầu vào</th>
                <th className="py-2.5 pl-3 pr-5">Khóa URL chuẩn hóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredDropped.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    Không có bản ghi trùng lặp hoặc thiếu URL nào bị loại bỏ.
                  </td>
                </tr>
              ) : (
                filteredDropped.map((item) => (
                  <tr
                    key={`${item.rowIndex}-${item.rawUrl}`}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 pl-5 pr-2 font-mono text-xs tabular-nums text-slate-500">
                      #{item.rowIndex}
                    </td>
                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      {item.reason === 'duplicate' ? (
                        <span className="font-medium text-amber-700">
                          Trùng với dòng #{item.firstSeenRowIndex}
                        </span>
                      ) : (
                        <span className="font-medium text-red-700">Thiếu URL share</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                      {item.accountName}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-500 max-w-[280px] truncate">
                      <span title={item.rawUrl}>{item.rawUrl || '(trống)'}</span>
                    </td>
                    <td className="py-2.5 pl-3 pr-5 font-mono text-xs text-slate-700 max-w-[280px] truncate">
                      <span title={item.normalizedUrl}>{item.normalizedUrl || '—'}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
