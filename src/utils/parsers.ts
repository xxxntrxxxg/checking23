import type { RawShareItem, SharePostMeta } from './shareAnalytics';

export interface ParsedInputResult {
  meta?: Partial<SharePostMeta>;
  shares: RawShareItem[];
  format: 'json' | 'csv' | 'tsv' | 'lines';
  error?: string;
}

const HEADER_ALIASES: Record<keyof RawShareItem, string[]> = {
  accountName: [
    'accountname',
    'account_name',
    'account',
    'tài khoản',
    'tai khoan',
    'tên tài khoản',
    'ten tai khoan',
    'người chia sẻ',
    'nguoi chia se',
    'user',
    'username',
    'name',
    'tên',
  ],
  sharedAt: [
    'sharedat',
    'shared_at',
    'time',
    'timestamp',
    'date',
    'thời gian',
    'thoi gian',
    'ngày chia sẻ',
    'ngay chia se',
  ],
  shareUrl: [
    'shareurl',
    'share_url',
    'url',
    'link',
    'liên kết',
    'lien ket',
    'link share',
    'url share',
    'permalink',
  ],
  groupName: [
    'groupname',
    'group_name',
    'group',
    'nhóm',
    'nhom',
    'tên nhóm',
    'ten nhom',
  ],
};

function normalizeHeaderKey(header: string): string {
  return header.replace(/^\uFEFF/, '').trim().toLowerCase();
}

function mapHeaderToField(header: string): keyof RawShareItem | null {
  const normalized = normalizeHeaderKey(header);
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<
    [keyof RawShareItem, string[]]
  >) {
    if (aliases.includes(normalized)) {
      return field;
    }
  }
  return null;
}

/**
 * Tách một dòng CSV hỗ trợ dấu ngoặc kép thoát ký tự
 */
