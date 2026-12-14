export type TradeStyleId = 'SCALPING' | 'DAY_TRADE' | 'SWING_TRADE' | 'POSITION' | '';

export interface ParsedTradeSignal {
  ativo: string;
  cotacao: string;
  direcao: 'Long' | 'Short';
  alavancagem: number | null;
  tempoGrafico: string | null;
  scoreQualidade: string | null;
  entrada: number | null;
  stopLoss: number | null;
  alvos: number[];
  resumoContexto?: string;
}

export function mapTimeframeToTradeStyle(timeframe?: string | null): TradeStyleId {
  if (!timeframe || typeof timeframe !== 'string') return '';
  const cleaned = timeframe.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleaned) return '';

  if (cleaned.includes('scalp')) return 'SCALPING';
  if (cleaned.includes('day')) return 'DAY_TRADE';
  if (cleaned.includes('swing')) return 'SWING_TRADE';
  if (cleaned.includes('position') || cleaned.includes('pos')) return 'POSITION';

  // Meses explícitos ("1M", "1mes", "1mo") — verificar antes de minutos ("1m") usando original case ou sufixo
  const originalTrimmed = timeframe.trim().replace(/\s+/g, '');
  if (/^\d+(mo|mes|meses)$/i.test(originalTrimmed) || /^\d+M$/.test(originalTrimmed)) {
    return 'POSITION';
  }

  const match = cleaned.match(/^(\d+(?:\.\d+)?)(min|m|hr|hrs|h|dias|dia|d|sem|wk|w|s)$/);
  if (!match) return '';

  const value = parseFloat(match[1]);
  const unit = match[2];
  if (!Number.isFinite(value) || value <= 0) return '';

  let minutes = 0;
  if (unit === 'm' || unit === 'min') {
    minutes = value;
  } else if (unit === 'h' || unit === 'hr' || unit === 'hrs') {
    minutes = value * 60;
  } else if (unit === 'd' || unit === 'dia' || unit === 'dias') {
    minutes = value * 1440;
  } else if (unit === 'w' || unit === 'wk' || unit === 's' || unit === 'sem') {
    minutes = value * 10080;
  }

  if (minutes < 30) return 'SCALPING';
  if (minutes <= 240) return 'DAY_TRADE';
  if (minutes <= 2880) return 'SWING_TRADE';
  return 'POSITION';
}

export function inferSignalDirection(
  rawDirection?: string | null,
  entrada?: number | null,
  stopLoss?: number | null,
  alvos: number[] = []
): 'Long' | 'Short' {
  const validEntry = typeof entrada === 'number' && Number.isFinite(entrada) && entrada > 0 ? entrada : null;
  const validStop = typeof stopLoss === 'number' && Number.isFinite(stopLoss) && stopLoss > 0 ? stopLoss : null;
  const validTargets = alvos.filter((t) => typeof t === 'number' && Number.isFinite(t) && t > 0);

  if (validEntry !== null) {
    if (validTargets.length > 0) {
      const belowCount = validTargets.filter((t) => t < validEntry).length;
      const aboveCount = validTargets.filter((t) => t > validEntry).length;

      if (belowCount > aboveCount && (validStop === null || validStop > validEntry)) {
        return 'Short';
      }
      if (aboveCount > belowCount && (validStop === null || validStop < validEntry)) {
        return 'Long';
      }
    }

    if (validStop !== null) {
      if (validStop > validEntry) return 'Short';
      if (validStop < validEntry) return 'Long';
    }
  }

  const normalizedDir = (rawDirection || '').trim().toLowerCase();
  if (normalizedDir.includes('short') || normalizedDir.includes('venda') || normalizedDir.includes('queda')) {
    return 'Short';
  }
  return 'Long';
}

export function getDefaultTargetClosePercents(targetCount: number): string[] {
  const empty = ['', '', '', '', '', ''];
  if (!Number.isFinite(targetCount) || targetCount <= 0) return empty;
  if (targetCount === 1) return ['100', '', '', '', '', ''];
  if (targetCount === 2) return ['50', '50', '', '', '', ''];
  if (targetCount === 3) return ['50', '30', '20', '', '', ''];
  if (targetCount === 4) return ['50', '25', '15', '10', '', ''];
  if (targetCount === 5) return ['50', '20', '15', '10', '5', ''];
  return ['50', '20', '10', '10', '5', '5'];
}

export function formatSignalNumberString(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) {
    return '';
  }
  const fixed = value.toFixed(9);
  if (!fixed.includes('.')) return fixed;
  const trimmed = fixed.replace(/\.?0+$/, '');
  return trimmed || '0';
}

function formatPctFromHundredths(hundredths: number): string {
  const clamped = Math.max(0, Math.min(10000, Math.round(hundredths)));
  if (clamped === 0) return '0';
  const val = clamped / 100;
  return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
}

function distributeHundredthsEqually(totalHundredths: number, count: number): number[] {
  if (count <= 0) return [];
  const safeTotal = Math.max(0, Math.round(totalHundredths));
  const base = Math.floor(safeTotal / count);
  const remainder = safeTotal % count;
  return Array.from({ length: count }, (_, idx) => base + (idx < remainder ? 1 : 0));
}

/**
 * Opção A (Sequencial):
 * - Ao alterar o percentual de um alvo, mantém os alvos anteriores intactos (desde que a soma não exceda 100%)
 *   e divide o restante igualmente entre os alvos posteriores que possuem preço (> 0).
 * - Se o valor digitado for 100%, zera todos os outros alvos ativos.
 * - Se a soma com os anteriores ultrapassar 100%, zera os posteriores e reduz os anteriores proporcionalmente.
 * - Se não houver alvos posteriores ativos, ajusta os anteriores igualmente/proporcionalmente para fechar 100%.
 */
