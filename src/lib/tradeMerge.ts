import { CoinPrice, Instituicao, PendingExitRequest, Trade } from '../types';
import { resolveRecordAccount } from './institutionAccounts';
import { getTradeLeverage } from './portfolioMath';
import { calculateTradeTrack } from './tradeTrack';

export interface TradeEntrySnapshot {
  data_hora: string;
  preco: number;
  quantidade: number;
  margem_usd: number;
  taxa_usd: number;
  stop_loss?: number | null;
  alvo_1?: number | null;
}

export interface TradeExitSnapshot {
  data_hora: string;
  tipo: 'TOTAL' | 'PARCIAL';
  preco_saida: number;
  quantidade_realizada: number;
  quantidade_restante_pos: number;
  pnl_realizado_usd: number;
  taxa_proporcional_usd: number;
  taxa_saida_usd?: number;
  funding_ajuste_usd?: number;
  pnl_corretora_override_usd?: number | null;
  ajuste_manual_usd?: number;
  alvo_label?: string | null;
  stop_loss_rebalanceado?: number | null;
}

export interface TradeMergeCandidate {
  moeda: string;
  exchange: string;
  conta_corretora_id?: string;
  conta_corretora_nome?: string;
  tipo_operacao?: 'Long' | 'Short';
}

export interface IncomingTradePayload {
  data_hora: string;
  exchange: string;
  conta_corretora_id?: string;
  conta_corretora_nome?: string;
  moeda: string;
  preco_compra: number;
  quantidade: number;
  taxa_corretora_usd: number;
  stop_loss: number | null;
  alvo_1: number | null;
  alvo_2: number | null;
  alvo_3: number | null;
  alvo_4: number | null;
  alvo_5: number | null;
  alvo_6: number | null;
  tipo_operacao: 'Long' | 'Short';
  estrategia?: string;
  notas?: string;
  moeda_taxa?: string;
  quantidade_taxa?: number;
  alavancagem?: number;
}

export interface MergedTradePreview {
  totalOpenQty: number;
  lockedLeverage: number;
  newAvgPrice: number;
  newTotalMarginUsd: number;
  newTotalExposureUsd: number;
  stop_loss: number | null;
  alvo_1: number | null;
  alvo_2: number | null;
  alvo_3: number | null;
  alvo_4: number | null;
  alvo_5: number | null;
  alvo_6: number | null;
}

function normalizeText(value?: string): string {
  return (value || '').trim().toLowerCase();
}

function normalizeDirection(tipo?: string): 'Long' | 'Short' {
  return normalizeText(tipo) === 'short' ? 'Short' : 'Long';
}

export function getActiveTradeQuantity(trade: Pick<Trade, 'quantidade' | 'quantidade_restante'>): number {
  const qty = trade.quantidade_restante !== undefined ? trade.quantidade_restante : trade.quantidade;
  return Number.isFinite(qty) && qty > 0 ? qty : 0;
}

export function areSameTradeAccount(
  a: { exchange?: string; conta_corretora_id?: string; conta_corretora_nome?: string },
  b: { exchange?: string; conta_corretora_id?: string; conta_corretora_nome?: string },
  institutions: Instituicao[]
): boolean {
  const resolvedA = resolveRecordAccount(a, institutions);
  const resolvedB = resolveRecordAccount(b, institutions);

  if (resolvedA.key === resolvedB.key) return true;
  if (resolvedA.id && resolvedB.id && resolvedA.id === resolvedB.id) return true;

  const exchangeKey = normalizeText(a.exchange || b.exchange);
  const inst = institutions.find((i) => normalizeText(i.nome) === exchangeKey);
  const instAccounts = inst?.contas || [];
  const aIsKnownId = Boolean(resolvedA.id && instAccounts.some((acc) => acc.id === resolvedA.id));
  const bIsKnownId = Boolean(resolvedB.id && instAccounts.some((acc) => acc.id === resolvedB.id));

  if (aIsKnownId && bIsKnownId && resolvedA.id !== resolvedB.id) {
    return false;
  }

  return normalizeText(resolvedA.nome) === normalizeText(resolvedB.nome);
}

/**
 * Localiza uma posição aberta compatível para consolidação (preço médio):
 * Mesmo ativo, mesma corretora, mesma conta e mesma direção (Long/Short).
 */
export function findMatchingOpenTrade(
  trades: Trade[],
  candidate: TradeMergeCandidate,
  institutions: Instituicao[]
): Trade | null {
  const targetCoin = normalizeText(candidate.moeda);
  const targetExchange = normalizeText(candidate.exchange);
  if (!targetCoin || !targetExchange) return null;

  const targetDir = normalizeDirection(candidate.tipo_operacao);

  return (
    trades.find((trade) => {
      if (trade.status !== 'Aberto') return false;
      if (normalizeText(trade.moeda) !== targetCoin) return false;
      if (normalizeText(trade.exchange) !== targetExchange) return false;
      if (normalizeDirection(trade.tipo_operacao) !== targetDir) return false;
      return areSameTradeAccount(trade, candidate, institutions);
    }) || null
  );
}

