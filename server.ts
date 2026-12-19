import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Mapa estrito (Allowlist) de prefixos locais para origens oficiais HTTPS.
// Nenhuma URL arbitrária enviada pelo cliente é aceita (proteção contra SSRF / Open Proxy).
const PROXY_TARGET_ALLOWLIST: Record<string, string> = {
  '/api/proxy/bitget': 'https://api.bitget.com',
  '/api/proxy/binance': 'https://api.binance.com',
  '/api/proxy/binance-gcp': 'https://api-gcp.binance.com',
  '/api/proxy/binance-vision': 'https://data-api.binance.vision',
  '/api/proxy/binance-us': 'https://api.binance.us',
  '/api/proxy/binance-fapi': 'https://fapi.binance.com',
  '/api/proxy/binance-testnet': 'https://testnet.binance.vision',
  '/api/proxy/binance-fapi-testnet': 'https://testnet.binancefuture.com',
  '/api/proxy/bybit': 'https://api.bybit.com',
  '/api/proxy/bytick': 'https://api.bytick.com',
  '/api/proxy/bybit-testnet': 'https://api-testnet.bybit.com',
  '/api/proxy/okx': 'https://www.okx.com',
  '/api/proxy/mexc': 'https://api.mexc.com',
  '/api/proxy/mexc-contract': 'https://contract.mexc.com',
  '/api/proxy/mexc-cli': 'https://gateway-cli.mexc.com',
  '/api/proxy/gate': 'https://api.gateio.ws',
  '/api/proxy/gate-testnet': 'https://api-testnet.gateapi.io',
  '/api/proxy/kucoin': 'https://api.kucoin.com',
  '/api/proxy/kucoin-futures': 'https://api-futures.kucoin.com',
  '/api/proxy/bingx': 'https://open-api.bingx.com',
  '/api/proxy/kraken': 'https://api.kraken.com',
  '/api/proxy/crypto-com': 'https://api.crypto.com',
  '/api/proxy/coinbase': 'https://api.coinbase.com',
  '/api/proxy/coingecko': 'https://api.coingecko.com',
  '/api/proxy/exchangerate': 'https://api.exchangerate-api.com',
  // Compatibilidade retroativa para rotas legadas
  '/bitget-api': 'https://api.bitget.com',
  '/binance-api': 'https://api.binance.com',
  '/binance-us-api': 'https://api.binance.us',
  '/binance-fapi': 'https://fapi.binance.com',
  '/binance-testnet': 'https://testnet.binance.vision',
  '/bybit-api': 'https://api.bybit.com',
  '/okx-api': 'https://www.okx.com',
  '/mexc-api': 'https://api.mexc.com',
  '/gate-api': 'https://api.gateio.ws',
  '/kucoin-api': 'https://api.kucoin.com',
};

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']);

