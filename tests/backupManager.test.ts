import { describe, it, expect } from 'vitest';
import {
  createBackupPayload,
  validateAndParseBackup,
  mergeById,
} from '../src/lib/backupManager';
import type { Trade, Hold, Instituicao } from '../src/types';

const sampleTrade: Trade = {
  id: 'tr-1',
  data_hora: '2026-03-10T12:00:00Z',
  exchange: 'Binance',
  moeda: 'btc',
  preco_compra: 82000,
  quantidade: 0.25,
  taxa_corretora_usd: 4,
  stop_loss: 78000,
  alvo_1: 88000,
  alvo_2: null,
  alvo_3: null,
  alvo_4: null,
  alvo_5: null,
  alvo_6: null,
  status: 'Aberto',
  pnl_realizado: 0,
  tipo_operacao: 'Long',
};

const sampleHold: Hold = {
  id: 'hd-1',
  data_hora: '2026-02-01T08:00:00Z',
  exchange: 'Ledger',
  moeda: 'ETH',
  tipo: 'Compra',
  preco_compra: 2800,
  quantidade: 1.5,
  valor_investido: 4200,
  alvo_1: 4500,
  alvo_2: null,
  alvo_3: null,
};

const encryptedSample = JSON.stringify({
  v: 1,
  salt: 'c2FsdA==',
  iv: 'aXY=',
  data: 'ZGF0YQ==',
});

const sampleInstitutions: Instituicao[] = [
  {
    id: 'inst-1',
    nome: 'Binance',
    tipo: 'CEX',
    cor_hex: '#F3BA2F',
    created_at: '2026-01-01T00:00:00Z',
    api_key: 'plaintext-key-must-never-leak',
    api_secret: encryptedSample,
  },
];

describe('backupManager', () => {
  it('remove credenciais em texto puro e inclui credenciais criptografadas apenas quando solicitado', () => {
    const safePayload = createBackupPayload(
      {
        trades: [sampleTrade],
        holds: [sampleHold],
        institutions: sampleInstitutions,
        saldoBanca: 15000,
        theme: 'dark',
        currency: 'BRL',
      },
      { includeEncryptedCredentials: false }
    );

    expect(safePayload.data.institutions[0].api_key).toBeUndefined();
    expect(safePayload.data.institutions[0].api_secret).toBeUndefined();

    const encPayload = createBackupPayload(
      {
        trades: [sampleTrade],
        holds: [sampleHold],
        institutions: sampleInstitutions,
        saldoBanca: 15000,
        theme: 'dark',
        currency: 'USD',
      },
      { includeEncryptedCredentials: true }
    );

    expect(encPayload.data.institutions[0].api_key).toBeUndefined();
    expect(encPayload.data.institutions[0].api_secret).toBe(encryptedSample);
  });

  it('valida, normaliza e sanitiza payload JSON válido', () => {
    const payload = createBackupPayload({
      trades: [sampleTrade],
      holds: [sampleHold],
      institutions: sampleInstitutions,
      saldoBanca: 12500,
      theme: 'light',
      currency: 'BRL',
    });

    const parsed = validateAndParseBackup(JSON.stringify(payload));
    expect(parsed.valid).toBe(true);
    if (parsed.valid) {
      expect(parsed.summary.tradesCount).toBe(1);
      expect(parsed.summary.holdsCount).toBe(1);
      expect(parsed.summary.institutionsCount).toBe(1);
      expect(parsed.backup.data.trades[0].moeda).toBe('BTC');
      expect(parsed.backup.data.currency).toBe('BRL');
      expect(parsed.backup.data.institutions[0].contas?.[0].nome_conta).toBe('Conta Principal');
    }

    const richPayload = createBackupPayload({
      trades: [
        {
          ...sampleTrade,
          conta_corretora_id: 'acc-sub',
          conta_corretora_nome: 'Subconta Swing',
        },
      ],
      holds: [
        {
          ...sampleHold,
          conta_corretora_id: 'acc-cold',
          conta_corretora_nome: 'Vault Fria',
        },
      ],
      institutions: [
        {
          ...sampleInstitutions[0],
          contas: [
            {
              id: 'acc-sub',
              nome_conta: 'Subconta Swing',
              codigo_id: 'UID-991',
              data_abertura: '2026-01-15',
              email: 'trader@example.com',
              referencia: 'Indicacao X',
              is_padrao: true,
              created_at: '2026-01-15T00:00:00Z',
            },
          ],
        },
      ],
      saldoBanca: 12500,
      theme: 'dark',
      currency: 'USD',
    });

    const parsedRich = validateAndParseBackup(JSON.stringify(richPayload));
    expect(parsedRich.valid).toBe(true);
    if (parsedRich.valid) {
      expect(parsedRich.backup.data.institutions[0].contas?.[0].codigo_id).toBe('UID-991');
      expect(parsedRich.backup.data.institutions[0].contas?.[0].referencia).toBe('Indicacao X');
      expect(parsedRich.backup.data.trades[0].conta_corretora_nome).toBe('Subconta Swing');
      expect(parsedRich.backup.data.holds[0].conta_corretora_nome).toBe('Vault Fria');
    }
  });

  it('rejeita JSON inválido, versão incorreta e protege contra prototype pollution', () => {
    expect(validateAndParseBackup('').valid).toBe(false);
    expect(validateAndParseBackup('{invalid').valid).toBe(false);
    expect(validateAndParseBackup(JSON.stringify({ schemaVersion: 99, data: {} })).valid).toBe(false);

    const malicious =
      '{"schemaVersion":1,"data":{"trades":[],"holds":[],"institutions":[],"__proto__":{"polluted":true}}}';
    const res = validateAndParseBackup(malicious);
    expect(res.valid).toBe(true);
    expect(({} as any).polluted).toBeUndefined();
  });

  it('mescla registros preservando IDs existentes sem duplicação', () => {
    const merged = mergeById(
      [{ id: '1', name: 'original' }],
      [
        { id: '1', name: 'duplicate' },
        { id: '2', name: 'new' },
      ]
    );
    expect(merged).toEqual([
      { id: '1', name: 'original' },
      { id: '2', name: 'new' },
    ]);
  });
});
