import { Trade, Hold, CoinPrice } from '../types';
import { formatDateTimeDDMMAAHHMM } from './dateFormat';

export type PortfolioScope = 'all' | 'trades' | 'hold';
export type DisplayCurrency = 'USD' | 'BRL';

export interface SpotAssetSummary {
  moeda: string;
  netQty: number;
  avgEntryPrice: number;
  investedUsd: number;
  currentPrice: number;
  currentValueUsd: number;
  unrealizedPnlUsd: number;
  realizedPnlUsd: number;
}

export interface PortfolioSnapshot {
  scope: PortfolioScope;
  netWorthUsd: number;
  totalInvestedUsd: number;
  openValueUsd: number;
  openPnlUsd: number;
  realizedPnlUsd: number;
  totalPnlUsd: number;
  roiPercent: number;
  tradesNetWorthUsd: number;
  spotNetWorthUsd: number;
  tradesInvestedUsd: number;
  spotInvestedUsd: number;
  openTradesCount: number;
  closedTradesCount: number;
  winningTradesCount: number;
  totalTradesCount: number;
  winRatePercent: number;
  profitFactor: string;
  maxDrawdownPercent: number;
  openStopRiskUsd: number;
  openTradesWithoutStop: number;
  spotAssetsCount: number;
  allocations: Array<{ name: string; valueUsd: number }>;
  totalAllocationUsd: number;
  performanceHistory: Array<{ data: string; valor: number }>;
}

const STABLE_COINS = new Set(['USDT', 'USDC', 'USD', 'DAI', 'FDUSD']);

export function resolveLivePrice(moeda: string, coinPrices: CoinPrice[], fallbackPrice = 0): number {
  const sym = (moeda || '').trim().toUpperCase();
  if (STABLE_COINS.has(sym)) return 1.0;
  const found = coinPrices.find((c) => c.moeda.toUpperCase() === sym);
  if (found && found.current_price > 0) return found.current_price;
  return fallbackPrice;
}

/**
 * Calcula posição líquida agregada por ativo no Portfólio Spot (Hold).
 */
