import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  encryptSecret,
  decryptSecret,
  isEncrypted,
  setupMasterPassword,
  verifyMasterPassword,
  hasMasterPasswordConfigured,
  getSessionPassword,
  clearSessionPassword,
} from '../src/lib/cryptoStorage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('cryptoStorage (AES-GCM + PBKDF2)', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', {
      crypto: globalThis.crypto,
      btoa: (str: string) => Buffer.from(str, 'binary').toString('base64'),
      atob: (b64: string) => Buffer.from(b64, 'base64').toString('binary'),
    });
    clearSessionPassword();
  });

  it('criptografa e descriptografa segredos com AES-GCM 256 bits e rejeita senha errada', async () => {
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const secret = 'binance-api-secret-xyz-123';
    const encrypted = await encryptSecret(secret, 'SenhaForte@2026', salt);

    expect(encrypted).not.toContain(secret);
    expect(isEncrypted(encrypted)).toBe(true);

    const decrypted = await decryptSecret(encrypted, 'SenhaForte@2026');
    expect(decrypted).toBe(secret);

    await expect(decryptSecret(encrypted, 'SenhaErrada')).rejects.toThrow();
  });

  it('configura e verifica Senha Mestre com verificador persistido', async () => {
    expect(hasMasterPasswordConfigured()).toBe(false);
    await setupMasterPassword('MinhaSenhaMestre#99');

    expect(hasMasterPasswordConfigured()).toBe(true);
    expect(getSessionPassword()).toBe('MinhaSenhaMestre#99');
    expect(await verifyMasterPassword('MinhaSenhaMestre#99')).toBe(true);
    expect(await verifyMasterPassword('OutraSenha')).toBe(false);
  });
});
