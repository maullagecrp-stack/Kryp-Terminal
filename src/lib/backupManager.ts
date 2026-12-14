import { Trade, Hold, Instituicao, InstituicaoConta, TradeStatus, InstituicaoTipo } from '../types';
import { ensureInstitutionHasDefaultAccount } from './institutionAccounts';

export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface CryptoTrackBackupData {
  trades: Trade[];
  holds: Hold[];
  institutions: Instituicao[];
  saldoBanca: number;
  theme: 'light' | 'dark';
  currency?: 'USD' | 'BRL';
}

export interface CryptoTrackBackupPayload {
  schemaVersion: number;
  appName: 'CryptoTrack';
  exportedAt: string;
  includesEncryptedCredentials: boolean;
  data: CryptoTrackBackupData;
}

export interface BackupValidationSummary {
  tradesCount: number;
  holdsCount: number;
  institutionsCount: number;
  exportedAt: string;
  includesEncryptedCredentials: boolean;
}

export type BackupParseResult =
  | { valid: true; backup: CryptoTrackBackupPayload; summary: BackupValidationSummary }
  | { valid: false; error: string };

const VALID_TRADE_STATUS = new Set<TradeStatus>(['Aberto', 'Fechado_Gain', 'Fechado_Loss']);
const VALID_INST_TIPO = new Set<InstituicaoTipo>(['CEX', 'DEX', 'Wallet', 'Bank']);

function sanitizeNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function sanitizeNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function sanitizeText(value: unknown, fallback = '', maxLen = 500): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function isEncryptedPayloadString(val?: string): boolean {
  if (!val || typeof val !== 'string') return false;
  const t = val.trim();
  if (!t.startsWith('{') || !t.endsWith('}')) return false;
  try {
    const parsed = JSON.parse(t);
    return parsed?.v === 1 && typeof parsed.salt === 'string' && typeof parsed.iv === 'string' && typeof parsed.data === 'string';
  } catch {
    return false;
  }
}

/**
 * Monta o pacote completo de backup JSON versionado.
 * Por padrão, remove credenciais em texto puro para evitar exposição acidental.
 */
export function createBackupPayload(
  input: CryptoTrackBackupData,
  options: { includeEncryptedCredentials?: boolean } = {}
): CryptoTrackBackupPayload {
  const includeEncrypted = Boolean(options.includeEncryptedCredentials);

  const sanitizedInstitutions: Instituicao[] = input.institutions.map((inst) => {
    const normalizedInst = ensureInstitutionHasDefaultAccount(inst);
    const clone: Instituicao = {
      id: normalizedInst.id,
      nome: normalizedInst.nome,
      tipo: normalizedInst.tipo,
      cor_hex: normalizedInst.cor_hex,
      created_at: normalizedInst.created_at,
      native_coin: normalizedInst.native_coin,
      icone: normalizedInst.icone,
      contas: normalizedInst.contas?.map((c) => ({
        id: c.id,
        nome_conta: c.nome_conta,
        codigo_id: c.codigo_id,
        data_abertura: c.data_abertura,
        email: c.email,
        referencia: c.referencia,
        is_padrao: c.is_padrao,
        created_at: c.created_at,
      })),
      ambiente: normalizedInst.ambiente,
      status_conexao: normalizedInst.status_conexao,
      ultimo_sync: normalizedInst.ultimo_sync,
    };

    if (includeEncrypted) {
      if (inst.api_key && isEncryptedPayloadString(inst.api_key)) clone.api_key = inst.api_key;
      if (inst.api_secret && isEncryptedPayloadString(inst.api_secret)) clone.api_secret = inst.api_secret;
      if (inst.passphrase && isEncryptedPayloadString(inst.passphrase)) clone.passphrase = inst.passphrase;
    }

    return clone;
  });

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appName: 'CryptoTrack',
    exportedAt: new Date().toISOString(),
    includesEncryptedCredentials: includeEncrypted,
    data: {
      trades: input.trades,
      holds: input.holds,
      institutions: sanitizedInstitutions,
      saldoBanca: sanitizeNumber(input.saldoBanca, 10000),
      theme: input.theme === 'light' ? 'light' : 'dark',
      currency: input.currency === 'BRL' ? 'BRL' : 'USD',
    },
  };
}

/**
 * Valida, sanitiza e analisa um JSON de backup antes da restauração.
 */
