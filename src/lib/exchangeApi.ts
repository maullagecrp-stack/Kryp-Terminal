import {
  Instituicao,
  FetchedExchangeTrade,
  FetchedExchangeBalance,
  ExchangeAccountCategory,
} from '../types';

export type SupportedExchangeKey =
  | 'bitget'
  | 'gate'
  | 'okx'
  | 'mexc'
  | 'kucoin'
  | 'bingx'
  | 'binance_us'
  | 'binance'
  | 'bybit'
  | 'quantfury'
  | 'unknown';

export interface ExchangeProfile {
  key: SupportedExchangeKey;
  label: string;
  apiVersion: string;
  apiSupported: boolean;
  requiresPassphrase: boolean;
  supportsDemo: boolean;
  diagnosticId?: string;
  supportedBalanceCategories: ExchangeAccountCategory[];
  supportedTradeCategories: ExchangeAccountCategory[];
  recommendedPermissions: string;
  demoHint?: string;
}

export const EXCHANGE_PROFILES: Record<SupportedExchangeKey, ExchangeProfile> = {
  bitget: {
    key: 'bitget',
    label: 'Bitget',
    apiVersion: 'v2',
    apiSupported: true,
    requiresPassphrase: true,
    supportsDemo: true,
    diagnosticId: 'bitget',
    supportedBalanceCategories: ['spot', 'futures', 'funding', 'earn'],
    supportedTradeCategories: ['spot', 'futures'],
    recommendedPermissions: 'Somente Leitura em Spot, Futuros, Financiamento e Earn.',
    demoHint: 'No modo Testnet, use uma chave criada especificamente no modo Demo da Bitget.',
  },
  gate: {
    key: 'gate',
    label: 'Gate.io',
    apiVersion: 'v4',
    apiSupported: true,
    requiresPassphrase: false,
    supportsDemo: true,
    diagnosticId: 'gate',
    supportedBalanceCategories: ['spot', 'futures', 'earn'],
    supportedTradeCategories: ['spot', 'futures'],
    recommendedPermissions: 'Chave API v4 com permissão Read Only em Spot, Futuros Perpétuos e Wallet.',
    demoHint: 'No modo Testnet, usa o servidor de testes da Gate.io (api-testnet.gateapi.io).',
  },
  okx: {
    key: 'okx',
    label: 'OKX',
    apiVersion: 'v5',
    apiSupported: true,
    requiresPassphrase: true,
    supportsDemo: true,
    diagnosticId: 'okx',
    supportedBalanceCategories: ['spot', 'futures', 'funding'],
    supportedTradeCategories: ['spot', 'futures'],
    recommendedPermissions: 'Permissão apenas Read (Leitura). Passphrase obrigatória.',
    demoHint: 'No modo Testnet, use uma chave criada dentro do modo Demo Trading da OKX.',
  },
  mexc: {
    key: 'mexc',
    label: 'MEXC',
    apiVersion: 'v3',
    apiSupported: true,
    requiresPassphrase: false,
    supportsDemo: false,
    diagnosticId: 'mexc',
    supportedBalanceCategories: ['spot', 'futures', 'funding', 'earn', 'bots'],
    supportedTradeCategories: ['spot'],
    recommendedPermissions: 'Permissão de leitura de conta Spot (e Futuros/Earn/Fiat se tiver saldo nessas carteiras). Compatível com chaves OpenAPI padrão e chaves "mexc-cli" (API usage).',
    demoHint: 'A MEXC não possui servidor Spot Testnet separado; use uma chave Mainnet.',
  },
  kucoin: {
    key: 'kucoin',
    label: 'KuCoin',
    apiVersion: 'v2',
    apiSupported: true,
    requiresPassphrase: true,
    supportsDemo: false,
    diagnosticId: 'kucoin',
    supportedBalanceCategories: ['spot', 'funding'],
    supportedTradeCategories: ['spot'],
    recommendedPermissions: 'Permissão General (Leitura). Passphrase obrigatória.',
  },
  bingx: {
    key: 'bingx',
    label: 'BingX',
    apiVersion: 'v1/v2',
    apiSupported: true,
    requiresPassphrase: false,
    supportsDemo: false,
    diagnosticId: 'bingx',
    supportedBalanceCategories: ['spot', 'futures'],
    supportedTradeCategories: ['spot', 'futures'],
    recommendedPermissions: 'Permissão apenas de Leitura (Spot e Perpétuos).',
  },
  binance: {
    key: 'binance',
    label: 'Binance',
    apiVersion: 'v3 / fapi v2',
    apiSupported: true,
    requiresPassphrase: false,
    supportsDemo: true,
    diagnosticId: 'binance',
    supportedBalanceCategories: ['spot', 'futures', 'funding', 'earn'],
    supportedTradeCategories: ['spot', 'futures'],
    recommendedPermissions: 'Apenas "Ativar Leitura" (Enable Reading).',
    demoHint: 'Testnet usa testnet.binance.vision (Spot) e testnet.binancefuture.com (Futuros).',
  },
  binance_us: {
    key: 'binance_us',
    label: 'Binance.US',
    apiVersion: 'v3',
    apiSupported: true,
    requiresPassphrase: false,
    supportsDemo: false,
    diagnosticId: 'binance_us',
    supportedBalanceCategories: ['spot'],
    supportedTradeCategories: ['spot'],
    recommendedPermissions: 'Apenas "Enable Reading" (Leitura Spot).',
  },
  bybit: {
    key: 'bybit',
    label: 'Bybit',
    apiVersion: 'v5',
    apiSupported: true,
    requiresPassphrase: false,
    supportsDemo: true,
    diagnosticId: 'bybit',
    supportedBalanceCategories: ['spot', 'futures', 'funding'],
    supportedTradeCategories: ['spot', 'futures'],
    recommendedPermissions: 'System-generated API Key com Read-Only (Unified Trading, Spot, Contract, Assets).',
  },
  quantfury: {
    key: 'quantfury',
    label: 'Quantfury',
    apiVersion: 'PDF',
    apiSupported: false,
    requiresPassphrase: false,
    supportsDemo: false,
    supportedBalanceCategories: [],
    supportedTradeCategories: [],
    recommendedPermissions: 'A Quantfury não disponibiliza API REST pública. Use o botão "Importar PDF".',
  },
  unknown: {
    key: 'unknown',
    label: 'Outra instituição',
    apiVersion: '-',
    apiSupported: false,
    requiresPassphrase: false,
    supportsDemo: false,
    supportedBalanceCategories: [],
    supportedTradeCategories: [],
    recommendedPermissions: 'Corretora sem integração automática de API. Utilize importação CSV ou registro manual.',
  },
};

export function detectExchangeKey(name?: string): SupportedExchangeKey {
  const n = (name || '').toLowerCase().trim();
  if (!n) return 'unknown';
  if (n.includes('bitget')) return 'bitget';
  if (n.includes('gate.io') || n.includes('gateio') || n === 'gate' || n.startsWith('gate ')) return 'gate';
  if (n.includes('okx') || n.includes('okex')) return 'okx';
  if (n.includes('mexc')) return 'mexc';
  if (n.includes('kucoin') || n.includes('ku coin')) return 'kucoin';
  if (n.includes('bingx') || n.includes('bing x')) return 'bingx';
  if (n.includes('binance.us') || n.includes('binance us') || n.includes('binanceus')) return 'binance_us';
  if (n.includes('binance')) return 'binance';
  if (n.includes('bybit')) return 'bybit';
  if (n.includes('quantfury')) return 'quantfury';
  return 'unknown';
}

export function getExchangeProfile(name?: string): ExchangeProfile {
  return EXCHANGE_PROFILES[detectExchangeKey(name)];
}

/**
 * Remove espaços nas pontas e caracteres invisíveis comuns ao copiar/colar chaves.
 */
export function cleanCredential(value?: string | null): string {
  if (!value || typeof value !== 'string') return '';
  return value.replace(/[\u200B-\u200D\uFEFF\u00A0\r\n\t]/g, '').trim();
}

/**
 * Sanitiza API Key / API Secret removendo também espaços internos acidentais e aspas envolventes.
 */
export function cleanApiToken(value?: string | null): string {
  const base = cleanCredential(value).replace(/\s+/g, '');
  if ((base.startsWith('"') && base.endsWith('"')) || (base.startsWith("'") && base.endsWith("'"))) {
    return base.slice(1, -1).trim();
  }
  return base;
}

const getSubtle = (): SubtleCrypto => {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!c?.subtle) {
    throw new Error('Web Crypto API indisponível neste navegador.');
  }
  return c.subtle;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') return btoa(binary);
  return Buffer.from(bytes).toString('base64');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateHmacSha256Base64(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const subtle = getSubtle();
  const key = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await subtle.sign('HMAC', key, enc.encode(payload));
  return bytesToBase64(new Uint8Array(sig));
}

export async function generateHmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const subtle = getSubtle();
  const key = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await subtle.sign('HMAC', key, enc.encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

export async function generateHmacSha512Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const subtle = getSubtle();
  const key = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const sig = await subtle.sign('HMAC', key, enc.encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

export async function generateSha256Hex(payload: string): Promise<string> {
  const enc = new TextEncoder();
  const subtle = getSubtle();
  const digest = await subtle.digest('SHA-256', enc.encode(payload));
  return bytesToHex(new Uint8Array(digest));
}

export async function generateSha512Hex(payload: string): Promise<string> {
  const enc = new TextEncoder();
  const subtle = getSubtle();
  const digest = await subtle.digest('SHA-512', enc.encode(payload));
  return bytesToHex(new Uint8Array(digest));
}

// ─── DIAGNÓSTICO DE REDE DO SERVIDOR ───

export interface ExchangeDiagnosticEntry {
  id: string;
  label: string;
  supported: boolean;
  status: 'ok' | 'geo_blocked' | 'timeout' | 'error';
  httpStatus: number;
  latencyMs: number;
  note?: string;
}

export interface ExchangeDiagnosticsResponse {
  checkedAt: string;
  serverTimeMs: number;
  outboundIp: string | null;
  country: string | null;
  region: string | null;
  exchanges: ExchangeDiagnosticEntry[];
}

let cachedDiagnostics: ExchangeDiagnosticsResponse | null = null;

export async function fetchExchangeDiagnostics(refresh = false): Promise<ExchangeDiagnosticsResponse | null> {
  try {
    const url = refresh ? '/api/exchange/diagnostics?refresh=1' : '/api/exchange/diagnostics';
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return cachedDiagnostics;
    const data = (await res.json()) as ExchangeDiagnosticsResponse;
    if (data && Array.isArray(data.exchanges)) {
      cachedDiagnostics = data;
      return data;
    }
  } catch {
    // Mantém último cache se houver
  }
  return cachedDiagnostics;
}

function getCachedOutboundIpLabel(): string {
  if (!cachedDiagnostics?.outboundIp) return '';
  const loc = cachedDiagnostics.country ? ` (${cachedDiagnostics.country})` : '';
  return `${cachedDiagnostics.outboundIp}${loc}`;
}

// ─── SINCRONIZAÇÃO DE RELÓGIO COM AS CORRETORAS ───

const serverTimeOffsets = new Map<string, number>();

async function getSyncedTimestampMs(
  cacheKey: string,
  proxyTimeUrl: string,
  extractServerMs: (json: any) => number,
  forceRefresh = false
): Promise<number> {
  if (!forceRefresh && serverTimeOffsets.has(cacheKey)) {
    return Date.now() + (serverTimeOffsets.get(cacheKey) || 0);
  }
  try {
    const started = Date.now();
    const res = await fetch(proxyTimeUrl, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      const serverMs = extractServerMs(json);
      if (Number.isFinite(serverMs) && serverMs > 1_000_000_000_000) {
        const midpoint = Math.round(started + (Date.now() - started) / 2);
        const offset = serverMs - midpoint;
        serverTimeOffsets.set(cacheKey, offset);
        return Date.now() + offset;
      }
    }
  } catch {
    // Mantém offset 0 em caso de falha
  }
  return Date.now();
}

export function invalidateServerTimeOffset(cacheKey?: string): void {
  if (cacheKey) {
    serverTimeOffsets.delete(cacheKey);
  } else {
    serverTimeOffsets.clear();
  }
}

// ─── PROXY AUTHENTICATED FETCH (SEM FALLBACK DIRETO QUE MASCARA ERROS) ───

interface ProxyResponse {
  ok: boolean;
  status: number;
  data: any;
  rawText: string;
  error: string;
  isTimeout: boolean;
  isGeoBlocked: boolean;
}

function detectGeoBlocked(status: number, rawText: string, data: any): boolean {
  if (status === 451) return true;
  const combined = `${rawText} ${data?.msg || ''} ${data?.message || ''}`.toLowerCase();
  if (status === 403) {
    return (
      combined.includes('cloudfront') ||
      combined.includes('block access from your country') ||
      combined.includes('restricted location') ||
      combined.includes('eligibility') ||
      combined.includes('access denied from your region')
    );
  }
  return (
    combined.includes('service unavailable from a restricted location') ||
    combined.includes('cloudfront distribution is configured to block access from your country')
  );
}

async function fetchViaProxy(proxyUrl: string, options: RequestInit = {}): Promise<ProxyResponse> {
  try {
    const res = await fetch(proxyUrl, {
      ...options,
      signal: AbortSignal.timeout(18000),
    });
    const rawText = await res.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }
    const isGeoBlocked = detectGeoBlocked(res.status, rawText, data);
    if (res.ok) {
      return { ok: true, status: res.status, data, rawText, error: '', isTimeout: false, isGeoBlocked };
    }
    const errMsg =
      data?.msg ||
      data?.message ||
      data?.retMsg ||
      data?.error ||
      (isGeoBlocked ? `Bloqueio regional (HTTP ${res.status})` : `HTTP ${res.status}`);
    return {
      ok: false,
      status: res.status,
      data,
      rawText,
      error: String(errMsg),
      isTimeout: res.status === 504,
      isGeoBlocked,
    };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === 'TimeoutError' || err.name === 'AbortError' || err.message.toLowerCase().includes('timeout'));
    return {
      ok: false,
      status: 0,
      data: null,
      rawText: '',
      error: isTimeout
        ? 'Tempo limite esgotado ao aguardar resposta da corretora (18s).'
        : 'Não foi possível alcançar o servidor proxy local. Tente novamente em instantes.',
      isTimeout,
      isGeoBlocked: false,
    };
  }
}

// ─── COTAÇÕES EM TEMPO REAL (SEM PREÇOS FICTÍCIOS ANTIGOS) ───

const STABLECOINS = new Set([
  'USDT',
  'USDC',
  'FDUSD',
  'BUSD',
  'DAI',
  'TUSD',
  'USDE',
  'PYUSD',
  'USD',
  'USD1',
  'USDD',
  'RLUSD',
  'EURC',
]);

function isStablecoin(symbol: string): boolean {
  const s = symbol.toUpperCase().trim();
  return STABLECOINS.has(s) && s !== 'EURC';
}

export async function fetchCurrentPrices(preferredExchange?: SupportedExchangeKey): Promise<Record<string, number>> {
  const prices: Record<string, number> = {
    USDT: 1,
    USDC: 1,
    FDUSD: 1,
    BUSD: 1,
    DAI: 1,
    TUSD: 1,
    USDE: 1,
    PYUSD: 1,
    USD: 1,
    USD1: 1,
    USDD: 1,
    RLUSD: 1,
  };

  const preferredSet = new Set<string>();
  const applyPairPrice = (base: string, quote: string, rawPrice: unknown, isPreferred = false) => {
    const p = parseFloat(String(rawPrice ?? ''));
    if (!Number.isFinite(p) || p <= 0) return;
    const b = base.toUpperCase().trim();
    const q = quote.toUpperCase().trim();
    if (!b || !q) return;
    if (isStablecoin(b)) {
      // Pares inversos (ex: USDTBRL, USDTEUR) -> preço de 1 unidade da moeda fiat em USD
      if ((b === 'USDT' || b === 'USDC' || b === 'USD') && !isStablecoin(q)) {
        if (isPreferred || (!preferredSet.has(q) && (!prices[q] || b === 'USDT'))) {
          prices[q] = 1 / p;
          if (isPreferred) preferredSet.add(q);
        }
      }
      return;
    }
    if (q === 'USDT' || q === 'USDC' || q === 'USD' || q === 'FDUSD') {
      if (isPreferred || (!preferredSet.has(b) && (!prices[b] || q === 'USDT'))) {
        prices[b] = p;
        if (isPreferred) preferredSet.add(b);
      }
    }
  };

  const jobs: Array<Promise<void>> = [
    // Fonte global rápida e não bloqueada
    fetch('/api/proxy/binance-vision/api/v3/ticker/price', { signal: AbortSignal.timeout(4500) })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!Array.isArray(data)) return;
        for (const item of data) {
          const sym = String(item?.symbol || '');
          if (sym.endsWith('USDT')) applyPairPrice(sym.slice(0, -4), 'USDT', item.price);
          else if (sym.startsWith('USDT')) applyPairPrice('USDT', sym.slice(4), item.price);
          else if (sym.endsWith('USDC')) applyPairPrice(sym.slice(0, -4), 'USDC', item.price);
          else if (sym.startsWith('USDC')) applyPairPrice('USDC', sym.slice(4), item.price);
        }
      })
      .catch(() => {}),
  ];

  if (preferredExchange === 'bitget') {
    jobs.push(
      fetch('/api/proxy/bitget/api/v2/spot/market/tickers', { signal: AbortSignal.timeout(4500) })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          const list = Array.isArray(json?.data) ? json.data : [];
          for (const item of list) {
            const sym = String(item?.symbol || '');
            if (sym.endsWith('USDT')) applyPairPrice(sym.slice(0, -4), 'USDT', item.lastPr);
            else if (sym.endsWith('USDC')) applyPairPrice(sym.slice(0, -4), 'USDC', item.lastPr);
          }
        })
        .catch(() => {})
    );
  } else if (preferredExchange === 'gate') {
    jobs.push(
      fetch('/api/proxy/gate/api/v4/spot/tickers', { signal: AbortSignal.timeout(5000) })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list)) return;
          for (const item of list) {
            const pair = String(item?.currency_pair || '');
            const [base, quote] = pair.split('_');
            if (base && quote) applyPairPrice(base, quote, item.last);
          }
        })
        .catch(() => {})
    );
  } else if (preferredExchange === 'okx') {
    jobs.push(
      fetch('/api/proxy/okx/api/v5/market/tickers?instType=SPOT', { signal: AbortSignal.timeout(4500) })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          const list = Array.isArray(json?.data) ? json.data : [];
          for (const item of list) {
            const [base, quote] = String(item?.instId || '').split('-');
            if (base && quote) applyPairPrice(base, quote, item.last);
          }
        })
        .catch(() => {})
    );
  } else if (preferredExchange === 'mexc') {
    jobs.push(
      fetch('/api/proxy/mexc/api/v3/ticker/price', { signal: AbortSignal.timeout(4500) })
        .then((r) => (r.ok ? r.json() : null))
        .then((list) => {
          if (!Array.isArray(list)) return;
          for (const item of list) {
            const sym = String(item?.symbol || '');
            if (sym.endsWith('USDT')) applyPairPrice(sym.slice(0, -4), 'USDT', item.price, true);
            else if (sym.startsWith('USDT')) applyPairPrice('USDT', sym.slice(4), item.price, true);
            else if (sym.endsWith('USDC')) applyPairPrice(sym.slice(0, -4), 'USDC', item.price, true);
            else if (sym.startsWith('USDC')) applyPairPrice('USDC', sym.slice(4), item.price, true);
          }
        })
        .catch(() => {})
    );
  } else if (preferredExchange === 'kucoin') {
    jobs.push(
      fetch('/api/proxy/kucoin/api/v1/market/allTickers', { signal: AbortSignal.timeout(5000) })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          const list = Array.isArray(json?.data?.ticker) ? json.data.ticker : [];
          for (const item of list) {
            const [base, quote] = String(item?.symbol || '').split('-');
            if (base && quote) applyPairPrice(base, quote, item.last);
          }
        })
        .catch(() => {})
    );
  }

  await Promise.all(jobs);
  return prices;
}

// ─── TRADUTORES DE ERRO ───

interface ParsedExchangeError {
  title: string;
  detail: string;
  solution: string;
  isIpError?: boolean;
  isTimestampError?: boolean;
  isGeoBlocked?: boolean;
  isPermissionError?: boolean;
}