/**
 * Opção B para Stop Loss e Alvos (1..6):
 * - Presente em ambos (> 0): média ponderada pela quantidade.
 * - Presente só na posição aberta: reescala proporcionalmente ao novo preço médio, preservando o % de distância.
 * - Presente só na nova entrada: adota o novo nível.
 */
export function mergeTradeLevelOptionB(
  oldLevel: number | null | undefined,
  newLevel: number | null | undefined,
  oldQty: number,
  newQty: number,
  oldAvgPrice: number,
  newAvgPrice: number
): number | null {
  const hasOld = typeof oldLevel === 'number' && Number.isFinite(oldLevel) && oldLevel > 0;
  const hasNew = typeof newLevel === 'number' && Number.isFinite(newLevel) && newLevel > 0;

  if (hasOld && hasNew) {
    const totalQty = oldQty + newQty;
    if (totalQty <= 0) return newLevel!;
    return (oldLevel! * oldQty + newLevel! * newQty) / totalQty;
  }

  if (hasOld && !hasNew) {
    if (oldAvgPrice > 0 && newAvgPrice > 0) {
      return oldLevel! * (newAvgPrice / oldAvgPrice);
    }
    return oldLevel!;
  }

  if (!hasOld && hasNew) {
    return newLevel!;
  }

  return null;
}

export function parseNotasObject(notas?: string): Record<string, any> {
  if (!notas || typeof notas !== 'string') return {};
  const trimmed = notas.trim();
  if (!trimmed) return {};

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...parsed };
      }
    } catch {
      // Fallback para texto simples
    }
  }

  return { analiseContexto: trimmed };
}

export interface TradeDiaryFields {
  gatilhoEntrada: string;
  analiseContexto: string;
  acertouSetup: 'SIM' | 'NÃO' | 'PARCIAL' | null;
  seguiuPlano: 'SIM' | 'NÃO' | 'PARCIAL' | null;
  erroOperacional: boolean | null;
  notaTrade: number;
  emocaoTrade: 'CALMO' | 'ANSIOSO' | 'MEDO' | 'GANANCIA' | 'DUVIDA' | 'NEUTRO' | null;
  disciplinaTrade: 'SEGUIU' | 'DESVIOU' | 'IGNOROU' | null;
  licaoAprendida: string;
  intencaoTrade: 'SCALPING' | 'DAY_TRADE' | 'SWING_TRADE' | 'POSITION' | '';
}

function normalizeTriState(val: any): 'SIM' | 'NÃO' | 'PARCIAL' | null {
  if (val === true || val === 'SIM' || val === 'Sim' || val === 'yes') return 'SIM';
  if (val === false || val === 'NÃO' || val === 'NAO' || val === 'Não' || val === 'no') return 'NÃO';
  if (val === 'PARCIAL' || val === 'Parc') return 'PARCIAL';
  return null;
}

export function parseTradeDiaryFields(notas?: string): TradeDiaryFields {
  const parsed = parseNotasObject(notas);
  const validEmotions = new Set(['CALMO', 'ANSIOSO', 'MEDO', 'GANANCIA', 'DUVIDA', 'NEUTRO']);
  const validDisciplines = new Set(['SEGUIU', 'DESVIOU', 'IGNOROU']);
  const validIntentions = new Set(['SCALPING', 'DAY_TRADE', 'SWING_TRADE', 'POSITION']);

  const rawNota = Number(parsed.notaTrade);
  const notaTrade = Number.isFinite(rawNota) && rawNota >= 0 && rawNota <= 5 ? Math.round(rawNota) : 0;

  let erroOperacional: boolean | null = null;
  if (parsed.erroOperacional === true || parsed.erroOperacional === 'SIM' || parsed.erroOperacional === 'Sim') {
    erroOperacional = true;
  } else if (parsed.erroOperacional === false || parsed.erroOperacional === 'NÃO' || parsed.erroOperacional === 'Não') {
    erroOperacional = false;
  }

  return {
    gatilhoEntrada: typeof parsed.gatilhoEntrada === 'string' ? parsed.gatilhoEntrada : '',
    analiseContexto: typeof parsed.analiseContexto === 'string' ? parsed.analiseContexto : '',
    acertouSetup: normalizeTriState(parsed.acertouSetup),
    seguiuPlano: normalizeTriState(parsed.seguiuPlano),
    erroOperacional,
    notaTrade,
    emocaoTrade: validEmotions.has(parsed.emocaoTrade) ? parsed.emocaoTrade : null,
    disciplinaTrade: validDisciplines.has(parsed.disciplinaTrade) ? parsed.disciplinaTrade : null,
    licaoAprendida: typeof parsed.licaoAprendida === 'string' ? parsed.licaoAprendida : '',
    intencaoTrade: validIntentions.has(parsed.intencaoTrade) ? parsed.intencaoTrade : '',
  };
}

export function updateTradeDiaryNotas(
  notas: string | undefined,
  patch: Partial<TradeDiaryFields>
): string {
  const current = parseNotasObject(notas);
  const updated = {
    ...current,
    ...patch,
  };
  return JSON.stringify(updated);
}

