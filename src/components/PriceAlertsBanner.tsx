import React, { useState, useEffect, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  X,
  Zap,
  ShieldAlert,
  Target,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Flag,
} from 'lucide-react';
import { Trade, CoinPrice, PendingExitRequest } from '../types';
import { formatDateTimeDDMMAAHHMM } from '../lib/dateFormat';
import {
  getSavedAlertSoundEnabled,
  playAlertTone,
  saveAlertSoundEnabled,
} from '../lib/alertAudio';
import { getActiveTradeQuantity, getRemainingTradeFee } from '../lib/tradeMerge';
import { getTradeLeverage } from '../lib/portfolioMath';

export interface PriceAlertItem {
  id: string;
  tradeId: string;
  moeda: string;
  exchange: string;
  tipo_operacao: 'Long' | 'Short';
  alertType: 'stop_loss' | 'target';
  triggerPrice: number;
  currentPrice: number;
  targetLevel?: number;
  isTerminalTarget?: boolean;
  preco_compra: number;
  quantidade: number;
  taxa_usd: number;
  estimatedPnl: number;
  pnlPercent: number;
  dateDetected: string;
}

interface PriceAlertsBannerProps {
  trades: Trade[];
  coinPrices: CoinPrice[];
  onStartExitQueue: (requests: PendingExitRequest[]) => void;
  onOpenSingleExit: (request: PendingExitRequest) => void;
  onNavigateToTrades: () => void;
}

function alertToExitRequest(alert: PriceAlertItem): PendingExitRequest {
  return {
    alertId: alert.id,
    tradeId: alert.tradeId,
    triggerType: alert.alertType,
    triggerPrice: alert.triggerPrice,
    targetLevel: alert.targetLevel,
    isTerminalTarget: alert.isTerminalTarget,
  };
}