function buildGeoBlockError(exchangeLabel: string, httpStatus: number): ParsedExchangeError {
  const ipLabel = getCachedOutboundIpLabel();
  const ipSuffix = ipLabel ? ` (${ipLabel})` : '';
  return {
    title: `Bloqueio regional na ${exchangeLabel} (HTTP ${httpStatus})`,
    detail: `O servidor em nuvem onde o app está rodando agora${ipSuffix} está em uma região restringida pela ${exchangeLabel}. Suas chaves podem estar perfeitamente corretas.`,
    solution:
      exchangeLabel === 'Binance'
        ? 'A Binance Global bloqueia requisições vindas de IPs dos EUA. Para trazer seus dados reais agora, importe o CSV/extrato na aba Dados & Backup ou execute o app localmente no seu computador. (Se sua conta for Binance.US, renomeie a instituição para "Binance.US"; para Futuros de teste, selecione Testnet.)'
        : `A ${exchangeLabel} bloqueia conexões originadas de IPs dos EUA neste servidor em nuvem. Para importar seus dados reais, use importação CSV/registro manual ou rode o app localmente fora dos EUA.`,
    isGeoBlocked: true,
  };
}

export function parseBitgetError(code: string | number, msg?: string): ParsedExchangeError {
  const c = String(code);
  const ipLabel = getCachedOutboundIpLabel();
  const ipHint = ipLabel ? ` O IP atual de saída do servidor é ${ipLabel}.` : '';
  switch (c) {
    case '40005':
      return {
        title: 'Timestamp expirado (40005)',
        detail: 'A diferença de horário da requisição ultrapassou o limite aceito pela Bitget.',
        solution: 'Sincronizamos automaticamente com o relógio oficial da Bitget. Tente novamente.',
        isTimestampError: true,
      };
    case '40006':
    case '40014':
    case '40037':
      return {
        title: `API Key inválida ou não encontrada (${c})`,
        detail: msg || 'A Bitget não reconheceu a ACCESS-KEY informada.',
        solution:
          'Confira se a API Key foi copiada por completo sem espaços extras e se o ambiente (Mainnet vs Testnet/Demo) corresponde ao modo onde a chave foi criada. Chaves recém-criadas podem levar até 30 segundos para propagar.',
      };
    case '40012':
    case '40017':
      return {
        title: `API Key ou Passphrase incorreta (${c})`,
        detail: msg || 'A Passphrase (senha da API) não confere com a chave.',
        solution:
          'Informe a Passphrase criada junto com a chave de API — e NÃO a senha de login da sua conta Bitget. Confira também se está usando Mainnet (chave real) ou Testnet (chave criada no modo Demo).',
      };
    case '40015':
      return {
        title: 'Assinatura inválida / API Secret incorreto (40015)',
        detail: msg || 'A assinatura HMAC-SHA256 não conferiu com o API Secret.',
        solution:
          'O API Secret está incorreto ou incompleto (ou foi invertido com a API Key). Como o Secret só aparece uma vez na criação, gere uma nova chave somente leitura na Bitget se não tiver certeza.',
      };
    case '40018':
    case '40036':
      return {
        title: `IP não autorizado na Bitget (${c})`,
        detail: `${msg || 'A chave possui restrição de IP ativa e bloqueou este servidor.'}${ipHint}`,
        solution:
          'No gerenciamento de API da Bitget, adicione o IP de saída exibido no painel de diagnóstico acima ou deixe a chave sem restrição de IP (mantendo APENAS permissão de Leitura).',
        isIpError: true,
      };
    case '40019':
      return {
        title: 'Chave de API desativada ou expirada (40019)',
        detail: msg || 'A chave expirou ou foi suspensa na Bitget.',
        solution: 'Chaves sem restrição de IP na Bitget expiram após 90 dias. Crie uma nova chave somente leitura.',
      };
    case '40007':
    case '40072':
    case '40099':
      return {
        title: `Permissão insuficiente na API (${c})`,
        detail: msg || 'Esta chave não possui permissão de leitura para o módulo consultado.',
        solution: 'Edite a chave na Bitget e habilite "Leitura" para Spot, Futuros e Carteira/Financiamento.',
        isPermissionError: true,
      };
    default:
      return {
        title: `Erro Bitget (${c})`,
        detail: msg || 'A Bitget recusou a requisição.',
        solution: 'Revise API Key, API Secret, Passphrase, ambiente (Mainnet/Testnet) e permissões de leitura.',
      };
  }
}

function parseGateError(label: string, message?: string): ParsedExchangeError {
  const l = (label || '').toUpperCase();
  const ipLabel = getCachedOutboundIpLabel();
  const ipHint = ipLabel ? ` O IP atual de saída do servidor é ${ipLabel}.` : '';
  switch (l) {
    case 'INVALID_KEY':
    case 'MISSING_REQUIRED_HEADER':
      return {
        title: `API Key inválida na Gate.io (${l})`,
        detail: message || 'A chave informada não foi aceita pela API v4.',
        solution:
          'Certifique-se de criar uma chave "API v4" na Gate.io (não v2) e conferir se o ambiente Mainnet/Testnet está correto.',
      };
    case 'INVALID_SIGNATURE':
      return {
        title: 'Assinatura inválida na Gate.io',
        detail: message || 'A assinatura HMAC-SHA512 não conferiu com o API Secret.',
        solution: 'Verifique se o API Secret está completo, sem espaços extras e não foi invertido com a API Key.',
      };
    case 'REQUEST_EXPIRED':
      return {
        title: 'Timestamp expirado na Gate.io',
        detail: message || 'O relógio da requisição expirou.',
        solution: 'Tente novamente — o horário foi ressincronizado com o servidor da Gate.io.',
        isTimestampError: true,
      };
    case 'IP_FORBIDDEN':
      return {
        title: 'IP bloqueado na Gate.io',
        detail: `${message || 'A chave tem lista de IPs permitidos e recusou este servidor.'}${ipHint}`,
        solution:
          'Na Gate.io (API Management), adicione o IP de saída exibido acima ou use sem restrição de IP com permissão Read Only.',
        isIpError: true,
      };
    case 'FORBIDDEN':
      return {
        title: 'Permissão negada na Gate.io',
        detail: `${message || 'A chave não tem permissão para este recurso ou o IP não está autorizado.'}${ipHint}`,
        solution:
          'Ative permissão Read Only em Spot, Futures/Perpetual e Wallet na Gate.io, e verifique se há restrição de IP ativa.',
        isPermissionError: true,
        isIpError: (message || '').toLowerCase().includes('ip'),
      };
    case 'USER_NOT_FOUND':
      return {
        title: 'Conta de Futuros não localizada',
        detail: message || 'A subconta de Futuros USDT não está inicializada.',
        solution: 'Abra a aba de Futuros Perpétuos na Gate.io ao menos uma vez se quiser ler margem/posições.',
      };
    default:
      return {
        title: `Erro Gate.io${l ? ` (${l})` : ''}`,
        detail: message || 'A Gate.io recusou a requisição.',
        solution: 'Confira se a chave é API v4 com permissão Read Only e sem espaços extras.',
      };
  }
}

function parseOkxError(code: string, msg?: string): ParsedExchangeError {
  const ipLabel = getCachedOutboundIpLabel();
  const ipHint = ipLabel ? ` O IP atual de saída do servidor é ${ipLabel}.` : '';
  switch (code) {
    case '50101':
      return {
        title: 'Ambiente incompatível na OKX (50101)',
        detail: msg || 'A chave não pertence ao ambiente selecionado (Real vs Demo).',
        solution: 'Se for chave de simulação, selecione "Testnet". Se for chave real, selecione "Mainnet".',
      };
    case '50102':
      return {
        title: 'Timestamp expirado na OKX (50102)',
        detail: msg || 'Diferença de relógio com o servidor da OKX.',
        solution: 'Tente novamente para ressincronizar automaticamente.',
        isTimestampError: true,
      };
    case '50105':
      return {
        title: 'Passphrase incorreta na OKX (50105)',
        detail: msg || 'A senha da API (Passphrase) está incorreta.',
        solution: 'Informe a Passphrase criada junto com a API Key (não a senha de login da conta).',
      };
    case '50110':
      return {
        title: 'IP não autorizado na OKX (50110)',
        detail: `${msg || 'IP fora da whitelist da chave.'}${ipHint}`,
        solution: 'Adicione o IP de saída exibido acima na chave da OKX ou remova a restrição mantendo apenas Read.',
        isIpError: true,
      };
    case '50111':
      return {
        title: 'API Key inválida na OKX (50111)',
        detail: msg || 'OK-ACCESS-KEY inválida.',
        solution: 'Revise a API Key copiada da OKX.',
      };
    case '50113':
      return {
        title: 'Assinatura inválida na OKX (50113)',
        detail: msg || 'API Secret incorreto.',
        solution: 'Revise o API Secret ou gere uma nova chave somente leitura na OKX.',
      };
    case '50119':
    case '50120':
      return {
        title: `Permissão insuficiente na OKX (${code})`,
        detail: msg || 'A chave não tem permissão para esta consulta.',
        solution: 'Habilite a permissão "Read" (Leitura) nas configurações da chave na OKX.',
        isPermissionError: true,
      };
    default:
      return {
        title: `Erro OKX (${code})`,
        detail: msg || 'A OKX recusou a requisição.',
        solution: 'Revise API Key, Secret, Passphrase, ambiente e restrição de IP.',
      };
  }
}

function parseBinanceLikeError(exchangeLabel: string, code: number | string | undefined, msg?: string): ParsedExchangeError {
  const c = Number(code);
  const ipLabel = getCachedOutboundIpLabel();
  const ipHint = ipLabel ? ` O IP atual de saída do servidor é ${ipLabel}.` : '';
  if (c === -1021 || c === 700003 || c === 10073) {
    return {
      title: `Timestamp fora da janela (${c})`,
      detail: msg || 'Diferença de relógio com o servidor.',
      solution: 'Tente novamente — o relógio foi ressincronizado automaticamente.',
      isTimestampError: true,
    };
  }
  if (c === -1022 || c === 700002) {
    return {
      title: `Assinatura inválida (${c})`,
      detail: msg || 'API Secret incorreto.',
      solution: `Verifique se o API Secret da ${exchangeLabel} está completo e sem espaços extras.`,
    };
  }
  if (c === 700001) {
    return {
      title: `Formato de API Key inválido (${c})`,
      detail: msg || 'A MEXC recusou o formato ou estado da Access Key enviada.',
      solution:
        'Na MEXC, confira se a Access Key (começa com "mx0...") está no campo API Key e o Secret (32 caracteres) no campo API Secret, se a chave não expirou (chaves sem IP expiram em 90 dias), se possui permissão "Spot → Visualizar detalhes da conta" e se não foi excluída. Na dúvida, gere uma nova chave somente leitura na MEXC.',
    };
  }
  if (c === -2014 || c === 10072 || c === 400) {
    return {
      title: `API Key inválida (${c})`,
      detail: msg || 'Chave pública não reconhecida.',
      solution: `Confira se copiou a API Key correta da ${exchangeLabel} e se o ambiente (Mainnet/Testnet) bate.`,
    };
  }
  if (c === 700006 || c === 406) {
    return {
      title: `IP não autorizado na ${exchangeLabel} (${c})`,
      detail: `${msg || 'A chave possui restrição de IP e recusou este servidor.'}${ipHint}`,
      solution: `Na ${exchangeLabel}, adicione o IP de saída exibido acima na lista de IPs confiáveis da chave (ou remova a restrição mantendo apenas permissão de leitura).`,
      isIpError: true,
    };
  }
  if (c === -2015 || c === 700007) {
    return {
      title: `Chave, IP ou permissão recusada (${c})`,
      detail: `${msg || 'Acesso negado pela corretora.'}${ipHint}`,
      solution: `Na ${exchangeLabel}, confirme que "Enable Reading" / "Visualizar detalhes da conta" (Leitura) está ativo e verifique se há restrição de IP na chave.`,
      isIpError: true,
      isPermissionError: true,
    };
  }
  return {
    title: `Erro ${exchangeLabel}${code !== undefined ? ` (${code})` : ''}`,
    detail: msg || 'A corretora recusou a requisição.',
    solution: `Revise API Key, Secret, permissões de leitura e ambiente na ${exchangeLabel}.`,
  };
}

// ─── CONTRATOS DE RETORNO ───

export interface ConnectionTestResult {
  success: boolean;
  latencyMs: number;
  message: string;
  exchangeName: string;
  exchangeKey?: SupportedExchangeKey;
  permissions: string[];
  accountType?: string;
  errorDetail?: string;
  rawResponse?: any;
  guidanceSolution?: string;
  isGeoBlocked?: boolean;
  isIpError?: boolean;
  outboundIp?: string | null;
}

export interface FetchBalanceOptions {
  accountCategory: ExchangeAccountCategory;
  coinFilter?: string;
  hideSmallBalances?: boolean;
}

export interface FetchTradesOptions {
  accountCategory: ExchangeAccountCategory;
  timeframe: '7d' | '30d' | '90d' | 'all';
  coinFilter?: string;
}

export interface ExchangeFetchResult<T> {
  ok: boolean;
  items: T[];
  errors: string[];
  warnings: string[];
  checkedEndpoints: string[];
  exchangeKey: SupportedExchangeKey;
  fetchedAt: string;
  isGeoBlocked?: boolean;
  isIpError?: boolean;
  guidanceSolution?: string;
  hiddenSmallCount?: number;
}

export type FetchExchangeBalancesResult = ExchangeFetchResult<FetchedExchangeBalance>;
export type FetchExchangeTradesResult = ExchangeFetchResult<FetchedExchangeTrade>;

// ─── HELPERS DE CHAMADAS ASSINADAS POR CORRETORA ───

function makeCredentials(inst: Instituicao) {
  return {
    apiKey: cleanApiToken(inst.api_key),
    apiSecret: cleanApiToken(inst.api_secret),
    passphrase: cleanCredential(inst.passphrase),
    isTestnet: inst.ambiente === 'Testnet',
  };
}

async function callBitgetSigned(
  creds: ReturnType<typeof makeCredentials>,
  method: 'GET' | 'POST',
  requestPathWithQuery: string,
  body = '',
  attempt = 0
): Promise<ProxyResponse> {
  const ts = String(
    await getSyncedTimestampMs(
      'bitget',
      '/api/proxy/bitget/api/v2/public/time',
      (j) => parseInt(String(j?.data?.serverTime || j?.serverTime || '0'), 10),
      attempt > 0
    )
  );
  const sign = await generateHmacSha256Base64(creds.apiSecret, `${ts}${method}${requestPathWithQuery}${body}`);
  const headers: Record<string, string> = {
    'ACCESS-KEY': creds.apiKey,
    'ACCESS-SIGN': sign,
    'ACCESS-TIMESTAMP': ts,
    'ACCESS-PASSPHRASE': creds.passphrase,
    'Content-Type': 'application/json',
    locale: 'en-US',
  };
  if (creds.isTestnet) {
    headers.paptrading = '1';
  }
  const resp = await fetchViaProxy(`/api/proxy/bitget${requestPathWithQuery}`, {
    method,
    headers,
    body: body || undefined,
  });
  if (attempt === 0 && String(resp.data?.code || '') === '40005') {
    return callBitgetSigned(creds, method, requestPathWithQuery, body, 1);
  }
  return resp;
}

async function callGateSigned(
  creds: ReturnType<typeof makeCredentials>,
  method: 'GET' | 'POST',
  urlPath: string,
  queryString = '',
  body = '',
  attempt = 0
): Promise<ProxyResponse> {
  const baseProxy = creds.isTestnet ? '/api/proxy/gate-testnet' : '/api/proxy/gate';
  const cacheKey = creds.isTestnet ? 'gate_testnet' : 'gate';
  const syncedMs = await getSyncedTimestampMs(
    cacheKey,
    `${baseProxy}/api/v4/spot/time`,
    (j) => Number(j?.server_time || 0),
    attempt > 0
  );
  const timestamp = Math.floor(syncedMs / 1000).toString();
  const bodyHash = await generateSha512Hex(body);
  const payload = `${method}\n${urlPath}\n${queryString}\n${bodyHash}\n${timestamp}`;
  const sign = await generateHmacSha512Hex(creds.apiSecret, payload);
  const headers: Record<string, string> = {
    KEY: creds.apiKey,
    Timestamp: timestamp,
    SIGN: sign,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  const fullUrl = queryString ? `${baseProxy}${urlPath}?${queryString}` : `${baseProxy}${urlPath}`;
  const resp = await fetchViaProxy(fullUrl, {
    method,
    headers,
    body: body || undefined,
  });
  if (attempt === 0 && String(resp.data?.label || '').toUpperCase() === 'REQUEST_EXPIRED') {
    return callGateSigned(creds, method, urlPath, queryString, body, 1);
  }
  return resp;
}

async function callOkxSigned(
  creds: ReturnType<typeof makeCredentials>,
  method: 'GET' | 'POST',
  requestPathWithQuery: string,
  body = '',
  attempt = 0
): Promise<ProxyResponse> {
  const syncedMs = await getSyncedTimestampMs(
    'okx',
    '/api/proxy/okx/api/v5/public/time',
    (j) => parseInt(String(j?.data?.[0]?.ts || '0'), 10),
    attempt > 0
  );
  const ts = new Date(syncedMs).toISOString();
  const sign = await generateHmacSha256Base64(creds.apiSecret, `${ts}${method}${requestPathWithQuery}${body}`);
  const headers: Record<string, string> = {
    'OK-ACCESS-KEY': creds.apiKey,
    'OK-ACCESS-SIGN': sign,
    'OK-ACCESS-TIMESTAMP': ts,
    'OK-ACCESS-PASSPHRASE': creds.passphrase,
    'Content-Type': 'application/json',
  };
  if (creds.isTestnet) {
    headers['x-simulated-trading'] = '1';
  }
  const resp = await fetchViaProxy(`/api/proxy/okx${requestPathWithQuery}`, {
    method,
    headers,
    body: body || undefined,
  });
  if (attempt === 0 && String(resp.data?.code || '') === '50102') {
    return callOkxSigned(creds, method, requestPathWithQuery, body, 1);
  }
  return resp;
}

async function callMexcSigned(
  creds: ReturnType<typeof makeCredentials>,
  method: 'GET' | 'POST',
  path: string,
  params: Record<string, string | number> = {},
  attempt = 0
): Promise<ProxyResponse> {
  const ts = await getSyncedTimestampMs(
    'mexc',
    '/api/proxy/mexc/api/v3/time',
    (j) => Number(j?.serverTime || 0),
    attempt > 0
  );
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    search.append(k, String(v));
  }
  search.append('recvWindow', '15000');
  search.append('timestamp', String(ts));
  const query = search.toString();
  const signature = await generateHmacSha256Hex(creds.apiSecret, query);
  const headers: Record<string, string> = { 'X-MEXC-APIKEY': creds.apiKey };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
  }
  const resp = await fetchViaProxy(`/api/proxy/mexc${path}?${query}&signature=${signature}`, {
    method,
    headers,
  });
  if (attempt === 0 && (resp.data?.code === 700003 || resp.data?.code === -1021 || resp.data?.code === 10073)) {
    return callMexcSigned(creds, method, path, params, 1);
  }
  return resp;
}

type MexcKeyMode = 'v3' | 'cli';
const mexcKeyModeCache = new Map<string, MexcKeyMode>();

function rfc3986Encode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

export async function signMexcCliV1(input: {
  apiKey: string;
  apiSecret: string;
  method: string;
  path: string;
  query?: Record<string, string | number | undefined>;
  body?: string;
  timestamp: string;
  idempotencyKey?: string;
}): Promise<{ signature: string; canonicalQuery: string; contentType: string }> {
  const queryEntries = Object.entries(input.query || {}).filter(([, v]) => v !== undefined && v !== '');
  queryEntries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const canonicalQuery = queryEntries.map(([k, v]) => `${rfc3986Encode(k)}=${rfc3986Encode(String(v))}`).join('&');
  const body = input.body || '';
  const contentType = body.length > 0 ? 'application/json' : '';
  const bodyHash = await generateSha256Hex(body);
  const canonical = [
    'MEXC-CLI-V1',
    input.apiKey,
    input.method.toUpperCase(),
    input.path,
    canonicalQuery,
    contentType,
    bodyHash,
    input.timestamp,
    input.idempotencyKey || '',
  ].join('\n');
  const signature = await generateHmacSha256Hex(input.apiSecret, canonical);
  return { signature, canonicalQuery, contentType };
}

function getMexcResponseCode(resp: ProxyResponse): number | undefined {
  const raw = resp.data?.code ?? resp.data?.error?.code;
  if (raw === undefined || raw === null || raw === '') return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

function getMexcResponseMessage(resp: ProxyResponse): string {
  return String(resp.data?.msg || resp.data?.message || resp.data?.error?.message || resp.error || '');
}

function isMexcAuthOrFormatFailure(resp: ProxyResponse): boolean {
  const code = getMexcResponseCode(resp);
  return (
    code === 700001 ||
    code === 700002 ||
    code === 700007 ||
    code === 10072 ||
    code === 400 ||
    code === 401 ||
    resp.status === 400 ||
    resp.status === 401 ||
    resp.status === 403
  );
}

function extractMexcAccountData(data: any): { balances: any[]; accountType?: string; permissions?: string[] } | null {
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data.balances)) return data;
  if (data.data && typeof data.data === 'object' && Array.isArray(data.data.balances)) {
    return data.data;
  }
  return null;
}