export function recalculateTargetClosePercents(params: {
  currentPercents: string[];
  targetPrices: number[];
  changedIndex: number;
  rawValue: string;
}): string[] {
  const { currentPercents, targetPrices, changedIndex, rawValue } = params;
  const next = Array.from({ length: 6 }, (_, i) => currentPercents[i] ?? '');

  if (changedIndex < 0 || changedIndex >= 6) return next;

  const parseNum = (s: string) => {
    const n = parseFloat(String(s || '').replace(',', '.').trim());
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const rawNum = parseNum(rawValue);
  const clampedPct = Math.min(100, Math.max(0, rawNum));
  const clampedStr = rawNum > 100 ? '100' : rawValue;
  next[changedIndex] = clampedStr;

  const activeIndices = Array.from({ length: 6 }, (_, i) => i).filter(
    (i) => (Number(targetPrices[i]) || 0) > 0
  );

  // Se o alvo editado não tem preço ou não existem outros alvos ativos, apenas mantém o valor editado
  if (!activeIndices.includes(changedIndex) || activeIndices.length <= 1) {
    return next;
  }

  const enteredHundredths = Math.min(10000, Math.max(0, Math.round(clampedPct * 100)));
  const beforeIndices = activeIndices.filter((i) => i < changedIndex);
  const afterIndices = activeIndices.filter((i) => i > changedIndex);

  // Caso 100%: zera todos os outros alvos ativos
  if (enteredHundredths >= 10000) {
    next[changedIndex] = '100';
    for (const i of activeIndices) {
      if (i !== changedIndex) next[i] = '0';
    }
    return next;
  }

  const prevHundredths = beforeIndices.reduce(
    (acc, i) => acc + Math.round(parseNum(next[i]) * 100),
    0
  );

  // Se houver alvos posteriores ativos e os anteriores + atual couberem em 100%, mantém anteriores fixos
  if (afterIndices.length > 0 && prevHundredths + enteredHundredths <= 10000) {
    const remaining = 10000 - prevHundredths - enteredHundredths;
    const shares = distributeHundredthsEqually(remaining, afterIndices.length);
    afterIndices.forEach((targetIdx, k) => {
      next[targetIdx] = formatPctFromHundredths(shares[k]);
    });
    return next;
  }

  // Caso contrário: zera posteriores (se houver) e ajusta os anteriores para fechar exatamente 100%
  for (const i of afterIndices) {
    next[i] = '0';
  }

  const targetPrevTotal = 10000 - enteredHundredths;
  if (beforeIndices.length > 0) {
    if (prevHundredths <= 0) {
      const shares = distributeHundredthsEqually(targetPrevTotal, beforeIndices.length);
      beforeIndices.forEach((targetIdx, k) => {
        next[targetIdx] = formatPctFromHundredths(shares[k]);
      });
    } else {
      const exactShares = beforeIndices.map((i) => {
        const cur = Math.round(parseNum(next[i]) * 100);
        return (cur * targetPrevTotal) / prevHundredths;
      });
      const floored = exactShares.map((v) => Math.floor(v));
      let diff = targetPrevTotal - floored.reduce((a, b) => a + b, 0);
      const order = exactShares
        .map((v, idx) => ({ idx, frac: v - floored[idx] }))
        .sort((a, b) => b.frac - a.frac);
      for (let k = 0; k < order.length && diff > 0; k++) {
        floored[order[k].idx] += 1;
        diff -= 1;
      }
      beforeIndices.forEach((targetIdx, k) => {
        next[targetIdx] = formatPctFromHundredths(floored[k]);
      });
    }
  }

  return next;
}

export function calculateProjectedLevelPnl(params: {
  entryPriceUsd: number;
  exitPriceUsd: number;
  quantity: number;
  closePercent: number;
  direction: 'Long' | 'Short' | null | undefined;
  leverage: number;
}): number {
  const { entryPriceUsd, exitPriceUsd, quantity, closePercent, direction, leverage } = params;
  if (
    !Number.isFinite(entryPriceUsd) ||
    entryPriceUsd <= 0 ||
    !Number.isFinite(exitPriceUsd) ||
    exitPriceUsd <= 0 ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !Number.isFinite(closePercent) ||
    closePercent <= 0
  ) {
    return 0;
  }

  const mult = Number.isFinite(leverage) && leverage > 0 ? leverage : 1;
  const dir = direction === 'Short' ? 'Short' : 'Long';
  const priceDiff = dir === 'Short' ? entryPriceUsd - exitPriceUsd : exitPriceUsd - entryPriceUsd;
  const closedQty = quantity * (closePercent / 100);
  return priceDiff * closedQty * mult;
}

export function buildSignalDiaryNote(params: {
  tempoGrafico?: string | null;
  scoreQualidade?: string | null;
  resumoContexto?: string | null;
  existingNote?: string;
}): string {
  const parts: string[] = ['Sala de Sinais'];
  if (params.tempoGrafico && params.tempoGrafico.trim()) {
    parts.push(`Tempo Gráfico: ${params.tempoGrafico.trim()}`);
  }
  if (params.scoreQualidade && params.scoreQualidade.trim()) {
    parts.push(`Score: ${params.scoreQualidade.trim()}`);
  }

  const headerLine = parts.join(' · ');
  const extra = (params.resumoContexto || '').trim();
  const signalBlock = extra && !headerLine.toLowerCase().includes(extra.toLowerCase())
    ? `${headerLine} — ${extra}`
    : headerLine;

  const current = (params.existingNote || '').trim();
  if (!current) return signalBlock;
  if (current.includes(signalBlock)) return current;
  return `${current}\n${signalBlock}`;
}
