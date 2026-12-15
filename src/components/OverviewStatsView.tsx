import { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  ExternalLink,
  Search,
  ArrowUpRight,
  Upload,
} from 'lucide-react';
import {
  safeExternalHref,
  type AnalyticsDiagnostics,
} from '../utils/shareAnalytics';

interface OverviewStatsViewProps {
  diagnostics: AnalyticsDiagnostics;
  onNavigateToImport: () => void;
  onDrillDownToAccount: (accountName: string) => void;
  onDrillDownToGroup: (groupName: string) => void;
  onNavigateToDuplicates: () => void;
}

export function OverviewStatsView({
  diagnostics,
  onNavigateToImport,
  onDrillDownToAccount,
  onDrillDownToGroup,
  onNavigateToDuplicates,
}: OverviewStatsViewProps) {
  const { dataset, rawTotal, duplicateCount, invalidUrlCount } = diagnostics;
  const { overview, accountStats, groupStats } = dataset;

  const [accountQuery, setAccountQuery] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [copiedCanonical, setCopiedCanonical] = useState(false);

  const filteredAccounts = useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    if (!q) return accountStats;
    return accountStats.filter((item) => item.accountName.toLowerCase().includes(q));
  }, [accountStats, accountQuery]);

  const filteredGroups = useMemo(() => {
    const q = groupQuery.trim().toLowerCase();
    if (!q) return groupStats;
    return groupStats.filter((item) => item.groupName.toLowerCase().includes(q));
  }, [groupStats, groupQuery]);

  const groupPct =
    overview.extractedCount > 0
      ? Math.round((overview.groupShareCount / overview.extractedCount) * 100)
      : 0;
  const profilePct = overview.extractedCount > 0 ? 100 - groupPct : 0;
  const maxAccountTotal = accountStats[0]?.total || 1;
  const maxGroupCount = groupStats[0]?.count || 1;

  const handleCopyCanonical = async () => {
    if (!overview.canonicalUrl) return;
    try {
      await navigator.clipboard.writeText(overview.canonicalUrl);
      setCopiedCanonical(true);
      setTimeout(() => setCopiedCanonical(false), 1800);
    } catch {
      setCopiedCanonical(false);
    }
  };

  if (rawTotal === 0) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <h1 className="text-xl font-semibold text-slate-900">
          Chưa có dữ liệu lượt chia sẻ để phân tích
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
          Dán danh sách JSON, CSV, TSV hoặc tải tệp Excel từ dữ liệu trích xuất Facebook để tự động
          chuẩn hóa URL, lọc trùng và tổng hợp thống kê theo Tài khoản và Nhóm.
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onNavigateToImport}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Nhập dữ liệu thô
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Campaign Header & Overview Metadata (zero pills, clean typographic separators) */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">
                {overview.pageName || 'Báo cáo phân tích lượt chia sẻ'}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                <span className="font-medium text-emerald-700">{overview.status}</span>
                <span aria-hidden="true"> · </span>
                <span>Hiển thị trên bài viết: {overview.displayedShares}</span>
                <span aria-hidden="true"> · </span>
                <span>
                  Đầu vào thô:{' '}
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {rawTotal}
                  </span>
                </span>
                {(duplicateCount > 0 || invalidUrlCount > 0) && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <button
                      type="button"
                      onClick={onNavigateToDuplicates}
                      className="font-medium text-amber-700 underline decoration-amber-400 underline-offset-2 hover:text-amber-900 focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
                    >
                      Đã loại {duplicateCount + invalidUrlCount} bản ghi ({duplicateCount} trùng
                      {invalidUrlCount > 0 ? `, ${invalidUrlCount} thiếu URL` : ''})
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>

          {overview.canonicalUrl && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className="font-medium text-slate-700 shrink-0">URL bài viết:</span>
              <span className="font-mono text-slate-600 truncate max-w-full sm:max-w-xl">
                {overview.canonicalUrl}
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyCanonical}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-950 font-medium focus-visible:outline-2 focus-visible:outline-blue-700 rounded whitespace-nowrap"
                >
                  {copiedCanonical ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span className="text-emerald-700">Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
                {safeExternalHref(overview.canonicalUrl) && (
                  <a
                    href={safeExternalHref(overview.canonicalUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium focus-visible:outline-2 focus-visible:outline-blue-700 rounded whitespace-nowrap"
                  >
                    <span>Mở liên kết</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Flat 5-column KPI strip separated by 1px hairlines (no nested cards) */}
        <div
          data-testid="overview-kpi-strip"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-t border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
        >
          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-500">Lượt công khai (đã lọc)</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overview.extractedCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {rawTotal > 0 ? `${Math.round((overview.extractedCount / rawTotal) * 100)}% hợp lệ` : '0%'}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-500">Share vào Nhóm</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-700">
              {overview.groupShareCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {groupPct}% tổng lượt sạch
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-500">Trang cá nhân / Trang</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overview.profileShareCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {profilePct}% tổng lượt sạch
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-500">Tài khoản duy nhất</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overview.uniqueAccounts}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              TB{' '}
              {overview.uniqueAccounts > 0
                ? (overview.extractedCount / overview.uniqueAccounts).toFixed(1)
                : '0.0'}{' '}
              lượt/TK
            </div>
          </div>

          <div className="p-4 sm:p-5 col-span-2 sm:col-span-1">
            <div className="text-xs font-medium text-slate-500">Nhóm duy nhất</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {overview.uniqueGroups}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Gom theo Group ID
            </div>
          </div>
        </div>

        {/* Share Distribution Proportion Bar */}
        <div className="border-t border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 mb-2">
            <span className="font-medium text-slate-800">Tỷ trọng kênh chia sẻ</span>
            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span className="text-blue-700 font-medium">
                Nhóm: {overview.groupShareCount} ({groupPct}%)
              </span>
              <span className="text-slate-600">
                Trang cá nhân / Trang: {overview.profileShareCount} ({profilePct}%)
              </span>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 flex">
            <div
              className="h-full bg-blue-700 transition-all duration-200"
              style={{ width: `${groupPct}%` }}
            />
            <div
              className="h-full bg-slate-500 transition-all duration-200"
              style={{ width: `${profilePct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Two-Column Tab 2 Ranking Tables: Account Stats & Group Stats */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Account Stats Table (7 cols on xl) */}
        <section className="xl:col-span-7 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Thống kê theo Tài khoản
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {accountStats.length} tài khoản · sắp xếp giảm dần theo tổng lượt share
              </p>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={accountQuery}
                onChange={(e) => setAccountQuery(e.target.value)}
                placeholder="Lọc tên tài khoản..."
                aria-label="Lọc theo tên tài khoản"
                className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pl-5 pr-2 w-12">#</th>
                  <th className="py-2.5 px-3">Tài khoản</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Tổng</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Vào Nhóm</th>
                  <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">Cá nhân / Trang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                      Không tìm thấy tài khoản khớp với từ khóa "{accountQuery}".
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((acc, index) => {
                    const widthPct = Math.max(6, Math.round((acc.total / maxAccountTotal) * 100));
                    return (
                      <tr
                        key={acc.accountName}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 pl-5 pr-2 font-mono text-xs tabular-nums text-slate-400">
                          {index + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => onDrillDownToAccount(acc.accountName)}
                            className="group inline-flex items-center gap-1.5 font-medium text-slate-900 hover:text-blue-700 text-left focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
                          >
                            <span>{acc.accountName}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-blue-700 transition-colors shrink-0" />
                          </button>
                          <div className="mt-1 h-1 w-28 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-blue-600/80"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {acc.total}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700">
                          {acc.groupShares}
                        </td>
                        <td className="py-2.5 pl-3 pr-5 text-right font-mono tabular-nums text-slate-600">
                          {acc.profileShares}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Group Stats Table (5 cols on xl) */}
        <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Thống kê theo Nhóm
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {groupStats.length} nhóm · gom chính xác theo Group ID
              </p>
            </div>
            <div className="relative w-full sm:w-44">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={groupQuery}
                onChange={(e) => setGroupQuery(e.target.value)}
                placeholder="Lọc tên nhóm..."
                aria-label="Lọc theo tên nhóm"
                className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                  <th className="py-2.5 px-3">Tên nhóm</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Lượt share</th>
                  <th className="py-2.5 pl-2 pr-5 text-right whitespace-nowrap">Tỷ trọng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {groupStats.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                      Chưa có lượt chia sẻ nào vào Nhóm trong tập dữ liệu này.
                    </td>
                  </tr>
                ) : filteredGroups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                      Không tìm thấy nhóm khớp với "{groupQuery}".
                    </td>
                  </tr>
                ) : (
                  filteredGroups.map((grp, index) => {
                    const shareOfGroups =
                      overview.groupShareCount > 0
                        ? Math.round((grp.count / overview.groupShareCount) * 100)
                        : 0;
                    const barPct = Math.max(8, Math.round((grp.count / maxGroupCount) * 100));
                    return (
                      <tr key={grp.groupName} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 pl-5 pr-2 font-mono text-xs tabular-nums text-slate-400">
                          {index + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => onDrillDownToGroup(grp.groupName)}
                            className="group inline-flex items-center gap-1 font-medium text-slate-900 hover:text-blue-700 text-left focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
                          >
                            <span>{grp.groupName}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-blue-700 transition-colors shrink-0" />
                          </button>
                          <div className="mt-1 h-1 w-24 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-slate-700"
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {grp.count}
                        </td>
                        <td className="py-2.5 pl-2 pr-5 text-right font-mono text-xs tabular-nums text-slate-500">
                          {shareOfGroups}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
