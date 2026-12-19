import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  Plus, 
  Trash2, 
  Search, 
  Briefcase, 
  Target, 
  Calendar, 
  Coins, 
  Info,
  DollarSign,
  CheckCircle2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  RefreshCw,
  X,
  ChevronDown,
  ChevronUp,
  Layers,
  Pencil
} from 'lucide-react';
import { Hold, CoinPrice, Instituicao } from '../types';
import { fetchLiveCoinPrices } from '../lib/priceUpdater';
import { formatDateTimeDDMMAAHHMM } from '../lib/dateFormat';
import InstitutionIcon from './InstitutionIcon';
import CryptoTokenIcon from './CryptoTokenIcon';
import TablePagination from './TablePagination';
import { resolveRecordAccount } from '../lib/institutionAccounts';

interface HoldDeskViewProps {
  holds: Hold[];
  setHolds: React.Dispatch<React.SetStateAction<Hold[]>>;
  coinPrices: CoinPrice[];
  setCoinPrices?: React.Dispatch<React.SetStateAction<CoinPrice[]>>;
  institutions: Instituicao[];
  onLaunchHoldClick: () => void;
  onEditHold: (hold: Hold) => void;
  showNotification: (message: string, type?: 'success' | 'info' | 'error') => void;
  theme?: 'light' | 'dark';
}

export type PositionSortField = 
  | 'local'
  | 'moeda' 
  | 'tipoPosicao'
  | 'data' 
  | 'precoMedio' 
  | 'precoAtual' 
  | 'quantidadeTotal' 
  | 'valorInvestido' 
  | 'valorAtual' 
  | 'pnlUsd' 
  | 'pnlPercent';

export type PositionSortDirection = 'asc' | 'desc';

export interface BrokerPositionDetail {
  exchange: string;
  contaId?: string;
  contaNome: string;
  accountKey: string;
  tipoPosicao: 'Long' | 'Short';
  dataOperacao: string;
  dataCurta: string;
  precoMedio: number;
  precoAtual: number;
  quantidade: number;
  valorInvestido: number;
  historicalInvested: number;
  valorAtual: number;
  unrealizedPnl: number;
  realizedPnl: number;
  pnlUsd: number;
  pnlPercent: number;
  notas?: string;
  alvo_1?: number | null;
  alvo_2?: number | null;
  alvo_3?: number | null;
  transacoesCount: number;
  txIds: string[];
  txRecords: Hold[];
}

export interface ConsolidatedPosition {
  moeda: string;
  tipoPosicao: 'Long' | 'Short' | 'Misto';
  dataOperacao: string;
  dataCurta: string;
  precoMedio: number;
  precoAtual: number;
  quantidadeTotal: number;
  valorInvestido: number;
  historicalInvested: number;
  valorAtual: number;
  unrealizedPnl: number;
  realizedPnl: number;
  pnlUsd: number;
  pnlPercent: number;
  exchanges: string[];
  lastExchange: string;
  brokerBreakdown: BrokerPositionDetail[];
  alvo_1?: number | null;
  alvo_2?: number | null;
  alvo_3?: number | null;
  notas?: string;
  txIds: string[];
  txRecords: Hold[];
}

export interface ClosedHoldCycle {
  id: string;
  moeda: string;
  exchange: string;
  contaId?: string;
  contaNome: string;
  accountKey: string;
  tipoPosicao: 'Long' | 'Short';
  dataAbertura: string;
  dataFecho: string;
  dataAberturaCurta: string;
  dataFechoCurta: string;
  precoMedioEntrada: number;
  precoSaida: number;
  quantidadeMax: number;
  totalInvestido: number;
  pnlRealizado: number;
  pnlPercent: number;
  transacoesCount: number;
}

export const getBrokerBadge = (broker: string) => {
  const b = broker.toLowerCase();
  if (b.includes('binance')) {
    return 'bg-[var(--accent-warn-soft)] text-[var(--accent-warn)] border border-[var(--accent-warn)]/30';
  }
  if (b.includes('bitget')) {
    return 'bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/30';
  }
  if (b.includes('bybit')) {
    return 'bg-[var(--accent-destructive-soft)] text-[var(--accent-destructive)] border border-[var(--accent-destructive)]/30';
  }
  if (b.includes('quantfury')) {
    return 'bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/30';
  }
  return 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-color)]';
};

export function formatShortDate(dateStr: string): string {
  return formatDateTimeDDMMAAHHMM(dateStr);
}