export function parseTradeTargetClosePercents(notas?: string): Array<number | null> {
  const parsed = parseNotasObject(notas);
  const raw = parsed.alvosFechamentoPct;
  const result: Array<number | null> = [null, null, null, null, null, null];
  if (!Array.isArray(raw)) return result;

  for (let i = 0; i < 6; i++) {
    const val = Number(raw[i]);
    if (Number.isFinite(val) && val > 0) {
      result[i] = Math.min(100, Number(val.toFixed(2)));
    }
  }
  return result;
}

export function mergeTradeTargetClosePercents(
  existingNotas: string | undefined,
  incomingNotas: string | undefined,
  oldQty: number,
  newQty: number
): Array<number | null> | undefined {
  const oldPcts = parseTradeTargetClosePercents(existingNotas);
  const newPcts = parseTradeTargetClosePercents(incomingNotas);

  const hasAnyOld = oldPcts.some((v) => v !== null);
  const hasAnyNew = newPcts.some((v) => v !== null);
  if (!hasAnyOld && !hasAnyNew) return undefined;

  if (hasAnyOld && !hasAnyNew) return oldPcts;
  if (!hasAnyOld && hasAnyNew) return newPcts;

  const totalQty = oldQty + newQty;
  return oldPcts.map((oldVal, idx) => {
    const newVal = newPcts[idx];
    if (oldVal !== null && newVal !== null) {
      if (totalQty <= 0) return newVal;
      return Number(((oldVal * oldQty + newVal * newQty) / totalQty).toFixed(2));
    }
    return oldVal !== null ? oldVal : newVal;
  });
}

export function parseTradeEntryHistory(notas?: string): TradeEntrySnapshot[] {
  const parsed = parseNotasObject(notas);
  if (!Array.isArray(parsed.entradasHistorico)) return [];

  return parsed.entradasHistorico
    .filter(
      (item: any) =>
        item &&
        typeof item === 'object' &&
        Number.isFinite(Number(item.preco)) &&
        Number(item.preco) > 0 &&
        Number.isFinite(Number(item.quantidade)) &&
        Number(item.quantidade) > 0
    )
    .map((item: any) => ({
      data_hora: String(item.data_hora || ''),
      preco: Number(item.preco),
      quantidade: Number(item.quantidade),
      margem_usd: Number(item.margem_usd ?? Number(item.preco) * Number(item.quantidade)),
      taxa_usd: Number(item.taxa_usd || 0),
      stop_loss:
        item.stop_loss !== null && item.stop_loss !== undefined && Number(item.stop_loss) > 0
          ? Number(item.stop_loss)
          : null,
      alvo_1:
        item.alvo_1 !== null && item.alvo_1 !== undefined && Number(item.alvo_1) > 0
          ? Number(item.alvo_1)
          : null,
    }));
}

export function previewMergedTradePosition(
  existing: Trade,
  incoming: Pick<
    IncomingTradePayload,
    'preco_compra' | 'quantidade' | 'stop_loss' | 'alvo_1' | 'alvo_2' | 'alvo_3' | 'alvo_4' | 'alvo_5' | 'alvo_6'
  >
): MergedTradePreview {
  const oldQty = getActiveTradeQuantity(existing);
  const newQty = Math.max(0, Number(incoming.quantidade) || 0);
  const totalOpenQty = oldQty + newQty;
  const oldAvgPrice = Number(existing.preco_compra) || 0;
  const newPrice = Number(incoming.preco_compra) || 0;
  const lockedLeverage = getTradeLeverage(existing);

  const newAvgPrice =
    totalOpenQty > 0
      ? (oldAvgPrice * oldQty + newPrice * newQty) / totalOpenQty
      : newPrice || oldAvgPrice;

  return {
    totalOpenQty,
    lockedLeverage,
    newAvgPrice,
    newTotalMarginUsd: newAvgPrice * totalOpenQty,
    newTotalExposureUsd: newAvgPrice * totalOpenQty * lockedLeverage,
    stop_loss: mergeTradeLevelOptionB(
      existing.stop_loss,
      incoming.stop_loss,
      oldQty,
      newQty,
      oldAvgPrice,
      newAvgPrice
    ),
    alvo_1: mergeTradeLevelOptionB(
      existing.alvo_1,
      incoming.alvo_1,
      oldQty,
      newQty,
      oldAvgPrice,
      newAvgPrice
    ),
    alvo_2: mergeTradeLevelOptionB(
      existing.alvo_2,
      incoming.alvo_2,
      oldQty,
      newQty,
      oldAvgPrice,
      newAvgPrice
    ),
    alvo_3: mergeTradeLevelOptionB(
      existing.alvo_3,
      incoming.alvo_3,
      oldQty,
      newQty,
      oldAvgPrice,
      newAvgPrice
    ),
    alvo_4: mergeTradeLevelOptionB(
      existing.alvo_4,
      incoming.alvo_4,
      oldQty,
      newQty,
      oldAvgPrice,
      newAvgPrice
    ),
    alvo_5: mergeTradeLevelOptionB(
      existing.alvo_5,
      incoming.alvo_5,
      oldQty,
      newQty,
      oldAvgPrice,
      newAvgPrice
    ),
    alvo_6: mergeTradeLevelOptionB(
      existing.alvo_6,
      incoming.alvo_6,
      oldQty,
      newQty,
      oldAvgPrice,
      newAvgPrice
    ),
  };
}

