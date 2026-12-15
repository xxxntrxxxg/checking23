export interface EncryptedPayloadEnvelope {
  encryptedKey: string;
  iv: string;
  ciphertext: string;
}

// Chuyển PEM Public Key sang dạng CryptoKey
async function importServerPublicKey(pem: string): Promise<CryptoKey> {
  const cleanPem = pem
    .replace('-----BEGIN PUBLIC KEY-----', '')
    .replace('-----END PUBLIC KEY-----', '')
    .replace(/\s+/g, '');
  const binaryDer = Uint8Array.from(atob(cleanPem), (c) => c.charCodeAt(0));

  return window.crypto.subtle.importKey(
    'spki',
    binaryDer.buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
}

function toBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function fetchServerPublicKey(): Promise<string> {
  const res = await fetch('/api/crypto/public-key', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Không thể lấy khóa mã hóa công khai từ máy chủ.');
  }
  const data = (await res.json()) as { publicKey?: string };
  if (!data.publicKey) {
    throw new Error('Phản hồi khóa công khai không hợp lệ.');
  }
  return data.publicKey;
}

/**
 * Mã hóa đầu cuối dữ liệu nhạy cảm (cookies, link) trước khi gửi lên Backend
 */
export async function encryptSensitivePayload(
  dataObject: Record<string, unknown>,
  serverPublicKeyPem: string
): Promise<EncryptedPayloadEnvelope> {
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(dataObject));

  // 1. Tạo khóa AES-256-GCM ngẫu nhiên dùng 1 lần cho request này
  const aesKey = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt']
  );
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  // 2. Mã hóa dữ liệu bằng AES-GCM
  const encryptedData = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    plaintext
  );

  // 3. Mã hóa khóa AES bằng RSA Public Key của server
  const rawAesKey = await window.crypto.subtle.exportKey('raw', aesKey);
  const rsaPublicKey = await importServerPublicKey(serverPublicKeyPem);
  const encryptedKey = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    rsaPublicKey,
    rawAesKey
  );

  return {
    encryptedKey: toBase64(encryptedKey),
    iv: toBase64(iv),
    ciphertext: toBase64(encryptedData),
  };
}
