import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Menu,
  FileSpreadsheet,
  Download,
  X,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { Sidebar, type WorkspaceTab } from './components/Sidebar';
import { OverviewStatsView } from './components/OverviewStatsView';
import {
  CleanSharesTableView,
  type DetailsSubView,
} from './components/CleanSharesTableView';
import { DataImportView } from './components/DataImportView';
import { UrlNormalizerLabView } from './components/UrlNormalizerLabView';
import { LinkScannerPanel } from './components/LinkScannerPanel';
import { GoogleSheetsExportModal } from './components/GoogleSheetsExportModal';
import {
  analyzeRawSharesWithDiagnostics,
  type RawShareItem,
  type SharePostMeta,
} from './utils/shareAnalytics';
import {
  SAMPLE_SESSIONS,
  type SavedAnalysisSession,
} from './utils/sampleData';
import { exportAnalyticsWorkbookXlsx } from './utils/exporters';
import {
  clearCachedAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './utils/googleAuth';

const STORAGE_KEY_SESSIONS = 'shareaudit_sessions_v1';
const STORAGE_KEY_ACTIVE = 'shareaudit_active_session_v1';

const TAB_LABELS: Record<WorkspaceTab, string> = {
  scanner: 'Quét link Facebook',
  overview: 'Tổng quan & Thống kê',
  details: 'Chi tiết Lượt Share',
  import: 'Nhập dữ liệu thô',
  normalizer: 'Chuẩn hóa URL',
};

function loadInitialSessions(): SavedAnalysisSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SESSIONS);
    if (!raw) return SAMPLE_SESSIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SAMPLE_SESSIONS;
  } catch {
    return SAMPLE_SESSIONS;
  }
}

function loadInitialActiveId(sessions: SavedAnalysisSession[]): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY_ACTIVE);
    if (stored && sessions.some((s) => s.id === stored)) {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return sessions[0].id;
}

