export type StreamTransportStatus = 'ws' | 'rest' | 'connecting';

export interface MiniTickerUpdate {
  symbol: string; // Ex: BTC
  price: number;
  change24h: number;
}

interface SubscribeOptions {
  tickers: string[];
  onTickBatch: (updates: MiniTickerUpdate[], usdBrlRate?: number) => void;
  onStatusChange: (status: StreamTransportStatus) => void;
}

const EXCLUDED_STABLES = new Set(['USDT', 'USDC', 'USD', 'DAI', 'BRL']);

/**
 * Conecta ao WebSocket público da Binance (stream combinado de @miniTicker)
 * para atualizar cotações em tempo real com throttling e reconexão automática.
 */
export function subscribeLivePriceStream({
  tickers,
  onTickBatch,
  onStatusChange,
}: SubscribeOptions): () => void {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    onStatusChange('rest');
    return () => {};
  }

  const normalized = Array.from(
    new Set(
      tickers
        .map((t) => t.trim().toUpperCase())
        .filter((t) => Boolean(t) && !EXCLUDED_STABLES.has(t) && /^[A-Z0-9]{2,12}$/.test(t))
    )
  ).slice(0, 35);

  const streamNames = normalized.map((sym) => `${sym.toLowerCase()}usdt@miniTicker`);
  streamNames.push('usdtbrl@miniTicker');

  const url = `wss://stream.binance.com:9443/stream?streams=${streamNames.join('/')}`;

  let ws: WebSocket | null = null;
  let closedByCaller = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let flushTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectAttempt = 0;

  const pendingUpdates = new Map<string, MiniTickerUpdate>();
  let pendingUsdBrl: number | undefined;

  const flushBatch = () => {
    if (pendingUpdates.size === 0 && pendingUsdBrl === undefined) return;
    const batch = Array.from(pendingUpdates.values());
    const brl = pendingUsdBrl;
    pendingUpdates.clear();
    pendingUsdBrl = undefined;
    onTickBatch(batch, brl);
  };

  flushTimer = setInterval(flushBatch, 1000);

  const connect = () => {
    if (closedByCaller) return;
    onStatusChange('connecting');

    try {
      ws = new WebSocket(url);
    } catch {
      onStatusChange('rest');
      return;
    }

    ws.onopen = () => {
      if (closedByCaller) {
        ws?.close();
        return;
      }
      reconnectAttempt = 0;
      onStatusChange('ws');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data || ''));
        const payload = msg?.data || msg;
        const pair = String(payload?.s || '').toUpperCase();
        const closePrice = parseFloat(String(payload?.c || ''));
        const openPrice = parseFloat(String(payload?.o || ''));

        if (!pair || !Number.isFinite(closePrice) || closePrice <= 0) return;

        if (pair === 'USDTBRL') {
          pendingUsdBrl = Number(closePrice.toFixed(4));
          return;
        }

        if (pair.endsWith('USDT')) {
          const symbol = pair.slice(0, -4);
          const change24h =
            Number.isFinite(openPrice) && openPrice > 0
              ? Number((((closePrice - openPrice) / openPrice) * 100).toFixed(2))
              : 0;
          pendingUpdates.set(symbol, {
            symbol,
            price: closePrice,
            change24h,
          });
        }
      } catch {
        // Ignora frame inválido
      }
    };

    ws.onerror = () => {
      onStatusChange('rest');
    };

    ws.onclose = () => {
      if (closedByCaller) return;
      onStatusChange('rest');
      reconnectAttempt += 1;
      const delayMs = Math.min(30_000, 2000 * Math.pow(2, Math.min(reconnectAttempt - 1, 4)));
      reconnectTimer = setTimeout(connect, delayMs);
    };
  };

  connect();

  return () => {
    closedByCaller = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (flushTimer) clearInterval(flushTimer);
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        // Ignora erro no fechamento
      }
    }
  };
}