// Cabeçalhos estritamente permitidos para encaminhamento, preservando capitalização canônica
const CANONICAL_FORWARD_HEADERS: Record<string, string> = {
  accept: 'Accept',
  'content-type': 'Content-Type',
  locale: 'locale',
  'x-mbx-apikey': 'X-MBX-APIKEY',
  'x-mexc-apikey': 'X-MEXC-APIKEY',
  'x-mexc-cli-version': 'X-MEXC-CLI-VERSION',
  'x-mexc-cli-timestamp': 'X-MEXC-CLI-TIMESTAMP',
  'x-mexc-cli-signature': 'X-MEXC-CLI-SIGNATURE',
  'x-mexc-cli-build-version': 'X-MEXC-CLI-BUILD-VERSION',
  'x-mexc-cli-idempotency-key': 'X-MEXC-CLI-IDEMPOTENCY-KEY',
  'x-bx-apikey': 'X-BX-APIKEY',
  apikey: 'ApiKey',
  'request-time': 'Request-Time',
  signature: 'Signature',
  'recv-window': 'Recv-Window',
  'access-key': 'ACCESS-KEY',
  'access-sign': 'ACCESS-SIGN',
  'access-timestamp': 'ACCESS-TIMESTAMP',
  'access-passphrase': 'ACCESS-PASSPHRASE',
  paptrading: 'paptrading',
  'ok-access-key': 'OK-ACCESS-KEY',
  'ok-access-sign': 'OK-ACCESS-SIGN',
  'ok-access-timestamp': 'OK-ACCESS-TIMESTAMP',
  'ok-access-passphrase': 'OK-ACCESS-PASSPHRASE',
  'x-simulated-trading': 'x-simulated-trading',
  'x-bapi-api-key': 'X-BAPI-API-KEY',
  'x-bapi-sign': 'X-BAPI-SIGN',
  'x-bapi-timestamp': 'X-BAPI-TIMESTAMP',
  'x-bapi-recv-window': 'X-BAPI-RECV-WINDOW',
  'x-bapi-sign-type': 'X-BAPI-SIGN-TYPE',
  'kc-api-key': 'KC-API-KEY',
  'kc-api-sign': 'KC-API-SIGN',
  'kc-api-timestamp': 'KC-API-TIMESTAMP',
  'kc-api-passphrase': 'KC-API-PASSPHRASE',
  'kc-api-key-version': 'KC-API-KEY-VERSION',
  key: 'KEY',
  sign: 'SIGN',
  timestamp: 'Timestamp',
  'api-key': 'API-Key',
  'api-sign': 'API-Sign',
  'cb-access-key': 'CB-ACCESS-KEY',
  'cb-access-sign': 'CB-ACCESS-SIGN',
  'cb-access-timestamp': 'CB-ACCESS-TIMESTAMP',
};


// Limitador de taxa simples em memória para proteger o proxy contra abusos
const rateLimitWindowMs = 60_000;
const rateLimitMaxRequests = 240;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const current = ipHits.get(ip);
  if (!current || current.resetAt <= now) {
    ipHits.set(ip, { count: 1, resetAt: now + rateLimitWindowMs });
    return true;
  }
  if (current.count >= rateLimitMaxRequests) {
    return false;
  }
  current.count += 1;
  return true;
}

