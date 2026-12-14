import { Instituicao, BrokerAccount } from '../types';

/**
 * Módulo de Criptografia Segura com Web Crypto API (crypto.subtle)
 * Padrão: PBKDF2 (SHA-256, 310.000 iterações) + AES-GCM 256 bits
 */

export const SALT_STORAGE_KEY = '@kryp-terminal:vault_salt';
export const MASTER_FLAG_KEY = '@kryp-terminal:has_master_password';
export const VERIFIER_KEY = '@kryp-terminal:password_verifier';
const VERIFIER_PLAINTEXT = 'KRYP_TERMINAL_VAULT_OK';

// Armazenamento volátil da sessão em memória (nunca persiste em localStorage)
let sessionMasterPassword: string | null = null;

const getCrypto = (): Crypto => {
  if (typeof window !== 'undefined' && window.crypto) {
    return window.crypto;
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API não disponível no ambiente atual.');
};

/**
 * Converte Uint8Array para string Base64
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

/**
 * Converte string Base64 para Uint8Array
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Verifica se um texto já está no formato JSON criptografado { v: 1, salt, iv, data }
 */
export function isEncrypted(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return false;
  try {
    const parsed = JSON.parse(trimmed);
    return (
      parsed &&
      parsed.v === 1 &&
      typeof parsed.salt === 'string' &&
      typeof parsed.iv === 'string' &&
      typeof parsed.data === 'string'
    );
  } catch {
    return false;
  }
}

/**
 * Obtém ou inicializa o Salt único do usuário para derivação de chave.
 * O salt é gerado uma única vez e reutilizado para todas as credenciais do usuário.
 */
export function getMasterSalt(): Uint8Array {
  if (typeof window === 'undefined') {
    return new Uint8Array(16);
  }

  // 1. Tenta carregar o salt salvo
  const saved = localStorage.getItem(SALT_STORAGE_KEY);
  if (saved) {
    try {
      const bytes = base64ToUint8Array(saved);
      if (bytes.length >= 16) return bytes;
    } catch {
      // Falha ao decodificar, prossegue para gerar novo
    }
  }

  // 2. Se houver alguma credencial já criptografada, recupera o salt dela
  try {
    const instRaw = localStorage.getItem('@kryp-terminal:institutions');
    if (instRaw) {
      const insts: Instituicao[] = JSON.parse(instRaw);
      for (const inst of insts) {
        if (inst.api_key && isEncrypted(inst.api_key)) {
          const parsed = JSON.parse(inst.api_key);
          const bytes = base64ToUint8Array(parsed.salt);
          localStorage.setItem(SALT_STORAGE_KEY, parsed.salt);
          return bytes;
        }
      }
    }
  } catch {
    // Prossegue
  }

  // 3. Gera novo salt criptograficamente aleatório de 16 bytes
  const crypto = getCrypto();
  const newSalt = crypto.getRandomValues(new Uint8Array(16));
  const b64 = uint8ArrayToBase64(newSalt);
  localStorage.setItem(SALT_STORAGE_KEY, b64);
  return newSalt;
}

/**
 * 1. Deriva CryptoKey AES-GCM 256 bits a partir da senha mestre via PBKDF2 (SHA-256, 310.000 iterações)
 */
export async function deriveKey(masterPassword: string, salt: Uint8Array): Promise<CryptoKey> {
  const crypto = getCrypto();
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(masterPassword),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 310000,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * 2. Criptografa segredo com AES-GCM 256 bits
 * Retorna string JSON: { v: 1, salt (base64), iv (base64), data (base64) }
 */
export async function encryptSecret(
  plaintext: string,
  masterPassword: string,
  salt: Uint8Array
): Promise<string> {
  if (!plaintext || typeof plaintext !== 'string') return '';
  const crypto = getCrypto();
  const key = await deriveKey(masterPassword, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96 bits recomendado para AES-GCM
  const enc = new TextEncoder();

  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    enc.encode(plaintext)
  );

  const payload = {
    v: 1,
    salt: uint8ArrayToBase64(salt),
    iv: uint8ArrayToBase64(iv),
    data: uint8ArrayToBase64(new Uint8Array(ciphertext)),
  };

  return JSON.stringify(payload);
}

/**
 * 3. Descriptografa segredo a partir do payload JSON
 * Nunca expõe a senha ou texto descriptografado em logs ou console
 */
export async function decryptSecret(
  payload: string,
  masterPassword: string
): Promise<string> {
  if (!payload || typeof payload !== 'string') return '';

  if (!isEncrypted(payload)) {
    // Se não estiver em formato criptografado (legado anterior à migração), retorna como está
    return payload;
  }

  try {
    const parsed = JSON.parse(payload);
    const crypto = getCrypto();
    const salt = base64ToUint8Array(parsed.salt);
    const iv = base64ToUint8Array(parsed.iv);
    const ciphertext = base64ToUint8Array(parsed.data);

    const key = await deriveKey(masterPassword, salt);
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv,
      },
      key,
      ciphertext
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error('Senha mestre incorreta ou falha na descriptografia.');
  }
}

/**
 * Gerenciamento de Sessão de Desbloqueio (Em memória apenas)
 */
export function setSessionPassword(password: string): void {
  sessionMasterPassword = password;
}

export function getSessionPassword(): string | null {
  return sessionMasterPassword;
}

export function clearSessionPassword(): void {
  sessionMasterPassword = null;
}

export function isSessionUnlocked(): boolean {
  return sessionMasterPassword !== null && sessionMasterPassword.length > 0;
}

export function hasMasterPasswordConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(MASTER_FLAG_KEY) === 'true';
}