export default function App() {
  const [sessions, setSessions] = useState<SavedAnalysisSession[]>(loadInitialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(() =>
    loadInitialActiveId(sessions)
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Google Sheets OAuth state (access token held strictly in memory)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [lastSheetUrl, setLastSheetUrl] = useState<string | null>(null);

  // Drill-down state for Tab 1
  const [detailsSubView, setDetailsSubView] = useState<DetailsSubView>('clean');
  const [detailsInitialSearch, setDetailsInitialSearch] = useState('');
  const [detailsResetKey, setDetailsResetKey] = useState(0);

  // Inline notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setGoogleUser(signedInUser);
        setGoogleToken(accessToken);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_ACTIVE, activeSessionId);
    } catch {
      // ignore storage errors
    }
  }, [activeSessionId]);

  const showNotice = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) || sessions[0];
  }, [sessions, activeSessionId]);

  const diagnostics = useMemo(() => {
    return analyzeRawSharesWithDiagnostics(activeSession.meta, activeSession.rawShares);
  }, [activeSession]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setGoogleToken(result.accessToken);
    } catch {
      setAuthNotice(
        'Đăng nhập Google đã bị hủy hoặc trình duyệt chặn cửa sổ bật lên. Vui lòng thử lại.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logout();
    setGoogleUser(null);
    setGoogleToken(null);
    setAuthNotice(null);
  };

  const handleAuthExpired = (message: string) => {
    clearCachedAccessToken();
    setGoogleToken(null);
    setAuthNotice(message);
  };

  const handleCreateSession = () => {
    const id = `session-${Date.now()}`;
    const nowLabel = new Date().toLocaleString('vi-VN', {
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const nextIndex = sessions.length + 1;
    const newSession: SavedAnalysisSession = {
      id,
      name: `Chiến dịch mới #${nextIndex}`,
      updatedAt: nowLabel,
      meta: {
        originalUrl: '',
        canonicalUrl: '',
        pageName: '',
        displayedShares: '',
      },
      rawShares: [],
    };
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(id);
    setActiveTab('scanner');
    setLastSheetUrl(null);
    showNotice('Đã tạo phiên phân tích mới. Dán link Facebook hoặc nhập dữ liệu thô.');
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((s) => s.id !== id);
      if (id === activeSessionId) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
    showNotice('Đã xóa chiến dịch khỏi bộ nhớ cục bộ.');
  };

  const handleUpdateMeta = (name: string, meta: SharePostMeta) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              name,
              meta,
              updatedAt: new Date().toLocaleString('vi-VN', { hour12: false }),
            }
          : s
      )
    );
  };

  const handleApplyRawShares = (
    incomingShares: RawShareItem[],
    mode: 'replace' | 'append',
    parsedMeta?: Partial<SharePostMeta>
  ) => {
    const nextRaw =
      mode === 'replace'
        ? incomingShares
        : [...activeSession.rawShares, ...incomingShares];
    const mergedMeta: SharePostMeta = parsedMeta
      ? {
          ...activeSession.meta,
          ...Object.fromEntries(
            Object.entries(parsedMeta).filter(([, v]) => v !== undefined && v !== '')
          ),
        }
      : activeSession.meta;

    const nextName =
      parsedMeta?.pageName && activeSession.name.startsWith('Chiến dịch mới')
        ? parsedMeta.pageName
        : activeSession.name;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              name: nextName,
              meta: mergedMeta,
              rawShares: nextRaw,
              updatedAt: new Date().toLocaleString('vi-VN', { hour12: false }),
            }
          : s
      )
    );

    const previewDiag = analyzeRawSharesWithDiagnostics(mergedMeta, nextRaw);
    setActiveTab('overview');
    setLastSheetUrl(null);
    showNotice(
      `Đã xử lý ${nextRaw.length} dòng thô → ${previewDiag.dataset.cleanShares.length} lượt sạch (loại ${previewDiag.duplicateCount} trùng).`
    );
  };

  const handleScrapeSuccess = ({
    meta,
    rawShares,
  }: {
    meta: SharePostMeta;
    rawShares: RawShareItem[];
    duplicateCount: number;
  }) => {
    const id = `session-${Date.now()}`;
    const label = meta.pageName || 'Phân tích Link Facebook';
    const newSession: SavedAnalysisSession = {
      id,
      name: label,
      updatedAt: new Date().toLocaleString('vi-VN', { hour12: false }),
      meta,
      rawShares,
    };
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(id);
    setActiveTab('overview');
    setLastSheetUrl(null);
    const diag = analyzeRawSharesWithDiagnostics(meta, rawShares);
    showNotice(
      `Đã trích xuất ${diag.dataset.cleanShares.length} lượt công khai đã lọc trùng từ Facebook.`
    );
  };

  const handleExportExcel = () => {
    if (diagnostics.dataset.cleanShares.length === 0) {
      showNotice('Chưa có lượt share sạch nào để xuất Excel.');
      return;
    }
    const filename = exportAnalyticsWorkbookXlsx(diagnostics.dataset, activeSession.name);
    showNotice(`Đã xuất báo cáo Excel 2 tab: ${filename}`);
  };

  const handleDrillDown = (search: string, subView: DetailsSubView = 'clean') => {
    setDetailsInitialSearch(search);
    setDetailsSubView(subView);
    setDetailsResetKey((k) => k + 1);
    setActiveTab('details');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'details') {
            setDetailsInitialSearch('');
            setDetailsSubView('clean');
            setDetailsResetKey((k) => k + 1);
          }
          setActiveTab(tab);
        }}
        sessions={sessions}
        activeSessionId={activeSession.id}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setLastSheetUrl(null);
          setDetailsInitialSearch('');
          setDetailsSubView('clean');
          setDetailsResetKey((k) => k + 1);
        }}
        onCreateSession={handleCreateSession}
        onDeleteSession={handleDeleteSession}
        cleanCount={diagnostics.dataset.cleanShares.length}
        duplicateCount={diagnostics.duplicateCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left + max 2 actions on right */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở thanh điều hướng"
              className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Đường dẫn vị trí" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap shrink-0">
                ShareAudit
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300 shrink-0">
                /
              </span>
              <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0">
                {TAB_LABELS[activeTab]}
              </span>
              <span aria-hidden="true" className="hidden md:inline text-slate-300 shrink-0">
                /
              </span>
              <span className="hidden md:inline text-slate-500 truncate max-w-[240px]">
                {activeSession.name}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              Xuất Excel
            </button>

            <button
              type="button"
              onClick={() => setSheetsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Xuất Google Sheets
            </button>
          </div>
        </header>

        {/* Main scrollable viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {(toastMessage || lastSheetUrl) && (
            <div
              role="status"
              aria-live="polite"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
            >
              <span className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                <span className="truncate">
                  {toastMessage || 'Báo cáo đã được đồng bộ lên Google Sheets.'}
                </span>
              </span>
              <div className="flex items-center gap-3 shrink-0">
                {lastSheetUrl && (
                  <a
                    href={lastSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline hover:text-emerald-950 whitespace-nowrap"
                  >
                    Mở file Google Sheets
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setToastMessage(null);
                    setLastSheetUrl(null);
                  }}
                  aria-label="Đóng thông báo"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-emerald-700 hover:bg-emerald-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'scanner' && (
            <LinkScannerPanel
              onScrapeSuccess={handleScrapeSuccess}
              onSwitchToManualImport={() => setActiveTab('import')}
            />
          )}

          {activeTab === 'overview' && (
            <OverviewStatsView
              diagnostics={diagnostics}
              onNavigateToImport={() => setActiveTab('import')}
              onDrillDownToAccount={(account) => handleDrillDown(account, 'clean')}
              onDrillDownToGroup={(group) => handleDrillDown(group, 'clean')}
              onNavigateToDuplicates={() => handleDrillDown('', 'dropped')}
            />
          )}

          {activeTab === 'details' && (
            <CleanSharesTableView
              key={`${activeSession.id}-${detailsResetKey}`}
              diagnostics={diagnostics}
              sessionName={activeSession.name}
              initialSubView={detailsSubView}
              initialSearch={detailsInitialSearch}
              onClearExternalFilter={() => setDetailsInitialSearch('')}
              onNavigateToImport={() => setActiveTab('import')}
              onNotify={showNotice}
            />
          )}

          {activeTab === 'import' && (
            <DataImportView
              key={activeSession.id}
              session={activeSession}
              onUpdateMeta={handleUpdateMeta}
              onApplyRawShares={handleApplyRawShares}
              onNotify={showNotice}
            />
          )}

          {activeTab === 'normalizer' && <UrlNormalizerLabView />}
        </main>
      </div>

      {/* Google Sheets OAuth & Explicit Confirmation Modal */}
      <GoogleSheetsExportModal
        key={`${activeSession.id}-${sheetsModalOpen ? 'open' : 'closed'}`}
        open={sheetsModalOpen}
        onClose={() => setSheetsModalOpen(false)}
        dataset={diagnostics.dataset}
        sessionName={activeSession.name}
        user={googleUser}
        accessToken={googleToken}
        isCheckingAuth={isCheckingAuth}
        isSigningIn={isSigningIn}
        authNotice={authNotice}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onAuthExpired={handleAuthExpired}
        onExportSuccess={(res) => {
          setLastSheetUrl(res.spreadsheetUrl);
          showNotice('Đã xuất báo cáo 2 tab lên Google Sheets thành công.');
        }}
      />
    </div>
  );
}
