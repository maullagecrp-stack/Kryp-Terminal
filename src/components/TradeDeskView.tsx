import React, { useState, useEffect, useRef } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  Plus, 
  Trash2, 
  Search, 
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  Pencil,
  Check,
  X,
  TrendingUp,
  Target,
  SlidersHorizontal,
  Flag,
  Eye,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  BookOpen
} from 'lucide-react';
import { Trade, CoinPrice, TradeStatus, Instituicao, PendingExitRequest } from '../types';
import InstitutionIcon from './InstitutionIcon';
import CryptoTokenIcon from './CryptoTokenIcon';
import TablePagination from './TablePagination';
import DateTimeInput from './DateTimeInput';
import { formatDateTimeDDMMAAHHMM, getLocalDateTimeInputValue } from '../lib/dateFormat';
import { resolveRecordAccount } from '../lib/institutionAccounts';
import { calculateTradeTrack } from '../lib/tradeTrack';
import { getTradeLeverage } from '../lib/portfolioMath';
import {
  applyTradeExit,
  getActiveTradeQuantity,
  getRemainingTradeFee,
  parseTradeDiaryFields,
  parseTradeEntryHistory,
  parseTradeExitHistory,
  parseTradeTargetClosePercents,
  rebalanceTargetClosePercentsAfterPartialExit,
  TradeDiaryFields,
  updateTradeDiaryNotas,
} from '../lib/tradeMerge';

const calcTargetPnlPercent = (entryPrice: number, targetVal: number, tipo?: 'Long' | 'Short') => {
  if (!entryPrice || !targetVal) return '';
  const isShort = tipo === 'Short';
  const pct = ((targetVal - entryPrice) / entryPrice) * 100;
  const truePct = isShort ? -pct : pct;
  return `${truePct >= 0 ? '+' : ''}${truePct.toFixed(1)}%`;
};

// COR DO BADGE DE STATUS
const getStatusColor = (status: string) => {
  switch (status) {
    case 'ABERTO': return 'bg-[var(--accent-info-soft)] text-[var(--accent-info)] border-[var(--accent-info)]/30';
    case 'WIN': return 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30';
    case 'LOSS': return 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30';
    default: return 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border-[var(--border-color)]'; // FECHADO
  }
};

const getStatusText = (status: string) => {
  switch (status) {
    case 'ABERTO': return 'OPEN';
    case 'WIN': return 'WIN';
    case 'LOSS': return 'LOSS';
    default: return 'CLOSE';
  }
};

const calcularNiveisStop = (entryPrice: number, stopLoss: number) => {
  const distancia = entryPrice - stopLoss;
  return [
    entryPrice - distancia * 0.2,  // 20%
    entryPrice - distancia * 0.4,  // 40%
    entryPrice - distancia * 0.6,  // 60%
    entryPrice - distancia * 0.8,  // 80%
    stopLoss                        // 100% (STOP)
  ];
};

const calcularNivelStop = (entryPrice: number, stopPrice: number, percentual: number) => {
  const diferenca = entryPrice - stopPrice;
  return entryPrice - (diferenca * percentual);
};

// COR DO PNL
const getPnlColor = (pnl: number) => {
  if (pnl > 0) return 'text-[var(--color-long)]';
  if (pnl < 0) return 'text-[var(--color-short)]';
  return 'text-[var(--text-muted)]'; // zero a zero
};

const renderStatusArrow = (trade: { status: string; direcao: 'LONG' | 'SHORT' }) => {
  // Definir cor baseada no status
  let cor;
  switch (trade.status) {
    case 'OPEN':
    case 'ABERTO':   cor = '#1E5F8A'; break;  // blue-500
    case 'WIN':    cor = '#0B7451'; break;  // green-500
    case 'LOSS':   cor = '#A61230'; break;  // red-500
    case 'CLOSE':
    case 'FECHADO':  cor = '#5E6775'; break;  // zinc-500
    default:       cor = '#71717a';
  }

  // Triângulo: ▲ = LONG, ▼ = SHORT
  const triangulo = trade.direcao === 'LONG' ? '▲' : '▼';

  return (
    <span
      className="status-triangle"
      style={{ color: cor }}
      title={`${trade.status} • ${trade.direcao}`}
    >
      {triangulo}
    </span>
  );
};

const calcularValorTotal = (trade: { buyPrice: number; quantity: number; alavancagem?: number }) => {
  const mult = trade.alavancagem && trade.alavancagem > 1 ? trade.alavancagem : 1;
  return trade.buyPrice * trade.quantity * mult;
};

const calcularMargem = (trade: { buyPrice: number; quantity: number }) => {
  return trade.buyPrice * trade.quantity;
};

/**
 * Formata valores numéricos com casas decimais adaptativas.
 * Usa poucas casas para números grandes, muitas casas para números pequenos.
 * Sempre preserva a precisão real via toFixed().
 */
