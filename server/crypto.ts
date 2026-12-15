import crypto from 'node:crypto';

export interface EncryptedEnvelope {
  encryptedKey: string;
  iv: string;
  ciphertext: string;
}

// Sinh cặp khóa RSA-2048 ephemeral trên RAM (xoay vòng mỗi lần khởi động lại)
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

export function getPublicKeyPem(): string {
  return publicKey;
}

export function isEncryptedEnvelope(body: unknown): body is EncryptedEnvelope {
  if (!body || typeof body !== 'object') return false;
  const candidate = body as Record<string, unknown>;
  return (
    typeof candidate.encryptedKey === 'string' &&
    typeof candidate.iv === 'string' &&
    typeof candidate.ciphertext === 'string' &&
    candidate.encryptedKey.length > 0 &&
    candidate.iv.length > 0 &&
    candidate.ciphertext.length > 0
  );
}

/**
 * Giải mã payload AES-256-GCM + RSA-OAEP
 */
export function decryptSensitivePayload<T = Record<string, unknown>>({
  encryptedKey,
  iv,
  ciphertext,
}: EncryptedEnvelope): T {
  const encryptedKeyBuf = Buffer.from(encryptedKey, 'base64');
  const ivBuf = Buffer.from(iv, 'base64');
  const cipherBuf = Buffer.from(ciphertext, 'base64');

  if (ivBuf.length !== 12) {
    throw new Error('IV AES-GCM không hợp lệ (cần đúng 12 bytes).');
  }
  if (cipherBuf.length < 17) {
    throw new Error('Ciphertext không hợp lệ.');
  }

  // 1. Giải mã khóa AES dùng 1 lần
  const aesKeyBuf = crypto.privateDecrypt(
    {
      key: privateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    encryptedKeyBuf
  );

  try {
    // 2. Tách AuthTag (16 bytes cuối của Web Crypto AES-GCM)
    const authTag = cipherBuf.subarray(cipherBuf.length - 16);
    const actualCipher = cipherBuf.subarray(0, cipherBuf.length - 16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKeyBuf, ivBuf);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(actualCipher), decipher.final()]);
    try {
      return JSON.parse(decrypted.toString('utf8')) as T;
    } finally {
      // Xóa sạch buffer plaintext ngay lập tức
      decrypted.fill(0);
    }
  } finally {
    // Xóa sạch khóa AES khỏi RAM
    aesKeyBuf.fill(0);
  }
}