function mergeDistinctText(existingText?: string, incomingText?: string): string {
  const a = (existingText || '').trim();
  const b = (incomingText || '').trim();
  if (!a) return b;
  if (!b || a === b) return a;
  return `${a}\n• ${b}`;
}

export function mergeOpenTradePosition(
  existing: Trade,
  incoming: IncomingTradePayload,
  institutions: Instituicao[]
): Trade {
  const oldQty = getActiveTradeQuantity(existing);
  const newQty = Math.max(0, Number(incoming.quantidade) || 0);
  const preview = previewMergedTradePosition(existing, incoming);

  const resolvedAcc = resolveRecordAccount(
    {
      exchange: existing.exchange || incoming.exchange,
      conta_corretora_id: existing.conta_corretora_id || incoming.conta_corretora_id,
      conta_corretora_nome: existing.conta_corretora_nome || incoming.conta_corretora_nome,
    },
    institutions
  );

  const existingDiary = parseNotasObject(existing.notas);
  const incomingDiary = parseNotasObject(incoming.notas);

  const existingHistory = parseTradeEntryHistory(existing.notas);
  const baseHistory: TradeEntrySnapshot[] =
    existingHistory.length > 0
      ? existingHistory
      : [
          {
            data_hora: existing.data_hora,
            preco: existing.preco_compra,
            quantidade: oldQty > 0 ? oldQty : existing.quantidade,
            margem_usd: existing.preco_compra * (oldQty > 0 ? oldQty : existing.quantidade),
            taxa_usd: existing.taxa_corretora_usd || 0,
            stop_loss: existing.stop_loss,
            alvo_1: existing.alvo_1,
          },
        ];

  const incomingHistory = parseTradeEntryHistory(incoming.notas);
  const incomingEntries: TradeEntrySnapshot[] =
    incomingHistory.length > 0
      ? incomingHistory
      : [
          {
            data_hora: incoming.data_hora,
            preco: incoming.preco_compra,
            quantidade: newQty,
            margem_usd: incoming.preco_compra * newQty,
            taxa_usd: incoming.taxa_corretora_usd || 0,
            stop_loss: incoming.stop_loss && incoming.stop_loss > 0 ? incoming.stop_loss : null,
            alvo_1: incoming.alvo_1 && incoming.alvo_1 > 0 ? incoming.alvo_1 : null,
          },
        ];

  const updatedHistory: TradeEntrySnapshot[] = [...baseHistory, ...incomingEntries];

  const isShort = normalizeDirection(existing.tipo_operacao) === 'Short';
  const hasStop = preview.stop_loss !== null && preview.stop_loss > 0;
  const dist = hasStop ? Math.abs(preview.newAvgPrice - preview.stop_loss!) : 0;

  const s1 = hasStop
    ? isShort
      ? preview.newAvgPrice + 0.3 * dist
      : preview.newAvgPrice - 0.3 * dist
    : null;
  const s2 = hasStop
    ? isShort
      ? preview.newAvgPrice + 0.7 * dist
      : preview.newAvgPrice - 0.7 * dist
    : null;
  const s3 = hasStop ? preview.stop_loss : null;

  const calcTargetPct = (target: number | null) => {
    if (!hasStop || dist <= 0 || !target || target <= 0) return null;
    const targetDist = isShort ? preview.newAvgPrice - target : target - preview.newAvgPrice;
    return (targetDist / dist) * 100;
  };

  const mergedClosePercents = mergeTradeTargetClosePercents(
    existing.notas,
    incoming.notas,
    oldQty,
    newQty
  );

  const mergedDiary = {
    ...existingDiary,
    gatilhoEntrada: existingDiary.gatilhoEntrada || incomingDiary.gatilhoEntrada || '',
    analiseContexto: mergeDistinctText(existingDiary.analiseContexto, incomingDiary.analiseContexto),
    acertouSetup: existingDiary.acertouSetup ?? incomingDiary.acertouSetup ?? null,
    seguiuPlano: existingDiary.seguiuPlano ?? incomingDiary.seguiuPlano ?? null,
    erroOperacional: existingDiary.erroOperacional ?? incomingDiary.erroOperacional ?? null,
    notaTrade: existingDiary.notaTrade || incomingDiary.notaTrade || 0,
    emocaoTrade: existingDiary.emocaoTrade ?? incomingDiary.emocaoTrade ?? null,
    disciplinaTrade: existingDiary.disciplinaTrade ?? incomingDiary.disciplinaTrade ?? null,
    licaoAprendida: mergeDistinctText(existingDiary.licaoAprendida, incomingDiary.licaoAprendida),
    intencaoTrade: existingDiary.intencaoTrade || incomingDiary.intencaoTrade || '',
    s1,
    s2,
    s3,
    alvo1Pct: calcTargetPct(preview.alvo_1),
    alvo2Pct: calcTargetPct(preview.alvo_2),
    alvo3Pct: calcTargetPct(preview.alvo_3),
    ...(mergedClosePercents ? { alvosFechamentoPct: mergedClosePercents } : {}),
    entradasHistorico: updatedHistory,
  };

  const totalHistoricalQty =
    existing.quantidade_restante !== undefined
      ? (Number(existing.quantidade) || 0) + newQty
      : preview.totalOpenQty;

  return {
    ...existing,
    conta_corretora_id: resolvedAcc.id || existing.conta_corretora_id,
    conta_corretora_nome: resolvedAcc.nome || existing.conta_corretora_nome,
    moeda: existing.moeda.toUpperCase().trim(),
    preco_compra: preview.newAvgPrice,
    quantidade: totalHistoricalQty,
    quantidade_restante:
      existing.quantidade_restante !== undefined ? preview.totalOpenQty : undefined,
    taxa_corretora_usd: (existing.taxa_corretora_usd || 0) + (incoming.taxa_corretora_usd || 0),
    quantidade_taxa: (existing.quantidade_taxa || 0) + (incoming.quantidade_taxa || 0),
    stop_loss: preview.stop_loss,
    alvo_1: preview.alvo_1,
    alvo_2: preview.alvo_2,
    alvo_3: preview.alvo_3,
    alvo_4: preview.alvo_4,
    alvo_5: preview.alvo_5,
    alvo_6: preview.alvo_6,
    alavancagem: preview.lockedLeverage,
    estrategia: existing.estrategia || incoming.estrategia,
    notas: JSON.stringify(mergedDiary),
  };
}

