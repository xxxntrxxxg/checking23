export type ShareType = 'Nhóm' | 'Trang cá nhân / Trang';

export interface SharePostMeta {
  originalUrl?: string;
  canonicalUrl?: string;
  pageName?: string;
  displayedShares?: string | number;
}

export interface RawShareItem {
  accountName?: string;
  sharedAt?: string;
  shareUrl?: string;
  groupName?: string;
}

export interface CleanShareRow {
  accountName: string;
  sharedAt: string;
  shareUrl: string;
  groupName: string;
  groupId: string;
  shareType: ShareType;
}

export interface AccountStat {
  accountName: string;
  total: number;
  groupShares: number;
  profileShares: number;
}

export interface GroupStat {
  groupName: string;
  count: number;
}

export interface AnalyticsOverview {
  originalUrl: string;
  canonicalUrl: string;
  pageName: string;
  displayedShares: string | number;
  extractedCount: number;
  groupShareCount: number;
  profileShareCount: number;
  uniqueAccounts: number;
  uniqueGroups: number;
  status: string;
}

export interface AnalyticsDataset {
  overview: AnalyticsOverview;
  cleanShares: CleanShareRow[];
  accountStats: AccountStat[];
  groupStats: GroupStat[];
}

export interface DroppedShareRecord {
  rowIndex: number;
  reason: 'duplicate' | 'empty_url';
  rawUrl: string;
  normalizedUrl: string;
  accountName: string;
  sharedAt: string;
  groupName: string;
  firstSeenRowIndex?: number;
}

export interface AnalyticsDiagnostics {
  dataset: AnalyticsDataset;
  rawTotal: number;
  droppedRecords: DroppedShareRecord[];
  duplicateCount: number;
  invalidUrlCount: number;
}

export interface UrlInspectionResult {
  lineNumber: number;
  rawUrl: string;
  normalizedUrl: string;
  groupId: string | null;
  shareType: ShareType | 'Không hợp lệ';
  isDuplicate: boolean;
  firstSeenLine?: number;
}

export function safeExternalHref(rawUrl: string | null | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Chuẩn hóa URL share để lọc trùng chính xác
 */
export function normalizeShareUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl) return '';
  try {
    const url = new URL(rawUrl);
    // Giữ lại story_fbid nếu là permalink.php
    if (url.pathname.includes('permalink.php')) {
      const storyId = url.searchParams.get('story_fbid');
      const id = url.searchParams.get('id');
      return `https://www.facebook.com/permalink.php?story_fbid=${storyId || ''}&id=${id || ''}`;
    }
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return rawUrl.trim();
  }
}

/**
 * Tách Group ID từ URL để gom nhóm chính xác ngay cả khi tên nhóm khác hoa/thường
 */