export function parseDelimitedLine(line: string, delimiter: ',' | '\t' | ';'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function coerceObjectToShare(obj: Record<string, unknown>): RawShareItem {
  const result: RawShareItem = {};
  for (const [rawKey, value] of Object.entries(obj)) {
    const mapped = mapHeaderToField(rawKey);
    if (mapped && value !== undefined && value !== null) {
      result[mapped] = String(value);
    }
  }
  return result;
}

/**
 * Chuyển đổi mảng dòng bảng (từ file Excel hoặc CSV) thành RawShareItem[]
 */
export function parseTabularRows(rows: Array<Record<string, unknown>>): RawShareItem[] {
  return rows
    .map((row) => coerceObjectToShare(row))
    .filter((item) => Boolean(item.shareUrl || item.accountName || item.groupName));
}

/**
 * Phân tích dữ liệu thô dán vào (JSON, TSV, CSV hoặc danh sách URL thuần)
 */
export function parseRawInput(inputText: string): ParsedInputResult {
  const trimmed = inputText.trim();
  if (!trimmed) {
    return {
      shares: [],
      format: 'lines',
      error: 'Vui lòng dán dữ liệu thô (JSON, CSV, TSV hoặc danh sách URL) trước khi phân tích.',
    };
  }

  // 1. Thử phân tích JSON
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const shares = parsed
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map(coerceObjectToShare);
        if (shares.length === 0) {
          return {
            shares: [],
            format: 'json',
            error: 'Mảng JSON rỗng hoặc không chứa bản ghi share hợp lệ.',
          };
        }
        return { shares, format: 'json' };
      }

      if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        const rawList = record.rawShares ?? record.shares ?? record.data ?? record.cleanShares;
        if (!Array.isArray(rawList)) {
          return {
            shares: [],
            format: 'json',
            error: 'Đối tượng JSON cần có mảng "rawShares" hoặc "shares".',
          };
        }
        const shares = rawList
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map(coerceObjectToShare);

        const rawMeta = (record.meta ?? record.overview) as Record<string, unknown> | undefined;
        const meta: Partial<SharePostMeta> | undefined = rawMeta
          ? {
              originalUrl: typeof rawMeta.originalUrl === 'string' ? rawMeta.originalUrl : undefined,
              canonicalUrl: typeof rawMeta.canonicalUrl === 'string' ? rawMeta.canonicalUrl : undefined,
              pageName: typeof rawMeta.pageName === 'string' ? rawMeta.pageName : undefined,
              displayedShares:
                typeof rawMeta.displayedShares === 'string' || typeof rawMeta.displayedShares === 'number'
                  ? rawMeta.displayedShares
                  : undefined,
            }
          : undefined;

        if (shares.length === 0) {
          return {
            meta,
            shares: [],
            format: 'json',
            error: 'Danh sách "rawShares" trong JSON không có bản ghi nào.',
          };
        }

        return { meta, shares, format: 'json' };
      }
    } catch {
      return {
        shares: [],
        format: 'json',
        error: 'Cú pháp JSON không hợp lệ. Vui lòng kiểm tra dấu ngoặc, dấu phẩy hoặc dấu nháy kép.',
      };
    }
  }

  // 2. Phân tích theo dòng: TSV, CSV hoặc danh sách URL
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const firstLine = lines[0];
  const hasTabs = firstLine.includes('\t');
  const hasCommas = firstLine.includes(',');

  if (hasTabs || hasCommas) {
    const delimiter: '\t' | ',' = hasTabs ? '\t' : ',';
    const firstCols = parseDelimitedLine(firstLine, delimiter);
    const mappedHeaders = firstCols.map(mapHeaderToField);
    const hasRecognizedHeader = mappedHeaders.some((field) => field !== null);

    if (hasRecognizedHeader) {
      const shares: RawShareItem[] = [];
      for (let i = 1; i < lines.length; i += 1) {
        const cols = parseDelimitedLine(lines[i], delimiter);
        const item: RawShareItem = {};
        mappedHeaders.forEach((field, colIdx) => {
          if (field && cols[colIdx] !== undefined) {
            item[field] = cols[colIdx];
          }
        });
        if (item.shareUrl || item.accountName || item.groupName) {
          shares.push(item);
        }
      }

      if (shares.length === 0) {
        return {
          shares: [],
          format: hasTabs ? 'tsv' : 'csv',
          error: 'Tìm thấy dòng tiêu đề nhưng chưa có dòng dữ liệu share nào bên dưới.',
        };
      }

      return {
        shares,
        format: hasTabs ? 'tsv' : 'csv',
      };
    }

    // Không có dòng header chuẩn: nếu cột chứa URL facebook thì suy luận vị trí cột
    const urlColIdx = firstCols.findIndex((c) => /^https?:\/\//i.test(c));
    if (urlColIdx >= 0) {
      const shares: RawShareItem[] = lines.map((line) => {
        const cols = parseDelimitedLine(line, delimiter);
        return {
          accountName: urlColIdx === 0 ? '' : cols[0] || '',
          sharedAt: urlColIdx >= 2 ? cols[1] || '' : '',
          shareUrl: cols[urlColIdx] || '',
          groupName: cols[urlColIdx + 1] || '',
        };
      });
      return {
        shares,
        format: hasTabs ? 'tsv' : 'csv',
      };
    }
  }

  // 3. Danh sách URL thuần (mỗi dòng 1 link)
  const urlLines = lines.filter((line) => /^https?:\/\//i.test(line) || line.includes('facebook.com'));
  if (urlLines.length === 0) {
    return {
      shares: [],
      format: 'lines',
      error:
        'Không nhận diện được định dạng JSON, CSV/TSV hoặc đường dẫn Facebook. Hãy kiểm tra lại dữ liệu đầu vào.',
    };
  }

  return {
    shares: urlLines.map((url) => ({
      accountName: '',
      sharedAt: '',
      shareUrl: url,
      groupName: '',
    })),
    format: 'lines',
  };
}

/**
 * Tạo chuỗi CSV / TSV an toàn (có UTF-8 BOM cho CSV khi mở bằng Excel)
 */
export function buildDelimitedContent(
  headers: string[],
  rows: Array<Array<string | number>>,
  delimiter: ',' | '\t'
): string {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (delimiter === ',') {
      if (str.includes('"') || str.includes(',') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }
    return str.replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
  };

  const lines = [headers.map(escapeCell).join(delimiter)];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(delimiter));
  }
  return lines.join('\n');
}