function isOriginAllowed(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host'].split(',')[0].trim()
    : '';
  const host = forwardedHost || req.headers.host || '';
  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host === host) return true;
    if (req.headers.host && parsedOrigin.host === req.headers.host) return true;
    if (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1') return true;
    const explicitOrigins = [
      process.env.APP_URL,
      process.env.SHARED_APP_URL,
      ...(process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(',') : []),
    ]
      .map((item) => (item || '').trim())
      .filter(Boolean);

    for (const allowed of explicitOrigins) {
      try {
        if (new URL(allowed).origin === parsedOrigin.origin) return true;
      } catch {
        if (allowed === origin) return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

function sanitizeSubpath(rawSubpath: string): string | null {
  if (!rawSubpath) return '/';
  if (/[\r\n\0]/.test(rawSubpath)) return null;
  const queryIdx = rawSubpath.indexOf('?');
  const pathPart = queryIdx >= 0 ? rawSubpath.slice(0, queryIdx) : rawSubpath;
  const lowerPath = pathPart.toLowerCase();
  if (
    pathPart.includes('..') ||
    pathPart.includes('\\') ||
    pathPart.includes('@') ||
    pathPart.includes('://') ||
    pathPart.startsWith('//') ||
    lowerPath.includes('%2e') ||
    lowerPath.includes('%5c')
  ) {
    return null;
  }
  return rawSubpath.startsWith('/') ? rawSubpath : `/${rawSubpath}`;
}

function classifyGeoBlock(status: number, bodySnippet: string): boolean {
  if (status === 451) return true;
  if (status === 403) {
    const lower = bodySnippet.toLowerCase();
    return (
      lower.includes('cloudfront') ||
      lower.includes('block access from your country') ||
      lower.includes('restricted location') ||
      lower.includes('eligibility') ||
      lower.includes('access denied from your region')
    );
  }
  return false;
}

function createAllowlistedProxyHandler(targetBase: string) {
  return async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Limite de requisições excedido. Aguarde alguns segundos.' });
      return;
    }

    if (!isOriginAllowed(req)) {
      res.status(403).json({ error: 'Origem não autorizada para acessar o proxy.' });
      return;
    }

    if (!ALLOWED_METHODS.has(req.method.toUpperCase())) {
      res.status(405).json({ error: 'Método HTTP não permitido.' });
      return;
    }

    if (req.headers.origin) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', Object.values(CANONICAL_FORWARD_HEADERS).join(', '));

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    const cleanPath = sanitizeSubpath(req.url);
    if (!cleanPath) {
      res.status(400).json({ error: 'Caminho de requisição inválido.' });
      return;
    }

    const upstreamUrl = new URL(cleanPath, targetBase);
    if (upstreamUrl.origin !== targetBase) {
      res.status(400).json({ error: 'Destino fora da lista de permissões.' });
      return;
    }

    const forwardHeaders: Record<string, string> = {
      'User-Agent': 'CryptoTrack-Terminal/1.0',
      Accept: 'application/json',
    };

    for (const [key, val] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      const canonical = CANONICAL_FORWARD_HEADERS[lower];
      if (canonical && typeof val === 'string' && val.trim() !== '') {
        if (!/[\r\n\0]/.test(val)) {
          forwardHeaders[canonical] = val;
        }
      }
    }

    try {
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
      let rawBody: Buffer | undefined;
      if (hasBody && Buffer.isBuffer(req.body) && req.body.length > 0) {
        rawBody = req.body;
      }

      const upstreamRes = await fetch(upstreamUrl.toString(), {
        method: req.method,
        headers: forwardHeaders,
        body: rawBody ? new Uint8Array(rawBody) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });

      const contentType = upstreamRes.headers.get('content-type') || 'application/json; charset=utf-8';
      const arrayBuf = await upstreamRes.arrayBuffer();
      res.status(upstreamRes.status);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.send(Buffer.from(arrayBuf));
    } catch (err) {
      const isTimeout =
        err instanceof Error &&
        (err.name === 'TimeoutError' || err.name === 'AbortError' || err.message.toLowerCase().includes('timeout'));
      if (isTimeout) {
        res.status(504).json({
          error: 'Tempo limite esgotado ao aguardar resposta da corretora (15s).',
        });
        return;
      }
      res.status(502).json({
        error: 'Falha de comunicação com a API da corretora.',
      });
    }
  };
}

interface ExchangeProbeSpec {
  id: string;
  label: string;
  url: string;
  supported: boolean;
}

const EXCHANGE_DIAGNOSTIC_PROBES: ExchangeProbeSpec[] = [
  { id: 'bitget', label: 'Bitget', url: 'https://api.bitget.com/api/v2/public/time', supported: true },
  { id: 'gate', label: 'Gate.io', url: 'https://api.gateio.ws/api/v4/spot/time', supported: true },
  { id: 'okx', label: 'OKX', url: 'https://www.okx.com/api/v5/public/time', supported: true },
  { id: 'mexc', label: 'MEXC', url: 'https://api.mexc.com/api/v3/time', supported: true },
  { id: 'kucoin', label: 'KuCoin', url: 'https://api.kucoin.com/api/v1/timestamp', supported: true },
  { id: 'bingx', label: 'BingX', url: 'https://open-api.bingx.com/openApi/swap/v2/server/time', supported: true },
  { id: 'binance', label: 'Binance', url: 'https://api.binance.com/api/v3/time', supported: true },
  { id: 'binance_us', label: 'Binance.US', url: 'https://api.binance.us/api/v3/time', supported: true },
  { id: 'binance_fapi_testnet', label: 'Binance Fut. Testnet', url: 'https://testnet.binancefuture.com/fapi/v1/time', supported: true },
  { id: 'bybit', label: 'Bybit', url: 'https://api.bybit.com/v5/market/time', supported: true },
];

interface DiagnosticsPayload {
  checkedAt: string;
  serverTimeMs: number;
  outboundIp: string | null;
  country: string | null;
  region: string | null;
  exchanges: Array<{
    id: string;
    label: string;
    supported: boolean;
    status: 'ok' | 'geo_blocked' | 'timeout' | 'error';
    httpStatus: number;
    latencyMs: number;
    note?: string;
  }>;
}

let diagnosticsCache: { payload: DiagnosticsPayload; fetchedAtMs: number; expiresAtMs: number } | null = null;

async function fetchOutboundIpInfo(): Promise<{ ip: string | null; country: string | null; region: string | null }> {
  try {
    const res = await fetch('https://ipinfo.io/json', {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = (await res.json()) as { ip?: string; country?: string; region?: string };
      if (data?.ip && typeof data.ip === 'string') {
        return {
          ip: data.ip.trim(),
          country: typeof data.country === 'string' ? data.country.trim() : null,
          region: typeof data.region === 'string' ? data.region.trim() : null,
        };
      }
    }
  } catch {
    // Tenta fallback simples apenas de IP
  }

  try {
    const res = await fetch('https://api.ipify.org?format=json', {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = (await res.json()) as { ip?: string };
      if (data?.ip && typeof data.ip === 'string') {
        return { ip: data.ip.trim(), country: null, region: null };
      }
    }
  } catch {
    // Ignora falha de lookup de IP
  }

  return { ip: null, country: null, region: null };
}

async function runExchangeDiagnostics(forceRefresh: boolean): Promise<DiagnosticsPayload> {
  const now = Date.now();
  if (diagnosticsCache && !forceRefresh && diagnosticsCache.expiresAtMs > now) {
    return diagnosticsCache.payload;
  }
  if (diagnosticsCache && forceRefresh && now - diagnosticsCache.fetchedAtMs < 10_000) {
    return diagnosticsCache.payload;
  }

  const [ipInfo, exchangeResults] = await Promise.all([
    fetchOutboundIpInfo(),
    Promise.all(
      EXCHANGE_DIAGNOSTIC_PROBES.map(async (probe) => {
        const started = Date.now();
        try {
          const res = await fetch(probe.url, {
            method: 'GET',
            headers: { Accept: 'application/json', 'User-Agent': 'CryptoTrack-Terminal/1.0' },
            redirect: 'error',
            signal: AbortSignal.timeout(4500),
          });
          const latencyMs = Math.max(1, Date.now() - started);
          const snippet = (await res.text()).slice(0, 300);
          if (res.ok) {
            return { id: probe.id, label: probe.label, supported: probe.supported, status: 'ok' as const, httpStatus: res.status, latencyMs };
          }
          if (classifyGeoBlock(res.status, snippet)) {
            return {
              id: probe.id,
              label: probe.label,
              supported: probe.supported,
              status: 'geo_blocked' as const,
              httpStatus: res.status,
              latencyMs,
              note: `Bloqueio regional (HTTP ${res.status})`,
            };
          }
          return {
            id: probe.id,
            label: probe.label,
            supported: probe.supported,
            status: 'error' as const,
            httpStatus: res.status,
            latencyMs,
            note: `HTTP ${res.status}`,
          };
        } catch (err) {
          const latencyMs = Math.max(1, Date.now() - started);
          const isTimeout =
            err instanceof Error &&
            (err.name === 'TimeoutError' || err.name === 'AbortError' || err.message.toLowerCase().includes('timeout'));
          return {
            id: probe.id,
            label: probe.label,
            supported: probe.supported,
            status: (isTimeout ? 'timeout' : 'error') as 'timeout' | 'error',
            httpStatus: 0,
            latencyMs,
            note: isTimeout ? 'Tempo esgotado' : 'Sem resposta',
          };
        }
      })
    ),
  ]);

  const payload: DiagnosticsPayload = {
    checkedAt: new Date().toISOString(),
    serverTimeMs: Date.now(),
    outboundIp: ipInfo.ip,
    country: ipInfo.country,
    region: ipInfo.region,
    exchanges: exchangeResults,
  };

  diagnosticsCache = {
    payload,
    fetchedAtMs: Date.now(),
    expiresAtMs: Date.now() + 120_000,
  };

  return payload;
}

let usdBrlCache: { rate: number; source: string; updatedAt: string; expiresAt: number } | null = null;

async function fetchUsdBrlRate(): Promise<{ rate: number; source: string; updatedAt: string }> {
  const now = Date.now();
  if (usdBrlCache && usdBrlCache.expiresAt > now) {
    return {
      rate: usdBrlCache.rate,
      source: usdBrlCache.source,
      updatedAt: usdBrlCache.updatedAt,
    };
  }

  try {
    const res = await fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTBRL', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = (await res.json()) as { price?: string };
      const parsed = parseFloat(String(data?.price || ''));
      if (!isNaN(parsed) && parsed > 0) {
        const result = { rate: Number(parsed.toFixed(4)), source: 'Binance USDT/BRL', updatedAt: new Date().toISOString() };
        usdBrlCache = { ...result, expiresAt: now + 60_000 };
        return result;
      }
    }
  } catch {
    // Tenta fallback Forex
  }

  try {
    const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const data = (await res.json()) as { rates?: Record<string, number> };
      const brl = Number(data?.rates?.BRL);
      if (!isNaN(brl) && brl > 0) {
        const result = { rate: Number(brl.toFixed(4)), source: 'ExchangeRate USD/BRL', updatedAt: new Date().toISOString() };
        usdBrlCache = { ...result, expiresAt: now + 60_000 };
        return result;
      }
    }
  } catch {
    // Retorna último cache ou taxa padrão segura
  }

  if (usdBrlCache) {
    return {
      rate: usdBrlCache.rate,
      source: `${usdBrlCache.source} (cache)`,
      updatedAt: usdBrlCache.updatedAt,
    };
  }

  return { rate: 5.75, source: 'Fallback USD/BRL', updatedAt: new Date().toISOString() };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Corpo bruto para todas as rotas de proxy (incluindo aliases legados) preservando assinaturas HMAC
  const rawProxyBody = express.raw({ type: '*/*', limit: '256kb' });
  // JSON para leitura de imagens de sinal na tela de Nova Operação
  app.use('/api/trades', express.json({ limit: '15mb' }));
  app.use('/api/trades', (err: any, _req: Request, res: Response, next: NextFunction) => {
    if (!err) {
      next();
      return;
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
      res.status(413).json({ error: 'Imagem muito grande para leitura (limite 10 MB).' });
      return;
    }
    res.status(err.status || 400).json({ error: 'Requisição de imagem inválida.', detail: err.message });
  });

  app.post('/api/trades/parse-signal-image', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Limite de requisições excedido. Aguarde alguns segundos.' });
      return;
    }

    if (!isOriginAllowed(req)) {
      res.status(403).json({ error: 'Origem não autorizada.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'Chave da API Gemini não configurada no servidor. Verifique Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as { imageBase64?: unknown; mimeType?: unknown };
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const dataUrlMatch = rawBase64.match(/^data:(image\/[a-z0-9.+-]+);base64,/i);
    const detectedMime = dataUrlMatch ? dataUrlMatch[1].toLowerCase() : '';
    const rawMime = (detectedMime || (typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '') || 'image/png');
    const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

    if (!rawBase64) {
      res.status(400).json({ error: 'Nenhuma imagem recebida para leitura.' });
      return;
    }

    if (!allowedMimes.has(rawMime)) {
      res.status(400).json({ error: `Formato de imagem não suportado (${rawMime}). Use PNG, JPG ou WEBP.` });
      return;
    }

    const cleanBase64 = rawBase64.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '');
    if (!cleanBase64 || cleanBase64.length > 14 * 1024 * 1024) {
      res.status(400).json({ error: 'Imagem inválida ou muito grande (máximo 10 MB).' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'Extraia os dados estruturados deste print de sinal de trade de criptomoedas.',
        'Regras:',
        '- "ativo": apenas o símbolo da moeda base em maiúsculas (ex: #CFX -> CFX, BTC/USDT -> BTC).',
        '- "cotacao": moeda de cotação (geralmente USDT se for Futures/Perp ou não especificada).',
        '- "direcao": retorne "LONG" ou "SHORT". Se os alvos forem menores que a entrada e/ou o stop maior que a entrada (ou houver texto como Short / Queda), retorne "SHORT". Se os alvos forem maiores que a entrada e o stop menor, retorne "LONG".',
        '- "alavancagem": número inteiro/decimal da alavancagem sugerida (ex: "15x" -> 15), ou null.',
        '- "tempoGrafico": string curta do timeframe (ex: "15m", "1h", "4h", "1d"), ou null.',
        '- "scoreQualidade": string do score/pontuação se houver (ex: "82/100"), ou null.',
        '- "entrada": número do preço de entrada (ponto decimal), ou null.',
        '- "stopLoss": número do preço de Stop Loss, ou null.',
        '- "alvos": array ordenado dos preços numéricos de Alvo 1 até Alvo 6 (máximo 6 itens).',
        '- "resumoContexto": observação curta do contexto extra (ex: "Futures" ou padrão citado), sem repetir todos os preços.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ativo: {
                type: Type.STRING,
                description: 'Ticker base em maiúsculas sem # ou sufixo de par.',
              },
              cotacao: {
                type: Type.STRING,
                description: 'Moeda de cotação do par (ex: USDT, USDC, USD).',
              },
              direcao: {
                type: Type.STRING,
                description: 'LONG ou SHORT.',
              },
              alavancagem: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Multiplicador numérico de alavancagem.',
              },
              tempoGrafico: {
                type: Type.STRING,
                nullable: true,
                description: 'Tempo gráfico da análise (ex: 15m, 1h, 4h, 1d).',
              },
              scoreQualidade: {
                type: Type.STRING,
                nullable: true,
                description: 'Score ou qualidade exibida na imagem.',
              },
              entrada: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Preço numérico de entrada.',
              },
              stopLoss: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Preço numérico de Stop Loss.',
              },
              alvos: {
                type: Type.ARRAY,
                items: { type: Type.NUMBER },
                description: 'Preços numéricos de Alvo 1 a Alvo 6.',
              },
              resumoContexto: {
                type: Type.STRING,
                nullable: true,
                description: 'Resumo curto complementar da imagem.',
              },
            },
            required: ['ativo', 'cotacao', 'direcao', 'alvos'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'O modelo não retornou dados legíveis para esta imagem.' });
        return;
      }

      let parsed: Record<string, any>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({ error: 'Resposta inválida ao interpretar a imagem do sinal.' });
        return;
      }

      res.json({ signal: parsed });
    } catch (err: any) {
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
      const detail = err instanceof Error ? err.message : 'Erro desconhecido';
      res.status(status).json({
        error: 'Não foi possível extrair os dados da imagem.',
        detail,
      });
    }
  });

  // Endpoint de saúde
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: IS_PROD ? 'production' : 'development', timestamp: new Date().toISOString() });
  });

  // Endpoint oficial de câmbio USD/BRL em cache
  app.get('/api/market/usd-brl', async (_req: Request, res: Response) => {
    const quote = await fetchUsdBrlRate();
    res.json(quote);
  });

  // Diagnóstico somente leitura de IP de saída e conectividade com endpoints públicos das corretoras
  app.get('/api/exchange/diagnostics', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Limite de requisições excedido. Aguarde alguns segundos.' });
      return;
    }
    if (!isOriginAllowed(req)) {
      res.status(403).json({ error: 'Origem não autorizada.' });
      return;
    }
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const diagnostics = await runExchangeDiagnostics(forceRefresh);
      res.setHeader('Cache-Control', 'no-store');
      res.json(diagnostics);
    } catch {
      res.status(500).json({ error: 'Não foi possível executar o diagnóstico de rede.' });
    }
  });

  // Registra todas as rotas allowlisted do proxy (tanto /api/proxy/* quanto aliases legados)
  for (const [prefix, targetOrigin] of Object.entries(PROXY_TARGET_ALLOWLIST)) {
    app.use(prefix, rawProxyBody, createAllowlistedProxyHandler(targetOrigin));
  }

  // Cabeçalho MIME para downloads .docx
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.url && req.url.split('?')[0].endsWith('.docx')) {
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
    }
    next();
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build de produção não encontrado. Execute npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CryptoTrack server running at http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor CryptoTrack:', err);
  process.exit(1);
});