export default function PriceAlertsBanner({
  trades,
  coinPrices,
  onStartExitQueue,
  onOpenSingleExit,
  onNavigateToTrades,
}: PriceAlertsBannerProps) {
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(new Set());
  const [isExpanded, setIsExpanded] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getSavedAlertSoundEnabled());
  const playedAlertIdsRef = useRef<Set<string>>(new Set());

  // Analisa todos os trades abertos contra as cotações em tempo real (sem jamais encerrar automaticamente)
  const activeAlerts: PriceAlertItem[] = React.useMemo(() => {
    const alerts: PriceAlertItem[] = [];

    trades.forEach((trade) => {
      if (trade.status !== 'Aberto') return;

      const coinPriceObj = coinPrices.find(
        (c) => c.moeda.toUpperCase() === trade.moeda.toUpperCase()
      );
      if (!coinPriceObj) return;

      const currentPrice = coinPriceObj.current_price;
      const isShort = trade.tipo_operacao === 'Short';
      const qty = getActiveTradeQuantity(trade);
      if (qty <= 0) return;

      const mult = getTradeLeverage(trade);
      const remainingFee = getRemainingTradeFee(trade);
      const invested = trade.preco_compra * qty + remainingFee;

      // 1. Verificação de STOP LOSS
      if (trade.stop_loss !== null && trade.stop_loss > 0) {
        const isStopHit = isShort
          ? currentPrice >= trade.stop_loss
          : currentPrice <= trade.stop_loss;

        if (isStopHit) {
          const alertId = `sl-${trade.id}-${trade.stop_loss}`;
          if (!dismissedAlertIds.has(alertId)) {
            const lossUsd = isShort
              ? (trade.preco_compra - trade.stop_loss) * qty * mult - remainingFee
              : (trade.stop_loss - trade.preco_compra) * qty * mult - remainingFee;
            const pnlPct = invested > 0 ? (lossUsd / invested) * 100 : 0;

            alerts.push({
              id: alertId,
              tradeId: trade.id,
              moeda: trade.moeda,
              exchange: trade.exchange,
              tipo_operacao: trade.tipo_operacao || 'Long',
              alertType: 'stop_loss',
              triggerPrice: trade.stop_loss,
              currentPrice,
              preco_compra: trade.preco_compra,
              quantidade: qty,
              taxa_usd: remainingFee,
              estimatedPnl: Number(lossUsd.toFixed(2)),
              pnlPercent: Number(pnlPct.toFixed(2)),
              dateDetected: formatDateTimeDDMMAAHHMM(new Date()),
            });
          }
        }
      }

      // 2. Verificação de ALVOS (Alvo 1 ao Alvo 6)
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

        const hitTargets = registeredTargets.filter((t) => {
          if (t.val === null) return false;
          return isShort ? currentPrice <= t.val : currentPrice >= t.val;
        });

        if (hitTargets.length > 0) {
          const highestHit = hitTargets[hitTargets.length - 1];
          const isTerminal =
            highestHit.level === 6 || highestHit.level === lastDefinedTarget.level;
          const alertId = `target-${trade.id}-${highestHit.level}-${highestHit.val}`;

          if (!dismissedAlertIds.has(alertId)) {
            const gainUsd = isShort
              ? (trade.preco_compra - highestHit.val!) * qty * mult - remainingFee
              : (highestHit.val! - trade.preco_compra) * qty * mult - remainingFee;
            const pnlPct = invested > 0 ? (gainUsd / invested) * 100 : 0;

            alerts.push({
              id: alertId,
              tradeId: trade.id,
              moeda: trade.moeda,
              exchange: trade.exchange,
              tipo_operacao: trade.tipo_operacao || 'Long',
              alertType: 'target',
              triggerPrice: highestHit.val!,
              currentPrice,
              targetLevel: highestHit.level,
              isTerminalTarget: isTerminal,
              preco_compra: trade.preco_compra,
              quantidade: qty,
              taxa_usd: remainingFee,
              estimatedPnl: Number(gainUsd.toFixed(2)),
              pnlPercent: Number(pnlPct.toFixed(2)),
              dateDetected: formatDateTimeDDMMAAHHMM(new Date()),
            });
          }
        }
      }
    });

    return alerts;
  }, [trades, coinPrices, dismissedAlertIds]);

  useEffect(() => {
    if (!soundEnabled || activeAlerts.length === 0) return;

    const unseen = activeAlerts.filter((a) => !playedAlertIdsRef.current.has(a.id));
    if (unseen.length === 0) return;

    unseen.forEach((a) => playedAlertIdsRef.current.add(a.id));
    const hasStop = unseen.some((a) => a.alertType === 'stop_loss');
    playAlertTone(hasStop ? 'stop_loss' : 'target');
  }, [activeAlerts, soundEnabled]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    saveAlertSoundEnabled(next);
    if (next) {
      playAlertTone('target');
    }
  };

  if (activeAlerts.length === 0) {
    return null;
  }

  const handleDismiss = (alertId: string) => {
    setDismissedAlertIds((prev) => new Set([...prev, alertId]));
  };

  const handleDismissAll = () => {
    setDismissedAlertIds((prev) => new Set([...prev, ...activeAlerts.map((a) => a.id)]));
  };

  const formatPrice = (val: number) => {
    if (val < 0.01) return `$${val.toFixed(6)}`;
    if (val < 1) return `$${val.toFixed(4)}`;
    return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <aside
      aria-label="Alertas em Tempo Real"
      id="price-alerts-banner"
      className="w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg overflow-hidden transition-all duration-200"
    >
      {/* Top Header / Bar */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsExpanded((prev) => !prev);
          }
        }}
        className={`bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-subtle)]/80 px-3 py-2 flex items-center justify-between gap-2.5 cursor-pointer select-none transition-colors ${
          isExpanded ? 'border-b border-[var(--border-color)]' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-warn)] animate-ping absolute" />
            <span className="w-2 h-2 rounded-full bg-[var(--accent-warn)] relative" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-normal text-[var(--text-main)] flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[var(--accent-warn)] shrink-0" />
                Alertas de Execução
              </h4>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent-warn-soft)] text-[var(--accent-warn)] font-normal whitespace-nowrap">
                {activeAlerts.length} {activeAlerts.length === 1 ? 'gatilho' : 'gatilhos'}
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-[var(--text-muted)] mt-0.5 truncate hidden sm:block">
              {isExpanded
                ? 'Cotações atingiram Stop Loss ou Alvo — confirme na tela Registrar Saída'
                : 'Revisar ou registrar saída na tela de Trades'}
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div
          className="flex items-center gap-1.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handleToggleSound}
            className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-surface)] transition-colors cursor-pointer text-xs"
            title={soundEnabled ? 'Silenciar alertas sonoros' : 'Ativar alertas sonoros'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[var(--accent-info)]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onStartExitQueue(activeAlerts.map(alertToExitRequest))}
            className="h-8 px-2.5 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] font-normal text-xs rounded-md shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title={
              activeAlerts.length > 1
                ? 'Abrir fila sequencial na tela Registrar Saída para revisar cada trade em alerta'
                : 'Abrir tela Registrar Saída para confirmar o fechamento'
            }
          >
            <Flag className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {activeAlerts.length > 1
                ? `Registrar Saídas (${activeAlerts.length})`
                : 'Registrar Saída'}
            </span>
            <span className="sm:hidden">
              {activeAlerts.length > 1 ? `Saídas (${activeAlerts.length})` : 'Saída'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-surface)] transition-colors cursor-pointer text-xs"
            title={isExpanded ? 'Recolher alertas' : 'Expandir alertas'}
            aria-label={isExpanded ? 'Recolher alertas' : 'Expandir alertas'}
          >
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleDismissAll}
            className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--accent-destructive)] bg-[var(--bg-surface)] transition-colors cursor-pointer text-xs"
            title="Dispensar todos os alertas"
            aria-label="Dispensar todos os alertas"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Expanded Alert Cards List */}
      {isExpanded && (
        <div className="p-2.5 space-y-2 max-h-80 overflow-y-auto bg-[var(--bg-app)]/50 divide-y divide-[var(--border-color)]/50">
          {activeAlerts.map((alert) => {
            const isStop = alert.alertType === 'stop_loss';
            const isGain = alert.estimatedPnl >= 0;

            return (
              <div
                key={alert.id}
                className={`pt-2.5 first:pt-0 flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 rounded-lg border transition-all ${
                  isStop
                    ? 'bg-[var(--color-short-soft)]/50 hover:bg-[var(--color-short-soft)] border-[var(--color-short)]/30'
                    : 'bg-[var(--color-long-soft)]/50 hover:bg-[var(--color-long-soft)] border-[var(--color-long)]/30'
                }`}
              >
                {/* Alert Left Side: Symbol, Type, Status */}
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                      isStop
                        ? 'bg-[var(--color-short-soft)] text-[var(--color-short)]'
                        : 'bg-[var(--color-long-soft)] text-[var(--color-long)]'
                    }`}
                  >
                    {isStop ? (
                      <ShieldAlert className="w-5 h-5" />
                    ) : (
                      <Target className="w-5 h-5" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-[var(--text-main)]">
                        {alert.moeda}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-normal uppercase ${
                          alert.tipo_operacao === 'Short'
                            ? 'bg-[var(--color-short-soft)] text-[var(--color-short)]'
                            : 'bg-[var(--color-long-soft)] text-[var(--color-long)]'
                        }`}
                      >
                        {alert.tipo_operacao}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-surface)] px-1.5 py-0.5 rounded border border-[var(--border-color)]">
                        {alert.exchange}
                      </span>

                      <span
                        className={`text-[11px] font-normal px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          isStop
                            ? 'bg-[var(--color-short-soft)] text-[var(--color-short)]'
                            : 'bg-[var(--color-long-soft)] text-[var(--color-long)]'
                        }`}
                      >
                        {isStop ? (
                          <>
                            <TrendingDown className="w-3 h-3" />
                            STOP LOSS ACIONADO
                          </>
                        ) : (
                          <>
                            <TrendingUp className="w-3 h-3" />
                            {alert.isTerminalTarget
                              ? 'ALVO FINAL ATINGIDO (100%)'
                              : `ALVO ${alert.targetLevel} ATINGIDO`}
                          </>
                        )}
                      </span>
                    </div>

                    {/* Price and Trigger Breakdown */}
                    <div className="flex items-center gap-4 text-xs mt-1.5 text-[var(--text-muted)] flex-wrap">
                      <span>
                        Preço Compra:{' '}
                        <strong className="text-[var(--text-main)] tabular-nums">
                          {formatPrice(alert.preco_compra)}
                        </strong>
                      </span>
                      <span>
                        Gatilho {isStop ? 'Stop' : `Alvo ${alert.targetLevel}`}:{' '}
                        <strong
                          className={`tabular-nums ${
                            isStop ? 'text-[var(--color-short)]' : 'text-[var(--color-long)]'
                          }`}
                        >
                          {formatPrice(alert.triggerPrice)}
                        </strong>
                      </span>
                      <span>
                        Cotação Atual:{' '}
                        <strong className="text-[var(--text-main)] tabular-nums">
                          {formatPrice(alert.currentPrice)}
                        </strong>
                      </span>
                      <span>
                        Qtd:{' '}
                        <strong className="text-[var(--text-main)] tabular-nums">
                          {alert.quantidade}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Alert Right Side: Estimated PnL & Manual Exit Action */}
                <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                  <div className="text-right">
                    <span className="text-[10px] text-[var(--text-muted)] block">
                      {isStop ? 'Loss Estimado' : 'Lucro Estimado'}
                    </span>
                    <span
                      className={`tabular-nums font-normal text-xs ${
                        isGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'
                      }`}
                    >
                      {alert.estimatedPnl >= 0
                        ? `+$${alert.estimatedPnl.toFixed(2)}`
                        : `-$${Math.abs(alert.estimatedPnl).toFixed(2)}`}{' '}
                      <span className="text-[10px] font-normal opacity-85">
                        ({alert.pnlPercent >= 0 ? `+${alert.pnlPercent}%` : `${alert.pnlPercent}%`})
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenSingleExit(alertToExitRequest(alert))}
                      className="h-8 px-2.5 rounded-md text-xs font-normal text-[var(--accent-primary-text)] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer shadow-xs flex items-center gap-1 whitespace-nowrap"
                      title="Abrir tela Registrar Saída para escolher fechamento total ou parcial"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Registrar Saída</span>
                    </button>

                    <button
                      type="button"
                      onClick={onNavigateToTrades}
                      className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] text-xs font-normal transition-colors cursor-pointer whitespace-nowrap"
                      title="Abrir Mesa de Operações (Trade Desk)"
                    >
                      Ver Mesa
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDismiss(alert.id)}
                      className="h-8 w-8 flex items-center justify-center rounded-md border border-transparent hover:border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                      title="Dispensar aviso"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