export function formatCryptoPrice(price: number): string {
  if (price === undefined || price === null || isNaN(price)) return '$0.00';
  if (price >= 100) {
    return '$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (price >= 1) {
    return '$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  return '$' + price.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 });
}

const formatShortAccountLabel = (accountName?: string) => {
  const clean = (accountName || '').trim();
  if (!clean || clean.toLowerCase() === 'conta principal') return 'Principal';
  return clean;
};

export default function HoldDeskView({
  holds,
  setHolds,
  coinPrices,
  setCoinPrices,
  institutions,
  onLaunchHoldClick,
  onEditHold,
  showNotification,
  theme = 'dark'
}: HoldDeskViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [exchangeFilter, setExchangeFilter] = useState('Todos');
  const [accountFilter, setAccountFilter] = useState('Todos');
  const [sideFilter, setSideFilter] = useState<'Todos' | 'Long' | 'Short'>('Todos');
  const [pnlFilter, setPnlFilter] = useState<'Todos' | 'Lucro' | 'Prejuizo'>('Todos');
  const [sortField, setSortField] = useState<PositionSortField>('valorAtual');
  const [sortDirection, setSortDirection] = useState<PositionSortDirection>('desc');
  const [moveSortField, setMoveSortField] = useState<'data' | 'local' | 'moeda' | 'tipo'>('data');
  const [moveSortDirection, setMoveSortDirection] = useState<PositionSortDirection>('desc');
  const [deleteConfirm, setDeleteConfirm] = useState<{
    ids: string[];
    title: string;
    subtitle: string;
    message: string;
  } | null>(null);
  const [editPickerRecords, setEditPickerRecords] = useState<{
    moeda: string;
    records: Hold[];
  } | null>(null);
  const [selectedPositionKeys, setSelectedPositionKeys] = useState<Set<string>>(new Set());
  const [selectedMovementIds, setSelectedMovementIds] = useState<Set<string>>(new Set());
  const posSelectAllRef = useRef<HTMLInputElement>(null);
  const moveSelectAllRef = useRef<HTMLInputElement>(null);
  const [posPage, setPosPage] = useState(1);
  const [posPageSize, setPosPageSize] = useState(25);
  const [closedPage, setClosedPage] = useState(1);
  const [closedPageSize, setClosedPageSize] = useState(25);
  const [movesPage, setMovesPage] = useState(1);
  const [movesPageSize, setMovesPageSize] = useState(25);

  useEffect(() => {
    setPosPage(1);
    setClosedPage(1);
    setMovesPage(1);
  }, [searchQuery, exchangeFilter, accountFilter, sideFilter, pnlFilter, sortField, sortDirection, moveSortField, moveSortDirection]);

  useEffect(() => {
    setMovesPage(1);
  }, [holds.length]);

  // Controle de Atualização de Preços (a cada 15 min ou botão manual)
  const [isRefreshingPrices, setIsRefreshingPrices] = useState(false);
  const [lastPriceUpdateTime, setLastPriceUpdateTime] = useState<Date>(new Date());
  const coinPricesRef = useRef(coinPrices);
  const holdsRef = useRef(holds);
  const isRefreshingRef = useRef(false);

  useEffect(() => {
    coinPricesRef.current = coinPrices;
  }, [coinPrices]);

  useEffect(() => {
    holdsRef.current = holds;
  }, [holds]);

  const handleRefreshPrices = async (isAutomatic = false) => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setIsRefreshingPrices(true);
    try {
      const res = await fetchLiveCoinPrices(coinPricesRef.current, holdsRef.current.map(h => h.moeda));
      if (setCoinPrices) {
        setCoinPrices(res.updatedPrices);
      }
      setLastPriceUpdateTime(new Date());
      if (!isAutomatic) {
        showNotification(
          `Preço Atual atualizado com sucesso (${res.updatedCount} ativos)!`,
          'success'
        );
      }
    } catch (err) {
      console.error('Erro ao atualizar preços:', err);
      if (!isAutomatic) {
        showNotification('Não foi possível atualizar os preços no momento.', 'error');
      }
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshingPrices(false);
    }
  };

  // Atualização automática a cada 15 minutos (15 * 60 * 1000 ms)
  useEffect(() => {
    const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
    const timer = setInterval(() => {
      handleRefreshPrices(true);
    }, FIFTEEN_MINUTES_MS);

    return () => clearInterval(timer);
  }, []);

  // Excluir Aporte(s)
  const executeDeleteIds = (ids: string[]) => {
    const idSet = new Set(ids);
    if (idSet.size === 0) {
      setDeleteConfirm(null);
      return;
    }
    setHolds(prev => prev.filter(h => !idSet.has(h.id)));
    setSelectedMovementIds(prev => {
      const next = new Set(prev);
      idSet.forEach(id => next.delete(id));
      return next;
    });
    setSelectedPositionKeys(new Set());
    showNotification(
      idSet.size === 1
        ? 'Registro de Hold removido com sucesso!'
        : `${idSet.size} registros de Hold removidos com sucesso!`,
      'info'
    );
    setDeleteConfirm(null);
  };

  const handleEditRecords = (moeda: string, records: Hold[]) => {
    if (records.length === 0) return;
    if (records.length === 1) {
      onEditHold(records[0]);
      return;
    }
    setEditPickerRecords({ moeda, records });
  };

  // Preços de mercado em tempo real
  const currentPriceMap = useMemo(() => {
    const map = new Map<string, number>();
    coinPrices.forEach((c) => {
      map.set(c.moeda.toUpperCase(), c.current_price);
    });
    return map;
  }, [coinPrices]);

  // Corretoras disponíveis (para o dropdown de filtros)
  const availableExchanges = useMemo(() => {
    const map = new Map<string, string>();
    institutions.forEach(i => map.set(i.nome.toLowerCase(), i.nome));
    holds.forEach(h => {
      if (h.exchange && !map.has(h.exchange.toLowerCase())) {
        map.set(h.exchange.toLowerCase(), h.exchange);
      }
    });
    if (!map.has('binance')) map.set('binance', 'Binance');
    if (!map.has('bitget')) map.set('bitget', 'Bitget');
    return Array.from(map.values()).sort();
  }, [institutions, holds]);

  const availableAccounts = useMemo(() => {
    const options = new Map<string, { filterKey: string; label: string }>();
    const addOpt = (instName: string, accKey: string, accName: string) => {
      const instKey = instName.trim().toLowerCase();
      if (exchangeFilter !== 'Todos' && instKey !== exchangeFilter.trim().toLowerCase()) return;
      const filterKey = `${instKey}:::${accKey}`;
      if (!options.has(filterKey)) {
        options.set(filterKey, {
          filterKey,
          label: exchangeFilter === 'Todos' ? `${instName} • ${accName}` : accName,
        });
      }
    };
    institutions.forEach((inst) => {
      (inst.contas || []).forEach((acc) => addOpt(inst.nome, acc.id, acc.nome_conta));
    });
    holds.forEach((h) => {
      const resolved = resolveRecordAccount(h, institutions);
      addOpt(h.exchange || 'Outra', resolved.key, resolved.nome);
    });
    return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [institutions, holds, exchangeFilter]);

  // Controle de expansão de ativos para exibir divisão por corretora ao clicar no Total
  const [expandedTotals, setExpandedTotals] = useState<Set<string>>(new Set());

  const toggleExpandTotal = (ticker: string) => {
    setExpandedTotals(prev => {
      const next = new Set(prev);
      if (next.has(ticker)) {
        next.delete(ticker);
      } else {
        next.add(ticker);
      }
      return next;
    });
  };

  // Agrupar e consolidar posições ativas e ciclos fechados com cálculo idêntico ao da Quantfury
  const { allCalculatedPositions, closedHoldCycles, movementSideById } = useMemo(() => {
    const groupedByTicker: { [key: string]: Hold[] } = {};
    holds.forEach(h => {
      const parentAsset = h.moeda.toUpperCase().trim();
      if (!groupedByTicker[parentAsset]) {
        groupedByTicker[parentAsset] = [];
      }
      groupedByTicker[parentAsset].push(h);
    });

    const positionsList: ConsolidatedPosition[] = [];
    const closedList: ClosedHoldCycle[] = [];
    const movementSides = new Map<string, 'Long' | 'Short'>();

    Object.keys(groupedByTicker).forEach(ticker => {
      const txs = groupedByTicker[ticker];

      // Agrupar por corretora e conta para isolar ciclos e preço médio por conta
      const groupedByAccount: {
        [bucketKey: string]: {
          broker: string;
          contaId?: string;
          contaNome: string;
          accountKey: string;
          txs: Hold[];
        };
      } = {};
      txs.forEach(t => {
        const broker = t.exchange || 'Outra';
        const resolvedAcc = resolveRecordAccount(t, institutions);
        const bucketKey = `${broker.trim().toLowerCase()}:::${resolvedAcc.key}`;
        if (!groupedByAccount[bucketKey]) {
          groupedByAccount[bucketKey] = {
            broker,
            contaId: resolvedAcc.id,
            contaNome: resolvedAcc.nome,
            accountKey: resolvedAcc.key,
            txs: [],
          };
        }
        groupedByAccount[bucketKey].txs.push(t);
      });

      const livePrice = currentPriceMap.get(ticker) ?? 0;
      const brokerBreakdown: BrokerPositionDetail[] = [];

      Object.values(groupedByAccount).forEach(({ broker, contaId, contaNome, accountKey, txs: bTxs }) => {
        const sortedBTxs = [...bTxs].sort((a, b) => {
          const tDiff = (new Date(a.data_hora).getTime() || 0) - (new Date(b.data_hora).getTime() || 0);
          if (tDiff !== 0) return tDiff;
          const seqDiff = (a.ordem_sequencia ?? 0) - (b.ordem_sequencia ?? 0);
          if (seqDiff !== 0) return seqDiff;
          return (a.is_fecho ? 0 : 1) - (b.is_fecho ? 0 : 1);
        });

        let cycleSide: 'Long' | 'Short' | null = null;
        let bQty = 0;
        let bCostBasis = 0;
        let bHistoricalInvested = 0;
        let bRealizedPnl = 0;
        let bOpeningDate = '';
        let bCycleTxCount = 0;
        let bCycleQtyOpened = 0;
        let bLastCycleTx: Hold | null = null;
        let bActiveCycleTxs: Hold[] = [];

        sortedBTxs.forEach((tx, idx) => {
          const q = tx.quantidade;
          const p = tx.preco_compra;

          if (cycleSide === null) {
            const openingShort =
              tx.tipo_posicao !== undefined ? tx.tipo_posicao === 'Short' : tx.tipo === 'Venda';
            const txCost = tx.valor_investido > 0 ? tx.valor_investido : p * q;
            cycleSide = openingShort ? 'Short' : 'Long';
            bQty = q;
            bCostBasis = txCost;
            bHistoricalInvested = txCost;
            bRealizedPnl = 0;
            bOpeningDate = tx.data_hora;
            bCycleTxCount = 1;
            bCycleQtyOpened = q;
            bLastCycleTx = tx;
            bActiveCycleTxs = [tx];
          } else if (cycleSide === 'Long') {
            bCycleTxCount += 1;
            bLastCycleTx = tx;
            bActiveCycleTxs.push(tx);
            if (tx.tipo === 'Compra') {
              const txCost = tx.valor_investido > 0 ? tx.valor_investido : p * q;
              bQty += q;
              bCostBasis += txCost;
              bHistoricalInvested += txCost;
              bCycleQtyOpened += q;
            } else {
              const soldQty = tx.is_fecho ? bQty : Math.min(q, bQty);
              const costRemoved =
                tx.valor_posicao_reduzido !== undefined
                  ? Math.min(bCostBasis, tx.valor_posicao_reduzido)
                  : bQty > 0
                  ? (bCostBasis / bQty) * soldQty
                  : 0;
              const realized =
                tx.pnl_realizado !== undefined
                  ? tx.pnl_realizado
                  : (tx.valor_investido > 0 ? tx.valor_investido : soldQty * p) - costRemoved;

              bRealizedPnl += realized;
              bQty = tx.is_fecho ? 0 : Math.max(0, bQty - soldQty);
              bCostBasis = tx.is_fecho ? 0 : Math.max(0, bCostBasis - costRemoved);
            }
          } else {
            bCycleTxCount += 1;
            bLastCycleTx = tx;
            bActiveCycleTxs.push(tx);
            if (tx.tipo === 'Venda') {
              const txCost = tx.valor_investido > 0 ? tx.valor_investido : p * q;
              bQty += q;
              bCostBasis += txCost;
              bHistoricalInvested += txCost;
              bCycleQtyOpened += q;
            } else {
              const closedQty = tx.is_fecho ? bQty : Math.min(q, bQty);
              const costRemoved =
                tx.valor_posicao_reduzido !== undefined
                  ? Math.min(bCostBasis, tx.valor_posicao_reduzido)
                  : bQty > 0
                  ? (bCostBasis / bQty) * closedQty
                  : 0;
              const realized =
                tx.pnl_realizado !== undefined
                  ? tx.pnl_realizado
                  : costRemoved - (tx.valor_investido > 0 ? tx.valor_investido : closedQty * p);

              bRealizedPnl += realized;
              bQty = tx.is_fecho ? 0 : Math.max(0, bQty - closedQty);
              bCostBasis = tx.is_fecho ? 0 : Math.max(0, bCostBasis - costRemoved);
            }
          }

          if (cycleSide !== null) {
            movementSides.set(tx.id, cycleSide);
          }

          if (cycleSide !== null && (tx.is_fecho || bQty <= 1e-7)) {
            const avgEntry = bCycleQtyOpened > 0 ? bHistoricalInvested / bCycleQtyOpened : p;
            const roiPct = bHistoricalInvested > 0 ? (bRealizedPnl / bHistoricalInvested) * 100 : 0;
            closedList.push({
              id: `closed-${ticker}-${broker}-${accountKey}-${idx}-${tx.id}`,
              moeda: ticker,
              exchange: broker,
              contaId,
              contaNome,
              accountKey,
              tipoPosicao: cycleSide,
              dataAbertura: bOpeningDate || tx.data_hora,
              dataFecho: tx.data_hora,
              dataAberturaCurta: formatShortDate(bOpeningDate || tx.data_hora),
              dataFechoCurta: formatShortDate(tx.data_hora),
              precoMedioEntrada: Number(avgEntry.toFixed(4)),
              precoSaida: Number(p.toFixed(4)),
              quantidadeMax: Number(bCycleQtyOpened.toFixed(8)),
              totalInvestido: Number(bHistoricalInvested.toFixed(2)),
              pnlRealizado: Number(bRealizedPnl.toFixed(2)),
              pnlPercent: Number(roiPct.toFixed(2)),
              transacoesCount: bCycleTxCount,
            });

            cycleSide = null;
            bQty = 0;
            bCostBasis = 0;
            bHistoricalInvested = 0;
            bRealizedPnl = 0;
            bOpeningDate = '';
            bCycleTxCount = 0;
            bCycleQtyOpened = 0;
            bLastCycleTx = null;
            bActiveCycleTxs = [];
          }
        });

        const bAvgPrice = bQty > 0 ? bCostBasis / bQty : 0;

        if (bQty > 1e-7 && cycleSide !== null) {
          const bEffectivePrice = livePrice > 0 ? livePrice : bAvgPrice;
          const bInv = bCostBasis;
          const bCur =
            cycleSide === 'Short'
              ? Math.max(0, bInv + (bAvgPrice - bEffectivePrice) * bQty)
              : bEffectivePrice * bQty;
          const bUnrealizedPnl = bCur - bInv;
          const bTotalPnl = bUnrealizedPnl + bRealizedPnl;
          const bRoiBase = bHistoricalInvested > 0 ? bHistoricalInvested : bInv;
          const bPnlPct = bRoiBase > 0 ? (bTotalPnl / bRoiBase) * 100 : 0;
          const lastBTx = bLastCycleTx || sortedBTxs[sortedBTxs.length - 1];
          const openDate = bOpeningDate || lastBTx?.data_hora || new Date().toISOString();

          brokerBreakdown.push({
            exchange: broker,
            contaId,
            contaNome,
            accountKey,
            tipoPosicao: cycleSide,
            dataOperacao: openDate,
            dataCurta: formatShortDate(openDate),
            precoMedio: Number(bAvgPrice.toFixed(4)),
            precoAtual: Number(bEffectivePrice),
            quantidade: Number(bQty.toFixed(8)),
            valorInvestido: Number(bInv.toFixed(2)),
            historicalInvested: Number(bRoiBase.toFixed(2)),
            valorAtual: Number(bCur.toFixed(2)),
            unrealizedPnl: Number(bUnrealizedPnl.toFixed(2)),
            realizedPnl: Number(bRealizedPnl.toFixed(2)),
            pnlUsd: Number(bTotalPnl.toFixed(2)),
            pnlPercent: Number(bPnlPct.toFixed(2)),
            notas: lastBTx?.notas || '',
            alvo_1: lastBTx?.alvo_1,
            alvo_2: lastBTx?.alvo_2,
            alvo_3: lastBTx?.alvo_3,
            transacoesCount: bCycleTxCount || bTxs.length,
            txIds: bActiveCycleTxs.map(t => t.id),
            txRecords: [...bActiveCycleTxs],
          });
        }
      });

      if (brokerBreakdown.length > 0) {
        // Ordena breakdown por maior valor atual
        brokerBreakdown.sort((a, b) => b.valorAtual - a.valorAtual);

        const totalQty = brokerBreakdown.reduce((sum, b) => sum + b.quantidade, 0);
        const totalInv = brokerBreakdown.reduce((sum, b) => sum + b.valorInvestido, 0);
        const totalHistInv = brokerBreakdown.reduce((sum, b) => sum + b.historicalInvested, 0);
        const effectivePrice = livePrice > 0 ? livePrice : (totalQty > 0 ? totalInv / totalQty : 0);
        const totalCur = brokerBreakdown.reduce((sum, b) => sum + b.valorAtual, 0);
        const totalUnrealized = brokerBreakdown.reduce((sum, b) => sum + b.unrealizedPnl, 0);
        const totalRealized = brokerBreakdown.reduce((sum, b) => sum + b.realizedPnl, 0);
        const totalPnlUsd = totalUnrealized + totalRealized;
        const roiBase = totalHistInv > 0 ? totalHistInv : totalInv;
        const pnlPct = roiBase > 0 ? (totalPnlUsd / roiBase) * 100 : 0;
        const weightedAvgPrice = totalQty > 0 ? totalInv / totalQty : 0;

        const uniqueSides = new Set(brokerBreakdown.map(b => b.tipoPosicao));
        const consolidatedSide: 'Long' | 'Short' | 'Misto' =
          uniqueSides.size === 1 ? brokerBreakdown[0].tipoPosicao : 'Misto';

        // Data de abertura mais antiga dentre os ciclos abertos do ativo
        const earliestOpen = [...brokerBreakdown].sort(
          (a, b) => (new Date(a.dataOperacao).getTime() || 0) - (new Date(b.dataOperacao).getTime() || 0)
        )[0];
        const dataOperacao = earliestOpen?.dataOperacao || new Date().toISOString();

        const sortedTxs = [...txs].sort((a, b) => (new Date(a.data_hora).getTime() || 0) - (new Date(b.data_hora).getTime() || 0));
        const lastTx = sortedTxs[sortedTxs.length - 1];

        positionsList.push({
          moeda: ticker,
          tipoPosicao: consolidatedSide,
          dataOperacao,
          dataCurta: formatShortDate(dataOperacao),
          precoMedio: Number(weightedAvgPrice.toFixed(4)),
          precoAtual: Number(effectivePrice),
          quantidadeTotal: Number(totalQty.toFixed(8)),
          valorInvestido: Number(totalInv.toFixed(2)),
          historicalInvested: Number(roiBase.toFixed(2)),
          valorAtual: Number(totalCur.toFixed(2)),
          unrealizedPnl: Number(totalUnrealized.toFixed(2)),
          realizedPnl: Number(totalRealized.toFixed(2)),
          pnlUsd: Number(totalPnlUsd.toFixed(2)),
          pnlPercent: Number(pnlPct.toFixed(2)),
          exchanges: brokerBreakdown.map(b => b.exchange),
          lastExchange: brokerBreakdown[0]?.exchange || 'Outra',
          brokerBreakdown,
          alvo_1: lastTx?.alvo_1,
          alvo_2: lastTx?.alvo_2,
          alvo_3: lastTx?.alvo_3,
          notas: lastTx?.notas,
          txIds: brokerBreakdown.flatMap(b => b.txIds),
          txRecords: brokerBreakdown.flatMap(b => b.txRecords),
        });
      }
    });

    closedList.sort((a, b) => (new Date(b.dataFecho).getTime() || 0) - (new Date(a.dataFecho).getTime() || 0));

    return {
      allCalculatedPositions: positionsList,
      closedHoldCycles: closedList,
      movementSideById: movementSides,
    };
  }, [holds, currentPriceMap, institutions]);

  // Aplicação dos filtros e ordenação (classificação)
  const portfolioPositions = useMemo(() => {
    let list: ConsolidatedPosition[] = [];

    // 1. Filtro por Exchange e Conta: agrega todas as contas correspondentes
    if (exchangeFilter !== 'Todos' || accountFilter !== 'Todos') {
      allCalculatedPositions.forEach(p => {
        const matchingDetails = p.brokerBreakdown.filter(b => {
          const bInstKey = b.exchange.trim().toLowerCase();
          if (exchangeFilter !== 'Todos' && bInstKey !== exchangeFilter.trim().toLowerCase()) {
            return false;
          }
          if (accountFilter !== 'Todos' && `${bInstKey}:::${b.accountKey}` !== accountFilter) {
            return false;
          }
          return true;
        });

        if (matchingDetails.length > 0) {
          const totalQty = matchingDetails.reduce((sum, b) => sum + b.quantidade, 0);
          const totalInv = matchingDetails.reduce((sum, b) => sum + b.valorInvestido, 0);
          const totalHistInv = matchingDetails.reduce((sum, b) => sum + b.historicalInvested, 0);
          const totalCur = matchingDetails.reduce((sum, b) => sum + b.valorAtual, 0);
          const totalUnrealized = matchingDetails.reduce((sum, b) => sum + b.unrealizedPnl, 0);
          const totalRealized = matchingDetails.reduce((sum, b) => sum + b.realizedPnl, 0);
          const totalPnlUsd = totalUnrealized + totalRealized;
          const roiBase = totalHistInv > 0 ? totalHistInv : totalInv;
          const pnlPct = roiBase > 0 ? (totalPnlUsd / roiBase) * 100 : 0;
          const weightedAvgPrice = totalQty > 0 ? totalInv / totalQty : 0;
          const uniqueSides = new Set(matchingDetails.map(b => b.tipoPosicao));
          const side: 'Long' | 'Short' | 'Misto' =
            uniqueSides.size === 1 ? matchingDetails[0].tipoPosicao : 'Misto';
          const earliest = [...matchingDetails].sort(
            (a, b) => (new Date(a.dataOperacao).getTime() || 0) - (new Date(b.dataOperacao).getTime() || 0)
          )[0];

          list.push({
            ...p,
            tipoPosicao: side,
            dataOperacao: earliest.dataOperacao,
            dataCurta: earliest.dataCurta,
            precoMedio: Number(weightedAvgPrice.toFixed(4)),
            precoAtual: matchingDetails[0].precoAtual,
            quantidadeTotal: Number(totalQty.toFixed(8)),
            valorInvestido: Number(totalInv.toFixed(2)),
            historicalInvested: Number(roiBase.toFixed(2)),
            valorAtual: Number(totalCur.toFixed(2)),
            unrealizedPnl: Number(totalUnrealized.toFixed(2)),
            realizedPnl: Number(totalRealized.toFixed(2)),
            pnlUsd: Number(totalPnlUsd.toFixed(2)),
            pnlPercent: Number(pnlPct.toFixed(2)),
            lastExchange: matchingDetails[0].exchange,
            exchanges: matchingDetails.map(b => b.exchange),
            notas: matchingDetails[0].notas || p.notas,
            alvo_1: matchingDetails[0].alvo_1 ?? p.alvo_1,
            alvo_2: matchingDetails[0].alvo_2 ?? p.alvo_2,
            alvo_3: matchingDetails[0].alvo_3 ?? p.alvo_3,
            brokerBreakdown: matchingDetails,
            txIds: matchingDetails.flatMap(b => b.txIds),
            txRecords: matchingDetails.flatMap(b => b.txRecords),
          });
        }
      });
    } else {
      list = [...allCalculatedPositions];
    }

    // 2. Filtro por Busca de Ativo, Exchange ou Conta
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(p => 
        p.moeda.toLowerCase().includes(q) || 
        p.exchanges.some(e => e.toLowerCase().includes(q)) ||
        p.brokerBreakdown.some(b => b.contaNome.toLowerCase().includes(q))
      );
    }

    // 2B. Filtro por Sentido (Long / Short)
    if (sideFilter !== 'Todos') {
      list = list.filter(
        p =>
          p.tipoPosicao === sideFilter ||
          (p.tipoPosicao === 'Misto' && p.brokerBreakdown.some(b => b.tipoPosicao === sideFilter))
      );
    }

    // 3. Filtro por Resultado / PnL
    if (pnlFilter === 'Lucro') {
      list = list.filter(p => p.pnlUsd >= 0);
    } else if (pnlFilter === 'Prejuizo') {
      list = list.filter(p => p.pnlUsd < 0);
    }

    // 4. Classificação / Ordenação
    list.sort((a, b) => {
      let valA: any;
      let valB: any;

      switch (sortField) {
        case 'local': {
          const bA = a.brokerBreakdown[0];
          const bB = b.brokerBreakdown[0];
          valA = bA ? `${bA.exchange} ${formatShortAccountLabel(bA.contaNome)}` : a.lastExchange || '';
          valB = bB ? `${bB.exchange} ${formatShortAccountLabel(bB.contaNome)}` : b.lastExchange || '';
          break;
        }
        case 'moeda':
          valA = a.moeda;
          valB = b.moeda;
          break;
        case 'tipoPosicao':
          valA = a.tipoPosicao;
          valB = b.tipoPosicao;
          break;
        case 'data':
          valA = new Date(a.dataOperacao).getTime();
          valB = new Date(b.dataOperacao).getTime();
          break;
        case 'precoMedio':
          valA = a.precoMedio;
          valB = b.precoMedio;
          break;
        case 'precoAtual':
          valA = a.precoAtual;
          valB = b.precoAtual;
          break;
        case 'quantidadeTotal':
          valA = a.quantidadeTotal;
          valB = b.quantidadeTotal;
          break;
        case 'valorInvestido':
          valA = a.valorInvestido;
          valB = b.valorInvestido;
          break;
        case 'valorAtual':
          valA = a.valorAtual;
          valB = b.valorAtual;
          break;
        case 'pnlUsd':
          valA = a.pnlUsd;
          valB = b.pnlUsd;
          break;
        case 'pnlPercent':
          valA = a.pnlPercent;
          valB = b.pnlPercent;
          break;
        default:
          valA = a.valorAtual;
          valB = b.valorAtual;
      }

      if (typeof valA === 'string') {
        return sortDirection === 'asc' 
          ? valA.localeCompare(valB, 'pt-BR', { numeric: true, sensitivity: 'base' }) 
          : valB.localeCompare(valA, 'pt-BR', { numeric: true, sensitivity: 'base' });
      }

      return sortDirection === 'asc' ? valA - valB : valB - valA;
    });

    return list;
  }, [allCalculatedPositions, exchangeFilter, accountFilter, searchQuery, sideFilter, pnlFilter, sortField, sortDirection]);

  // Função para alternar ordenação ao clicar no cabeçalho
  const handleSort = (field: PositionSortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection(field === 'moeda' || field === 'local' || field === 'tipoPosicao' ? 'asc' : 'desc');
    }
  };

  // Renderizador de cabeçalho centralizado clicável (mesmo padrão da tela de Trades)
  const renderSortHeader = (label: string, field: PositionSortField, px = 'px-2') => {
    const isActive = sortField === field;
    return (
      <th className={`${px} py-2 text-[11px] font-normal uppercase tracking-wider text-center whitespace-nowrap group/th`}>
        <button
          type="button"
          onClick={() => handleSort(field)}
          title={`Ordenar por ${label} (${isActive ? (sortDirection === 'asc' ? 'crescente' : 'decrescente') : 'clique para ordenar'})`}
          className={`inline-flex items-center justify-center gap-1 cursor-pointer select-none uppercase tracking-wider font-normal transition-colors ${
            isActive
              ? 'text-[var(--text-main)] font-medium'
              : 'text-[var(--text-subtle)] hover:text-[var(--text-main)]'
          }`}
        >
          <span>{label}</span>
          {isActive ? (
            sortDirection === 'asc' ? (
              <ArrowUp className="w-3 h-3 text-[var(--accent-info)] stroke-[2]" />
            ) : (
              <ArrowDown className="w-3 h-3 text-[var(--accent-info)] stroke-[2]" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 opacity-35 group-hover/th:opacity-85 transition-opacity" />
          )}
        </button>
      </th>
    );
  };

  const filteredClosedCycles = useMemo(() => {
    let list = [...closedHoldCycles];
    if (exchangeFilter !== 'Todos') {
      list = list.filter(c => c.exchange.toLowerCase() === exchangeFilter.toLowerCase());
    }
    if (accountFilter !== 'Todos') {
      list = list.filter(c => `${c.exchange.trim().toLowerCase()}:::${c.accountKey}` === accountFilter);
    }
    if (sideFilter !== 'Todos') {
      list = list.filter(c => c.tipoPosicao === sideFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(c => c.moeda.toLowerCase().includes(q) || c.exchange.toLowerCase().includes(q) || c.contaNome.toLowerCase().includes(q));
    }
    if (pnlFilter === 'Lucro') {
      list = list.filter(c => c.pnlRealizado >= 0);
    } else if (pnlFilter === 'Prejuizo') {
      list = list.filter(c => c.pnlRealizado < 0);
    }
    return list;
  }, [closedHoldCycles, exchangeFilter, accountFilter, sideFilter, searchQuery, pnlFilter]);

  const handleMoveSort = (field: 'data' | 'local' | 'moeda' | 'tipo') => {
    if (moveSortField === field) {
      setMoveSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setMoveSortField(field);
      setMoveSortDirection(field === 'data' ? 'desc' : 'asc');
    }
  };

  const sortedMovements = useMemo(() => {
    let list = [...holds];
    if (exchangeFilter !== 'Todos') {
      list = list.filter(h => (h.exchange || '').toLowerCase() === exchangeFilter.toLowerCase());
    }
    if (accountFilter !== 'Todos') {
      list = list.filter(h => {
        const instKey = (h.exchange || 'Outra').trim().toLowerCase();
        const resolved = resolveRecordAccount(h, institutions);
        return `${instKey}:::${resolved.key}` === accountFilter;
      });
    }
    if (sideFilter !== 'Todos') {
      list = list.filter(h => {
        const side = movementSideById.get(h.id) || h.tipo_posicao || 'Long';
        return side === sideFilter;
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(h => {
        const resolved = resolveRecordAccount(h, institutions);
        return (
          h.moeda.toLowerCase().includes(q) ||
          (h.exchange || '').toLowerCase().includes(q) ||
          resolved.nome.toLowerCase().includes(q)
        );
      });
    }
    const dirFactor = moveSortDirection === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      const timeA = new Date(a.data_hora).getTime() || 0;
      const timeB = new Date(b.data_hora).getTime() || 0;

      if (moveSortField === 'local') {
        const accA = formatShortAccountLabel(resolveRecordAccount(a, institutions).nome);
        const accB = formatShortAccountLabel(resolveRecordAccount(b, institutions).nome);
        const cmp = `${(a.exchange || '').trim()} ${accA}`.localeCompare(`${(b.exchange || '').trim()} ${accB}`, 'pt-BR', { sensitivity: 'base' });
        if (cmp !== 0) return cmp * dirFactor;
      } else if (moveSortField === 'moeda') {
        const cmp = (a.moeda || '').trim().localeCompare((b.moeda || '').trim(), undefined, { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp * dirFactor;
      } else if (moveSortField === 'tipo') {
        const sideA = movementSideById.get(a.id) || a.tipo_posicao || 'Long';
        const sideB = movementSideById.get(b.id) || b.tipo_posicao || 'Long';
        const cmp = sideA.localeCompare(sideB);
        if (cmp !== 0) return cmp * dirFactor;
      } else {
        if (timeA !== timeB) return (timeA - timeB) * dirFactor;
        return ((b.ordem_sequencia ?? 0) - (a.ordem_sequencia ?? 0)) * (moveSortDirection === 'desc' ? 1 : -1);
      }

      if (timeB !== timeA) return timeB - timeA;
      return (b.ordem_sequencia ?? 0) - (a.ordem_sequencia ?? 0);
    });
  }, [holds, exchangeFilter, accountFilter, sideFilter, searchQuery, movementSideById, institutions, moveSortField, moveSortDirection]);

  const pagedPositions = useMemo(
    () => portfolioPositions.slice((posPage - 1) * posPageSize, posPage * posPageSize),
    [portfolioPositions, posPage, posPageSize]
  );

  const pagedMovements = useMemo(
    () => sortedMovements.slice((movesPage - 1) * movesPageSize, movesPage * movesPageSize),
    [sortedMovements, movesPage, movesPageSize]
  );

  const selectedPositionTxIds = useMemo(() => {
    const ids = new Set<string>();
    portfolioPositions.forEach((p) => {
      if (selectedPositionKeys.has(p.moeda)) {
        p.txIds.forEach((id) => ids.add(id));
      }
    });
    return Array.from(ids);
  }, [portfolioPositions, selectedPositionKeys]);

  const allPagePositionsSelected =
    pagedPositions.length > 0 && pagedPositions.every((p) => selectedPositionKeys.has(p.moeda));
  const somePagePositionsSelected =
    pagedPositions.some((p) => selectedPositionKeys.has(p.moeda)) && !allPagePositionsSelected;

  const allPageMovementsSelected =
    pagedMovements.length > 0 && pagedMovements.every((m) => selectedMovementIds.has(m.id));
  const somePageMovementsSelected =
    pagedMovements.some((m) => selectedMovementIds.has(m.id)) && !allPageMovementsSelected;

  useEffect(() => {
    if (posSelectAllRef.current) {
      posSelectAllRef.current.indeterminate = somePagePositionsSelected;
    }
  }, [somePagePositionsSelected]);

  useEffect(() => {
    if (moveSelectAllRef.current) {
      moveSelectAllRef.current.indeterminate = somePageMovementsSelected;
    }
  }, [somePageMovementsSelected]);

  useEffect(() => {
    const visibleTickers = new Set(portfolioPositions.map((p) => p.moeda));
    setSelectedPositionKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((key) => {
        if (visibleTickers.has(key)) next.add(key);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [portfolioPositions]);

  useEffect(() => {
    const visibleMoveIds = new Set(sortedMovements.map((m) => m.id));
    setSelectedMovementIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (visibleMoveIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [sortedMovements]);

  const togglePositionSelect = (moeda: string) => {
    setSelectedPositionKeys((prev) => {
      const next = new Set(prev);
      if (next.has(moeda)) next.delete(moeda);
      else next.add(moeda);
      return next;
    });
  };

  const toggleAllPagePositions = () => {
    setSelectedPositionKeys((prev) => {
      const next = new Set(prev);
      if (allPagePositionsSelected) {
        pagedPositions.forEach((p) => next.delete(p.moeda));
      } else {
        pagedPositions.forEach((p) => next.add(p.moeda));
      }
      return next;
    });
  };

  const toggleMovementSelect = (id: string) => {
    setSelectedMovementIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllPageMovements = () => {
    setSelectedMovementIds((prev) => {
      const next = new Set(prev);
      if (allPageMovementsSelected) {
        pagedMovements.forEach((m) => next.delete(m.id));
      } else {
        pagedMovements.forEach((m) => next.add(m.id));
      }
      return next;
    });
  };

  // Indicadores Consolidados (refletem filtro de corretora/conta ativo)
  const summaryMetrics = useMemo(() => {
    let totalInvested = 0;
    let totalHistorical = 0;
    let totalCurrent = 0;
    let netPnLValue = 0;

    portfolioPositions.forEach(p => {
      totalInvested += p.valorInvestido;
      totalHistorical += p.historicalInvested;
      totalCurrent += p.valorAtual;
      netPnLValue += p.pnlUsd;
    });

    const netPnLPct = totalHistorical > 0 ? (netPnLValue / totalHistorical) * 100 : 0;
    const closedRealizedPnl = filteredClosedCycles.reduce((sum, c) => sum + c.pnlRealizado, 0);

    return {
      totalInvested,
      totalCurrent,
      netPnLValue,
      netPnLPct,
      closedRealizedPnl,
      closedCyclesCount: filteredClosedCycles.length,
    };
  }, [portfolioPositions, filteredClosedCycles]);

  return (
    <div id="hold-desk-view-container" className="max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none space-y-2.5 text-[var(--text-main)] font-sans">
      
      {/* ─── 1. CARD ÚNICO COMPACTO: TÍTULO + 3 KPIs + AÇÕES ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 sm:py-3 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-4">
          {/* Título + Ações Mobile */}
          <div className="flex items-center justify-between lg:justify-start gap-2 shrink-0">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
              HOLD
            </h2>
            <div className="flex items-center gap-1.5 lg:hidden">
              <button
                onClick={onLaunchHoldClick}
                className="btn-primary text-xs whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Novo Hold</span>
              </button>
            </div>
          </div>

          {/* 3 Indicadores Inline */}
          <div className="grid grid-cols-3 flex-1 items-center gap-y-2 sm:gap-y-0 divide-x divide-[var(--border-color)] lg:border-x lg:border-[var(--border-color)] lg:px-1 border-t border-[var(--border-color)] pt-2 lg:border-t-0 lg:pt-0">
            {/* KPI 1: Investido */}
            <div className="pr-2 sm:px-3.5 flex flex-col justify-center">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                Investido
              </span>
              <span className="text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums text-[var(--text-main)] leading-tight">
                ${summaryMetrics.totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {/* KPI 2: Patrimônio */}
            <div className="px-2 sm:px-3.5 flex flex-col justify-center">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                Patrimônio
              </span>
              <span className="text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums text-[var(--text-main)] leading-tight">
                ${summaryMetrics.totalCurrent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {/* KPI 3: Resultado */}
            <div className="pl-2 sm:px-3.5 flex flex-col justify-center min-w-0">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                Resultado{summaryMetrics.closedCyclesCount > 0 ? ` · ${summaryMetrics.closedCyclesCount} fech.` : ''}
              </span>
              <div className="flex items-baseline gap-1.5 leading-tight truncate">
                <span className={`text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums ${summaryMetrics.netPnLValue >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                  {summaryMetrics.netPnLValue >= 0 ? '+' : '-'}${Math.abs(summaryMetrics.netPnLValue).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className={`text-[11px] font-medium tabular-nums ${summaryMetrics.netPnLValue >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                  {summaryMetrics.netPnLValue >= 0 ? '+' : ''}{summaryMetrics.netPnLPct.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>

          {/* Ações Desktop */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            <button
              onClick={onLaunchHoldClick}
              className="btn-primary text-xs whitespace-nowrap"
              id="btn-launch-hold"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Novo Hold</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Card Único: Toolbar Integrada + Tabela Posições Ativas (Padrão Trades) */}
      <div className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 transition-colors">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[var(--border-color)]">
          {/* Esquerda: Resumo inline + Atualizar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-normal">
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {portfolioPositions.length} {portfolioPositions.length === 1 ? 'ativo' : 'ativos'}
              {portfolioPositions.length !== allCalculatedPositions.length ? ` de ${allCalculatedPositions.length}` : ''}
            </span>
            <span className="text-[var(--border-color)] hidden sm:inline">·</span>
            <button
              onClick={() => handleRefreshPrices(false)}
              disabled={isRefreshingPrices}
              className="h-8 px-2.5 text-xs rounded-md bg-[var(--bg-surface-subtle)] hover:bg-[var(--border-color)] border border-[var(--border-color)] text-[var(--text-main)] hover:text-[var(--accent-primary-fg)] transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
              title={`Atualização automática a cada 15 min${lastPriceUpdateTime ? ` · Última: ${formatDateTimeDDMMAAHHMM(lastPriceUpdateTime)}` : ''}`}
            >
              <RefreshCw className={`w-3 h-3 text-[var(--accent-info)] ${isRefreshingPrices ? 'animate-spin' : ''}`} />
              <span>{isRefreshingPrices ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
          </div>

          {/* Direita: Filtros compactos (padrão Trades) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={25}
                placeholder="Buscar ativo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 pr-6 w-[130px] bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-xs rounded-md text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary-fg)] transition-colors font-normal"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  title="Limpar busca"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <select
              value={exchangeFilter}
              onChange={(e) => {
                setExchangeFilter(e.target.value);
                setAccountFilter('Todos');
              }}
              aria-label="Filtrar por corretora"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] px-2.5 rounded-md text-[var(--text-main)] text-xs focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer transition-colors font-normal"
            >
              <option value="Todos">Todas Corretoras</option>
              {availableExchanges.map(name => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>

            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              aria-label="Filtrar por conta"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] px-2.5 rounded-md text-[var(--text-main)] text-xs focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer transition-colors font-normal max-w-[190px]"
            >
              <option value="Todos">Todas Contas</option>
              {availableAccounts.map(acc => (
                <option key={acc.filterKey} value={acc.filterKey}>{acc.label}</option>
              ))}
            </select>

            <select
              value={sideFilter}
              onChange={(e) => setSideFilter(e.target.value as 'Todos' | 'Long' | 'Short')}
              aria-label="Filtrar por posição"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] px-2.5 rounded-md text-[var(--text-main)] text-xs focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer transition-colors font-normal"
            >
              <option value="Todos">Long e Short</option>
              <option value="Long">Long</option>
              <option value="Short">Short</option>
            </select>

            <select
              value={pnlFilter}
              onChange={(e) => setPnlFilter(e.target.value as any)}
              aria-label="Filtrar por resultado"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] px-2.5 rounded-md text-[var(--text-main)] text-xs focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer transition-colors font-normal"
            >
              <option value="Todos">Todos Resultados</option>
              <option value="Lucro">No Lucro</option>
              <option value="Prejuizo">No Prejuízo</option>
            </select>

            {(searchQuery || exchangeFilter !== 'Todos' || accountFilter !== 'Todos' || sideFilter !== 'Todos' || pnlFilter !== 'Todos') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setExchangeFilter('Todos');
                  setAccountFilter('Todos');
                  setSideFilter('Todos');
                  setPnlFilter('Todos');
                }}
                className="h-8 px-2.5 text-xs rounded-md bg-[var(--bg-surface-subtle)] hover:bg-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer flex items-center gap-1"
                title="Limpar filtros"
              >
                <X className="w-3 h-3" />
                <span>Limpar</span>
              </button>
            )}
          </div>
        </div>

        {/* Barra contextual de seleção múltipla (Posições Ativas) */}
        {selectedPositionKeys.size > 0 && (
          <div className="mb-2.5 px-3 py-2 rounded-lg bg-[var(--accent-destructive-soft)] border border-[var(--accent-destructive)]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-main)] tabular-nums">
              <strong>{selectedPositionKeys.size}</strong>{' '}
              {selectedPositionKeys.size === 1 ? 'ativo selecionado' : 'ativos selecionados'}
              {selectedPositionTxIds.length !== selectedPositionKeys.size
                ? ` (${selectedPositionTxIds.length} registros)`
                : ''}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedPositionKeys(new Set())}
                className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
              >
                Limpar seleção
              </button>
              <button
                type="button"
                onClick={() =>
                  setDeleteConfirm({
                    ids: selectedPositionTxIds,
                    title: 'Excluir Selecionados',
                    subtitle: `${selectedPositionKeys.size} ${selectedPositionKeys.size === 1 ? 'ativo' : 'ativos'} · ${selectedPositionTxIds.length} ${selectedPositionTxIds.length === 1 ? 'registro' : 'registros'}`,
                    message: `Tem certeza de que deseja remover ${selectedPositionTxIds.length} ${selectedPositionTxIds.length === 1 ? 'registro de Hold selecionado' : 'registros de Hold selecionados'}? Esta ação não pode ser desfeita.`,
                  })
                }
                className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-md bg-[var(--accent-destructive)] hover:bg-[var(--accent-destructive-hover)] text-[#FFFFFF] dark:text-[#05070A] text-xs font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir selecionados ({selectedPositionKeys.size})</span>
              </button>
            </div>
          </div>
        )}

        {/* Cards Mobile (< md) */}
        <div className="md:hidden space-y-2.5 mb-3">
          {portfolioPositions.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-[var(--border-color)] rounded-lg text-[var(--text-muted)] text-xs">
              {allCalculatedPositions.length === 0
                ? 'Nenhuma posição ativa no momento. Clique em "+ Novo Hold".'
                : 'Nenhum ativo corresponde aos filtros aplicados.'}
            </div>
          ) : (
            pagedPositions.map((pos) => {
                const hasGain = pos.pnlUsd >= 0;
                const isExpanded = expandedTotals.has(pos.moeda);
                const isSelected = selectedPositionKeys.has(pos.moeda);
                const firstBroker = pos.brokerBreakdown[0];
                const localText =
                  pos.brokerBreakdown.length > 1
                    ? `${pos.brokerBreakdown.length} locais (${pos.exchanges.join(', ')})`
                    : firstBroker
                    ? `${firstBroker.exchange} • ${formatShortAccountLabel(firstBroker.contaNome)}`
                    : '—';

                return (
                  <div
                    key={`mob-pos-${pos.moeda}`}
                    className={`bg-[var(--bg-surface)] border rounded-lg p-3 space-y-2.5 transition-colors ${
                      isSelected ? 'border-[var(--accent-info)]/60 bg-[var(--accent-info-soft)]' : 'border-[var(--border-color)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => togglePositionSelect(pos.moeda)}
                          aria-label={`Selecionar ${pos.moeda}`}
                          className="w-4 h-4 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer shrink-0"
                        />
                        <CryptoTokenIcon ticker={pos.moeda} size={20} />
                        <span className="text-sm font-medium text-[var(--text-main)]">{pos.moeda}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums tracking-wider border uppercase ${
                            pos.tipoPosicao === 'Long'
                              ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30'
                              : pos.tipoPosicao === 'Short'
                              ? 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30'
                              : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border-[var(--border-color)]'
                          }`}
                        >
                          {pos.tipoPosicao}
                        </span>
                      </div>
                      <span className="text-[11px] tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">{pos.dataCurta}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div>
                        <span className="text-[10px] text-[var(--text-muted)] block">P. Médio</span>
                        <span className="text-[var(--text-main)] block">{formatCryptoPrice(pos.precoMedio)}</span>
                        <span className="text-[10px] text-[var(--text-subtle)] block">{formatCryptoPrice(pos.precoAtual)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-muted)] block">Total</span>
                        <span className="font-bold text-[var(--text-main)] block">
                          ${pos.valorAtual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)] block">
                          Inv. ${pos.valorInvestido.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-[var(--text-muted)] block">Resultado</span>
                        <span className={`block ${hasGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                          {hasGain ? '+' : '-'}${Math.abs(pos.pnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className={`text-[10px] block ${hasGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                          {hasGain ? '+' : ''}{pos.pnlPercent.toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/60">
                      <span className="text-[11px] text-[var(--text-muted)] truncate">{localText}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleExpandTotal(pos.moeda)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                        >
                          <span>Detalhes</span>
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditRecords(pos.moeda, pos.txRecords)}
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              ids: pos.txIds,
                              title: `Remover ${pos.moeda}`,
                              subtitle: `${pos.txIds.length} ${pos.txIds.length === 1 ? 'registro ativo' : 'registros ativos'}`,
                              message:
                                pos.txIds.length === 1
                                  ? `Tem certeza de que deseja remover o registro de Hold em ${pos.moeda}?`
                                  : `Tem certeza de que deseja remover todos os ${pos.txIds.length} registros ativos de Hold em ${pos.moeda}?`,
                            })
                          }
                          className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--accent-destructive)] cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
          )}
        </div>

        {/* Scrollable table container (Desktop — Padrão Trades) */}
        <div className="hidden md:block overflow-auto border border-[var(--border-color)]/80 rounded-lg bg-[var(--bg-surface)]" style={{ maxHeight: 'calc(100vh - 180px)' }}>
          <table className="w-full text-left font-sans tabular-nums text-[11px] border-collapse relative">
            <thead className="sticky top-0 z-10 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-color)]/80">
              <tr>
                <th className="w-8 px-2 py-2 text-center whitespace-nowrap">
                  <input
                    ref={posSelectAllRef}
                    type="checkbox"
                    checked={allPagePositionsSelected}
                    onChange={toggleAllPagePositions}
                    aria-label="Selecionar todos os ativos da página"
                    className="w-3.5 h-3.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer align-middle"
                  />
                </th>
                {renderSortHeader('Data / Hora', 'data', 'px-2.5')}
                {renderSortHeader('Local', 'local', 'px-2')}
                {renderSortHeader('Ativo', 'moeda', 'px-2')}
                {renderSortHeader('Tipo', 'tipoPosicao', 'px-1.5')}
                {renderSortHeader('P. Médio / Cotação', 'precoMedio', 'px-2')}
                {renderSortHeader('Investido / Qtd', 'valorInvestido', 'px-2')}
                {renderSortHeader('Total', 'valorAtual', 'px-2')}
                {renderSortHeader('Resultado', 'pnlUsd', 'px-2')}
                <th className="px-2.5 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Alvos · Notas</th>
                <th className="px-2.5 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {portfolioPositions.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center py-12 text-[var(--text-subtle)]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Coins className="w-7 h-7 text-[var(--text-subtle)] opacity-60" />
                      <span className="font-normal text-xs text-[var(--text-main)]">
                        {allCalculatedPositions.length === 0
                          ? 'Nenhuma posição ativa cadastrada'
                          : 'Nenhum ativo corresponde aos filtros aplicados'}
                      </span>
                      {allCalculatedPositions.length === 0 && (
                        <span className="text-[11px] text-[var(--text-muted)] font-normal">
                          Clique em "+ Novo Hold" acima para começar.
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                pagedPositions.map(pos => {
                  const hasGain = pos.pnlUsd >= 0;
                  const isExpanded = expandedTotals.has(pos.moeda);
                  const primaryBroker = pos.brokerBreakdown[0];
                  const primaryInst = primaryBroker
                    ? institutions.find(i => i.nome.toLowerCase() === primaryBroker.exchange.toLowerCase())
                    : undefined;
                  const targetItems = [
                    pos.alvo_1 ? `A1 $${formatCryptoPrice(pos.alvo_1).replace('$', '')}` : null,
                    pos.alvo_2 ? `A2 $${formatCryptoPrice(pos.alvo_2).replace('$', '')}` : null,
                    pos.alvo_3 ? `A3 $${formatCryptoPrice(pos.alvo_3).replace('$', '')}` : null,
                  ].filter(Boolean) as string[];

                  return (
                    <React.Fragment key={pos.moeda}>
                      <tr className={`hover:bg-[var(--bg-surface-subtle)]/70 transition-colors ${isExpanded ? 'bg-[var(--bg-surface-subtle)]/50' : ''} ${selectedPositionKeys.has(pos.moeda) ? 'bg-[var(--accent-info-soft)]' : ''}`}>
                        {/* 0. SELEÇÃO */}
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={selectedPositionKeys.has(pos.moeda)}
                            onChange={() => togglePositionSelect(pos.moeda)}
                            aria-label={`Selecionar ${pos.moeda}`}
                            className="w-3.5 h-3.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer align-middle"
                          />
                        </td>

                        {/* 1. DATA */}
                        <td className="py-2.5 px-2.5 text-[11px] tabular-nums text-[var(--text-muted)] whitespace-nowrap text-left font-medium">
                          {pos.dataCurta}
                        </td>

                        {/* 2. LOCAL */}
                        <td className="px-2 py-2.5 text-left whitespace-nowrap">
                          {pos.brokerBreakdown.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => toggleExpandTotal(pos.moeda)}
                              title={pos.brokerBreakdown.map(b => `${b.exchange} • ${b.contaNome}`).join(' | ')}
                              className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                            >
                              {primaryBroker && (
                                <span className="inline-flex items-center justify-center p-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] shrink-0 shadow-xs">
                                  <InstitutionIcon
                                    iconId={primaryInst?.icone}
                                    name={primaryBroker.exchange}
                                    tipo={primaryInst?.tipo}
                                    color={primaryInst?.cor_hex}
                                    className="w-3.5 h-3.5 shrink-0"
                                    size={14}
                                  />
                                </span>
                              )}
                              <span>{pos.brokerBreakdown.length} locais</span>
                            </button>
                          ) : primaryBroker ? (
                            <div
                              title={`${primaryBroker.exchange} • ${primaryBroker.contaNome}`}
                              className="inline-flex items-center gap-1.5 max-w-[115px]"
                            >
                              <span className="inline-flex items-center justify-center p-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] shrink-0 shadow-xs">
                                <InstitutionIcon
                                  iconId={primaryInst?.icone}
                                  name={primaryBroker.exchange}
                                  tipo={primaryInst?.tipo}
                                  color={primaryInst?.cor_hex}
                                  className="w-3.5 h-3.5 shrink-0"
                                  size={14}
                                />
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)] truncate">
                                {formatShortAccountLabel(primaryBroker.contaNome)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--text-subtle)]">—</span>
                          )}
                        </td>

                        {/* 3. ATIVO */}
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <CryptoTokenIcon ticker={pos.moeda} size={18} />
                            <span className="text-[var(--text-main)] font-normal text-xs sm:text-sm">{pos.moeda}</span>
                          </div>
                        </td>

                        {/* 4. TIPO (LONG / SHORT / MISTO) */}
                        <td className="px-1.5 py-2.5 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums tracking-wider uppercase border ${
                              pos.tipoPosicao === 'Long'
                                ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30'
                                : pos.tipoPosicao === 'Short'
                                ? 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30'
                                : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border-[var(--border-color)]'
                            }`}
                          >
                            {pos.tipoPosicao}
                          </span>
                        </td>

                        {/* 5. P. MÉDIO / COTAÇÃO */}
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          <div className="flex flex-col text-right">
                            <span className="text-[var(--text-main)] tabular-nums text-xs sm:text-sm font-normal">
                              {formatCryptoPrice(pos.precoMedio)}
                            </span>
                            <span className="text-[var(--text-subtle)] tabular-nums text-[11px] font-normal">
                              {formatCryptoPrice(pos.precoAtual)}
                            </span>
                          </div>
                        </td>

                        {/* 6. INVESTIDO / QTD */}
                        <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                          <div className="flex flex-col items-end">
                            <span className="text-xs sm:text-sm font-normal text-[var(--text-main)]">
                              $ {pos.valorInvestido.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] font-normal">
                              {pos.quantidadeTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })} {pos.moeda}
                            </span>
                          </div>
                        </td>

                        {/* 7. TOTAL (clicável para expandir detalhamento por corretora) */}
                        <td
                          className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap cursor-pointer group/total"
                          onClick={() => toggleExpandTotal(pos.moeda)}
                          title={pos.brokerBreakdown.length > 1 ? `Clique para detalhar ${pos.brokerBreakdown.length} locais` : 'Clique para ver o detalhamento'}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <span className="text-xs sm:text-sm font-bold text-[var(--text-main)] group-hover/total:text-[var(--accent-info)] transition-colors">
                              $ {pos.valorAtual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            {pos.brokerBreakdown.length > 1 ? (
                              <span className={`inline-flex items-center gap-0.5 text-[10px] font-normal px-1 py-0.5 rounded transition-colors ${isExpanded ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]' : 'bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/25'}`}>
                                {isExpanded ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
                                <span>{pos.brokerBreakdown.length}</span>
                              </span>
                            ) : (
                              <span className="text-[var(--text-subtle)] opacity-60 group-hover/total:opacity-100">
                                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 8. RESULTADO */}
                        <td
                          className="px-2 py-2.5 text-xs sm:text-sm text-right whitespace-nowrap"
                          title={
                            pos.realizedPnl !== 0 || pos.historicalInvested > pos.valorInvestido
                              ? `Não realizado: ${pos.unrealizedPnl >= 0 ? '+' : '-'}$${Math.abs(pos.unrealizedPnl).toFixed(2)} | Realizado: ${pos.realizedPnl >= 0 ? '+' : '-'}$${Math.abs(pos.realizedPnl).toFixed(2)}`
                              : undefined
                          }
                        >
                          <div className="flex flex-col items-end">
                            <span className={`font-normal tabular-nums tracking-tight ${hasGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                              {hasGain ? '+' : '-'}$ {Math.abs(pos.pnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className={`text-[10px] tabular-nums ${hasGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                              {hasGain ? '+' : ''}{pos.pnlPercent.toFixed(2)}%
                            </span>
                          </div>
                        </td>

                        {/* 9. ALVOS · NOTAS */}
                        <td className="px-2.5 py-2.5 text-right max-w-[190px]">
                          <div className="flex flex-col items-end gap-0.5">
                            {targetItems.length > 0 ? (
                              <span className="text-[10px] tabular-nums text-[var(--color-long)] whitespace-nowrap">
                                {targetItems.join(' · ')}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[var(--text-subtle)]">Sem alvos</span>
                            )}
                            {pos.notas && (
                              <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[180px]" title={pos.notas}>
                                {pos.notas}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 10. AÇÕES */}
                        <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleEditRecords(pos.moeda, pos.txRecords)}
                              className="text-[var(--text-muted)] hover:text-[var(--accent-info)] transition-colors cursor-pointer"
                              title={pos.txRecords.length > 1 ? `Editar (${pos.txRecords.length} registros)` : 'Editar'}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirm({
                                  ids: pos.txIds,
                                  title: `Remover ${pos.moeda}`,
                                  subtitle: `${pos.txIds.length} ${pos.txIds.length === 1 ? 'registro ativo' : 'registros ativos'}`,
                                  message:
                                    pos.txIds.length === 1
                                      ? `Tem certeza de que deseja remover o registro de Hold em ${pos.moeda}?`
                                      : `Tem certeza de que deseja remover todos os ${pos.txIds.length} registros ativos de Hold em ${pos.moeda}?`,
                                })
                              }
                              className="text-[var(--text-subtle)] hover:text-[var(--accent-destructive)] transition-colors cursor-pointer"
                              title="Excluir"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Sub-tabela expansível detalhando a divisão por corretora */}
                      {isExpanded && (
                        <tr className="bg-[var(--bg-surface-subtle)]/50 border-b border-[var(--border-color)]">
                          <td colSpan={11} className="p-2 sm:p-2.5">
                            <div className="border border-[var(--border-color)] rounded-lg bg-[var(--bg-surface)] p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] border-b border-[var(--border-color)]/60 pb-1.5">
                                <span className="flex items-center gap-1.5">
                                  <Layers className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                                  <CryptoTokenIcon ticker={pos.moeda} size={16} />
                                  <span className="text-[var(--text-main)] font-medium">Detalhamento de {pos.moeda}</span>
                                  <span className="text-[10px] text-[var(--text-muted)]">({pos.brokerBreakdown.length} {pos.brokerBreakdown.length === 1 ? 'conta' : 'contas'})</span>
                                </span>
                                <span className="text-[10px] text-[var(--text-muted)]">
                                  Cotação atual: <strong className="text-[var(--text-main)] font-medium">{formatCryptoPrice(pos.precoAtual)}</strong>
                                </span>
                              </div>

                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-[11px] tabular-nums border-collapse">
                                  <thead>
                                    <tr className="text-[10px] uppercase tracking-wider text-[var(--text-subtle)] border-b border-[var(--border-color)]/60 font-normal">
                                      <th className="py-1.5 px-2 text-center font-normal whitespace-nowrap">Data / Hora</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Local</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Tipo</th>
                                      <th className="py-1.5 px-2 text-center font-normal">P. Médio</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Qtd</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Investido</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Total</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Resultado</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Notas</th>
                                      <th className="py-1.5 px-2 text-center font-normal">Ações</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[var(--border-color)]/40 font-normal">
                                    {pos.brokerBreakdown.map((b, bIdx) => {
                                      const bGain = b.pnlUsd >= 0;
                                      const instMatch = institutions.find(i => i.nome.toLowerCase() === b.exchange.toLowerCase());
                                      return (
                                        <tr key={`${pos.moeda}-${b.exchange}-${b.accountKey}-${bIdx}`} className="hover:bg-[var(--bg-surface-subtle)]/50 transition-colors">
                                          <td className="py-2 px-2 text-[var(--text-muted)] whitespace-nowrap">
                                            {b.dataCurta}
                                          </td>
                                          <td className="py-2 px-2 whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5" title={`${b.exchange} • ${b.contaNome}`}>
                                              <span className="inline-flex items-center justify-center p-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] shrink-0">
                                                <InstitutionIcon
                                                  iconId={instMatch?.icone}
                                                  name={b.exchange}
                                                  tipo={instMatch?.tipo}
                                                  color={instMatch?.cor_hex}
                                                  className="w-3.5 h-3.5 shrink-0"
                                                  size={14}
                                                />
                                              </span>
                                              <span className="text-[11px] text-[var(--text-muted)]">
                                                {formatShortAccountLabel(b.contaNome)}
                                              </span>
                                            </div>
                                          </td>
                                          <td className="py-2 px-2 text-center whitespace-nowrap">
                                            <span
                                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono tracking-wider uppercase border ${
                                                b.tipoPosicao === 'Long'
                                                  ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30'
                                                  : 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30'
                                              }`}
                                            >
                                              {b.tipoPosicao}
                                            </span>
                                          </td>
                                          <td className="py-2 px-2 text-right text-[var(--text-main)]">
                                            {formatCryptoPrice(b.precoMedio)}
                                          </td>
                                          <td className="py-2 px-2 text-right text-[var(--text-main)]">
                                            {b.quantidade.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
                                          </td>
                                          <td className="py-2 px-2 text-right text-[var(--text-muted)]">
                                            ${b.valorInvestido.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </td>
                                          <td className="py-2 px-2 text-right text-[var(--text-main)] font-bold">
                                            ${b.valorAtual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </td>
                                          <td className="py-2 px-2 text-right whitespace-nowrap">
                                            <span className={bGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}>
                                              {bGain ? '+' : '-'}${Math.abs(b.pnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                              <span className="text-[10px] ml-1">({bGain ? '+' : ''}{b.pnlPercent.toFixed(2)}%)</span>
                                            </span>
                                          </td>
                                          <td className="py-2 px-2 text-right text-[10px] text-[var(--text-muted)] truncate max-w-[160px]" title={b.notas}>
                                            {b.notas || '—'}
                                          </td>
                                          <td className="py-2 px-2 text-center whitespace-nowrap">
                                            <div className="inline-flex items-center justify-center gap-2">
                                              <button
                                                type="button"
                                                onClick={() => handleEditRecords(pos.moeda, b.txRecords)}
                                                className="text-[var(--text-muted)] hover:text-[var(--accent-info)] transition-colors cursor-pointer"
                                                title={b.txRecords.length > 1 ? `Editar (${b.txRecords.length} registros)` : 'Editar'}
                                              >
                                                <Pencil className="w-3.5 h-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setDeleteConfirm({
                                                    ids: b.txIds,
                                                    title: `Remover ${pos.moeda} (${b.exchange})`,
                                                    subtitle: `${b.exchange} • ${formatShortAccountLabel(b.contaNome)}`,
                                                    message:
                                                      b.txIds.length === 1
                                                        ? `Tem certeza de que deseja remover este registro de ${pos.moeda} em ${b.exchange} · ${formatShortAccountLabel(b.contaNome)}?`
                                                        : `Tem certeza de que deseja remover os ${b.txIds.length} registros de ${pos.moeda} em ${b.exchange} · ${formatShortAccountLabel(b.contaNome)}?`,
                                                  })
                                                }
                                                className="text-[var(--text-subtle)] hover:text-[var(--accent-destructive)] transition-colors cursor-pointer"
                                                title="Excluir"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={portfolioPositions.length}
          pageSize={posPageSize}
          currentPage={posPage}
          onPageChange={setPosPage}
          onPageSizeChange={setPosPageSize}
          label="ativos"
        />
      </div>

      {/* 4B. Tabela de Posições Fechadas no Hold */}
      {closedHoldCycles.length > 0 && (
        <div className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 transition-colors">
          <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[var(--border-color)]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-info)]" />
              <h2 className="text-xs font-semibold text-[var(--text-main)]">Posições Fechadas</h2>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {filteredClosedCycles.length} ciclos ·{' '}
              <strong className={summaryMetrics.closedRealizedPnl >= 0 ? 'text-[var(--color-long)] font-semibold' : 'text-[var(--color-short)] font-semibold'}>
                {summaryMetrics.closedRealizedPnl >= 0 ? '+' : '-'}${Math.abs(summaryMetrics.closedRealizedPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </span>
          </div>

          <div className="overflow-auto border border-[var(--border-color)]/80 rounded-lg bg-[var(--bg-surface)]">
            <table className="w-full text-left font-sans tabular-nums text-[11px] border-collapse">
              <thead className="bg-[var(--bg-surface-subtle)] border-b border-[var(--border-color)]/80">
                <tr>
                  <th className="px-2.5 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Abertura</th>
                  <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Fecho</th>
                  <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Local</th>
                  <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Ativo</th>
                  <th className="px-1.5 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Tipo</th>
                  <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Capital</th>
                  <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Saída</th>
                  <th className="px-2.5 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {filteredClosedCycles
                  .slice((closedPage - 1) * closedPageSize, closedPage * closedPageSize)
                  .map((c) => {
                    const gain = c.pnlRealizado >= 0;
                    const instMatch = institutions.find(i => i.nome.toLowerCase() === c.exchange.toLowerCase());
                    return (
                      <tr key={c.id} className="hover:bg-[var(--bg-surface-subtle)]/70 transition-colors">
                        <td className="py-2.5 px-2.5 tabular-nums text-[var(--text-muted)] text-[11px] whitespace-nowrap">{c.dataAberturaCurta}</td>
                        <td className="py-2.5 px-2 tabular-nums text-[var(--text-muted)] text-[11px] whitespace-nowrap">{c.dataFechoCurta}</td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 max-w-[115px]" title={`${c.exchange} • ${c.contaNome}`}>
                            <span className="inline-flex items-center justify-center p-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] shrink-0 shadow-xs">
                              <InstitutionIcon
                                iconId={instMatch?.icone}
                                name={c.exchange}
                                tipo={instMatch?.tipo}
                                color={instMatch?.cor_hex}
                                className="w-3.5 h-3.5 shrink-0"
                                size={14}
                              />
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] truncate">{formatShortAccountLabel(c.contaNome)}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <CryptoTokenIcon ticker={c.moeda} size={18} />
                            <span className="text-[var(--text-main)] font-normal text-xs sm:text-sm">{c.moeda}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums tracking-wider uppercase border ${
                              c.tipoPosicao === 'Long'
                                ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30'
                                : 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30'
                            }`}
                          >
                            {c.tipoPosicao}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-xs sm:text-sm text-[var(--text-muted)]">
                          $ {c.totalInvestido.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-xs sm:text-sm text-[var(--text-main)]">
                          {formatCryptoPrice(c.precoSaida)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                          <div className="flex flex-col items-end">
                            <span className={`text-xs sm:text-sm font-normal ${gain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                              {gain ? '+' : '-'}$ {Math.abs(c.pnlRealizado).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className={`text-[10px] ${gain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                              {gain ? '+' : ''}{c.pnlPercent.toFixed(2)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <TablePagination
            totalItems={filteredClosedCycles.length}
            pageSize={closedPageSize}
            currentPage={closedPage}
            onPageChange={setClosedPage}
            onPageSizeChange={setClosedPageSize}
            label="posições fechadas"
          />
        </div>
      )}

      {/* 5. Tabela de Histórico de Transações (Movimentações — Padrão Trades) */}
      <div className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 transition-colors">
        <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <h2 className="text-xs font-semibold text-[var(--text-main)]">Movimentações</h2>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums">{sortedMovements.length} registros</span>
        </div>

        {/* Barra contextual de seleção múltipla (Movimentações) */}
        {selectedMovementIds.size > 0 && (
          <div className="mb-2.5 px-3 py-2 rounded-lg bg-[var(--accent-destructive-soft)] border border-[var(--accent-destructive)]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-main)] tabular-nums">
              <strong>{selectedMovementIds.size}</strong>{' '}
              {selectedMovementIds.size === 1 ? 'registro selecionado' : 'registros selecionados'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedMovementIds(new Set())}
                className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
              >
                Limpar seleção
              </button>
              <button
                type="button"
                onClick={() => {
                  const ids = Array.from(selectedMovementIds);
                  setDeleteConfirm({
                    ids,
                    title: 'Excluir Movimentações',
                    subtitle: `${ids.length} ${ids.length === 1 ? 'registro selecionado' : 'registros selecionados'}`,
                    message: `Tem certeza de que deseja remover ${ids.length} ${ids.length === 1 ? 'registro de movimentação' : 'registros de movimentações'}? O preço médio e as métricas dos ativos serão recalculados.`,
                  });
                }}
                className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-md bg-[var(--accent-destructive)] hover:bg-[var(--accent-destructive-hover)] text-[#FFFFFF] dark:text-[#05070A] text-xs font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir selecionados ({selectedMovementIds.size})</span>
              </button>
            </div>
          </div>
        )}

        <div className="overflow-auto border border-[var(--border-color)]/80 rounded-lg bg-[var(--bg-surface)]">
          <table className="w-full text-left font-sans tabular-nums text-[11px] border-collapse">
            <thead className="bg-[var(--bg-surface-subtle)] border-b border-[var(--border-color)]/80">
              <tr>
                <th className="w-8 px-2 py-2 text-center whitespace-nowrap">
                  <input
                    ref={moveSelectAllRef}
                    type="checkbox"
                    checked={allPageMovementsSelected}
                    onChange={toggleAllPageMovements}
                    aria-label="Selecionar todas as movimentações da página"
                    className="w-3.5 h-3.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer align-middle"
                  />
                </th>
                {(
                  [
                    { field: 'data' as const, label: 'Data', px: 'px-2.5' },
                    { field: 'local' as const, label: 'Local', px: 'px-2' },
                    { field: 'moeda' as const, label: 'Ativo', px: 'px-2' },
                    { field: 'tipo' as const, label: 'Tipo', px: 'px-1.5' },
                  ] as const
                ).map(({ field, label, px }) => {
                  const isActive = moveSortField === field;
                  return (
                    <th
                      key={field}
                      className={`${px} py-2 text-[11px] font-normal uppercase tracking-wider text-center whitespace-nowrap group/th`}
                    >
                      <button
                        type="button"
                        onClick={() => handleMoveSort(field)}
                        title={`Ordenar por ${label} (${isActive ? (moveSortDirection === 'asc' ? 'crescente' : 'decrescente') : 'clique para ordenar'})`}
                        className={`inline-flex items-center justify-center gap-1 cursor-pointer select-none uppercase tracking-wider font-normal transition-colors ${
                          isActive
                            ? 'text-[var(--text-main)] font-medium'
                            : 'text-[var(--text-subtle)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        <span>{label}</span>
                        {isActive ? (
                          moveSortDirection === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-[var(--accent-info)] stroke-[2]" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-[var(--accent-info)] stroke-[2]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-35 group-hover/th:opacity-85 transition-opacity" />
                        )}
                      </button>
                    </th>
                  );
                })}
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Operação</th>
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Cotação</th>
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Quantidade</th>
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Valor</th>
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {sortedMovements.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-10 text-[var(--text-muted)] text-xs font-normal">
                    Nenhum registro spot encontrado.
                  </td>
                </tr>
              ) : (
                pagedMovements.map(h => {
                  const isBuy = h.tipo === 'Compra';
                  const txSide = movementSideById.get(h.id) || h.tipo_posicao || 'Long';
                  const txVal = h.valor_posicao_reduzido !== undefined ? h.valor_posicao_reduzido : h.valor_investido;
                  const instMatch = institutions.find(i => i.nome.toLowerCase() === (h.exchange || '').toLowerCase());
                  const resolvedAcc = resolveRecordAccount(h, institutions);
                  const isMoveSelected = selectedMovementIds.has(h.id);
                  return (
                    <tr key={h.id} className={`hover:bg-[var(--bg-surface-subtle)]/70 transition-colors ${isMoveSelected ? 'bg-[var(--accent-info-soft)]' : ''}`}>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={isMoveSelected}
                          onChange={() => toggleMovementSelect(h.id)}
                          aria-label={`Selecionar movimentação de ${h.moeda}`}
                          className="w-3.5 h-3.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer align-middle"
                        />
                      </td>
                      <td className="py-2.5 px-2.5 tabular-nums text-[var(--text-muted)] text-[11px] whitespace-nowrap font-medium">{formatShortDate(h.data_hora)}</td>
                      <td className="py-2.5 px-2 whitespace-nowrap font-normal">
                        <div className="inline-flex items-center gap-1.5 max-w-[115px]" title={`${h.exchange} • ${resolvedAcc.nome}`}>
                          <span className="inline-flex items-center justify-center p-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] shrink-0 shadow-xs">
                            <InstitutionIcon 
                              iconId={instMatch?.icone} 
                              name={h.exchange} 
                              tipo={instMatch?.tipo} 
                              color={instMatch?.cor_hex} 
                              className="w-3.5 h-3.5 shrink-0" 
                              size={14} 
                            />
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] truncate">{formatShortAccountLabel(resolvedAcc.nome)}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <CryptoTokenIcon ticker={h.moeda} size={18} />
                          <span className="text-[var(--text-main)] font-normal text-xs sm:text-sm">{h.moeda}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-1.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums tracking-wider uppercase border ${
                            txSide === 'Long'
                              ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30'
                              : 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30'
                          }`}
                        >
                          {txSide}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <span className={`text-[11px] font-medium ${isBuy ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                          {isBuy ? 'Compra' : 'Venda'}
                        </span>
                        {h.pnl_realizado !== undefined && (
                          <span className={`block text-[10px] tabular-nums ${h.pnl_realizado >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                            {h.pnl_realizado >= 0 ? '+' : '-'}${Math.abs(h.pnl_realizado).toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-xs sm:text-sm text-[var(--text-main)] font-normal">
                        ${h.preco_compra.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-xs sm:text-sm text-[var(--text-main)] font-normal">
                        {h.quantidade.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-xs sm:text-sm text-[var(--text-main)] font-bold">
                        $ {txVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEditHold(h)}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-info)] transition-colors cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                ids: [h.id],
                                title: 'Remover Registro',
                                subtitle: `${h.moeda} · ${h.exchange}`,
                                message: 'Tem certeza de que deseja remover este registro de aporte? O preço médio e as métricas do ativo serão recalculados.',
                              })
                            }
                            className="text-[var(--text-subtle)] hover:text-[var(--accent-destructive)] transition-colors cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={sortedMovements.length}
          pageSize={movesPageSize}
          currentPage={movesPage}
          onPageChange={setMovesPage}
          onPageSizeChange={setMovesPageSize}
          label="movimentações"
        />
      </div>

      {/* MODAL DE SELEÇÃO PARA EDITAR QUANDO HÁ MÚLTIPLOS REGISTROS */}
      {editPickerRecords && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fade-in">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-lg w-full p-4 sm:p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2">
                <CryptoTokenIcon ticker={editPickerRecords.moeda} size={20} />
                <div>
                  <h3 className="text-sm font-medium text-[var(--text-main)]">
                    Editar {editPickerRecords.moeda}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Selecione qual registro deseja editar ({editPickerRecords.records.length} encontrados)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditPickerRecords(null)}
                className="h-8 w-8 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-color)] border border-[var(--border-color)] rounded-lg">
              {editPickerRecords.records.map((rec) => {
                const resolvedAcc = resolveRecordAccount(rec, institutions);
                const isBuy = rec.tipo === 'Compra';
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-[var(--bg-surface-subtle)]/60 text-xs tabular-nums"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] text-[var(--text-muted)]">{formatShortDate(rec.data_hora)}</span>
                        <span className="text-[var(--text-main)] font-medium">
                          {rec.exchange} · {formatShortAccountLabel(resolvedAcc.nome)}
                        </span>
                        <span className={`text-[10px] font-medium ${isBuy ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                          {rec.tipo}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {formatCryptoPrice(rec.preco_compra)} × {rec.quantidade.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })} ={' '}
                        <strong className="text-[var(--text-main)] font-medium">
                          ${rec.valor_investido.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditPickerRecords(null);
                        onEditHold(rec);
                      }}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] hover:border-[var(--accent-info)]/50 text-[var(--text-main)] hover:text-[var(--accent-info)] text-xs transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Editar</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO: EXCLUIR REGISTRO(S) */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fade-in">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-sm w-full p-4 sm:p-5 shadow-2xl space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[var(--accent-destructive-soft)] text-[var(--accent-destructive)] flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-normal text-[var(--text-main)]">{deleteConfirm.title}</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{deleteConfirm.subtitle}</p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-main)] leading-relaxed">
              {deleteConfirm.message}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="btn-secondary text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => executeDeleteIds(deleteConfirm.ids)}
                className="h-8 px-3 rounded-md text-xs font-normal text-[#FFFFFF] dark:text-[#05070A] bg-[var(--accent-destructive)] hover:bg-[var(--accent-destructive-hover)] transition-colors cursor-pointer shadow-xs"
              >
                Remover
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
