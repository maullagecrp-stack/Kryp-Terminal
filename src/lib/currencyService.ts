const USD_BRL_CACHE_KEY = '@kryp-terminal:usd-brl-cache';

export interface UsdBrlQuote {
  rate: number;
  source: string;
  updatedAt: string;
}

export function getCachedUsdBrlRate(): UsdBrlQuote {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(USD_BRL_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UsdBrlQuote;
        if (parsed && typeof parsed.rate === 'number' && parsed.rate > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignora cache corrompido
    }
  }
  return { rate: 5.75, source: 'Referência USD/BRL', updatedAt: new Date().toISOString() };
}

export async function fetchUsdBrlQuote(): Promise<UsdBrlQuote> {
  // 1. Consulta o endpoint próprio do backend Express
  try {
    const res = await fetch('/api/market/usd-brl', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const data = (await res.json()) as UsdBrlQuote;
      if (data && typeof data.rate === 'number' && data.rate > 0) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(USD_BRL_CACHE_KEY, JSON.stringify(data));
        }
        return data;
      }
    }
  } catch {
    // Fallback direto caso offline do backend
  }

  // 2. Fallback direto Binance Vision USDTBRL
  try {
    const res = await fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTBRL', {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const json = (await res.json()) as { price?: string };
      const rate = parseFloat(String(json?.price || ''));
      if (!isNaN(rate) && rate > 0) {
        const quote: UsdBrlQuote = {
          rate: Number(rate.toFixed(4)),
          source: 'Binance Vision USDT/BRL',
          updatedAt: new Date().toISOString(),
        };
        if (typeof window !== 'undefined') {
          localStorage.setItem(USD_BRL_CACHE_KEY, JSON.stringify(quote));
        }
        return quote;
      }
    }
  } catch {
    // Mantém cache
  }

  return getCachedUsdBrlRate();
}
