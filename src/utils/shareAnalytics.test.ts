import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeShareUrl,
  extractGroupId,
  buildAnalyticsDataset,
  analyzeRawSharesWithDiagnostics,
  inspectBulkUrls,
} from './shareAnalytics';

test('normalizeShareUrl preserves story_fbid and id for permalink.php and drops tracking params', () => {
  const raw1 =
    'https://www.facebook.com/permalink.php?story_fbid=12345&id=99999&__cft__[0]=abc&fbclid=xyz';
  const raw2 = 'https://m.facebook.com/permalink.php?id=99999&story_fbid=12345&mibextid=foo';
  assert.equal(
    normalizeShareUrl(raw1),
    'https://www.facebook.com/permalink.php?story_fbid=12345&id=99999'
  );
  assert.equal(normalizeShareUrl(raw1), normalizeShareUrl(raw2));
});

test('normalizeShareUrl strips query strings, hashes, and trailing slashes on standard URLs', () => {
  assert.equal(
    normalizeShareUrl('https://www.facebook.com/groups/123456/posts/7890///?ref=share#top'),
    'https://www.facebook.com/groups/123456/posts/7890'
  );
  assert.equal(normalizeShareUrl(''), '');
  assert.equal(normalizeShareUrl('  not-a-url  '), 'not-a-url');
});

test('extractGroupId extracts numeric and slug group IDs case-insensitively', () => {
  assert.equal(
    extractGroupId('https://www.facebook.com/groups/384920184729104/posts/992817263541'),
    '384920184729104'
  );
  assert.equal(
    extractGroupId('https://www.FACEBOOK.com/GROUPS/reviewthoitranghn/permalink/112233'),
    'reviewthoitranghn'
  );
  assert.equal(
    extractGroupId('https://www.facebook.com/permalink.php?story_fbid=1&id=2'),
    null
  );
});

test('buildAnalyticsDataset deduplicates normalized URLs and groups by groupId regardless of groupName casing', () => {
  const rawShares = [
    {
      accountName: 'Nguyễn Minh Anh',
      sharedAt: '10:00',
      shareUrl: 'https://www.facebook.com/groups/111222/posts/1/?fbclid=aaa',
      groupName: 'Nhóm Thời Trang',
    },
    // Duplicate of first URL with different tracking params
    {
      accountName: 'Nguyễn Minh Anh',
      sharedAt: '10:01',
      shareUrl: 'https://www.facebook.com/groups/111222/posts/1?ref=share',
      groupName: 'nhóm thời trang',
    },
    // Different post in same groupId with uppercase groupName
    {
      accountName: 'Trần Quốc Bảo',
      sharedAt: '10:05',
      shareUrl: 'https://www.facebook.com/groups/111222/posts/2/',
      groupName: 'NHÓM THỜI TRANG',
    },
    // Group URL with empty groupName -> falls back to Group <groupId>
    {
      accountName: 'Trần Quốc Bảo',
      sharedAt: '10:06',
      shareUrl: 'https://www.facebook.com/groups/999888/posts/3/',
      groupName: '',
    },
    // Profile share via permalink.php
    {
      accountName: 'Lê Thảo Vy',
      sharedAt: '10:10',
      shareUrl: 'https://www.facebook.com/permalink.php?story_fbid=555&id=777&fbclid=1',
      groupName: '',
    },
    // Empty URL should be skipped
    {
      accountName: 'Bỏ qua',
      sharedAt: '10:11',
      shareUrl: '',
      groupName: '',
    },
  ];

  const result = buildAnalyticsDataset(
    {
      originalUrl: 'https://www.facebook.com/page/posts/1',
      pageName: 'Demo Page',
      displayedShares: '10',
    },
    rawShares
  );

  assert.equal(result.cleanShares.length, 4);
  assert.equal(result.overview.extractedCount, 4);
  assert.equal(result.overview.groupShareCount, 3);
  assert.equal(result.overview.profileShareCount, 1);
  assert.equal(result.overview.uniqueAccounts, 3);
  assert.equal(result.overview.uniqueGroups, 2);
  assert.equal(
    result.overview.status,
    'Hoàn tất trích xuất (4 lượt công khai đã lọc trùng)'
  );

  // Account stats sorted descending by total
  assert.equal(result.accountStats[0].accountName, 'Trần Quốc Bảo');
  assert.equal(result.accountStats[0].total, 2);
  assert.equal(result.accountStats[0].groupShares, 2);
  assert.equal(result.accountStats[0].profileShares, 0);

  // Group stats merged by groupId (111222 has count 2)
  assert.equal(result.groupStats[0].groupName, 'Nhóm Thời Trang');
  assert.equal(result.groupStats[0].count, 2);
  assert.equal(result.groupStats[1].groupName, 'Group 999888');
  assert.equal(result.groupStats[1].count, 1);
});

test('analyzeRawSharesWithDiagnostics reports duplicate and empty_url dropped records accurately', () => {
  const diag = analyzeRawSharesWithDiagnostics({}, [
    { accountName: 'A', shareUrl: 'https://www.facebook.com/groups/10/posts/1/?a=1' },
    { accountName: 'A', shareUrl: 'https://www.facebook.com/groups/10/posts/1?b=2' },
    { accountName: 'B', shareUrl: '' },
  ]);

  assert.equal(diag.rawTotal, 3);
  assert.equal(diag.dataset.cleanShares.length, 1);
  assert.equal(diag.duplicateCount, 1);
  assert.equal(diag.invalidUrlCount, 1);
  assert.equal(diag.droppedRecords[0].reason, 'duplicate');
  assert.equal(diag.droppedRecords[0].firstSeenRowIndex, 1);
  assert.equal(diag.droppedRecords[1].reason, 'empty_url');
});

test('inspectBulkUrls flags duplicates and extracts group IDs across lines', () => {
  const output = inspectBulkUrls(
    [
      'https://www.facebook.com/groups/abc/posts/1/?ref=1',
      'https://www.facebook.com/groups/abc/posts/1?ref=2',
      'https://www.facebook.com/user/posts/2/',
    ].join('\n')
  );

  assert.equal(output.length, 3);
  assert.equal(output[0].groupId, 'abc');
  assert.equal(output[0].isDuplicate, false);
  assert.equal(output[1].isDuplicate, true);
  assert.equal(output[1].firstSeenLine, 1);
  assert.equal(output[2].shareType, 'Trang cá nhân / Trang');
});
