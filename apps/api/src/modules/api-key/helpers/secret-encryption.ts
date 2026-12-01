import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

export interface EncryptedSecret {
  ciphertext: string;
  iv: string;
  authTag: string;
}

export function loadMasterKey(rawBase64: string): Buffer {
  if (!rawBase64) {
    throw new Error('API_KEY_MASTER_KEY is required');
  }

  const key = Buffer.from(rawBase64, 'base64');

  if (key.length !== KEY_LENGTH) {
    throw new Error(`API_KEY_MASTER_KEY must decode to ${KEY_LENGTH} bytes (got ${key.length}). Generate via: openssl rand -base64 32`);
  }

  return key;
}

export function encryptSecret(plain: string, masterKey: Buffer): EncryptedSecret {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, masterKey, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

export function decryptSecret(payload: EncryptedSecret, masterKey: Buffer): string {
  const iv = Buffer.from(payload.iv, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, masterKey, iv);
  decipher.setAuthTag(Buffer.from(payload.authTag, 'base64'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(payload.ciphertext, 'base64')), decipher.final()]);

  return decrypted.toString('utf8');
}
