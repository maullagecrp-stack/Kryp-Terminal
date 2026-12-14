import { Instituicao, InstituicaoConta } from '../types';

export const DEFAULT_ACCOUNT_NAME = 'Conta Principal';

function formatIsoDateOnly(iso?: string): string {
  if (iso && /^\d{4}-\d{2}-\d{2}/.test(iso)) {
    return iso.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultAccountForInstitution(
  instId: string,
  createdAt?: string,
  partial?: Partial<InstituicaoConta>
): InstituicaoConta {
  const nowIso = createdAt || new Date().toISOString();
  return {
    id: partial?.id?.trim() || `${instId}-default`,
    nome_conta: partial?.nome_conta?.trim() || DEFAULT_ACCOUNT_NAME,
    codigo_id: partial?.codigo_id?.trim() || '',
    data_abertura: partial?.data_abertura?.trim() || formatIsoDateOnly(nowIso),
    email: partial?.email?.trim() || '',
    referencia: partial?.referencia?.trim() || '',
    is_padrao: partial?.is_padrao ?? true,
    created_at: partial?.created_at || nowIso,
  };
}

export function ensureInstitutionHasDefaultAccount(inst: Instituicao): Instituicao {
  const existing = Array.isArray(inst.contas) ? inst.contas : [];
  if (existing.length === 0) {
    return {
      ...inst,
      contas: [createDefaultAccountForInstitution(inst.id, inst.created_at)],
    };
  }

  let hasDefaultFlag = existing.some((c) => Boolean(c.is_padrao));
  const normalizedAccounts: InstituicaoConta[] = existing.map((c, idx) => {
    const isPadrao = hasDefaultFlag ? Boolean(c.is_padrao) : idx === 0;
    if (!hasDefaultFlag && idx === 0) hasDefaultFlag = true;
    return {
      id: (c.id || '').trim() || `${inst.id}-acc-${idx + 1}`,
      nome_conta: (c.nome_conta || '').trim() || (idx === 0 ? DEFAULT_ACCOUNT_NAME : `Conta ${idx + 1}`),
      codigo_id: (c.codigo_id || '').trim(),
      data_abertura: (c.data_abertura || '').trim() || formatIsoDateOnly(c.created_at || inst.created_at),
      email: (c.email || '').trim(),
      referencia: (c.referencia || '').trim(),
      is_padrao: isPadrao,
      created_at: c.created_at || inst.created_at || new Date().toISOString(),
    };
  });

  return {
    ...inst,
    contas: normalizedAccounts,
  };
}

export function normalizeInstitutionsList(list: Instituicao[]): Instituicao[] {
  return list.map(ensureInstitutionHasDefaultAccount);
}

export function getPrimaryAccount(inst?: Instituicao | null): InstituicaoConta | undefined {
  if (!inst || !Array.isArray(inst.contas) || inst.contas.length === 0) return undefined;
  return inst.contas.find((c) => c.is_padrao) || inst.contas[0];
}

export function resolveRecordAccount(
  record: {
    exchange?: string;
    conta_corretora_id?: string;
    conta_corretora_nome?: string;
  },
  institutions: Instituicao[]
): { id?: string; nome: string; key: string } {
  const exchangeKey = (record.exchange || '').trim().toLowerCase();
  const inst = institutions.find((i) => i.nome.trim().toLowerCase() === exchangeKey);
  const accounts = inst?.contas || [];

  if (record.conta_corretora_id) {
    const byId = accounts.find((a) => a.id === record.conta_corretora_id);
    if (byId) {
      return { id: byId.id, nome: byId.nome_conta, key: byId.id };
    }
  }

  if (record.conta_corretora_nome) {
    const targetName = record.conta_corretora_nome.trim().toLowerCase();
    const byName = accounts.find((a) => a.nome_conta.trim().toLowerCase() === targetName);
    if (byName) {
      return { id: byName.id, nome: byName.nome_conta, key: byName.id };
    }
    return {
      id: record.conta_corretora_id || undefined,
      nome: record.conta_corretora_nome.trim(),
      key: record.conta_corretora_id || `name:${targetName}`,
    };
  }

  const primary = getPrimaryAccount(inst);
  if (primary) {
    return { id: primary.id, nome: primary.nome_conta, key: primary.id };
  }

  return { id: undefined, nome: DEFAULT_ACCOUNT_NAME, key: 'default' };
}
