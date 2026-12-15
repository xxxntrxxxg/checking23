import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { getPublicKeyPem, decryptSensitivePayload, isEncryptedEnvelope } from './crypto';
import {
  validateFacebookTargetUrl,
  sanitizeFacebookCookies,
  wipeCookiesInPlace,
} from './security';
import { buildGoogleSheetsBatchPayload } from './sheets';
import { buildAnalyticsDataset } from '../src/utils/shareAnalytics';

test('RSA-OAEP + AES-256-GCM payload round-trip decrypts accurately', () => {
  const pem = getPublicKeyPem();
  assert.ok(pem.includes('BEGIN PUBLIC KEY'));

  const original = {
    url: 'https://www.facebook.com/share/r/123456/',
    maxShares: 200,
    cookies: [{ name: 'c_user', value: '100012345', domain: '.facebook.com' }],
  };

  // Simulate client-side WebCrypto AES-256-GCM + RSA-OAEP encryption
  const aesKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const encryptedBody = Buffer.concat([
    cipher.update(JSON.stringify(original), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  const ciphertext = Buffer.concat([encryptedBody, authTag]).toString('base64');

  const encryptedKey = crypto
    .publicEncrypt(
      {
        key: pem,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
      },
      aesKey
    )
    .toString('base64');

  const envelope = {
    encryptedKey,
    iv: iv.toString('base64'),
    ciphertext,
  };

  assert.equal(isEncryptedEnvelope(envelope), true);
  const decrypted = decryptSensitivePayload<typeof original>(envelope);
  assert.deepEqual(decrypted, original);
});

test('validateFacebookTargetUrl allows Facebook hosts and blocks SSRF targets', () => {
  assert.equal(
    validateFacebookTargetUrl('https://www.facebook.com/share/r/abc123/').valid,
    true
  );
  assert.equal(validateFacebookTargetUrl('https://fb.watch/xyz/').valid, true);
  assert.equal(validateFacebookTargetUrl('http://127.0.0.1:3000/secret').valid, false);
  assert.equal(validateFacebookTargetUrl('http://169.254.169.254/latest/meta-data/').valid, false);
  assert.equal(validateFacebookTargetUrl('https://evil.example.com/facebook.com').valid, false);
  assert.equal(validateFacebookTargetUrl('javascript:alert(1)').valid, false);
});

test('sanitizeFacebookCookies filters non-Facebook domains and wipeCookiesInPlace clears memory', () => {
  const sanitized = sanitizeFacebookCookies([
    { name: 'c_user', value: '123', domain: '.facebook.com' },
    { name: 'xs', value: 'secret_val', domain: 'facebook.com', sameSite: 'no_restriction' },
    { name: 'evil', value: 'stolen', domain: '.evil.com' },
  ]);
  assert.equal(sanitized.length, 2);
  assert.equal(sanitized[1].sameSite, 'None');

  const firstRef = sanitized[0];
  wipeCookiesInPlace(sanitized);
  assert.equal(sanitized.length, 0);
  assert.equal(firstRef.value, '');
  assert.equal(firstRef.name, '');
});

test('buildGoogleSheetsBatchPayload formats Tab 1 (A:F) and Tab 2 (A1:B11 + A13:E & G13:I)', () => {
  const dataset = buildAnalyticsDataset(
    {
      originalUrl: 'https://www.facebook.com/page/posts/1',
      pageName: 'Studio A',
      displayedShares: '10',
    },
    [
      {
        accountName: 'An',
        sharedAt: '10:00',
        shareUrl: 'https://www.facebook.com/groups/55/posts/1/',
        groupName: 'Hội A',
      },
      {
        accountName: 'Bình',
        sharedAt: '10:05',
        shareUrl: 'https://www.facebook.com/binh/posts/2/',
        groupName: '',
      },
    ]
  );

  const { shareRows, statsRows } = buildGoogleSheetsBatchPayload(dataset);
  assert.equal(shareRows[0].length, 6);
  assert.equal(shareRows.length, 3); // header + 2 rows
  assert.equal(statsRows[0][0], 'TỔNG QUAN DỮ LIỆU CHIA SẺ FACEBOOK');
  assert.equal(statsRows[12][0], 'STT');
  assert.equal(statsRows[12][6], 'STT'); // Column G header for groups
  assert.equal(statsRows[13][1], 'An');
  assert.equal(statsRows[13][7], 'Hội A');
});
