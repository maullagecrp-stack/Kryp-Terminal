import React, { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Briefcase,
  Plus,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import { Trade, Hold, CoinPrice, Instituicao } from '../types';
import CryptoTokenIcon from './CryptoTokenIcon';
import InstitutionIcon from './InstitutionIcon';
import { resolveRecordAccount } from '../lib/institutionAccounts';
import {
  calculatePortfolioSnapshot,
  calculateSpotSummary,
  DisplayCurrency,
  formatMoneyValue,
  PortfolioScope,
} from '../lib/portfolioMath';

interface DashboardViewProps {
  trades: Trade[];
  holds: Hold[];
  coinPrices: CoinPrice[];
  institutions?: Instituicao[];
  isSimulating: boolean;
  simulatedActivePnL: number;
  currency: DisplayCurrency;
  onCurrencyChange: (currency: DisplayCurrency) => void;
  usdBrlRate: number;
  usdBrlSource?: string;
  onLaunchTradeClick?: () => void;
  onLaunchHoldClick?: () => void;
  theme?: 'light' | 'dark';
}

export default function DashboardView({
  trades,
  holds,
  coinPrices,
  institutions = [],
  isSimulating,
  simulatedActivePnL,
  currency,
  onCurrencyChange,
  usdBrlRate,
  usdBrlSource,
  onLaunchTradeClick,
  onLaunchHoldClick,
  theme = 'dark',
}: DashboardViewProps) {
  const [scope, setScope] = useState<PortfolioScope>('all');
  const [institutionFilter, setInstitutionFilter] = useState<string>('Todos');
  const [accountFilter, setAccountFilter] = useState<string>('Todos');
  const [showZeroAccounts, setShowZeroAccounts] = useState<boolean>(false);

  const availableInstitutions = React.useMemo(() => {
    const map = new Map<string, string>();
    institutions.forEach((i) => map.set(i.nome.trim().toLowerCase(), i.nome));
    trades.forEach((t) => {
      if (t.exchange) {
        const key = t.exchange.trim().toLowerCase();
        if (!map.has(key)) map.set(key, t.exchange.trim());
      }
    });
    holds.forEach((h) => {
      if (h.exchange) {
        const key = h.exchange.trim().toLowerCase();
        if (!map.has(key)) map.set(key, h.exchange.trim());
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [institutions, trades, holds]);

  const accountFilterOptions = React.useMemo(() => {
    const options = new Map<string, { filterKey: string; label: string; instName: string; accountKey: string; accountName: string }>();

    const registerOption = (instName: string, accountKey: string, accountName: string, codigoId?: string) => {
      const instKey = instName.trim().toLowerCase();
      if (institutionFilter !== 'Todos' && instKey !== institutionFilter.trim().toLowerCase()) {
        return;
      }
      const filterKey = `${instKey}:::${accountKey}`;
      if (!options.has(filterKey)) {
        const idSuffix = codigoId ? ` (${codigoId})` : '';
        const label =
          institutionFilter === 'Todos'
            ? `${instName} • ${accountName}${idSuffix}`
            : `${accountName}${idSuffix}`;
        options.set(filterKey, { filterKey, label, instName, accountKey, accountName });
      }
    };

    institutions.forEach((inst) => {
      (inst.contas || []).forEach((acc) => {
        registerOption(inst.nome, acc.id, acc.nome_conta, acc.codigo_id);
      });
    });

    trades.forEach((t) => {
      const resolved = resolveRecordAccount(t, institutions);
      registerOption(t.exchange || 'Outra', resolved.key, resolved.nome);
    });

    holds.forEach((h) => {
      const resolved = resolveRecordAccount(h, institutions);
      registerOption(h.exchange || 'Outra', resolved.key, resolved.nome);
    });

    return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [institutions, trades, holds, institutionFilter]);

  const filteredTrades = React.useMemo(() => {
    return trades.filter((t) => {
      const instName = (t.exchange || 'Outra').trim();
      const instKey = instName.toLowerCase();
      if (institutionFilter !== 'Todos' && instKey !== institutionFilter.trim().toLowerCase()) {
        return false;
      }
      if (accountFilter !== 'Todos') {
        const resolved = resolveRecordAccount(t, institutions);
        const filterKey = `${instKey}:::${resolved.key}`;
        if (filterKey !== accountFilter) return false;
      }
      return true;
    });
  }, [trades, institutions, institutionFilter, accountFilter]);

  const filteredHolds = React.useMemo(() => {
    return holds.filter((h) => {
      const instName = (h.exchange || 'Outra').trim();
      const instKey = instName.toLowerCase();
      if (institutionFilter !== 'Todos' && instKey !== institutionFilter.trim().toLowerCase()) {
        return false;
      }
      if (accountFilter !== 'Todos') {
        const resolved = resolveRecordAccount(h, institutions);
        const filterKey = `${instKey}:::${resolved.key}`;
        if (filterKey !== accountFilter) return false;
      }
      return true;
    });
  }, [holds, institutions, institutionFilter, accountFilter]);

  const snapshot = React.useMemo(
    () =>
      calculatePortfolioSnapshot(
        filteredTrades,
        filteredHolds,
        coinPrices,
        scope,
        isSimulating ? simulatedActivePnL : 0
      ),
    [filteredTrades, filteredHolds, coinPrices, scope, isSimulating, simulatedActivePnL]
  );

  const accountBreakdown = React.useMemo(() => {
    type AccBucket = {
      filterKey: string;
      instName: string;
      inst?: Instituicao;
      accountName: string;
      codigoId?: string;
      trades: Trade[];
      holds: Hold[];
    };
    const buckets = new Map<string, AccBucket>();

    const getOrCreateBucket = (instName: string, accountKey: string, accountName: string, codigoId?: string) => {
      const instKey = instName.trim().toLowerCase();
      const filterKey = `${instKey}:::${accountKey}`;
      let bucket = buckets.get(filterKey);
      if (!bucket) {
        const matchedInst = institutions.find((i) => i.nome.trim().toLowerCase() === instKey);
        bucket = {
          filterKey,
          instName: matchedInst?.nome || instName,
          inst: matchedInst,
          accountName,
          codigoId,
          trades: [],
          holds: [],
        };
        buckets.set(filterKey, bucket);
      } else if (codigoId && !bucket.codigoId) {
        bucket.codigoId = codigoId;
      }
      return bucket;
    };

    institutions.forEach((inst) => {
      (inst.contas || []).forEach((acc) => {
        getOrCreateBucket(inst.nome, acc.id, acc.nome_conta, acc.codigo_id);
      });
    });

    trades.forEach((t) => {
      const resolved = resolveRecordAccount(t, institutions);
      getOrCreateBucket(t.exchange || 'Outra', resolved.key, resolved.nome).trades.push(t);
    });

    holds.forEach((h) => {
      const resolved = resolveRecordAccount(h, institutions);
      getOrCreateBucket(h.exchange || 'Outra', resolved.key, resolved.nome).holds.push(h);
    });

    const priceMap = new Map<string, number>();
    coinPrices.forEach((c) => priceMap.set(c.moeda.toUpperCase(), c.current_price));

    return Array.from(buckets.values())
      .map((b) => {
        const spot = calculateSpotSummary(b.holds, coinPrices);
        let tradesInvested = 0;
        let tradesNetWorth = 0;
        let tradesPnl = 0;
        let openTradesCount = 0;

        b.trades.forEach((t) => {
          const entryCost = t.preco_compra * t.quantidade;
          if (t.status === 'Aberto') {
            openTradesCount += 1;
            const curPrice = priceMap.get(t.moeda.toUpperCase()) ?? t.preco_compra;
            const isShort = t.tipo_operacao === 'Short';
            const openPnl =
              (isShort ? t.preco_compra - curPrice : curPrice - t.preco_compra) * t.quantidade -
              t.taxa_corretora_usd;
            tradesInvested += entryCost;
            tradesNetWorth += Math.max(0, entryCost + openPnl);
            tradesPnl += openPnl;
          } else {
            tradesPnl += t.pnl_realizado;
          }
        });

        const netWorthUsd =
          scope === 'trades'
            ? tradesNetWorth
            : scope === 'hold'
            ? spot.currentValueUsd
            : tradesNetWorth + spot.currentValueUsd;
        const investedUsd =
          scope === 'trades'
            ? tradesInvested
            : scope === 'hold'
            ? spot.investedUsd
            : tradesInvested + spot.investedUsd;
        const spotTotalPnlUsd = spot.unrealizedPnlUsd + spot.realizedPnlUsd;
        const pnlUsd =
          scope === 'trades'
            ? tradesPnl
            : scope === 'hold'
            ? spotTotalPnlUsd
            : tradesPnl + spotTotalPnlUsd;

        return {
          ...b,
          openTradesCount,
          totalTradesCount: b.trades.length,
          spotAssetsCount: spot.assets.length,
          totalHoldsCount: b.holds.length,
          investedUsd,
          netWorthUsd,
          pnlUsd,
        };
      })
      .filter((row) =>
        institutionFilter === 'Todos'
          ? true
          : row.instName.trim().toLowerCase() === institutionFilter.trim().toLowerCase()
      )
      .sort((a, b) => b.netWorthUsd - a.netWorthUsd || b.totalTradesCount + b.totalHoldsCount - (a.totalTradesCount + a.totalHoldsCount));
  }, [institutions, trades, holds, coinPrices, scope, institutionFilter]);

  const fmt = (usd: number, opts?: { signed?: boolean; compact?: boolean }) =>
    formatMoneyValue(usd, currency, usdBrlRate, opts);

  const isDark = theme === 'dark';
  const rateMultiplier = currency === 'BRL' ? (usdBrlRate > 0 ? usdBrlRate : 5.75) : 1;
  const chartHistory = React.useMemo(
    () =>
      snapshot.performanceHistory.map((pt) => ({
        data: pt.data,
        valor: Number((pt.valor * rateMultiplier).toFixed(2)),
      })),
    [snapshot.performanceHistory, rateMultiplier]
  );

  const hasEntriesForScope =
    scope === 'trades'
      ? filteredTrades.length > 0
      : scope === 'hold'
      ? filteredHolds.length > 0
      : filteredTrades.length > 0 || filteredHolds.length > 0;

  const allocationRows = React.useMemo(() => {
    const items = snapshot.allocations || [];
    if (items.length <= 5) return items;
    const topFive = items.slice(0, 5);
    const othersUsd = items.slice(5).reduce((sum, item) => sum + item.valueUsd, 0);
    return othersUsd > 0 ? [...topFive, { name: 'Outros', valueUsd: othersUsd, isOthers: true as const }] : topFive;
  }, [snapshot.allocations]);

  const activeAccountRows = React.useMemo(
    () =>
      accountBreakdown.filter(
        (acc) =>
          acc.netWorthUsd > 0 ||
          acc.totalTradesCount > 0 ||
          acc.totalHoldsCount > 0 ||
          accountFilter === acc.filterKey
      ),
    [accountBreakdown, accountFilter]
  );

  const zeroAccountsCount = Math.max(0, accountBreakdown.length - activeAccountRows.length);
  const visibleAccounts = showZeroAccounts ? accountBreakdown : activeAccountRows;

  return (
    <div className="space-y-2.5 select-none max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none">
      {/* ─── CABEÇALHO PADRÃO 1-LINHA: TÍTULO + ESCOPO + FILTROS + MOEDA ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-2.5 sm:px-3.5 sm:py-2 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
              VISÃO GERAL
            </h2>

            <span className="hidden sm:inline-block h-4 w-px bg-[var(--border-color)]" />

            <div
              className="inline-flex items-center h-8 p-0.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] overflow-x-auto max-w-full"
              role="group"
              aria-label="Escopo do patrimônio"
            >
              {(
                [
                  { id: 'all', label: 'Consolidado' },
                  { id: 'trades', label: 'Trades' },
                  { id: 'hold', label: 'Hold' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id)}
                  className={`h-7 px-2.5 rounded text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center ${
                    scope === item.id
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-medium'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={institutionFilter}
              onChange={(e) => {
                setInstitutionFilter(e.target.value);
                setAccountFilter('Todos');
              }}
              aria-label="Filtrar por instituição"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer"
            >
              <option value="Todos">Todas Instituições</option>
              {availableInstitutions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              aria-label="Filtrar por conta"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer max-w-[200px]"
            >
              <option value="Todos">Todas Contas</option>
              {accountFilterOptions.map((opt) => (
                <option key={opt.filterKey} value={opt.filterKey}>
                  {opt.label}
                </option>
              ))}
            </select>

            {currency === 'BRL' && (
              <span
                className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0"
                title={usdBrlSource || 'Cotação USD/BRL'}
              >
                R$ {usdBrlRate.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            )}

            <div
              className="inline-flex items-center h-8 p-0.5 rounded-md bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] shrink-0"
              role="group"
              aria-label="Moeda de exibição"
            >
              {(['USD', 'BRL'] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => onCurrencyChange(curr)}
                  className={`h-7 px-2 rounded text-xs tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center ${
                    currency === curr
                      ? 'bg-[var(--bg-surface)] text-[var(--text-main)] font-semibold shadow-2xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ─── PAINEL ÚNICO COMPACTO: PATRIMÔNIO & INDICADORES EM 1 LINHA ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl px-3.5 py-3 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-4">
          {/* Bloco Esquerdo: Patrimônio + Variação */}
          <div className="min-w-0 shrink-0">
            <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
              <span className="uppercase tracking-wider font-medium">
                {scope === 'all' ? 'Patrimônio' : scope === 'trades' ? 'Trades' : 'Hold'}
              </span>
              {scope === 'all' && (
                <span className="text-[var(--text-subtle)] tabular-nums font-mono hidden sm:inline">
                  · T {fmt(snapshot.tradesNetWorthUsd)} · H {fmt(snapshot.spotNetWorthUsd)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
              <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums font-mono text-[var(--text-main)] leading-none">
                {fmt(snapshot.netWorthUsd)}
              </h1>

              <span
                className={`inline-flex items-center gap-1 tabular-nums font-mono text-xs font-semibold whitespace-nowrap shrink-0 ${
                  snapshot.totalPnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'
                }`}
              >
                {snapshot.totalPnlUsd >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span>{fmt(snapshot.totalPnlUsd, { signed: true })}</span>
                <span className="text-[11px] opacity-85">
                  ({snapshot.roiPercent >= 0 ? '+' : ''}
                  {snapshot.roiPercent.toFixed(2)}%)
                </span>
              </span>
            </div>
          </div>

          <div className="hidden lg:block h-10 w-px bg-[var(--border-color)] shrink-0" />

          {/* Métricas na mesma linha */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-nowrap items-center justify-between lg:justify-end gap-x-5 gap-y-2.5 flex-1 min-w-0">
            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block leading-none mb-1.5 whitespace-nowrap">
                Investido
              </span>
              <span className="tabular-nums font-mono text-sm sm:text-[15px] font-bold text-[var(--text-main)] whitespace-nowrap leading-tight">
                {fmt(snapshot.totalInvestedUsd)}
              </span>
            </div>

            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block leading-none mb-1.5 whitespace-nowrap">
                Realizado
              </span>
              <span
                className={`tabular-nums font-mono text-sm sm:text-[15px] font-bold whitespace-nowrap leading-tight ${
                  snapshot.realizedPnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'
                }`}
              >
                {fmt(snapshot.realizedPnlUsd, { signed: true })}
              </span>
            </div>

            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block leading-none mb-1.5 whitespace-nowrap">
                Aberto
              </span>
              <span
                className={`tabular-nums font-mono text-sm sm:text-[15px] font-bold whitespace-nowrap leading-tight ${
                  snapshot.openPnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'
                }`}
              >
                {fmt(snapshot.openPnlUsd, { signed: true })}
              </span>
            </div>

            <div className="hidden xl:block h-7 w-px bg-[var(--border-color)] shrink-0" />

            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block leading-none mb-1.5 whitespace-nowrap">
                Acerto
              </span>
              <div className="flex items-baseline gap-1 whitespace-nowrap font-mono tabular-nums leading-tight">
                <span className="text-sm sm:text-[15px] font-bold text-[var(--text-main)]">
                  {snapshot.winRatePercent}%
                </span>
                <span className="text-[11px] text-[var(--text-subtle)]">
                  ({snapshot.winningTradesCount}/{snapshot.closedTradesCount - snapshot.winningTradesCount})
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block leading-none mb-1.5 whitespace-nowrap">
                Exposição
              </span>
              <div className="flex items-baseline gap-1 whitespace-nowrap font-mono tabular-nums leading-tight">
                <span className="text-sm sm:text-[15px] font-bold text-[var(--text-main)]">
                  {fmt(snapshot.openValueUsd)}
                </span>
                <span className="text-[11px] text-[var(--text-subtle)]">
                  ({snapshot.openTradesCount}t·{snapshot.spotAssetsCount}s)
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block leading-none mb-1.5 whitespace-nowrap">
                Risco SL
              </span>
              <div className="flex items-baseline gap-1 whitespace-nowrap font-mono tabular-nums leading-tight">
                <span
                  className={`text-sm sm:text-[15px] font-bold ${
                    snapshot.openStopRiskUsd > 0 ? 'text-[var(--color-short)]' : 'text-[var(--text-main)]'
                  }`}
                >
                  {snapshot.openStopRiskUsd > 0 ? `-${fmt(snapshot.openStopRiskUsd)}` : fmt(0)}
                </span>
                {snapshot.openTradesWithoutStop > 0 && (
                  <span className="text-[11px] text-[var(--accent-warn)]">
                    ({snapshot.openTradesWithoutStop} s/SL)
                  </span>
                )}
              </div>
            </div>

            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block leading-none mb-1.5 whitespace-nowrap">
                DD · PF
              </span>
              <div className="flex items-baseline gap-1 font-mono tabular-nums whitespace-nowrap leading-tight">
                <span
                  className={`text-sm sm:text-[15px] font-bold ${
                    snapshot.maxDrawdownPercent > 0 ? 'text-[var(--color-short)]' : 'text-[var(--text-main)]'
                  }`}
                >
                  {snapshot.maxDrawdownPercent > 0 ? `-${snapshot.maxDrawdownPercent.toFixed(2)}%` : '0.00%'}
                </span>
                <span className="text-[11px] text-[var(--text-subtle)]">·</span>
                <span className="text-sm sm:text-[15px] font-bold text-[var(--text-main)]">
                  {snapshot.profitFactor}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── GRID DE GRÁFICO + ALOCAÇÃO ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Gráfico de Evolução */}
        <div className="lg:col-span-8 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 transition-colors">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-main)]">
              {scope === 'hold' ? 'Custo vs Valor Atual' : 'Evolução do Saldo'}
            </h3>
          </div>

          {!hasEntriesForScope ? (
            <div className="w-full h-[230px] flex flex-col items-center justify-center text-center p-4 border border-dashed border-[var(--border-color)] rounded-lg gap-2.5">
              <TrendingUp className="w-5 h-5 text-[var(--text-muted)] opacity-40" />
              <p className="text-xs text-[var(--text-muted)]">
                {scope === 'hold' ? 'Nenhum lançamento Hold registrado' : 'Nenhum trade registrado'}
              </p>
              <div className="flex items-center gap-2">
                {scope !== 'hold' && onLaunchTradeClick && (
                  <button
                    type="button"
                    onClick={onLaunchTradeClick}
                    className="btn-primary text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Novo Trade</span>
                  </button>
                )}
                {scope !== 'trades' && onLaunchHoldClick && (
                  <button
                    type="button"
                    onClick={onLaunchHoldClick}
                    className="btn-secondary text-xs"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Novo Hold</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full h-[230px] min-w-0 relative">
              <ResponsiveContainer width="100%" height={230} minWidth={0} initialDimension={{ width: 600, height: 230 }}>
                <AreaChart data={chartHistory} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashboardAreaGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={isDark ? '#7BB2FF' : '#1D4ED8'} stopOpacity={0.2} />
                      <stop offset="95%" stopColor={isDark ? '#7BB2FF' : '#1D4ED8'} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#262C34' : '#D6D9DE'} vertical={false} />
                  <XAxis dataKey="data" stroke={isDark ? '#8E867C' : '#677076'} fontSize={10} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis
                    stroke={isDark ? '#8E867C' : '#677076'}
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => (currency === 'BRL' ? `R$${v}` : `$${v}`)}
                  />
                  <Tooltip
                    contentStyle={{
                      background: isDark ? '#0F1216' : '#FFFFFF',
                      border: `1px solid ${isDark ? '#262C34' : '#D6D9DE'}`,
                      borderRadius: '0.5rem',
                      fontSize: '11px',
                      color: isDark ? '#F2F4F7' : '#0E1116',
                    }}
                    formatter={(v: any) => {
                      const num = parseFloat(v) || 0;
                      const formatted =
                        currency === 'BRL'
                          ? `R$ ${num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                      return [formatted, scope === 'hold' ? 'Valor' : 'Saldo'];
                    }}
                  />
                  <Area type="monotone" dataKey="valor" stroke={isDark ? '#7BB2FF' : '#1D4ED8'} strokeWidth={2} fillOpacity={1} fill="url(#dashboardAreaGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Distribuição por Ativo */}
        <div className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 flex flex-col transition-colors">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-main)]">
              Alocação por Ativo
            </h3>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums font-mono">
              {snapshot.allocations.length} {snapshot.allocations.length === 1 ? 'ativo' : 'ativos'}
            </span>
          </div>

          {snapshot.totalAllocationUsd > 0 ? (
            <div className="space-y-2.5 text-xs flex-1 flex flex-col justify-center">
              {allocationRows.map((item, idx) => {
                const percent =
                  snapshot.totalAllocationUsd > 0
                    ? (item.valueUsd / snapshot.totalAllocationUsd) * 100
                    : 0;
                const barColors = [
                  'bg-[var(--accent-primary-fg)]',
                  'bg-[var(--accent-info)]',
                  'bg-[var(--accent-warn)]',
                  'bg-[var(--text-muted)]',
                  'bg-[var(--text-subtle)]',
                  'bg-[var(--border-hover)]',
                ];
                const isOthers = 'isOthers' in item && item.isOthers;
                const selectedColor = isOthers ? barColors[5] : barColors[idx % 5];

                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {isOthers ? (
                          <span className="w-[18px] h-[18px] rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] flex items-center justify-center text-[9px] text-[var(--text-muted)] shrink-0">
                            +{snapshot.allocations.length - 5}
                          </span>
                        ) : (
                          <CryptoTokenIcon ticker={item.name} size={16} />
                        )}
                        <div className="truncate">
                          <span className="font-semibold text-[var(--text-main)]">{item.name}</span>
                          <span className="text-[11px] text-[var(--text-subtle)] font-mono tabular-nums ml-1.5">
                            {fmt(item.valueUsd, { compact: true })}
                          </span>
                        </div>
                      </div>
                      <span className="tabular-nums font-mono font-medium text-[var(--text-main)] shrink-0">
                        {percent.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--bg-surface-subtle)] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${selectedColor} rounded-full transition-all duration-300`}
                        style={{ width: `${Math.min(100, percent)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center py-6 text-[var(--text-subtle)] text-xs">
              Sem posições abertas
            </div>
          )}
        </div>
      </div>

      {/* ─── RESUMO POR CONTA ─── */}
      {accountBreakdown.length > 0 && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 transition-colors">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-main)]">
              Contas &amp; Instituições
            </h3>
            <div className="flex items-center gap-3">
              {zeroAccountsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowZeroAccounts((prev) => !prev)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer transition-colors"
                >
                  {showZeroAccounts
                    ? 'Ocultar zeradas'
                    : `Mostrar zeradas (${zeroAccountsCount})`}
                </button>
              )}
              {(institutionFilter !== 'Todos' || accountFilter !== 'Todos') && (
                <button
                  type="button"
                  onClick={() => {
                    setInstitutionFilter('Todos');
                    setAccountFilter('Todos');
                  }}
                  className="text-[11px] text-[var(--accent-info)] hover:opacity-80 cursor-pointer"
                >
                  Limpar filtro
                </button>
              )}
            </div>
          </div>

          {visibleAccounts.length === 0 ? (
            <div className="py-4 text-center text-xs text-[var(--text-muted)]">
              Nenhuma conta encontrada.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {visibleAccounts.map((acc) => {
                const isSelected = accountFilter === acc.filterKey;
                return (
                  <button
                    key={acc.filterKey}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setAccountFilter('Todos');
                      } else {
                        setInstitutionFilter(acc.instName);
                        setAccountFilter(acc.filterKey);
                      }
                    }}
                    className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)]/50'
                        : 'bg-[var(--bg-surface-subtle)]/35 border-[var(--border-color)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <InstitutionIcon
                          iconId={acc.inst?.icone}
                          name={acc.instName}
                          tipo={acc.inst?.tipo}
                          color={acc.inst?.cor_hex}
                          size={16}
                          className="w-4 h-4 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-main)] truncate">
                            {acc.accountName}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate">
                            {acc.instName}
                            {acc.codigoId ? ` · ${acc.codigoId}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold font-mono tabular-nums text-[var(--text-main)] shrink-0">
                        {fmt(acc.netWorthUsd)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-[var(--border-color)]/60 text-[10px] font-mono tabular-nums">
                      <span className="text-[var(--text-muted)]">
                        {acc.totalTradesCount}t · {acc.spotAssetsCount}s
                      </span>
                      <span className={acc.pnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}>
                        {fmt(acc.pnlUsd, { signed: true })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
