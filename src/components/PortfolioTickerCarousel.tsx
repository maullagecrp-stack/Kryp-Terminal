import React from 'react';
import { RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import { CoinPrice } from '../types';
import CryptoTokenIcon from './CryptoTokenIcon';
import { formatDateTimeDDMMAAHHMM } from '../lib/dateFormat';

interface PortfolioTickerCarouselProps {
  coinPrices: CoinPrice[];
  portfolioCoins: string[];
  onRefreshLivePrices?: () => Promise<void> | void;
  isRefreshing?: boolean;
  lastUpdated?: Date | null;
}

export default function PortfolioTickerCarousel({
  coinPrices,
  portfolioCoins,
  onRefreshLivePrices,
  isRefreshing = false,
  lastUpdated,
}: PortfolioTickerCarouselProps) {
  const portfolioSet = React.useMemo(
    () => new Set(portfolioCoins.map((c) => c.trim().toUpperCase()).filter(Boolean)),
    [portfolioCoins]
  );

  // Exibe exclusivamente os ativos do portfólio (ou benchmarks se o portfólio estiver vazio)
  const displayCoins = React.useMemo(() => {
    const seen = new Set<string>();
    const portfolioList: CoinPrice[] = [];

    portfolioCoins.forEach((rawSym) => {
      const sym = rawSym.trim().toUpperCase();
      if (!sym || seen.has(sym)) return;
      seen.add(sym);
      const found = coinPrices.find((c) => c.moeda.toUpperCase() === sym);
      if (found) {
        portfolioList.push(found);
      } else {
        portfolioList.push({
          moeda: sym,
          name: sym,
          current_price: 0,
          change_24h: 0,
        });
      }
    });

    if (portfolioList.length > 0) {
      return portfolioList;
    }

    return coinPrices.slice(0, 8);
  }, [coinPrices, portfolioCoins]);

  const formatTickerPrice = (price: number, moeda?: string) => {
    if ((!price || price === 0) && (moeda === 'USDT' || moeda === 'USDC' || moeda === 'USD' || moeda === 'DAI')) {
      return '$1.00';
    }
    if (!price || price === 0) return '—';
    if (price >= 1000) {
      return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (price >= 1) {
      return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
    }
    return `$${price.toFixed(4)}`;
  };

  const durationSeconds = Math.max(16, Math.round(displayCoins.length * 4));

  const renderTrackItems = (copyIndex: number) =>
    displayCoins.map((coin) => {
      const isGain = coin.change_24h >= 0;
      const isUserHold = portfolioSet.has(coin.moeda.toUpperCase());

      return (
        <div
          key={`${copyIndex}-${coin.moeda}`}
          className="flex items-center gap-1.5 py-0.5 px-2.5 text-xs shrink-0 text-[var(--text-main)] hover:text-[var(--accent-primary-fg)] transition-colors cursor-default border-r border-[var(--border-color)]/50"
          title={isUserHold ? `${coin.moeda} • Ativo no portfólio` : `${coin.moeda} • Mercado`}
        >
          <CryptoTokenIcon ticker={coin.moeda} size={14} />

          <span className="font-semibold text-[11px] tracking-tight">{coin.moeda}</span>

          <span className="tabular-nums text-[11px] font-mono text-[var(--text-main)] font-normal">
            {formatTickerPrice(coin.current_price, coin.moeda)}
          </span>

          <span
            className={`inline-flex items-center gap-0.5 text-[10px] tabular-nums font-normal ${
              isGain ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'
            }`}
          >
            {isGain ? (
              <TrendingUp className="w-2.5 h-2.5 stroke-[2.5]" />
            ) : (
              <TrendingDown className="w-2.5 h-2.5 stroke-[2.5]" />
            )}
            {isGain ? '+' : ''}
            {coin.change_24h.toFixed(2)}%
          </span>
        </div>
      );
    });

  return (
    <div className="relative flex items-center w-full max-w-full overflow-hidden select-none">
      {/* Faixa contínua animada (pausa ao passar o mouse) */}
      <div className="relative flex-1 min-w-0 overflow-hidden">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[var(--bg-surface)] to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-[var(--bg-surface)] to-transparent z-10" />

        <div
          className="animate-portfolio-ticker"
          style={{ '--ticker-duration': `${durationSeconds}s` } as React.CSSProperties}
        >
          <div className="flex items-center shrink-0">{renderTrackItems(0)}</div>
          <div className="flex items-center shrink-0" aria-hidden="true">
            {renderTrackItems(1)}
          </div>
        </div>
      </div>

      {/* Botão de Atualização Ao Vivo */}
      {onRefreshLivePrices && (
        <div className="flex items-center gap-1 pl-1.5 shrink-0 border-l border-[var(--border-color)]/60 ml-1">
          <button
            type="button"
            onClick={() => onRefreshLivePrices()}
            disabled={isRefreshing}
            className={`p-1 text-[var(--text-muted)] hover:text-[var(--accent-primary-fg)] hover:bg-[var(--bg-surface-subtle)] rounded transition-colors cursor-pointer ${
              isRefreshing ? 'animate-spin text-[var(--accent-primary-fg)]' : ''
            }`}
            title={
              lastUpdated
                ? `Cotações ao vivo via Binance & Bitget (atualizado em ${formatDateTimeDDMMAAHHMM(lastUpdated)}). Clique para atualizar agora.`
                : 'Atualizar cotações ao vivo'
            }
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
