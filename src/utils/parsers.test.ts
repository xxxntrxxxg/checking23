import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRawInput, buildDelimitedContent } from './parsers';

test('parseRawInput parses JSON payload with meta and rawShares', () => {
  const input = JSON.stringify({
    meta: {
      pageName: 'Shop A',
      originalUrl: 'https://www.facebook.com/shopa/posts/1',
      displayedShares: '25',
    },
    rawShares: [
      {
        accountName: 'Minh',
        sharedAt: '14/12/2026',
        shareUrl: 'https://www.facebook.com/groups/555/posts/1/',
        groupName: 'Chợ Tốt',
      },
    ],
  });

  const parsed = parseRawInput(input);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.format, 'json');
  assert.equal(parsed.meta?.pageName, 'Shop A');
  assert.equal(parsed.shares.length, 1);
  assert.equal(parsed.shares[0].groupName, 'Chợ Tốt');
});

test('parseRawInput parses CSV with Vietnamese headers', () => {
  const csv = [
    'Tài khoản,Thời gian,URL,Nhóm',
    'Nguyễn An,10:00,https://www.facebook.com/groups/123/posts/9/,"Hội Săn Sale, Hà Nội"',
    'Lê Bình,10:05,https://www.facebook.com/lebinh/posts/2/,',
  ].join('\n');

  const parsed = parseRawInput(csv);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.format, 'csv');
  assert.equal(parsed.shares.length, 2);
  assert.equal(parsed.shares[0].groupName, 'Hội Săn Sale, Hà Nội');
  assert.equal(parsed.shares[1].accountName, 'Lê Bình');
});

test('parseRawInput rejects empty or malformed input with explicit error', () => {
  const emptyResult = parseRawInput('   ');
  assert.ok(emptyResult.error);
  assert.equal(emptyResult.shares.length, 0);

  const badJson = parseRawInput('[{ broken json');
  assert.ok(badJson.error);
  assert.equal(badJson.shares.length, 0);
});

test('buildDelimitedContent escapes commas and quotes in CSV', () => {
  const csv = buildDelimitedContent(
    ['Tên', 'Nhóm'],
    [['An', 'Hội "Sale", HN']],
    ','
  );
  assert.equal(csv, 'Tên,Nhóm\nAn,"Hội ""Sale"", HN"');
});