function tradeToIncomingPayload(trade: Trade): IncomingTradePayload {
  return {
    data_hora: trade.data_hora,
    exchange: trade.exchange,
    conta_corretora_id: trade.conta_corretora_id,
    conta_corretora_nome: trade.conta_corretora_nome,
    moeda: trade.moeda,
    preco_compra: trade.preco_compra,
    quantidade: getActiveTradeQuantity(trade),
    taxa_corretora_usd: trade.taxa_corretora_usd || 0,
    stop_loss: trade.stop_loss,
    alvo_1: trade.alvo_1,
    alvo_2: trade.alvo_2,
    alvo_3: trade.alvo_3,
    alvo_4: trade.alvo_4,
    alvo_5: trade.alvo_5,
    alvo_6: trade.alvo_6,
    tipo_operacao: normalizeDirection(trade.tipo_operacao),
    estrategia: trade.estrategia,
    notas: trade.notas,
    moeda_taxa: trade.moeda_taxa,
    quantidade_taxa: trade.quantidade_taxa,
    alavancagem: trade.alavancagem,
  };
}

/**
 * Consolida automaticamente quaisquer posições abertas compatíveis
 * (mesmo ativo, corretora, conta e direção), mantendo a primeira operação
 * cronologicamente como âncora (data original e alavancagem fixa).
 */
export function consolidateOpenTrades(
  trades: Trade[],
  institutions: Instituicao[]
): { trades: Trade[]; mergedCount: number } {
  const openItems = trades
    .map((trade, index) => ({ trade, index }))
    .filter(({ trade }) => trade.status === 'Aberto');

  if (openItems.length <= 1) {
    return { trades, mergedCount: 0 };
  }

  // Ordem cronológica ascendente; em caso de empate, índice maior (mais antigo na lista prepend) vem primeiro
  openItems.sort((a, b) => {
    const tA = new Date(a.trade.data_hora).getTime() || 0;
    const tB = new Date(b.trade.data_hora).getTime() || 0;
    if (tA !== tB) return tA - tB;
    return b.index - a.index;
  });

  const anchors: Array<{ anchorIndex: number; trade: Trade }> = [];
  const droppedIndices = new Set<number>();
  let mergedCount = 0;

  for (const item of openItems) {
    const matchedAnchor = anchors.find(
      (anchor) =>
        normalizeText(anchor.trade.moeda) === normalizeText(item.trade.moeda) &&
        normalizeText(anchor.trade.exchange) === normalizeText(item.trade.exchange) &&
        normalizeDirection(anchor.trade.tipo_operacao) === normalizeDirection(item.trade.tipo_operacao) &&
        areSameTradeAccount(anchor.trade, item.trade, institutions)
    );

    if (matchedAnchor) {
      matchedAnchor.trade = mergeOpenTradePosition(
        matchedAnchor.trade,
        tradeToIncomingPayload(item.trade),
        institutions
      );
      droppedIndices.add(item.index);
      mergedCount += 1;
    } else {
      anchors.push({ anchorIndex: item.index, trade: item.trade });
    }
  }

  if (mergedCount === 0) {
    return { trades, mergedCount: 0 };
  }

  const anchorMap = new Map<number, Trade>();
  for (const anchor of anchors) {
    anchorMap.set(anchor.anchorIndex, anchor.trade);
  }

  const nextTrades = trades
    .map((t, idx) => (anchorMap.has(idx) ? anchorMap.get(idx)! : t))
    .filter((_, idx) => !droppedIndices.has(idx));

  return { trades: nextTrades, mergedCount };
}