/**
 * Verifica se a senha mestre informada está correta
 */
export async function verifyMasterPassword(password: string): Promise<boolean> {
  if (!password) return false;
  if (typeof window === 'undefined') return false;

  const verifier = localStorage.getItem(VERIFIER_KEY);
  if (verifier && isEncrypted(verifier)) {
    try {
      const dec = await decryptSecret(verifier, password);
      return dec === VERIFIER_PLAINTEXT;
    } catch {
      return false;
    }
  }

  // Se ainda não existir verifier salvo, tenta descriptografar alguma instituição já gravada
  try {
    const instRaw = localStorage.getItem('@kryp-terminal:institutions');
    if (instRaw) {
      const insts: Instituicao[] = JSON.parse(instRaw);
      for (const inst of insts) {
        if (inst.api_key && isEncrypted(inst.api_key)) {
          await decryptSecret(inst.api_key, password);
          // Se descriptografou com sucesso, aproveita para criar o verificador
          const salt = getMasterSalt();
          const verPayload = await encryptSecret(VERIFIER_PLAINTEXT, password, salt);
          localStorage.setItem(VERIFIER_KEY, verPayload);
          localStorage.setItem(MASTER_FLAG_KEY, 'true');
          return true;
        }
      }
    }
  } catch {
    return false;
  }

  // Se nenhuma credencial estiver criptografada ainda, aceita a senha
  return true;
}

/**
 * Configura nova senha mestre, salva verificador e executa migração automática
 */
export async function setupMasterPassword(password: string): Promise<void> {
  const salt = getMasterSalt();
  const verifierPayload = await encryptSecret(VERIFIER_PLAINTEXT, password, salt);
  localStorage.setItem(VERIFIER_KEY, verifierPayload);
  localStorage.setItem(MASTER_FLAG_KEY, 'true');
  setSessionPassword(password);
  await migrateLegacySecrets(password);
}

/**
 * Criptografa credenciais de uma instituição
 */
export async function encryptInstitution(
  inst: Instituicao,
  masterPassword: string
): Promise<Instituicao> {
  const salt = getMasterSalt();
  return {
    ...inst,
    api_key: inst.api_key && !isEncrypted(inst.api_key)
      ? await encryptSecret(inst.api_key.trim(), masterPassword, salt)
      : inst.api_key,
    api_secret: inst.api_secret && !isEncrypted(inst.api_secret)
      ? await encryptSecret(inst.api_secret.trim(), masterPassword, salt)
      : inst.api_secret,
    passphrase: inst.passphrase && !isEncrypted(inst.passphrase)
      ? await encryptSecret(inst.passphrase.trim(), masterPassword, salt)
      : inst.passphrase,
  };
}

/**
 * Descriptografa credenciais de uma instituição em memória (não salva em disco)
 */
export async function decryptInstitution(
  inst: Instituicao,
  masterPassword: string
): Promise<Instituicao> {
  return {
    ...inst,
    api_key: inst.api_key && isEncrypted(inst.api_key)
      ? await decryptSecret(inst.api_key, masterPassword)
      : inst.api_key,
    api_secret: inst.api_secret && isEncrypted(inst.api_secret)
      ? await decryptSecret(inst.api_secret, masterPassword)
      : inst.api_secret,
    passphrase: inst.passphrase && isEncrypted(inst.passphrase)
      ? await decryptSecret(inst.passphrase, masterPassword)
      : inst.passphrase,
  };
}

/**
 * Criptografa credenciais de uma BrokerAccount
 */
export async function encryptBrokerAccount(
  acc: BrokerAccount,
  masterPassword: string
): Promise<BrokerAccount> {
  const salt = getMasterSalt();
  return {
    ...acc,
    api_key: acc.api_key && !isEncrypted(acc.api_key)
      ? await encryptSecret(acc.api_key.trim(), masterPassword, salt)
      : acc.api_key,
    api_secret: acc.api_secret && !isEncrypted(acc.api_secret)
      ? await encryptSecret(acc.api_secret.trim(), masterPassword, salt)
      : acc.api_secret,
    passphrase: acc.passphrase && !isEncrypted(acc.passphrase)
      ? await encryptSecret(acc.passphrase.trim(), masterPassword, salt)
      : acc.passphrase,
  };
}

/**
 * Descriptografa credenciais de uma BrokerAccount em memória
 */
