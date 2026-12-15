import * as XLSX from 'xlsx';
import type { AnalyticsDataset } from './shareAnalytics';
import { buildDelimitedContent } from './parsers';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFileBase(pageName: string): string {
  const normalized = (pageName || 'shareaudit')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return normalized || 'shareaudit-report';
}

/**
 * Xuất báo cáo Excel 2 Tab chuẩn mẫu (Tab 1: Chi tiết lượt share, Tab 2: Tổng quan & Thống kê)
 */
export function exportAnalyticsWorkbookXlsx(dataset: AnalyticsDataset, baseName?: string): string {
  const wb = XLSX.utils.book_new();

  // Tab 1: Danh sách chi tiết lượt share đã lọc trùng
  const tab1Rows = [
    ['STT', 'Tài khoản', 'Thời gian chia sẻ', 'Loại chia sẻ', 'Tên nhóm', 'Group ID', 'URL đã chuẩn hóa'],
    ...dataset.cleanShares.map((row, idx) => [
      idx + 1,
      row.accountName,
      row.sharedAt,
      row.shareType,
      row.groupName,
      row.groupId,
      row.shareUrl,
    ]),
  ];
  const wsTab1 = XLSX.utils.aoa_to_sheet(tab1Rows);
  wsTab1['!cols'] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 20 },
    { wch: 22 },
    { wch: 34 },
    { wch: 22 },
    { wch: 64 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTab1, 'Tab 1 - Chi tiet Share');

  // Tab 2: Tổng quan + Thống kê Tài khoản + Thống kê Nhóm
  const { overview, accountStats, groupStats } = dataset;
  const tab2Rows: Array<Array<string | number>> = [
    ['TỔNG QUAN CHIẾN DỊCH'],
    ['Trang / Nguồn bài viết', overview.pageName || 'Không rõ'],
    ['URL gốc', overview.originalUrl],
    ['URL chuẩn hóa (Canonical)', overview.canonicalUrl],
    ['Số share hiển thị trên Facebook', overview.displayedShares],
    ['Tổng lượt công khai đã lọc trùng', overview.extractedCount],
    ['Lượt share vào Nhóm', overview.groupShareCount],
    ['Lượt share Trang cá nhân / Trang', overview.profileShareCount],
    ['Số tài khoản duy nhất', overview.uniqueAccounts],
    ['Số nhóm duy nhất', overview.uniqueGroups],
    ['Trạng thái xử lý', overview.status],
    [],
    ['THỐNG KÊ THEO TÀI KHOẢN'],
    ['Hạng', 'Tên tài khoản', 'Tổng lượt share', 'Share vào Nhóm', 'Trang cá nhân / Trang'],
    ...accountStats.map((acc, idx) => [
      idx + 1,
      acc.accountName,
      acc.total,
      acc.groupShares,
      acc.profileShares,
    ]),
    [],
    ['THỐNG KÊ THEO NHÓM'],
    ['Hạng', 'Tên nhóm', 'Số lượt share'],
    ...groupStats.map((grp, idx) => [idx + 1, grp.groupName, grp.count]),
  ];

  const wsTab2 = XLSX.utils.aoa_to_sheet(tab2Rows);
  wsTab2['!cols'] = [{ wch: 32 }, { wch: 40 }, { wch: 18 }, { wch: 18 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsTab2, 'Tab 2 - Thong ke');

  const filename = `${sanitizeFileBase(baseName || overview.pageName)}-bao-cao-share.xlsx`;
  const wbArray = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbArray], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, filename);
  return filename;
}

export function exportCleanSharesCsv(dataset: AnalyticsDataset, baseName?: string): string {
  const headers = [
    'STT',
    'Tài khoản',
    'Thời gian',
    'Loại chia sẻ',
    'Tên nhóm',
    'Group ID',
    'URL chuẩn hóa',
  ];
  const rows = dataset.cleanShares.map((row, idx) => [
    idx + 1,
    row.accountName,
    row.sharedAt,
    row.shareType,
    row.groupName,
    row.groupId,
    row.shareUrl,
  ]);
  const csv = '\uFEFF' + buildDelimitedContent(headers, rows, ',');
  const filename = `${sanitizeFileBase(baseName || dataset.overview.pageName)}-chi-tiet-share.csv`;
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
  return filename;
}

export function exportDatasetJson(dataset: AnalyticsDataset, baseName?: string): string {
  const filename = `${sanitizeFileBase(baseName || dataset.overview.pageName)}-analytics.json`;
  const json = JSON.stringify(dataset, null, 2);
  triggerDownload(new Blob([json], { type: 'application/json;charset=utf-8;' }), filename);
  return filename;
}

export function buildCleanSharesTsv(dataset: AnalyticsDataset): string {
  const headers = [
    'STT',
    'Tài khoản',
    'Thời gian',
    'Loại chia sẻ',
    'Tên nhóm',
    'Group ID',
    'URL chuẩn hóa',
  ];
  const rows = dataset.cleanShares.map((row, idx) => [
    idx + 1,
    row.accountName,
    row.sharedAt,
    row.shareType,
    row.groupName,
    row.groupId,
    row.shareUrl,
  ]);
  return buildDelimitedContent(headers, rows, '\t');
}

export async function readUploadedFileToTextOrRows(file: File): Promise<{
  kind: 'text' | 'tabular';
  text?: string;
  rows?: Array<Record<string, unknown>>;
}> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    return { kind: 'tabular', rows };
  }
  const text = await file.text();
  return { kind: 'text', text };
}
