import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  LogOut,
  FileSpreadsheet,
  Loader2,
} from 'lucide-react';
import type { AnalyticsDataset } from '../utils/shareAnalytics';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleSheetsExportModalProps {
  open: boolean;
  onClose: () => void;
  dataset: AnalyticsDataset;
  sessionName: string;
  user: User | null;
  accessToken: string | null;
  isCheckingAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onAuthExpired: (message: string) => void;
  onExportSuccess: (result: { spreadsheetId: string; spreadsheetUrl: string }) => void;
}

export function GoogleSheetsExportModal({
  open,
  onClose,
  dataset,
  sessionName,
  user,
  accessToken,
  isCheckingAuth,
  isSigningIn,
  authNotice,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onExportSuccess,
}: GoogleSheetsExportModalProps) {
  const defaultTitle = `Tổng hợp lượt chia sẻ Facebook - ${dataset.overview.pageName || sessionName}`;
  const [title, setTitle] = useState(defaultTitle);
  const [existingSpreadsheetId, setExistingSpreadsheetId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    spreadsheetId: string;
    spreadsheetUrl: string;
  } | null>(null);

  if (!open) return null;

  const isOverwrite = existingSpreadsheetId.trim().length > 0;
  const cleanCount = dataset.cleanShares.length;
  const accountCount = dataset.accountStats.length;
  const groupCount = dataset.groupStats.length;

  const handleConfirmExport = async () => {
    if (!accessToken) {
      onAuthExpired('Vui lòng đăng nhập Google trước khi xuất báo cáo.');
      return;
    }
    if (cleanCount === 0) {
      setError('Chưa có lượt share sạch nào để xuất sang Google Sheets.');
      return;
    }

    setExporting(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/export-sheet', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          title: title.trim() || defaultTitle,
          dataset,
          existingSpreadsheetId: existingSpreadsheetId.trim() || null,
        }),
      });

      const data = (await res.json()) as {
        spreadsheetId?: string;
        spreadsheetUrl?: string;
        error?: string;
      };

      if (res.status === 401) {
        onAuthExpired(
          data.error || 'Phiên Google Sheets đã hết hạn. Vui lòng đăng nhập lại.'
        );
        return;
      }

      if (!res.ok || !data.spreadsheetId || !data.spreadsheetUrl) {
        setError(data.error || 'Không thể xuất báo cáo sang Google Sheets.');
        return;
      }

      const successPayload = {
        spreadsheetId: data.spreadsheetId,
        spreadsheetUrl: data.spreadsheetUrl,
      };
      setResult(successPayload);
      onExportSuccess(successPayload);
    } catch {
      setError('Lỗi kết nối máy chủ khi xuất Google Sheets. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheets-export-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
            <h2
              id="sheets-export-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Xuất báo cáo sang Google Sheets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại xuất Google Sheets"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {isCheckingAuth ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Đang kiểm tra kết nối Google Sheets...</span>
            </div>
          ) : !user || !accessToken ? (
            /* Signed-out connect screen (no fake Workspace data) */
            <div className="space-y-4 py-2">
              <p className="text-sm text-slate-700 leading-relaxed">
                Kết nối tài khoản Google để tạo mới hoặc cập nhật bảng tính{' '}
                <strong className="font-semibold text-slate-900">Google Sheets</strong> gồm 2 tab
                chuẩn mẫu (<em>Danh sách chia sẻ</em> và <em>Thống kê</em>) từ dữ liệu phân tích
                hiện tại.
              </p>

              <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1">
                <div>
                  Tab 1 — <span className="font-medium text-slate-900">Danh sách chia sẻ</span>:{' '}
                  <span className="font-mono tabular-nums">{cleanCount}</span> dòng (cột A:F)
                </div>
                <div>
                  Tab 2 — <span className="font-medium text-slate-900">Thống kê</span>: Tổng quan
                  (A1:B11), <span className="font-mono tabular-nums">{accountCount}</span> tài
                  khoản (A13:E), <span className="font-mono tabular-nums">{groupCount}</span> nhóm
                  (G13:I)
                </div>
              </div>

              {authNotice && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                  <span>{authNotice}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <GoogleSignInButton
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'Đang đăng nhập...' : 'Sign in with Google'}
                />
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
              </div>
            </div>
          ) : (
            /* Signed-in explicit confirmation form */
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <span className="text-slate-500">Tài khoản Google: </span>
                  <span className="font-medium text-slate-900 truncate">
                    {user.email || user.displayName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-red-700 font-medium shrink-0 ml-3"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>

              <div>
                <label
                  htmlFor="sheets-export-title"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Tiêu đề bảng tính mới
                </label>
                <input
                  id="sheets-export-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isOverwrite || exporting}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="sheets-existing-id"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Spreadsheet ID hiện có (tùy chọn — để trống để tạo file mới)
                </label>
                <input
                  id="sheets-existing-id"
                  type="text"
                  value={existingSpreadsheetId}
                  onChange={(e) => setExistingSpreadsheetId(e.target.value)}
                  disabled={exporting}
                  placeholder="Ví dụ: 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Explicit Confirmation Summary before mutating user's Google Sheets */}
              <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  {isOverwrite
                    ? 'Xác nhận ghi đè dữ liệu trên bảng tính hiện có:'
                    : 'Xác nhận tạo mới bảng tính Google Sheets:'}
                </div>
                {isOverwrite ? (
                  <p className="text-amber-800">
                    Thao tác này sẽ xóa và ghi đè phạm vi <span className="font-mono">A:F</span>{' '}
                    trên tab <strong>Danh sách chia sẻ</strong> và{' '}
                    <span className="font-mono">A:I</span> trên tab <strong>Thống kê</strong> của
                    file <span className="font-mono">{existingSpreadsheetId.trim()}</span>.
                  </p>
                ) : (
                  <p>
                    Tạo tệp mới tên <strong>{title.trim() || defaultTitle}</strong> trong Google
                    Sheets với <span className="font-mono tabular-nums">{cleanCount}</span> lượt
                    chia sẻ sạch, <span className="font-mono tabular-nums">{accountCount}</span>{' '}
                    tài khoản và <span className="font-mono tabular-nums">{groupCount}</span> nhóm.
                  </p>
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

              {result && (
                <div
                  role="status"
                  className="flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                    Xuất Google Sheets thành công
                  </span>
                  <a
                    href={result.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline hover:text-emerald-950 whitespace-nowrap"
                  >
                    Mở file Google Sheets
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={exporting}
                  className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExport}
                  disabled={exporting || cleanCount === 0}
                  className="inline-flex items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {exporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Đang xuất...
                    </>
                  ) : isOverwrite ? (
                    'Xác nhận ghi đè Google Sheets'
                  ) : (
                    'Xác nhận xuất Google Sheets'
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
