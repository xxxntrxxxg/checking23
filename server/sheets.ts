import { google } from 'googleapis';
import type { AnalyticsDataset } from '../src/utils/shareAnalytics';

export interface GoogleSheetsExportParams {
  accessToken: string;
  title?: string;
  dataset: AnalyticsDataset;
  existingSpreadsheetId?: string | null;
}

export interface GoogleSheetsExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
}

/**
 * Chuẩn bị dữ liệu đúng cấu trúc 2 tab:
 * - Tab 1: "Danh sách chia sẻ" (A:F)
 * - Tab 2: "Thống kê" (A1:B11 tổng quan + A13:E tài khoản + G13:I nhóm)
 */
export function buildGoogleSheetsBatchPayload(dataset: AnalyticsDataset): {
  shareRows: Array<Array<string | number>>;
  statsRows: Array<Array<string | number>>;
} {
  const shareRows: Array<Array<string | number>> = [
    [
      'STT',
      'Tên tài khoản',
      'Thời gian share',
      'Link share',
      'Tên nhóm share lên',
      'Loại chia sẻ',
    ],
    ...dataset.cleanShares.map((item, idx) => [
      idx + 1,
      item.accountName,
      item.sharedAt,
      item.shareUrl,
      item.groupName,
      item.shareType,
    ]),
  ];

  const ov = dataset.overview;
  const overviewRows: Array<Array<string | number>> = [
    ['TỔNG QUAN DỮ LIỆU CHIA SẺ FACEBOOK', ''],
    ['Link gốc', ov.originalUrl],
    ['Link Reel / Bài viết', ov.canonicalUrl],
    ['Trang đăng bài', ov.pageName],
    ['Tổng lượt chia sẻ hiển thị trên Facebook', ov.displayedShares],
    ['Số lượt chia sẻ công khai đã trích xuất (đã lọc trùng)', ov.extractedCount],
    ['Share vào nhóm', ov.groupShareCount],
    ['Share lên trang cá nhân / trang', ov.profileShareCount],
    ['Số tài khoản chia sẻ (duy nhất)', ov.uniqueAccounts],
    ['Số nhóm được share lên (duy nhất)', ov.uniqueGroups],
    ['Trạng thái', ov.status],
    [],
  ];

  const maxStatsRows = Math.max(dataset.accountStats.length, dataset.groupStats.length);
  const groupedHeader: Array<string | number> = [
    'STT',
    'Tên tài khoản',
    'Tổng lượt share',
    'Share vào nhóm',
    'Share trang cá nhân',
    '',
    'STT',
    'Tên nhóm share lên',
    'Số lượt share',
  ];

  const groupedRows: Array<Array<string | number>> = [groupedHeader];
  for (let i = 0; i < maxStatsRows; i += 1) {
    const acc = dataset.accountStats[i];
    const grp = dataset.groupStats[i];

    groupedRows.push([
      acc ? i + 1 : '',
      acc ? acc.accountName : '',
      acc ? acc.total : '',
      acc ? acc.groupShares : '',
      acc ? acc.profileShares : '',
      '',
      grp ? i + 1 : '',
      grp ? grp.groupName : '',
      grp ? grp.count : '',
    ]);
  }

  return {
    shareRows,
    statsRows: [...overviewRows, ...groupedRows],
  };
}

/**
 * Tạo mới hoặc ghi đè Google Sheet bằng access token người dùng (Bearer client-side OAuth)
 */
export async function exportToGoogleSheets({
  accessToken,
  title,
  dataset,
  existingSpreadsheetId = null,
}: GoogleSheetsExportParams): Promise<GoogleSheetsExportResult> {
  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: accessToken });

  const sheets = google.sheets({ version: 'v4', auth: oauth2Client });
  let spreadsheetId = existingSpreadsheetId ? existingSpreadsheetId.trim() : null;

  // 1. Tạo file mới nếu chưa có ID
  if (!spreadsheetId) {
    const created = await sheets.spreadsheets.create({
      requestBody: {
        properties: {
          title:
            title?.trim() ||
            `Tổng hợp lượt chia sẻ Facebook - ${dataset.overview.pageName || 'Report'}`,
        },
        sheets: [
          { properties: { title: 'Danh sách chia sẻ' } },
          { properties: { title: 'Thống kê' } },
        ],
      },
    });
    spreadsheetId = created.data.spreadsheetId || null;
  } else {
    // Đảm bảo 2 tab đích tồn tại khi ghi đè file có sẵn
    const existingMeta = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: 'sheets.properties.title',
    });
    const existingTitles = new Set(
      (existingMeta.data.sheets || [])
        .map((s) => s.properties?.title)
        .filter((t): t is string => Boolean(t))
    );
    const missingRequests = ['Danh sách chia sẻ', 'Thống kê']
      .filter((tabTitle) => !existingTitles.has(tabTitle))
      .map((tabTitle) => ({
        addSheet: { properties: { title: tabTitle } },
      }));

    if (missingRequests.length > 0) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests: missingRequests },
      });
    }
  }

  if (!spreadsheetId) {
    throw new Error('Không nhận được Spreadsheet ID từ Google Sheets API.');
  }

  // 2. Chuẩn bị dữ liệu 2 tab
  const { shareRows, statsRows } = buildGoogleSheetsBatchPayload(dataset);

  // 3. Xóa dữ liệu cũ nếu ghi đè, sau đó ghi song song lên 2 tab
  if (existingSpreadsheetId) {
    await sheets.spreadsheets.values.batchClear({
      spreadsheetId,
      requestBody: {
        ranges: ["'Danh sách chia sẻ'!A:F", "'Thống kê'!A:I"],
      },
    });
  }

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: [
        { range: "'Danh sách chia sẻ'!A1", values: shareRows },
        { range: "'Thống kê'!A1", values: statsRows },
      ],
    },
  });

  return {
    spreadsheetId,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}