export function calculateSpotSummary(holds: Hold[], coinPrices: CoinPrice[]): {
  assets: SpotAssetSummary[];
  investedUsd: number;
  currentValueUsd: number;
  unrealizedPnlUsd: number;
  realizedPnlUsd: number;
} {
  const sorted = [...holds].sort((a, b) => {
    const tDiff = (new Date(a.data_hora).getTime() || 0) - (new Date(b.data_hora).getTime() || 0);
    if (tDiff !== 0) return tDiff;
    const seqDiff = (a.ordem_sequencia ?? 0) - (b.ordem_sequencia ?? 0);
    if (seqDiff !== 0) return seqDiff;
    return (a.is_fecho ? 0 : 1) - (b.is_fecho ? 0 : 1);
  });

  type BrokerCycleState = {
    moeda: string;
    side: 'Long' | 'Short' | null;
    qty: number;
    costBasisUsd: number;
    openRealizedUsd: number;
    closedRealizedUsd: number;
    lastPrice: number;
  };

  const brokerBuckets = new Map<string, BrokerCycleState>();

  for (const h of sorted) {
    const sym = (h.moeda || '').trim().toUpperCase();
    if (!sym) continue;
    const broker = (h.exchange || 'Outra').trim().toLowerCase();
    const accountKey = (h.conta_corretora_id || h.conta_corretora_nome || 'default').trim().toLowerCase();
    const key = `${sym}::${broker}::${accountKey}`;

    const state: BrokerCycleState = brokerBuckets.get(key) || {
      moeda: sym,
      side: null,
      qty: 0,
      costBasisUsd: 0,
      openRealizedUsd: 0,
      closedRealizedUsd: 0,
      lastPrice: h.preco_compra,
    };

    const q = h.quantidade;
    const p = h.preco_compra;
    state.lastPrice = p || state.lastPrice;

    if (state.side === null) {
      const openingShort =
        h.tipo_posicao !== undefined ? h.tipo_posicao === 'Short' : h.tipo === 'Venda';
      const txCost = h.valor_investido > 0 ? h.valor_investido : q * p;
      state.side = openingShort ? 'Short' : 'Long';
      state.qty = q;
      state.costBasisUsd = txCost;
      state.openRealizedUsd = 0;
    } else if (state.side === 'Long') {
      if (h.tipo === 'Compra') {
        const txCost = h.valor_investido > 0 ? h.valor_investido : q * p;
        state.qty += q;
        state.costBasisUsd += txCost;
      } else {
        const soldQty = h.is_fecho ? state.qty : Math.min(q, state.qty);
        const costRemoved =
          h.valor_posicao_reduzido !== undefined
            ? Math.min(state.costBasisUsd, h.valor_posicao_reduzido)
            : state.qty > 0
            ? (state.costBasisUsd / state.qty) * soldQty
            : 0;
        const realized =
          h.pnl_realizado !== undefined
            ? h.pnl_realizado
            : (h.valor_investido > 0 ? h.valor_investido : soldQty * p) - costRemoved;

        state.openRealizedUsd += realized;
        state.qty = h.is_fecho ? 0 : Math.max(0, state.qty - soldQty);
        state.costBasisUsd = h.is_fecho ? 0 : Math.max(0, state.costBasisUsd - costRemoved);
      }
    } else {
      if (h.tipo === 'Venda') {
        const txCost = h.valor_investido > 0 ? h.valor_investido : q * p;
        state.qty += q;
        state.costBasisUsd += txCost;
      } else {
        const closedQty = h.is_fecho ? state.qty : Math.min(q, state.qty);
        const costRemoved =
          h.valor_posicao_reduzido !== undefined
            ? Math.min(state.costBasisUsd, h.valor_posicao_reduzido)
            : state.qty > 0
            ? (state.costBasisUsd / state.qty) * closedQty
            : 0;
        const realized =
          h.pnl_realizado !== undefined
            ? h.pnl_realizado
            : costRemoved - (h.valor_investido > 0 ? h.valor_investido : closedQty * p);

        state.openRealizedUsd += realized;
        state.qty = h.is_fecho ? 0 : Math.max(0, state.qty - closedQty);
        state.costBasisUsd = h.is_fecho ? 0 : Math.max(0, state.costBasisUsd - costRemoved);
      }
    }

    if (state.side !== null && (h.is_fecho || state.qty <= 1e-7)) {
      state.closedRealizedUsd += state.openRealizedUsd;
      state.side = null;
      state.qty = 0;
      state.costBasisUsd = 0;
      state.openRealizedUsd = 0;
    }

    brokerBuckets.set(key, state);
  }

  const assetTotals = new Map<
    string,
    {
      netQty: number;
      costBasisUsd: number;
      currentValueUsd: number;
      unrealizedPnlUsd: number;
      realizedPnlUsd: number;
      lastPrice: number;
    }
  >();

  let realizedPnlUsd = 0;

  for (const state of brokerBuckets.values()) {
    const bucketTotalRealized = state.closedRealizedUsd + state.openRealizedUsd;
    realizedPnlUsd += bucketTotalRealized;

    const existing = assetTotals.get(state.moeda) || {
      netQty: 0,
      costBasisUsd: 0,
      currentValueUsd: 0,
      unrealizedPnlUsd: 0,
      realizedPnlUsd: 0,
      lastPrice: state.lastPrice,
    };
    existing.realizedPnlUsd += bucketTotalRealized;
    existing.lastPrice = state.lastPrice || existing.lastPrice;

    if (state.qty > 1e-7 && state.side !== null) {
      const avgEntry = state.costBasisUsd / state.qty;
      const currentPrice = resolveLivePrice(state.moeda, coinPrices, avgEntry || state.lastPrice);
      const valUsd =
        state.side === 'Short'
          ? Math.max(0, state.costBasisUsd + (avgEntry - currentPrice) * state.qty)
          : state.qty * currentPrice;
      const unPnl = valUsd - state.costBasisUsd;

      existing.netQty += state.qty;
      existing.costBasisUsd += state.costBasisUsd;
      existing.currentValueUsd += valUsd;
      existing.unrealizedPnlUsd += unPnl;
    }

    assetTotals.set(state.moeda, existing);
  }

  const assets: SpotAssetSummary[] = [];
  let investedUsd = 0;
  let currentValueUsd = 0;
  let unrealizedPnlUsd = 0;

  for (const [moeda, agg] of assetTotals.entries()) {
    if (agg.netQty <= 1e-7) continue;
    const avgEntryPrice = agg.netQty > 0 ? agg.costBasisUsd / agg.netQty : 0;
    const currentPrice = resolveLivePrice(moeda, coinPrices, avgEntryPrice || agg.lastPrice);

    investedUsd += agg.costBasisUsd;
    currentValueUsd += agg.currentValueUsd;
    unrealizedPnlUsd += agg.unrealizedPnlUsd;

    assets.push({
      moeda,
      netQty: agg.netQty,
      avgEntryPrice,
      investedUsd: agg.costBasisUsd,
      currentPrice,
      currentValueUsd: agg.currentValueUsd,
      unrealizedPnlUsd: agg.unrealizedPnlUsd,
      realizedPnlUsd: agg.realizedPnlUsd,
    });
  }

  return {
    assets,
    investedUsd,
    currentValueUsd,
    unrealizedPnlUsd,
    realizedPnlUsd,
  };
}