function isMexcLogicalError(resp: ProxyResponse): boolean {
  if (!resp.ok) return true;
  if (resp.data?.success === false) return true;
  const code = getMexcResponseCode(resp);
  if (code !== undefined && code !== 0 && code !== 200) return true;
  return false;
}

function isMexcPermissionDenied(resp: ProxyResponse): boolean {
  const code = getMexcResponseCode(resp);
  const msg = getMexcResponseMessage(resp).toLowerCase();
  return (
    code === 700007 ||
    code === 401 ||
    code === 403 ||
    resp.status === 401 ||
    resp.status === 403 ||
    msg.includes('permission') ||
    msg.includes('no authority') ||
    msg.includes('unauthorized') ||
    msg.includes('forbidden')
  );
}

export interface MexcParsedAssetRow {
  coin: string;
  free: number;
  locked: number;
  total: number;
  fallbackPrice?: number;
}

function readFirstFiniteNumber(obj: Record<string, any>, keys: string[]): { found: boolean; value: number } {
  for (const key of keys) {
    const raw = obj[key];
    if (raw === undefined || raw === null || raw === '') continue;
    const num = Number(raw);
    if (Number.isFinite(num)) return { found: true, value: num };
  }
  return { found: false, value: 0 };
}

/**
 * Extrai estritamente linhas de saldo por moeda dos endpoints de ativos da MEXC
 * (`assets`, `currencyAssets`, `positions`), ignorando sempre blocos de avaliação
 * total (`balances` em `assets-*` e `overviews` em `overview`).
 */
export function extractMexcAssetRows(
  data: any,
  collectionKey: 'assets' | 'currencyAssets' | 'positions',
  defaultLocked = false
): { foundCollection: boolean; rawCount: number; rows: MexcParsedAssetRow[]; sampleKeys?: string[] } {
  if (!data || typeof data !== 'object') {
    return { foundCollection: false, rawCount: 0, rows: [] };
  }
  const container =
    data.data && typeof data.data === 'object' && !Array.isArray(data.data) && collectionKey in data.data
      ? data.data
      : data;
  const rawCollection = container[collectionKey];
  if (!rawCollection || typeof rawCollection !== 'object') {
    return { foundCollection: false, rawCount: 0, rows: [] };
  }

  const entries: Array<{ fallbackCoin?: string; item: any }> = Array.isArray(rawCollection)
    ? rawCollection.map((item) => ({ item }))
    : Object.entries(rawCollection).map(([k, item]) => ({ fallbackCoin: k, item }));

  const rows: MexcParsedAssetRow[] = [];
  let sampleKeys: string[] | undefined;

  for (const { fallbackCoin, item } of entries) {
    if (!item || typeof item !== 'object') continue;
    if (!sampleKeys) sampleKeys = Object.keys(item).slice(0, 12);

    const rawCoin =
      item.currency ??
      item.coin ??
      item.asset ??
      item.vcoinName ??
      item.currencyName ??
      item.currencySymbol ??
      item.pledgeCurrency ??
      item.symbol ??
      fallbackCoin ??
      '';
    const coin = String(rawCoin).toUpperCase().trim();
    if (!coin) continue;

    const freeRead = readFirstFiniteNumber(item, [
      'available',
      'availableBalance',
      'availableAmount',
      'availBalance',
      'free',
      'avail',
      'canWithdraw',
    ]);
    const lockedRead = readFirstFiniteNumber(item, [
      'frozen',
      'frozenBalance',
      'frozenAmount',
      'locked',
      'freeze',
      'lock',
      'lockedAmount',
    ]);
    const totalRead = readFirstFiniteNumber(item, [
      'positionQuantity',
      'total',
      'totalBalance',
      'totalAmount',
      'totalQuantity',
      'balance',
      'amount',
      'quantity',
      'holdQuantity',
      'equity',
    ]);
    const usdtRead = readFirstFiniteNumber(item, [
      'positionUsdtQuantity',
      'usdtValue',
      'usdtAmount',
      'totalUsdt',
      'toUsdt',
      'usdtTotal',
      'valuationUsdt',
      'usdtValuation',
      'estimatedValueUsdt',
      'usdt',
    ]);

    let free = freeRead.found ? Math.max(0, freeRead.value) : 0;
    let locked = lockedRead.found ? Math.max(0, lockedRead.value) : 0;
    let total = totalRead.found ? Math.max(0, totalRead.value) : free + locked;
    if (total === 0 && free + locked > 0) {
      total = free + locked;
    }
    if (!freeRead.found && !lockedRead.found && total > 0) {
      free = defaultLocked ? 0 : total;
      locked = defaultLocked ? total : 0;
    } else if (totalRead.found && freeRead.found && !lockedRead.found && total > free) {
      locked = Math.max(0, total - free);
    } else if (totalRead.found && !freeRead.found && lockedRead.found && total > locked) {
      free = Math.max(0, total - locked);
    }

    if (total <= 1e-10) continue;
    const fallbackPrice = usdtRead.found && usdtRead.value > 0 && total > 0 ? usdtRead.value / total : undefined;
    rows.push({ coin, free, locked, total, fallbackPrice });
  }

  return { foundCollection: true, rawCount: entries.length, rows, sampleKeys };
}

async function callMexcCliSigned(
  creds: ReturnType<typeof makeCredentials>,
  method: 'GET' | 'POST',
  path: string,
  params: Record<string, string | number | undefined> = {},
  attempt = 0
): Promise<ProxyResponse> {
  const ts = String(
    await getSyncedTimestampMs(
      'mexc_cli',
      '/api/proxy/mexc-cli/api/v3/time',
      (j) => Number(j?.serverTime || 0),
      attempt > 0
    )
  );
  const { signature, canonicalQuery, contentType } = await signMexcCliV1({
    apiKey: creds.apiKey,
    apiSecret: creds.apiSecret,
    method,
    path,
    query: method === 'GET' ? params : undefined,
    body: method !== 'GET' ? JSON.stringify(params) : '',
    timestamp: ts,
  });
  const headers: Record<string, string> = {
    'X-MEXC-APIKEY': creds.apiKey,
    'X-MEXC-CLI-VERSION': 'v1',
    'X-MEXC-CLI-TIMESTAMP': ts,
    'X-MEXC-CLI-SIGNATURE': signature,
    'X-MEXC-CLI-BUILD-VERSION': 'v0.0.26',
  };
  if (contentType) {
    headers['Content-Type'] = contentType;
  }
  const querySuffix = method === 'GET' && canonicalQuery ? `?${canonicalQuery}` : '';
  const resp = await fetchViaProxy(`/api/proxy/mexc-cli${path}${querySuffix}`, {
    method,
    headers,
    body: method !== 'GET' ? JSON.stringify(params) : undefined,
  });
  const code = getMexcResponseCode(resp);
  const msgLower = getMexcResponseMessage(resp).toLowerCase();
  if (
    attempt === 0 &&
    (code === 700003 || code === -1021 || code === 10073 || (resp.status === 401 && msgLower.includes('timestamp')))
  ) {
    return callMexcCliSigned(creds, method, path, params, 1);
  }
  return resp;
}

async function fetchMexcAccountAuto(creds: ReturnType<typeof makeCredentials>): Promise<{
  mode: MexcKeyMode;
  resp: ProxyResponse;
  account: { balances: any[]; accountType?: string; permissions?: string[] } | null;
  v3Resp?: ProxyResponse;
  cliResp?: ProxyResponse;
}> {
  const preferred: MexcKeyMode = mexcKeyModeCache.get(creds.apiKey) || 'v3';
  const callByMode = (mode: MexcKeyMode) =>
    mode === 'cli'
      ? callMexcCliSigned(creds, 'GET', '/api/v3/account')
      : callMexcSigned(creds, 'GET', '/api/v3/account');

  const firstResp = await callByMode(preferred);
  const firstAccount = firstResp.ok ? extractMexcAccountData(firstResp.data) : null;
  if (firstAccount) {
    mexcKeyModeCache.set(creds.apiKey, preferred);
    return {
      mode: preferred,
      resp: firstResp,
      account: firstAccount,
      ...(preferred === 'v3' ? { v3Resp: firstResp } : { cliResp: firstResp }),
    };
  }

  const keyLower = creds.apiKey.toLowerCase();
  const secretLower = creds.apiSecret.toLowerCase();
  const obviouslyMalformed =
    creds.apiKey.startsWith('{') ||
    creds.apiSecret.startsWith('{') ||
    /[*•]|\.\.\./.test(creds.apiKey) ||
    /[*•]|\.\.\./.test(creds.apiSecret) ||
    (!keyLower.startsWith('mx0') && secretLower.startsWith('mx0'));

  if (!obviouslyMalformed && (firstResp.isGeoBlocked || isMexcAuthOrFormatFailure(firstResp))) {
    const fallback: MexcKeyMode = preferred === 'v3' ? 'cli' : 'v3';
    const secondResp = await callByMode(fallback);
    const secondAccount = secondResp.ok ? extractMexcAccountData(secondResp.data) : null;
    if (secondAccount) {
      mexcKeyModeCache.set(creds.apiKey, fallback);
      return {
        mode: fallback,
        resp: secondResp,
        account: secondAccount,
        v3Resp: preferred === 'v3' ? firstResp : secondResp,
        cliResp: preferred === 'cli' ? firstResp : secondResp,
      };
    }
    return {
      mode: preferred,
      resp: firstResp,
      account: null,
      v3Resp: preferred === 'v3' ? firstResp : secondResp,
      cliResp: preferred === 'cli' ? firstResp : secondResp,
    };
  }

  return {
    mode: preferred,
    resp: firstResp,
    account: null,
    ...(preferred === 'v3' ? { v3Resp: firstResp } : { cliResp: firstResp }),
  };
}

async function callMexcContractAssets(creds: ReturnType<typeof makeCredentials>): Promise<ProxyResponse> {
  const ts = String(
    await getSyncedTimestampMs(
      'mexc_contract',
      '/api/proxy/mexc-contract/api/v1/contract/ping',
      (j) => Number(j?.data || 0)
    )
  );
  const signature = await generateHmacSha256Hex(creds.apiSecret, `${creds.apiKey}${ts}`);
  return fetchViaProxy('/api/proxy/mexc-contract/api/v1/private/account/assets', {
    method: 'GET',
    headers: {
      ApiKey: creds.apiKey,
      'Request-Time': ts,
      Signature: signature,
      'Recv-Window': '15000',
    },
  });
}

async function callKucoinSigned(
  creds: ReturnType<typeof makeCredentials>,
  method: 'GET' | 'POST',
  requestPathWithQuery: string,
  body = '',
  attempt = 0
): Promise<ProxyResponse> {
  const ts = String(
    await getSyncedTimestampMs(
      'kucoin',
      '/api/proxy/kucoin/api/v1/timestamp',
      (j) => Number(j?.data || 0),
      attempt > 0
    )
  );
  const [sign, signedPassphrase] = await Promise.all([
    generateHmacSha256Base64(creds.apiSecret, `${ts}${method}${requestPathWithQuery}${body}`),
    generateHmacSha256Base64(creds.apiSecret, creds.passphrase),
  ]);
  const resp = await fetchViaProxy(`/api/proxy/kucoin${requestPathWithQuery}`, {
    method,
    headers: {
      'KC-API-KEY': creds.apiKey,
      'KC-API-SIGN': sign,
      'KC-API-TIMESTAMP': ts,
      'KC-API-PASSPHRASE': signedPassphrase,
      'KC-API-KEY-VERSION': '2',
      'Content-Type': 'application/json',
    },
    body: body || undefined,
  });
  if (attempt === 0 && String(resp.data?.code || '') === '400002') {
    return callKucoinSigned(creds, method, requestPathWithQuery, body, 1);
  }
  return resp;
}

async function callBingxSigned(
  creds: ReturnType<typeof makeCredentials>,
  method: 'GET' | 'POST',
  path: string,
  params: Record<string, string | number> = {},
  attempt = 0
): Promise<ProxyResponse> {
  const ts = await getSyncedTimestampMs(
    'bingx',
    '/api/proxy/bingx/openApi/swap/v2/server/time',
    (j) => Number(j?.data?.serverTime || 0),
    attempt > 0
  );
  const entries = Object.entries({ ...params, recvWindow: 15000, timestamp: ts }).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const query = entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  const signature = await generateHmacSha256Hex(creds.apiSecret, query);
  const resp = await fetchViaProxy(`/api/proxy/bingx${path}?${query}&signature=${signature}`, {
    method,
    headers: { 'X-BX-APIKEY': creds.apiKey },
  });
  if (attempt === 0 && resp.data?.code === 109400) {
    return callBingxSigned(creds, method, path, params, 1);
  }
  return resp;
}

async function callBinanceSigned(
  creds: ReturnType<typeof makeCredentials>,
  baseProxy: string,
  timePath: string,
  method: 'GET' | 'POST',
  path: string,
  params: Record<string, string | number> = {},
  attempt = 0
): Promise<ProxyResponse> {
  const ts = await getSyncedTimestampMs(
    `binance:${baseProxy}`,
    `${baseProxy}${timePath}`,
    (j) => Number(j?.serverTime || 0),
    attempt > 0
  );
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    search.append(k, String(v));
  }
  search.append('recvWindow', '60000');
  search.append('timestamp', String(ts));
  const query = search.toString();
  const signature = await generateHmacSha256Hex(creds.apiSecret, query);
  const resp = await fetchViaProxy(`${baseProxy}${path}?${query}&signature=${signature}`, {
    method,
    headers: { 'X-MBX-APIKEY': creds.apiKey },
  });
  if (attempt === 0 && resp.data?.code === -1021) {
    return callBinanceSigned(creds, baseProxy, timePath, method, path, params, 1);
  }
  return resp;
}

async function callBybitSigned(
  creds: ReturnType<typeof makeCredentials>,
  path: string,
  queryString = '',
  attempt = 0
): Promise<ProxyResponse> {
  const baseProxy = creds.isTestnet ? '/api/proxy/bybit-testnet' : '/api/proxy/bybit';
  const recvWindow = '15000';
  const ts = String(
    await getSyncedTimestampMs(
      `bybit:${creds.isTestnet ? 'test' : 'main'}`,
      `${baseProxy}/v5/market/time`,
      (j) => {
        const sec = Number(j?.result?.timeSecond || 0);
        return sec > 0 ? sec * 1000 : Number(j?.time || 0);
      },
      attempt > 0
    )
  );
  const sign = await generateHmacSha256Hex(creds.apiSecret, `${ts}${creds.apiKey}${recvWindow}${queryString}`);
  const fullUrl = queryString ? `${baseProxy}${path}?${queryString}` : `${baseProxy}${path}`;
  const resp = await fetchViaProxy(fullUrl, {
    method: 'GET',
    headers: {
      'X-BAPI-API-KEY': creds.apiKey,
      'X-BAPI-SIGN': sign,
      'X-BAPI-TIMESTAMP': ts,
      'X-BAPI-RECV-WINDOW': recvWindow,
      'X-BAPI-SIGN-TYPE': '2',
    },
  });
  if (attempt === 0 && resp.data?.retCode === 10002) {
    return callBybitSigned(creds, path, queryString, 1);
  }
  return resp;
}

// ─── MULTIPLICADORES DE CONTRATO (GATE.IO / OKX) ───

const gateContractMultipliers = new Map<string, number>();

async function getGateQuantoMultipliers(isTestnet: boolean): Promise<Map<string, number>> {
  if (!isTestnet && gateContractMultipliers.size > 0) return gateContractMultipliers;
  const baseProxy = isTestnet ? '/api/proxy/gate-testnet' : '/api/proxy/gate';
  const localMap = new Map<string, number>(isTestnet ? [] : gateContractMultipliers);
  try {
    const res = await fetch(`${baseProxy}/api/v4/futures/usdt/contracts`, { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list)) {
        for (const c of list) {
          const mult = parseFloat(String(c?.quanto_multiplier || '0'));
          if (c?.name && Number.isFinite(mult) && mult > 0) {
            localMap.set(String(c.name).toUpperCase(), mult);
            if (!isTestnet) gateContractMultipliers.set(String(c.name).toUpperCase(), mult);
          }
        }
      }
    }
  } catch {
    // Segue sem multiplicador caso indisponível
  }
  return localMap;
}

const okxSwapCtVal = new Map<string, { ctVal: number; ctValCcy: string }>();