export function parseTradeExitHistory(notas?: string): TradeExitSnapshot[] {
  const parsed = parseNotasObject(notas);
  if (!Array.isArray(parsed.saidasHistorico)) return [];

  return parsed.saidasHistorico
    .filter(
      (item: any) =>
        item &&
        typeof item === 'object' &&
        Number.isFinite(Number(item.preco_saida)) &&
        Number(item.preco_saida) > 0 &&
        Number.isFinite(Number(item.quantidade_realizada)) &&
        Number(item.quantidade_realizada) > 0
    )
    .map((item: any) => ({
      data_hora: String(item.data_hora || ''),
      tipo: item.tipo === 'TOTAL' ? 'TOTAL' : 'PARCIAL',
      preco_saida: Number(item.preco_saida),
      quantidade_realizada: Number(item.quantidade_realizada),
      quantidade_restante_pos: Number(item.quantidade_restante_pos ?? 0),
      pnl_realizado_usd: Number(item.pnl_realizado_usd ?? 0),
      taxa_proporcional_usd: Number(item.taxa_proporcional_usd ?? 0),
      taxa_saida_usd: Number(item.taxa_saida_usd ?? 0),
      funding_ajuste_usd: Number(item.funding_ajuste_usd ?? 0),
      pnl_corretora_override_usd:
        item.pnl_corretora_override_usd !== undefined && item.pnl_corretora_override_usd !== null
          ? Number(item.pnl_corretora_override_usd)
          : null,
      ajuste_manual_usd: Number(item.ajuste_manual_usd ?? 0),
      alvo_label: item.alvo_label ? String(item.alvo_label) : null,
      stop_loss_rebalanceado:
        item.stop_loss_rebalanceado !== undefined && item.stop_loss_rebalanceado !== null
          ? Number(item.stop_loss_rebalanceado)
          : null,
    }));
}

export function getRemainingTradeFee(
  trade: Pick<Trade, 'taxa_corretora_usd' | 'notas' | 'status'>
): number {
  const totalFee = Number(trade.taxa_corretora_usd) || 0;
  if (totalFee <= 0 || trade.status !== 'Aberto') return 0;
  const exits = parseTradeExitHistory(trade.notas);
  if (exits.length === 0) return totalFee;
  const deducted = exits.reduce(
    (acc, ex) => acc + (Number(ex.taxa_proporcional_usd) || 0) + (Number(ex.taxa_saida_usd) || 0),
    0
  );
  return Math.max(0, Number((totalFee - deducted).toFixed(8)));
}

export function rebalanceTargetClosePercentsAfterPartialExit(
  trade: Pick<Trade, 'alvo_1' | 'alvo_2' | 'alvo_3' | 'alvo_4' | 'alvo_5' | 'alvo_6' | 'notas'>,
  hitTargetIndex: number | null = null
): Array<number | null> | undefined {
  const currentPcts = parseTradeTargetClosePercents(trade.notas);
  const hasAny = currentPcts.some((v) => v !== null && v > 0);
  if (!hasAny) return undefined;

  const targetPrices = [
    trade.alvo_1,
    trade.alvo_2,
    trade.alvo_3,
    trade.alvo_4,
    trade.alvo_5,
    trade.alvo_6,
  ];

  const nextPcts: Array<number | null> = [...currentPcts];
  if (hitTargetIndex !== null && hitTargetIndex >= 0 && hitTargetIndex < 6) {
    nextPcts[hitTargetIndex] = null;
  }

  const remainingIndices: number[] = [];
  let remainingSum = 0;

  for (let i = 0; i < 6; i++) {
    const price = Number(targetPrices[i]) || 0;
    const pct = nextPcts[i];
    if (price > 0 && pct !== null && pct > 0) {
      remainingIndices.push(i);
      remainingSum += pct;
    } else if (i === hitTargetIndex || price <= 0) {
      nextPcts[i] = null;
    }
  }

  if (remainingIndices.length === 0 || remainingSum <= 0) {
    return nextPcts;
  }

  let running = 0;
  remainingIndices.forEach((idx, pos) => {
    if (pos === remainingIndices.length - 1) {
      nextPcts[idx] = Math.max(0, Number((100 - running).toFixed(2)));
    } else {
      const scaled = Number(((nextPcts[idx]! / remainingSum) * 100).toFixed(2));
      nextPcts[idx] = scaled;
      running += scaled;
    }
  });

  return nextPcts;
}

export interface ApplyTradeExitInput {
  mode: 'TOTAL' | 'PARCIAL';
  exitPrice: number;
  exitDate: string;
  exitQty: number;
  exitFeeUsd?: number;
  fundingAdjustmentUsd?: number;
  overrideNetPnlUsd?: number | null;
  newStopLoss?: number | null;
  rebalanceRemainingTargets?: boolean;
  hitTargetIndex?: number | null;
  overrideTargetClosePercents?: Array<number | null>;
  diaryUpdate?: Partial<TradeDiaryFields>;
}

