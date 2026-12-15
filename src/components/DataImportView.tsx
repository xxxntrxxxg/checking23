import { useState, useRef } from 'react';
import { Upload, Plus, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { RawShareItem, SharePostMeta } from '../utils/shareAnalytics';
import { parseRawInput, parseTabularRows } from '../utils/parsers';
import { readUploadedFileToTextOrRows } from '../utils/exporters';
import type { SavedAnalysisSession } from '../utils/sampleData';

type ImportMode = 'paste' | 'file' | 'manual';

interface DataImportViewProps {
  session: SavedAnalysisSession;
  onUpdateMeta: (name: string, meta: SharePostMeta) => void;
  onApplyRawShares: (
    shares: RawShareItem[],
    mode: 'replace' | 'append',
    parsedMeta?: Partial<SharePostMeta>
  ) => void;
  onNotify: (message: string) => void;
}

const EXAMPLE_JSON_TEMPLATE = JSON.stringify(
  {
    meta: {
      pageName: 'Cà Phê Rang Mộc Sài Gòn',
      originalUrl: 'https://www.facebook.com/CaPheRangMocSG/posts/pfbid099182?fbclid=IwAR1',
      canonicalUrl: 'https://www.facebook.com/CaPheRangMocSG/posts/pfbid099182',
      displayedShares: '15 lượt chia sẻ',
    },
    rawShares: [
      {
        accountName: 'Trần Hữu Phước',
        sharedAt: '14/12/2026 10:05',
        shareUrl: 'https://www.facebook.com/groups/yeucapheviet/posts/1029384/?ref=share',
        groupName: 'Hội Yêu Cà Phê Việt',
      },
      {
        accountName: 'Trần Hữu Phước',
        sharedAt: '14/12/2026 10:06',
        shareUrl: 'https://www.facebook.com/groups/yeucapheviet/posts/1029384?fbclid=xyz',
        groupName: 'hội yêu cà phê việt',
      },
      {
        accountName: 'Nguyễn Thanh Hà',
        sharedAt: '14/12/2026 10:14',
        shareUrl: 'https://www.facebook.com/groups/yeucapheviet/posts/1029410/',
        groupName: 'HỘI YÊU CÀ PHÊ VIỆT',
      },
      {
        accountName: 'Lê Minh Khôi',
        sharedAt: '14/12/2026 10:22',
        shareUrl:
          'https://www.facebook.com/permalink.php?story_fbid=pfbid077123&id=1000223344&__cft__[0]=AZ',
        groupName: '',
      },
    ],
  },
  null,
  2
);

const EXAMPLE_CSV_TEMPLATE = [
  'Tài khoản,Thời gian,URL,Nhóm',
  'Phạm Nhật Minh,14/12/2026 11:00,https://www.facebook.com/groups/diadiemanuonghn/posts/55120/?ref=share,Địa Điểm Ăn Uống Hà Nội',
  'Phạm Nhật Minh,14/12/2026 11:01,https://www.facebook.com/groups/diadiemanuonghn/posts/55120?fbclid=123,địa điểm ăn uống hà nội',
  'Đào Ngọc Ánh,14/12/2026 11:15,https://www.facebook.com/groups/diadiemanuonghn/posts/55188/,ĐỊA ĐIỂM ĂN UỐNG HÀ NỘI',
  'Đào Ngọc Ánh,14/12/2026 11:20,https://www.facebook.com/daongocanh.review/posts/pfbid08812/,',
].join('\n');

export function DataImportView({
  session,
  onUpdateMeta,
  onApplyRawShares,
  onNotify,
}: DataImportViewProps) {
  const [importMode, setImportMode] = useState<ImportMode>('paste');
  const [mergeStrategy, setMergeStrategy] = useState<'replace' | 'append'>('replace');

  // Meta form state
  const [sessionName, setSessionName] = useState(session.name);
  const [pageName, setPageName] = useState(session.meta.pageName || '');
  const [originalUrl, setOriginalUrl] = useState(session.meta.originalUrl || '');
  const [canonicalUrl, setCanonicalUrl] = useState(session.meta.canonicalUrl || '');
  const [displayedShares, setDisplayedShares] = useState(
    session.meta.displayedShares !== undefined ? String(session.meta.displayedShares) : ''
  );

  // Paste state
  const [rawText, setRawText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  // File upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileStatus, setFileStatus] = useState<{
    filename: string;
    shares: RawShareItem[];
    meta?: Partial<SharePostMeta>;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  // Manual row form state
  const [manualAccount, setManualAccount] = useState('');
  const [manualTime, setManualTime] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualGroup, setManualGroup] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = sessionName.trim() || 'Chiến dịch chưa đặt tên';
    onUpdateMeta(trimmedName, {
      pageName: pageName.trim(),
      originalUrl: originalUrl.trim(),
      canonicalUrl: canonicalUrl.trim() || originalUrl.trim(),
      displayedShares: displayedShares.trim() || 'Không xác định',
    });
    onNotify('Đã cập nhật thông tin bài viết.');
  };

  const handleParseAndApply = (e: React.FormEvent) => {
    e.preventDefault();
    setPasteError(null);
    const result = parseRawInput(rawText);
    if (result.error) {
      setPasteError(result.error);
      return;
    }

    if (result.meta) {
      if (result.meta.pageName) setPageName(result.meta.pageName);
      if (result.meta.originalUrl) setOriginalUrl(result.meta.originalUrl);
      if (result.meta.canonicalUrl) setCanonicalUrl(result.meta.canonicalUrl);
      if (result.meta.displayedShares !== undefined) {
        setDisplayedShares(String(result.meta.displayedShares));
      }
    }

    onApplyRawShares(result.shares, mergeStrategy, result.meta);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setFileStatus(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await readUploadedFileToTextOrRows(file);
      if (content.kind === 'tabular') {
        const shares = parseTabularRows(content.rows || []);
        if (shares.length === 0) {
          setFileError(
            'Không tìm thấy cột dữ liệu share hợp lệ (cần ít nhất cột URL / shareUrl).'
          );
          return;
        }
        setFileStatus({ filename: file.name, shares });
      } else {
        const parsed = parseRawInput(content.text || '');
        if (parsed.error) {
          setFileError(parsed.error);
          return;
        }
        setFileStatus({ filename: file.name, shares: parsed.shares, meta: parsed.meta });
      }
    } catch {
      setFileError('Không thể đọc tệp đã chọn. Vui lòng kiểm tra định dạng .xlsx, .csv hoặc .json.');
    }
  };

  const handleConfirmFileImport = () => {
    if (!fileStatus) return;
    onApplyRawShares(fileStatus.shares, mergeStrategy, fileStatus.meta);
    setFileStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);
    const trimmedUrl = manualUrl.trim();
    if (!trimmedUrl) {
      setManualError('Vui lòng nhập URL lượt chia sẻ trước khi thêm.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setManualError('URL cần bắt đầu bằng http:// hoặc https:// để chuẩn hóa chính xác.');
      return;
    }

    onApplyRawShares(
      [
        {
          accountName: manualAccount.trim() || 'Không rõ',
          sharedAt: manualTime.trim(),
          shareUrl: trimmedUrl,
          groupName: manualGroup.trim(),
        },
      ],
      'append'
    );
    setManualAccount('');
    setManualTime('');
    setManualUrl('');
    setManualGroup('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left column: Campaign & Post Metadata (5 cols) */}
      <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h1 className="text-base font-semibold text-slate-900">
            Thông tin bài viết (Meta)
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Cấu hình nguồn bài viết hiển thị trong báo cáo Tab 2
          </p>
        </div>

        <form onSubmit={handleSaveMeta} className="p-5 space-y-4">
          <div>
            <label htmlFor="meta-session-name" className="block text-xs font-medium text-slate-700 mb-1">
              Tên chiến dịch / phiên làm việc
            </label>
            <input
              id="meta-session-name"
              type="text"
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              placeholder="Ví dụ: Chiến dịch Ra mắt Thu Đông"
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="meta-page-name" className="block text-xs font-medium text-slate-700 mb-1">
              Tên Trang / Nguồn bài viết
            </label>
            <input
              id="meta-page-name"
              type="text"
              value={pageName}
              onChange={(e) => setPageName(e.target.value)}
              placeholder="Ví dụ: Miền Nhiệt Đới Studio"
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="meta-original-url" className="block text-xs font-medium text-slate-700 mb-1">
              URL gốc bài viết
            </label>
            <input
              id="meta-original-url"
              type="url"
              value={originalUrl}
              onChange={(e) => setOriginalUrl(e.target.value)}
              placeholder="https://www.facebook.com/..."
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="meta-canonical-url" className="block text-xs font-medium text-slate-700 mb-1">
              URL chuẩn hóa (Canonical URL)
            </label>
            <input
              id="meta-canonical-url"
              type="url"
              value={canonicalUrl}
              onChange={(e) => setCanonicalUrl(e.target.value)}
              placeholder="Tự động dùng URL gốc nếu để trống"
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="meta-displayed-shares" className="block text-xs font-medium text-slate-700 mb-1">
              Số share hiển thị trên Facebook
            </label>
            <input
              id="meta-displayed-shares"
              type="text"
              value={displayedShares}
              onChange={(e) => setDisplayedShares(e.target.value)}
              placeholder="Ví dụ: 34 lượt chia sẻ"
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="pt-1">
            <button
              type="submit"
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap"
            >
              Lưu thông tin bài viết
            </button>
          </div>
        </form>
      </section>

      {/* Right column: Raw Shares Ingestion (7 cols) */}
      <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Nhập danh sách lượt share thô
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tự động chuẩn hóa URL, loại bản ghi trùng và tách Group ID
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Phương thức nhập dữ liệu"
            className="inline-flex items-center gap-1 rounded-md bg-slate-100 p-0.5 self-start sm:self-auto"
          >
            {(
              [
                { id: 'paste', label: 'Dán dữ liệu' },
                { id: 'file', label: 'Tải tệp' },
                { id: 'manual', label: 'Thêm từng dòng' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={importMode === tab.id}
                onClick={() => setImportMode(tab.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  importMode === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Paste Mode */}
        {importMode === 'paste' && (
          <form onSubmit={handleParseAndApply} className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="raw-data-textarea" className="text-xs font-medium text-slate-700">
                Dán JSON, CSV, TSV hoặc danh sách URL Facebook (mỗi dòng 1 link)
              </label>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setRawText(EXAMPLE_JSON_TEMPLATE);
                    setPasteError(null);
                  }}
                  className="font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  Nạp mẫu JSON
                </button>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(EXAMPLE_CSV_TEMPLATE);
                    setPasteError(null);
                  }}
                  className="font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  Nạp mẫu CSV
                </button>
              </div>
            </div>

            <textarea
              id="raw-data-textarea"
              rows={11}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (pasteError) setPasteError(null);
              }}
              placeholder={`Ví dụ JSON:\n[{"accountName": "Nguyễn A", "sharedAt": "14/12/2026", "shareUrl": "https://www.facebook.com/groups/123456/posts/789/", "groupName": "Hội Review"}]\n\nHoặc CSV có tiêu đề: Tài khoản,Thời gian,URL,Nhóm`}
              className="w-full rounded-md border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />

            {pasteError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>{pasteError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <div
                role="group"
                aria-label="Chế độ gộp dữ liệu"
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 p-0.5 self-start"
              >
                <button
                  type="button"
                  aria-pressed={mergeStrategy === 'replace'}
                  onClick={() => setMergeStrategy('replace')}
                  className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mergeStrategy === 'replace'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Thay thế danh sách
                </button>
                <button
                  type="button"
                  aria-pressed={mergeStrategy === 'append'}
                  onClick={() => setMergeStrategy('append')}
                  className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mergeStrategy === 'append'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Gộp thêm vào hiện tại
                </button>
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                Phân tích & Lọc trùng
              </button>
            </div>
          </form>
        )}

        {/* File Upload Mode */}
        {importMode === 'file' && (
          <div className="p-5 space-y-4">
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
              <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-800">
                Chọn tệp Excel (.xlsx), CSV, TSV hoặc JSON
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Hỗ trợ tự động nhận diện cột tiếng Việt (Tài khoản, Thời gian, URL, Nhóm) và tiếng
                Anh (accountName, sharedAt, shareUrl, groupName).
              </p>
              <div className="mt-4">
                <label
                  htmlFor="share-file-upload"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Chọn tệp từ máy tính
                </label>
                <input
                  id="share-file-upload"
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.tsv,.json,.txt"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </div>
            </div>

            {fileError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>{fileError}</span>
              </div>
            )}

            {fileStatus && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                <div className="flex items-start gap-2 text-xs text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                  <div>
                    <div className="font-semibold">{fileStatus.filename}</div>
                    <div className="mt-0.5">
                      Đã đọc thành công{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {fileStatus.shares.length}
                      </span>{' '}
                      dòng dữ liệu thô.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmFileImport}
                  className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Áp dụng & Phân tích
                </button>
              </div>
            )}
          </div>
        )}

        {/* Manual Row Entry Mode */}
        {importMode === 'manual' && (
          <form onSubmit={handleManualAdd} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="manual-account" className="block text-xs font-medium text-slate-700 mb-1">
                  Tên tài khoản
                </label>
                <input
                  id="manual-account"
                  type="text"
                  value={manualAccount}
                  onChange={(e) => setManualAccount(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Anh"
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="manual-time" className="block text-xs font-medium text-slate-700 mb-1">
                  Thời gian chia sẻ
                </label>
                <input
                  id="manual-time"
                  type="text"
                  value={manualTime}
                  onChange={(e) => setManualTime(e.target.value)}
                  placeholder="Ví dụ: 14/12/2026 10:30"
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="manual-url" className="block text-xs font-medium text-slate-700 mb-1">
                URL lượt chia sẻ <span className="text-red-600">*</span>
              </label>
              <input
                id="manual-url"
                type="text"
                value={manualUrl}
                onChange={(e) => {
                  setManualUrl(e.target.value);
                  if (manualError) setManualError(null);
                }}
                placeholder="https://www.facebook.com/groups/.../posts/... hoặc permalink.php?story_fbid=..."
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="manual-group" className="block text-xs font-medium text-slate-700 mb-1">
                Tên nhóm (để trống nếu là Trang cá nhân / Trang)
              </label>
              <input
                id="manual-group"
                type="text"
                value={manualGroup}
                onChange={(e) => setManualGroup(e.target.value)}
                placeholder="Tự động sinh Group <ID> nếu URL là link nhóm"
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {manualError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>{manualError}</span>
              </div>
            )}

            <div className="pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Thêm lượt share vào phiên hiện tại
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
