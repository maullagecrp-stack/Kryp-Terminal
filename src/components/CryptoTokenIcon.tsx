import React, { useState, useEffect } from 'react';

interface CryptoTokenIconProps {
  ticker: string;
  size?: number;
  className?: string;
  title?: string;
}

// Limpa o ticker para obter o símbolo base padrão (ex: 'BTC/USDT' -> 'BTC', 'BTCUSDT' -> 'BTC')
export function extractCleanSymbol(rawTicker: string): string {
  if (!rawTicker) return '';
  let clean = rawTicker.trim().toUpperCase();
  if (clean.includes('/')) {
    clean = clean.split('/')[0];
  } else if (clean.endsWith('USDT') && clean.length > 4) {
    clean = clean.replace(/USDT$/, '');
  } else if (clean.endsWith('USDC') && clean.length > 4) {
    clean = clean.replace(/USDC$/, '');
  } else if (clean.endsWith('USD') && clean.length > 3) {
    clean = clean.replace(/USD$/, '');
  } else if (clean.endsWith('BUSD') && clean.length > 4) {
    clean = clean.replace(/BUSD$/, '');
  }
  return clean;
}

// Mapeamento curado de logos de alta qualidade
const CURATED_LOGOS: Record<string, string> = {
  'BTC': 'https://assets.coincap.io/assets/icons/btc@2x.png',
  'ETH': 'https://assets.coincap.io/assets/icons/eth@2x.png',
  'SOL': 'https://assets.coincap.io/assets/icons/sol@2x.png',
  'ARB': 'https://assets.coincap.io/assets/icons/arb@2x.png',
  'BAT': 'https://assets.coincap.io/assets/icons/bat@2x.png',
  'CRO': 'https://assets.coincap.io/assets/icons/cro@2x.png',
  'FIL': 'https://assets.coincap.io/assets/icons/fil@2x.png',
  'LINK': 'https://assets.coincap.io/assets/icons/link@2x.png',
  'XRP': 'https://assets.coincap.io/assets/icons/xrp@2x.png',
  'AVAX': 'https://assets.coincap.io/assets/icons/avax@2x.png',
  'DOGE': 'https://assets.coincap.io/assets/icons/doge@2x.png',
  'ADA': 'https://assets.coincap.io/assets/icons/ada@2x.png',
  'MATIC': 'https://assets.coincap.io/assets/icons/matic@2x.png',
  'POL': 'https://assets.coincap.io/assets/icons/pol@2x.png',
  'DOT': 'https://assets.coincap.io/assets/icons/dot@2x.png',
  'BNB': 'https://assets.coincap.io/assets/icons/bnb@2x.png',
  'NEAR': 'https://assets.coincap.io/assets/icons/near@2x.png',
  'OP': 'https://assets.coincap.io/assets/icons/op@2x.png',
  'SUI': 'https://assets.coincap.io/assets/icons/sui@2x.png',
  'APT': 'https://assets.coincap.io/assets/icons/apt@2x.png',
  'INJ': 'https://assets.coincap.io/assets/icons/inj@2x.png',
  'TIA': 'https://assets.coincap.io/assets/icons/tia@2x.png',
  'ATOM': 'https://assets.coincap.io/assets/icons/atom@2x.png',
  'LTC': 'https://assets.coincap.io/assets/icons/ltc@2x.png',
  'UNI': 'https://assets.coincap.io/assets/icons/uni@2x.png',
  'RENDER': 'https://assets.coincap.io/assets/icons/render@2x.png',
  'RNDR': 'https://assets.coincap.io/assets/icons/rndr@2x.png',
  'PEPE': 'https://assets.coincap.io/assets/icons/pepe@2x.png',
  'SHIB': 'https://assets.coincap.io/assets/icons/shib@2x.png',
  'USDT': 'https://assets.coincap.io/assets/icons/usdt@2x.png',
  'USDC': 'https://assets.coincap.io/assets/icons/usdc@2x.png',
  'DAI': 'https://assets.coincap.io/assets/icons/dai@2x.png',
};

// Gera cores harmônicas para o badge caso não encontre a imagem
function getFallbackColors(symbol: string): { bg: string; text: string } {
  let hash = 0;
  for (let i = 0; i < symbol.length; i++) {
    hash = symbol.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hues = [210, 160, 280, 35, 15, 330, 190, 260];
  const hue = hues[Math.abs(hash) % hues.length];
  return {
    bg: `hsl(${hue}, 65%, 28%)`,
    text: '#ffffff',
  };
}

export default function CryptoTokenIcon({
  ticker,
  size = 20,
  className = '',
  title
}: CryptoTokenIconProps) {
  const cleanSymbol = extractCleanSymbol(ticker);
  const [sourceIdx, setSourceIdx] = useState(0);

  useEffect(() => {
    setSourceIdx(0);
  }, [cleanSymbol]);

  // Cascata de fontes de alta resolução
  const sources = [
    CURATED_LOGOS[cleanSymbol] || `https://assets.coincap.io/assets/icons/${cleanSymbol.toLowerCase()}@2x.png`,
    `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/${cleanSymbol.toLowerCase()}.png`,
  ];

  const currentSrc = sources[sourceIdx];
  const isFailed = sourceIdx >= sources.length;
  const fallback = getFallbackColors(cleanSymbol);

  if (!cleanSymbol) return null;

  return (
    <div
      title={title || cleanSymbol}
      style={{ width: `${size}px`, height: `${size}px` }}
      className={`rounded-full shrink-0 inline-flex items-center justify-center overflow-hidden bg-[var(--bg-surface-subtle)] shadow-xs border border-[var(--border-color)] ${className}`}
    >
      {!isFailed ? (
        <img
          key={`${cleanSymbol}-${sourceIdx}`}
          src={currentSrc}
          alt={cleanSymbol}
          width={size}
          height={size}
          loading="lazy"
          className="w-full h-full object-cover rounded-full"
          onError={() => setSourceIdx(prev => prev + 1)}
        />
      ) : (
        <div
          style={{ backgroundColor: fallback.bg, color: fallback.text }}
          className="w-full h-full flex items-center justify-center font-bold text-[9px] uppercase tracking-tighter"
        >
          {cleanSymbol.slice(0, 3)}
        </div>
      )}
    </div>
  );
}