export interface ApplyTradeExitResult {
  updatedTrade: Trade;
  exitPnl: number;
  grossPnl: number;
  taxaProporcional: number;
  exitFeeUsd: number;
  fundingAdjustmentUsd: number;
  manualAdjustmentUsd: number;
  isFullClose: boolean;
  newRemaining: number;
}

export function applyTradeExit(trade: Trade, input: ApplyTradeExitInput): ApplyTradeExitResult {
  const currentRemaining = getActiveTradeQuantity(trade);
  const exitPrice = Number(input.exitPrice) || 0;
  const requestedQty =
    input.mode === 'TOTAL'
      ? currentRemaining
      : Math.min(currentRemaining, Math.max(0, Number(input.exitQty) || 0));

  const rawRemaining = Math.max(0, currentRemaining - requestedQty);
  const isFullClose = input.mode === 'TOTAL' || rawRemaining <= 1e-8;
  const newRemaining = isFullClose ? 0 : Number(rawRemaining.toFixed(8));
  const realizedQty = isFullClose ? currentRemaining : requestedQty;

  const remainingFee = getRemainingTradeFee(trade);
  const ratioClosed = currentRemaining > 0 ? Math.min(1, realizedQty / currentRemaining) : 1;
  const taxaProporcional = isFullClose
    ? remainingFee
    : Number((remainingFee * ratioClosed).toFixed(8));

  const exitFeeUsd = Math.max(0, Number(input.exitFeeUsd) || 0);
  const fundingAdjustmentUsd = Number.isFinite(Number(input.fundingAdjustmentUsd))
    ? Number(input.fundingAdjustmentUsd)
    : 0;

  const mult = getTradeLeverage(trade);
  const isShort = normalizeDirection(trade.tipo_operacao) === 'Short';
  const grossPnl = isShort
    ? (trade.preco_compra - exitPrice) * realizedQty * mult
    : (exitPrice - trade.preco_compra) * realizedQty * mult;
  const calculatedNetPnl = grossPnl - taxaProporcional - exitFeeUsd + fundingAdjustmentUsd;
  const hasOverride =
    input.overrideNetPnlUsd !== undefined &&
    input.overrideNetPnlUsd !== null &&
    Number.isFinite(Number(input.overrideNetPnlUsd));
  const exitPnl = Number((hasOverride ? Number(input.overrideNetPnlUsd) : calculatedNetPnl).toFixed(6));
  const manualAdjustmentUsd = hasOverride
    ? Number((exitPnl - calculatedNetPnl).toFixed(6))
    : 0;
  const totalRealizedPnl = Number(((Number(trade.pnl_realizado) || 0) + exitPnl).toFixed(6));
  const updatedTotalFeeUsd = Number(((Number(trade.taxa_corretora_usd) || 0) + exitFeeUsd).toFixed(8));

  const updatedStopLoss =
    !isFullClose && input.newStopLoss !== undefined ? input.newStopLoss : trade.stop_loss;

  const diary = parseNotasObject(trade.notas);
  const existingExitHistory = parseTradeExitHistory(trade.notas);
  const exitSnapshot: TradeExitSnapshot = {
    data_hora: input.exitDate,
    tipo: isFullClose ? 'TOTAL' : 'PARCIAL',
    preco_saida: exitPrice,
    quantidade_realizada: Number(realizedQty.toFixed(8)),
    quantidade_restante_pos: newRemaining,
    pnl_realizado_usd: exitPnl,
    taxa_proporcional_usd: taxaProporcional,
    taxa_saida_usd: Number(exitFeeUsd.toFixed(8)),
    funding_ajuste_usd: Number(fundingAdjustmentUsd.toFixed(8)),
    pnl_corretora_override_usd: hasOverride ? exitPnl : null,
    ajuste_manual_usd: manualAdjustmentUsd,
    alvo_label:
      input.hitTargetIndex !== null && input.hitTargetIndex !== undefined
        ? `Alvo ${input.hitTargetIndex + 1}`
        : null,
    stop_loss_rebalanceado:
      !isFullClose && input.newStopLoss !== undefined ? updatedStopLoss : null,
  };

  let nextClosePercents = diary.alvosFechamentoPct;
  if (!isFullClose) {
    if (input.overrideTargetClosePercents) {
      nextClosePercents = input.overrideTargetClosePercents;
    } else if (input.rebalanceRemainingTargets !== false) {
      const rebalanced = rebalanceTargetClosePercentsAfterPartialExit(
        trade,
        input.hitTargetIndex ?? null
      );
      if (rebalanced) {
        nextClosePercents = rebalanced;
      }
    }
  }

  const hasStop = updatedStopLoss !== null && updatedStopLoss > 0;
  const dist = hasStop ? Math.abs(trade.preco_compra - updatedStopLoss!) : 0;
  const s1 = hasStop
    ? isShort
      ? trade.preco_compra + 0.3 * dist
      : trade.preco_compra - 0.3 * dist
    : null;
  const s2 = hasStop
    ? isShort
      ? trade.preco_compra + 0.7 * dist
      : trade.preco_compra - 0.7 * dist
    : null;
  const s3 = hasStop ? updatedStopLoss : null;

  const calcTargetPct = (target: number | null) => {
    if (!hasStop || dist <= 0 || !target || target <= 0) return null;
    const targetDist = isShort ? trade.preco_compra - target : target - trade.preco_compra;
    return (targetDist / dist) * 100;
  };

  const updatedDiary = {
    ...diary,
    ...(input.diaryUpdate || {}),
    ...(hasStop ? { s1, s2, s3 } : {}),
    alvo1Pct: calcTargetPct(trade.alvo_1),
    alvo2Pct: calcTargetPct(trade.alvo_2),
    alvo3Pct: calcTargetPct(trade.alvo_3),
    ...(nextClosePercents !== undefined ? { alvosFechamentoPct: nextClosePercents } : {}),
    saidasHistorico: [...existingExitHistory, exitSnapshot],
  };

  const finalizedStatus = totalRealizedPnl >= 0 ? ('Fechado_Gain' as const) : ('Fechado_Loss' as const);
  const trackRes = calculateTradeTrack({
    compra: trade.preco_compra,
    cotacao: exitPrice,
    stopLoss: updatedStopLoss || 0,
    targets: [trade.alvo_1, trade.alvo_2, trade.alvo_3, trade.alvo_4, trade.alvo_5, trade.alvo_6],
    direcao: isShort ? 'SHORT' : 'LONG',
    status: isFullClose ? (totalRealizedPnl >= 0 ? 'WIN' : 'LOSS') : 'ABERTO',
    pnl: isFullClose ? totalRealizedPnl : exitPnl,
    quantidade: isFullClose ? trade.quantidade : newRemaining,
    alavancagem: mult,
    precoSaida: exitPrice,
  });

  const updatedTrade: Trade = {
    ...trade,
    taxa_corretora_usd: updatedTotalFeeUsd,
    stop_loss: updatedStopLoss,
    quantidade_restante: newRemaining,
    pnl_realizado: totalRealizedPnl,
    status: isFullClose ? finalizedStatus : trade.status,
    preco_saida: isFullClose ? exitPrice : trade.preco_saida,
    trackPosicao: Math.round(trackRes.markerPercent),
    notas: JSON.stringify(updatedDiary),
  };

  return {
    updatedTrade,
    exitPnl,
    grossPnl: Number(grossPnl.toFixed(6)),
    taxaProporcional,
    exitFeeUsd: Number(exitFeeUsd.toFixed(8)),
    fundingAdjustmentUsd: Number(fundingAdjustmentUsd.toFixed(8)),
    manualAdjustmentUsd,
    isFullClose,
    newRemaining,
  };
}