export function extractGroupId(shareUrl: string): string | null {
  if (!shareUrl) return null;
  const match = shareUrl.match(/facebook\.com\/groups\/([^/?#]+)/i);
  return match ? match[1] : null;
}

/**
 * Xử lý danh sách thô -> Dữ liệu Tab 1 & Tab 2 chuẩn mẫu
 */
export function buildAnalyticsDataset(
  meta: SharePostMeta = {},
  rawShares: RawShareItem[] = []
): AnalyticsDataset {
  const seenUrls = new Set<string>();
  const cleanShares: CleanShareRow[] = [];

  for (const item of rawShares) {
    const cleanUrl = normalizeShareUrl(item.shareUrl);
    if (!cleanUrl || seenUrls.has(cleanUrl)) continue;
    seenUrls.add(cleanUrl);

    const groupId = extractGroupId(cleanUrl);
    const isGroup = Boolean(groupId || (item.groupName && item.groupName.trim()));

    cleanShares.push({
      accountName: (item.accountName || 'Không rõ').trim() || 'Không rõ',
      sharedAt: (item.sharedAt || '').trim(),
      shareUrl: cleanUrl,
      groupName: isGroup ? (item.groupName || `Group ${groupId}`).trim() : '',
      groupId: groupId || '',
      shareType: isGroup ? 'Nhóm' : 'Trang cá nhân / Trang',
    });
  }

  // Phân nhóm theo Tài khoản
  const accountMap = new Map<string, AccountStat>();
  // Phân nhóm theo Nhóm (dùng groupId làm key ưu tiên, fallback sang tên viết thường)
  const groupMap = new Map<string, GroupStat>();

  let groupShareCount = 0;
  let profileShareCount = 0;

  for (const row of cleanShares) {
    // 1. Tổng hợp tài khoản
    if (!accountMap.has(row.accountName)) {
      accountMap.set(row.accountName, {
        accountName: row.accountName,
        total: 0,
        groupShares: 0,
        profileShares: 0,
      });
    }
    const acc = accountMap.get(row.accountName)!;
    acc.total += 1;

    if (row.shareType === 'Nhóm') {
      acc.groupShares += 1;
      groupShareCount += 1;

      // 2. Tổng hợp nhóm
      const groupKey = row.groupId || row.groupName.toLowerCase();
      if (!groupMap.has(groupKey)) {
        groupMap.set(groupKey, {
          groupName: row.groupName,
          count: 0,
        });
      }
      groupMap.get(groupKey)!.count += 1;
    } else {
      acc.profileShares += 1;
      profileShareCount += 1;
    }
  }

  const accountStats = Array.from(accountMap.values()).sort((a, b) => b.total - a.total);
  const groupStats = Array.from(groupMap.values()).sort((a, b) => b.count - a.count);

  const overview: AnalyticsOverview = {
    originalUrl: meta.originalUrl || '',
    canonicalUrl: meta.canonicalUrl || meta.originalUrl || '',
    pageName: meta.pageName || '',
    displayedShares:
      meta.displayedShares !== undefined && String(meta.displayedShares).trim() !== ''
        ? meta.displayedShares
        : 'Không xác định',
    extractedCount: cleanShares.length,
    groupShareCount,
    profileShareCount,
    uniqueAccounts: accountStats.length,
    uniqueGroups: groupStats.length,
    status: `Hoàn tất trích xuất (${cleanShares.length} lượt công khai đã lọc trùng)`,
  };

  return { overview, cleanShares, accountStats, groupStats };
}

/**
 * Chạy buildAnalyticsDataset kèm nhật ký bản ghi trùng / thiếu URL để đối chiếu minh bạch
 */
export function analyzeRawSharesWithDiagnostics(
  meta: SharePostMeta = {},
  rawShares: RawShareItem[] = []
): AnalyticsDiagnostics {
  const dataset = buildAnalyticsDataset(meta, rawShares);
  const firstSeenByUrl = new Map<string, number>();
  const droppedRecords: DroppedShareRecord[] = [];
  let duplicateCount = 0;
  let invalidUrlCount = 0;

  rawShares.forEach((item, index) => {
    const rawUrl = item.shareUrl ?? '';
    const normalizedUrl = normalizeShareUrl(rawUrl);
    const rowNumber = index + 1;

    if (!normalizedUrl) {
      invalidUrlCount += 1;
      droppedRecords.push({
        rowIndex: rowNumber,
        reason: 'empty_url',
        rawUrl,
        normalizedUrl: '',
        accountName: (item.accountName || 'Không rõ').trim() || 'Không rõ',
        sharedAt: (item.sharedAt || '').trim(),
        groupName: (item.groupName || '').trim(),
      });
      return;
    }

    if (firstSeenByUrl.has(normalizedUrl)) {
      duplicateCount += 1;
      droppedRecords.push({
        rowIndex: rowNumber,
        reason: 'duplicate',
        rawUrl,
        normalizedUrl,
        accountName: (item.accountName || 'Không rõ').trim() || 'Không rõ',
        sharedAt: (item.sharedAt || '').trim(),
        groupName: (item.groupName || '').trim(),
        firstSeenRowIndex: firstSeenByUrl.get(normalizedUrl),
      });
      return;
    }

    firstSeenByUrl.set(normalizedUrl, rowNumber);
  });

  return {
    dataset,
    rawTotal: rawShares.length,
    droppedRecords,
    duplicateCount,
    invalidUrlCount,
  };
}

/**
 * Kiểm thử hàng loạt URL qua normalizeShareUrl & extractGroupId
 */
export function inspectBulkUrls(rawLinesText: string): UrlInspectionResult[] {
  const lines = rawLinesText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const firstSeen = new Map<string, number>();

  return lines.map((rawUrl, index) => {
    const lineNumber = index + 1;
    const normalizedUrl = normalizeShareUrl(rawUrl);
    if (!normalizedUrl) {
      return {
        lineNumber,
        rawUrl,
        normalizedUrl: '',
        groupId: null,
        shareType: 'Không hợp lệ',
        isDuplicate: false,
      };
    }

    const groupId = extractGroupId(normalizedUrl);
    const isDuplicate = firstSeen.has(normalizedUrl);
    const firstSeenLine = isDuplicate ? firstSeen.get(normalizedUrl) : undefined;
    if (!isDuplicate) {
      firstSeen.set(normalizedUrl, lineNumber);
    }

    return {
      lineNumber,
      rawUrl,
      normalizedUrl,
      groupId,
      shareType: groupId ? 'Nhóm' : 'Trang cá nhân / Trang',
      isDuplicate,
      firstSeenLine,
    };
  });
}
