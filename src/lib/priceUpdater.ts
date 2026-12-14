import { CoinPrice } from '../types';

/**
 * Serviço de busca e atualização de Preços e Variações 24h em Tempo Real (Live Market Tickers)
 * Consulta os tickers oficiais da Binance Vision Data API, Bitget Spot e Coinbase.
 */
export async function fetchLiveCoinPrices(
  currentPrices: CoinPrice[],
  extraTickers: string[] = []
): Promise<{
  updatedPrices: CoinPrice[];
  source: string;
  updatedCount: number;
}> {
  const updatedMap = new Map<string, { price: number; change24h: number; name?: string }>();
  let source = 'Binance Vision API';

  // 1. Tentar Binance Vision Public Ticker 24hr (via proxy próprio ou direto)
  try {
    let res = await fetch('/api/proxy/binance-vision/api/v3/ticker/24hr', {
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(4500)
    }).catch(() => null);
    if (!res || !res.ok) {
      res = await fetch('https://data-api.binance.vision/api/v3/ticker/24hr', {
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(4500)
      });
    }

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        data.forEach((item: any) => {
          const sym = String(item.symbol || '').toUpperCase();
          if (sym.endsWith('USDT')) {
            const ticker = sym.replace(/USDT$/, '');
            const lastPrice = parseFloat(item.lastPrice);
            const priceChangePercent = parseFloat(item.priceChangePercent);
            if (!isNaN(lastPrice) && lastPrice > 0) {
              updatedMap.set(ticker, {
                price: lastPrice,
                change24h: !isNaN(priceChangePercent) ? Number(priceChangePercent.toFixed(2)) : 0
              });
            }
          }
        });
      }
    }
  } catch (err) {
    console.debug('Falha no Binance Vision, tentando Bitget...', err);
  }

  // 2. Fallback Bitget Spot API para complementar ou caso a Binance falhe
  if (updatedMap.size === 0) {
    try {
      const endpoints = [
        '/api/proxy/bitget/api/v2/spot/market/tickers',
        'https://api.bitget.com/api/v2/spot/market/tickers'
      ];

      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, {
            headers: { 'Accept': 'application/json' },
            signal: AbortSignal.timeout(4000)
          });
          if (res.ok) {
            const json = await res.json();
            if (json?.data && Array.isArray(json.data) && json.data.length > 0) {
              json.data.forEach((item: any) => {
                const sym = String(item.symbol || '').toUpperCase();
                if (sym.endsWith('USDT')) {
                  const ticker = sym.replace(/USDT$/, '');
                  const lastPr = parseFloat(item.lastPr);
                  const openPr = parseFloat(item.open);
                  if (!isNaN(lastPr) && lastPr > 0) {
                    let ch24 = 0;
                    if (!isNaN(openPr) && openPr > 0) {
                      ch24 = Number((((lastPr - openPr) / openPr) * 100).toFixed(2));
                    }
                    updatedMap.set(ticker, { price: lastPr, change24h: ch24 });
                  }
                }
              });
              source = 'Bitget Spot API';
              break;
            }
          }
        } catch {
          // Continua
        }
      }
    } catch (err) {
      console.debug('Falha Bitget:', err);
    }
  }

  // 3. Fallback pontual para moedas que ainda não foram encontradas (Coinbase Spot)
  const allNeededTickers = Array.from(
    new Set([
      ...currentPrices.map(c => c.moeda.toUpperCase()),
      ...extraTickers.map(t => t.toUpperCase())
    ])
  ).filter(t => !['USDT', 'USDC', 'USD', 'BRL'].includes(t));

  const missingTickers = allNeededTickers.filter(t => !updatedMap.has(t));
  if (missingTickers.length > 0 && missingTickers.length < 15) {
    try {
      await Promise.allSettled(
        missingTickers.map(async t => {
          try {
            const res = await fetch(`https://api.coinbase.com/v2/prices/${t}-USD/spot`, {
              signal: AbortSignal.timeout(3000)
            });
            if (res.ok) {
              const j = await res.json();
              const p = parseFloat(j?.data?.amount);
              if (!isNaN(p) && p > 0) {
                updatedMap.set(t, { price: p, change24h: 0 });
              }
            }
          } catch {
            // Ignora erro individual
          }
        })
      );
    } catch {
      // Ignora erro geral
    }
  }

  // Prepara lista consolidada de preços
  const existingMap = new Map<string, CoinPrice>();
  currentPrices.forEach(c => existingMap.set(c.moeda.toUpperCase(), c));

  let updatedCount = 0;

  // Atualiza moedas existentes
  const updatedPrices = currentPrices.map(coin => {
    const sym = coin.moeda.toUpperCase();
    const live = updatedMap.get(sym);
    if (live && live.price > 0) {
      updatedCount++;
      return {
        ...coin,
        current_price: live.price,
        change_24h: live.change24h !== undefined ? live.change24h : coin.change_24h
      };
    }
    return coin;
  });

  // Insere moedas extras do portfólio que não estavam na lista inicial
  extraTickers.forEach(rawT => {
    const sym = rawT.trim().toUpperCase();
    if (!sym || sym === 'USDT' || sym === 'USDC' || sym === 'USD') return;
    if (!updatedPrices.some(c => c.moeda.toUpperCase() === sym)) {
      const live = updatedMap.get(sym);
      if (live && live.price > 0) {
        updatedCount++;
        updatedPrices.push({
          moeda: sym,
          name: sym,
          current_price: live.price,
          change_24h: live.change24h || 0
        });
      }
    }
  });

  return {
    updatedPrices,
    source,
    updatedCount
  };
}