export function getTradeLeverage(trade: Pick<Trade, 'alavancagem'>): number {
  const lev = Number(trade.alavancagem);
  return Number.isFinite(lev) && lev > 1 ? lev : 1;
}

function getOpenTradeRemainingFee(trade: Pick<Trade, 'taxa_corretora_usd' | 'notas' | 'status'>): number {
  const totalFee = Number(trade.taxa_corretora_usd) || 0;
  if (totalFee <= 0 || trade.status !== 'Aberto') return 0;
  if (!trade.notas || !trade.notas.trim().startsWith('{')) return totalFee;
  try {
    const parsed = JSON.parse(trade.notas);
    if (!Array.isArray(parsed?.saidasHistorico) || parsed.saidasHistorico.length === 0) {
      return totalFee;
    }
    const deducted = parsed.saidasHistorico.reduce(
      (acc: number, ex: any) =>
        acc + (Number(ex?.taxa_proporcional_usd) || 0) + (Number(ex?.taxa_saida_usd) || 0),
      0
    );
    return Math.max(0, Number((totalFee - deducted).toFixed(8)));
  } catch {
    return totalFee;
  }
}

/**
 * Motor financeiro unificado de Operações (Trades) + Portfólio Spot (Hold).
 */
export function calculatePortfolioSnapshot(
  trades: Trade[],
  holds: Hold[],
  coinPrices: CoinPrice[],
  scope: PortfolioScope = 'all',
  simulatedActivePnL = 0
): PortfolioSnapshot {
  let tradesInvestedUsd = 0;
  let tradesOpenValueUsd = 0;
  let tradesOpenPnlUsd = 0;
  let tradesRealizedPnlUsd = 0;
  let openStopRiskUsd = 0;
  let openTradesWithoutStop = 0;

  const allocationMap = new Map<string, number>();

  for (const trade of trades) {
    const qty = trade.quantidade_restante !== undefined ? trade.quantidade_restante : trade.quantidade;
    const remainingFee = trade.status === 'Aberto' ? getOpenTradeRemainingFee(trade) : 0;
    const cost = trade.preco_compra * qty + remainingFee;
    const mult = getTradeLeverage(trade);

    if (trade.status === 'Aberto') {
      const currentPrice = resolveLivePrice(trade.moeda, coinPrices, trade.preco_compra);
      const isShort = trade.tipo_operacao === 'Short';
      const unrealized = isShort
        ? (trade.preco_compra - currentPrice) * qty * mult - remainingFee
        : (currentPrice - trade.preco_compra) * qty * mult - remainingFee;

      const positionValue = Math.max(0, cost + unrealized);
      tradesInvestedUsd += cost;
      tradesOpenValueUsd += positionValue;
      tradesOpenPnlUsd += unrealized;

      if (scope === 'all' || scope === 'trades') {
        const sym = trade.moeda.toUpperCase();
        allocationMap.set(sym, (allocationMap.get(sym) || 0) + positionValue);
      }

      if (trade.stop_loss !== null && trade.stop_loss > 0) {
        const stopPnl = isShort
          ? (trade.preco_compra - trade.stop_loss) * qty * mult - remainingFee
          : (trade.stop_loss - trade.preco_compra) * qty * mult - remainingFee;
        if (stopPnl < 0) {
          openStopRiskUsd += Math.abs(stopPnl);
        }
      } else {
        openTradesWithoutStop += 1;
      }
    } else {
      tradesRealizedPnlUsd += Number(trade.pnl_realizado) || 0;
    }
  }

  const spotSummary = calculateSpotSummary(holds, coinPrices);
  if (scope === 'all' || scope === 'hold') {
    for (const asset of spotSummary.assets) {
      allocationMap.set(asset.moeda, (allocationMap.get(asset.moeda) || 0) + asset.currentValueUsd);
    }
  }

  const openTradesCount = trades.filter((t) => t.status === 'Aberto').length;
  const closedTrades = trades.filter((t) => t.status !== 'Aberto');
  const winningTradesCount = closedTrades.filter(
    (t) => t.status === 'Fechado_Gain' || t.pnl_realizado > 0
  ).length;
  const winRatePercent =
    closedTrades.length > 0 ? Number(((winningTradesCount / closedTrades.length) * 100).toFixed(1)) : 0;

  // Profit factor e drawdown sobre histórico de trades realizados
  const sortedTrades = [...trades].sort(
    (a, b) => new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime()
  );
  let grossProfit = 0;
  let grossLoss = 0;
  let peak = 0;
  let running = 0;
  let maxDd = 0;
  const historyPoints: Array<{ data: string; valor: number }> = [];

  for (const t of sortedTrades) {
    const pnl = Number(t.pnl_realizado) || 0;
    if (pnl > 0) grossProfit += pnl;
    else if (pnl < 0) grossLoss += Math.abs(pnl);

    running += pnl;
    if (running > peak) peak = running;
    if (peak > 0) {
      const dd = ((peak - running) / peak) * 100;
      if (dd > maxDd) maxDd = dd;
    }

    const formatted = formatDateTimeDDMMAAHHMM(t.data_hora);
    historyPoints.push({
      data: formatted !== '—' ? formatted : `#${historyPoints.length + 1}`,
      valor: Number(running.toFixed(2)),
    });
  }

  const profitFactor =
    grossLoss === 0 ? (grossProfit > 0 ? '∞' : '0.00') : (grossProfit / grossLoss).toFixed(2);

  const tradesNetWorthUsd = tradesOpenValueUsd + tradesRealizedPnlUsd + simulatedActivePnL;
  const spotNetWorthUsd = spotSummary.currentValueUsd + spotSummary.realizedPnlUsd;

  let totalInvestedUsd = 0;
  let openValueUsd = 0;
  let openPnlUsd = 0;
  let realizedPnlUsd = 0;
  let netWorthUsd = 0;

  if (scope === 'trades') {
    totalInvestedUsd = tradesInvestedUsd;
    openValueUsd = tradesOpenValueUsd;
    openPnlUsd = tradesOpenPnlUsd + simulatedActivePnL;
    realizedPnlUsd = tradesRealizedPnlUsd;
    netWorthUsd = tradesNetWorthUsd;
  } else if (scope === 'hold') {
    totalInvestedUsd = spotSummary.investedUsd;
    openValueUsd = spotSummary.currentValueUsd;
    openPnlUsd = spotSummary.unrealizedPnlUsd;
    realizedPnlUsd = spotSummary.realizedPnlUsd;
    netWorthUsd = spotNetWorthUsd;
  } else {
    totalInvestedUsd = tradesInvestedUsd + spotSummary.investedUsd;
    openValueUsd = tradesOpenValueUsd + spotSummary.currentValueUsd;
    openPnlUsd = tradesOpenPnlUsd + spotSummary.unrealizedPnlUsd + simulatedActivePnL;
    realizedPnlUsd = tradesRealizedPnlUsd + spotSummary.realizedPnlUsd;
    netWorthUsd = tradesNetWorthUsd + spotNetWorthUsd;
  }

  const totalPnlUsd = openPnlUsd + realizedPnlUsd;
  const roiPercent = totalInvestedUsd > 0 ? (totalPnlUsd / totalInvestedUsd) * 100 : 0;

  const allocations = Array.from(allocationMap.entries())
    .map(([name, valueUsd]) => ({ name, valueUsd: Number(valueUsd.toFixed(2)) }))
    .filter((a) => a.valueUsd > 0)
    .sort((a, b) => b.valueUsd - a.valueUsd);

  const totalAllocationUsd = allocations.reduce((acc, item) => acc + item.valueUsd, 0);

  const performanceHistory =
    scope === 'hold'
      ? [
          { data: 'Custo Spot', valor: Number(spotSummary.investedUsd.toFixed(2)) },
          { data: 'Valor Atual', valor: Number(spotSummary.currentValueUsd.toFixed(2)) },
        ]
      : historyPoints.length > 0
      ? [{ data: 'Início', valor: 0 }, ...historyPoints]
      : [
          { data: 'Início', valor: 0 },
          { data: 'Atual', valor: 0 },
        ];

  return {
    scope,
    netWorthUsd,
    totalInvestedUsd,
    openValueUsd,
    openPnlUsd,
    realizedPnlUsd,
    totalPnlUsd,
    roiPercent,
    tradesNetWorthUsd,
    spotNetWorthUsd,
    tradesInvestedUsd,
    spotInvestedUsd: spotSummary.investedUsd,
    openTradesCount,
    closedTradesCount: closedTrades.length,
    winningTradesCount,
    totalTradesCount: trades.length,
    winRatePercent,
    profitFactor,
    maxDrawdownPercent: Number(maxDd.toFixed(2)),
    openStopRiskUsd,
    openTradesWithoutStop,
    spotAssetsCount: spotSummary.assets.length,
    allocations,
    totalAllocationUsd,
    performanceHistory,
  };
}

export function formatMoneyValue(
  amountUsd: number,
  currency: DisplayCurrency,
  usdBrlRate: number,
  options: { signed?: boolean; compact?: boolean; maximumFractionDigits?: number } = {}
): string {
  const rate = currency === 'BRL' ? (usdBrlRate > 0 ? usdBrlRate : 5.75) : 1;
  const converted = amountUsd * rate;
  const absVal = Math.abs(converted);
  const maxFrac = options.maximumFractionDigits ?? (options.compact ? 0 : 2);
  const minFrac = options.compact ? 0 : Math.min(2, maxFrac);

  const formattedNum =
    currency === 'BRL'
      ? absVal.toLocaleString('pt-BR', { minimumFractionDigits: minFrac, maximumFractionDigits: maxFrac })
      : absVal.toLocaleString('en-US', { minimumFractionDigits: minFrac, maximumFractionDigits: maxFrac });

  const symbol = currency === 'BRL' ? 'R$ ' : '$';
  if (options.signed) {
    const sign = converted >= 0 ? '+' : '-';
    return `${sign}${symbol}${formattedNum}`;
  }
  return converted < 0 ? `-${symbol}${formattedNum}` : `${symbol}${formattedNum}`;
}