export async function decryptBrokerAccount(
  acc: BrokerAccount,
  masterPassword: string
): Promise<BrokerAccount> {
  return {
    ...acc,
    api_key: acc.api_key && isEncrypted(acc.api_key)
      ? await decryptSecret(acc.api_key, masterPassword)
      : acc.api_key,
    api_secret: acc.api_secret && isEncrypted(acc.api_secret)
      ? await decryptSecret(acc.api_secret, masterPassword)
      : acc.api_secret,
    passphrase: acc.passphrase && isEncrypted(acc.passphrase)
      ? await decryptSecret(acc.passphrase, masterPassword)
      : acc.passphrase,
  };
}

/**
 * Detecta se ainda existem credenciais legadas em texto puro armazenadas
 */
export function hasLegacyPlaintextCredentials(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const instRaw = localStorage.getItem('@kryp-terminal:institutions');
    if (instRaw) {
      const insts: Instituicao[] = JSON.parse(instRaw);
      if (Array.isArray(insts)) {
        for (const inst of insts) {
          if ((inst.api_key && !isEncrypted(inst.api_key)) ||
              (inst.api_secret && !isEncrypted(inst.api_secret)) ||
              (inst.passphrase && !isEncrypted(inst.passphrase))) {
            return true;
          }
        }
      }
    }
  } catch {
    // Prossegue
  }

  try {
    const accRaw = localStorage.getItem('@kryp-terminal:broker_accounts');
    if (accRaw) {
      const accs: BrokerAccount[] = JSON.parse(accRaw);
      if (Array.isArray(accs)) {
        for (const acc of accs) {
          if ((acc.api_key && !isEncrypted(acc.api_key)) ||
              (acc.api_secret && !isEncrypted(acc.api_secret)) ||
              (acc.passphrase && !isEncrypted(acc.passphrase))) {
            return true;
          }
        }
      }
    }
  } catch {
    // Prossegue
  }

  return false;
}

/**
 * 4. Migração: Converte credenciais legadas em texto puro para criptografadas
 * Executa uma única vez por usuário utilizando o salt mestre
 */
export async function migrateLegacySecrets(masterPassword: string): Promise<void> {
  if (typeof window === 'undefined') return;

  const salt = getMasterSalt();

  // 1. Migração de @kryp-terminal:institutions
  try {
    const instRaw = localStorage.getItem('@kryp-terminal:institutions');
    if (instRaw) {
      const insts: Instituicao[] = JSON.parse(instRaw);
      if (Array.isArray(insts) && insts.length > 0) {
        let modified = false;
        const migratedInsts: Instituicao[] = [];

        for (const inst of insts) {
          let updatedInst = { ...inst };
          if (inst.api_key && !isEncrypted(inst.api_key)) {
            updatedInst.api_key = await encryptSecret(inst.api_key.trim(), masterPassword, salt);
            modified = true;
          }
          if (inst.api_secret && !isEncrypted(inst.api_secret)) {
            updatedInst.api_secret = await encryptSecret(inst.api_secret.trim(), masterPassword, salt);
            modified = true;
          }
          if (inst.passphrase && !isEncrypted(inst.passphrase)) {
            updatedInst.passphrase = await encryptSecret(inst.passphrase.trim(), masterPassword, salt);
            modified = true;
          }
          migratedInsts.push(updatedInst);
        }

        if (modified) {
          localStorage.setItem('@kryp-terminal:institutions', JSON.stringify(migratedInsts));
        }
      }
    }
  } catch (err) {
    console.error('Aviso ao migrar credenciais de instituições:', err);
  }

  // 2. Migração de @kryp-terminal:broker_accounts
  try {
    const accRaw = localStorage.getItem('@kryp-terminal:broker_accounts');
    if (accRaw) {
      const accounts: BrokerAccount[] = JSON.parse(accRaw);
      if (Array.isArray(accounts) && accounts.length > 0) {
        let modified = false;
        const migratedAccs: BrokerAccount[] = [];

        for (const acc of accounts) {
          let updatedAcc = { ...acc };
          if (acc.api_key && !isEncrypted(acc.api_key)) {
            updatedAcc.api_key = await encryptSecret(acc.api_key.trim(), masterPassword, salt);
            modified = true;
          }
          if (acc.api_secret && !isEncrypted(acc.api_secret)) {
            updatedAcc.api_secret = await encryptSecret(acc.api_secret.trim(), masterPassword, salt);
            modified = true;
          }
          if (acc.passphrase && !isEncrypted(acc.passphrase)) {
            updatedAcc.passphrase = await encryptSecret(acc.passphrase.trim(), masterPassword, salt);
            modified = true;
          }
          migratedAccs.push(updatedAcc);
        }

        if (modified) {
          localStorage.setItem('@kryp-terminal:broker_accounts', JSON.stringify(migratedAccs));
        }
      }
    }
  } catch (err) {
    console.error('Aviso ao migrar credenciais de contas de corretora:', err);
  }

  localStorage.setItem(MASTER_FLAG_KEY, 'true');
}
