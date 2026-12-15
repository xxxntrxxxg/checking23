import {
  BarChart3,
  Table2,
  Upload,
  Link2,
  Search,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { SavedAnalysisSession } from '../utils/sampleData';

export type WorkspaceTab = 'scanner' | 'overview' | 'details' | 'import' | 'normalizer';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  sessions: SavedAnalysisSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onCreateSession: () => void;
  onDeleteSession: (id: string) => void;
  cleanCount: number;
  duplicateCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  sublabel?: string;
  icon: typeof BarChart3;
}> = [
  {
    id: 'scanner',
    label: 'Quét link Facebook',
    icon: Search,
  },
  {
    id: 'overview',
    label: 'Tổng quan & Thống kê',
    sublabel: 'Tab 2',
    icon: BarChart3,
  },
  {
    id: 'details',
    label: 'Chi tiết Lượt Share',
    icon: Table2,
  },
  {
    id: 'import',
    label: 'Nhập dữ liệu thô',
    icon: Upload,
  },
  {
    id: 'normalizer',
    label: 'Chuẩn hóa URL',
    icon: Link2,
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  cleanCount,
  duplicateCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarBody = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand header — single wordmark, no decorative pills or dots */}
      <div className="flex h-14 items-center justify-between px-5 border-b border-slate-200 shrink-0">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
          ShareAudit
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Đóng thanh điều hướng"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Điều hướng chính" className="px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                isActive
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </span>
              {item.id === 'details' ? (
                <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                  {cleanCount}
                </span>
              ) : item.sublabel ? (
                <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                  {item.sublabel}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Hairline divider */}
      <div className="mx-4 border-t border-slate-200" />

      {/* Saved Sessions */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="flex items-center justify-between px-2 mb-2">
          <h2 className="text-xs font-semibold text-slate-500">Chiến dịch đã lưu</h2>
          <button
            type="button"
            onClick={() => {
              onCreateSession();
              onCloseMobile();
            }}
            aria-label="Tạo chiến dịch mới"
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Mới
          </button>
        </div>

        <ul className="space-y-1">
          {sessions.map((session) => {
            const isSelected = session.id === activeSessionId;
            return (
              <li
                key={session.id}
                className={`group flex items-center justify-between rounded-md transition-colors ${
                  isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSession(session.id);
                    onCloseMobile();
                  }}
                  aria-current={isSelected ? 'true' : undefined}
                  className="flex-1 min-w-0 px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-md"
                >
                  <div
                    className={`truncate text-sm ${
                      isSelected
                        ? 'font-semibold text-slate-900'
                        : 'font-medium text-slate-700'
                    }`}
                  >
                    {session.name}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 truncate">
                    <span>{session.meta.pageName || 'Chưa đặt tên trang'}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">
                      {session.rawShares.length} thô
                    </span>
                  </div>
                </button>
                {sessions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteSession(session.id)}
                    aria-label={`Xóa chiến dịch ${session.name}`}
                    className="mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-400 opacity-70 hover:bg-red-50 hover:text-red-700 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-blue-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Quiet bottom summary footer */}
      <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
        <div className="flex items-center justify-between">
          <span>Bản ghi sạch</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">
            {cleanCount}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span>Đã lọc trùng</span>
          <span className="font-mono tabular-nums font-medium text-amber-700">
            {duplicateCount}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">{sidebarBody}</aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