async function getOkxSwapSpecs(): Promise<Map<string, { ctVal: number; ctValCcy: string }>> {
  if (okxSwapCtVal.size > 0) return okxSwapCtVal;
  try {
    const res = await fetch('/api/proxy/okx/api/v5/public/instruments?instType=SWAP', {
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const json = await res.json();
      const list = Array.isArray(json?.data) ? json.data : [];
      for (const item of list) {
        const ctVal = parseFloat(String(item?.ctVal || '0'));
        if (item?.instId && Number.isFinite(ctVal) && ctVal > 0) {
          okxSwapCtVal.set(String(item.instId).toUpperCase(), {
            ctVal,
            ctValCcy: String(item.ctValCcy || '').toUpperCase(),
          });
        }
      }
    }
  } catch {
    // Ignora
  }
  return okxSwapCtVal;
}

// ─── HELPERS DE FORMATAÇÃO ───

function resolvePrice(asset: string, livePrices: Record<string, number>, fallbackPrice = 0): { price: number; missing: boolean } {
  const upper = asset.toUpperCase().trim();
  if (isStablecoin(upper)) return { price: 1, missing: false };
  const live = livePrices[upper];
  if (Number.isFinite(live) && live > 0) return { price: live, missing: false };
  if (Number.isFinite(fallbackPrice) && fallbackPrice > 0) return { price: fallbackPrice, missing: false };
  return { price: 0, missing: true };
}

function splitSymbolBase(rawSymbol: string): string {
  const clean = rawSymbol.toUpperCase().replace(/[-/]/g, '_');
  if (clean.includes('_')) return clean.split('_')[0];
  for (const quote of ['USDT', 'USDC', 'FDUSD', 'BUSD', 'USD', 'BTC', 'ETH', 'BRL', 'EUR']) {
    if (clean.endsWith(quote) && clean.length > quote.length) {
      return clean.slice(0, -quote.length);
    }
  }
  return clean;
}

function timeframeToStartMs(timeframe: FetchTradesOptions['timeframe'], maxDays?: number): number | undefined {
  if (timeframe === 'all' && !maxDays) return undefined;
  const requestedDays = timeframe === '7d' ? 7 : timeframe === '30d' ? 30 : timeframe === '90d' ? 90 : 365;
  const days = maxDays ? Math.min(requestedDays, maxDays) : requestedDays;
  return Date.now() - days * 24 * 60 * 60 * 1000;
}

function toFixedNum(val: number, decimals: number): number {
  if (!Number.isFinite(val)) return 0;
  return Number(val.toFixed(decimals));
}

function toFailureResult(
  inst: Instituicao,
  exchangeKey: SupportedExchangeKey,
  startedAt: number,
  parsed: ParsedExchangeError,
  rawResponse?: any
): ConnectionTestResult {
  return {
    success: false,
    latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    exchangeName: inst.nome,
    exchangeKey,
    message: parsed.title,
    permissions: [],
    errorDetail: parsed.detail,
    guidanceSolution: parsed.solution,
    isGeoBlocked: parsed.isGeoBlocked,
    isIpError: parsed.isIpError,
    outboundIp: cachedDiagnostics?.outboundIp || null,
    rawResponse,
  };
}

// ─── 1. TESTE REAL DE CONEXÃO (SEM FALSOS POSITIVOS) ───

export async function testExchangeConnection(inst: Instituicao): Promise<ConnectionTestResult> {
  const startedAt = performance.now();
  const exchangeKey = detectExchangeKey(inst.nome);
  const profile = EXCHANGE_PROFILES[exchangeKey];
  const creds = makeCredentials(inst);

  if (!profile.apiSupported) {
    return {
      success: false,
      latencyMs: 0,
      exchangeName: inst.nome,
      exchangeKey,
      message:
        exchangeKey === 'quantfury'
          ? 'Quantfury não possui API REST pública.'
          : `Integração automática não disponível para "${inst.nome}".`,
      permissions: [],
      errorDetail:
        exchangeKey === 'quantfury'
          ? 'Os dados da Quantfury devem ser importados pelo relatório oficial em PDF.'
          : 'O app só confirma conexão com corretoras integradas e autenticadas de fato.',
      guidanceSolution:
        exchangeKey === 'quantfury'
          ? 'Use o botão "Importar PDF" no cartão da Quantfury.'
          : 'Corretoras com leitura via API: Bitget, Gate.io, OKX, MEXC, KuCoin, BingX, Binance, Binance.US e Bybit. Para as demais, use importação CSV.',
    };
  }

  if (!creds.apiKey) {
    return {
      success: false,
      latencyMs: 0,
      exchangeName: inst.nome,
      exchangeKey,
      message: 'API Key não informada.',
      permissions: [],
      errorDetail: 'Preencha a chave pública de API antes de testar.',
    };
  }

  if (!creds.apiSecret) {
    return {
      success: false,
      latencyMs: 0,
      exchangeName: inst.nome,
      exchangeKey,
      message: 'API Secret não informado.',
      permissions: [],
      errorDetail: 'Preencha a chave secreta (Secret) antes de testar.',
    };
  }

  if (profile.requiresPassphrase && !creds.passphrase) {
    return {
      success: false,
      latencyMs: 0,
      exchangeName: inst.nome,
      exchangeKey,
      message: 'Passphrase obrigatória para esta corretora.',
      permissions: [],
      errorDetail: `A ${profile.label} exige a Senha da API (Passphrase) criada junto com a chave.`,
    };
  }

  // Garante diagnóstico em cache se ainda não carregou (para exibir IP nas mensagens de erro)
  if (!cachedDiagnostics) {
    void fetchExchangeDiagnostics(false);
  }

  try {
    // BITGET v2
    if (exchangeKey === 'bitget') {
      const infoResp = await callBitgetSigned(creds, 'GET', '/api/v2/spot/account/info');
      if (infoResp.isGeoBlocked) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError('Bitget', infoResp.status), infoResp.data);
      }
      if (infoResp.ok && String(infoResp.data?.code) === '00000') {
        const d = infoResp.data?.data || {};
        const authorities: string[] = Array.isArray(d.authorities) ? d.authorities : [];
        const hasWrite = authorities.some((a) => /trade|withdraw|transfer/i.test(String(a)));
        const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
        return {
          success: true,
          latencyMs,
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com Bitget v2${creds.isTestnet ? ' (Demo)' : ''}!`,
          accountType: `${creds.isTestnet ? 'Demo / Testnet' : 'Mainnet'}${d.userId ? ` • UID ${d.userId}` : ''}`,
          permissions: authorities.length > 0 ? authorities : ['Leitura autenticada'],
          guidanceSolution: hasWrite
            ? 'Aviso de segurança: esta chave possui permissões além de leitura. Para maior segurança, prefira uma chave somente leitura.'
            : undefined,
        };
      }
      if (infoResp.data?.code) {
        return toFailureResult(
          inst,
          exchangeKey,
          startedAt,
          parseBitgetError(infoResp.data.code, infoResp.data.msg),
          infoResp.data
        );
      }
      return toFailureResult(inst, exchangeKey, startedAt, {
        title: `Falha ao conectar na Bitget (HTTP ${infoResp.status || 'rede'})`,
        detail: infoResp.error,
        solution: 'Verifique a conexão e tente novamente em alguns segundos.',
      });
    }

    // GATE.IO v4
    if (exchangeKey === 'gate') {
      const detailResp = await callGateSigned(creds, 'GET', '/api/v4/account/detail');
      if (detailResp.isGeoBlocked) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError('Gate.io', detailResp.status), detailResp.data);
      }
      if (detailResp.ok && detailResp.data && typeof detailResp.data === 'object') {
        const modeNum = Number(detailResp.data?.key?.mode || 1);
        const modeLabel = modeNum === 1 ? 'Clássica' : modeNum === 2 ? 'Unificada (legado)' : 'Unificada';
        // Testa permissões reais em paralelo
        const [spotResp, futResp] = await Promise.all([
          callGateSigned(creds, 'GET', '/api/v4/spot/accounts'),
          callGateSigned(creds, 'GET', '/api/v4/futures/usdt/accounts'),
        ]);
        const perms: string[] = [];
        if (spotResp.ok) perms.push('Spot (Leitura)');
        if (futResp.ok || String(futResp.data?.label || '') === 'USER_NOT_FOUND') perms.push('Futuros USDT (Leitura)');
        if (perms.length === 0) perms.push('Conta autenticada');

        const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
        return {
          success: true,
          latencyMs,
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com Gate.io v4${creds.isTestnet ? ' (Testnet)' : ''}!`,
          accountType: `${creds.isTestnet ? 'Testnet' : 'Mainnet'} • Conta ${modeLabel}${detailResp.data.user_id ? ` • UID ${detailResp.data.user_id}` : ''}`,
          permissions: perms,
          guidanceSolution:
            !spotResp.ok && !futResp.ok
              ? 'A chave autenticou, mas Spot e Futuros retornaram sem permissão. Ative "Read Only" em Spot e Perpetual Futures na Gate.io.'
              : undefined,
        };
      }
      if (detailResp.data?.label || detailResp.data?.message) {
        return toFailureResult(
          inst,
          exchangeKey,
          startedAt,
          parseGateError(detailResp.data.label, detailResp.data.message),
          detailResp.data
        );
      }
      return toFailureResult(inst, exchangeKey, startedAt, {
        title: `Falha ao conectar na Gate.io (HTTP ${detailResp.status || 'rede'})`,
        detail: detailResp.error,
        solution: 'Verifique se a chave é API v4 e tente novamente.',
      });
    }

    // OKX v5
    if (exchangeKey === 'okx') {
      const cfgResp = await callOkxSigned(creds, 'GET', '/api/v5/account/config');
      if (cfgResp.isGeoBlocked) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError('OKX', cfgResp.status), cfgResp.data);
      }
      if (cfgResp.ok && String(cfgResp.data?.code) === '0') {
        const d = cfgResp.data?.data?.[0] || {};
        const perms = String(d.perm || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        return {
          success: true,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com OKX v5${creds.isTestnet ? ' (Demo)' : ''}!`,
          accountType: `${creds.isTestnet ? 'Demo Trading' : 'Mainnet'}${d.uid ? ` • UID ${d.uid}` : ''}`,
          permissions: perms.length > 0 ? perms : ['Read'],
        };
      }
      if (cfgResp.data?.code) {
        return toFailureResult(inst, exchangeKey, startedAt, parseOkxError(String(cfgResp.data.code), cfgResp.data.msg), cfgResp.data);
      }
      return toFailureResult(inst, exchangeKey, startedAt, {
        title: `Falha ao conectar na OKX (HTTP ${cfgResp.status || 'rede'})`,
        detail: cfgResp.error,
        solution: 'Verifique credenciais e tente novamente.',
      });
    }

    // MEXC v3 / mexc-cli
    if (exchangeKey === 'mexc') {
      const { mode, resp: accResp, account, v3Resp, cliResp } = await fetchMexcAccountAuto(creds);
      if (account) {
        const nonZero = account.balances.filter(
          (b: any) => parseFloat(b.free || '0') + parseFloat(b.locked || '0') > 0
        ).length;
        const isCli = mode === 'cli';
        return {
          success: true,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com MEXC${isCli ? ' (mexc-cli)' : ' v3'}! (${nonZero} ativos com saldo Spot)`,
          accountType: `Mainnet • ${isCli ? 'CLI • ' : ''}${account.accountType || 'SPOT'}`,
          permissions: Array.isArray(account.permissions) && account.permissions.length > 0
            ? account.permissions
            : ['SPOT'],
        };
      }
      if (accResp.isGeoBlocked && (!cliResp || cliResp.isGeoBlocked)) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError('MEXC', accResp.status), accResp.data);
      }

      const v3Code = v3Resp ? getMexcResponseCode(v3Resp) : undefined;
      const cliCode = cliResp ? getMexcResponseCode(cliResp) : undefined;
      const cliMsg = cliResp ? getMexcResponseMessage(cliResp) : '';
      const cliMoreSpecific =
        cliResp &&
        (cliCode === 700006 || cliCode === 406 || cliCode === 700007 || cliCode === 700002) &&
        (v3Code === 700001 || v3Code === 10072);

      const primaryResp = cliMoreSpecific ? cliResp : v3Resp || accResp;
      const mexcCode = getMexcResponseCode(primaryResp);
      const parsedErr = parseBinanceLikeError('MEXC', mexcCode, getMexcResponseMessage(primaryResp));
      if (cliMoreSpecific) {
        mexcKeyModeCache.set(creds.apiKey, 'cli');
        parsedErr.detail = `${parsedErr.detail} (Gateway mexc-cli: chave reconhecida como CLI).`;
      }

      if (mexcCode === 700001 || mexcCode === 10072 || mexcCode === 700007) {
        const keyLower = creds.apiKey.toLowerCase();
        const secretLower = creds.apiSecret.toLowerCase();
        const looksMasked = /[*•]|\.\.\./.test(creds.apiKey) || /[*•]|\.\.\./.test(creds.apiSecret);
        const looksEncrypted = creds.apiKey.startsWith('{') || creds.apiSecret.startsWith('{');
        const looksSwapped = !keyLower.startsWith('mx0') && secretLower.startsWith('mx0');
        const hasUnexpectedChars = /[^a-zA-Z0-9_-]/.test(creds.apiKey);

        if (looksEncrypted) {
          parsedErr.detail = `${parsedErr.detail} A credencial enviada ainda estava criptografada.`;
          parsedErr.solution = 'Desbloqueie o cofre com a Senha Mestre e abra a edição da MEXC novamente antes de testar.';
        } else if (looksSwapped) {
          parsedErr.detail = `${parsedErr.detail} Os campos API Key e API Secret parecem estar invertidos.`;
          parsedErr.solution = 'Na MEXC, a Access Key (começa com "mx0...") vai no campo API Key e a Secret Key vai no campo API Secret.';
        } else if (looksMasked) {
          parsedErr.detail = `${parsedErr.detail} A chave contém caracteres de máscara (* ou ...).`;
          parsedErr.solution = 'Não copie a versão ocultada na tela da MEXC. Use a chave completa copiada no momento da criação ou gere uma nova chave somente leitura.';
        } else if (hasUnexpectedChars || (!keyLower.startsWith('mx0') && !cliMoreSpecific)) {
          parsedErr.detail = `${parsedErr.detail} A API Key informada tem ${creds.apiKey.length} caracteres${!keyLower.startsWith('mx0') ? ' e não começa com "mx0"' : ''}${hasUnexpectedChars ? ' e contém símbolos fora do padrão alfanumérico' : ''}${cliCode !== undefined ? ` • gateway mexc-cli: ${cliCode}${cliMsg ? ` (${cliMsg})` : ''}` : ''}.`;
          parsedErr.solution = 'Chaves da MEXC são a Access Key (geralmente começa com "mx0..."). Confira se não colou a chave de outra corretora, o UID, o nome da chave ou o API Secret neste campo.';
        } else if (!cliMoreSpecific) {
          const [selfResp, contractResp] = await Promise.all([
            v3Code === 700001 ? callMexcSigned(creds, 'GET', '/api/v3/selfSymbols') : Promise.resolve(null),
            callMexcContractAssets(creds),
          ]);
          if (contractResp.ok && contractResp.data?.success === true) {
            parsedErr.detail = `${parsedErr.detail} Sua chave autenticou na API de Futuros da MEXC, mas foi recusada na API Spot.`;
            parsedErr.solution = 'No painel de API da MEXC, edite a chave (ou crie uma nova) marcando a permissão "Spot → Visualizar detalhes da conta" (leitura).';
          } else if (selfResp?.ok && selfResp.data?.data) {
            parsedErr.detail = `${parsedErr.detail} A MEXC reconheceu a chave em outro endpoint, mas bloqueou /api/v3/account.`;
            parsedErr.solution = 'Edite a chave na MEXC e habilite a permissão "Spot → Visualizar detalhes da conta" (leitura).';
          } else {
            const selfCode = selfResp ? getMexcResponseCode(selfResp) : undefined;
            const ipLabel = getCachedOutboundIpLabel();
            const diagParts = [
              `API Key ${creds.apiKey.length} caracteres`,
              'prefixo "mx0..."',
              v3Code !== undefined ? `OpenAPI v3: ${v3Code}` : '',
              cliCode !== undefined ? `mexc-cli: ${cliCode}` : '',
              selfCode !== undefined ? `selfSymbols: ${selfCode}` : '',
            ].filter(Boolean);
            parsedErr.detail = `${parsedErr.detail} (${diagParts.join(' • ')}).`;
            parsedErr.solution = `Testamos automaticamente os dois gateways da MEXC (OpenAPI padrão e mexc-cli) e ambos recusaram a chave. Verifique no painel de API da MEXC se: (1) a permissão "Spot → Visualizar detalhes da conta" (leitura) está marcada; (2) o campo "API usage" corresponde a uma chave OpenAPI padrão (não restrita a outro app) ou mexc-cli com leitura Spot; (3) a chave ainda está ativa e não expirou (sem IP fixo ela expira em 90 dias); (4) se houver restrição de IP, inclua ${ipLabel || 'o IP de saída acima'}.`;
            parsedErr.isIpError = true;
          }
        }
      }

      return toFailureResult(inst, exchangeKey, startedAt, parsedErr, primaryResp.data);
    }

    // KUCOIN v2
    if (exchangeKey === 'kucoin') {
      const keyResp = await callKucoinSigned(creds, 'GET', '/api/v1/user/api-key');
      if (keyResp.isGeoBlocked) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError('KuCoin', keyResp.status), keyResp.data);
      }
      if (keyResp.ok && String(keyResp.data?.code) === '200000') {
        const d = keyResp.data?.data || {};
        const perms = String(d.permission || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        return {
          success: true,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com KuCoin v2!`,
          accountType: `Mainnet${d.isMaster ? ' • Conta Principal' : ' • Subconta'}`,
          permissions: perms.length > 0 ? perms : ['General'],
        };
      }
      const code = String(keyResp.data?.code || '');
      const isIp = code === '400006';
      const isPass = code === '400004';
      const isSign = code === '400005';
      return toFailureResult(
        inst,
        exchangeKey,
        startedAt,
        {
          title: isIp
            ? 'IP não autorizado na KuCoin (400006)'
            : isPass
            ? 'Passphrase incorreta na KuCoin (400004)'
            : isSign
            ? 'Assinatura inválida na KuCoin (400005)'
            : `Erro KuCoin (${code || keyResp.status})`,
          detail: keyResp.data?.msg || keyResp.error,
          solution: isIp
            ? `Adicione o IP de saída exibido acima (${getCachedOutboundIpLabel() || 'veja o painel'}) na chave da KuCoin ou deixe sem restrição.`
            : 'Revise API Key, API Secret e Passphrase (v2).',
          isIpError: isIp,
        },
        keyResp.data
      );
    }

    // BINGX
    if (exchangeKey === 'bingx') {
      const balResp = await callBingxSigned(creds, 'GET', '/openApi/spot/v1/account/balance');
      if (balResp.isGeoBlocked) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError('BingX', balResp.status), balResp.data);
      }
      if (balResp.ok && Number(balResp.data?.code) === 0) {
        const count = Array.isArray(balResp.data?.data?.balances) ? balResp.data.data.balances.length : 0;
        return {
          success: true,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com BingX! (${count} ativos encontrados)`,
          accountType: 'Mainnet • Spot / Perpétuos',
          permissions: ['Leitura Spot'],
        };
      }
      const code = balResp.data?.code;
      const msg = balResp.data?.msg || balResp.error;
      const isIp = String(msg).toLowerCase().includes('ip');
      return toFailureResult(
        inst,
        exchangeKey,
        startedAt,
        {
          title: `Erro BingX (${code ?? balResp.status})`,
          detail: msg,
          solution: isIp
            ? 'Adicione o IP de saída do servidor à whitelist da chave na BingX.'
            : 'Verifique API Key, Secret e permissões de leitura na BingX.',
          isIpError: isIp,
        },
        balResp.data
      );
    }

    // BINANCE & BINANCE.US
    if (exchangeKey === 'binance' || exchangeKey === 'binance_us') {
      const isUs = exchangeKey === 'binance_us';
      const label = isUs ? 'Binance.US' : 'Binance';
      const spotProxy = isUs
        ? '/api/proxy/binance-us'
        : creds.isTestnet
        ? '/api/proxy/binance-testnet'
        : '/api/proxy/binance';

      const spotResp = await callBinanceSigned(creds, spotProxy, '/api/v3/time', 'GET', '/api/v3/account');
      if (spotResp.ok && spotResp.data?.accountType) {
        const nonZero = Array.isArray(spotResp.data.balances)
          ? spotResp.data.balances.filter((b: any) => parseFloat(b.free || '0') + parseFloat(b.locked || '0') > 0).length
          : 0;
        return {
          success: true,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com ${label}! (${nonZero} ativos com saldo Spot)`,
          accountType: `${creds.isTestnet ? 'Testnet' : 'Mainnet'} • ${spotResp.data.accountType}`,
          permissions: Array.isArray(spotResp.data.permissions) && spotResp.data.permissions.length > 0
            ? spotResp.data.permissions
            : ['SPOT'],
        };
      }

      // Em Testnet da Binance, o Spot Testnet pode sofrer bloqueio regional enquanto o Futures Testnet funciona
      if (!isUs && creds.isTestnet && spotResp.isGeoBlocked) {
        const fapiResp = await callBinanceSigned(
          creds,
          '/api/proxy/binance-fapi-testnet',
          '/fapi/v1/time',
          'GET',
          '/fapi/v2/account'
        );
        if (fapiResp.ok && fapiResp.data?.assets) {
          return {
            success: true,
            latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
            exchangeName: inst.nome,
            exchangeKey,
            message: 'Conexão autenticada com Binance Futures Testnet!',
            accountType: 'Testnet • FUTURES USDT-M',
            permissions: ['FUTURES_TESTNET'],
            guidanceSolution:
              'Nota: o servidor Spot Testnet sofreu bloqueio regional, mas o Futures Testnet (testnet.binancefuture.com) respondeu normalmente.',
          };
        }
        if (fapiResp.data?.code) {
          return toFailureResult(
            inst,
            exchangeKey,
            startedAt,
            parseBinanceLikeError('Binance Futures Testnet', fapiResp.data.code, fapiResp.data.msg),
            fapiResp.data
          );
        }
      }

      if (spotResp.isGeoBlocked) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError(label, spotResp.status), spotResp.data);
      }

      return toFailureResult(
        inst,
        exchangeKey,
        startedAt,
        parseBinanceLikeError(label, spotResp.data?.code, spotResp.data?.msg || spotResp.error),
        spotResp.data
      );
    }

    // BYBIT v5
    if (exchangeKey === 'bybit') {
      const resp = await callBybitSigned(creds, '/v5/user/query-api');
      if (resp.isGeoBlocked) {
        return toFailureResult(inst, exchangeKey, startedAt, buildGeoBlockError('Bybit', resp.status), resp.data);
      }
      if (resp.ok && Number(resp.data?.retCode) === 0) {
        const r = resp.data?.result || {};
        const perms: string[] = [];
        if (r.permissions && typeof r.permissions === 'object') {
          for (const [group, list] of Object.entries(r.permissions)) {
            if (Array.isArray(list) && list.length > 0) perms.push(group);
          }
        }
        return {
          success: true,
          latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          exchangeName: inst.nome,
          exchangeKey,
          message: `Conexão autenticada com Bybit v5${creds.isTestnet ? ' (Testnet)' : ''}!`,
          accountType: `${creds.isTestnet ? 'Testnet' : 'Mainnet'}${r.unified ? ' • Unified' : ''}${r.readOnly ? ' • Read-Only' : ''}`,
          permissions: perms.length > 0 ? perms : ['Leitura'],
        };
      }
      const code = resp.data?.retCode;
      const msg = resp.data?.retMsg || resp.error;
      const isIp = code === 10010 || String(msg).toLowerCase().includes('ip');
      return toFailureResult(
        inst,
        exchangeKey,
        startedAt,
        {
          title: isIp ? 'IP não autorizado na Bybit (10010)' : `Erro Bybit (${code ?? resp.status})`,
          detail: msg,
          solution: isIp
            ? 'Adicione o IP de saída do servidor na chave da Bybit.'
            : 'Verifique API Key, Secret, ambiente (Mainnet/Testnet) e permissões Read-Only.',
          isIpError: isIp,
        },
        resp.data
      );
    }

    return toFailureResult(inst, exchangeKey, startedAt, {
      title: `Integração não suportada para ${inst.nome}`,
      detail: 'Esta corretora não possui cliente de autenticação implementado.',
      solution: 'Utilize importação CSV ou registro manual.',
    });
  } catch (err) {
    return toFailureResult(inst, exchangeKey, startedAt, {
      title: 'Erro inesperado ao testar conexão',
      detail: err instanceof Error ? err.message : 'Falha desconhecida.',
      solution: 'Confira suas credenciais e tente novamente.',
    });
  }
}

// ─── 2. BUSCA REAL DE SALDOS & POSIÇÕES (SEM DADOS FICTÍCIOS) ───

export async function fetchExchangeBalances(
  inst: Instituicao,
  options: FetchBalanceOptions
): Promise<FetchExchangeBalancesResult> {
  const exchangeKey = detectExchangeKey(inst.nome);
  const profile = EXCHANGE_PROFILES[exchangeKey];
  const creds = makeCredentials(inst);
  const category = options.accountCategory;
  const filter = (options.coinFilter || '').toUpperCase().trim();
  const fetchedAt = new Date().toISOString();

  const errors: string[] = [];
  const warnings: string[] = [];
  const checkedEndpoints: string[] = [];
  let isGeoBlocked = false;
  let isIpError = false;
  let guidanceSolution: string | undefined;

  if (!profile.apiSupported) {
    return {
      ok: false,
      items: [],
      errors: [profile.recommendedPermissions],
      warnings: [],
      checkedEndpoints: [],
      exchangeKey,
      fetchedAt,
    };
  }

  if (!creds.apiKey || !creds.apiSecret || (profile.requiresPassphrase && !creds.passphrase)) {
    return {
      ok: false,
      items: [],
      errors: ['Credenciais incompletas. Informe API Key, API Secret' + (profile.requiresPassphrase ? ' e Passphrase.' : '.')],
      warnings: [],
      checkedEndpoints: [],
      exchangeKey,
      fetchedAt,
    };
  }

  // Avisa quando o usuário seleciona explicitamente uma categoria não suportada pela corretora
  if (category !== 'all' && !profile.supportedBalanceCategories.includes(category)) {
    const labelMap: Record<ExchangeAccountCategory, string> = {
      all: 'Consolidado',
      spot: 'Spot',
      futures: 'Futuros',
      bots: 'Bots',
      funding: 'Funding',
      earn: 'Earn',
    };
    return {
      ok: true,
      items: [],
      errors: [],
      warnings: [
        `A leitura automática da categoria "${labelMap[category]}" ainda não está disponível para ${profile.label}. Categorias suportadas: ${profile.supportedBalanceCategories.map((c) => labelMap[c]).join(', ')}.`,
      ],
      checkedEndpoints: [],
      exchangeKey,
      fetchedAt,
    };
  }

  const livePrices = await fetchCurrentPrices(exchangeKey);
  const rawItems: FetchedExchangeBalance[] = [];

  const want = (cat: ExchangeAccountCategory) =>
    (category === 'all' || category === cat) && profile.supportedBalanceCategories.includes(cat);

  const pushBalance = (
    id: string,
    asset: string,
    free: number,
    locked: number,
    accountType: FetchedExchangeBalance['account_type'],
    extra?: Partial<FetchedExchangeBalance>,
    totalOverride?: number,
    fallbackPrice?: number
  ) => {
    const cleanFree = Number.isFinite(free) ? free : 0;
    const cleanLocked = Number.isFinite(locked) ? locked : 0;
    const total = totalOverride !== undefined && Number.isFinite(totalOverride) ? totalOverride : cleanFree + cleanLocked;
    if (total <= 0.00000001 && !(extra?.is_position)) return;
    const baseTicker = splitSymbolBase(asset.split(' ')[0]);
    const resolved = resolvePrice(extra?.is_position ? baseTicker : asset, livePrices, fallbackPrice);
    const usdVal = toFixedNum(total * resolved.price, 2);
    rawItems.push({
      id,
      asset,
      free: toFixedNum(cleanFree, 8),
      locked: toFixedNum(cleanLocked, 8),
      total: toFixedNum(total, 8),
      current_price: resolved.price,
      usd_value: usdVal,
      exchange: inst.nome,
      account_type: accountType,
      price_missing: resolved.missing,
      ...extra,
    });
  };

  const recordParsedError = (scope: string, parsed: ParsedExchangeError, isFatal: boolean) => {
    if (parsed.isGeoBlocked) isGeoBlocked = true;
    if (parsed.isIpError) isIpError = true;
    if (!guidanceSolution && parsed.solution) guidanceSolution = parsed.solution;
    const line = `${scope}: ${parsed.title} — ${parsed.detail}`;
    if (isFatal) errors.push(line);
    else warnings.push(line);
  };

  try {
    // ─── BITGET v2 ───
    if (exchangeKey === 'bitget') {
      if (want('spot')) {
        const resp = await callBitgetSigned(creds, 'GET', '/api/v2/spot/account/assets');
        if (resp.isGeoBlocked) {
          recordParsedError('Spot', buildGeoBlockError('Bitget', resp.status), true);
        } else if (resp.ok && String(resp.data?.code) === '00000' && Array.isArray(resp.data?.data)) {
          checkedEndpoints.push('Spot');
          resp.data.data.forEach((item: any, idx: number) => {
            const coin = String(item.coin || '').toUpperCase();
            const free = parseFloat(item.available || '0');
            const locked = parseFloat(item.locked ?? item.lock ?? '0') + parseFloat(item.frozen || '0');
            pushBalance(`bitget-spot-${coin}-${idx}`, coin, free, locked, 'Spot');
          });
        } else {
          const parsed = resp.data?.code
            ? parseBitgetError(resp.data.code, resp.data.msg)
            : { title: `HTTP ${resp.status}`, detail: resp.error, solution: 'Tente novamente.' };
          recordParsedError('Spot', parsed, category === 'spot' || !parsed.isPermissionError);
        }
      }

      if (want('funding')) {
        const resp = await callBitgetSigned(creds, 'GET', '/api/v2/account/funding-assets');
        if (resp.ok && String(resp.data?.code) === '00000' && Array.isArray(resp.data?.data)) {
          checkedEndpoints.push('Funding');
          resp.data.data.forEach((item: any, idx: number) => {
            const coin = String(item.coin || '').toUpperCase();
            const free = parseFloat(item.available || '0');
            const locked = parseFloat(item.frozen ?? item.locked ?? '0');
            pushBalance(`bitget-fund-${coin}-${idx}`, coin, free, locked, 'Funding');
          });
        } else if (resp.data?.code) {
          const parsed = parseBitgetError(resp.data.code, resp.data.msg);
          recordParsedError('Funding', parsed, category === 'funding');
        }
      }

      if (want('futures')) {
        const productTypes = ['USDT-FUTURES', 'USDC-FUTURES', 'COIN-FUTURES'] as const;
        for (const pt of productTypes) {
          const [accResp, posResp] = await Promise.all([
            callBitgetSigned(creds, 'GET', `/api/v2/mix/account/accounts?productType=${pt}`),
            callBitgetSigned(creds, 'GET', `/api/v2/mix/position/all-position?productType=${pt}`),
          ]);
          const shortPt = pt.replace('-FUTURES', '-M');
          if (accResp.ok && String(accResp.data?.code) === '00000' && Array.isArray(accResp.data?.data)) {
            checkedEndpoints.push(`Futuros ${shortPt}`);
            accResp.data.data.forEach((item: any, idx: number) => {
              const coin = String(item.marginCoin || 'USDT').toUpperCase();
              const equity = parseFloat(item.accountEquity ?? item.equity ?? '0');
              const free = parseFloat(item.available || '0');
              const locked = parseFloat(item.locked || '0');
              const unPnl = parseFloat(item.unrealizedPL || '0');
              if (equity > 0.00000001 || free > 0.00000001) {
                const resolved = resolvePrice(coin, livePrices);
                rawItems.push({
                  id: `bitget-fut-acc-${pt}-${coin}-${idx}`,
                  asset: `${coin} (Margem ${shortPt})`,
                  free: toFixedNum(free, 8),
                  locked: toFixedNum(locked, 8),
                  total: toFixedNum(equity, 8),
                  current_price: resolved.price,
                  usd_value: toFixedNum(equity * resolved.price, 2),
                  exchange: inst.nome,
                  account_type: 'Futuros',
                  unrealized_pnl: toFixedNum(unPnl, 4),
                  margin_coin: coin,
                  price_missing: resolved.missing,
                });
              }
            });
          } else if (pt === 'USDT-FUTURES' && accResp.data?.code) {
            const parsed = parseBitgetError(accResp.data.code, accResp.data.msg);
            recordParsedError(`Futuros ${shortPt}`, parsed, category === 'futures' && !parsed.isPermissionError);
          }

          if (posResp.ok && String(posResp.data?.code) === '00000' && Array.isArray(posResp.data?.data)) {
            posResp.data.data.forEach((pos: any, idx: number) => {
              const qty = parseFloat(pos.total || '0');
              if (!(qty > 0)) return;
              const sym = String(pos.symbol || '');
              const entry = parseFloat(pos.openPriceAvg || '0');
              const mark = parseFloat(pos.markPrice || '0');
              const lev = parseFloat(pos.leverage || '1');
              const unPnl = parseFloat(pos.unrealizedPL || '0');
              const liq = parseFloat(pos.liquidationPrice || '0');
              const margin = parseFloat(pos.marginSize || '0');
              const side: 'Long' | 'Short' = String(pos.holdSide || '').toLowerCase().includes('short') ? 'Short' : 'Long';
              const cur = mark > 0 ? mark : resolvePrice(splitSymbolBase(sym), livePrices, entry).price;
              rawItems.push({
                id: `bitget-pos-${pt}-${sym}-${side}-${idx}`,
                asset: `${sym} [${side} ${lev}x]`,
                free: toFixedNum(qty, 8),
                locked: 0,
                total: toFixedNum(qty, 8),
                current_price: cur,
                entry_price: entry > 0 ? entry : undefined,
                usd_value: toFixedNum(qty * cur, 2),
                exchange: inst.nome,
                account_type: 'Futuros',
                unrealized_pnl: toFixedNum(unPnl, 4),
                leverage: lev,
                liquidation_price: liq > 0 ? liq : undefined,
                margin: margin > 0 ? toFixedNum(margin, 4) : undefined,
                margin_coin: String(pos.marginCoin || 'USDT').toUpperCase(),
                side,
                is_position: true,
              });
            });
          }
        }
      }

      if (want('earn')) {
        const resp = await callBitgetSigned(creds, 'GET', '/api/v2/earn/savings/assets');
        if (resp.ok && String(resp.data?.code) === '00000') {
          checkedEndpoints.push('Earn');
          const list = Array.isArray(resp.data?.data?.resultList)
            ? resp.data.data.resultList
            : Array.isArray(resp.data?.data)
            ? resp.data.data
            : [];
          list.forEach((item: any, idx: number) => {
            const coin = String(item.coin || '').toUpperCase();
            const amount = parseFloat(item.amount ?? item.holdAmount ?? '0');
            if (coin && amount > 0) {
              pushBalance(`bitget-earn-${coin}-${idx}`, coin, amount, 0, 'Earn');
            }
          });
        } else if (resp.data?.code) {
          const parsed = parseBitgetError(resp.data.code, resp.data.msg);
          warnings.push(`Earn: ${parsed.title} (verifique se a chave tem permissão de leitura Earn).`);
        }
      }

      if (category === 'all') {
        warnings.push('Bots/Grid da Bitget não possuem leitura consolidada nesta versão.');
      }
    }

    // ─── GATE.IO v4 ───
    else if (exchangeKey === 'gate') {
      if (want('spot')) {
        const resp = await callGateSigned(creds, 'GET', '/api/v4/spot/accounts');
        if (resp.isGeoBlocked) {
          recordParsedError('Spot', buildGeoBlockError('Gate.io', resp.status), true);
        } else if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push('Spot');
          resp.data.forEach((item: any, idx: number) => {
            const coin = String(item.currency || '').toUpperCase();
            const free = parseFloat(item.available || '0');
            const locked = parseFloat(item.locked || '0');
            pushBalance(`gate-spot-${coin}-${idx}`, coin, free, locked, 'Spot');
          });
        } else {
          const parsed = parseGateError(resp.data?.label, resp.data?.message || resp.error);
          recordParsedError('Spot', parsed, category === 'spot' || !parsed.isPermissionError);
        }
      }

      if (want('futures')) {
        const [accResp, posResp, multMap] = await Promise.all([
          callGateSigned(creds, 'GET', '/api/v4/futures/usdt/accounts'),
          callGateSigned(creds, 'GET', '/api/v4/futures/usdt/positions'),
          getGateQuantoMultipliers(creds.isTestnet),
        ]);

        if (accResp.ok && accResp.data && typeof accResp.data === 'object') {
          checkedEndpoints.push('Futuros USDT');
          const total = parseFloat(accResp.data.total || '0');
          const free = parseFloat(accResp.data.available || '0');
          const posMargin = parseFloat(accResp.data.position_margin || '0') + parseFloat(accResp.data.order_margin || '0');
          const unPnl = parseFloat(accResp.data.unrealised_pnl || '0');
          const equity = total + unPnl;
          if (Math.abs(equity) > 0.000001 || total > 0) {
            rawItems.push({
              id: 'gate-fut-acc-USDT',
              asset: 'USDT (Margem Futuros)',
              free: toFixedNum(free, 8),
              locked: toFixedNum(posMargin, 8),
              total: toFixedNum(equity, 8),
              current_price: 1,
              usd_value: toFixedNum(equity, 2),
              exchange: inst.nome,
              account_type: 'Futuros',
              unrealized_pnl: toFixedNum(unPnl, 4),
              margin_coin: 'USDT',
            });
          }
        } else if (String(accResp.data?.label || '').toUpperCase() === 'USER_NOT_FOUND') {
          checkedEndpoints.push('Futuros USDT');
          warnings.push('Futuros USDT: conta de futuros ainda não ativada ou sem movimentação na Gate.io.');
        } else if (accResp.data?.label || accResp.error) {
          const parsed = parseGateError(accResp.data?.label, accResp.data?.message || accResp.error);
          recordParsedError('Futuros USDT', parsed, category === 'futures' && !parsed.isPermissionError);
        }

        if (posResp.ok && Array.isArray(posResp.data)) {
          posResp.data.forEach((pos: any, idx: number) => {
            const rawSize = parseFloat(pos.size || '0');
            if (!Number.isFinite(rawSize) || rawSize === 0) return;
            const contract = String(pos.contract || '').toUpperCase();
            const mult = multMap.get(contract) || 1;
            const qtyCoin = Math.abs(rawSize) * mult;
            const side: 'Long' | 'Short' = rawSize > 0 ? 'Long' : 'Short';
            const entry = parseFloat(pos.entry_price || '0');
            const mark = parseFloat(pos.mark_price || '0');
            const rawLev = parseFloat(pos.leverage || '0');
            const crossLev = parseFloat(pos.cross_leverage_limit || '0');
            const lev = rawLev > 0 ? rawLev : crossLev > 0 ? crossLev : 1;
            const liq = parseFloat(pos.liq_price || '0');
            const unPnl = parseFloat(pos.unrealised_pnl || '0');
            const margin = parseFloat(pos.margin || '0');
            const cur = mark > 0 ? mark : entry;
            rawItems.push({
              id: `gate-pos-${contract}-${side}-${idx}`,
              asset: `${contract.replace('_', '')} [${side} ${lev}x]`,
              free: toFixedNum(qtyCoin, 8),
              locked: 0,
              total: toFixedNum(qtyCoin, 8),
              current_price: cur,
              entry_price: entry > 0 ? entry : undefined,
              usd_value: toFixedNum(qtyCoin * cur, 2),
              exchange: inst.nome,
              account_type: 'Futuros',
              unrealized_pnl: toFixedNum(unPnl, 4),
              leverage: lev,
              liquidation_price: liq > 0 ? liq : undefined,
              margin: margin > 0 ? toFixedNum(margin, 4) : undefined,
              margin_coin: 'USDT',
              side,
              is_position: true,
            });
          });
        }
      }

      if (want('earn')) {
        const resp = await callGateSigned(creds, 'GET', '/api/v4/earn/uni/lends');
        if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push('Earn');
          resp.data.forEach((item: any, idx: number) => {
            const coin = String(item.currency || '').toUpperCase();
            const amount = parseFloat(item.current_amount ?? item.amount ?? '0');
            if (coin && amount > 0) {
              pushBalance(`gate-earn-${coin}-${idx}`, coin, amount, 0, 'Earn');
            }
          });
        } else if (resp.data?.label) {
          warnings.push(`Earn: ${resp.data.message || resp.data.label} (ative permissão Read Only em Earn/Simple Earn se desejar ler).`);
        }
      }
    }

    // ─── OKX v5 ───
    else if (exchangeKey === 'okx') {
      if (want('spot') || want('futures')) {
        const balResp = await callOkxSigned(creds, 'GET', '/api/v5/account/balance');
        if (balResp.isGeoBlocked) {
          recordParsedError('Trading', buildGeoBlockError('OKX', balResp.status), true);
        } else if (balResp.ok && String(balResp.data?.code) === '0') {
          checkedEndpoints.push('Trading');
          const details = Array.isArray(balResp.data?.data?.[0]?.details) ? balResp.data.data[0].details : [];
          details.forEach((d: any, idx: number) => {
            const coin = String(d.ccy || '').toUpperCase();
            const eq = parseFloat(d.eq || '0');
            const free = parseFloat(d.availBal || '0');
            const locked = parseFloat(d.frozenBal || '0');
            const eqUsd = parseFloat(d.eqUsd || '0');
            if (eq > 0.00000001) {
              const inferredPrice = eqUsd > 0 && eq > 0 ? eqUsd / eq : undefined;
              pushBalance(`okx-spot-${coin}-${idx}`, coin, free, locked, 'Spot', undefined, eq, inferredPrice);
            }
          });
        } else if (balResp.data?.code) {
          recordParsedError('Trading', parseOkxError(String(balResp.data.code), balResp.data.msg), true);
        }
      }

      if (want('funding')) {
        const fundResp = await callOkxSigned(creds, 'GET', '/api/v5/asset/balances');
        if (fundResp.ok && String(fundResp.data?.code) === '0' && Array.isArray(fundResp.data?.data)) {
          checkedEndpoints.push('Funding');
          fundResp.data.data.forEach((d: any, idx: number) => {
            const coin = String(d.ccy || '').toUpperCase();
            pushBalance(`okx-fund-${coin}-${idx}`, coin, parseFloat(d.availBal || '0'), parseFloat(d.frozenBal || '0'), 'Funding');
          });
        }
      }

      if (want('futures')) {
        const [posResp, specs] = await Promise.all([
          callOkxSigned(creds, 'GET', '/api/v5/account/positions'),
          getOkxSwapSpecs(),
        ]);
        if (posResp.ok && String(posResp.data?.code) === '0' && Array.isArray(posResp.data?.data)) {
          checkedEndpoints.push('Posições');
          posResp.data.data.forEach((pos: any, idx: number) => {
            const rawPos = parseFloat(pos.pos || '0');
            if (!Number.isFinite(rawPos) || rawPos === 0) return;
            const instId = String(pos.instId || '').toUpperCase();
            const spec = specs.get(instId);
            const qty = spec ? Math.abs(rawPos) * spec.ctVal : Math.abs(rawPos);
            const side: 'Long' | 'Short' =
              pos.posSide === 'short' || (pos.posSide === 'net' && rawPos < 0) ? 'Short' : 'Long';
            const entry = parseFloat(pos.avgPx || '0');
            const mark = parseFloat(pos.markPx || '0');
            const lev = parseFloat(pos.lever || '1');
            const upl = parseFloat(pos.upl || '0');
            const liq = parseFloat(pos.liqPx || '0');
            const notional = parseFloat(pos.notionalUsd || '0');
            rawItems.push({
              id: `okx-pos-${instId}-${side}-${idx}`,
              asset: `${instId.replace('-SWAP', '').replace(/-/g, '')} [${side} ${lev}x]`,
              free: toFixedNum(qty, 8),
              locked: 0,
              total: toFixedNum(qty, 8),
              current_price: mark > 0 ? mark : entry,
              entry_price: entry > 0 ? entry : undefined,
              usd_value: toFixedNum(notional > 0 ? notional : qty * (mark || entry), 2),
              exchange: inst.nome,
              account_type: 'Futuros',
              unrealized_pnl: toFixedNum(upl, 4),
              leverage: lev,
              liquidation_price: liq > 0 ? liq : undefined,
              margin: parseFloat(pos.margin || '0') || undefined,
              side,
              is_position: true,
            });
          });
        }
      }
    }

    // ─── MEXC v3 / mexc-cli ───
    else if (exchangeKey === 'mexc') {
      const { mode, resp, account, cliResp } = await fetchMexcAccountAuto(creds);
      if (!account) {
        if (resp.isGeoBlocked && (!cliResp || cliResp.isGeoBlocked)) {
          recordParsedError('Spot', buildGeoBlockError('MEXC', resp.status), true);
        } else {
          const errResp =
            cliResp &&
            (getMexcResponseCode(cliResp) === 700006 ||
              getMexcResponseCode(cliResp) === 406 ||
              getMexcResponseCode(cliResp) === 700007)
              ? cliResp
              : resp;
          recordParsedError(
            'Spot',
            parseBinanceLikeError('MEXC', getMexcResponseCode(errResp), getMexcResponseMessage(errResp)),
            true
          );
        }
      } else {
        const collectedByCoin = new Map<string, number>();
        const trackMexcBalance = (
          id: string,
          coin: string,
          free: number,
          locked: number,
          accountType: FetchedExchangeBalance['account_type'],
          extra?: Partial<FetchedExchangeBalance>,
          totalOverride?: number,
          fallbackPrice?: number
        ) => {
          const cleanCoin = coin.toUpperCase().trim();
          const effectiveTotal = totalOverride !== undefined && Number.isFinite(totalOverride) ? totalOverride : free + locked;
          if (!cleanCoin || effectiveTotal <= 0.00000001) return;
          collectedByCoin.set(cleanCoin, (collectedByCoin.get(cleanCoin) || 0) + effectiveTotal);
          pushBalance(id, cleanCoin, free, locked, accountType, extra, effectiveTotal, fallbackPrice);
        };

        const pushContractAssetsResp = (cResp: ProxyResponse | null): number => {
          if (!cResp || isMexcLogicalError(cResp) || !Array.isArray(cResp.data?.data)) return 0;
          let added = 0;
          cResp.data.data.forEach((a: any, idx: number) => {
            const coin = String(a.currency || '').toUpperCase().trim();
            if (!coin) return;
            const available = parseFloat(a.availableBalance ?? a.availableCash ?? '0');
            const frozen = parseFloat(a.frozenBalance ?? '0');
            const posMargin = parseFloat(a.positionMargin ?? '0');
            const unrealized = parseFloat(a.unrealized ?? '0');
            const equity = parseFloat(a.equity ?? '0');
            const cash = parseFloat(a.cashBalance ?? '0');
            const total =
              Number.isFinite(equity) && equity > 0
                ? equity
                : Number.isFinite(cash) && cash > 0
                ? cash
                : available + frozen + posMargin;
            if (!Number.isFinite(total) || total <= 0.00000001) return;
            const free = Number.isFinite(available) ? Math.max(0, available) : 0;
            const locked = Math.max(0, frozen + posMargin || total - free);
            trackMexcBalance(
              `mexc-fut-${coin}-${idx}`,
              coin,
              free,
              locked,
              'Futuros',
              Number.isFinite(unrealized) && unrealized !== 0 ? { unrealized_pnl: toFixedNum(unrealized, 4) } : undefined,
              total
            );
            added += 1;
          });
          return added;
        };

        if (mode === 'v3') {
          if (want('spot')) {
            checkedEndpoints.push('Spot');
            account.balances.forEach((b: any, idx: number) => {
              const free = parseFloat(b.free ?? b.available ?? '0');
              const locked = parseFloat(b.locked ?? b.frozen ?? '0');
              trackMexcBalance(`mexc-spot-${b.asset}-${idx}`, String(b.asset || ''), free, locked, 'Spot');
            });
          }
          if (want('futures')) {
            const cResp = await callMexcContractAssets(creds);
            if (!isMexcLogicalError(cResp) && Array.isArray(cResp.data?.data)) {
              checkedEndpoints.push('Futuros');
              pushContractAssetsResp(cResp);
            } else if (category === 'futures') {
              warnings.push('Futuros: não foi possível consultar na chave OpenAPI padrão (verifique permissão de Futuros).');
            }
          }
          if (category === 'funding' || category === 'earn' || category === 'bots') {
            warnings.push('Carteiras Fiat/OTC, Earn e Bots da MEXC estão disponíveis com chaves do tipo "mexc-cli".');
          }
        } else {
          // Modo mexc-cli: consulta todas as subcarteiras suportadas em paralelo + Visão Geral para reconciliação
          const [
            spotDetailResp,
            contractResp,
            futuresDetailResp,
            otcResp,
            financialResp,
            robotResp,
            strategyResp,
            overviewResp,
          ] = await Promise.all([
            want('spot') ? callMexcCliSigned(creds, 'GET', '/api/v3/account/assets/spot') : Promise.resolve(null),
            want('futures') ? callMexcCliSigned(creds, 'GET', '/api/v1/private/account/assets') : Promise.resolve(null),
            want('futures') ? callMexcCliSigned(creds, 'GET', '/api/v3/account/assets/futures') : Promise.resolve(null),
            want('funding') ? callMexcCliSigned(creds, 'GET', '/api/v3/account/assets/otc') : Promise.resolve(null),
            want('earn') ? callMexcCliSigned(creds, 'GET', '/api/v3/account/assets/financial') : Promise.resolve(null),
            want('bots') ? callMexcCliSigned(creds, 'GET', '/api/v3/account/assets/robot') : Promise.resolve(null),
            want('bots') ? callMexcCliSigned(creds, 'GET', '/api/v3/account/assets/strategy') : Promise.resolve(null),
            category === 'all' ? callMexcCliSigned(creds, 'GET', '/api/v3/account/overview') : Promise.resolve(null),
          ]);

          const noteSubWalletIssue = (label: string, r: ProxyResponse | null) => {
            if (!r) return;
            if (isMexcPermissionDenied(r)) {
              warnings.push(`${label}: permissão de leitura não habilitada nesta chave API (habilite na MEXC se tiver saldo lá).`);
            }
          };

          // 1. Spot (/api/v3/account + merge sem duplicar com /api/v3/account/assets/spot para capturar fiat/frios)
          if (want('spot')) {
            const spotMap = new Map<string, MexcParsedAssetRow>();
            account.balances.forEach((b: any) => {
              const coin = String(b.asset || '').toUpperCase().trim();
              const free = parseFloat(b.free ?? b.available ?? '0');
              const locked = parseFloat(b.locked ?? b.frozen ?? '0');
              const cleanFree = Number.isFinite(free) ? Math.max(0, free) : 0;
              const cleanLocked = Number.isFinite(locked) ? Math.max(0, locked) : 0;
              const total = cleanFree + cleanLocked;
              if (coin && total > 1e-10) {
                spotMap.set(coin, { coin, free: cleanFree, locked: cleanLocked, total });
              }
            });
            let usedSpotDetail = false;
            if (spotDetailResp && !isMexcLogicalError(spotDetailResp)) {
              const parsed = extractMexcAssetRows(spotDetailResp.data, 'assets');
              if (parsed.foundCollection) {
                usedSpotDetail = true;
                for (const row of parsed.rows) {
                  const existing = spotMap.get(row.coin);
                  if (!existing) {
                    spotMap.set(row.coin, row);
                  } else if (row.total > existing.total + Math.max(1e-8, existing.total * 0.0001)) {
                    const free = row.free > 0 ? row.free : existing.free;
                    const locked = Math.max(row.locked, row.total - free, existing.locked);
                    spotMap.set(row.coin, {
                      coin: row.coin,
                      free,
                      locked,
                      total: row.total,
                      fallbackPrice: row.fallbackPrice ?? existing.fallbackPrice,
                    });
                  } else if (row.fallbackPrice && !existing.fallbackPrice) {
                    existing.fallbackPrice = row.fallbackPrice;
                  }
                }
              }
            }
            checkedEndpoints.push(usedSpotDetail ? 'Spot (mexc-cli)' : 'Spot');
            let idx = 0;
            for (const row of spotMap.values()) {
              trackMexcBalance(
                `mexc-spot-${row.coin}-${idx++}`,
                row.coin,
                row.free,
                row.locked,
                'Spot',
                undefined,
                row.total,
                row.fallbackPrice
              );
            }
          }

          // 2. Futuros (contract/assets primário; fallback assets/futures apenas se primário falhar ou vier vazio)
          if (want('futures')) {
            const contractOk = Boolean(contractResp && !isMexcLogicalError(contractResp) && Array.isArray(contractResp.data?.data));
            const contractCount = contractOk ? pushContractAssetsResp(contractResp) : 0;
            if (contractOk && contractCount > 0) {
              checkedEndpoints.push('Futuros');
            } else if (futuresDetailResp && !isMexcLogicalError(futuresDetailResp)) {
              const parsed = extractMexcAssetRows(futuresDetailResp.data, 'assets');
              if (parsed.foundCollection) {
                checkedEndpoints.push('Futuros');
                parsed.rows.forEach((row, idx) => {
                  trackMexcBalance(`mexc-fut-${row.coin}-${idx}`, row.coin, row.free, row.locked, 'Futuros', undefined, row.total, row.fallbackPrice);
                });
              } else if (contractOk) {
                checkedEndpoints.push('Futuros');
              }
            } else if (contractOk) {
              checkedEndpoints.push('Futuros');
            } else {
              noteSubWalletIssue('Futuros', contractResp || futuresDetailResp);
            }
          }

          // 3. Funding / Fiat (OTC — ex: BRL)
          if (want('funding')) {
            if (otcResp && !isMexcLogicalError(otcResp)) {
              const parsed = extractMexcAssetRows(otcResp.data, 'assets');
              if (parsed.foundCollection) {
                checkedEndpoints.push('Fiat/OTC');
                parsed.rows.forEach((row, idx) => {
                  trackMexcBalance(`mexc-otc-${row.coin}-${idx}`, row.coin, row.free, row.locked, 'Funding', undefined, row.total, row.fallbackPrice);
                });
              }
            } else {
              noteSubWalletIssue('Fiat/OTC', otcResp);
            }
          }

          // 4. Earn / Financial (positions[] com positionQuantity / positionUsdtQuantity)
          if (want('earn')) {
            let earnRows: MexcParsedAssetRow[] = [];
            let earnChecked = false;
            if (financialResp && !isMexcLogicalError(financialResp)) {
              const parsed = extractMexcAssetRows(financialResp.data, 'positions', true);
              if (parsed.foundCollection) {
                earnChecked = true;
                earnRows = parsed.rows;
              }
            }
            if (!earnChecked || earnRows.length === 0) {
              const finPosResp = await callMexcCliSigned(creds, 'GET', '/api/v3/financial/cli/common/member/positions');
              if (!isMexcLogicalError(finPosResp)) {
                const rawList = Array.isArray(finPosResp.data?.data)
                  ? finPosResp.data.data
                  : Array.isArray(finPosResp.data?.data?.list)
                  ? finPosResp.data.data.list
                  : Array.isArray(finPosResp.data?.data?.positions)
                  ? finPosResp.data.data.positions
                  : Array.isArray(finPosResp.data?.positions)
                  ? finPosResp.data.positions
                  : null;
                if (rawList) {
                  const parsed = extractMexcAssetRows({ positions: rawList }, 'positions', true);
                  earnChecked = true;
                  if (parsed.rows.length > 0) earnRows = parsed.rows;
                }
              } else if (!earnChecked) {
                noteSubWalletIssue('Earn', financialResp);
              }
            }
            if (earnChecked) {
              checkedEndpoints.push('Earn');
              const earnSum = new Map<string, MexcParsedAssetRow>();
              for (const row of earnRows) {
                const prev = earnSum.get(row.coin);
                if (!prev) {
                  earnSum.set(row.coin, { ...row });
                } else {
                  const newTotal = prev.total + row.total;
                  earnSum.set(row.coin, {
                    coin: row.coin,
                    free: prev.free + row.free,
                    locked: prev.locked + row.locked,
                    total: newTotal,
                    fallbackPrice: row.fallbackPrice ?? prev.fallbackPrice,
                  });
                }
              }
              let idx = 0;
              for (const row of earnSum.values()) {
                trackMexcBalance(`mexc-earn-${row.coin}-${idx++}`, row.coin, row.free, row.locked, 'Earn', undefined, row.total, row.fallbackPrice);
              }
            }
          }

          // 5. Bots & Strategy
          if (want('bots')) {
            const botSum = new Map<string, MexcParsedAssetRow>();
            let botChecked = false;
            for (const bResp of [robotResp, strategyResp]) {
              if (bResp && !isMexcLogicalError(bResp)) {
                const parsed = extractMexcAssetRows(bResp.data, 'assets');
                if (parsed.foundCollection) {
                  botChecked = true;
                  for (const row of parsed.rows) {
                    const prev = botSum.get(row.coin);
                    if (!prev) {
                      botSum.set(row.coin, { ...row });
                    } else {
                      botSum.set(row.coin, {
                        coin: row.coin,
                        free: prev.free + row.free,
                        locked: prev.locked + row.locked,
                        total: prev.total + row.total,
                        fallbackPrice: row.fallbackPrice ?? prev.fallbackPrice,
                      });
                    }
                  }
                }
              }
            }
            if (botChecked) {
              checkedEndpoints.push('Bots');
              let idx = 0;
              for (const row of botSum.values()) {
                trackMexcBalance(`mexc-bots-${row.coin}-${idx++}`, row.coin, row.free, row.locked, 'Bots', undefined, row.total, row.fallbackPrice);
              }
            }
          }

          // 6. Reconciliação com Visão Geral (currencyAssets — nunca overviews) para capturar subcarteiras restantes
          if (category === 'all' && overviewResp && !isMexcLogicalError(overviewResp)) {
            const parsed = extractMexcAssetRows(overviewResp.data, 'currencyAssets');
            if (parsed.foundCollection) {
              checkedEndpoints.push('Visão Geral');
              const reconciledCoins: string[] = [];
              parsed.rows.forEach((row, idx) => {
                const collected = collectedByCoin.get(row.coin) || 0;
                const diff = row.total - collected;
                if (row.total > 0.00000001 && diff > Math.max(1e-7, row.total * 0.001)) {
                  const freePart = collected === 0 ? row.free : diff;
                  const lockedPart = collected === 0 ? row.locked : 0;
                  trackMexcBalance(
                    `mexc-overview-${row.coin}-${idx}`,
                    row.coin,
                    freePart,
                    lockedPart,
                    'Funding',
                    undefined,
                    diff,
                    row.fallbackPrice
                  );
                  if (collected > 0) reconciledCoins.push(row.coin);
                }
              });
              if (reconciledCoins.length > 0) {
                warnings.push(
                  `Diferença encontrada na Visão Geral para ${reconciledCoins.join(', ')} (saldo em outra subcarteira MEXC, como Alpha/Copy/Staking) — incluída em Funding para bater o total.`
                );
              }
            } else if (overviewResp.data && typeof overviewResp.data === 'object') {
              const topKeys = Object.keys(overviewResp.data).slice(0, 8).join(', ');
              if (topKeys) {
                warnings.push(`Visão Geral MEXC retornou formato inesperado (${topKeys}).`);
              }
            }
          }
        }
      }
    }

    // ─── KUCOIN v2 ───
    else if (exchangeKey === 'kucoin') {
      const resp = await callKucoinSigned(creds, 'GET', '/api/v1/accounts');
      if (resp.isGeoBlocked) {
        recordParsedError('Contas', buildGeoBlockError('KuCoin', resp.status), true);
      } else if (resp.ok && String(resp.data?.code) === '200000' && Array.isArray(resp.data?.data)) {
        checkedEndpoints.push('Spot', 'Funding');
        resp.data.data.forEach((acc: any, idx: number) => {
          const type = String(acc.type || '').toLowerCase();
          const accountType: FetchedExchangeBalance['account_type'] = type === 'main' ? 'Funding' : 'Spot';
          if (category === 'spot' && accountType !== 'Spot') return;
          if (category === 'funding' && accountType !== 'Funding') return;
          pushBalance(
            `kucoin-${type}-${acc.currency}-${idx}`,
            String(acc.currency || '').toUpperCase(),
            parseFloat(acc.available || '0'),
            parseFloat(acc.holds || '0'),
            accountType,
            undefined,
            parseFloat(acc.balance || '0')
          );
        });
      } else {
        recordParsedError(
          'Contas',
          {
            title: `Erro KuCoin (${resp.data?.code || resp.status})`,
            detail: resp.data?.msg || resp.error,
            solution: 'Verifique API Key, Secret, Passphrase e restrição de IP.',
            isIpError: String(resp.data?.code) === '400006',
          },
          true
        );
      }
    }

    // ─── BINGX ───
    else if (exchangeKey === 'bingx') {
      if (want('spot')) {
        const resp = await callBingxSigned(creds, 'GET', '/openApi/spot/v1/account/balance');
        if (resp.ok && Number(resp.data?.code) === 0 && Array.isArray(resp.data?.data?.balances)) {
          checkedEndpoints.push('Spot');
          resp.data.data.balances.forEach((b: any, idx: number) => {
            pushBalance(`bingx-spot-${b.asset}-${idx}`, String(b.asset || '').toUpperCase(), parseFloat(b.free || '0'), parseFloat(b.locked || '0'), 'Spot');
          });
        } else {
          recordParsedError(
            'Spot',
            { title: `Erro BingX (${resp.data?.code ?? resp.status})`, detail: resp.data?.msg || resp.error, solution: 'Verifique credenciais e permissões.' },
            category === 'spot'
          );
        }
      }
      if (want('futures')) {
        const [balResp, posResp] = await Promise.all([
          callBingxSigned(creds, 'GET', '/openApi/swap/v2/user/balance'),
          callBingxSigned(creds, 'GET', '/openApi/swap/v2/user/positions'),
        ]);
        if (balResp.ok && Number(balResp.data?.code) === 0 && balResp.data?.data?.balance) {
          checkedEndpoints.push('Futuros');
          const b = balResp.data.data.balance;
          const coin = String(b.asset || 'USDT').toUpperCase();
          const eq = parseFloat(b.equity ?? b.balance ?? '0');
          if (eq > 0) {
            rawItems.push({
              id: `bingx-fut-${coin}`,
              asset: `${coin} (Margem Futuros)`,
              free: toFixedNum(parseFloat(b.availableMargin || '0'), 8),
              locked: toFixedNum(parseFloat(b.usedMargin || '0'), 8),
              total: toFixedNum(eq, 8),
              current_price: resolvePrice(coin, livePrices).price,
              usd_value: toFixedNum(eq, 2),
              exchange: inst.nome,
              account_type: 'Futuros',
              unrealized_pnl: toFixedNum(parseFloat(b.unrealizedProfit || '0'), 4),
              margin_coin: coin,
            });
          }
        }
        if (posResp.ok && Number(posResp.data?.code) === 0 && Array.isArray(posResp.data?.data)) {
          posResp.data.data.forEach((p: any, idx: number) => {
            const qty = Math.abs(parseFloat(p.positionAmt || '0'));
            if (!(qty > 0)) return;
            const side: 'Long' | 'Short' = String(p.positionSide || '').toUpperCase() === 'SHORT' ? 'Short' : 'Long';
            const entry = parseFloat(p.avgPrice || '0');
            const mark = parseFloat(p.markPrice || '0') || entry;
            const lev = parseFloat(p.leverage || '1');
            rawItems.push({
              id: `bingx-pos-${p.symbol}-${side}-${idx}`,
              asset: `${String(p.symbol || '').replace('-', '')} [${side} ${lev}x]`,
              free: toFixedNum(qty, 8),
              locked: 0,
              total: toFixedNum(qty, 8),
              current_price: mark,
              entry_price: entry > 0 ? entry : undefined,
              usd_value: toFixedNum(qty * mark, 2),
              exchange: inst.nome,
              account_type: 'Futuros',
              unrealized_pnl: toFixedNum(parseFloat(p.unrealizedProfit || '0'), 4),
              leverage: lev,
              liquidation_price: parseFloat(p.liquidationPrice || '0') || undefined,
              margin: parseFloat(p.initialMargin || '0') || undefined,
              side,
              is_position: true,
            });
          });
        }
      }
    }

    // ─── BINANCE / BINANCE.US ───
    else if (exchangeKey === 'binance' || exchangeKey === 'binance_us') {
      const isUs = exchangeKey === 'binance_us';
      const label = isUs ? 'Binance.US' : 'Binance';
      const spotProxy = isUs
        ? '/api/proxy/binance-us'
        : creds.isTestnet
        ? '/api/proxy/binance-testnet'
        : '/api/proxy/binance';
      const fapiProxy = creds.isTestnet ? '/api/proxy/binance-fapi-testnet' : '/api/proxy/binance-fapi';

      if (want('spot')) {
        const resp = await callBinanceSigned(creds, spotProxy, '/api/v3/time', 'GET', '/api/v3/account');
        if (resp.isGeoBlocked) {
          recordParsedError('Spot', buildGeoBlockError(label, resp.status), !creds.isTestnet || category === 'spot');
        } else if (resp.ok && Array.isArray(resp.data?.balances)) {
          checkedEndpoints.push('Spot');
          resp.data.balances.forEach((b: any, idx: number) => {
            pushBalance(`binance-spot-${b.asset}-${idx}`, String(b.asset || '').toUpperCase(), parseFloat(b.free || '0'), parseFloat(b.locked || '0'), 'Spot');
          });
        } else {
          recordParsedError('Spot', parseBinanceLikeError(label, resp.data?.code, resp.data?.msg || resp.error), category === 'spot');
        }
      }

      if (!isUs && want('futures')) {
        const resp = await callBinanceSigned(creds, fapiProxy, '/fapi/v1/time', 'GET', '/fapi/v2/account');
        if (resp.isGeoBlocked) {
          recordParsedError('Futuros', buildGeoBlockError(label, resp.status), category === 'futures');
        } else if (resp.ok && resp.data) {
          checkedEndpoints.push('Futuros USDT-M');
          const assets = Array.isArray(resp.data.assets) ? resp.data.assets : [];
          assets.forEach((a: any, idx: number) => {
            const wallet = parseFloat(a.walletBalance || '0');
            const avail = parseFloat(a.availableBalance || '0');
            const unPnl = parseFloat(a.unrealizedProfit || '0');
            if (wallet > 0.000001) {
              const coin = String(a.asset || 'USDT').toUpperCase();
              const resolved = resolvePrice(coin, livePrices);
              rawItems.push({
                id: `binance-fut-${coin}-${idx}`,
                asset: `${coin} (Margem Futuros)`,
                free: toFixedNum(avail, 8),
                locked: toFixedNum(Math.max(0, wallet - avail), 8),
                total: toFixedNum(wallet, 8),
                current_price: resolved.price,
                usd_value: toFixedNum(wallet * resolved.price, 2),
                exchange: inst.nome,
                account_type: 'Futuros',
                unrealized_pnl: toFixedNum(unPnl, 4),
                margin_coin: coin,
              });
            }
          });
          const positions = Array.isArray(resp.data.positions) ? resp.data.positions : [];
          positions.forEach((p: any, idx: number) => {
            const amt = parseFloat(p.positionAmt || '0');
            if (!Number.isFinite(amt) || amt === 0) return;
            const qty = Math.abs(amt);
            const side: 'Long' | 'Short' = amt > 0 ? 'Long' : 'Short';
            const entry = parseFloat(p.entryPrice || '0');
            const lev = parseFloat(p.leverage || '1');
            const cur = resolvePrice(splitSymbolBase(String(p.symbol || '')), livePrices, entry).price;
            rawItems.push({
              id: `binance-pos-${p.symbol}-${side}-${idx}`,
              asset: `${p.symbol} [${side} ${lev}x]`,
              free: toFixedNum(qty, 8),
              locked: 0,
              total: toFixedNum(qty, 8),
              current_price: cur,
              entry_price: entry > 0 ? entry : undefined,
              usd_value: toFixedNum(qty * cur, 2),
              exchange: inst.nome,
              account_type: 'Futuros',
              unrealized_pnl: toFixedNum(parseFloat(p.unrealizedProfit || '0'), 4),
              leverage: lev,
              side,
              is_position: true,
            });
          });
        }
      }

      if (!isUs && !creds.isTestnet && want('funding') && !isGeoBlocked) {
        const resp = await callBinanceSigned(creds, spotProxy, '/api/v3/time', 'POST', '/sapi/v1/asset/get-funding-asset');
        if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push('Funding');
          resp.data.forEach((f: any, idx: number) => {
            pushBalance(`binance-fund-${f.asset}-${idx}`, String(f.asset || '').toUpperCase(), parseFloat(f.free || '0'), parseFloat(f.locked || '0'), 'Funding');
          });
        }
      }

      if (!isUs && !creds.isTestnet && want('earn') && !isGeoBlocked) {
        const resp = await callBinanceSigned(creds, spotProxy, '/api/v3/time', 'GET', '/sapi/v1/simple-earn/flexible/position');
        if (resp.ok && Array.isArray(resp.data?.rows)) {
          checkedEndpoints.push('Earn');
          resp.data.rows.forEach((r: any, idx: number) => {
            pushBalance(`binance-earn-${r.asset}-${idx}`, String(r.asset || '').toUpperCase(), parseFloat(r.totalAmount || '0'), 0, 'Earn');
          });
        }
      }
    }

    // ─── BYBIT v5 ───
    else if (exchangeKey === 'bybit') {
      if (want('spot') || want('futures')) {
        const resp = await callBybitSigned(creds, '/v5/account/wallet-balance', 'accountType=UNIFIED');
        if (resp.isGeoBlocked) {
          recordParsedError('Unified', buildGeoBlockError('Bybit', resp.status), true);
        } else if (resp.ok && Number(resp.data?.retCode) === 0) {
          checkedEndpoints.push('Unified');
          const coins = Array.isArray(resp.data?.result?.list?.[0]?.coin) ? resp.data.result.list[0].coin : [];
          coins.forEach((c: any, idx: number) => {
            const sym = String(c.coin || '').toUpperCase();
            const wallet = parseFloat(c.walletBalance || '0');
            const locked = parseFloat(c.locked || '0');
            const free = Math.max(0, wallet - locked);
            const usd = parseFloat(c.usdValue || '0');
            pushBalance(`bybit-uni-${sym}-${idx}`, sym, free, locked, 'Spot', undefined, wallet, wallet > 0 && usd > 0 ? usd / wallet : undefined);
          });
        } else {
          recordParsedError(
            'Unified',
            { title: `Erro Bybit (${resp.data?.retCode ?? resp.status})`, detail: resp.data?.retMsg || resp.error, solution: 'Verifique API Key, Secret e permissões Read-Only.' },
            true
          );
        }
      }
      if (want('futures') && !isGeoBlocked) {
        const posResp = await callBybitSigned(creds, '/v5/position/list', 'category=linear&settleCoin=USDT');
        if (posResp.ok && Number(posResp.data?.retCode) === 0 && Array.isArray(posResp.data?.result?.list)) {
          checkedEndpoints.push('Posições');
          posResp.data.result.list.forEach((p: any, idx: number) => {
            const qty = parseFloat(p.size || '0');
            if (!(qty > 0)) return;
            const side: 'Long' | 'Short' = String(p.side || '').toLowerCase() === 'sell' ? 'Short' : 'Long';
            const entry = parseFloat(p.avgPrice || '0');
            const mark = parseFloat(p.markPrice || '0') || entry;
            const lev = parseFloat(p.leverage || '1');
            rawItems.push({
              id: `bybit-pos-${p.symbol}-${side}-${idx}`,
              asset: `${p.symbol} [${side} ${lev}x]`,
              free: toFixedNum(qty, 8),
              locked: 0,
              total: toFixedNum(qty, 8),
              current_price: mark,
              entry_price: entry > 0 ? entry : undefined,
              usd_value: toFixedNum(qty * mark, 2),
              exchange: inst.nome,
              account_type: 'Futuros',
              unrealized_pnl: toFixedNum(parseFloat(p.unrealisedPnl || '0'), 4),
              leverage: lev,
              liquidation_price: parseFloat(p.liqPrice || '0') || undefined,
              side,
              is_position: true,
            });
          });
        }
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Erro inesperado ao consultar saldos.');
  }

  // Filtragem
  let filtered = rawItems;
  if (category === 'spot') filtered = filtered.filter((b) => b.account_type === 'Spot');
  else if (category === 'futures') filtered = filtered.filter((b) => b.account_type === 'Futuros');
  else if (category === 'bots') filtered = filtered.filter((b) => b.account_type === 'Bots');
  else if (category === 'funding') filtered = filtered.filter((b) => b.account_type === 'Funding');
  else if (category === 'earn') filtered = filtered.filter((b) => b.account_type === 'Earn');

  if (filter) {
    filtered = filtered.filter((b) => b.asset.toUpperCase().includes(filter));
  }

  let hiddenSmallCount = 0;
  if (options.hideSmallBalances) {
    const before = filtered.length;
    // Não oculta posições abertas nem tokens cujo preço ao vivo não foi localizado (evita esconder saldo real)
    filtered = filtered.filter((b) => b.is_position || b.price_missing || b.usd_value >= 1.0);
    hiddenSmallCount = before - filtered.length;
  }

  filtered.sort((a, b) => b.usd_value - a.usd_value);

  return {
    ok: checkedEndpoints.length > 0 && errors.length === 0 ? true : checkedEndpoints.length > 0,
    items: filtered,
    errors,
    warnings,
    checkedEndpoints,
    exchangeKey,
    fetchedAt,
    isGeoBlocked,
    isIpError,
    guidanceSolution,
    hiddenSmallCount,
  };
}

// ─── 3. BUSCA REAL DE HISTÓRICO DE TRADES (SEM DADOS FICTÍCIOS) ───

export async function fetchExchangeTrades(
  inst: Instituicao,
  options: FetchTradesOptions
): Promise<FetchExchangeTradesResult> {
  const exchangeKey = detectExchangeKey(inst.nome);
  const profile = EXCHANGE_PROFILES[exchangeKey];
  const creds = makeCredentials(inst);
  const category = options.accountCategory;
  const filter = (options.coinFilter || '').toUpperCase().trim();
  const fetchedAt = new Date().toISOString();

  const errors: string[] = [];
  const warnings: string[] = [];
  const checkedEndpoints: string[] = [];
  let isGeoBlocked = false;
  let isIpError = false;
  let guidanceSolution: string | undefined;

  if (!profile.apiSupported) {
    return {
      ok: false,
      items: [],
      errors: [profile.recommendedPermissions],
      warnings: [],
      checkedEndpoints: [],
      exchangeKey,
      fetchedAt,
    };
  }

  if (!creds.apiKey || !creds.apiSecret || (profile.requiresPassphrase && !creds.passphrase)) {
    return {
      ok: false,
      items: [],
      errors: ['Credenciais incompletas. Informe API Key, API Secret' + (profile.requiresPassphrase ? ' e Passphrase.' : '.')],
      warnings: [],
      checkedEndpoints: [],
      exchangeKey,
      fetchedAt,
    };
  }

  if (category === 'funding' || category === 'earn' || category === 'bots') {
    return {
      ok: true,
      items: [],
      errors: [],
      warnings: ['Histórico de trades está disponível para as categorias Spot, Futuros ou Consolidado.'],
      checkedEndpoints: [],
      exchangeKey,
      fetchedAt,
    };
  }

  const livePrices = await fetchCurrentPrices(exchangeKey);
  const items: FetchedExchangeTrade[] = [];

  const wantSpot = (category === 'all' || category === 'spot') && profile.supportedTradeCategories.includes('spot');
  const wantFut = (category === 'all' || category === 'futures') && profile.supportedTradeCategories.includes('futures');

  const feeToUsd = (feeAmount: number, feeCoin: string): number => {
    const abs = Math.abs(feeAmount);
    if (!Number.isFinite(abs) || abs === 0) return 0;
    const { price } = resolvePrice(feeCoin || 'USDT', livePrices);
    return toFixedNum(price > 0 ? abs * price : abs, 8);
  };

  try {
    // ─── BITGET v2 ───
    if (exchangeKey === 'bitget') {
      const startMs = timeframeToStartMs(options.timeframe, 90);
      const endMs = Date.now();
      if (options.timeframe === 'all') {
        warnings.push('A API da Bitget limita o histórico de execuções aos últimos 90 dias por consulta.');
      }

      if (wantSpot) {
        const qs = new URLSearchParams({ limit: '100' });
        if (startMs) qs.set('startTime', String(startMs));
        qs.set('endTime', String(endMs));
        if (filter) qs.set('symbol', filter.endsWith('USDT') ? filter : `${filter}USDT`);

        const resp = await callBitgetSigned(creds, 'GET', `/api/v2/spot/trade/fills?${qs.toString()}`);
        if (resp.ok && String(resp.data?.code) === '00000' && Array.isArray(resp.data?.data)) {
          checkedEndpoints.push('Spot');
          resp.data.data.forEach((t: any, idx: number) => {
            const sym = String(t.symbol || '');
            const price = parseFloat(t.priceAvg ?? t.price ?? '0');
            const qty = parseFloat(t.size || '0');
            const total = parseFloat(t.amount || '0') || price * qty;
            const side = String(t.side || '').toLowerCase();
            const isBuy = side === 'buy';
            const feeCoin = String(t.feeDetail?.feeCoin || 'USDT').toUpperCase();
            const rawFee = Math.abs(parseFloat(t.feeDetail?.totalFee ?? t.fee ?? '0'));
            const cTime = parseInt(String(t.cTime || Date.now()), 10);
            items.push({
              id: `bg-spot-${t.tradeId || t.orderId || idx}`,
              order_id: t.orderId,
              data_hora: new Date(cTime).toISOString(),
              symbol: sym,
              moeda: splitSymbolBase(sym),
              tipo: isBuy ? 'Compra' : 'Venda',
              tipo_operacao: isBuy ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(total, 6),
              taxa_usd: feeToUsd(rawFee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: rawFee,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Spot',
              role: t.tradeScope === 'maker' ? 'Maker' : t.tradeScope === 'taker' ? 'Taker' : undefined,
            });
          });
        } else if (resp.data?.code) {
          const parsed = parseBitgetError(resp.data.code, resp.data.msg);
          if (category === 'spot') errors.push(`Spot: ${parsed.title} — ${parsed.detail}`);
          else warnings.push(`Spot: ${parsed.title}`);
          if (parsed.isIpError) isIpError = true;
          guidanceSolution = guidanceSolution || parsed.solution;
        }
      }

      if (wantFut) {
        const qs = new URLSearchParams({ productType: 'USDT-FUTURES', limit: '100' });
        if (startMs) qs.set('startTime', String(startMs));
        qs.set('endTime', String(endMs));
        if (filter) qs.set('symbol', filter.endsWith('USDT') ? filter : `${filter}USDT`);

        const resp = await callBitgetSigned(creds, 'GET', `/api/v2/mix/order/fills?${qs.toString()}`);
        if (resp.ok && String(resp.data?.code) === '00000') {
          checkedEndpoints.push('Futuros USDT-M');
          const list = Array.isArray(resp.data?.data?.fillList)
            ? resp.data.data.fillList
            : Array.isArray(resp.data?.data)
            ? resp.data.data
            : [];
          list.forEach((t: any, idx: number) => {
            const sym = String(t.symbol || '');
            const price = parseFloat(t.price || '0');
            const qty = parseFloat(t.baseVolume ?? t.size ?? '0');
            const total = parseFloat(t.quoteVolume || '0') || price * qty;
            const side = String(t.side || '').toLowerCase();
            const isBuy = side === 'buy';
            const feeObj = Array.isArray(t.feeDetail) ? t.feeDetail[0] : t.feeDetail;
            const feeCoin = String(feeObj?.feeCoin || 'USDT').toUpperCase();
            const rawFee = Math.abs(parseFloat(feeObj?.totalFee ?? t.fee ?? '0'));
            const profit = parseFloat(t.profit || '0');
            const tradeSide = String(t.tradeSide || '').toLowerCase();
            const isClose = tradeSide.includes('close');
            const cTime = parseInt(String(t.cTime || Date.now()), 10);
            items.push({
              id: `bg-fut-${t.tradeId || t.orderId || idx}`,
              order_id: t.orderId,
              data_hora: new Date(cTime).toISOString(),
              symbol: sym,
              moeda: splitSymbolBase(sym),
              tipo: isBuy ? 'Compra' : 'Venda',
              tipo_operacao: tradeSide.includes('short') ? 'Short' : tradeSide.includes('long') ? 'Long' : isBuy ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(total, 6),
              taxa_usd: feeToUsd(rawFee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: rawFee,
              realized_pnl: Number.isFinite(profit) && profit !== 0 ? toFixedNum(profit, 6) : undefined,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Futuros',
              role: t.tradeScope === 'maker' ? 'Maker' : t.tradeScope === 'taker' ? 'Taker' : undefined,
              is_close: isClose,
              estrategia_origem: isClose ? 'Fechamento Futuros' : undefined,
            });
          });
        } else if (resp.data?.code) {
          const parsed = parseBitgetError(resp.data.code, resp.data.msg);
          if (category === 'futures') errors.push(`Futuros: ${parsed.title} — ${parsed.detail}`);
          else warnings.push(`Futuros: ${parsed.title}`);
          if (parsed.isIpError) isIpError = true;
          guidanceSolution = guidanceSolution || parsed.solution;
        }
      }
    }

    // ─── GATE.IO v4 ───
    else if (exchangeKey === 'gate') {
      const startMs = timeframeToStartMs(options.timeframe, 180);
      const fromSec = startMs ? Math.floor(startMs / 1000) : undefined;
      const toSec = Math.floor(Date.now() / 1000);

      if (wantSpot) {
        const qs = new URLSearchParams({ limit: '100' });
        if (fromSec) {
          qs.set('from', String(fromSec));
          qs.set('to', String(toSec));
        }
        const resp = await callGateSigned(creds, 'GET', '/api/v4/spot/my_trades', qs.toString());
        if (resp.isGeoBlocked) {
          isGeoBlocked = true;
          const b = buildGeoBlockError('Gate.io', resp.status);
          errors.push(b.detail);
          guidanceSolution = b.solution;
        } else if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push('Spot');
          resp.data.forEach((t: any, idx: number) => {
            const pair = String(t.currency_pair || '');
            const price = parseFloat(t.price || '0');
            const qty = parseFloat(t.amount || '0');
            const isBuy = String(t.side || '').toLowerCase() === 'buy';
            const fee = Math.abs(parseFloat(t.fee || '0'));
            const feeCoin = String(t.fee_currency || 'USDT').toUpperCase();
            const tsMs = t.create_time_ms ? parseFloat(String(t.create_time_ms)) : parseFloat(String(t.create_time || '0')) * 1000;
            items.push({
              id: `gate-spot-${t.id || idx}`,
              order_id: t.order_id,
              data_hora: new Date(tsMs || Date.now()).toISOString(),
              symbol: pair.replace('_', '/'),
              moeda: splitSymbolBase(pair),
              tipo: isBuy ? 'Compra' : 'Venda',
              tipo_operacao: isBuy ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(price * qty, 6),
              taxa_usd: feeToUsd(fee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: fee,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Spot',
              role: t.role === 'maker' ? 'Maker' : t.role === 'taker' ? 'Taker' : undefined,
            });
          });
        } else if (resp.data?.label) {
          const parsed = parseGateError(resp.data.label, resp.data.message);
          if (category === 'spot') errors.push(`Spot: ${parsed.title} — ${parsed.detail}`);
          else warnings.push(`Spot: ${parsed.title}`);
          if (parsed.isIpError) isIpError = true;
          guidanceSolution = guidanceSolution || parsed.solution;
        }
      }

      if (wantFut && !isGeoBlocked) {
        const qs = new URLSearchParams({ limit: '100' });
        if (fromSec) {
          qs.set('from', String(fromSec));
          qs.set('to', String(toSec));
        }
        const [resp, multMap] = await Promise.all([
          callGateSigned(creds, 'GET', '/api/v4/futures/usdt/my_trades', qs.toString()),
          getGateQuantoMultipliers(creds.isTestnet),
        ]);
        if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push('Futuros USDT');
          resp.data.forEach((t: any, idx: number) => {
            const contract = String(t.contract || '').toUpperCase();
            const mult = multMap.get(contract) || 1;
            const rawSize = parseFloat(t.size || '0');
            const qtyCoin = Math.abs(rawSize) * mult;
            const price = parseFloat(t.price || '0');
            const isBuy = rawSize > 0;
            const fee = Math.abs(parseFloat(t.fee || '0'));
            const tsMs = parseFloat(String(t.create_time || '0')) * 1000;
            const closeSize = parseFloat(t.close_size || '0');
            const isClose = Number.isFinite(closeSize) && closeSize !== 0;
            items.push({
              id: `gate-fut-${t.id || idx}`,
              order_id: t.order_id,
              data_hora: new Date(tsMs || Date.now()).toISOString(),
              symbol: contract.replace('_', ''),
              moeda: splitSymbolBase(contract),
              tipo: isBuy ? 'Compra' : 'Venda',
              tipo_operacao: isClose ? (isBuy ? 'Short' : 'Long') : isBuy ? 'Long' : 'Short',
              preco: price,
              quantidade: toFixedNum(qtyCoin, 8),
              valor_total: toFixedNum(price * qtyCoin, 6),
              taxa_usd: toFixedNum(fee, 8),
              moeda_taxa: 'USDT',
              quantidade_taxa: fee,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Futuros',
              role: t.role === 'maker' ? 'Maker' : t.role === 'taker' ? 'Taker' : undefined,
              is_close: isClose,
              estrategia_origem: isClose ? `Fechamento (${t.role || 'Perp'})` : t.role ? `Perp ${t.role}` : undefined,
            });
          });
        } else if (String(resp.data?.label || '').toUpperCase() === 'USER_NOT_FOUND') {
          checkedEndpoints.push('Futuros USDT');
        } else if (resp.data?.label) {
          const parsed = parseGateError(resp.data.label, resp.data.message);
          if (category === 'futures') errors.push(`Futuros: ${parsed.title} — ${parsed.detail}`);
          else warnings.push(`Futuros: ${parsed.title}`);
        }
      }
    }

    // ─── OKX v5 ───
    else if (exchangeKey === 'okx') {
      const startMs = timeframeToStartMs(options.timeframe, 90);
      const endpoint = options.timeframe === '7d' ? '/api/v5/trade/fills' : '/api/v5/trade/fills-history';
      const [resp, specs] = await Promise.all([
        callOkxSigned(creds, 'GET', `${endpoint}?limit=100`),
        getOkxSwapSpecs(),
      ]);
      if (resp.ok && String(resp.data?.code) === '0' && Array.isArray(resp.data?.data)) {
        checkedEndpoints.push('Execuções OKX');
        resp.data.data.forEach((t: any, idx: number) => {
          const tsMs = parseInt(String(t.ts || Date.now()), 10);
          if (startMs && tsMs < startMs) return;
          const instId = String(t.instId || '').toUpperCase();
          const isFut = t.instType === 'SWAP' || t.instType === 'FUTURES';
          if (category === 'spot' && isFut) return;
          if (category === 'futures' && !isFut) return;
          const spec = isFut ? specs.get(instId) : undefined;
          const rawSz = parseFloat(t.fillSz || '0');
          const qty = spec ? rawSz * spec.ctVal : rawSz;
          const price = parseFloat(t.fillPx || '0');
          const isBuy = String(t.side || '').toLowerCase() === 'buy';
          const fee = Math.abs(parseFloat(t.fee || '0'));
          const feeCoin = String(t.feeCcy || 'USDT').toUpperCase();
          items.push({
            id: `okx-fill-${t.tradeId || t.billId || idx}`,
            order_id: t.ordId,
            data_hora: new Date(tsMs).toISOString(),
            symbol: instId,
            moeda: splitSymbolBase(instId),
            tipo: isBuy ? 'Compra' : 'Venda',
            tipo_operacao: isBuy ? 'Long' : 'Short',
            preco: price,
            quantidade: toFixedNum(qty, 8),
            valor_total: toFixedNum(price * qty, 6),
            taxa_usd: feeToUsd(fee, feeCoin),
            moeda_taxa: feeCoin,
            quantidade_taxa: fee,
            exchange: inst.nome,
            status: 'Executado',
            account_type: isFut ? 'Futuros' : 'Spot',
            role: t.execType === 'M' ? 'Maker' : t.execType === 'T' ? 'Taker' : undefined,
          });
        });
      } else if (resp.data?.code) {
        const parsed = parseOkxError(String(resp.data.code), resp.data.msg);
        errors.push(`${parsed.title} — ${parsed.detail}`);
        guidanceSolution = parsed.solution;
        if (parsed.isIpError) isIpError = true;
      }
    }

    // ─── KUCOIN v2 ───
    else if (exchangeKey === 'kucoin') {
      const startMs = timeframeToStartMs(options.timeframe, 90);
      const resp = await callKucoinSigned(creds, 'GET', '/api/v1/fills?pageSize=100');
      if (resp.ok && String(resp.data?.code) === '200000' && Array.isArray(resp.data?.data?.items)) {
        checkedEndpoints.push('Spot');
        resp.data.data.items.forEach((t: any, idx: number) => {
          const tsMs = parseInt(String(t.createdAt || Date.now()), 10);
          if (startMs && tsMs < startMs) return;
          const sym = String(t.symbol || '');
          const price = parseFloat(t.price || '0');
          const qty = parseFloat(t.size || '0');
          const isBuy = String(t.side || '').toLowerCase() === 'buy';
          const fee = Math.abs(parseFloat(t.fee || '0'));
          const feeCoin = String(t.feeCurrency || 'USDT').toUpperCase();
          items.push({
            id: `kc-fill-${t.tradeId || idx}`,
            order_id: t.orderId,
            data_hora: new Date(tsMs).toISOString(),
            symbol: sym.replace('-', '/'),
            moeda: splitSymbolBase(sym),
            tipo: isBuy ? 'Compra' : 'Venda',
            tipo_operacao: isBuy ? 'Long' : 'Short',
            preco: price,
            quantidade: qty,
            valor_total: toFixedNum(price * qty, 6),
            taxa_usd: feeToUsd(fee, feeCoin),
            moeda_taxa: feeCoin,
            quantidade_taxa: fee,
            exchange: inst.nome,
            status: 'Executado',
            account_type: 'Spot',
            role: t.liquidity === 'maker' ? 'Maker' : t.liquidity === 'taker' ? 'Taker' : undefined,
          });
        });
      } else {
        errors.push(`Erro KuCoin (${resp.data?.code || resp.status}): ${resp.data?.msg || resp.error}`);
      }
    }

    // ─── MEXC v3 / mexc-cli ───
    else if (exchangeKey === 'mexc') {
      const startMs = timeframeToStartMs(options.timeframe, 30);
      let mexcMode: MexcKeyMode | undefined = mexcKeyModeCache.get(creds.apiKey);
      if (!mexcMode && !filter) {
        const probed = await fetchMexcAccountAuto(creds);
        if (probed.account) mexcMode = probed.mode;
      }

      const fetchMexcCliDeals = async () => {
        const baseCurrency = filter ? splitSymbolBase(filter) : undefined;
        const baseParams: Record<string, string | number | undefined> = {
          ...(baseCurrency ? { currency: baseCurrency } : {}),
          pageNum: 1,
          pageSize: 100,
          needPage: 'false',
        };
        let resp = await callMexcCliSigned(creds, 'GET', '/api/cli/spot/deal/deals', {
          ...baseParams,
          ...(startMs ? { startTime: startMs } : {}),
        });
        if (!resp.ok && startMs) {
          const msgLower = getMexcResponseMessage(resp).toLowerCase();
          if (msgLower.includes('time') || msgLower.includes('range') || msgLower.includes('days')) {
            resp = await callMexcCliSigned(creds, 'GET', '/api/cli/spot/deal/deals', baseParams);
          }
        }
        const rows =
          resp.data?.data?.resultList ||
          resp.data?.data?.list ||
          resp.data?.resultList ||
          (Array.isArray(resp.data?.data) ? resp.data.data : null) ||
          (Array.isArray(resp.data) ? resp.data : null);
        if (resp.ok && Array.isArray(rows)) {
          checkedEndpoints.push(baseCurrency ? `Spot CLI (${baseCurrency})` : 'Spot CLI');
          rows.forEach((t: any, idx: number) => {
            const rawSym = String(t.symbol || '').replace(/[_/-]/g, '').toUpperCase();
            const currency = String(t.currency || (rawSym ? splitSymbolBase(rawSym) : baseCurrency || '')).toUpperCase();
            const market = String(t.market || 'USDT').toUpperCase();
            const symbol = rawSym || `${currency}${market}`;
            const price = parseFloat(t.price ?? t.dealPrice ?? '0');
            const qty = parseFloat(t.quantity ?? t.qty ?? t.dealQuantity ?? '0');
            const amount = parseFloat(t.amount ?? t.quoteQty ?? '0') || price * qty;
            const fee = Math.abs(parseFloat(t.fee ?? t.commission ?? '0'));
            const feeCoin = String(t.feeCurrency || t.feeCoin || t.commissionAsset || 'USDT').toUpperCase();
            const tradeTypeRaw = String(t.tradeType ?? t.side ?? '').toUpperCase();
            const isBuy =
              typeof t.isBuyer === 'boolean'
                ? t.isBuyer
                : tradeTypeRaw === 'BUY' || tradeTypeRaw === '1' || tradeTypeRaw === 'BID';
            items.push({
              id: `mexc-cli-${t.id || t.dealId || idx}`,
              order_id: String(t.orderId || ''),
              data_hora: new Date(Number(t.createTime || t.dealTime || t.time || Date.now())).toISOString(),
              symbol,
              moeda: currency || splitSymbolBase(symbol),
              tipo: isBuy ? 'Compra' : 'Venda',
              tipo_operacao: isBuy ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(amount, 6),
              taxa_usd: feeToUsd(fee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: fee,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Spot',
              role: t.isMaker || t.maker ? 'Maker' : 'Taker',
            });
          });
          return true;
        }
        const parsed = parseBinanceLikeError('MEXC', getMexcResponseCode(resp), getMexcResponseMessage(resp));
        errors.push(`${parsed.title} — ${parsed.detail}`);
        return false;
      };

      if (mexcMode === 'cli') {
        await fetchMexcCliDeals();
      } else if (!filter) {
        warnings.push('A API OpenAPI padrão da MEXC exige informar um ativo específico no campo "Filtrar Ativo" (ex: BTC, ETH, SOL) para buscar o histórico.');
      } else {
        const symbol = filter.endsWith('USDT') ? filter : `${filter}USDT`;
        const resp = await callMexcSigned(creds, 'GET', '/api/v3/myTrades', {
          symbol,
          limit: 100,
          ...(startMs ? { startTime: startMs } : {}),
        });
        if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push(`Spot (${symbol})`);
          resp.data.forEach((t: any, idx: number) => {
            const price = parseFloat(t.price || '0');
            const qty = parseFloat(t.qty || '0');
            const fee = Math.abs(parseFloat(t.commission || '0'));
            const feeCoin = String(t.commissionAsset || 'USDT').toUpperCase();
            items.push({
              id: `mexc-${t.id || idx}`,
              order_id: String(t.orderId || ''),
              data_hora: new Date(Number(t.time || Date.now())).toISOString(),
              symbol,
              moeda: splitSymbolBase(symbol),
              tipo: t.isBuyer ? 'Compra' : 'Venda',
              tipo_operacao: t.isBuyer ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(parseFloat(t.quoteQty || '0') || price * qty, 6),
              taxa_usd: feeToUsd(fee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: fee,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Spot',
              role: t.isMaker ? 'Maker' : 'Taker',
            });
          });
        } else if (isMexcAuthOrFormatFailure(resp)) {
          const probed = await fetchMexcAccountAuto(creds);
          if (probed.account && probed.mode === 'cli') {
            await fetchMexcCliDeals();
          } else {
            const parsed = parseBinanceLikeError('MEXC', getMexcResponseCode(resp), getMexcResponseMessage(resp));
            errors.push(`${parsed.title} — ${parsed.detail}`);
          }
        } else {
          const parsed = parseBinanceLikeError('MEXC', getMexcResponseCode(resp), getMexcResponseMessage(resp));
          errors.push(`${parsed.title} — ${parsed.detail}`);
        }
      }
    }

    // ─── BINANCE / BINANCE.US (EXIGE SÍMBOLO NO SPOT) ───
    else if (exchangeKey === 'binance' || exchangeKey === 'binance_us') {
      const isUs = exchangeKey === 'binance_us';
      const label = isUs ? 'Binance.US' : 'Binance';
      const spotProxy = isUs
        ? '/api/proxy/binance-us'
        : creds.isTestnet
        ? '/api/proxy/binance-testnet'
        : '/api/proxy/binance';
      const fapiProxy = creds.isTestnet ? '/api/proxy/binance-fapi-testnet' : '/api/proxy/binance-fapi';

      if (wantSpot && !filter) {
        warnings.push(`A API Spot da ${label} exige informar o ativo no campo "Filtrar Ativo" (ex: BTC, ETH).`);
      }
      if (wantSpot && filter) {
        const symbol = filter.endsWith('USDT') || filter.endsWith('USD') ? filter : `${filter}${isUs ? 'USD' : 'USDT'}`;
        const resp = await callBinanceSigned(creds, spotProxy, '/api/v3/time', 'GET', '/api/v3/myTrades', { symbol, limit: 100 });
        if (resp.isGeoBlocked) {
          const b = buildGeoBlockError(label, resp.status);
          isGeoBlocked = true;
          errors.push(b.detail);
          guidanceSolution = b.solution;
        } else if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push(`Spot (${symbol})`);
          resp.data.forEach((t: any, idx: number) => {
            const price = parseFloat(t.price || '0');
            const qty = parseFloat(t.qty || '0');
            const fee = Math.abs(parseFloat(t.commission || '0'));
            const feeCoin = String(t.commissionAsset || 'USDT').toUpperCase();
            items.push({
              id: `bn-spot-${t.id || idx}`,
              order_id: String(t.orderId || ''),
              data_hora: new Date(Number(t.time || Date.now())).toISOString(),
              symbol,
              moeda: splitSymbolBase(symbol),
              tipo: t.isBuyer ? 'Compra' : 'Venda',
              tipo_operacao: t.isBuyer ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(parseFloat(t.quoteQty || '0') || price * qty, 6),
              taxa_usd: feeToUsd(fee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: fee,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Spot',
              role: t.isMaker ? 'Maker' : 'Taker',
            });
          });
        }
      }
      if (!isUs && wantFut) {
        const params: Record<string, string | number> = { limit: 100 };
        if (filter) params.symbol = filter.endsWith('USDT') ? filter : `${filter}USDT`;
        const resp = await callBinanceSigned(creds, fapiProxy, '/fapi/v1/time', 'GET', '/fapi/v1/userTrades', params);
        if (resp.isGeoBlocked) {
          const b = buildGeoBlockError(label, resp.status);
          isGeoBlocked = true;
          errors.push(b.detail);
          guidanceSolution = b.solution;
        } else if (resp.ok && Array.isArray(resp.data)) {
          checkedEndpoints.push('Futuros USDT-M');
          resp.data.forEach((t: any, idx: number) => {
            const sym = String(t.symbol || '');
            const price = parseFloat(t.price || '0');
            const qty = parseFloat(t.qty || '0');
            const fee = Math.abs(parseFloat(t.commission || '0'));
            const feeCoin = String(t.commissionAsset || 'USDT').toUpperCase();
            const isBuy = String(t.side || '').toUpperCase() === 'BUY';
            items.push({
              id: `bn-fut-${t.id || idx}`,
              order_id: String(t.orderId || ''),
              data_hora: new Date(Number(t.time || Date.now())).toISOString(),
              symbol: sym,
              moeda: splitSymbolBase(sym),
              tipo: isBuy ? 'Compra' : 'Venda',
              tipo_operacao: isBuy ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(parseFloat(t.quoteQty || '0') || price * qty, 6),
              taxa_usd: feeToUsd(fee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: fee,
              realized_pnl: parseFloat(t.realizedPnl || '0') || undefined,
              exchange: inst.nome,
              status: 'Executado',
              account_type: 'Futuros',
              role: t.maker ? 'Maker' : 'Taker',
            });
          });
        }
      }
    }

    // ─── BYBIT v5 ───
    else if (exchangeKey === 'bybit') {
      const cats: Array<'spot' | 'linear'> = [];
      if (wantSpot) cats.push('spot');
      if (wantFut) cats.push('linear');
      for (const c of cats) {
        const resp = await callBybitSigned(creds, '/v5/execution/list', `category=${c}&limit=100`);
        if (resp.isGeoBlocked) {
          const b = buildGeoBlockError('Bybit', resp.status);
          isGeoBlocked = true;
          errors.push(b.detail);
          guidanceSolution = b.solution;
          break;
        }
        if (resp.ok && Number(resp.data?.retCode) === 0 && Array.isArray(resp.data?.result?.list)) {
          checkedEndpoints.push(c === 'spot' ? 'Spot' : 'Futuros');
          resp.data.result.list.forEach((t: any, idx: number) => {
            const sym = String(t.symbol || '');
            const price = parseFloat(t.execPrice || '0');
            const qty = parseFloat(t.execQty || '0');
            const fee = Math.abs(parseFloat(t.execFee || '0'));
            const feeCoin = String(t.feeCurrency || 'USDT').toUpperCase();
            const isBuy = String(t.side || '').toLowerCase() === 'buy';
            items.push({
              id: `bb-${c}-${t.execId || idx}`,
              order_id: t.orderId,
              data_hora: new Date(parseInt(String(t.execTime || Date.now()), 10)).toISOString(),
              symbol: sym,
              moeda: splitSymbolBase(sym),
              tipo: isBuy ? 'Compra' : 'Venda',
              tipo_operacao: isBuy ? 'Long' : 'Short',
              preco: price,
              quantidade: qty,
              valor_total: toFixedNum(parseFloat(t.execValue || '0') || price * qty, 6),
              taxa_usd: feeToUsd(fee, feeCoin),
              moeda_taxa: feeCoin,
              quantidade_taxa: fee,
              exchange: inst.nome,
              status: 'Executado',
              account_type: c === 'spot' ? 'Spot' : 'Futuros',
              role: t.isMaker ? 'Maker' : 'Taker',
            });
          });
        }
      }
    }

    // ─── BINGX ───
    else if (exchangeKey === 'bingx') {
      if (!filter) {
        warnings.push('A API da BingX exige informar o ativo no campo "Filtrar Ativo" (ex: BTC, ETH) para consultar o histórico.');
      } else {
        const pair = filter.includes('-') ? filter : `${filter}-USDT`;
        if (wantFut) {
          const resp = await callBingxSigned(creds, 'GET', '/openApi/swap/v2/trade/fillHistory', { symbol: pair, pageSize: 100 });
          if (resp.ok && Number(resp.data?.code) === 0 && Array.isArray(resp.data?.data?.fill_orders)) {
            checkedEndpoints.push(`Futuros (${pair})`);
            resp.data.data.fill_orders.forEach((t: any, idx: number) => {
              const price = parseFloat(t.price || '0');
              const qty = parseFloat(t.volume || '0');
              const isBuy = String(t.side || '').toUpperCase() === 'BUY';
              const fee = Math.abs(parseFloat(t.commission || '0'));
              items.push({
                id: `bx-fut-${t.tradeId || idx}`,
                order_id: String(t.orderId || ''),
                data_hora: new Date(String(t.filledTime || Date.now())).toISOString(),
                symbol: pair.replace('-', ''),
                moeda: splitSymbolBase(pair),
                tipo: isBuy ? 'Compra' : 'Venda',
                tipo_operacao: isBuy ? 'Long' : 'Short',
                preco: price,
                quantidade: qty,
                valor_total: toFixedNum(price * qty, 6),
                taxa_usd: toFixedNum(fee, 8),
                moeda_taxa: 'USDT',
                quantidade_taxa: fee,
                exchange: inst.nome,
                status: 'Executado',
                account_type: 'Futuros',
              });
            });
          }
        }
        if (wantSpot) {
          const resp = await callBingxSigned(creds, 'GET', '/openApi/spot/v1/trade/myTrades', { symbol: pair, limit: 100 });
          if (resp.ok && Number(resp.data?.code) === 0 && Array.isArray(resp.data?.data?.fills)) {
            checkedEndpoints.push(`Spot (${pair})`);
            resp.data.data.fills.forEach((t: any, idx: number) => {
              const price = parseFloat(t.price || '0');
              const qty = parseFloat(t.qty || '0');
              const fee = Math.abs(parseFloat(t.fee || '0'));
              const feeCoin = String(t.feeAsset || 'USDT').toUpperCase();
              items.push({
                id: `bx-spot-${t.id || idx}`,
                order_id: String(t.orderId || ''),
                data_hora: new Date(Number(t.time || Date.now())).toISOString(),
                symbol: pair.replace('-', '/'),
                moeda: splitSymbolBase(pair),
                tipo: t.isBuyer ? 'Compra' : 'Venda',
                tipo_operacao: t.isBuyer ? 'Long' : 'Short',
                preco: price,
                quantidade: qty,
                valor_total: toFixedNum(price * qty, 6),
                taxa_usd: feeToUsd(fee, feeCoin),
                moeda_taxa: feeCoin,
                quantidade_taxa: fee,
                exchange: inst.nome,
                status: 'Executado',
                account_type: 'Spot',
              });
            });
          }
        }
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Erro inesperado ao buscar histórico.');
  }

  let filtered = items;
  if (filter) {
    filtered = filtered.filter(
      (t) => t.moeda.toUpperCase().includes(filter) || t.symbol.toUpperCase().includes(filter)
    );
  }
  filtered.sort((a, b) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime());

  return {
    ok: checkedEndpoints.length > 0 || (errors.length === 0 && warnings.length > 0),
    items: filtered,
    errors,
    warnings,
    checkedEndpoints,
    exchangeKey,
    fetchedAt,
    isGeoBlocked,
    isIpError,
    guidanceSolution,
  };
}
