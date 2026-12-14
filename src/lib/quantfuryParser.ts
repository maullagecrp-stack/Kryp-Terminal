import type { Hold } from '../types';

export interface QuantfuryImportSummary {
  totalTransactions: number;
  openTransactions: number;
  closedTransactions: number;
  openAssetsCount: number;
  closedCyclesCount: number;
  realizedPnlTotal: number;
  clientName?: string;
  periodLabel?: string;
}

export interface QuantfuryParseResult {
  holds: Hold[];
  summary: QuantfuryImportSummary;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Converte data/hora do relatório Quantfury ("20/02/2024 12:05:12 AM UTC")
 * para horário de Brasília (UTC-3), retornando string ISO local sem sufixo Z
 * ("2024-02-19T21:05:12") para manter ordenação cronológica exata e exibir apenas dd/mm/aa.
 */
export function convertQuantfuryUtcToUtcMinus3(rawDateTime: string): {
  dataHoraUtcMinus3: string;
  dateOnlyUtcMinus3: string;
} | null {
  const cleaned = rawDateTime.replace(/\s+/g, ' ').trim();
  const match = cleaned.match(
    /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})(?:\s+(AM|PM))?\s+UTC$/i
  );
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  let hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const ampm = match[7]?.toUpperCase();

  if (ampm === 'AM') {
    if (hour === 12) hour = 0;
  } else if (ampm === 'PM') {
    if (hour !== 12) hour += 12;
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  if (!Number.isFinite(utcMs)) return null;

  // Subtrai 3 horas para converter UTC -> UTC-3
  const shifted = new Date(utcMs - 3 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = pad2(shifted.getUTCMonth() + 1);
  const d = pad2(shifted.getUTCDate());
  const hh = pad2(shifted.getUTCHours());
  const mm = pad2(shifted.getUTCMinutes());
  const ss = pad2(shifted.getUTCSeconds());

  return {
    dataHoraUtcMinus3: `${y}-${m}-${d}T${hh}:${mm}:${ss}`,
    dateOnlyUtcMinus3: `${y}-${m}-${d}`,
  };
}

function parseQuantfuryNumber(raw: string): number {
  const normalized = raw.replace(/[₮$\s]/g, '').replace(/,/g, '').trim();
  const val = parseFloat(normalized);
  return Number.isFinite(val) ? val : 0;
}

function normalizeActionWord(raw: string): 'abertura' | 'adição' | 'redução' | 'fecho' {
  const lower = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (lower.includes('abertura')) return 'abertura';
  if (lower.includes('adicao')) return 'adição';
  if (lower.includes('reducao')) return 'redução';
  return 'fecho';
}

const TX_ROW_REGEX =
  /^([A-Z0-9]+)\/[A-Z0-9]+\s+(\d{2}\/\d{2}\/\d{4}\s+\d{1,2}:\d{2}:\d{2}(?:\s+(?:AM|PM))?\s+UTC)\s+(COMPRAR|VENDER)\s+\((abertura|adi[cç][aã]o|redu[cç][aã]o|fecho)\)\s+([\d.,]+)\s+([\d.,]+)\s+[A-Z0-9]+\s+[₮$]\s*([\d.,]+)(?:\s+([+-]?\s*[₮$]\s*[\d.,]+))?$/i;

export function parseQuantfuryReportLines(
  lines: string[],
  exchangeName = 'Quantfury'
): QuantfuryParseResult {
  const holds: Hold[] = [];
  const openAssets = new Set<string>();

  let section: 'open' | 'closed' = 'open';
  let openTransactions = 0;
  let closedTransactions = 0;
  let closedCyclesCount = 0;
  let realizedPnlTotal = 0;
  let clientName: string | undefined;
  let periodLabel: string | undefined;

  // Rastreia lado (Long/Short) por bloco ativo para converter corretamente operações Short fechadas
  let currentSide: 'Long' | 'Short' = 'Long';

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;

    if (/^Nome do cliente:/i.test(line)) {
      clientName = line.replace(/^Nome do cliente:\s*/i, '').trim() || undefined;
      continue;
    }

    if (/^Relatório do histórico de trading\s*$/i.test(line)) {
      continue;
    }

    if (!periodLabel && /^\d{1,2}\s+\w+\.?\s+\d{4}\s+[–-]\s+\d{1,2}\s+\w+\.?\s+\d{4}$/i.test(line)) {
      periodLabel = line;
      continue;
    }

    if (/^Posições abertas$/i.test(line)) {
      section = 'open';
      continue;
    }

    if (/^Posições fechadas$/i.test(line)) {
      section = 'closed';
      continue;
    }

    const match = line.match(TX_ROW_REGEX);
    if (!match) continue;

    const ticker = match[1].toUpperCase().trim();
    const convertedDate = convertQuantfuryUtcToUtcMinus3(match[2]);
    if (!convertedDate) continue;

    const sideVerb = match[3].toUpperCase();
    const actionKind = normalizeActionWord(match[4]);
    const preco = parseQuantfuryNumber(match[5]);
    const quantidade = parseQuantfuryNumber(match[6]);
    const valor = parseQuantfuryNumber(match[7]);
    const hasPnl = Boolean(match[8]);
    const pnl = hasPnl ? parseQuantfuryNumber(match[8]) : 0;

    if (preco <= 0 || quantidade <= 0) continue;

    if (actionKind === 'abertura') {
      currentSide = sideVerb === 'VENDER' ? 'Short' : 'Long';
    }

    const isFecho = actionKind === 'fecho';
    const isReductionOrClose = actionKind === 'redução' || isFecho;

    if (section === 'open') {
      openTransactions += 1;
      openAssets.add(ticker);
    } else {
      closedTransactions += 1;
      if (isFecho) closedCyclesCount += 1;
    }

    if (hasPnl) {
      realizedPnlTotal += pnl;
    }

    const tipo: 'Compra' | 'Venda' = sideVerb === 'COMPRAR' ? 'Compra' : 'Venda';
    const seq = holds.length + 1;

    const notesParts: string[] = [];
    if (actionKind === 'abertura') {
      notesParts.push(`Quantfury • Abertura (${currentSide})`);
    } else if (actionKind === 'adição') {
      notesParts.push(`Quantfury • Adição (${currentSide})`);
    } else if (actionKind === 'redução') {
      notesParts.push(`Quantfury • Redução (${currentSide})`);
    } else {
      notesParts.push(`Quantfury • Fecho (${currentSide})`);
    }
    if (hasPnl) {
      notesParts.push(`L&P: ${pnl >= 0 ? '+' : '-'}$${Math.abs(pnl).toFixed(2)}`);
    }

    const proceedsUsd = Number((preco * quantidade).toFixed(2));

    holds.push({
      id: `qf-${seq}-${ticker}-${convertedDate.dateOnlyUtcMinus3}-${tipo}-${quantidade}`,
      data_hora: convertedDate.dataHoraUtcMinus3,
      exchange: exchangeName,
      moeda: ticker,
      tipo,
      preco_compra: preco,
      quantidade,
      valor_investido: isReductionOrClose ? proceedsUsd : valor,
      alvo_1: null,
      alvo_2: null,
      alvo_3: null,
      notas: notesParts.join(' | '),
      pnl_realizado: isReductionOrClose ? pnl : undefined,
      valor_posicao_reduzido: isReductionOrClose ? valor : undefined,
      is_fecho: isFecho || undefined,
      tipo_posicao: currentSide,
      ordem_sequencia: seq,
    });
  }

  return {
    holds,
    summary: {
      totalTransactions: holds.length,
      openTransactions,
      closedTransactions,
      openAssetsCount: openAssets.size,
      closedCyclesCount,
      realizedPnlTotal: Number(realizedPnlTotal.toFixed(2)),
      clientName,
      periodLabel,
    },
  };
}