const formatSmart = (value: number | string | null | undefined, decimals = 9) => {
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(value);
  if (isNaN(num)) return '-';
  if (num === 0) return '0';
  
  const abs = Math.abs(num);
  let casas;
  
  if (abs >= 1000) casas = 0;
  else if (abs >= 1) casas = 2;
  else if (abs >= 0.01) casas = 4;
  else if (abs >= 0.0001) casas = 6;
  else if (abs >= 0.000001) casas = 8;
  else casas = decimals;
  
  return num.toLocaleString('en-US', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
};

/**
 * Retorna o valor com precisão TOTAL para usar no tooltip (title).
 */
const formatPreciso = (value: number | string | null | undefined, decimals = 9) => {
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(value);
  if (isNaN(num)) return '-';
  return num.toFixed(decimals);
};

const formatShortAccountLabel = (accountName?: string) => {
  const clean = (accountName || '').trim();
  if (!clean || clean.toLowerCase() === 'conta principal') return 'Principal';
  return clean;
};

const classificarTempoTrade = (dataEntrada: string, dataSaida: string) => {
  const entrada = new Date(dataEntrada).getTime();
  const saida = new Date(dataSaida).getTime();
  const diffEmHoras = Math.abs(saida - entrada) / 36e5; // 36e5 = milissegundos em 1 hora

  if (diffEmHoras <= 4) return 'SCALPING';
  if (diffEmHoras <= 48) return 'DAY_TRADE';
  if (diffEmHoras <= 720) return 'SWING_TRADE'; // 30 dias * 24h
  return 'POSITION';
};

interface TradeTrackBarProps {
  compra: number;
  cotacao: number;
  stopLoss?: number | null;
  targets?: Array<number | null | undefined>;
  direcao: 'LONG' | 'SHORT';
  status?: string;
  pnl?: number;
  quantidade?: number;
  alavancagem?: number;
  precoSaida?: number | null;
  compact?: boolean;
}

const TradeTrackBar: React.FC<TradeTrackBarProps> = ({
  compra,
  cotacao,
  stopLoss,
  targets,
  direcao,
  status,
  pnl,
  quantidade,
  alavancagem,
  precoSaida,
  compact = false,
}) => {
  const track = calculateTradeTrack({
    compra,
    cotacao,
    stopLoss,
    targets,
    direcao,
    status,
    pnl,
    quantidade,
    alavancagem,
    precoSaida,
  });

  const markerColor =
    track.tone === 'profit'
      ? 'text-[var(--color-long)]'
      : track.tone === 'stop'
        ? 'text-[var(--color-short)]'
        : track.tone === 'entry'
          ? 'text-[var(--accent-info)]'
          : 'text-[var(--text-muted)]';
  const markerBg =
    track.tone === 'profit'
      ? 'bg-[var(--color-long)]'
      : track.tone === 'stop'
        ? 'bg-[var(--color-short)]'
        : track.tone === 'entry'
          ? 'bg-[var(--accent-info)]'
          : 'bg-[var(--text-muted)]';

  const fillStart = Math.min(track.entryPercent, track.markerPercent);
  const fillWidth = Math.abs(track.markerPercent - track.entryPercent);
  const isProfitSide = track.markerPercent >= track.entryPercent;
  const fillColor =
    track.tone === 'neutral'
      ? 'bg-[var(--text-subtle)]'
      : isProfitSide
        ? 'bg-gradient-to-r from-[var(--accent-info)] to-[var(--color-long)]'
        : 'bg-gradient-to-l from-[var(--accent-warn)] to-[var(--color-short)]';

  return (
    <div className={`w-full flex flex-col ${compact ? 'gap-0.5' : 'gap-1'} select-none`}>
      {/* Labels + Marker Track */}
      <div className={`relative w-full ${compact ? 'h-[22px]' : 'h-7'}`}>
        {/* Labels row */}
        <div className={`relative w-full ${compact ? 'h-3' : 'h-3.5'}`}>
          {track.nodes.map((node, idx) => {
            const alignClass =
              node.xPercent <= 5
                ? 'translate-x-0'
                : node.xPercent >= 95
                  ? '-translate-x-full'
                  : '-translate-x-1/2';

            const labelClass =
              node.tipo === 'stop'
                ? node.reached
                  ? 'text-[var(--color-short)] font-medium'
                  : 'text-[var(--color-short)]/80'
                : node.tipo === 'entrada'
                  ? 'text-[var(--accent-info)] font-medium'
                  : node.reached
                    ? 'text-[var(--color-long)] font-medium'
                    : 'text-[var(--text-subtle)]';

            return (
              <span
                key={`${node.label}-${idx}`}
                className={`absolute top-0 ${compact ? 'text-[8.5px]' : 'text-[9px]'} leading-none tabular-nums ${alignClass} ${labelClass}`}
                style={{ left: `${node.xPercent}%` }}
                title={`${node.label}: $${node.price.toFixed(4)}`}
              >
                {node.label}
              </span>
            );
          })}
        </div>

        {/* Bar + Ticks + Single Moving Marker */}
        <div className={`relative w-full h-1.5 bg-[var(--border-color)] rounded-full ${compact ? 'mt-0.5' : 'mt-1'}`}>
          {/* Directional fill from Entry to current position */}
          {fillWidth > 0.3 && (
            <div
              className={`absolute top-0 h-full rounded-full transition-all duration-300 ${fillColor}`}
              style={{
                left: `${fillStart}%`,
                width: `${fillWidth}%`,
              }}
            />
          )}

          {/* Node tick dots */}
          {track.nodes.map((node, idx) => (
            <span
              key={`tick-${node.label}-${idx}`}
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${
                node.tipo === 'stop'
                  ? 'bg-[var(--color-short)]'
                  : node.tipo === 'entrada'
                    ? 'bg-[var(--accent-info)]'
                    : node.reached
                      ? 'bg-[var(--color-long)]'
                      : 'bg-[var(--border-hover)]'
              }`}
              style={{ left: `${node.xPercent}%` }}
            />
          ))}

          {/* Current position indicator */}
          <span
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-[var(--bg-surface)] transition-all duration-300 shadow-sm ${markerBg}`}
            style={{ left: `${track.markerPercent}%` }}
            title={`Cotação atual: $${cotacao.toFixed(4)} (${track.statusLabel})`}
          />
        </div>
      </div>

      {/* Honest status summary */}
      <div className={`flex items-center justify-between ${compact ? 'text-[9.5px]' : 'text-[10px]'} leading-tight tabular-nums`}>
        <span className={markerColor}>{track.statusLabel}</span>
      </div>
    </div>
  );
};

interface TradeDeskViewProps {
  trades: Trade[];
  setTrades: React.Dispatch<React.SetStateAction<Trade[]>>;
  coinPrices: CoinPrice[];
  setCoinPrices: React.Dispatch<React.SetStateAction<CoinPrice[]>>;
  institutions: Instituicao[];
  onDeleteTrade: (id: string) => void;
  onRegisterDetailedTrade: (newTradeData: any) => void;
  onEditTrade: (trade: Trade) => void;
  showNotification: (msg: string, type?: 'success' | 'info' | 'error') => void;
  setIsCsvImportOpen: (isOpen: boolean) => void;
  isSimulating: boolean;
  setIsSimulating: React.Dispatch<React.SetStateAction<boolean>>;
  simulatedActivePnL: number;
  setSimulatedActivePnL: React.Dispatch<React.SetStateAction<number>>;
  downloadCsvTemplate: () => void;
  onLaunchTradeClick: () => void;
  saldoBanca: number;
  setSaldoBanca: React.Dispatch<React.SetStateAction<number>>;
  pendingExitQueue?: PendingExitRequest[];
  onAdvanceExitQueue?: () => void;
  onClearExitQueue?: () => void;
  theme?: 'light' | 'dark';
}

export default function TradeDeskView({
  trades,
  setTrades,
  coinPrices,
  setCoinPrices,
  institutions,
  onDeleteTrade,
  onRegisterDetailedTrade,
  onEditTrade,
  showNotification,
  setIsCsvImportOpen,
  isSimulating,
  setIsSimulating,
  simulatedActivePnL,
  setSimulatedActivePnL,
  downloadCsvTemplate,
  onLaunchTradeClick,
  saldoBanca,
  setSaldoBanca,
  pendingExitQueue = [],
  onAdvanceExitQueue,
  onClearExitQueue,
  theme = 'dark'
}: TradeDeskViewProps) {
  // Filtra apenas os trades que já foram encerrados (Fechado_Gain ou Fechado_Loss)
  const tradesFechados = trades.filter(t => t.status === 'Fechado_Gain' || t.status === 'Fechado_Loss');

  // 1. Win Rate
  const totalFechados = tradesFechados.length;
  const totalWins = tradesFechados.filter(t => t.status === 'Fechado_Gain').length;
  const winRate = totalFechados > 0 ? (totalWins / totalFechados) * 100 : 0;

  // 2. PNL Total e Fator de Lucro (Profit Factor)
  let grossProfit = 0;
  let grossLoss = 0;

  // Agrupamento para descobrir o melhor ativo
  const pnlPorAtivo: Record<string, number> = {};

  tradesFechados.forEach(t => {
    const pnl = t.pnl_realizado;
    const ativo = t.moeda;

    // Soma PNL
    if (pnl > 0) grossProfit += pnl;
    else grossLoss += Math.abs(pnl);

    // Agrupa por ativo
    if (ativo) {
      const uppercaseAtivo = ativo.toUpperCase();
      if (!pnlPorAtivo[uppercaseAtivo]) pnlPorAtivo[uppercaseAtivo] = 0;
      pnlPorAtivo[uppercaseAtivo] += pnl;
    }
  });

  const pnlTotal = grossProfit - grossLoss;
  const profitFactor = grossLoss > 0 ? (grossProfit / grossLoss) : (grossProfit > 0 ? 99.99 : 0);

  // 3. Melhor Ativo (o que tem o maior PNL acumulado)
  const melhorAtivo = Object.keys(pnlPorAtivo).length > 0 
    ? Object.keys(pnlPorAtivo).reduce((a, b) => pnlPorAtivo[a] > pnlPorAtivo[b] ? a : b) 
    : '—';

  // ─── PREPARAÇÃO DOS DADOS DO GRÁFICO (V2 - COM FILTROS) ───

  // Filter states
  const [filtroGrafico, setFiltroGrafico] = useState('TODOS');

  // 1. Extrair lista de ativos únicos para os botões de filtro
  const ativosUnicos = ['TODOS', ...new Set(tradesFechados.map(t => t.moeda?.toUpperCase()).filter(Boolean))];

  // 2. Filtrar os trades de acordo com a seleção
  const tradesParaGrafico = filtroGrafico === 'TODOS' 
    ? [...tradesFechados].sort((a, b) => new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime())
    : [...tradesFechados].filter(t => t.moeda?.toUpperCase() === filtroGrafico).sort((a, b) => new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime());

  // 3. Descobrir o Melhor e Pior Trade deste filtro
  let melhorTrade: any = null;
  let piorTrade: any = null;

  if (tradesParaGrafico.length > 0) {
    melhorTrade = tradesParaGrafico.reduce((max, t) => t.pnl_realizado > max.pnl_realizado ? t : max, tradesParaGrafico[0]);
    piorTrade = tradesParaGrafico.reduce((min, t) => t.pnl_realizado < min.pnl_realizado ? t : min, tradesParaGrafico[0]);
  }

  // 4. Montar os dados para o Recharts
  const bancaInicial = saldoBanca - pnlTotal; 
  // Se for TODOS, mostra a banca real. Se for um ativo, começa do 0 para ver o PNL isolado.
  let saldoAcumulado = filtroGrafico === 'TODOS' ? bancaInicial : 0; 

  const dadosGrafico = [{
    nome: 'Início',
    pnlDesteTrade: 0,
    ativo: '',
    equity: saldoAcumulado
  }];

  tradesParaGrafico.forEach((t, index) => {
    saldoAcumulado += t.pnl_realizado;
    dadosGrafico.push({
      nome: `Trade ${index + 1}`,
      ativo: t.moeda,
      pnlDesteTrade: t.pnl_realizado,
      equity: saldoAcumulado
    });
  });

  // Filter states
  const [tickerFilter, setTickerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<TradeStatus | 'Todos'>('Todos');
  const [exchangeFilter, setExchangeFilter] = useState('Todos');
  const [accountFilter, setAccountFilter] = useState('Todos');
  const [showAddForm, setShowAddForm] = useState(false);
  const [sortField, setSortField] = useState<'data' | 'local' | 'ativo' | 'tipo' | 'resultado'>('data');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const availableExchanges = React.useMemo(() => {
    const map = new Map<string, string>();
    institutions.forEach((i) => map.set(i.nome.trim().toLowerCase(), i.nome));
    trades.forEach((t) => {
      if (t.exchange) {
        const key = t.exchange.trim().toLowerCase();
        if (!map.has(key)) map.set(key, t.exchange.trim());
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [institutions, trades]);

  const availableAccounts = React.useMemo(() => {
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
    trades.forEach((t) => {
      const resolved = resolveRecordAccount(t, institutions);
      addOpt(t.exchange || 'Outra', resolved.key, resolved.nome);
    });
    return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [institutions, trades, exchangeFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [tickerFilter, statusFilter, exchangeFilter, accountFilter, sortField, sortDirection, trades.length]);

  // Edição do Saldo da Banca
  const [isEditingSaldo, setIsEditingSaldo] = useState(false);
  const [tempSaldo, setTempSaldo] = useState(saldoBanca.toString());

  const handleSaveSaldo = () => {
    const parsed = parseFloat(tempSaldo);
    if (!isNaN(parsed) && parsed >= 0) {
      setSaldoBanca(parsed);
      showNotification?.(`Saldo da banca atualizado para $${parsed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 'success');
    }
    setIsEditingSaldo(false);
  };

  const parseSignedDecimal = (raw: string | number | undefined | null): number | null => {
    const clean = String(raw ?? '').trim().replace(',', '.');
    if (!clean || clean === '-' || clean === '+') return null;
    const num = Number(clean);
    return Number.isFinite(num) ? num : null;
  };

  // Modal Encerramento State
  const [modalEncerramento, setModalEncerramento] = useState<{
    isOpen: boolean;
    trade: any;
    cotacaoSaida: string;
    dataSaida: string;
    tipoSaida: 'TOTAL' | 'PARCIAL';
    quantidadeSaida: string | number;
    taxaSaidaUsd: string;
    fundingAjusteUsd: string;
    pnlOverrideUsd: string;
    hitTargetIndex: number | null;
    stopMode: 'KEEP' | 'BREAKEVEN' | 'CUSTOM';
    customStopLoss: string;
    rebalanceTargets: boolean;
    fromQueue: boolean;
    alertReason?: string;
    activeTab: 'SAIDA' | 'DIARIO';
    diary: TradeDiaryFields;
  }>({
    isOpen: false,
    trade: null,
    cotacaoSaida: '',
    dataSaida: getLocalDateTimeInputValue(),
    tipoSaida: 'TOTAL',
    quantidadeSaida: '',
    taxaSaidaUsd: '',
    fundingAjusteUsd: '',
    pnlOverrideUsd: '',
    hitTargetIndex: null,
    stopMode: 'KEEP',
    customStopLoss: '',
    rebalanceTargets: true,
    fromQueue: false,
    alertReason: undefined,
    activeTab: 'SAIDA',
    diary: parseTradeDiaryFields(undefined),
  });

  const buildExitModalTrade = React.useCallback(
    (originalTrade: Trade) => {
      const coinPriceObj = coinPrices.find(
        (c) => c.moeda.toUpperCase() === originalTrade.moeda.toUpperCase()
      );
      const currentPrice = coinPriceObj ? coinPriceObj.current_price : originalTrade.preco_compra;
      const isShort = originalTrade.tipo_operacao?.toUpperCase() === 'SHORT';
      const mult = getTradeLeverage(originalTrade);
      const qtyOpen = getActiveTradeQuantity(originalTrade);
      const remainingFee = getRemainingTradeFee(originalTrade);

      return {
        ...originalTrade,
        ticker: originalTrade.moeda,
        ativo: originalTrade.moeda,
        cotacaoCompra: originalTrade.preco_compra,
        buyPrice: originalTrade.preco_compra,
        quantity: originalTrade.quantidade,
        quantidadeRestante: qtyOpen,
        direcao: (isShort ? 'SHORT' : 'LONG') as 'LONG' | 'SHORT',
        cotacao: currentPrice,
        taxa: remainingFee,
        alavancagem: mult,
        status: 'ABERTO',
        targets: [
          originalTrade.alvo_1,
          originalTrade.alvo_2,
          originalTrade.alvo_3,
          originalTrade.alvo_4,
          originalTrade.alvo_5,
          originalTrade.alvo_6,
        ],
        notas: originalTrade.notas,
        originalTrade,
      };
    },
    [coinPrices]
  );

  const openExitModalForTrade = React.useCallback(
    (
      originalTrade: Trade,
      options?: {
        cotacaoSaida?: string;
        tipoSaida?: 'TOTAL' | 'PARCIAL';
        quantidadeSaida?: string | number;
        hitTargetIndex?: number | null;
        fromQueue?: boolean;
        alertReason?: string;
      }
    ) => {
      const modalTrade = buildExitModalTrade(originalTrade);
      const qtyOpen = modalTrade.quantidadeRestante;
      setModalEncerramento({
        isOpen: true,
        trade: modalTrade,
        cotacaoSaida: options?.cotacaoSaida ?? '',
        dataSaida: getLocalDateTimeInputValue(),
        tipoSaida: options?.tipoSaida ?? 'TOTAL',
        quantidadeSaida: options?.quantidadeSaida ?? qtyOpen,
        taxaSaidaUsd: '',
        fundingAjusteUsd: '',
        pnlOverrideUsd: '',
        hitTargetIndex: options?.hitTargetIndex ?? null,
        stopMode: 'KEEP',
        customStopLoss: originalTrade.stop_loss ? String(originalTrade.stop_loss) : '',
        rebalanceTargets: true,
        fromQueue: Boolean(options?.fromQueue),
        alertReason: options?.alertReason,
        activeTab: 'SAIDA',
        diary: parseTradeDiaryFields(originalTrade.notas),
      });
    },
    [buildExitModalTrade]
  );

  const lastOpenedQueueKeyRef = useRef<string | null>(null);
  const exitModalBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!modalEncerramento.isOpen) return;
    const resetScroll = () => {
      if (exitModalBodyRef.current) {
        exitModalBodyRef.current.scrollTop = 0;
      }
    };
    resetScroll();
    const rafId = requestAnimationFrame(resetScroll);
    return () => cancelAnimationFrame(rafId);
  }, [modalEncerramento.isOpen, modalEncerramento.trade?.id, modalEncerramento.alertReason]);

  useEffect(() => {
    if (!pendingExitQueue || pendingExitQueue.length === 0) {
      lastOpenedQueueKeyRef.current = null;
      return;
    }

    const head = pendingExitQueue[0];
    const queueKey = `${head.alertId || head.tradeId}-${pendingExitQueue.length}`;
    if (lastOpenedQueueKeyRef.current === queueKey) return;

    const targetTrade = trades.find((t) => t.id === head.tradeId && t.status === 'Aberto');
    if (!targetTrade) {
      onAdvanceExitQueue?.();
      return;
    }

    lastOpenedQueueKeyRef.current = queueKey;
    const qtyOpen = getActiveTradeQuantity(targetTrade);
    const closePcts = parseTradeTargetClosePercents(targetTrade.notas);
    const hitIdx = head.triggerType === 'target' && head.targetLevel ? head.targetLevel - 1 : null;
    const plannedPct = hitIdx !== null ? closePcts[hitIdx] : null;
    const shouldSuggestPartial =
      head.triggerType === 'target' &&
      !head.isTerminalTarget &&
      ((plannedPct !== null && plannedPct > 0 && plannedPct < 100) ||
        Boolean(targetTrade.alvo_2 || targetTrade.alvo_3 || targetTrade.alvo_4 || targetTrade.alvo_5 || targetTrade.alvo_6));

    const suggestedQty =
      shouldSuggestPartial && plannedPct !== null && plannedPct > 0
        ? Number(Math.min(qtyOpen, qtyOpen * (plannedPct / 100)).toFixed(6))
        : shouldSuggestPartial
          ? Number((qtyOpen * 0.5).toFixed(6))
          : qtyOpen;

    const alertReason =
      head.triggerType === 'stop_loss'
        ? `Stop Loss acionado em $${formatSmart(head.triggerPrice || targetTrade.stop_loss || 0)}`
        : head.isTerminalTarget
          ? `Alvo Final (${head.targetLevel ? `Alvo ${head.targetLevel}` : 'Alvo'}) atingido em $${formatSmart(head.triggerPrice || 0)}`
          : `Alvo ${head.targetLevel || 1} atingido em $${formatSmart(head.triggerPrice || 0)}`;

    openExitModalForTrade(targetTrade, {
      cotacaoSaida: head.triggerPrice ? String(head.triggerPrice) : '',
      tipoSaida: shouldSuggestPartial ? 'PARCIAL' : 'TOTAL',
      quantidadeSaida: suggestedQty,
      hitTargetIndex: hitIdx,
      fromQueue: true,
      alertReason,
    });
  }, [pendingExitQueue, trades, openExitModalForTrade, onAdvanceExitQueue]);

  // Modal Detalhes (Raio-X) State
  const [modalDetalhes, setModalDetalhes] = useState<{
    isOpen: boolean;
    trade: any;
    abaAtiva: 'RESUMO' | 'DIARIO' | 'EXECUCAO';
  }>({
    isOpen: false,
    trade: null,
    abaAtiva: 'RESUMO'
  });

  // Form states matching original manual entry
  const [formData, setFormData] = useState({
    exchange: 'Binance',
    moeda: 'BTC',
    preco_compra: '',
    quantidade: '',
    taxa_corretora_usd: '2.55',
    stop_loss: '',
    alvo_1: '',
    alvo_2: '',
    alvo_3: '',
    alvo_4: '',
    alvo_5: '',
    alvo_6: '',
  });

  // Share and lift simulator states
  const [ativoSimulador, setAtivoSimulador] = useState<string | null>(null);

  // Extrair apenas os ativos únicos que possuem trades com status 'Aberto'
  const ativosAbertosSimulador = [...new Set(trades.filter(t => t.status === 'Aberto').map(t => t.moeda?.toUpperCase()).filter(Boolean))];

  const activeTrades = trades.filter(t => t.status === 'Aberto');
  const uniqueTickers = Array.from(new Set(activeTrades.map(t => t.moeda.toUpperCase()))).sort();

  const handleSelectAtivo = (ativo: string | null) => {
    setAtivoSimulador(ativo);
  };

  // Calcula o PNL em tempo real no modal (considerando alavancagem, taxa entrada, taxa saída, funding e ajuste)
  let grossPnlPreview = 0;
  let taxaEntradaProporcionalPreview = 0;
  const taxaSaidaPreview = Math.max(0, parseSignedDecimal(modalEncerramento.taxaSaidaUsd) ?? 0);
  const fundingAjustePreview = parseSignedDecimal(modalEncerramento.fundingAjusteUsd) ?? 0;
  const overridePnlVal = parseSignedDecimal(modalEncerramento.pnlOverrideUsd);
  let calculatedNetPnlPreview = 0;
  let pnlPreview = 0;
  let isWin = false;

  if (modalEncerramento.trade && modalEncerramento.cotacaoSaida && modalEncerramento.quantidadeSaida) {
    const entrada = parseFloat(modalEncerramento.trade.cotacaoCompra) || 0;
    const saida = parseFloat(modalEncerramento.cotacaoSaida) || 0;
    const totalDisponivel =
      parseFloat((modalEncerramento.trade.quantidadeRestante ?? modalEncerramento.trade.quantidade ?? 0).toString()) || 0;
    const qtdSaindo =
      modalEncerramento.tipoSaida === 'TOTAL'
        ? totalDisponivel
        : Math.min(totalDisponivel, parseFloat(modalEncerramento.quantidadeSaida.toString()) || 0);
    const mult = getTradeLeverage(modalEncerramento.trade);
    const origForFee = modalEncerramento.trade.originalTrade;
    const taxaRestante = origForFee
      ? getRemainingTradeFee(origForFee)
      : parseFloat((modalEncerramento.trade.taxa || 0).toString()) || 0;
    taxaEntradaProporcionalPreview =
      modalEncerramento.tipoSaida === 'TOTAL'
        ? taxaRestante
        : totalDisponivel > 0
          ? taxaRestante * Math.min(1, qtdSaindo / totalDisponivel)
          : taxaRestante;

    if (modalEncerramento.trade.direcao === 'LONG') {
      grossPnlPreview = (saida - entrada) * qtdSaindo * mult;
    } else { // SHORT
      grossPnlPreview = (entrada - saida) * qtdSaindo * mult;
    }

    calculatedNetPnlPreview =
      grossPnlPreview - taxaEntradaProporcionalPreview - taxaSaidaPreview + fundingAjustePreview;
    pnlPreview = overridePnlVal !== null ? overridePnlVal : calculatedNetPnlPreview;
    isWin = pnlPreview >= 0;
  }

  // Handle adding new trade from inline compact form
  const handleAddNewTrade = (e: React.FormEvent) => {
    e.preventDefault();
    const { moeda, preco_compra, quantidade, taxa_corretora_usd } = formData;

    if (!moeda || !preco_compra || !quantidade) {
      showNotification('Preencha os campos obrigatórios (Moeda, Preço de Compra, Quantidade).', 'error');
      return;
    }

    const parsePrice = (val: string): number | null => {
      if (!val) return null;
      const clean = val.replace(',', '.').trim();
      const parsed = parseFloat(clean);
      return isNaN(parsed) ? null : parsed;
    };

    const priceN = parsePrice(preco_compra);
    const qtyN = parsePrice(quantidade);
    const feeN = parsePrice(taxa_corretora_usd) || 0;

    if (priceN === null || priceN <= 0) {
      showNotification('Preço de Entrada deve ser um valor numérico maior que zero.', 'error');
      return;
    }
    if (qtyN === null || qtyN <= 0) {
      showNotification('A quantidade da posição deve ser maior que zero.', 'error');
      return;
    }

    const stopN = parsePrice(formData.stop_loss);
    const a1 = parsePrice(formData.alvo_1);
    const a2 = parsePrice(formData.alvo_2);
    const a3 = parsePrice(formData.alvo_3);
    const a4 = parsePrice(formData.alvo_4);
    const a5 = parsePrice(formData.alvo_5);
    const a6 = parsePrice(formData.alvo_6);

    if (a1 === null || isNaN(a1)) {
      showNotification('Take Profit - Alvo 1 é compulsório.', 'error');
      return;
    }

    // Call submit handler
    onRegisterDetailedTrade({
      data_hora: new Date().toISOString(),
      exchange: formData.exchange,
      moeda: moeda.toUpperCase().trim(),
      preco_compra: priceN,
      quantidade: qtyN,
      taxa_corretora_usd: feeN,
      stop_loss: stopN,
      alvo_1: a1,
      alvo_2: a2,
      alvo_3: a3,
      alvo_4: a4,
      alvo_5: a5,
      alvo_6: a6,
      tipo_operacao: 'Long',
      estrategia: 'Price Action',
      notas: 'Lançamento expresso via Trade Desk',
      moeda_taxa: 'USDT',
      quantidade_taxa: feeN
    });

    // Reset fields
    setFormData(prev => ({
      ...prev,
      moeda: 'BTC',
      preco_compra: '',
      quantidade: '',
      stop_loss: '',
      alvo_1: '',
      alvo_2: '',
      alvo_3: '',
      alvo_4: '',
      alvo_5: '',
      alvo_6: '',
    }));
    setShowAddForm(false);
  };

  // Scoped trades (before status filter) for accurate status counters
  const scopedTradesForCounts = trades.filter(t => {
    const matchesTicker = t.moeda.toLowerCase().includes(tickerFilter.toLowerCase());
    const instKey = (t.exchange || 'Outra').trim().toLowerCase();
    const matchesExchange =
      exchangeFilter === 'Todos' || instKey === exchangeFilter.trim().toLowerCase();
    const resolvedAcc = resolveRecordAccount(t, institutions);
    const matchesAccount =
      accountFilter === 'Todos' || `${instKey}:::${resolvedAcc.key}` === accountFilter;
    return matchesTicker && matchesExchange && matchesAccount;
  });

  const countAberto = scopedTradesForCounts.filter(t => t.status === 'Aberto').length;
  const countGanho = scopedTradesForCounts.filter(t => t.status === 'Fechado_Gain').length;
  const countPerda = scopedTradesForCounts.filter(t => t.status === 'Fechado_Loss').length;
  const countFechado = scopedTradesForCounts.filter(t => t.status !== 'Aberto').length;

  // Filtered trades list output
  const filteredTrades = scopedTradesForCounts.filter(t =>
    statusFilter === 'Todos' ? true : t.status === statusFilter
  );

  const currentPriceMap = React.useMemo(() => {
    const map = new Map<string, number>();
    coinPrices.forEach((c) => {
      map.set(c.moeda.toUpperCase(), c.current_price);
    });
    return map;
  }, [coinPrices]);

  const getTradePnl = React.useCallback((t: Trade) => {
    if (t.status !== 'Aberto') return t.pnl_realizado;
    const livePrice = currentPriceMap.get(t.moeda.toUpperCase());
    const currentPrice = livePrice !== undefined ? livePrice : t.preco_compra;
    const mult = getTradeLeverage(t);
    const isShort = t.tipo_operacao?.toUpperCase() === 'SHORT';
    const qtyOpen = getActiveTradeQuantity(t);
    const remainingFee = getRemainingTradeFee(t);
    return isShort
      ? (t.preco_compra - currentPrice) * qtyOpen * mult - remainingFee
      : (currentPrice - t.preco_compra) * qtyOpen * mult - remainingFee;
  }, [currentPriceMap]);

  const handleSort = (field: 'data' | 'local' | 'ativo' | 'tipo' | 'resultado') => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'data' || field === 'resultado' ? 'desc' : 'asc');
    }
  };

  const renderSortHeader = (
    label: string,
    field: 'data' | 'local' | 'ativo' | 'tipo' | 'resultado',
    px = 'px-2'
  ) => {
    const isActive = sortField === field;
    return (
      <th
        key={field}
        className={`${px} py-2 text-[11px] font-normal uppercase tracking-wider text-center whitespace-nowrap group/th`}
      >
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

  const sortedTrades = React.useMemo(() => {
    const list = [...filteredTrades];
    const dirFactor = sortDirection === 'asc' ? 1 : -1;

    list.sort((a, b) => {
      const timeA = new Date(a.data_hora).getTime() || 0;
      const timeB = new Date(b.data_hora).getTime() || 0;

      if (sortField === 'data') {
        if (timeA !== timeB) return (timeA - timeB) * dirFactor;
        return (a.moeda || '').localeCompare(b.moeda || '');
      }

      if (sortField === 'local') {
        const accA = formatShortAccountLabel(resolveRecordAccount(a, institutions).nome);
        const accB = formatShortAccountLabel(resolveRecordAccount(b, institutions).nome);
        const localA = `${(a.exchange || '').trim()} ${accA}`;
        const localB = `${(b.exchange || '').trim()} ${accB}`;
        const cmp = localA.localeCompare(localB, 'pt-BR', { sensitivity: 'base' });
        if (cmp !== 0) return cmp * dirFactor;
        return timeB - timeA;
      }

      if (sortField === 'ativo') {
        const cmp = (a.moeda || '').trim().localeCompare((b.moeda || '').trim(), undefined, {
          numeric: true,
          sensitivity: 'base',
        });
        if (cmp !== 0) return cmp * dirFactor;
        return timeB - timeA;
      }

      if (sortField === 'resultado') {
        const pnlA = getTradePnl(a);
        const pnlB = getTradePnl(b);
        if (pnlA !== pnlB) return (pnlA - pnlB) * dirFactor;
        return timeB - timeA;
      }

      // 'tipo': agrupa por direção (LONG / SHORT) e alavancagem
      const dirA = a.tipo_operacao?.toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG';
      const dirB = b.tipo_operacao?.toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG';
      if (dirA !== dirB) {
        return dirA.localeCompare(dirB) * dirFactor;
      }
      const levA = getTradeLeverage(a);
      const levB = getTradeLeverage(b);
      if (levA !== levB) {
        return (levA - levB) * dirFactor;
      }
      return timeB - timeA;
    });

    return list;
  }, [filteredTrades, sortField, sortDirection, institutions, getTradePnl]);

  const totalPages = Math.max(1, Math.ceil(sortedTrades.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTrades = sortedTrades.slice((safePage - 1) * pageSize, safePage * pageSize);

  const [selectedTradeIds, setSelectedTradeIds] = useState<Set<string>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{
    ids: string[];
    title: string;
    subtitle: string;
    message: string;
  } | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const allPageSelected =
    paginatedTrades.length > 0 && paginatedTrades.every((t) => selectedTradeIds.has(t.id));
  const somePageSelected =
    paginatedTrades.some((t) => selectedTradeIds.has(t.id)) && !allPageSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = somePageSelected;
    }
  }, [somePageSelected]);

  useEffect(() => {
    const visibleIds = new Set(sortedTrades.map((t) => t.id));
    setSelectedTradeIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (visibleIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [sortedTrades]);

  const toggleTradeSelect = (id: string) => {
    setSelectedTradeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllPageTrades = () => {
    setSelectedTradeIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        paginatedTrades.forEach((t) => next.delete(t.id));
      } else {
        paginatedTrades.forEach((t) => next.add(t.id));
      }
      return next;
    });
  };

  const executeDeleteIds = (ids: string[]) => {
    const idSet = new Set(ids);
    if (idSet.size === 0) {
      setDeleteConfirm(null);
      return;
    }
    if (idSet.size === 1) {
      onDeleteTrade(ids[0]);
    } else {
      setTrades((prev) => prev.filter((t) => !idSet.has(t.id)));
      showNotification(`${idSet.size} trades removidos do diário.`, 'info');
    }
    setSelectedTradeIds((prev) => {
      const next = new Set(prev);
      idSet.forEach((id) => next.delete(id));
      return next;
    });
    setDeleteConfirm(null);
  };

  // Efeito para manter a simulação desativada por padrão ou quando não há simulação baseada em sliders
  useEffect(() => {
    setSimulatedActivePnL(0);
    setIsSimulating(false);
  }, [setSimulatedActivePnL, setIsSimulating]);

  return (
    <div className="max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none space-y-2.5 font-sans text-[var(--text-main)] select-none">
      
      {/* ─── CARD ÚNICO COMPACTO: TÍTULO + KPIs + AÇÃO ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl px-3.5 py-2.5 sm:py-3 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-4">
          {/* Título + Espaço equivalente (Desktop) / Ação (Mobile) */}
          <div className="flex items-center justify-between lg:justify-start gap-2 shrink-0">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
              TRADES
            </h2>
            <div className="hidden lg:block w-[124px] shrink-0" aria-hidden="true" />
            <div className="lg:hidden">
              <button
                onClick={onLaunchTradeClick}
                className="btn-primary text-xs whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Novo Trade</span>
              </button>
            </div>
          </div>

          {/* 5 Indicadores Compactos */}
          <div className="grid grid-cols-2 sm:grid-cols-5 flex-1 items-center gap-y-2 sm:gap-y-0 sm:divide-x divide-[var(--border-color)] lg:border-x lg:border-[var(--border-color)] lg:px-1 border-t border-[var(--border-color)] pt-2 lg:border-t-0 lg:pt-0">
            {/* 1. Saldo da Banca */}
            <div className="col-span-2 sm:col-span-1 sm:px-3 flex flex-col justify-center">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                Banca
              </span>
              {isEditingSaldo ? (
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">$</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={tempSaldo}
                    onChange={(e) => setTempSaldo(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveSaldo();
                      if (e.key === 'Escape') setIsEditingSaldo(false);
                    }}
                    autoFocus
                    className="w-24 h-8 px-2 text-xs bg-[var(--bg-main)] border border-[var(--accent-primary-fg)] rounded text-[var(--text-main)] font-mono focus:outline-none"
                    placeholder="0.00"
                  />
                  <button
                    onClick={handleSaveSaldo}
                    className="h-8 w-8 flex items-center justify-center rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] transition-colors cursor-pointer shrink-0"
                    title="Salvar novo saldo"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setIsEditingSaldo(false)}
                    className="h-8 w-8 flex items-center justify-center rounded bg-[var(--bg-surface-subtle)] hover:bg-[var(--border-color)] text-[var(--text-muted)] transition-colors cursor-pointer shrink-0"
                    title="Cancelar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  className="flex items-center gap-1.5 group cursor-pointer"
                  onClick={() => {
                    setTempSaldo(saldoBanca.toString());
                    setIsEditingSaldo(true);
                  }}
                  title="Clique para editar o capital da sua banca"
                >
                  <span className="text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums text-[var(--text-main)] group-hover:text-[var(--accent-info)] transition-colors leading-tight">
                    ${saldoBanca.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <Pencil className="w-3 h-3 text-[var(--text-subtle)] opacity-70 group-hover:opacity-100 group-hover:text-[var(--accent-info)] transition-colors shrink-0" />
                </div>
              )}
            </div>

            {/* 2. Taxa Acerto */}
            <div className="sm:px-3 flex flex-col justify-center">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                Acerto
              </span>
              <div className="flex items-baseline gap-1.5 leading-tight">
                <span className="text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums text-[var(--text-main)]">
                  {winRate.toFixed(1)}%
                </span>
                <span className="text-[11px] text-[var(--text-subtle)] tabular-nums font-normal">
                  ({totalWins}/{totalFechados})
                </span>
              </div>
            </div>

            {/* 3. Resultado */}
            <div className="sm:px-3 flex flex-col justify-center">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                Resultado
              </span>
              <span className={`text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums leading-tight ${pnlTotal >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                {pnlTotal >= 0 ? '+' : '-'}${Math.abs(pnlTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {/* 4. Profit Factor */}
            <div className="sm:px-3 flex flex-col justify-center" title="Profit Factor">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                PF
              </span>
              <span className="text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums text-[var(--text-main)] leading-tight">
                {profitFactor.toFixed(2)}x
              </span>
            </div>

            {/* 5. Top Ativo */}
            <div className="sm:px-3 flex flex-col justify-center">
              <span className="text-[10px] font-normal uppercase tracking-wider text-[var(--text-muted)] leading-none mb-1.5">
                Top
              </span>
              <div className="flex items-baseline gap-1.5 leading-tight truncate">
                <span className="text-base sm:text-[17px] font-bold font-mono tracking-tight tabular-nums text-[var(--text-main)]">
                  {melhorAtivo}
                </span>
                {melhorAtivo !== '—' && (
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums font-normal truncate">
                    ${pnlPorAtivo[melhorAtivo]?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Ação Desktop */}
          <div className="hidden lg:flex items-center shrink-0">
            <button
              onClick={onLaunchTradeClick}
              className="btn-primary text-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Novo Trade</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. Tabela "Operações" */}
      <div className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 transition-colors">
        
        {/* Table Header Filter tools */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[var(--border-color)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal">
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {filteredTrades.length} {filteredTrades.length === 1 ? 'posição' : 'posições'}
            </span>
            <span className="text-[var(--border-color)] hidden sm:inline">·</span>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-xs font-semibold text-[var(--accent-info)] tabular-nums">{countAberto}</span>
                <span className="text-[11px] text-[var(--text-muted)]">Aberto</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-xs font-semibold text-[var(--color-long)] tabular-nums">{countGanho}</span>
                <span className="text-[11px] text-[var(--text-muted)]">Ganho</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-xs font-semibold text-[var(--color-short)] tabular-nums">{countPerda}</span>
                <span className="text-[11px] text-[var(--text-muted)]">Perda</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-xs font-semibold text-[var(--text-muted)] tabular-nums">{countFechado}</span>
                <span className="text-[11px] text-[var(--text-muted)]">Fechado</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
              <input
                type="text"
                placeholder="Buscar ativo..."
                value={tickerFilter}
                onChange={(e) => setTickerFilter(e.target.value)}
                className="h-8 pl-8 pr-2.5 w-[130px] bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-xs rounded-md text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary-fg)] transition-colors font-normal"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-xs rounded-md px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer transition-colors font-normal"
            >
              <option value="Todos">Todos Status</option>
              <option value="Aberto">Abertos</option>
              <option value="Fechado_Gain">Ganhos</option>
              <option value="Fechado_Loss">Perdas</option>
            </select>

            <select
              value={exchangeFilter}
              onChange={(e) => {
                setExchangeFilter(e.target.value);
                setAccountFilter('Todos');
              }}
              aria-label="Filtrar por instituição"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-xs rounded-md px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer transition-colors font-normal"
            >
              <option value="Todos">Todas Corretoras</option>
              {availableExchanges.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              aria-label="Filtrar por conta"
              className="h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-xs rounded-md px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer transition-colors font-normal max-w-[190px]"
            >
              <option value="Todos">Todas Contas</option>
              {availableAccounts.map((acc) => (
                <option key={acc.filterKey} value={acc.filterKey}>
                  {acc.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Barra contextual de seleção múltipla */}
        {selectedTradeIds.size > 0 && (
          <div className="mb-2.5 px-3 py-2 rounded-lg bg-[var(--accent-destructive-soft)] border border-[var(--accent-destructive)]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-main)] tabular-nums">
              <strong>{selectedTradeIds.size}</strong>{' '}
              {selectedTradeIds.size === 1 ? 'operação selecionada' : 'operações selecionadas'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTradeIds(new Set())}
                className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
              >
                Limpar seleção
              </button>
              <button
                type="button"
                onClick={() =>
                  setDeleteConfirm({
                    ids: Array.from(selectedTradeIds),
                    title: 'Excluir Selecionados',
                    subtitle: `${selectedTradeIds.size} ${selectedTradeIds.size === 1 ? 'operação selecionada' : 'operações selecionadas'}`,
                    message: `Tem certeza de que deseja remover ${selectedTradeIds.size} ${selectedTradeIds.size === 1 ? 'operação selecionada' : 'operações selecionadas'}? Esta ação não pode ser desfeita.`,
                  })
                }
                className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-md bg-[var(--accent-destructive)] hover:bg-[var(--accent-destructive-hover)] text-[#FFFFFF] dark:text-[#05070A] text-xs font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir selecionados ({selectedTradeIds.size})</span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile Card View (< md) */}
        <div className="md:hidden space-y-2.5 mb-3">
          {paginatedTrades.length > 0 ? (
            paginatedTrades.map((originalTrade, index) => {
              const coinPriceObj = coinPrices.find(c => c.moeda.toUpperCase() === originalTrade.moeda.toUpperCase());
              const currentPrice = coinPriceObj ? coinPriceObj.current_price : originalTrade.preco_compra;
              const isShort = originalTrade.tipo_operacao === 'Short';
              const mult = getTradeLeverage(originalTrade);
              const qty = getActiveTradeQuantity(originalTrade);
              const isAbertoMobile = originalTrade.status === 'Aberto';
              const displayQtyMobile = isAbertoMobile ? qty : originalTrade.quantidade;
              const remainingFeeMobile = isAbertoMobile ? getRemainingTradeFee(originalTrade) : 0;
              const margemUsd = originalTrade.preco_compra * displayQtyMobile;
              const exposicaoUsd = margemUsd * mult;
              const pnlVal = isAbertoMobile
                ? (isShort
                    ? (originalTrade.preco_compra - currentPrice) * qty * mult - remainingFeeMobile
                    : (currentPrice - originalTrade.preco_compra) * qty * mult - remainingFeeMobile)
                : originalTrade.pnl_realizado;
              const isGain = pnlVal >= 0;
              const isSelected = selectedTradeIds.has(originalTrade.id);
              const mobileStatus =
                originalTrade.status === 'Aberto'
                  ? 'ABERTO'
                  : originalTrade.status === 'Fechado_Gain'
                    ? 'WIN'
                    : originalTrade.status === 'Fechado_Loss'
                      ? 'LOSS'
                      : 'FECHADO';

              return (
                <div
                  key={`mobile-${originalTrade.id || 'trade'}-${index}`}
                  className={`bg-[var(--bg-surface)] border rounded-lg p-3 space-y-2.5 transition-colors ${
                    isSelected ? 'border-[var(--accent-info)]/60 bg-[var(--accent-info-soft)]' : 'border-[var(--border-color)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleTradeSelect(originalTrade.id)}
                        aria-label={`Selecionar ${originalTrade.moeda}`}
                        className="w-4 h-4 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer shrink-0"
                      />
                      <CryptoTokenIcon ticker={originalTrade.moeda} size={20} />
                      <span className="text-sm font-medium text-[var(--text-main)]">{originalTrade.moeda}</span>
                      <span
                        className={`inline-flex items-center justify-center h-[20px] px-1.5 rounded text-[10px] leading-none font-mono tabular-nums border ${
                          isShort
                            ? 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30'
                            : 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30'
                        }`}
                        title={`${isShort ? 'SHORT' : 'LONG'} · Alavancagem ${mult}x`}
                      >
                        {mult}X
                      </span>
                    </div>
                    <span className="text-[11px] tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
                      {formatDateTimeDDMMAAHHMM(originalTrade.data_hora)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-[10px] text-[var(--text-muted)] block">Entrada</span>
                      <span className="text-[var(--text-main)]">${formatSmart(originalTrade.preco_compra)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[var(--text-muted)] block">
                        {mult > 1 ? 'Exposição' : 'Total'}
                      </span>
                      <span className="font-bold text-[var(--text-main)]">
                        ${exposicaoUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      {mult > 1 && (
                        <span className="text-[10px] text-[var(--text-muted)] block">
                          Margem ${margemUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[var(--text-muted)] block">Resultado</span>
                      <span className={isGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}>
                        {isGain ? '+' : '-'}${Math.abs(pnlVal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  <div className="pt-1">
                    <TradeTrackBar
                      compra={originalTrade.preco_compra}
                      cotacao={currentPrice}
                      stopLoss={originalTrade.stop_loss || 0}
                      targets={[
                        originalTrade.alvo_1,
                        originalTrade.alvo_2,
                        originalTrade.alvo_3,
                        originalTrade.alvo_4,
                        originalTrade.alvo_5,
                        originalTrade.alvo_6,
                      ]}
                      direcao={isShort ? 'SHORT' : 'LONG'}
                      status={mobileStatus}
                      pnl={pnlVal}
                      quantidade={qty}
                      alavancagem={mult}
                      precoSaida={originalTrade.preco_saida}
                      compact
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/60">
                    <span className="text-[11px] text-[var(--text-muted)] truncate">
                      {originalTrade.exchange} • {formatShortAccountLabel(resolveRecordAccount(originalTrade, institutions).nome)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {originalTrade.status === 'Aberto' ? (
                        <button
                          type="button"
                          onClick={() => openExitModalForTrade(originalTrade)}
                          className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] text-xs text-[var(--text-main)] cursor-pointer flex items-center"
                        >
                          Saída
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setModalDetalhes({
                          isOpen: true,
                          trade: {
                            ...originalTrade,
                            ticker: originalTrade.moeda,
                            ativo: originalTrade.moeda,
                            dataEntrada: originalTrade.data_hora,
                            cotacaoCompra: originalTrade.preco_compra,
                            compra: originalTrade.preco_compra,
                            quantidade: originalTrade.quantidade,
                            quantidadeRestante: qty,
                            direcao: isShort ? 'SHORT' : 'LONG',
                            stopLoss: originalTrade.stop_loss || 0,
                            targets: [
                              originalTrade.alvo_1,
                              originalTrade.alvo_2,
                              originalTrade.alvo_3,
                              originalTrade.alvo_4,
                              originalTrade.alvo_5,
                              originalTrade.alvo_6,
                            ],
                            alavancagem: mult,
                            pnl: pnlVal,
                            status:
                              originalTrade.status === 'Aberto'
                                ? 'ABERTO'
                                : originalTrade.status === 'Fechado_Gain'
                                  ? 'WIN'
                                  : 'LOSS',
                            originalTrade,
                          },
                          abaAtiva: parseTradeEntryHistory(originalTrade.notas).length > 1 ? 'EXECUCAO' : 'RESUMO',
                        })}
                        className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                        title="Detalhes / Execução"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTrade(originalTrade)}
                        className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                        title="Editar"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTradeIds((prev) => {
                            const next = new Set(prev);
                            next.delete(originalTrade.id);
                            return next;
                          });
                          onDeleteTrade(originalTrade.id);
                        }}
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
          ) : (
            <div className="text-center py-8 border border-dashed border-[var(--border-color)] rounded-lg text-xs text-[var(--text-muted)]">
              Nenhuma operação cadastrada
            </div>
          )}
        </div>

        {/* Scrollable table container (Desktop) */}
        <div className="hidden md:block overflow-auto border border-[var(--border-color)]/80 rounded-lg bg-[var(--bg-surface)]" style={{ maxHeight: 'calc(100vh - 180px)' }}>
          <table className="w-full text-left font-sans tabular-nums text-[11px] border-collapse relative">
            <thead className="sticky top-0 z-10 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-color)]/80">
              <tr>
                <th className="w-8 px-2 py-2 text-center whitespace-nowrap">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleAllPageTrades}
                    aria-label="Selecionar todas as operações da página"
                    className="w-3.5 h-3.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer align-middle"
                  />
                </th>
                {renderSortHeader('Data / Hora', 'data', 'px-2.5')}
                {renderSortHeader('Local', 'local', 'px-2')}
                {renderSortHeader('Ativo', 'ativo', 'px-2')}
                {renderSortHeader('Tipo', 'tipo', 'px-1.5')}
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Entrada / Cotação</th>
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Exposição</th>
                {renderSortHeader('Resultado', 'resultado', 'px-2')}
                <th className="px-2.5 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center min-w-[215px] whitespace-nowrap">Stop · Track · Alvo</th>
                <th className="px-2 py-2 text-[11px] font-normal uppercase tracking-wider text-[var(--text-subtle)] text-center whitespace-nowrap">Ações</th>
              </tr>
            </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {paginatedTrades.length > 0 ? (
                  paginatedTrades.map((originalTrade, index) => {
                    const coinPriceObj = coinPrices.find(c => c.moeda.toUpperCase() === originalTrade.moeda.toUpperCase());
                    const livePrice = coinPriceObj ? coinPriceObj.current_price : originalTrade.preco_compra;
                    
                    const currentPrice = livePrice;
                    const mult = getTradeLeverage(originalTrade);
                    const isShortTrade = originalTrade.tipo_operacao?.toUpperCase() === 'SHORT';
                    const qtyOpen = getActiveTradeQuantity(originalTrade);

                    const isAberto = originalTrade.status === 'Aberto';
                    const remainingFee = isAberto ? getRemainingTradeFee(originalTrade) : 0;
                    const displayQty = isAberto ? qtyOpen : originalTrade.quantidade;
                    
                    let estimatedPnlValue = 0;

                    if (isAberto) {
                      estimatedPnlValue = isShortTrade
                        ? (originalTrade.preco_compra - currentPrice) * qtyOpen * mult - remainingFee
                        : (currentPrice - originalTrade.preco_compra) * qtyOpen * mult - remainingFee;
                    } else {
                      estimatedPnlValue = originalTrade.pnl_realizado;
                    }

                    // Map originalTrade properties
                    const trade = {
                      id: originalTrade.id,
                      ticker: originalTrade.moeda,
                      ativo: originalTrade.moeda,
                      dataEntrada: originalTrade.data_hora,
                      cotacaoCompra: originalTrade.preco_compra,
                      compra: originalTrade.preco_compra,
                      quantidade: originalTrade.quantidade,
                      date: formatDateTimeDDMMAAHHMM(originalTrade.data_hora),
                      institution: originalTrade.exchange,
                      instituicao: originalTrade.exchange,
                      buyPrice: originalTrade.preco_compra,
                      quantity: displayQty,
                      stopLoss: originalTrade.stop_loss || 0,
                      targets: [
                        originalTrade.alvo_1,
                        originalTrade.alvo_2,
                        originalTrade.alvo_3,
                        originalTrade.alvo_4,
                        originalTrade.alvo_5,
                        originalTrade.alvo_6
                      ],
                      alvo1: originalTrade.alvo_1 || 0,
                      alvo2: originalTrade.alvo_2 || 0,
                      alvo3: originalTrade.alvo_3 || 0,
                      alvo4: originalTrade.alvo_4 || 0,
                      alvo5: originalTrade.alvo_5 || 0,
                      alvo6: originalTrade.alvo_6 || 0,
                      trackPosicao: originalTrade.trackPosicao,
                      alavancagem: mult,
                      precoSaida: originalTrade.preco_saida,
                      status: originalTrade.status === 'Aberto' 
                        ? 'ABERTO' 
                        : originalTrade.status === 'Fechado_Gain' 
                          ? 'WIN' 
                          : originalTrade.status === 'Fechado_Loss' 
                            ? 'LOSS' 
                            : 'FECHADO',
                      pnl: originalTrade.status === 'Aberto' ? estimatedPnlValue : originalTrade.pnl_realizado,
                      direcao: (originalTrade.tipo_operacao?.toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG') as 'LONG' | 'SHORT',
                      quantidadeRestante: qtyOpen,
                      cotacao: currentPrice,
                      taxa: remainingFee
                    };

                    const isShort = trade.direcao === 'SHORT';
                    const margemUsd = calcularMargem(trade);
                    const exposicaoUsd = calcularValorTotal(trade);
                    const isTradeSelected = selectedTradeIds.has(originalTrade.id);

                    return (
                      <tr 
                        key={`${originalTrade.id || 'trade'}-${index}`} 
                        className={`transition-colors hover:bg-[var(--bg-surface-subtle)]/70 ${isTradeSelected ? 'bg-[var(--accent-info-soft)]' : ''}`}
                      >
                        {/* SELEÇÃO */}
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={isTradeSelected}
                            onChange={() => toggleTradeSelect(originalTrade.id)}
                            aria-label={`Selecionar ${originalTrade.moeda}`}
                            className="w-3.5 h-3.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer align-middle"
                          />
                        </td>

                        {/* DATA */}
                        <td className="py-2.5 px-2.5 text-[11px] tabular-nums text-[var(--text-muted)] whitespace-nowrap text-left font-medium">
                          {trade.date}
                        </td>

                        {/* LOCAL (INSTITUIÇÃO & CONTA) */}
                        <td className="px-2 py-2.5 text-left whitespace-nowrap">
                          {(() => {
                            const instMatch = institutions.find(i => i.nome.toLowerCase() === (trade.instituicao || '').toLowerCase());
                            const resolvedAcc = resolveRecordAccount(originalTrade, institutions);
                            const shortAcc = formatShortAccountLabel(resolvedAcc.nome);
                            return (
                              <div
                                title={`${trade.instituicao || 'Sem corretora'} • ${resolvedAcc.nome}`}
                                className="inline-flex items-center gap-1.5 max-w-[115px]"
                              >
                                <span className="inline-flex items-center justify-center w-[18px] h-[18px] p-px rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] shrink-0 shadow-xs">
                                  <InstitutionIcon 
                                    iconId={instMatch?.icone} 
                                    name={trade.instituicao} 
                                    tipo={instMatch?.tipo} 
                                    color={instMatch?.cor_hex} 
                                    className="w-3.5 h-3.5 shrink-0" 
                                    size={14} 
                                  />
                                </span>
                                <span className="text-[11px] text-[var(--text-muted)] truncate">
                                  {shortAcc}
                                </span>
                              </div>
                            );
                          })()}
                        </td>

                        {/* ATIVO */}
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <CryptoTokenIcon ticker={trade.ticker || trade.ativo} size={18} />
                            <span className="text-[var(--text-main)] font-normal text-xs sm:text-sm">{trade.ticker}</span>
                          </div>
                        </td>

                        {/* TIPO / ALAVANCAGEM (VERDE = LONG / VERMELHO = SHORT) */}
                        <td className="px-1.5 py-2.5 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center h-[18px] px-1.5 rounded text-[10px] leading-none font-mono tabular-nums tracking-wider border ${
                              isShort
                                ? 'bg-[var(--color-short-soft)] text-[var(--color-short)] border-[var(--color-short)]/30'
                                : 'bg-[var(--color-long-soft)] text-[var(--color-long)] border-[var(--color-long)]/30'
                            }`}
                            title={`${trade.direcao} · Alavancagem ${mult}x`}
                          >
                            {mult}X
                          </span>
                        </td>

                        {/* COMPRA */}
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          {(() => {
                            const entryCount = parseTradeEntryHistory(originalTrade.notas).length;
                            return (
                              <div
                                className="flex flex-col text-right"
                                title={entryCount > 1 ? `Preço médio consolidado de ${entryCount} entradas` : undefined}
                              >
                                <span className="text-[var(--text-main)] tabular-nums text-xs sm:text-sm font-normal">
                                  ${trade.compra?.toFixed(4)}
                                  {entryCount > 1 && (
                                    <span className="ml-1 text-[10px] text-[var(--accent-info)] font-normal">
                                      ({entryCount})
                                    </span>
                                  )}
                                </span>
                                <span className="text-[var(--text-subtle)] tabular-nums text-[11px] font-normal">
                                  ${trade.cotacao?.toFixed(4) || '—'}
                                </span>
                              </div>
                            );
                          })()}
                        </td>

                        {/* EXPOSIÇÃO / MARGEM */}
                        <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                          <div className="flex flex-col items-end">
                            <span className="text-xs sm:text-sm font-bold text-[var(--text-main)]">
                              $ {exposicaoUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            {mult > 1 && (
                              <span className="text-[10px] text-[var(--text-muted)] font-normal">
                                Margem ${margemUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* PNL */}
                        <td className="px-2 py-2.5 text-xs sm:text-sm text-right whitespace-nowrap">
                          {(() => {
                            const valorPnl = trade.pnl;
                            const isGain = valorPnl >= 0;
                            const roiMargin = margemUsd > 0 ? (valorPnl / margemUsd) * 100 : 0;

                            return (
                              <div className="flex flex-col items-end">
                                <span className={`font-normal tabular-nums tracking-tight ${isGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                                  {isGain ? '+' : '-'}$ {Math.abs(valorPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                                {margemUsd > 0 && (
                                  <span className={`text-[10px] tabular-nums ${isGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                                    {roiMargin >= 0 ? '+' : ''}{roiMargin.toFixed(1)}%
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* STOP · TRACK · ALVO (COLUNA UNIFICADA COMPACTA) */}
                        <td className="px-2.5 py-2 min-w-[215px]">
                          {(() => {
                            const hasStop = trade.stopLoss > 0;
                            const isStopGain = trade.direcao === 'LONG' ? trade.stopLoss > trade.compra : trade.stopLoss < trade.compra;
                            const targets = trade.targets || [];
                            const ultimoAlvoValido = targets
                              .slice(0, 6)
                              .reverse()
                              .find((t: any) => t && Number(t) > 0);
                            const indexAlvo = targets.findIndex((t: any) => t === ultimoAlvoValido);
                            const totalAlvosConfigurados = targets.filter((t: any) => t && Number(t) > 0).length;

                            return (
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center justify-between gap-2 text-[10px] leading-none tabular-nums whitespace-nowrap">
                                  {hasStop ? (
                                    <span
                                      className={`font-normal ${isStopGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}
                                      title={`Stop Loss: $${formatPreciso(trade.stopLoss)}`}
                                    >
                                      ${trade.stopLoss.toFixed(4)}
                                    </span>
                                  ) : (
                                    <span className="text-[var(--text-subtle)]">Sem SL</span>
                                  )}

                                  {ultimoAlvoValido ? (
                                    <span
                                      className="text-right font-normal text-[var(--color-long)]"
                                      title={`Alvo ${indexAlvo + 1}: $${formatPreciso(ultimoAlvoValido)}${totalAlvosConfigurados > 1 ? ` (${totalAlvosConfigurados} alvos)` : ''}`}
                                    >
                                      ${formatSmart(ultimoAlvoValido)}
                                    </span>
                                  ) : (
                                    <span className="text-[var(--text-subtle)]">Sem alvo</span>
                                  )}
                                </div>

                                <TradeTrackBar
                                  compra={trade.compra}
                                  cotacao={trade.cotacao}
                                  stopLoss={trade.stopLoss}
                                  targets={trade.targets}
                                  direcao={trade.direcao}
                                  status={trade.status}
                                  pnl={trade.pnl}
                                  quantidade={trade.quantidadeRestante}
                                  alavancagem={trade.alavancagem}
                                  precoSaida={trade.precoSaida}
                                  compact
                                />
                              </div>
                            );
                          })()}
                        </td>

                        {/* OPÇÕES */}
                        <td className="py-2.5 px-2 text-center col-opcoes whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {trade.status === 'ABERTO' || trade.status === 'OPEN' ? (
                              <>
                                <button 
                                  onClick={() => openExitModalForTrade(originalTrade)}
                                  className="px-2 py-1 bg-[var(--bg-surface-subtle)] hover:bg-[var(--border-color)] text-[var(--text-main)] text-[11px] font-normal rounded border border-[var(--border-color)] transition-colors cursor-pointer"
                                >
                                  Saída
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setModalDetalhes({
                                    isOpen: true,
                                    trade: { ...trade, originalTrade },
                                    abaAtiva: parseTradeEntryHistory(originalTrade.notas).length > 1 ? 'EXECUCAO' : 'RESUMO',
                                  })}
                                  className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                                  title="Detalhes e Histórico de Entradas"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <button 
                                onClick={() => setModalDetalhes({ 
                                  isOpen: true, 
                                  trade: { ...trade, originalTrade }, 
                                  abaAtiva: 'RESUMO' 
                                })}
                                className="px-2 py-1 bg-[var(--bg-surface-subtle)] hover:bg-[var(--border-color)] text-[var(--text-main)] text-[11px] font-normal rounded border border-[var(--border-color)] transition-colors cursor-pointer"
                              >
                                Detalhes
                              </button>
                            )}
                            <button 
                              onClick={() => onEditTrade(originalTrade)}
                              className="text-[var(--text-muted)] hover:text-[var(--accent-info)] transition-colors cursor-pointer" 
                              title="Editar"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => {
                                setSelectedTradeIds((prev) => {
                                  const next = new Set(prev);
                                  next.delete(originalTrade.id);
                                  return next;
                                });
                                onDeleteTrade(originalTrade.id);
                              }}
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
                ) : (
                  <tr>
                    <td colSpan={10} className="text-center py-12 text-[var(--text-subtle)]">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <TrendingUp className="w-7 h-7 text-[var(--text-subtle)] opacity-60" />
                        <span className="font-normal text-xs text-[var(--text-main)]">Nenhuma operação cadastrada</span>
                        <span className="text-[11px] text-[var(--text-muted)] font-normal">Clique em "+ Novo Trade" acima ou importe sua planilha CSV para começar.</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
        </div>

        <TablePagination
          totalItems={filteredTrades.length}
          pageSize={pageSize}
          currentPage={safePage}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          label="operações"
        />

        {/* High Density Ledgers Summary Footer */}
        <div className="mt-3 pt-3 border-t border-[var(--border-color)] text-[10px] text-[var(--text-muted)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>Listando {filteredTrades.length} registros • Total geral: {trades.length} trades</span>
          <span>Total Custos Corretora: $ {trades.reduce((acc, t) => acc + t.taxa_corretora_usd, 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
        </div>
      </div>

      {/* ─── SIMULADOR INTERATIVO ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] p-3 sm:p-3.5 rounded-lg flex flex-col transition-colors">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5 border-b border-[var(--border-color)] pb-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span className="text-xs text-[var(--text-main)] font-semibold uppercase tracking-wider">
              Simulador de Cotação
            </span>
          </div>
          {ativoSimulador && (
            <button
              onClick={() => handleSelectAtivo(null)}
              className="h-8 px-2.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] font-normal border border-[var(--border-color)] rounded-md transition-colors cursor-pointer"
            >
              Resetar Seleção
            </button>
          )}
        </div>

        {/* Linha de Seleção de Ativos */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {ativosAbertosSimulador.map((ativo, index) => {
            const isSelected = ativoSimulador === ativo;
            return (
              <button
                key={`${ativo}-${index}`}
                onClick={() => handleSelectAtivo(isSelected ? null : ativo)}
                className={`h-8 flex items-center gap-1.5 px-2.5 rounded-md border text-xs font-normal transition-all cursor-pointer ${
                  isSelected 
                    ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)]/50 text-[var(--text-main)] ring-1 ring-[var(--accent-info)]/30' 
                    : 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <CryptoTokenIcon ticker={ativo} size={15} />
                <span>{ativo}</span>
              </button>
            );
          })}
          {ativosAbertosSimulador.length === 0 && (
            <span className="text-[10px] text-[var(--text-subtle)] uppercase font-normal">
              Não há posições abertas para análise de risco.
            </span>
          )}
        </div>

        {/* Renderização Condicional do Conteúdo */}
        {!ativoSimulador ? (
          <div className="text-center py-6 bg-[var(--bg-surface-subtle)]/60 border border-dashed border-[var(--border-color)] rounded-xl">
            <p className="text-[var(--text-muted)] text-xs font-normal tracking-wide">
              Selecione um ativo em aberto acima para projetar cenários de risco/retorno.
            </p>
          </div>
        ) : (() => {
          const tradesDoAtivo = activeTrades.filter(t => t.moeda.toUpperCase() === ativoSimulador.toUpperCase());
          const originalTrade = tradesDoAtivo[0];
          if (!originalTrade) return null;

          const trade = {
            id: originalTrade.id,
            ticker: originalTrade.moeda,
            ativo: originalTrade.moeda,
            compra: originalTrade.preco_compra,
            quantidade: originalTrade.quantidade_restante !== undefined ? originalTrade.quantidade_restante : originalTrade.quantidade,
            alavancagem: getTradeLeverage(originalTrade),
            stopLoss: originalTrade.stop_loss || 0,
            targets: [
              originalTrade.alvo_1,
              originalTrade.alvo_2,
              originalTrade.alvo_3,
              originalTrade.alvo_4,
              originalTrade.alvo_5,
              originalTrade.alvo_6
            ].filter(Boolean) as number[],
            direcao: (originalTrade.tipo_operacao?.toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG') as 'LONG' | 'SHORT',
          };

          const alvoFinal = trade.targets[trade.targets.length - 1] || (trade.direcao === 'LONG' ? trade.compra * 1.1 : trade.compra * 0.9);

          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-1">
              {/* Pior Cenário (Stop Loss) */}
              {(() => {
                const isStopGain = trade.direcao === 'LONG' ? trade.stopLoss > trade.compra : trade.stopLoss < trade.compra;
                const stopPnl = trade.stopLoss > 0
                  ? (trade.direcao === 'LONG'
                      ? (trade.stopLoss - trade.compra) * trade.quantidade * trade.alavancagem
                      : (trade.compra - trade.stopLoss) * trade.quantidade * trade.alavancagem)
                  : 0;
                
                return (
                  <div className={`${isStopGain ? 'bg-[var(--color-long-soft)] border-[var(--color-long)]/30' : 'bg-[var(--color-short-soft)] border-[var(--color-short)]/30'} border p-4 rounded-xl flex flex-col items-center justify-center text-center transition-colors`}>
                    <span className={`${isStopGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'} text-[11px] font-normal uppercase tracking-wider mb-1`}>
                      Pior Cenário ({isStopGain ? 'Gain' : 'Stop'})
                    </span>
                    <span className="text-[var(--text-main)] font-mono text-lg mb-1.5 font-normal tabular-nums">${trade.stopLoss?.toFixed(4) || '0.0000'}</span>
                    <div className={`${isStopGain ? 'bg-[var(--color-long-soft)] text-[var(--color-long)]' : 'bg-[var(--color-short-soft)] text-[var(--color-short)]'} px-2.5 py-0.5 rounded font-mono text-xs font-normal tabular-nums`}>
                      {stopPnl >= 0 ? '+' : '-'}$ {Math.abs(stopPnl).toFixed(2)}
                    </div>
                  </div>
                );
              })()}

              {/* Cenário Atual (Breakeven/Mercado) */}
              <div className="bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] p-4 rounded-xl flex flex-col items-center justify-center text-center">
                <span className="text-[var(--text-muted)] text-[11px] font-normal uppercase tracking-wider mb-1">
                  Preço de Entrada {trade.alavancagem > 1 ? `(${trade.alavancagem}x)` : ''}
                </span>
                <span className="text-[var(--text-main)] font-mono text-lg mb-1.5 font-normal tabular-nums">${trade.compra.toFixed(4)}</span>
                <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] px-2.5 py-0.5 rounded text-[var(--text-muted)] font-mono text-xs font-normal tabular-nums">
                  Exposição ${(trade.compra * trade.quantidade * trade.alavancagem).toFixed(2)}
                </div>
              </div>

              {/* Melhor Cenário (Alvo Final) */}
              <div className="bg-[var(--color-long-soft)] border-[var(--color-long)]/30 border p-4 rounded-xl flex flex-col items-center justify-center text-center">
                <span className="text-[var(--color-long)] text-[11px] font-normal uppercase tracking-wider mb-1">Melhor Cenário (Alvo)</span>
                <span className="text-[var(--text-main)] font-mono text-lg mb-1.5 font-normal tabular-nums">${alvoFinal.toFixed(4)}</span>
                <div className="bg-[var(--color-long-soft)] px-2.5 py-0.5 rounded text-[var(--color-long)] font-mono text-xs font-normal tabular-nums">
                  {trade.direcao === 'LONG' 
                    ? `+$ ${Math.abs((alvoFinal - trade.compra) * trade.quantidade * trade.alavancagem).toFixed(2)}` 
                    : `+$ ${Math.abs((trade.compra - alvoFinal) * trade.quantidade * trade.alavancagem).toFixed(2)}`}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Curva de Capital (agora abaixo do Projetor de Risco) */}
        {tradesFechados.length > 0 && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] p-3 sm:p-3.5 rounded-lg mt-2.5 flex flex-col transition-colors">
            
            {/* Header do Gráfico: Título e Filtros */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span className="text-xs text-[var(--text-main)] font-semibold uppercase tracking-wider">
                    Curva de Capital
                  </span>
                </div>
                
                {/* Botões de Filtro por Ativo */}
                <div className="flex flex-wrap gap-1 bg-[var(--bg-surface-subtle)] p-0.5 rounded-md border border-[var(--border-color)]">
                  {ativosUnicos.map((ativo, index) => (
                    <button
                      key={`${ativo}-${index}`}
                      onClick={() => setFiltroGrafico(ativo)}
                      className={`h-7 px-2.5 text-xs font-normal rounded transition-colors cursor-pointer ${
                        filtroGrafico === ativo 
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] shadow-xs' 
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {ativo}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mini-Métricas: Melhor e Pior Trade */}
              {melhorTrade && piorTrade && (
                <div className="flex gap-4">
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-[var(--text-subtle)] font-normal">Melhor Trade</span>
                    <span className="text-xs font-mono text-[var(--color-long)] font-normal">
                      +{melhorTrade.pnl_realizado.toFixed(2)} <span className="text-[var(--text-muted)]">({melhorTrade.moeda})</span>
                    </span>
                  </div>
                  <div className="flex flex-col items-end border-l border-[var(--border-color)] pl-4">
                    <span className="text-[10px] text-[var(--text-subtle)] font-normal">Pior Trade</span>
                    <span className="text-xs font-mono text-[var(--color-short)] font-normal">
                      {piorTrade.pnl_realizado.toFixed(2)} <span className="text-[var(--text-muted)]">({piorTrade.moeda})</span>
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Área do Gráfico */}
            <div className="w-full h-64 min-w-0 mt-2">
              <ResponsiveContainer width="100%" height={256} minWidth={0} initialDimension={{ width: 600, height: 256 }}>
                <AreaChart data={dadosGrafico} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={theme === 'dark' ? (filtroGrafico === 'TODOS' ? '#F2F4F7' : '#7BB2FF') : (filtroGrafico === 'TODOS' ? '#0E1116' : '#1D4ED8')} stopOpacity={0.3}/>
                      <stop offset="95%" stopColor={theme === 'dark' ? (filtroGrafico === 'TODOS' ? '#F2F4F7' : '#7BB2FF') : (filtroGrafico === 'TODOS' ? '#0E1116' : '#1D4ED8')} stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#262C34' : '#D6D9DE'} vertical={false} />
                  <XAxis dataKey="nome" hide />
                  <YAxis domain={['auto', 'auto']} hide />
                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: theme === 'dark' ? '#0F1216' : '#FFFFFF', 
                      borderColor: theme === 'dark' ? '#262C34' : '#D6D9DE', 
                      borderRadius: '8px',
                      color: theme === 'dark' ? '#F2F4F7' : '#0E1116'
                    }}
                    itemStyle={{ color: theme === 'dark' ? (filtroGrafico === 'TODOS' ? '#F2F4F7' : '#7BB2FF') : (filtroGrafico === 'TODOS' ? '#0E1116' : '#1D4ED8'), fontWeight: 'bold', fontFamily: 'monospace' }}
                    labelStyle={{ color: theme === 'dark' ? '#99A2AE' : '#5B6472', fontSize: '12px', marginBottom: '4px' }}
                    formatter={(value) => [
                      `$ ${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 
                      filtroGrafico === 'TODOS' ? 'Saldo' : 'Lucro Acumulado'
                    ]}
                    labelFormatter={(label, payload) => {
                      if (payload && payload[0]) {
                        const data = payload[0].payload;
                        if (data.nome === 'Início') return filtroGrafico === 'TODOS' ? 'Saldo Inicial' : 'Início das Operações';
                        return `${data.nome} (${data.ativo}) | PNL: ${data.pnlDesteTrade > 0 ? '+' : ''}$${data.pnlDesteTrade.toFixed(2)}`;
                      }
                      return label;
                    }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="equity" 
                    stroke={theme === 'dark' ? (filtroGrafico === 'TODOS' ? '#F2F4F7' : '#7BB2FF') : (filtroGrafico === 'TODOS' ? '#0E1116' : '#1D4ED8')} 
                    strokeWidth={2.5} 
                    fillOpacity={1} 
                    fill="url(#colorEquity)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* ─── MODAL DE ENCERRAMENTO DE OPERAÇÃO (MOBILE-FIRST COM 2 ABAS + RODAPÉ FIXO) ─── */}
      {modalEncerramento.isOpen && modalEncerramento.trade && (() => {
        const modalTrade = modalEncerramento.trade;
        const orig: Trade | undefined = modalTrade.originalTrade;
        const notasStr = modalTrade.notas || orig?.notas;
        const closePercents = parseTradeTargetClosePercents(notasStr);
        const rawTargets = [
          orig?.alvo_1 ?? modalTrade.targets?.[0] ?? modalTrade.alvo1 ?? modalTrade.alvo_1,
          orig?.alvo_2 ?? modalTrade.targets?.[1] ?? modalTrade.alvo2 ?? modalTrade.alvo_2,
          orig?.alvo_3 ?? modalTrade.targets?.[2] ?? modalTrade.alvo3 ?? modalTrade.alvo_3,
          orig?.alvo_4 ?? modalTrade.targets?.[3] ?? modalTrade.alvo4 ?? modalTrade.alvo_4,
          orig?.alvo_5 ?? modalTrade.targets?.[4] ?? modalTrade.alvo5 ?? modalTrade.alvo_5,
          orig?.alvo_6 ?? modalTrade.targets?.[5] ?? modalTrade.alvo6 ?? modalTrade.alvo_6,
        ];
        const totalQtyOriginal = Number(orig?.quantidade ?? modalTrade.quantidade ?? modalTrade.quantity) || 0;
        const remainingQty = Number(modalTrade.quantidadeRestante ?? totalQtyOriginal) || 0;
        const configuredTargets = rawTargets
          .map((price, idx) => ({
            index: idx,
            label: `Alvo ${idx + 1}`,
            price: Number(price) || 0,
            pct: closePercents[idx],
          }))
          .filter((item) => item.price > 0 || (item.pct !== null && item.pct > 0));

        const tickerSym = String(modalTrade.ticker || modalTrade.ativo || '').toUpperCase();
        const exchangeName = orig?.exchange || modalTrade.exchange || '';
        const instMatch = institutions.find(
          (i) => i.nome.toLowerCase() === exchangeName.toLowerCase()
        );
        const resolvedAcc = resolveRecordAccount(orig || modalTrade, institutions);
        const shortAcc = formatShortAccountLabel(resolvedAcc.nome);
        const isParcialMode = modalEncerramento.tipoSaida === 'PARCIAL';
        const multModal = getTradeLeverage(modalTrade);
        const qtdSaindoNum = isParcialMode
          ? Math.min(remainingQty, Math.max(0, parseFloat(String(modalEncerramento.quantidadeSaida || '0')) || 0))
          : remainingQty;
        const remainingPostExit = Math.max(0, Number((remainingQty - qtdSaindoNum).toFixed(8)));
        const isTruePartialPreview = isParcialMode && remainingPostExit > 1e-8;
        const remainingMarginPreview = modalTrade.cotacaoCompra * remainingPostExit;
        const remainingExposurePreview = remainingMarginPreview * multModal;

        const currentStopLoss = orig?.stop_loss ?? (modalTrade.stopLoss > 0 ? modalTrade.stopLoss : null);
        const resolvedNewStopLoss = !isTruePartialPreview
          ? currentStopLoss
          : modalEncerramento.stopMode === 'BREAKEVEN'
            ? modalTrade.cotacaoCompra
            : modalEncerramento.stopMode === 'CUSTOM'
              ? (() => {
                  const parsed = parseFloat(String(modalEncerramento.customStopLoss || '').replace(',', '.'));
                  return Number.isFinite(parsed) && parsed > 0 ? parsed : currentStopLoss;
                })()
              : currentStopLoss;

        const rebalancedPreviewPcts =
          isTruePartialPreview && modalEncerramento.rebalanceTargets && orig
            ? rebalanceTargetClosePercentsAfterPartialExit(orig, modalEncerramento.hitTargetIndex)
            : undefined;

        const hasValidExitPrice =
          Boolean(modalEncerramento.cotacaoSaida) && parseFloat(modalEncerramento.cotacaoSaida) > 0;
        const hasValidQty = isParcialMode ? qtdSaindoNum > 0 : remainingQty > 0;
        const canSubmit = hasValidExitPrice && hasValidQty;

        const diaryState = modalEncerramento.diary;
        const hasDiaryContent = Boolean(
          diaryState.gatilhoEntrada ||
            diaryState.analiseContexto.trim() ||
            diaryState.acertouSetup ||
            diaryState.seguiuPlano ||
            diaryState.erroOperacional !== null ||
            diaryState.notaTrade > 0 ||
            diaryState.emocaoTrade ||
            diaryState.disciplinaTrade ||
            diaryState.licaoAprendida.trim() ||
            diaryState.intencaoTrade
        );

        const updateDiaryField = <K extends keyof TradeDiaryFields>(
          key: K,
          value: TradeDiaryFields[K]
        ) => {
          setModalEncerramento((prev) => ({
            ...prev,
            diary: {
              ...prev.diary,
              [key]: value,
            },
          }));
        };

        const handleSaveDiaryOnly = () => {
          if (!orig) return;
          const nextNotas = updateTradeDiaryNotas(orig.notas, diaryState);
          const updatedOrig: Trade = { ...orig, notas: nextNotas };
          setTrades((prev) => prev.map((t) => (t.id === orig.id ? updatedOrig : t)));
          setModalEncerramento((prev) => ({
            ...prev,
            trade: {
              ...prev.trade,
              notas: nextNotas,
              originalTrade: updatedOrig,
            },
          }));
          showNotification('Diário do trade atualizado!', 'success');
        };

        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 select-none">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl transition-colors">
              {/* Sticky Header */}
              <div className="shrink-0 px-4 sm:px-5 pt-3.5 pb-0 border-b border-[var(--border-color)] bg-[var(--bg-surface)]">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="shrink-0">
                      <CryptoTokenIcon ticker={tickerSym} size={24} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Flag className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        <span className="text-sm text-[var(--text-main)] font-medium truncate">
                          Registrar Saída
                        </span>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-[var(--text-main)]">
                          {tickerSym}
                        </span>
                      </div>
                      <div
                        className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] truncate"
                        title={`${exchangeName || 'Sem corretora'} • ${resolvedAcc.nome}`}
                      >
                        <InstitutionIcon
                          iconId={instMatch?.icone}
                          name={exchangeName}
                          tipo={instMatch?.tipo}
                          color={instMatch?.cor_hex}
                          className="w-3.5 h-3.5 shrink-0 rounded-sm"
                          size={14}
                        />
                        <span className="truncate">
                          {exchangeName || 'Sem corretora'} • {shortAcc}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {orig && (
                      <button
                        type="button"
                        onClick={() => {
                          if (modalEncerramento.fromQueue) {
                            onClearExitQueue?.();
                          }
                          setModalEncerramento((prev) => ({
                            ...prev,
                            isOpen: false,
                            fromQueue: false,
                          }));
                          onEditTrade(orig);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] hover:border-[var(--accent-info)]/50 text-xs text-[var(--text-main)] transition-colors cursor-pointer"
                        title="Abrir formulário completo para editar entrada, alvos, stop loss, alavancagem ou taxas"
                      >
                        <Pencil className="w-3 h-3 text-[var(--accent-info)] shrink-0" />
                        <span className="hidden sm:inline">Editar Dados</span>
                        <span className="sm:hidden">Editar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (modalEncerramento.fromQueue) {
                          onClearExitQueue?.();
                        }
                        setModalEncerramento((prev) => ({ ...prev, isOpen: false, fromQueue: false }));
                      }}
                      className="h-8 w-8 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer text-sm transition-colors"
                      aria-label="Fechar modal"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Guided Queue Banner */}
                {modalEncerramento.fromQueue && (
                  <div className="mb-3 p-2.5 rounded-xl bg-[var(--accent-warn-soft)] border border-[var(--accent-warn)]/30 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[var(--accent-warn)]">
                        {pendingExitQueue.length > 1
                          ? `Fila de Alertas • ${pendingExitQueue.length} pendentes`
                          : 'Alerta de Execução'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {pendingExitQueue.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (exitModalBodyRef.current) {
                                exitModalBodyRef.current.scrollTop = 0;
                              }
                              setModalEncerramento((prev) => ({
                                ...prev,
                                isOpen: false,
                                activeTab: 'SAIDA',
                              }));
                              onAdvanceExitQueue?.();
                            }}
                            className="px-2 py-0.5 rounded border border-[var(--accent-warn)]/40 text-[10px] text-[var(--accent-warn)] hover:bg-[var(--accent-warn-soft)] transition-colors cursor-pointer"
                          >
                            Pular p/ próximo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onClearExitQueue?.();
                            setModalEncerramento((prev) => ({ ...prev, isOpen: false, fromQueue: false }));
                          }}
                          className="px-2 py-0.5 rounded border border-[var(--border-color)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                        >
                          Fechar fila
                        </button>
                      </div>
                    </div>
                    {modalEncerramento.alertReason && (
                      <p className="text-[11px] text-[var(--text-main)]">
                        {modalEncerramento.alertReason}
                      </p>
                    )}
                  </div>
                )}

                {/* Navegação 2 Abas (Mobile-friendly) */}
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setModalEncerramento((prev) => ({ ...prev, activeTab: 'SAIDA' }))}
                    className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                      modalEncerramento.activeTab === 'SAIDA'
                        ? 'border-[var(--accent-primary-fg)] text-[var(--text-main)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Saída &amp; Rebalanceamento</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalEncerramento((prev) => ({ ...prev, activeTab: 'DIARIO' }))}
                    className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                      modalEncerramento.activeTab === 'DIARIO'
                        ? 'border-[var(--accent-info)] text-[var(--accent-info)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Diário do Trade</span>
                    {diaryState.notaTrade > 0 ? (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--accent-warn-soft)] text-[var(--accent-warn)] font-mono">
                        {diaryState.notaTrade}★
                      </span>
                    ) : hasDiaryContent ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-info)]" />
                    ) : null}
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div
                key={`${orig?.id || modalTrade.id}-${modalEncerramento.alertReason || 'manual'}`}
                ref={exitModalBodyRef}
                className="flex-1 overflow-y-auto px-4 py-3 space-y-3"
              >
                {modalEncerramento.activeTab === 'SAIDA' ? (
                  <>
                    {/* Resumo do Trade */}
                    <div className="flex justify-between items-center gap-2 bg-[var(--bg-surface-subtle)] p-2.5 rounded-lg border border-[var(--border-color)]">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase text-[var(--text-muted)] font-normal mb-0.5">Ativo</p>
                        <div className="flex items-center gap-1.5">
                          <CryptoTokenIcon ticker={tickerSym} size={18} />
                          <span className="text-sm font-normal text-[var(--text-main)]">{modalTrade.ativo}</span>
                        </div>
                        <div
                          className="mt-1 flex items-center gap-1 text-[10px] text-[var(--text-muted)] truncate"
                          title={`${exchangeName || 'Sem corretora'} • ${resolvedAcc.nome}`}
                        >
                          <InstitutionIcon
                            iconId={instMatch?.icone}
                            name={exchangeName}
                            tipo={instMatch?.tipo}
                            color={instMatch?.cor_hex}
                            className="w-3 h-3 shrink-0 rounded-xs"
                            size={12}
                          />
                          <span className="truncate">
                            {exchangeName || 'Sem corretora'} • {shortAcc}
                          </span>
                        </div>
                      </div>
                      <div className="shrink-0">
                        <p className="text-[10px] uppercase text-[var(--text-muted)] font-normal">Direção</p>
                        <p className={`text-sm font-normal ${modalTrade.direcao === 'SHORT' ? 'text-[var(--color-short)]' : 'text-[var(--color-long)]'}`}>
                          {modalTrade.direcao}
                          {multModal > 1 ? ` ${multModal}x` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[10px] uppercase text-[var(--text-muted)] font-normal">Entrada (Mantida)</p>
                        <p className="text-sm font-mono text-[var(--text-main)] font-normal">$ {formatSmart(modalTrade.cotacaoCompra)}</p>
                      </div>
                    </div>

                    {/* Tipo de Saída (Total vs Parcial) */}
                    <div className="flex h-8 bg-[var(--bg-surface-subtle)] p-0.5 rounded-lg border border-[var(--border-color)]">
                      <button
                        type="button"
                        className={`flex-1 h-7 text-xs font-normal rounded-md transition-colors cursor-pointer flex items-center justify-center ${
                          !isParcialMode
                            ? 'bg-[var(--bg-surface)] text-[var(--text-main)] shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                        onClick={() =>
                          setModalEncerramento((prev) => ({
                            ...prev,
                            tipoSaida: 'TOTAL',
                            quantidadeSaida: remainingQty,
                          }))
                        }
                      >
                        Encerramento Total
                      </button>
                      <button
                        type="button"
                        className={`flex-1 h-7 text-xs font-normal rounded-md transition-colors cursor-pointer flex items-center justify-center ${
                          isParcialMode
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                        onClick={() =>
                          setModalEncerramento((prev) => {
                            const prevQty = parseFloat(String(prev.quantidadeSaida || '0')) || 0;
                            const initialPartialQty =
                              prevQty > 0 && prevQty < remainingQty
                                ? prevQty
                                : Number((remainingQty * 0.5).toFixed(6));
                            return {
                              ...prev,
                              tipoSaida: 'PARCIAL',
                              quantidadeSaida: initialPartialQty,
                            };
                          })
                        }
                      >
                        Saída Parcial
                      </button>
                    </div>

                    {/* Alvos & Percentuais Planejados para Conferência */}
                    {configuredTargets.length > 0 && (
                      <div className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-color)]">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-normal text-[var(--text-main)] flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5 text-[var(--color-long)]" />
                            Alvos &amp; % Planejados
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {isParcialMode ? 'Preenche preço e % parcial' : 'Preenche preço p/ saída total'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 font-mono">
                          {configuredTargets.map((item) => {
                            const expectedQty =
                              item.pct && remainingQty > 0
                                ? remainingQty * (item.pct / 100)
                                : null;
                            const appliedQty =
                              expectedQty !== null
                                ? Number(Math.min(remainingQty, expectedQty).toFixed(6))
                                : null;
                            const isSelectedPrice =
                              item.price > 0 &&
                              Math.abs((parseFloat(modalEncerramento.cotacaoSaida) || 0) - item.price) < 1e-8;

                            return (
                              <button
                                key={item.label}
                                type="button"
                                onClick={() => {
                                  setModalEncerramento((prev) => ({
                                    ...prev,
                                    cotacaoSaida: item.price > 0 ? String(item.price) : prev.cotacaoSaida,
                                    hitTargetIndex: item.index,
                                    quantidadeSaida:
                                      isParcialMode && appliedQty !== null && appliedQty > 0
                                        ? appliedQty
                                        : isParcialMode
                                          ? prev.quantidadeSaida
                                          : remainingQty,
                                  }));
                                }}
                                className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                                  isSelectedPrice
                                    ? 'bg-[var(--color-long-soft)] border-[var(--color-long)]/50'
                                    : 'bg-[var(--bg-surface)] border-[var(--border-color)] hover:border-[var(--color-long)]/40'
                                }`}
                                title={
                                  expectedQty !== null
                                    ? `${item.label}: $${formatSmart(item.price)} • ${item.pct}% do saldo aberto (≈ ${formatSmart(expectedQty)} ${tickerSym})`
                                    : `${item.label}: $${formatSmart(item.price)}`
                                }
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10px] text-[var(--text-muted)]">{item.label}</span>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                                    item.pct
                                      ? 'bg-[var(--color-long-soft)] text-[var(--color-long)]'
                                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-subtle)]'
                                  }`}>
                                    {item.pct ? `${item.pct}%` : '—'}
                                  </span>
                                </div>
                                <div className="text-xs text-[var(--text-main)] mt-0.5 tabular-nums">
                                  {item.price > 0 ? `$ ${formatSmart(item.price)}` : '—'}
                                </div>
                                {expectedQty !== null && (
                                  <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                                    ≈ {formatSmart(expectedQty)} {tickerSym}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Campo de Quantidade + Rebalanceamento (Aparece apenas se for PARCIAL) */}
                    {isParcialMode && (() => {
                      const pctDaTotal = totalQtyOriginal > 0 ? (qtdSaindoNum / totalQtyOriginal) * 100 : 0;
                      const pctDoRestante = remainingQty > 0 ? (qtdSaindoNum / remainingQty) * 100 : 0;

                      return (
                        <div className="space-y-3">
                          <div className="flex flex-col p-3 bg-[var(--accent-info-soft)] border border-[var(--accent-info)]/30 rounded-xl">
                            <div className="flex justify-between items-end mb-1">
                              <label className="text-xs text-[var(--accent-info)] font-normal">
                                Quantidade a Realizar
                              </label>
                              <span className="text-[11px] text-[var(--text-subtle)] font-normal font-mono">
                                Disponível: {formatSmart(remainingQty)}
                              </span>
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="number"
                                step="any"
                                className="input-padrao border-[var(--accent-info)]/50 focus:border-[var(--accent-info)] font-normal font-mono"
                                value={modalEncerramento.quantidadeSaida}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  if (val > remainingQty) {
                                    setModalEncerramento({ ...modalEncerramento, quantidadeSaida: remainingQty });
                                  } else {
                                    setModalEncerramento({ ...modalEncerramento, quantidadeSaida: e.target.value });
                                  }
                                }}
                              />
                              <div className="flex gap-1">
                                {[25, 50, 75].map((pct) => (
                                  <button
                                    key={pct}
                                    type="button"
                                    className="h-8 px-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-main)] text-xs font-normal rounded-md border border-[var(--border-color)] cursor-pointer"
                                    onClick={() => {
                                      setModalEncerramento({
                                        ...modalEncerramento,
                                        quantidadeSaida: Number((remainingQty * (pct / 100)).toFixed(6)),
                                      });
                                    }}
                                  >
                                    {pct}%
                                  </button>
                                ))}
                              </div>
                            </div>
                            {qtdSaindoNum > 0 && totalQtyOriginal > 0 && (
                              <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-[var(--text-muted)]">
                                <span>Equivale a {pctDaTotal.toFixed(1)}% da posição inicial</span>
                                {Math.abs(remainingQty - totalQtyOriginal) > 1e-8 && (
                                  <span>{pctDoRestante.toFixed(1)}% do restante</span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Painel de Rebalanceamento do Restante */}
                          {isTruePartialPreview && (
                            <div className="p-2.5 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-[var(--text-main)]">
                                  Rebalanceamento do Restante
                                </span>
                                <span className="text-[10px] font-mono text-[var(--color-long)]">
                                  Entrada mantida: ${formatSmart(modalTrade.cotacaoCompra)}
                                </span>
                              </div>

                              <div className="grid grid-cols-3 gap-2 text-[10px] font-mono bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-color)]">
                                <div>
                                  <span className="text-[var(--text-muted)] block">Qtd restante</span>
                                  <span className="text-[var(--text-main)]">{formatSmart(remainingPostExit)} {tickerSym}</span>
                                </div>
                                <div>
                                  <span className="text-[var(--text-muted)] block">Margem</span>
                                  <span className="text-[var(--text-main)]">${remainingMarginPreview.toFixed(2)}</span>
                                </div>
                                <div className="text-right">
                                  <span className="text-[var(--text-muted)] block">Exposição</span>
                                  <span className="text-[var(--text-main)]">${remainingExposurePreview.toFixed(2)}</span>
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
                                  Stop Loss após parcial
                                </span>
                                <div className="grid grid-cols-3 gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setModalEncerramento((prev) => ({ ...prev, stopMode: 'KEEP' }))}
                                    className={`h-8 px-2 rounded-md text-[11px] border transition-colors cursor-pointer truncate ${
                                      modalEncerramento.stopMode === 'KEEP'
                                        ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)]/50 text-[var(--accent-info)]'
                                        : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                                    }`}
                                  >
                                    Manter ({currentStopLoss ? `$${formatSmart(currentStopLoss)}` : 'Sem SL'})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setModalEncerramento((prev) => ({ ...prev, stopMode: 'BREAKEVEN' }))}
                                    className={`h-8 px-2 rounded-md text-[11px] border transition-colors cursor-pointer truncate ${
                                      modalEncerramento.stopMode === 'BREAKEVEN'
                                        ? 'bg-[var(--color-long-soft)] border-[var(--color-long)]/50 text-[var(--color-long)]'
                                        : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                                    }`}
                                  >
                                    Breakeven (${formatSmart(modalTrade.cotacaoCompra)})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setModalEncerramento((prev) => ({ ...prev, stopMode: 'CUSTOM' }))}
                                    className={`h-8 px-2 rounded-md text-[11px] border transition-colors cursor-pointer ${
                                      modalEncerramento.stopMode === 'CUSTOM'
                                        ? 'bg-[var(--accent-primary-soft)] border-[var(--border-hover)] text-[var(--text-main)]'
                                        : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                                    }`}
                                  >
                                    Personalizado
                                  </button>
                                </div>
                                {modalEncerramento.stopMode === 'CUSTOM' && (
                                  <input
                                    type="number"
                                    step="any"
                                    placeholder={`Novo Stop Loss (atual: ${currentStopLoss || 'nenhum'})`}
                                    value={modalEncerramento.customStopLoss}
                                    onChange={(e) =>
                                      setModalEncerramento((prev) => ({ ...prev, customStopLoss: e.target.value }))
                                    }
                                    className="input-padrao font-mono mt-1"
                                  />
                                )}
                              </div>

                              {closePercents.some((v) => v !== null && v > 0) && (
                                <div className="space-y-1.5 pt-1 border-t border-[var(--border-color)]/60">
                                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-main)] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={modalEncerramento.rebalanceTargets}
                                      onChange={(e) =>
                                        setModalEncerramento((prev) => ({ ...prev, rebalanceTargets: e.target.checked }))
                                      }
                                      className="w-3.5 h-3.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] cursor-pointer"
                                    />
                                    <span>Rebalancear % dos alvos restantes (somar 100%)</span>
                                  </label>
                                  {rebalancedPreviewPcts && (
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                      {rebalancedPreviewPcts.map((pct, idx) =>
                                        pct !== null && pct > 0 ? (
                                          <span
                                            key={idx}
                                            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-muted)]"
                                          >
                                            Alvo {idx + 1}: <strong className="text-[var(--color-long)]">{pct}%</strong>
                                          </span>
                                        ) : null
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Campos de Saída */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="flex flex-col">
                        <label className="text-[11px] text-[var(--text-muted)] font-normal mb-1">
                          Data e Hora de Saída
                        </label>
                        <DateTimeInput
                          className="input-padrao font-mono tabular-nums font-normal pr-8"
                          value={modalEncerramento.dataSaida}
                          onChange={(val) => setModalEncerramento({ ...modalEncerramento, dataSaida: val })}
                        />
                      </div>

                      <div className="flex flex-col">
                        <label className="text-[11px] text-[var(--text-muted)] font-normal mb-1">
                          Cotação de Saída ($)
                        </label>
                        <input
                          type="number"
                          step="any"
                          className="input-padrao font-mono font-normal"
                          placeholder="Ex: 65000.00"
                          value={modalEncerramento.cotacaoSaida}
                          onChange={(e) => setModalEncerramento({ ...modalEncerramento, cotacaoSaida: e.target.value })}
                          autoFocus
                        />
                      </div>
                    </div>

                    {/* Taxa de Saída + Funding/Ajuste + PNL Corretora */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="flex flex-col">
                        <label className="text-[11px] text-[var(--text-muted)] font-normal mb-1">
                          Taxa de Saída ($)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          className="input-padrao font-mono font-normal"
                          placeholder="Ex: 0.01884"
                          value={modalEncerramento.taxaSaidaUsd}
                          onChange={(e) => setModalEncerramento({ ...modalEncerramento, taxaSaidaUsd: e.target.value })}
                        />
                      </div>

                      <div className="flex flex-col">
                        <label
                          className="text-[11px] text-[var(--text-muted)] font-normal mb-1"
                          title="Informe negativo se foi custo (ex: -0.05) ou positivo se recebeu funding (ex: 0.05)"
                        >
                          Funding / Ajuste ($)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          className="input-padrao font-mono font-normal"
                          placeholder="- custo / + ganho"
                          value={modalEncerramento.fundingAjusteUsd}
                          onChange={(e) => setModalEncerramento({ ...modalEncerramento, fundingAjusteUsd: e.target.value })}
                        />
                      </div>

                      <div className="flex flex-col">
                        <label
                          className="text-[11px] text-[var(--text-muted)] font-normal mb-1"
                          title="Opcional: preencha para cravar exatamente o PNL líquido exibido na corretora"
                        >
                          PNL Corretora ($)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          className="input-padrao font-mono font-normal"
                          placeholder={
                            hasValidExitPrice
                              ? `Auto: ${calculatedNetPnlPreview >= 0 ? '+' : ''}${calculatedNetPnlPreview.toFixed(2)}`
                              : 'Opcional'
                          }
                          value={modalEncerramento.pnlOverrideUsd}
                          onChange={(e) => setModalEncerramento({ ...modalEncerramento, pnlOverrideUsd: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Preview de Resultado (PNL) */}
                    <div className={`p-3 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                      !modalEncerramento.cotacaoSaida
                        ? 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)]'
                        : isWin
                        ? 'bg-[var(--color-long-soft)] border-[var(--color-long)]/30'
                        : 'bg-[var(--color-short-soft)] border-[var(--color-short)]/30'
                    }`}>
                      <span className="text-xs text-[var(--text-muted)] font-normal mb-0.5">
                        {overridePnlVal !== null ? 'Resultado Final (PNL Corretora)' : 'Resultado Estimado'}
                      </span>
                      <span className={`text-2xl font-mono font-normal ${
                        !modalEncerramento.cotacaoSaida
                          ? 'text-[var(--text-subtle)]'
                          : isWin
                          ? 'text-[var(--color-long)]'
                          : 'text-[var(--color-short)]'
                      }`}>
                        {pnlPreview > 0 ? '+' : pnlPreview < 0 ? '-' : ''}$ {Math.abs(pnlPreview).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      {hasValidExitPrice && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                          <span>
                            Bruto: {grossPnlPreview >= 0 ? '+' : '-'}${Math.abs(grossPnlPreview).toFixed(4)}
                          </span>
                          {taxaEntradaProporcionalPreview > 0 && (
                            <span>· Taxa Ent.: -${taxaEntradaProporcionalPreview.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}</span>
                          )}
                          {taxaSaidaPreview > 0 && (
                            <span>· Taxa Saída: -${taxaSaidaPreview.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}</span>
                          )}
                          {fundingAjustePreview !== 0 && (
                            <span>
                              · Funding: {fundingAjustePreview >= 0 ? '+' : '-'}${Math.abs(fundingAjustePreview).toFixed(4)}
                            </span>
                          )}
                          {overridePnlVal !== null && (
                            <span className="text-[var(--accent-info)]">
                              · Ajuste manual: {overridePnlVal - calculatedNetPnlPreview >= 0 ? '+' : '-'}${Math.abs(overridePnlVal - calculatedNetPnlPreview).toFixed(4)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Resumo compacto do Diário clicável (Mobile-friendly) */}
                    <button
                      type="button"
                      onClick={() => setModalEncerramento((prev) => ({ ...prev, activeTab: 'DIARIO' }))}
                      className="w-full text-left p-3 rounded-xl bg-[var(--bg-surface-subtle)] hover:border-[var(--accent-info)]/40 border border-[var(--border-color)] transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-medium text-[var(--text-main)] flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                            Diário do Trade
                          </span>
                          {diaryState.notaTrade > 0 && (
                            <span className="text-[11px] text-[var(--accent-warn)] font-mono">
                              {'★'.repeat(diaryState.notaTrade)}
                            </span>
                          )}
                          {diaryState.seguiuPlano && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-muted)]">
                              Plano: {diaryState.seguiuPlano}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {diaryState.licaoAprendida.trim()
                            ? diaryState.licaoAprendida
                            : diaryState.analiseContexto.trim()
                              ? diaryState.analiseContexto
                              : 'Toque para revisar ou registrar aprendizados antes de sair'}
                        </p>
                      </div>
                      <span className="text-[11px] text-[var(--accent-info)] shrink-0 whitespace-nowrap">
                        Abrir →
                      </span>
                    </button>
                  </>
                ) : (
                  /* ABA 2: DIÁRIO DO TRADE (EDITÁVEL) */
                  <div className="space-y-4">
                    {/* Pré-Trade */}
                    <div className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] space-y-2.5">
                      <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] block">
                        Contexto &amp; Pré-Trade
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">
                            Gatilho de Entrada
                          </label>
                          <select
                            value={diaryState.gatilhoEntrada}
                            onChange={(e) => updateDiaryField('gatilhoEntrada', e.target.value)}
                            className="w-full h-8 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                          >
                            <option value="">Selecionar gatilho...</option>
                            <option value="SALA_DE_SINAIS">Sala de Sinais</option>
                            <option value="FVG">FVG — Fair Value Gap</option>
                            <option value="OB">Order Block</option>
                            <option value="BOS">BOS — Break of Structure</option>
                            <option value="CHOCH">CHoCH — Change of Character</option>
                            <option value="LIQUIDEZ">Liquidity Grab</option>
                            <option value="RETESTE">Reteste S/R</option>
                            <option value="DIVERGENCIA">Divergência RSI/MACD</option>
                            <option value="PADRAO_CANDLE">Padrão de Candle</option>
                            <option value="NOTICIA">Notícia / Evento</option>
                            <option value="OUTRO">Outro</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">
                            Intenção do Trade
                          </label>
                          <div className="grid grid-cols-2 gap-1">
                            {[
                              { id: 'SCALPING' as const, label: 'Scalp' },
                              { id: 'DAY_TRADE' as const, label: 'Day' },
                              { id: 'SWING_TRADE' as const, label: 'Swing' },
                              { id: 'POSITION' as const, label: 'Position' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  updateDiaryField(
                                    'intencaoTrade',
                                    diaryState.intencaoTrade === opt.id ? '' : opt.id
                                  )
                                }
                                className={`h-8 rounded-md text-[11px] border transition-colors cursor-pointer ${
                                  diaryState.intencaoTrade === opt.id
                                    ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]'
                                    : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-[var(--text-muted)] block mb-1">
                          Análise / Contexto de Mercado
                        </label>
                        <textarea
                          rows={2}
                          placeholder="Contexto de mercado na entrada..."
                          value={diaryState.analiseContexto}
                          onChange={(e) => updateDiaryField('analiseContexto', e.target.value)}
                          className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-2.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary-fg)] resize-none"
                        />
                      </div>
                    </div>

                    {/* Execução & Disciplina */}
                    <div className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] space-y-2.5">
                      <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] block">
                        Execução &amp; Disciplina
                      </span>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-[var(--text-main)]">Acertou setup?</span>
                          <div className="flex gap-1">
                            {(['SIM', 'NÃO', 'PARCIAL'] as const).map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  updateDiaryField('acertouSetup', diaryState.acertouSetup === opt ? null : opt)
                                }
                                className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                                  diaryState.acertouSetup === opt
                                    ? opt === 'SIM'
                                      ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]'
                                      : opt === 'NÃO'
                                        ? 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]'
                                        : 'bg-[var(--accent-warn)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-warn)]'
                                    : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                                }`}
                              >
                                {opt === 'SIM' ? 'Sim' : opt === 'NÃO' ? 'Não' : 'Parc'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-[var(--text-main)]">Seguiu plano?</span>
                          <div className="flex gap-1">
                            {(['SIM', 'NÃO', 'PARCIAL'] as const).map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  updateDiaryField('seguiuPlano', diaryState.seguiuPlano === opt ? null : opt)
                                }
                                className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                                  diaryState.seguiuPlano === opt
                                    ? opt === 'SIM'
                                      ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]'
                                      : opt === 'NÃO'
                                        ? 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]'
                                        : 'bg-[var(--accent-warn)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-warn)]'
                                    : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                                }`}
                              >
                                {opt === 'SIM' ? 'Sim' : opt === 'NÃO' ? 'Não' : 'Parc'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-[var(--text-main)]">Houve erro operacional?</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateDiaryField(
                                  'erroOperacional',
                                  diaryState.erroOperacional === true ? null : true
                                )
                              }
                              className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                                diaryState.erroOperacional === true
                                  ? 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                              }`}
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateDiaryField(
                                  'erroOperacional',
                                  diaryState.erroOperacional === false ? null : false
                                )
                              }
                              className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                                diaryState.erroOperacional === false
                                  ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                              }`}
                            >
                              Não
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="pt-1 border-t border-[var(--border-color)]/60">
                        <span className="text-[10px] text-[var(--text-muted)] block mb-1.5">Disciplina</span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { code: 'SEGUIU' as const, label: 'Seguiu plano', active: 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]' },
                            { code: 'DESVIOU' as const, label: 'Desviou', active: 'bg-[var(--accent-warn)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-warn)]' },
                            { code: 'IGNOROU' as const, label: 'Ignorou', active: 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]' },
                          ].map((d) => (
                            <button
                              key={d.code}
                              type="button"
                              onClick={() =>
                                updateDiaryField(
                                  'disciplinaTrade',
                                  diaryState.disciplinaTrade === d.code ? null : d.code
                                )
                              }
                              className={`py-1.5 px-2 rounded-lg text-[11px] border cursor-pointer transition-colors ${
                                diaryState.disciplinaTrade === d.code
                                  ? d.active
                                  : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)]'
                              }`}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Avaliação & Lição Aprendida */}
                    <div className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">
                            Nota Geral
                          </label>
                          <div className="flex gap-1.5 text-lg text-[var(--accent-warn)]">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() =>
                                  updateDiaryField('notaTrade', diaryState.notaTrade === n ? 0 : n)
                                }
                                className={`cursor-pointer transition-transform hover:scale-110 ${
                                  n <= diaryState.notaTrade ? 'opacity-100' : 'opacity-30'
                                }`}
                                aria-label={`Nota ${n}`}
                              >
                                ★
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">
                            Sentimento
                          </label>
                          <div className="flex flex-wrap gap-1">
                            {[
                              { emoji: '😌', code: 'CALMO' as const, label: 'Calmo' },
                              { emoji: '😤', code: 'ANSIOSO' as const, label: 'Ansioso' },
                              { emoji: '😰', code: 'MEDO' as const, label: 'Medo' },
                              { emoji: '🤑', code: 'GANANCIA' as const, label: 'Ganância' },
                              { emoji: '🤔', code: 'DUVIDA' as const, label: 'Dúvida' },
                              { emoji: '😐', code: 'NEUTRO' as const, label: 'Neutro' },
                            ].map((item) => (
                              <button
                                key={item.code}
                                type="button"
                                title={item.label}
                                onClick={() =>
                                  updateDiaryField(
                                    'emocaoTrade',
                                    diaryState.emocaoTrade === item.code ? null : item.code
                                  )
                                }
                                className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-all ${
                                  diaryState.emocaoTrade === item.code
                                    ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)]'
                                    : 'bg-[var(--bg-surface)] border-[var(--border-color)]'
                                }`}
                              >
                                {item.emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-[var(--text-muted)] block mb-1">
                          Aprendizado &amp; Reflexão
                        </label>
                        <textarea
                          rows={3}
                          placeholder="O que funcionou ou o que ajustar na próxima operação?"
                          value={diaryState.licaoAprendida}
                          onChange={(e) => updateDiaryField('licaoAprendida', e.target.value)}
                          className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-2.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary-fg)] resize-none"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleSaveDiaryOnly}
                          className="h-8 px-3 rounded-md border border-[var(--accent-info)]/40 bg-[var(--accent-info-soft)] hover:opacity-90 text-[var(--accent-info)] text-xs transition-colors cursor-pointer"
                        >
                          Salvar só o Diário
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalEncerramento((prev) => ({ ...prev, activeTab: 'SAIDA' }))}
                          className="text-xs text-[var(--accent-info)] hover:underline cursor-pointer"
                        >
                          Voltar para Saída →
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Footer (sempre visível no smartphone) */}
              <div className="shrink-0 px-4 py-2.5 border-t border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center gap-3">
                {modalEncerramento.activeTab === 'DIARIO' && hasValidExitPrice && (
                  <div className="text-left shrink-0">
                    <span className="text-[10px] text-[var(--text-muted)] block leading-none">PNL Est.</span>
                    <span className={`text-xs font-mono tabular-nums ${isWin ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                      {pnlPreview >= 0 ? '+' : '-'}${Math.abs(pnlPreview).toFixed(2)}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  className={`flex-1 h-8  text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    !canSubmit
                      ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-color)] cursor-not-allowed opacity-60'
                      : 'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)]'
                  }`}
                  disabled={!canSubmit}
                  onClick={() => {
                    if (!orig) return;
                    const exitPriceNum = parseFloat(modalEncerramento.cotacaoSaida);
                    const exitQtyNum = isParcialMode ? qtdSaindoNum : remainingQty;

                    const exitResult = applyTradeExit(orig, {
                      mode: modalEncerramento.tipoSaida,
                      exitPrice: exitPriceNum,
                      exitDate: modalEncerramento.dataSaida || getLocalDateTimeInputValue(),
                      exitQty: exitQtyNum,
                      exitFeeUsd: taxaSaidaPreview,
                      fundingAdjustmentUsd: fundingAjustePreview,
                      overrideNetPnlUsd: overridePnlVal,
                      newStopLoss: isTruePartialPreview ? resolvedNewStopLoss : undefined,
                      rebalanceRemainingTargets: modalEncerramento.rebalanceTargets,
                      hitTargetIndex: modalEncerramento.hitTargetIndex,
                      diaryUpdate: diaryState,
                    });

                    setSaldoBanca((prev) => prev + exitResult.exitPnl);
                    setTrades((prev) =>
                      prev.map((t) => (t.id === orig.id ? exitResult.updatedTrade : t))
                    );

                    const exitWin = exitResult.exitPnl >= 0;
                    showNotification(
                      exitResult.isFullClose
                        ? `Operação encerrada: ${exitResult.exitPnl >= 0 ? '+' : '-'}$ ${Math.abs(exitResult.exitPnl).toFixed(2)}`
                        : `Saída parcial registrada (${formatSmart(exitQtyNum)} ${tickerSym}): ${exitResult.exitPnl >= 0 ? '+' : '-'}$ ${Math.abs(exitResult.exitPnl).toFixed(2)}`,
                      exitWin ? 'success' : 'error'
                    );

                    const wasFromQueue = modalEncerramento.fromQueue;
                    setModalEncerramento({
                      isOpen: false,
                      trade: null,
                      cotacaoSaida: '',
                      dataSaida: '',
                      tipoSaida: 'TOTAL',
                      quantidadeSaida: '',
                      taxaSaidaUsd: '',
                      fundingAjusteUsd: '',
                      pnlOverrideUsd: '',
                      hitTargetIndex: null,
                      stopMode: 'KEEP',
                      customStopLoss: '',
                      rebalanceTargets: true,
                      fromQueue: false,
                      alertReason: undefined,
                      activeTab: 'SAIDA',
                      diary: parseTradeDiaryFields(undefined),
                    });
                    if (wasFromQueue) {
                      onAdvanceExitQueue?.();
                    }
                  }}
                >
                  {isTruePartialPreview ? 'Registrar Parcial & Rebalancear' : 'Confirmar Saída Total'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ─── MODAL DE DETALHES (RAIO-X) ─── */}
      {(() => {
        if (!modalDetalhes.isOpen || !modalDetalhes.trade) return null;

        const parsedDiary = (() => {
          try {
            const notasStr = modalDetalhes.trade.originalTrade?.notas;
            if (notasStr && typeof notasStr === 'string' && (notasStr.startsWith('{') || notasStr.startsWith('['))) {
              return JSON.parse(notasStr);
            }
          } catch (e) {}
          return {};
        })();

        const tradeParaExibir = {
          ...modalDetalhes.trade,
          intencaoTrade: parsedDiary.intencaoTrade || 'Não definida',
          classificacaoTempo: parsedDiary.classificacaoTempo || (modalDetalhes.trade.originalTrade?.data_hora && modalDetalhes.trade.originalTrade?.data_saida 
            ? classificarTempoTrade(modalDetalhes.trade.originalTrade.data_hora, modalDetalhes.trade.originalTrade.data_saida) 
            : 'DAY_TRADE'),
          nota: parsedDiary.notaTrade || 0,
          seguiuPlano: parsedDiary.seguiuPlano === true || parsedDiary.seguiuPlano === 'Sim' || parsedDiary.seguiuPlano === 'yes' || parsedDiary.seguiuPlano === 'SIM',
          cometeuErro: parsedDiary.erroOperacional === true || parsedDiary.erroOperacional === 'Sim' || parsedDiary.erroOperacional === 'yes' || parsedDiary.erroOperacional === 'SIM',
          licoes: parsedDiary.licaoAprendida || 'Nenhuma anotação registrada para este trade.',
          alvo1: modalDetalhes.trade.targets ? modalDetalhes.trade.targets[0] : 0,
        };

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 select-none">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh] transition-colors">
              
              {/* Header Fixo */}
              <div className="p-4 sm:p-5 border-b border-[var(--border-color)] flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className={`px-2 py-0.5 text-xs font-normal rounded-md ${
                      tradeParaExibir.status === 'WIN' 
                        ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border border-[var(--color-long)]/30' 
                        : tradeParaExibir.status === 'ABERTO'
                        ? 'bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/30'
                        : 'bg-[var(--color-short-soft)] text-[var(--color-short)] border border-[var(--color-short)]/30'
                    }`}>
                      {tradeParaExibir.status}
                    </span>
                    <h2 className="text-xl font-normal text-[var(--text-main)]">{tradeParaExibir.ativo}</h2>
                    <span className={`text-sm font-normal ${tradeParaExibir.direcao === 'LONG' ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                      {tradeParaExibir.direcao}
                    </span>
                    {getTradeLeverage(tradeParaExibir) > 1 && (
                      <span className="px-2 py-0.5 text-xs font-mono rounded bg-[var(--accent-warn-soft)] text-[var(--accent-warn)] border border-[var(--accent-warn)]/30">
                        {getTradeLeverage(tradeParaExibir)}x
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] font-mono">{formatDateTimeDDMMAAHHMM(tradeParaExibir.dataEntrada)}</p>
                </div>
                <button 
                  onClick={() => setModalDetalhes({ isOpen: false, trade: null, abaAtiva: 'RESUMO' })}
                  className="h-8 w-8 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
                >✕</button>
              </div>

              {/* Navegação de Abas */}
              <div className="flex px-4 sm:px-5 pt-3 border-b border-[var(--border-color)] gap-5">
                {[
                  { id: 'RESUMO', label: 'Resumo' },
                  { id: 'DIARIO', label: 'Diário de Trade' },
                  { id: 'EXECUCAO', label: 'Execução' }
                ].map(aba => (
                  <button
                    key={aba.id}
                    onClick={() => setModalDetalhes({ ...modalDetalhes, abaAtiva: aba.id as 'RESUMO' | 'DIARIO' | 'EXECUCAO' })}
                    className={`pb-2.5 text-xs sm:text-sm font-normal transition-colors border-b-2 cursor-pointer ${
                      modalDetalhes.abaAtiva === aba.id 
                        ? 'border-[var(--accent-primary-fg)] text-[var(--text-main)]' 
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {aba.label}
                  </button>
                ))}
              </div>

              {/* Conteúdo Rolável */}
              <div className="p-4 sm:p-5 overflow-y-auto flex-1 text-[var(--text-main)] font-normal">
                
                {/* ABA: RESUMO */}
                {modalDetalhes.abaAtiva === 'RESUMO' && (() => {
                  const origSummary = tradeParaExibir.originalTrade;
                  const exitsSummary = parseTradeExitHistory(origSummary?.notas);
                  const totalFeesSummary = Number(origSummary?.taxa_corretora_usd ?? tradeParaExibir.taxa_corretora_usd ?? 0);
                  const totalExitFeesSummary = exitsSummary.reduce((acc, ex) => acc + (Number(ex.taxa_saida_usd) || 0), 0);
                  const entryFeesSummary = Math.max(0, totalFeesSummary - totalExitFeesSummary);
                  const totalFundingSummary = exitsSummary.reduce((acc, ex) => acc + (Number(ex.funding_ajuste_usd) || 0), 0);

                  return (
                  <div className="space-y-4">
                    {/* PNL e Tempo */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-[var(--bg-surface-subtle)] p-4 rounded-xl border border-[var(--border-color)]">
                        <p className="text-xs text-[var(--text-muted)] font-normal mb-1">Resultado (PNL)</p>
                        <p className={`text-2xl font-mono font-normal ${(tradeParaExibir.pnl || 0) >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                          {(tradeParaExibir.pnl || 0) > 0 ? '+' : (tradeParaExibir.pnl || 0) < 0 ? '-' : ''}$ {Math.abs(tradeParaExibir.pnl || 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="bg-[var(--bg-surface-subtle)] p-4 rounded-xl border border-[var(--border-color)]">
                        <p className="text-xs text-[var(--text-muted)] font-normal mb-1">Expectativa vs Realidade</p>
                        <div className="flex flex-col gap-1 mt-2">
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--text-muted)]">Intenção:</span>
                            <span className="text-[var(--text-main)] font-normal">{tradeParaExibir.intencaoTrade}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--text-muted)]">Realidade:</span>
                            <span className="text-[var(--accent-info)] font-normal">{tradeParaExibir.classificacaoTempo}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {(totalFeesSummary > 0 || totalFundingSummary !== 0) && (
                      <div className="bg-[var(--bg-surface-subtle)] p-3.5 rounded-xl border border-[var(--border-color)] grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-mono">
                        <div>
                          <span className="text-[10px] text-[var(--text-muted)] uppercase block">Taxas Totais</span>
                          <span className="text-[var(--accent-warn)]">-${totalFeesSummary.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-muted)] uppercase block">Entrada / Saída</span>
                          <span className="text-[var(--text-main)]">
                            ${entryFeesSummary.toFixed(4)} / ${totalExitFeesSummary.toFixed(4)}
                          </span>
                        </div>
                        {totalFundingSummary !== 0 && (
                          <div>
                            <span className="text-[10px] text-[var(--text-muted)] uppercase block">Funding / Ajuste</span>
                            <span className={totalFundingSummary >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}>
                              {totalFundingSummary >= 0 ? '+' : '-'}${Math.abs(totalFundingSummary).toFixed(4)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })()}

                {/* ABA: DIÁRIO */}
                {modalDetalhes.abaAtiva === 'DIARIO' && (() => {
                  const fullDiary = parseTradeDiaryFields(tradeParaExibir.originalTrade?.notas);
                  const emotionLabels: Record<string, string> = {
                    CALMO: '😌 Calmo',
                    ANSIOSO: '😤 Ansioso',
                    MEDO: '😰 Medo',
                    GANANCIA: '🤑 Ganância',
                    DUVIDA: '🤔 Dúvida',
                    NEUTRO: '😐 Neutro',
                  };
                  const disciplineLabels: Record<string, string> = {
                    SEGUIU: 'Seguiu o plano',
                    DESVIOU: 'Desviou levemente',
                    IGNOROU: 'Ignorou regras',
                  };

                  return (
                    <div className="space-y-4">
                      <div className="bg-[var(--bg-surface-subtle)] p-4 rounded-xl border border-[var(--border-color)] space-y-3">
                        <p className="text-[10px] uppercase text-[var(--text-muted)] font-normal">Avaliação da Execução</p>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <span key={star} className={`text-xl ${star <= (fullDiary.notaTrade || 0) ? 'text-[var(--accent-warn)]' : 'text-[var(--text-subtle)] opacity-35'}`}>
                                ★
                              </span>
                            ))}
                          </div>
                          {fullDiary.emocaoTrade && (
                            <span className="text-xs px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)]">
                              {emotionLabels[fullDiary.emocaoTrade] || fullDiary.emocaoTrade}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div className="flex items-center justify-between gap-2 bg-[var(--bg-surface)] px-2.5 py-2 rounded-lg border border-[var(--border-color)]">
                            <span className="text-[var(--text-muted)]">Acertou Setup?</span>
                            <span className="text-[var(--text-main)] font-medium">{fullDiary.acertouSetup || '—'}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-[var(--bg-surface)] px-2.5 py-2 rounded-lg border border-[var(--border-color)]">
                            <span className="text-[var(--text-muted)]">Seguiu o Plano?</span>
                            <span className="text-[var(--text-main)] font-medium">{fullDiary.seguiuPlano || '—'}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-[var(--bg-surface)] px-2.5 py-2 rounded-lg border border-[var(--border-color)]">
                            <span className="text-[var(--text-muted)]">Houve Erro?</span>
                            <span className="text-[var(--text-main)] font-medium">
                              {fullDiary.erroOperacional === true ? '⚠️ Sim' : fullDiary.erroOperacional === false ? '✨ Não' : '—'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-[var(--bg-surface)] px-2.5 py-2 rounded-lg border border-[var(--border-color)]">
                            <span className="text-[var(--text-muted)]">Disciplina</span>
                            <span className="text-[var(--text-main)] font-medium">
                              {fullDiary.disciplinaTrade ? (disciplineLabels[fullDiary.disciplinaTrade] || fullDiary.disciplinaTrade) : '—'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {(fullDiary.gatilhoEntrada || fullDiary.analiseContexto) && (
                        <div className="bg-[var(--bg-surface-subtle)] p-4 rounded-xl border border-[var(--border-color)] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] uppercase text-[var(--text-muted)] font-normal">Contexto &amp; Gatilho</p>
                            {fullDiary.gatilhoEntrada && (
                              <span className="text-[11px] font-mono text-[var(--accent-info)]">{fullDiary.gatilhoEntrada}</span>
                            )}
                          </div>
                          {fullDiary.analiseContexto && (
                            <p className="text-xs text-[var(--text-main)] whitespace-pre-line">
                              {fullDiary.analiseContexto}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="bg-[var(--bg-surface-subtle)] p-4 rounded-xl border border-[var(--border-color)]">
                        <p className="text-[10px] uppercase text-[var(--text-muted)] font-normal mb-2">Lições Aprendidas</p>
                        <p className="text-xs text-[var(--text-main)] italic whitespace-pre-line">
                          "{fullDiary.licaoAprendida || 'Nenhuma anotação registrada para este trade.'}"
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* ABA: EXECUÇÃO */}
                {modalDetalhes.abaAtiva === 'EXECUCAO' && (() => {
                  const origTradeDetail = tradeParaExibir.originalTrade;
                  const activeQtyDetail =
                    tradeParaExibir.status === 'ABERTO' && origTradeDetail
                      ? getActiveTradeQuantity(origTradeDetail)
                      : Number(tradeParaExibir.quantidade || 0);
                  const exitHistory = parseTradeExitHistory(origTradeDetail?.notas);

                  return (
                  <div className="space-y-4 text-[var(--text-main)]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="flex flex-col p-3 bg-[var(--bg-surface-subtle)] rounded-lg border border-[var(--border-color)]">
                        <span className="text-[10px] text-[var(--text-muted)] uppercase font-normal">
                          {tradeParaExibir.status === 'ABERTO' && exitHistory.length > 0 ? 'Margem Restante' : 'Margem (Sem Alav.)'}
                        </span>
                        <span className="text-sm font-mono text-[var(--text-main)] mt-0.5">
                          $ {(Number(tradeParaExibir.cotacaoCompra) * activeQtyDetail).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex flex-col p-3 bg-[var(--bg-surface-subtle)] rounded-lg border border-[var(--border-color)]">
                        <span className="text-[10px] text-[var(--text-muted)] uppercase font-normal">Alavancagem</span>
                        <span className="text-sm font-mono text-[var(--accent-warn)] mt-0.5">
                          {getTradeLeverage(tradeParaExibir)}x
                        </span>
                      </div>
                      <div className="flex flex-col p-3 bg-[var(--bg-surface-subtle)] rounded-lg border border-[var(--border-color)]">
                        <span className="text-[10px] text-[var(--text-muted)] uppercase font-normal">
                          {tradeParaExibir.status === 'ABERTO' && exitHistory.length > 0 ? 'Exposição Restante' : 'Exposição'}
                        </span>
                        <span className="text-sm font-mono text-[var(--text-main)] mt-0.5">
                          $ {(Number(tradeParaExibir.cotacaoCompra) * activeQtyDetail * getTradeLeverage(tradeParaExibir)).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-[var(--bg-surface-subtle)] rounded-lg border border-[var(--border-color)]">
                      <span className="text-xs text-[var(--text-muted)] uppercase font-normal">Preço de Entrada</span>
                      <span className="text-sm font-mono text-[var(--text-main)]">$ {tradeParaExibir.cotacaoCompra}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-[var(--color-short-soft)] rounded-lg border border-[var(--color-short)]/25">
                      <span className="text-xs text-[var(--color-short)] uppercase font-normal">Stop Loss</span>
                      <span className="text-sm font-mono text-[var(--color-short)]">$ {tradeParaExibir.stopLoss || '—'}</span>
                    </div>
                    <div className="p-3 bg-[var(--color-long-soft)] rounded-lg border border-[var(--color-long)]/25 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-[var(--color-long)] uppercase font-normal">Metas de Saída (Take Profit)</span>
                        <span className="text-[10px] text-[var(--color-long)] font-mono font-normal">
                          {tradeParaExibir.targets?.filter((t: any) => t && Number(t) > 0).length || 0} alvos configurados
                        </span>
                      </div>
                      {(() => {
                        const closePcts = parseTradeTargetClosePercents(origTradeDetail?.notas);
                        return (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono">
                            {[
                              { label: 'Alvo 1', val: origTradeDetail?.alvo_1 || tradeParaExibir.targets?.[0] },
                              { label: 'Alvo 2', val: origTradeDetail?.alvo_2 || tradeParaExibir.targets?.[1] },
                              { label: 'Alvo 3', val: origTradeDetail?.alvo_3 || tradeParaExibir.targets?.[2] },
                              { label: 'Alvo 4', val: origTradeDetail?.alvo_4 || tradeParaExibir.targets?.[3] },
                              { label: 'Alvo 5', val: origTradeDetail?.alvo_5 || tradeParaExibir.targets?.[4] },
                              { label: 'Alvo 6', val: origTradeDetail?.alvo_6 || tradeParaExibir.targets?.[5] },
                            ].map((alvo, idx) => {
                              const pct = closePcts[idx];
                              const estQty = pct && activeQtyDetail > 0 ? activeQtyDetail * (pct / 100) : null;
                              return (
                                <div key={idx} className="bg-[var(--bg-surface)] p-2 rounded border border-[var(--border-color)] flex flex-col">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-[9px] text-[var(--text-muted)]">{alvo.label}</span>
                                    {pct && (
                                      <span className="text-[9px] text-[var(--color-long)] bg-[var(--color-long-soft)] px-1 rounded">
                                        {pct}%
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-xs font-normal text-[var(--color-long)]">
                                    {alvo.val && Number(alvo.val) > 0 ? `$${formatSmart(alvo.val)}` : '—'}
                                  </span>
                                  {estQty !== null && (
                                    <span className="text-[9px] text-[var(--text-subtle)] truncate">
                                      ≈ {formatSmart(estQty)}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {exitHistory.length > 0 && (
                      <div className="p-3 bg-[var(--bg-surface-subtle)] rounded-lg border border-[var(--border-color)] space-y-2.5 text-[var(--text-main)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs uppercase tracking-wider font-normal text-[var(--text-main)]">
                            Histórico de Saídas
                          </span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">
                            {exitHistory.length} {exitHistory.length === 1 ? 'saída registrada' : 'saídas registradas'}
                          </span>
                        </div>
                        <div className="divide-y divide-[var(--border-color)]/70">
                          {exitHistory.map((ex, idx) => (
                            <div key={idx} className="py-1.5 space-y-1 text-xs font-mono">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded ${
                                      ex.tipo === 'TOTAL'
                                        ? 'bg-[var(--accent-info-soft)] text-[var(--accent-info)]'
                                        : 'bg-[var(--accent-primary-soft)] text-[var(--text-main)]'
                                    }`}
                                  >
                                    {ex.tipo}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-muted)] truncate">
                                    {formatDateTimeDDMMAAHHMM(ex.data_hora)}
                                  </span>
                                  {ex.alvo_label && (
                                    <span className="text-[10px] text-[var(--color-long)]">{ex.alvo_label}</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 tabular-nums shrink-0">
                                  <span className="text-[var(--text-muted)]">
                                    {formatSmart(ex.quantidade_realizada)} {tradeParaExibir.ativo}
                                  </span>
                                  <span className="text-[var(--text-main)]">
                                    @${formatSmart(ex.preco_saida)}
                                  </span>
                                  <span className={ex.pnl_realizado_usd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}>
                                    {ex.pnl_realizado_usd >= 0 ? '+' : '-'}${Math.abs(ex.pnl_realizado_usd).toFixed(2)}
                                  </span>
                                </div>
                              </div>
                              {(ex.taxa_proporcional_usd > 0 || (ex.taxa_saida_usd || 0) > 0 || (ex.funding_ajuste_usd || 0) !== 0 || (ex.ajuste_manual_usd || 0) !== 0) && (
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[var(--text-muted)] pl-1">
                                  {ex.taxa_proporcional_usd > 0 && (
                                    <span>Taxa Ent.: -${ex.taxa_proporcional_usd.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}</span>
                                  )}
                                  {(ex.taxa_saida_usd || 0) > 0 && (
                                    <span>Taxa Saída: -${(ex.taxa_saida_usd || 0).toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}</span>
                                  )}
                                  {(ex.funding_ajuste_usd || 0) !== 0 && (
                                    <span>Funding: {(ex.funding_ajuste_usd || 0) >= 0 ? '+' : '-'}${Math.abs(ex.funding_ajuste_usd || 0).toFixed(4)}</span>
                                  )}
                                  {(ex.ajuste_manual_usd || 0) !== 0 && (
                                    <span className="text-[var(--accent-info)]">Ajuste Corretora: {(ex.ajuste_manual_usd || 0) >= 0 ? '+' : '-'}${Math.abs(ex.ajuste_manual_usd || 0).toFixed(4)}</span>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {(() => {
                      const entryHistory = parseTradeEntryHistory(origTradeDetail?.notas);
                      if (entryHistory.length <= 1) return null;

                      return (
                        <div className="p-3 bg-[var(--bg-surface-subtle)] rounded-lg border border-[var(--border-color)] space-y-2.5 text-[var(--text-main)]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs uppercase tracking-wider font-normal text-[var(--text-main)]">
                              Histórico de Entradas (Preço Médio)
                            </span>
                            <span className="text-[10px] font-mono text-[var(--text-muted)]">
                              {entryHistory.length} entradas somadas
                            </span>
                          </div>
                          <div className="divide-y divide-[var(--border-color)]/70">
                            {entryHistory.map((entry, idx) => (
                              <div key={idx} className="py-1.5 flex items-center justify-between gap-3 text-xs font-mono">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-[10px] text-[var(--text-muted)]">#{idx + 1}</span>
                                  <span className="text-[11px] text-[var(--text-muted)] truncate">
                                    {formatDateTimeDDMMAAHHMM(entry.data_hora)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-4 tabular-nums shrink-0">
                                  <span className="text-[var(--text-muted)]">
                                    {formatSmart(entry.quantidade)} {tradeParaExibir.ativo}
                                  </span>
                                  <span className="text-[var(--text-main)]">
                                    @${formatSmart(entry.preco)}
                                  </span>
                                  <span className="text-[var(--text-muted)]">
                                    ${entry.margem_usd.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="pt-1.5 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] font-mono">
                            <span className="text-[var(--text-muted)]">Preço Médio Consolidado</span>
                            <span className="text-[var(--accent-info)] font-medium">
                              ${formatSmart(tradeParaExibir.cotacaoCompra)}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                  );
                })()}

              </div>
            </div>
          </div>
        );
      })()}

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