export function validateAndParseBackup(rawText: string): BackupParseResult {
  if (!rawText || typeof rawText !== 'string') {
    return { valid: false, error: 'O arquivo de backup está vazio.' };
  }

  if (rawText.length > MAX_BACKUP_FILE_BYTES) {
    return { valid: false, error: 'Arquivo excede o limite máximo permitido de 10 MB.' };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    });
  } catch {
    return { valid: false, error: 'O arquivo selecionado não contém um JSON válido.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Estrutura raiz de backup inválida.' };
  }

  if (parsed.schemaVersion !== 1 || !parsed.data || typeof parsed.data !== 'object') {
    return { valid: false, error: 'Formato ou versão de backup não reconhecida pelo CryptoTrack.' };
  }

  const rawData = parsed.data;
  if (!Array.isArray(rawData.trades) || !Array.isArray(rawData.holds) || !Array.isArray(rawData.institutions)) {
    return { valid: false, error: 'O backup precisa conter as coleções trades, holds e institutions.' };
  }

  const trades: Trade[] = rawData.trades
    .filter((item: any) => item && typeof item === 'object')
    .map((t: any): Trade | null => {
      const moeda = sanitizeText(t.moeda, '', 24).toUpperCase();
      const precoCompra = sanitizeNumber(t.preco_compra, NaN);
      const quantidade = sanitizeNumber(t.quantidade, NaN);
      if (!moeda || !Number.isFinite(precoCompra) || precoCompra <= 0 || !Number.isFinite(quantidade) || quantidade <= 0) {
        return null;
      }
      const status: TradeStatus = VALID_TRADE_STATUS.has(t.status) ? t.status : 'Aberto';
      return {
        id: sanitizeText(t.id, '') || crypto.randomUUID(),
        data_hora: sanitizeText(t.data_hora, '') || new Date().toISOString(),
        exchange: sanitizeText(t.exchange, 'Binance', 80),
        moeda,
        preco_compra: precoCompra,
        quantidade,
        taxa_corretora_usd: Math.max(0, sanitizeNumber(t.taxa_corretora_usd, 0)),
        stop_loss: sanitizeNullableNumber(t.stop_loss),
        alvo_1: sanitizeNullableNumber(t.alvo_1),
        alvo_2: sanitizeNullableNumber(t.alvo_2),
        alvo_3: sanitizeNullableNumber(t.alvo_3),
        alvo_4: sanitizeNullableNumber(t.alvo_4),
        alvo_5: sanitizeNullableNumber(t.alvo_5),
        alvo_6: sanitizeNullableNumber(t.alvo_6),
        status,
        pnl_realizado: sanitizeNumber(t.pnl_realizado, 0),
        quantidade_restante: t.quantidade_restante !== undefined ? sanitizeNumber(t.quantidade_restante, quantidade) : undefined,
        tipo_operacao: t.tipo_operacao === 'Short' ? 'Short' : 'Long',
        estrategia: sanitizeText(t.estrategia, '', 120) || undefined,
        notas: sanitizeText(t.notas, '', 1000) || undefined,
        moeda_taxa: sanitizeText(t.moeda_taxa, '', 20) || undefined,
        quantidade_taxa: t.quantidade_taxa !== undefined ? sanitizeNumber(t.quantidade_taxa, 0) : undefined,
        conta_corretora_id: sanitizeText(t.conta_corretora_id, '', 80) || undefined,
        conta_corretora_nome: sanitizeText(t.conta_corretora_nome, '', 80) || undefined,
      };
    })
    .filter((x: Trade | null): x is Trade => x !== null);

  const holds: Hold[] = rawData.holds
    .filter((item: any) => item && typeof item === 'object')
    .map((h: any): Hold | null => {
      const moeda = sanitizeText(h.moeda, '', 24).toUpperCase();
      const precoCompra = sanitizeNumber(h.preco_compra, NaN);
      const quantidade = sanitizeNumber(h.quantidade, NaN);
      if (!moeda || !Number.isFinite(precoCompra) || precoCompra < 0 || !Number.isFinite(quantidade) || quantidade <= 0) {
        return null;
      }
      const valorInvestido = sanitizeNumber(h.valor_investido, precoCompra * quantidade);
      return {
        id: sanitizeText(h.id, '') || crypto.randomUUID(),
        data_hora: sanitizeText(h.data_hora, '') || new Date().toISOString(),
        exchange: sanitizeText(h.exchange, 'Binance', 80),
        moeda,
        tipo: h.tipo === 'Venda' ? 'Venda' : 'Compra',
        preco_compra: precoCompra,
        quantidade,
        valor_investido: Math.max(0, valorInvestido),
        alvo_1: sanitizeNullableNumber(h.alvo_1),
        alvo_2: sanitizeNullableNumber(h.alvo_2),
        alvo_3: sanitizeNullableNumber(h.alvo_3),
        notas: sanitizeText(h.notas, '', 1000) || undefined,
        created_at: sanitizeText(h.created_at, '') || undefined,
        conta_corretora_id: sanitizeText(h.conta_corretora_id, '', 80) || undefined,
        conta_corretora_nome: sanitizeText(h.conta_corretora_nome, '', 80) || undefined,
        pnl_realizado: h.pnl_realizado !== undefined ? sanitizeNumber(h.pnl_realizado, 0) : undefined,
        valor_posicao_reduzido:
          h.valor_posicao_reduzido !== undefined ? Math.max(0, sanitizeNumber(h.valor_posicao_reduzido, 0)) : undefined,
        is_fecho: h.is_fecho === true ? true : undefined,
        tipo_posicao: h.tipo_posicao === 'Short' ? 'Short' : h.tipo_posicao === 'Long' ? 'Long' : undefined,
        ordem_sequencia:
          h.ordem_sequencia !== undefined ? sanitizeNumber(h.ordem_sequencia, 0) : undefined,
      };
    })
    .filter((x: Hold | null): x is Hold => x !== null);

  const institutions: Instituicao[] = rawData.institutions
    .filter((item: any) => item && typeof item === 'object')
    .map((i: any): Instituicao | null => {
      const nome = sanitizeText(i.nome, '', 80);
      if (!nome) return null;
      const tipo: InstituicaoTipo = VALID_INST_TIPO.has(i.tipo) ? i.tipo : 'CEX';
      const instId = sanitizeText(i.id, '') || `inst-${crypto.randomUUID().slice(0, 8)}`;
      const instCreatedAt = sanitizeText(i.created_at, '') || new Date().toISOString();
      const rawContas: InstituicaoConta[] = Array.isArray(i.contas)
        ? i.contas
            .filter((c: any) => c && typeof c === 'object')
            .map((c: any, idx: number): InstituicaoConta => ({
              id: sanitizeText(c.id, '') || `${instId}-acc-${idx + 1}`,
              nome_conta: sanitizeText(c.nome_conta, '', 80) || (idx === 0 ? 'Conta Principal' : `Conta ${idx + 1}`),
              codigo_id: sanitizeText(c.codigo_id, '', 80),
              data_abertura: sanitizeText(c.data_abertura, '', 20),
              email: sanitizeText(c.email, '', 120),
              referencia: sanitizeText(c.referencia, '', 120),
              is_padrao: typeof c.is_padrao === 'boolean' ? c.is_padrao : idx === 0,
              created_at: sanitizeText(c.created_at, '') || instCreatedAt,
            }))
        : [];
      return ensureInstitutionHasDefaultAccount({
        id: instId,
        nome,
        tipo,
        cor_hex: /^#[0-9a-fA-F]{6}$/.test(String(i.cor_hex || '')) ? i.cor_hex : '#3b82f6',
        created_at: instCreatedAt,
        native_coin: sanitizeText(i.native_coin, '', 20).toUpperCase() || undefined,
        icone: sanitizeText(i.icone, '', 120) || undefined,
        contas: rawContas,
        ambiente: i.ambiente === 'Testnet' ? 'Testnet' : 'Mainnet',
        status_conexao:
          i.status_conexao === 'Conectado' || i.status_conexao === 'Erro'
            ? i.status_conexao
            : 'Não configurado',
        api_key: isEncryptedPayloadString(i.api_key) ? i.api_key : undefined,
        api_secret: isEncryptedPayloadString(i.api_secret) ? i.api_secret : undefined,
        passphrase: isEncryptedPayloadString(i.passphrase) ? i.passphrase : undefined,
      });
    })
    .filter((x: Instituicao | null): x is Instituicao => x !== null);

  const backup: CryptoTrackBackupPayload = {
    schemaVersion: 1,
    appName: 'CryptoTrack',
    exportedAt: sanitizeText(parsed.exportedAt, new Date().toISOString()),
    includesEncryptedCredentials: Boolean(parsed.includesEncryptedCredentials),
    data: {
      trades,
      holds,
      institutions,
      saldoBanca: Math.max(0, sanitizeNumber(rawData.saldoBanca, 10000)),
      theme: rawData.theme === 'light' ? 'light' : 'dark',
      currency: rawData.currency === 'BRL' ? 'BRL' : 'USD',
    },
  };

  return {
    valid: true,
    backup,
    summary: {
      tradesCount: trades.length,
      holdsCount: holds.length,
      institutionsCount: institutions.length,
      exportedAt: backup.exportedAt,
      includesEncryptedCredentials: backup.includesEncryptedCredentials,
    },
  };
}

/**
 * Mescla coleções preservando registros existentes e adicionando apenas novos IDs.
 */
export function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}