export function collectTradeAlertTriggers(
  trades: Trade[],
  coinPrices: CoinPrice[]
): PendingExitRequest[] {
  const requests: PendingExitRequest[] = [];

  for (const trade of trades) {
    if (trade.status !== 'Aberto') continue;
    const coinPriceObj = coinPrices.find(
      (c) => c.moeda.toUpperCase() === trade.moeda.toUpperCase()
    );
    if (!coinPriceObj) continue;

    const currentPrice = coinPriceObj.current_price;
    const isShort = trade.tipo_operacao === 'Short';

    if (trade.stop_loss !== null && trade.stop_loss > 0) {
      const isStopHit = isShort
        ? currentPrice >= trade.stop_loss
        : currentPrice <= trade.stop_loss;
      if (isStopHit) {
        requests.push({
          alertId: `sl-${trade.id}-${trade.stop_loss}`,
          tradeId: trade.id,
          triggerType: 'stop_loss',
          triggerPrice: trade.stop_loss,
        });
      }
    }

    const targetDefs = [
      { level: 1, val: trade.alvo_1 },
      { level: 2, val: trade.alvo_2 },
      { level: 3, val: trade.alvo_3 },
      { level: 4, val: trade.alvo_4 },
      { level: 5, val: trade.alvo_5 },
      { level: 6, val: trade.alvo_6 },
    ];
    const registeredTargets = targetDefs.filter((t) => t.val !== null && Number(t.val) > 0);
    if (registeredTargets.length > 0) {
      const lastDefinedTarget = registeredTargets[registeredTargets.length - 1];
      const hitTargets = registeredTargets.filter((t) =>
        isShort ? currentPrice <= Number(t.val) : currentPrice >= Number(t.val)
      );
      if (hitTargets.length > 0) {
        const highestHit = hitTargets[hitTargets.length - 1];
        const isTerminal =
          highestHit.level === 6 || highestHit.level === lastDefinedTarget.level;
        requests.push({
          alertId: `target-${trade.id}-${highestHit.level}-${highestHit.val}`,
          tradeId: trade.id,
          triggerType: 'target',
          triggerPrice: Number(highestHit.val),
          targetLevel: highestHit.level,
          isTerminalTarget: isTerminal,
        });
      }
    }
  }

  return requests;
}


