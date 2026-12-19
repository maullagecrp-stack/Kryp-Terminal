import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Calendar, 
  ShieldAlert, 
  FileText, 
  Percent,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ImagePlus,
  Loader2,
  Sparkles,
  Calculator,
  BookOpen,
  Zap,
  Sun,
  TrendingUp
} from 'lucide-react';
import {
  buildSignalDiaryNote,
  calculateProjectedLevelPnl,
  formatSignalNumberString,
  getDefaultTargetClosePercents,
  inferSignalDirection,
  mapTimeframeToTradeStyle,
  recalculateTargetClosePercents,
} from '../lib/signalParser';
import { Instituicao, Trade } from '../types';
import { getPrimaryAccount } from '../lib/institutionAccounts';
import { getTradeLeverage } from '../lib/portfolioMath';
import {
  findMatchingOpenTrade,
  getActiveTradeQuantity,
  parseTradeTargetClosePercents,
  previewMergedTradePosition,
} from '../lib/tradeMerge';
import { getLocalDateTimeInputValue, toLocalDateTimeInputValue } from '../lib/dateFormat';
import DateTimeInput from './DateTimeInput';

/**
 * Formata valores numéricos com casas decimais adaptativas.
 * Usa poucas casas para números grandes, muitas casas para números pequenos.
 * Sempre preserva a precisão real via toFixed().
 */
const formatSmart = (value: number | string | null | undefined, _decimals = 9) => {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(String(value).replace(',', '.'));
  if (isNaN(num)) return '—';
  if (num === 0) return '0.00';
  
  const abs = Math.abs(num);
  let casas;
  
  if (abs >= 1000)       casas = 2;
  else if (abs >= 1)     casas = 4;
  else if (abs >= 0.01)  casas = 6;
  else if (abs >= 0.000001) casas = 8;
  else                   casas = 9;
  
  return num.toLocaleString('en-US', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
};

const formatUSD = (value: number | string | null | undefined) => {
  if (value === null || value === undefined || value === '' || isNaN(Number(String(value).replace(',', '.')))) return '$ 0.00';
  return '$ ' + Number(String(value).replace(',', '.')).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

/**
 * Retorna o valor com precisão TOTAL para usar no tooltip (title).
 */
const formatPreciso = (value: number | string | null | undefined, decimals = 9) => {
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(String(value).replace(',', '.'));
  if (isNaN(num)) return '-';
  return num.toFixed(decimals);
};

const emocaoEmoji = (emocao: string | null) => {
  const mapa: Record<string, string> = {
    'CALMO': '😌', 'ANSIOSO': '😤', 'MEDO': '😰',
    'GANANCIA': '🤑', 'DUVIDA': '🤔', 'NEUTRO': '😐'
  };
  return mapa[emocao || ''] || '😐';
};

const formatNumberInput = (value: string, maxBeforeDecimal = 6, maxAfterDecimal = 12) => {
  if (!value || value === '') return '';
  
  // Remove qualquer caractere que não seja dígito, ponto, vírgula ou sinal de menos
  let cleaned = value.replace(/[^0-9.,-]/g, '').replace(',', '.');
  
  // Tratar sinal negativo (só permite no início)
  const isNegative = cleaned.startsWith('-') && cleaned.length > 1;
  if (cleaned.startsWith('-') && cleaned.length === 1) return '-';
  cleaned = cleaned.replace(/-/g, '');
  
  // Separar parte inteira e decimal
  const dotIndex = cleaned.indexOf('.');
  let intPart = dotIndex >= 0 ? cleaned.substring(0, dotIndex) : cleaned;
  let decPart = dotIndex >= 0 ? cleaned.substring(dotIndex + 1) : '';
  
  // Limitar tamanhos
  intPart = intPart.slice(0, maxBeforeDecimal);
  decPart = decPart.slice(0, maxAfterDecimal);
  
  // Remover zeros à esquerda na parte inteira (mantém pelo menos um zero)
  intPart = intPart.replace(/^0+/, '');
  if (intPart === '') intPart = '0';
  
  // Montar resultado
  let result = intPart;
  if (decPart.length > 0 || cleaned.includes('.')) {
    result += '.' + decPart;
  }
  
  return (isNegative ? '-' : '') + result;
};

const EXCHANGES = [
  { nome: 'Binance', moedaTaxa: 'BNB' },
  { nome: 'Bybit', moedaTaxa: null },
  { nome: 'BitGet', moedaTaxa: 'BGB' },
  { nome: 'Mexc', moedaTaxa: 'MX' },
  { nome: 'Kraken', moedaTaxa: null },
  { nome: 'OKX', moedaTaxa: 'OKB' },
  { nome: 'Crypto.com', moedaTaxa: 'CRO' },
  { nome: 'Gate.io', moedaTaxa: 'GT' },
];

const toBackendProxyPath = (targetUrl: string): string | null => {
  const originMap: Array<[string, string]> = [
    ['https://api.binance.com', '/api/proxy/binance'],
    ['https://data-api.binance.vision', '/api/proxy/binance-vision'],
    ['https://api.bybit.com', '/api/proxy/bybit'],
    ['https://api.bitget.com', '/api/proxy/bitget'],
    ['https://api.mexc.com', '/api/proxy/mexc'],
    ['https://api.kraken.com', '/api/proxy/kraken'],
    ['https://www.okx.com', '/api/proxy/okx'],
    ['https://api.crypto.com', '/api/proxy/crypto-com'],
    ['https://api.gateio.ws', '/api/proxy/gate'],
    ['https://api.coingecko.com', '/api/proxy/coingecko'],
    ['https://api.exchangerate-api.com', '/api/proxy/exchangerate'],
  ];
  for (const [origin, prefix] of originMap) {
    if (targetUrl.startsWith(origin)) {
      return `${prefix}${targetUrl.slice(origin.length)}`;
    }
  }
  return null;
};

const fetchWithProxy = async (url: string): Promise<any> => {
  const backendPath = toBackendProxyPath(url);
  if (backendPath) {
    try {
      const response = await fetch(backendPath, { signal: AbortSignal.timeout(5500) });
      if (response.ok) {
        return await response.json();
      }
    } catch (error) {
      console.debug(`Backend proxy fetch failed for ${backendPath}, trying direct...`, error);
    }
  }

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (response.ok) {
      return await response.json();
    }
  } catch (error) {
    console.debug(`Direct fetch failed for ${url}`, error);
  }

  return null;
};

const buscarCotacaoPorExchange = async (exchange: string, ativo: string, par: string): Promise<number | null> => {
  const parFormatado = `${ativo}${par}`.toUpperCase();
  
  try {
    let url;
    
    switch (exchange) {
      case 'Binance':
        url = `https://data-api.binance.vision/api/v3/ticker/price?symbol=${parFormatado}`;
        break;
      case 'Bybit':
        url = `https://api.bybit.com/v5/market/tickers?category=spot&symbol=${parFormatado}`;
        break;
      case 'BitGet':
        url = `https://api.bitget.com/api/v2/spot/market/tickers?symbol=${parFormatado}`;
        break;
      case 'Mexc':
        url = `https://api.mexc.com/api/v3/ticker/price?symbol=${parFormatado}`;
        break;
      case 'Kraken': {
        // Kraken: BTC vira XBT
        const parKraken = par === 'BTC' ? `${ativo}XBT` : par === 'ETH' ? `${ativo}ETH` : parFormatado;
        url = `https://api.kraken.com/0/public/Ticker?pair=${parKraken}`;
        break;
      }
      case 'OKX':
        url = `https://www.okx.com/api/v5/market/ticker?instId=${ativo}-${par}`;
        break;
      case 'Crypto.com': {
        const parCrypto = `${ativo}_${par}`.toUpperCase();
        const mainUrl = `https://api.crypto.com/v2/public/get-ticker?instrument_name=${parCrypto}`;
        const primaryData = await fetchWithProxy(mainUrl);
        const ticketList = primaryData?.result?.data;
        if (Array.isArray(ticketList) && ticketList.length > 0) {
          const val = parseFloat(ticketList[0].a);
          if (!isNaN(val)) return val;
        } else if (primaryData?.result?.data?.a) {
          const val = parseFloat(primaryData.result.data.a);
          if (!isNaN(val)) return val;
        }
        url = `https://api.crypto.com/v2/public/get-ticker?instrument_name=${parFormatado}`;
        break;
      }
      case 'Gate.io':
        url = `https://api.gateio.ws/api/v4/spot/tickers?currency_pair=${ativo}_${par}`;
        break;
      default:
        return null;
    }
    
    const data = await fetchWithProxy(url);
    if (!data) return null;
    
    switch (exchange) {
      case 'Binance':
      case 'Mexc':
        return data.price ? parseFloat(data.price) : null;
      case 'Bybit':
        return data.result?.list?.[0]?.lastPrice ? parseFloat(data.result.list[0].lastPrice) : null;
      case 'BitGet':
        return data.data?.[0]?.lastPr ? parseFloat(data.data[0].lastPr) : null;
      case 'Kraken': {
        const pairs = Object.values(data.result || {});
        return pairs.length > 0 ? parseFloat((pairs[0] as any).c?.[0]) : null;
      }
      case 'OKX':
        return data.data?.[0]?.last ? parseFloat(data.data[0].last) : null;
      case 'Crypto.com':
        return data.result?.data ? parseFloat(data.result.data.a || (data.result.data as any)[0]?.a) : null;
      case 'Gate.io':
        return Array.isArray(data) && data.length > 0 ? parseFloat(data[0].last) : null;
      default:
        return null;
    }
  } catch (error) {
    console.debug(`Erro ao buscar cotação na ${exchange}:`, error);
    return null;
  }
};

const STABLE_USD = ['USD', 'USDT', 'USDC', 'DAI'];

const getQuoteType = (quote: string) => {
  const q = (quote || '').toUpperCase().trim();
  if (STABLE_USD.includes(q)) return 'stable_usd';
  // Criptomoedas conhecidas
  const cryptos = ['BTC', 'ETH', 'SOL', 'ADA', 'BNB', 'XRP', 'DOGE', 'LINK', 'AVAX', 'MATIC', 'DOT', 'UNI', 'ATOM', 'LTC', 'BCH', 'TRX', 'SHIB', 'PEPE', 'NEAR', 'APT', 'ARB', 'OP'];
  if (cryptos.includes(q)) return 'crypto';
  // Qualquer outra coisa trata como fiduciária (EUR, GBP, BRL, JPY, etc.)
  return 'fiat';
};

const buscarCotacaoCoinGecko = async (par: string): Promise<number> => {
  try {
    // Normalizar o par: ex "BTC/usd" → "bitcoin"
    const map: Record<string, string> = {
      'btc': 'bitcoin',
      'eth': 'ethereum',
      'sol': 'solana',
      'ada': 'cardano',
      'bnb': 'binancecoin',
      'xrp': 'ripple',
      'doge': 'dogecoin',
      'link': 'chainlink',
      'avax': 'avalanche-2',
      'matic': 'matic-network',
      'dot': 'polkadot',
      'uni': 'uniswap',
      'atom': 'cosmos',
      'ltc': 'litecoin',
      'bch': 'bitcoin-cash',
      'trx': 'tron',
      'shib': 'shiba-inu',
      'pepe': 'pepe',
      'near': 'near',
      'apt': 'aptos',
      'arb': 'arbitrum',
      'op': 'optimism',
    };
    
    const moeda = par.split('/')[0].toLowerCase();
    const id = map[moeda] || moeda;
    
    const data = await fetchWithProxy(
      `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`
    );
    return data && data[id] ? data[id].usd || 0 : 0;
  } catch (error) {
    console.debug('Erro ao buscar cotação CoinGecko:', error);
    return 0;
  }
};

const buscarCotacaoForex = async (moeda: string): Promise<number> => {
  try {
    const data = await fetchWithProxy(
      `https://api.exchangerate-api.com/v4/latest/${moeda}`
    );
    return data && data.rates ? data.rates.USD || 0 : 0;
  } catch (error) {
    console.debug('Erro ao buscar taxa forex:', error);
    return 0;
  }
};

const calcularOperacao = async (quantidade: number, cotacaoCompraUSD: number, quote: string, multiplicador: number, quoteUsdtPrice: number = 1) => {
  const tipo = getQuoteType(quote);
  
  // Convert purchase price to quote scale if it's not stable_usd
  const cotacaoCompra = tipo === 'stable_usd' ? cotacaoCompraUSD : (cotacaoCompraUSD / (quoteUsdtPrice || 1));

  // Passo 1: Valor investido na moeda quote
  const investidoQuote = quantidade * cotacaoCompra;

  // Passo 2: USD equivalent
  const investidoUSD = tipo === 'stable_usd' ? investidoQuote : (quantidade * cotacaoCompraUSD);

  // Passo 3: Aplicar alavancagem
  const totalAlavancadoUSD = investidoUSD * multiplicador;

  return {
    investidoQuote,       // valor na moeda do par (ex: 1,010548 BTC)
    quote,                // moeda (ex: BTC)
    investidoUSD,         // valor convertido para USD
    totalAlavancadoUSD,   // valor alavancado em USD
    tipo,                 // stable_usd | crypto | fiat
    cotacaoCompraNaQuote: cotacaoCompra,
    cotacaoCompraUSD,
    tipoQuote: tipo,
  };
};

interface NewTradeFormProps {
  institutions: Instituicao[];
  openTrades?: Trade[];
  onSubmitTrade: (newTradeData: {
    data_hora: string;
    exchange: string;
    conta_corretora_id?: string;
    conta_corretora_nome?: string;
    moeda: string;
    preco_compra: number;
    quantidade: number;
    taxa_corretora_usd: number;
    stop_loss: number | null;
    alvo_1: number | null;
    alvo_2: number | null;
    alvo_3: number | null;
    alvo_4: number | null;
    alvo_5: number | null;
    alvo_6: number | null;
    tipo_operacao: 'Long' | 'Short';
    estrategia: string;
    notas: string;
    moeda_taxa: string;
    quantidade_taxa: number;
    alavancagem?: number;
  }) => void;
  onCancel: () => void;
  onSwitchToHold?: () => void;
  tradeToEdit?: Trade | null;
  saldoBanca?: number;
  theme?: 'light' | 'dark';
}

export default function NewTradeForm({
  institutions,
  openTrades = [],
  onSubmitTrade,
  onCancel,
  onSwitchToHold,
  tradeToEdit,
  saldoBanca = 10000.00,
  theme = 'dark'
}: NewTradeFormProps) {
  // Current date in YYYY-MM-DDTHH:mm local format for input value default
  const getCurrentDate = () => getLocalDateTimeInputValue();

  // Bloco A States
  const [dataHora, setDataHora] = useState(getCurrentDate());
  const [exchange, setExchange] = useState(institutions[0]?.nome || 'Binance');
  const [contaId, setContaId] = useState(getPrimaryAccount(institutions[0])?.id || '');
  const [ativoBase, setAtivoBase] = useState('');
  const [ativoCotacao, setAtivoCotacao] = useState('USDT');
  const [cotacaoAtual, setCotacaoAtual] = useState('');
  const [isFetchingPrice, setIsFetchingPrice] = useState(false);
  const [moeda, setMoeda] = useState('');
  const [tipoOperacao, setTipoOperacao] = useState<'Long' | 'Short' | null>(null);
  const [tema, setTema] = useState<'NEUTRO' | 'LONG' | 'SHORT'>('NEUTRO');

  // Sync tema when tipoOperacao changes
  useEffect(() => {
    if (tipoOperacao === 'Long') {
      setTema('LONG');
    } else if (tipoOperacao === 'Short') {
      setTema('SHORT');
    } else {
      setTema('NEUTRO');
    }
  }, [tipoOperacao]);

  const handleDirecao = (direcao: 'Long' | 'Short' | null) => {
    setTipoOperacao(direcao);
    setTema(direcao ? (direcao.toUpperCase() as 'LONG' | 'SHORT') : 'NEUTRO');
  };

  const [usdRates, setUsdRates] = useState<Record<string, number>>({
    USD: 1,
    USDT: 1,
    USDC: 1,
    BRL: 5.40,
    EUR: 0.92,
    GBP: 0.79,
  });

  const [quoteUsdtPrice, setQuoteUsdtPrice] = useState<number>(1);

  // Fetch real-time price in USDT for the quote currency if it's a crypto currency
  useEffect(() => {
    const quote = (ativoCotacao || '').trim().toUpperCase();
    if (!quote || quote === 'USDT' || quote === 'USDC' || quote === 'USD') {
      setQuoteUsdtPrice(1);
      return;
    }

    // If it's a fiat currency (other than USDT/USDC/USD), we don't treat as crypto
    if (usdRates[quote] && quote !== 'BRL' && quote !== 'EUR' && quote !== 'GBP') {
      setQuoteUsdtPrice(1);
      return;
    }

    let isMounted = true;
    const fetchQuotePrice = async () => {
      try {
        const symbol = `${quote}USDT`;
        const data = await fetchWithProxy(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}`);
        if (data && data.price && isMounted) {
          const price = parseFloat(data.price);
          if (!isNaN(price) && price > 0) {
            setQuoteUsdtPrice(price);
          }
        }
      } catch (err) {
        if (isMounted) setQuoteUsdtPrice(1);
      }
    };

    fetchQuotePrice();
    return () => {
      isMounted = false;
    };
  }, [ativoCotacao, usdRates]);

  // Fetch USD exchange rates once on mount
  useEffect(() => {
    const fetchRates = async () => {
      try {
        const data = await fetchWithProxy('https://open.er-api.com/v6/latest/USD');
        if (data && data.rates) {
          setUsdRates(prev => ({
            ...prev,
            ...data.rates,
            USDT: 1,
            USDC: 1,
          }));
        }
      } catch (err) {
        // Fallback to defaults
      }
    };
    fetchRates();
  }, []);

  // Bloco B States
  const [isLeveraged, setIsLeveraged] = useState(false);
  const [leverageMultiplier, setLeverageMultiplier] = useState('');
  const [precoCompra, setPrecoCompra] = useState('');
  const [isPrecoCompraFocused, setIsPrecoCompraFocused] = useState(false);
  const [quantidade, setQuantidade] = useState('');
  const [valorInvestido, setValorInvestido] = useState('');
  const [moedaTaxa, setMoedaTaxa] = useState('USDT');
  const [quantidadeTaxa, setQuantidadeTaxa] = useState('');
  const [taxaCorretoraUsd, setTaxaCorretoraUsd] = useState(0);
  const [executionInputMode, setExecutionInputMode] = useState<'MARGIN' | 'NOTIONAL'>('MARGIN');

  const [resultados, setResultados] = useState({
    investidoQuote: 0,
    quote: 'USDT',
    investidoUSD: 0,
    totalAlavancadoUSD: 0,
    tipo: 'stable_usd',
    cotacaoCompraNaQuote: 0,
    cotacaoCompraUSD: 0,
    tipoQuote: 'stable_usd'
  });

  const [nativeCoinRates, setNativeCoinRates] = useState<Record<string, number>>({
    'BNB': 600.0,
    'MNT': 0.70,
    'MX': 2.20
  });

  const getMoedaTaxaOptions = () => {
    const options = [{ value: 'USDT', label: 'USDT' }];
    
    const baseUpper = (ativoBase || '').trim().toUpperCase();
    if (baseUpper && baseUpper !== 'USDT' && baseUpper !== 'USDC' && baseUpper !== 'USD') {
      options.push({ value: baseUpper, label: baseUpper });
    }

    const selectedInst = institutions.find(i => i.nome === exchange);
    const selectedInstNativeCoin = selectedInst?.native_coin?.trim().toUpperCase();
    if (selectedInstNativeCoin && selectedInstNativeCoin !== 'USDT' && selectedInstNativeCoin !== 'USDC' && selectedInstNativeCoin !== 'USD' && selectedInstNativeCoin !== baseUpper) {
      options.push({ value: selectedInstNativeCoin, label: selectedInstNativeCoin });
    }

    const currentUpper = (moedaTaxa || '').trim().toUpperCase();
    if (currentUpper && !options.some(o => o.value === currentUpper)) {
      options.push({ value: currentUpper, label: currentUpper });
    }

    return options;
  };

  // Keep moedaTaxa valid when options shift
  useEffect(() => {
    const opts = getMoedaTaxaOptions();
    if (moedaTaxa && !opts.some(o => o.value === moedaTaxa)) {
      setMoedaTaxa('USDT');
    }
  }, [ativoBase, exchange, institutions]);

  // Fetch exchange rate from Binance for the selected native coin
  useEffect(() => {
    const selectedInst = institutions.find(i => i.nome === exchange);
    const nativeCoin = selectedInst?.native_coin?.trim().toUpperCase();
    if (!nativeCoin || nativeCoin === 'USDT' || nativeCoin === 'USDC' || nativeCoin === 'USD') return;

    let isMounted = true;
    const fetchNativeCoinPrice = async () => {
      try {
        const data = await fetchWithProxy(`https://api.binance.com/api/v3/ticker/price?symbol=${nativeCoin}USDT`);
        if (data && data.price) {
          const price = parseFloat(data.price);
          if (!isNaN(price) && price > 0 && isMounted) {
            setNativeCoinRates(prev => ({
              ...prev,
              [nativeCoin]: price
            }));
          }
        }
      } catch (err) {
        // Silent recovery
      }
    };

    fetchNativeCoinPrice();
    return () => {
      isMounted = false;
    };
  }, [exchange, institutions]);

  // 3-way dynamic binding helper calculations
  const parseToFloat = (val: string): number => {
    const clean = val.replace(',', '.').trim();
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  const formatSmartPreciso = (value: number | string | null | undefined, tipoQuote: string) => {
    if (value === null || value === undefined || value === '') return '';
    const num = Number(String(value).replace(',', '.'));
    if (isNaN(num)) return '';
    const converted = tipoQuote === 'stable_usd' ? num : (num / (quoteUsdtPrice || 1));
    return formatSmart(converted);
  };

  const handleAtivoBaseChange = (val: string) => {
    setAtivoBase(val);
    setMoeda(val.trim().toUpperCase());
  };

  const handleChangeAtivoOuPar = (campo: 'ativo' | 'par', valor: string) => {
    const ativoMudou = campo === 'ativo';
    const parMudou = campo === 'par';

    if (ativoMudou) {
      setAtivoBase(valor);
      setMoeda(valor.trim().toUpperCase());
    } else if (parMudou) {
      setAtivoCotacao(valor);
    }

    if (ativoMudou || parMudou) {
      setPrecoCompra('');
      setCotacaoAtual('');
      setQuantidade('');
      setValorInvestido('');
      setIsLeveraged(false);
      setLeverageMultiplier('');
      setStopLoss('0');
      setRiscoMaximo('');
      setAlvo1('0');
      setAlvo2('0');
      setAlvo3('0');
      setAlvo4('0');
      setAlvo5('0');
      setAlvo6('0');
      setAlvosClosePct(['', '', '', '', '', '']);
      setQuantidadeTaxa('');
      setTaxaCorretoraUsd(0);

      setResultados({
        investidoQuote: 0,
        quote: parMudou ? valor.toUpperCase() : (ativoCotacao || '').toUpperCase(),
        investidoUSD: 0,
        totalAlavancadoUSD: 0,
        tipo: getQuoteType(parMudou ? valor : ativoCotacao),
        cotacaoCompraNaQuote: 0,
        cotacaoCompraUSD: 0,
        tipoQuote: getQuoteType(parMudou ? valor : ativoCotacao)
      });
    }
  };

  // Recalcular sempre que os inputs relevantes mudarem
  useEffect(() => {
    const rawQty = parseToFloat(quantidade);
    const preco = parseToFloat(precoCompra);
    const q = (ativoCotacao || '').trim().toUpperCase();
    const mult = isLeveraged ? (parseFloat(leverageMultiplier) || 1) : 1;
    const qtyForCalc = executionInputMode === 'NOTIONAL' && mult > 1 ? rawQty / mult : rawQty;

    let isMounted = true;
    if (qtyForCalc > 0 && preco > 0 && q) {
      calcularOperacao(
        qtyForCalc,
        preco,
        q,
        mult,
        quoteUsdtPrice
      ).then((res) => {
        if (isMounted) {
          setResultados(res);
        }
      });
    } else {
      setResultados({
        investidoQuote: 0,
        quote: q,
        investidoUSD: 0,
        totalAlavancadoUSD: 0,
        tipo: getQuoteType(q),
        cotacaoCompraNaQuote: 0,
        cotacaoCompraUSD: 0,
        tipoQuote: getQuoteType(q)
      });
    }
    return () => {
      isMounted = false;
    };
  }, [quantidade, precoCompra, ativoCotacao, leverageMultiplier, isLeveraged, quoteUsdtPrice, executionInputMode]);

  // Fetch real-time price when exchange, base/quote are entered
  useEffect(() => {
    if (!ativoBase.trim() || !ativoCotacao.trim() || !exchange) return;

    let isMounted = true;
    const fetchPrice = async () => {
      setIsFetchingPrice(true);
      try {
        const base = ativoBase.trim().toUpperCase();
        const quote = ativoCotacao.trim().toUpperCase();
        
        const preco = await buscarCotacaoPorExchange(exchange, base, quote);
        
        if (preco && preco > 0 && isMounted) {
          setCotacaoAtual(String(preco));
          
          const quoteType = getQuoteType(quote);
          const precoUSD = quoteType === 'stable_usd' ? preco : (preco * (quoteUsdtPrice || 1));
          
          setPrecoCompra(curr => {
            const val = parseFloat(curr);
            return (isNaN(val) || val <= 0) ? String(precoUSD) : curr;
          });
          
          // Recalculate other depending values if any are specified in terms of USD price
          const q = parseToFloat(quantidade);
          const v = parseToFloat(valorInvestido);
          if (q > 0) {
            setValorInvestido(String(Number((precoUSD * q).toFixed(8))));
          } else if (v > 0) {
            setQuantidade(String(Number((v / precoUSD).toFixed(8))));
          }
        }
      } catch (err) {
        // Silent catch
      } finally {
        if (isMounted) {
          setIsFetchingPrice(false);
        }
      }
    };

    const delay = setTimeout(() => {
      fetchPrice();
    }, 600);

    return () => {
      isMounted = false;
      clearTimeout(delay);
    };
  }, [exchange, ativoBase, ativoCotacao, quoteUsdtPrice]);

  const selectedInstitution = institutions.find(
    (inst) => inst.nome.toLowerCase() === exchange.toLowerCase()
  );
  const availableAccounts = selectedInstitution?.contas || [];
  const resolvedAccount =
    availableAccounts.find((acc) => acc.id === contaId) || getPrimaryAccount(selectedInstitution);

  const matchingOpenTrade =
    !tradeToEdit && tipoOperacao && ativoBase.trim()
      ? findMatchingOpenTrade(
          openTrades,
          {
            moeda: ativoBase.trim().toUpperCase(),
            exchange,
            conta_corretora_id: resolvedAccount?.id,
            conta_corretora_nome: resolvedAccount?.nome_conta,
            tipo_operacao: tipoOperacao,
          },
          institutions
        )
      : null;

  const lockedLeverage = matchingOpenTrade ? getTradeLeverage(matchingOpenTrade) : null;
  const isLeverageLocked = lockedLeverage !== null;

  useEffect(() => {
    if (lockedLeverage !== null) {
      if (lockedLeverage > 1) {
        setIsLeveraged(true);
        setLeverageMultiplier(String(lockedLeverage));
      } else {
        setIsLeveraged(false);
        setLeverageMultiplier('');
      }
    }
  }, [matchingOpenTrade?.id, lockedLeverage]);

  const handleChangeExchange = (selectedExchange: string) => {
    setExchange(selectedExchange);
    const matchedInst = institutions.find(
      (inst) => inst.nome.toLowerCase() === selectedExchange.toLowerCase()
    );
    setContaId(getPrimaryAccount(matchedInst)?.id || '');
    const exchangeData = EXCHANGES.find(e => e.nome === selectedExchange);
    if (exchangeData) {
      setMoedaTaxa(exchangeData.moedaTaxa || '');
    }
  };

  const getQuotePriceInUSD = (): number => {
    const quote = (ativoCotacao || 'USDT').toUpperCase();
    if (quote === 'USD' || quote === 'USDT' || quote === 'USDC') {
      return 1;
    }
    
    // Check if it is a crypto currency with a fetched Binance price
    if (quoteUsdtPrice && quoteUsdtPrice !== 1) {
      return quoteUsdtPrice;
    }
    
    // Otherwise check fiat usdRates
    if (usdRates[quote]) {
      return 1 / usdRates[quote];
    }
    
    return 1;
  };

  const getValorInvestidoInUSD = () => {
    const v = parseToFloat(valorInvestido);
    if (!v) return 0;
    return v * getQuotePriceInUSD();
  };

  // Proportion cascaded quantities for risk management
  const getCascadeQuantities = (totalQty: number) => {
    const q1 = totalQty * 0.30;
    const r1 = totalQty - q1;

    const q2 = r1 * 0.30;
    const r2 = r1 - q2;

    const q3 = r2 * 0.35;
    const r3 = r2 - q3;

    const q4 = r3 * 0.40;
    const r4 = r3 - q4;

    const q5 = r4 * 0.50;
    const q6 = r4 - q5;

    return { q1, q2, q3, q4, q5, q6 };
  };

  const getTargetQuantity = (num: number): number => {
    const totalQty = parseToFloat(quantidade);
    if (totalQty <= 0) return 0;

    const cascades = getCascadeQuantities(totalQty);
    switch (num) {
      case 1: return cascades.q1;
      case 2: return cascades.q2;
      case 3: return cascades.q3;
      case 4: return cascades.q4;
      case 5: return cascades.q5;
      case 6: return cascades.q6;
      default: return 0;
    }
  };

  const getPercentageDistance = (targetValStr: string, isStop: boolean = false) => {
    const entry = parseToFloat(precoCompra);
    const target = parseToFloat(targetValStr);
    if (entry <= 0 || target <= 0) return '';

    const pct = ((target - entry) / entry) * 100;
    
    // For Short, actual PnL direction is opposite
    const actualPct = tipoOperacao === 'Short' ? -pct : pct;
    const sign = actualPct >= 0 ? '+' : '';
    return `${sign}${actualPct.toFixed(1)}%`;
  };

  const handleExecucaoChange = (campo: 'cotacaoCompra' | 'quantidade' | 'valorInvestido', valor: string) => {
    if (campo === 'valorInvestido') {
      const val = formatNumberInput(valor);
      setValorInvestido(val);
      const v = parseToFloat(val);
      const p = parseToFloat(precoCompra);
      if (p > 0 && v > 0) {
        setQuantidade(String(Number((v / p).toFixed(8))));
      }
    } else if (campo === 'quantidade') {
      const val = formatNumberInput(valor);
      setQuantidade(val);
      const q = parseToFloat(val);
      const p = parseToFloat(precoCompra);
      if (p > 0 && q > 0) {
        setValorInvestido(String(Number((q * p).toFixed(8))));
      }
    } else if (campo === 'cotacaoCompra') {
      const val = formatNumberInput(valor);
      setPrecoCompra(val);
      const p = parseToFloat(val);
      const v = parseToFloat(valorInvestido);
      if (p > 0 && v > 0) {
        setQuantidade(String(Number((v / p).toFixed(8))));
      }
    }
  };

  // Bloco C States
  const [stopLoss, setStopLoss] = useState('0');
  const [alvo1, setAlvo1] = useState('0');
  const [alvo2, setAlvo2] = useState('0');
  const [alvo3, setAlvo3] = useState('0');
  const [alvo4, setAlvo4] = useState('0');
  const [alvo5, setAlvo5] = useState('0');
  const [alvo6, setAlvo6] = useState('0');
  const [alvosClosePct, setAlvosClosePct] = useState<string[]>(['', '', '', '', '', '']);
  const [riscoMaximo, setRiscoMaximo] = useState('');
  const [tipoRisco, setTipoRisco] = useState<'USD' | 'PERCENTUAL'>('USD'); // 'USD' ou 'PERCENTUAL'
  const [riscoPercentual, setRiscoPercentual] = useState(''); // Ex: 1 para 1%
  const [showModalRisco, setShowModalRisco] = useState(false);
  const [showModalDiario, setShowModalDiario] = useState(false);
  const [rrSelecionado, setRrSelecionado] = useState<number | null>(null);
  const [rrPersonalizado, setRrPersonalizado] = useState({ risco: 1, recompensa: 2 });

  const [errors, setErrors] = useState<Record<string, string>>({
    stopLoss: '',
    alvo1: '',
    alvo2: '',
    alvo3: '',
    alvo4: '',
    alvo5: '',
    alvo6: '',
  });

  const validarGestaoRisco = (
    campo: string,
    valor: string,
    direcao: 'Long' | 'Short' | string,
    cotacaoCompraStr: string
  ): { valido: boolean; mensagem: string } => {
    const cotacaoCompra = parseToFloat(cotacaoCompraStr);
    if (!direcao || cotacaoCompra <= 0) return { valido: true, mensagem: '' };

    const num = parseToFloat(valor);
    if (num <= 0) return { valido: true, mensagem: '' };

    const sl_val = parseToFloat(stopLoss);
    const a1_val = parseToFloat(alvo1);
    const a2_val = parseToFloat(alvo2);
    const a3_val = parseToFloat(alvo3);
    const a4_val = parseToFloat(alvo4);
    const a5_val = parseToFloat(alvo5);
    const a6_val = parseToFloat(alvo6);

    const dirUpper = direcao.toUpperCase();

    if (dirUpper === 'LONG') {
      switch (campo) {
        case 'stopLoss':
          // Trailing Stop (Stop Gain) permitido: sem validação rígida de limite de entrada
          break;
        case 'alvo1':
          if (num <= cotacaoCompra) {
            return { valido: false, mensagem: `Alvo 1 (${num}) deve ser MAIOR que a entrada (${cotacaoCompra}) em LONG` };
          }
          break;
        case 'alvo2':
          if (a1_val > 0 && num <= a1_val) {
            return { valido: false, mensagem: `Alvo 2 (${num}) deve ser MAIOR que Alvo 1 (${a1_val})` };
          }
          break;
        case 'alvo3':
          if (a2_val > 0 && num <= a2_val) {
            return { valido: false, mensagem: `Alvo 3 (${num}) deve ser MAIOR que Alvo 2 (${a2_val})` };
          }
          break;
        case 'alvo4':
          if (a3_val > 0 && num <= a3_val) {
            return { valido: false, mensagem: `Alvo 4 (${num}) deve ser MAIOR que Alvo 3 (${a3_val})` };
          }
          break;
        case 'alvo5':
          if (a4_val > 0 && num <= a4_val) {
            return { valido: false, mensagem: `Alvo 5 (${num}) deve ser MAIOR que Alvo 4 (${a4_val})` };
          }
          break;
        case 'alvo6':
          if (a5_val > 0 && num <= a5_val) {
            return { valido: false, mensagem: `Alvo 6 (${num}) deve ser MAIOR que Alvo 5 (${a5_val})` };
          }
          break;
      }
    } else if (dirUpper === 'SHORT') {
      switch (campo) {
        case 'stopLoss':
          // Trailing Stop (Stop Gain) permitido: sem validação rígida de limite de entrada
          break;
        case 'alvo1':
          if (num >= cotacaoCompra) {
            return { valido: false, mensagem: `Alvo 1 (${num}) deve ser MENOR que a entrada (${cotacaoCompra}) em SHORT` };
          }
          break;
        case 'alvo2':
          if (a1_val > 0 && num >= a1_val) {
            return { valido: false, mensagem: `Alvo 2 (${num}) deve ser MENOR que Alvo 1 (${a1_val})` };
          }
          break;
        case 'alvo3':
          if (a2_val > 0 && num >= a2_val) {
            return { valido: false, mensagem: `Alvo 3 (${num}) deve ser MENOR que Alvo 2 (${a2_val})` };
          }
          break;
        case 'alvo4':
          if (a3_val > 0 && num >= a3_val) {
            return { valido: false, mensagem: `Alvo 4 (${num}) deve ser MENOR que Alvo 3 (${a3_val})` };
          }
          break;
        case 'alvo5':
          if (a4_val > 0 && num >= a4_val) {
            return { valido: false, mensagem: `Alvo 5 (${num}) deve ser MENOR que Alvo 4 (${a4_val})` };
          }
          break;
        case 'alvo6':
          if (a5_val > 0 && num >= a5_val) {
            return { valido: false, mensagem: `Alvo 6 (${num}) deve ser MENOR que Alvo 5 (${a5_val})` };
          }
          break;
      }
    }

    return { valido: true, mensagem: '' };
  };

  useEffect(() => {
    const campos = ['stopLoss', 'alvo1', 'alvo2', 'alvo3', 'alvo4', 'alvo5', 'alvo6'];
    const newErrors: Record<string, string> = {};
    const vals: Record<string, string> = { stopLoss, alvo1, alvo2, alvo3, alvo4, alvo5, alvo6 };

    for (const campo of campos) {
      const result = validarGestaoRisco(campo, vals[campo], tipoOperacao, precoCompra);
      if (!result.valido) {
        newErrors[campo] = result.mensagem;
      }
    }
    setErrors(newErrors);
  }, [tipoOperacao, precoCompra, stopLoss, alvo1, alvo2, alvo3, alvo4, alvo5, alvo6]);

  // Bloco D States
  const [strategies, setStrategies] = useState<{ id: string | number; name: string }[]>([]);
  const [estrategia, setEstrategia] = useState('Sala de Sinais');
  const [isAddingStrategy, setIsAddingStrategy] = useState(false);
  const [newStrategyName, setNewStrategyName] = useState('');
  const [notas, setNotas] = useState('');

  // NOVOS CAMPOS DO DIÁRIO DE BORDO ELETRÔNICO
  const [gatilhoEntrada, setGatilhoEntrada] = useState('SALA_DE_SINAIS');
  const [analiseContexto, setAnaliseContexto] = useState('');
  const [acertouSetup, setAcertouSetup] = useState<'SIM' | 'NÃO' | 'PARCIAL' | null>(null);
  const [seguiuPlano, setSeguiuPlano] = useState<'SIM' | 'NÃO' | 'PARCIAL' | null>(null);
  const [erroOperacional, setErroOperacional] = useState<boolean | null>(null);
  const [notaTrade, setNotaTrade] = useState<number>(0);
  const [emocaoTrade, setEmocaoTrade] = useState<'CALMO' | 'ANSIOSO' | 'MEDO' | 'GANANCIA' | 'DUVIDA' | 'NEUTRO' | null>(null);
  const [disciplinaTrade, setDisciplinaTrade] = useState<'SEGUIU' | 'DESVIOU' | 'IGNOROU' | null>(null);
  const [licaoAprendida, setLicaoAprendida] = useState('');
  const [intencaoTrade, setIntencaoTrade] = useState<'SCALPING' | 'DAY_TRADE' | 'SWING_TRADE' | 'POSITION' | ''>('');

  // Importação de print de sinal por imagem
  const [isParsingSignalImage, setIsParsingSignalImage] = useState(false);
  const [signalImageError, setSignalImageError] = useState<string | null>(null);
  const [signalImagePreview, setSignalImagePreview] = useState<string | null>(null);
  const [signalImportSummary, setSignalImportSummary] = useState<string | null>(null);
  const [isDraggingSignalImage, setIsDraggingSignalImage] = useState(false);
  const signalFileInputRef = useRef<HTMLInputElement | null>(null);
  const signalPasteInputRef = useRef<HTMLInputElement | null>(null);
  const processSignalImageRef = useRef<(file: File) => Promise<void>>(async () => {});

  // Local validation error message
  const [validationError, setValidationError] = useState<string | null>(null);

  const calcularStopEAlvosPorRR = (rr: number, precoEntrada: number, direcao: string | null) => {
    if (!precoEntrada || !rr || !direcao) return { stopSugerido: null, alvosSugeridos: [] };

    // RR é a relação recompensa:risco (ex: 1:2 = recompensa 2x o risco)
    // Para calcular, precisamos de uma porcentagem base de risco
    const riscoBase = 0.005; // 0.5% como padrão (configurável)

    const valorRisco = precoEntrada * riscoBase;
    const valorRecompensa = valorRisco * rr;

    let stopSugerido = 0;
    let alvosSugeridos: number[] = [];

    if (direcao.toLowerCase() === 'long') {
      stopSugerido = precoEntrada - valorRisco;
      alvosSugeridos = [
        precoEntrada + valorRecompensa,      // Alvo 1: 1R
        precoEntrada + valorRecompensa * 2,  // Alvo 2: 2R
        precoEntrada + valorRecompensa * 3,  // Alvo 3: 3R
        precoEntrada + valorRecompensa * 4,  // Alvo 4: 4R
        precoEntrada + valorRecompensa * 5,  // Alvo 5: 5R
        precoEntrada + valorRecompensa * 6,  // Alvo 6: 6R
      ];
    } else { // 'Short'
      stopSugerido = precoEntrada + valorRisco;
      alvosSugeridos = [
        precoEntrada - valorRecompensa,
        precoEntrada - valorRecompensa * 2,
        precoEntrada - valorRecompensa * 3,
        precoEntrada - valorRecompensa * 4,
        precoEntrada - valorRecompensa * 5,
        precoEntrada - valorRecompensa * 6,
      ];
    }

    return { stopSugerido, alvosSugeridos };
  };

  const calcularPositionSize = () => {
    const precoEntrada = parseToFloat(precoCompra);
    const stopLossVal = parseToFloat(stopLoss);
    const riscoMax = parseToFloat(riscoMaximo);

    if (!precoEntrada || !stopLossVal || !riscoMax) {
      return { quantidadeSugerida: null, valorSugerido: null };
    }

    const isShort = tipoOperacao === 'Short';
    const diferenca = isShort ? (stopLossVal - precoEntrada) : (precoEntrada - stopLossVal);

    if (diferenca <= 0) {
      return { quantidadeSugerida: null, valorSugerido: null };
    }

    const qty = riscoMax / diferenca;
    const valorTotal = qty * precoEntrada;

    return {
      quantidadeSugerida: qty,
      valorSugerido: valorTotal,
    };
  };

  const { quantidadeSugerida, valorSugerido } = calcularPositionSize();

  // Load strategies from LocalStorage (key @kryp:strategies), fallback to default list
  useEffect(() => {
    const salaItem = { id: 'sala-sinais', name: 'Sala de Sinais' };
    const stored = localStorage.getItem('@kryp:strategies');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasSala = parsed.some(
            (s: any) => typeof s?.name === 'string' && s.name.trim().toLowerCase() === 'sala de sinais'
          );
          const list = hasSala ? parsed : [salaItem, ...parsed];
          if (!hasSala) {
            localStorage.setItem('@kryp:strategies', JSON.stringify(list));
          }
          setStrategies(list);
          if (tradeToEdit) {
            setEstrategia(tradeToEdit.estrategia || 'Sala de Sinais');
          } else {
            setEstrategia('Sala de Sinais');
          }
          return;
        }
      } catch (err) {
        console.error('Erro ao ler estratégias do localStorage:', err);
      }
    }
    
    // Default list
    const defaults = [
      salaItem,
      { id: '1', name: 'Price Action clássico' },
      { id: '2', name: 'SMC / ICT' },
      { id: '3', name: 'Suporte e Resistência' },
      { id: '4', name: 'Elliott Wave' },
      { id: '5', name: 'Tape Reading' },
      { id: '6', name: 'Momentum' },
      { id: '7', name: 'Outro' }
    ];
    setStrategies(defaults);
    if (tradeToEdit) {
      setEstrategia(tradeToEdit.estrategia || 'Sala de Sinais');
    } else {
      setEstrategia('Sala de Sinais');
    }
  }, [tradeToEdit]);

  const handleAddStrategy = () => {
    setIsAddingStrategy(prev => !prev);
    setNewStrategyName('');
  };

  const handleConfirmNewStrategy = () => {
    const trimmedName = newStrategyName.trim();
    if (!trimmedName) return;

    const existing = strategies.find(s => s.name.toLowerCase() === trimmedName.toLowerCase());
    if (existing) {
      setEstrategia(existing.name);
      setIsAddingStrategy(false);
      setNewStrategyName('');
      return;
    }

    const newStrategy = { id: Date.now().toString(), name: trimmedName };
    setStrategies(prev => {
      const updated = [...prev, newStrategy].sort((a, b) => a.name.localeCompare(b.name));
      localStorage.setItem('@kryp:strategies', JSON.stringify(updated));
      return updated;
    });
    setEstrategia(trimmedName);
    setIsAddingStrategy(false);
    setNewStrategyName('');
  };

  // Dynamic fee calculation (useEffect)
  useEffect(() => {
    const amt = parseFloat(quantidadeTaxa.replace(',', '.'));
    if (isNaN(amt) || amt <= 0) {
      setTaxaCorretoraUsd(0);
      return;
    }

    const baseUpper = (ativoBase || '').trim().toUpperCase();
    const selectedInst = institutions.find(i => i.nome === exchange);
    const selectedInstNativeCoin = selectedInst?.native_coin?.trim().toUpperCase();

    let multiplier = 1.0;

    if (moedaTaxa === 'USDT' || moedaTaxa === 'USDC' || moedaTaxa === 'USD') {
      multiplier = 1.0;
    } else if (baseUpper && moedaTaxa === baseUpper) {
      const entryPrice = parseFloat(precoCompra.replace(',', '.'));
      multiplier = isNaN(entryPrice) ? 1.0 : entryPrice;
    } else if (selectedInstNativeCoin && moedaTaxa === selectedInstNativeCoin) {
      multiplier = nativeCoinRates[selectedInstNativeCoin] || 1.0;
    } else {
      // Fallback in case it's one of the standard mockData coins
      switch (moedaTaxa) {
        case 'BTC':
          multiplier = 68420.50;
          break;
        case 'ETH':
          multiplier = 3500.00;
          break;
        case 'BNB':
          multiplier = 600.00;
          break;
        default:
          multiplier = 1.0;
      }
    }

    setTaxaCorretoraUsd(Number((amt * multiplier).toFixed(8)));
  }, [moedaTaxa, quantidadeTaxa, precoCompra, ativoBase, exchange, institutions, nativeCoinRates]);

  // Handle default exchange update or pre-fill if tradeToEdit is provided
  useEffect(() => {
    if (tradeToEdit) {
      setDataHora(
        tradeToEdit.data_hora
          ? toLocalDateTimeInputValue(tradeToEdit.data_hora) || getCurrentDate()
          : getCurrentDate()
      );
      setExchange(tradeToEdit.exchange);
      const matchedInst = institutions.find(
        (i) => i.nome.toLowerCase() === (tradeToEdit.exchange || '').toLowerCase()
      );
      const matchedAcc =
        matchedInst?.contas?.find((c) => c.id === tradeToEdit.conta_corretora_id) ||
        matchedInst?.contas?.find(
          (c) =>
            tradeToEdit.conta_corretora_nome &&
            c.nome_conta.trim().toLowerCase() === tradeToEdit.conta_corretora_nome.trim().toLowerCase()
        ) ||
        getPrimaryAccount(matchedInst);
      setContaId(matchedAcc?.id || '');
      setMoeda(tradeToEdit.moeda);
      setAtivoBase(tradeToEdit.moeda);
      setAtivoCotacao('USDT'); // default standard
      setTipoOperacao(tradeToEdit.tipo_operacao || 'Long');
      setPrecoCompra(String(tradeToEdit.preco_compra));
      setQuantidade(String(tradeToEdit.quantidade));
      setValorInvestido(String(Number((tradeToEdit.preco_compra * tradeToEdit.quantidade).toFixed(8))));
      setStopLoss(tradeToEdit.stop_loss !== null && tradeToEdit.stop_loss !== undefined ? String(tradeToEdit.stop_loss) : '0');
      setAlvo1(tradeToEdit.alvo_1 !== null && tradeToEdit.alvo_1 !== undefined ? String(tradeToEdit.alvo_1) : '0');
      setAlvo2(tradeToEdit.alvo_2 !== null && tradeToEdit.alvo_2 !== undefined ? String(tradeToEdit.alvo_2) : '0');
      setAlvo3(tradeToEdit.alvo_3 !== null && tradeToEdit.alvo_3 !== undefined ? String(tradeToEdit.alvo_3) : '0');
      setAlvo4(tradeToEdit.alvo_4 !== null && tradeToEdit.alvo_4 !== undefined ? String(tradeToEdit.alvo_4) : '0');
      setAlvo5(tradeToEdit.alvo_5 !== null && tradeToEdit.alvo_5 !== undefined ? String(tradeToEdit.alvo_5) : '0');
      setAlvo6(tradeToEdit.alvo_6 !== null && tradeToEdit.alvo_6 !== undefined ? String(tradeToEdit.alvo_6) : '0');
      const loadedClosePcts = parseTradeTargetClosePercents(tradeToEdit.notas);
      setAlvosClosePct(loadedClosePcts.map((pct) => (pct !== null ? String(pct) : '')));
      setEstrategia(tradeToEdit.estrategia || 'Price Action');
      const loadedNotas = tradeToEdit.notas || '';
      try {
        if (loadedNotas.trim().startsWith('{')) {
          const diary = JSON.parse(loadedNotas);
          setGatilhoEntrada(diary.gatilhoEntrada || '');
          setAnaliseContexto(diary.analiseContexto || '');
          setAcertouSetup(diary.acertouSetup || null);
          setSeguiuPlano(diary.seguiuPlano || null);
          setErroOperacional(diary.erroOperacional !== undefined ? diary.erroOperacional : null);
          setNotaTrade(diary.notaTrade || 0);
          setEmocaoTrade(diary.emocaoTrade || null);
          setDisciplinaTrade(diary.disciplinaTrade || null);
          setLicaoAprendida(diary.licaoAprendida || '');
          setIntencaoTrade(diary.intencaoTrade || '');
          setNotas(loadedNotas);
        } else {
          setGatilhoEntrada('');
          setAnaliseContexto(loadedNotas);
          setAcertouSetup(null);
          setSeguiuPlano(null);
          setErroOperacional(null);
          setNotaTrade(0);
          setEmocaoTrade(null);
          setDisciplinaTrade(null);
          setLicaoAprendida('');
          setIntencaoTrade('');
          setNotas(loadedNotas);
        }
      } catch (e) {
        setGatilhoEntrada('');
        setAnaliseContexto(loadedNotas);
        setAcertouSetup(null);
        setSeguiuPlano(null);
        setErroOperacional(null);
        setNotaTrade(0);
        setEmocaoTrade(null);
        setDisciplinaTrade(null);
        setLicaoAprendida('');
        setIntencaoTrade('');
        setNotas(loadedNotas);
      }
      setMoedaTaxa(tradeToEdit.moeda_taxa || 'USDT');
      setQuantidadeTaxa(tradeToEdit.quantidade_taxa ? String(tradeToEdit.quantidade_taxa) : '');
      setExecutionInputMode('MARGIN');
      const savedLev = Number(tradeToEdit.alavancagem || 1);
      if (savedLev > 1) {
        setIsLeveraged(true);
        setLeverageMultiplier(String(savedLev));
      } else {
        setIsLeveraged(false);
        setLeverageMultiplier('');
      }
    } else {
      if (institutions.length > 0 && !institutions.some(i => i.nome === exchange)) {
        setExchange(institutions[0].nome);
        setContaId(getPrimaryAccount(institutions[0])?.id || '');
      }
    }
  }, [tradeToEdit, institutions]);

  const handleClearForm = () => {
    setDataHora(getCurrentDate());
    if (institutions.length > 0) {
      setExchange(institutions[0].nome);
      setContaId(getPrimaryAccount(institutions[0])?.id || '');
    } else {
      setExchange('Binance');
      setContaId('');
    }
    setMoeda('');
    setAtivoBase('');
    setAtivoCotacao('USDT');
    setCotacaoAtual('');
    setTipoOperacao(null);
    setPrecoCompra('');
    setQuantidade('');
    setValorInvestido('');
    setIsLeveraged(false);
    setLeverageMultiplier('');
    setExecutionInputMode('MARGIN');
    setMoedaTaxa('USDT');
    setQuantidadeTaxa('');
    setTaxaCorretoraUsd(0);
    setStopLoss('0');
    setRiscoMaximo('');
    setAlvo1('0');
    setAlvo2('0');
    setAlvo3('0');
    setAlvo4('0');
    setAlvo5('0');
    setAlvo6('0');
    setAlvosClosePct(['', '', '', '', '', '']);
    const salaOpt = strategies.find((s) => s.name.toLowerCase() === 'sala de sinais');
    if (salaOpt) {
      setEstrategia(salaOpt.name);
    } else {
      setEstrategia('Sala de Sinais');
    }
    setNotas('');
    setGatilhoEntrada('SALA_DE_SINAIS');
    setAnaliseContexto('');
    setAcertouSetup(null);
    setSeguiuPlano(null);
    setErroOperacional(null);
    setNotaTrade(0);
    setEmocaoTrade(null);
    setDisciplinaTrade(null);
    setLicaoAprendida('');
    setIntencaoTrade('');
    setValidationError(null);
    setSignalImageError(null);
    setSignalImagePreview(null);
    setSignalImportSummary(null);
    setResultados({
      investidoQuote: 0,
      quote: 'USDT',
      investidoUSD: 0,
      totalAlavancadoUSD: 0,
      tipo: 'stable_usd',
      cotacaoCompraNaQuote: 0,
      cotacaoCompraUSD: 0,
      tipoQuote: 'stable_usd'
    });
  };

  const processSignalImageFile = async (file: File) => {
    if (!file) return;
    const isImageExt = /\.(png|jpe?g|webp|gif)$/i.test(file.name || '');
    if (file.type && !file.type.startsWith('image/') && !isImageExt) {
      setSignalImageError('Selecione um arquivo de imagem válido (PNG, JPG ou WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSignalImageError('A imagem excede o limite de 10 MB.');
      return;
    }

    setSignalImageError(null);
    setSignalImportSummary(null);
    setIsParsingSignalImage(true);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
        reader.readAsDataURL(file);
      });

      if (!dataUrl.startsWith('data:image/')) {
        setSignalImageError('O conteúdo enviado não é uma imagem válida (PNG, JPG ou WEBP).');
        return;
      }

      const detectedMimeMatch = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,/i);
      const mimeType = (detectedMimeMatch?.[1] || file.type || 'image/png').toLowerCase();

      setSignalImagePreview(dataUrl);

      const response = await fetch('/api/trades/parse-signal-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
        }),
      });

      const rawResponseText = await response.text();
      let payload: any = {};
      try {
        payload = rawResponseText ? JSON.parse(rawResponseText) : {};
      } catch {
        payload = {};
      }

      if (!response.ok || !payload?.signal) {
        const errorParts = [
          payload?.error,
          payload?.detail,
          !payload?.error && !response.ok ? `Erro HTTP ${response.status}` : null,
          !payload?.error && response.ok && rawResponseText.trim().startsWith('<')
            ? 'O servidor retornou HTML em vez da API (reinicie a página e tente novamente).'
            : null,
        ].filter(Boolean);
        setSignalImageError(errorParts.join(' — ') || 'Não foi possível extrair os dados desta imagem.');
        return;
      }

      const signal = payload.signal;
      const ativoClean = String(signal.ativo || '')
        .replace(/^#/, '')
        .split('/')[0]
        .trim()
        .toUpperCase();
      const cotacaoClean = String(signal.cotacao || 'USDT').trim().toUpperCase() || 'USDT';

      const entradaNum =
        typeof signal.entrada === 'number' && Number.isFinite(signal.entrada) && signal.entrada > 0
          ? signal.entrada
          : null;
      const stopNum =
        typeof signal.stopLoss === 'number' && Number.isFinite(signal.stopLoss) && signal.stopLoss > 0
          ? signal.stopLoss
          : null;
      const alvosNums: number[] = Array.isArray(signal.alvos)
        ? signal.alvos
            .slice(0, 6)
            .map((v: unknown) => Number(v))
            .filter((n: number) => Number.isFinite(n) && n > 0)
        : [];

      const direcao = inferSignalDirection(signal.direcao, entradaNum, stopNum, alvosNums);

      if (ativoClean) {
        setAtivoBase(ativoClean);
        setMoeda(ativoClean);
      }
      if (cotacaoClean) {
        setAtivoCotacao(cotacaoClean);
      }
      setTipoOperacao(direcao);

      const matchedForLock =
        !tradeToEdit && ativoClean
          ? findMatchingOpenTrade(
              openTrades,
              {
                moeda: ativoClean,
                exchange,
                conta_corretora_id: resolvedAccount?.id,
                conta_corretora_nome: resolvedAccount?.nome_conta,
                tipo_operacao: direcao,
              },
              institutions
            )
          : null;

      const levNum =
        typeof signal.alavancagem === 'number' && Number.isFinite(signal.alavancagem) && signal.alavancagem > 0
          ? signal.alavancagem
          : null;

      if (!matchedForLock) {
        if (levNum && levNum > 1) {
          setIsLeveraged(true);
          setLeverageMultiplier(formatSignalNumberString(levNum));
        } else {
          setIsLeveraged(false);
          setLeverageMultiplier('');
        }
      }

      const entradaStr = formatSignalNumberString(entradaNum);
      if (entradaStr) {
        setPrecoCompra(entradaStr);
        const currentQty = parseToFloat(quantidade);
        const currentTotal = parseToFloat(valorInvestido);
        if (currentQty > 0 && entradaNum) {
          setValorInvestido((currentQty * entradaNum).toFixed(2));
        } else if (currentTotal > 0 && entradaNum) {
          setQuantidade((currentTotal / entradaNum).toFixed(8).replace(/\.?0+$/, ''));
        }
      }

      setStopLoss(stopNum ? formatSignalNumberString(stopNum) : '0');

      const targetSetters = [setAlvo1, setAlvo2, setAlvo3, setAlvo4, setAlvo5, setAlvo6];
      targetSetters.forEach((setter, idx) => {
        const val = alvosNums[idx];
        setter(val ? formatSignalNumberString(val) : '0');
      });

      setAlvosClosePct(getDefaultTargetClosePercents(alvosNums.length));

      const mappedStyle = mapTimeframeToTradeStyle(signal.tempoGrafico);
      if (mappedStyle) {
        setIntencaoTrade(mappedStyle);
      }

      const salaOpt = strategies.find((s) => s.name.toLowerCase() === 'sala de sinais');
      setEstrategia(salaOpt ? salaOpt.name : 'Sala de Sinais');
      setGatilhoEntrada('SALA_DE_SINAIS');
      setAnaliseContexto((prev) =>
        buildSignalDiaryNote({
          tempoGrafico: signal.tempoGrafico,
          scoreQualidade: signal.scoreQualidade,
          resumoContexto: signal.resumoContexto,
          existingNote: prev,
        })
      );

      const styleLabelMap: Record<string, string> = {
        SCALPING: 'Scalp',
        DAY_TRADE: 'Day Trade',
        SWING_TRADE: 'Swing Trade',
        POSITION: 'Position',
      };
      const summaryParts = [
        ativoClean ? `${ativoClean}/${cotacaoClean}` : null,
        `${direcao.toUpperCase()}${levNum && levNum > 1 ? ` ${formatSignalNumberString(levNum)}x` : ''}`,
        alvosNums.length > 0 ? `${alvosNums.length} alvos preenchidos` : null,
        mappedStyle
          ? `${styleLabelMap[mappedStyle]}${signal.tempoGrafico ? ` (${signal.tempoGrafico})` : ''}`
          : signal.tempoGrafico
          ? `TF ${signal.tempoGrafico}`
          : null,
      ].filter(Boolean);

      setSignalImportSummary(summaryParts.join(' · '));
    } catch (err: any) {
      setSignalImageError(err?.message || 'Erro de comunicação ao analisar a imagem do sinal.');
    } finally {
      setIsParsingSignalImage(false);
    }
  };

  processSignalImageRef.current = processSignalImageFile;

  const extractClipboardImageFile = (data: DataTransfer | null): File | null => {
    if (!data) return null;
    if (data.items && data.items.length > 0) {
      for (let i = 0; i < data.items.length; i++) {
        const item = data.items[i];
        if (item.kind === 'file' && (!item.type || item.type.startsWith('image/'))) {
          const f = item.getAsFile();
          if (f) return f;
        }
      }
    }
    if (data.files && data.files.length > 0) {
      for (let i = 0; i < data.files.length; i++) {
        const f = data.files[i];
        if (!f.type || f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(f.name || '')) {
          return f;
        }
      }
    }
    return null;
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (isParsingSignalImage) return;
      const pastedFile = extractClipboardImageFile(event.clipboardData);
      if (pastedFile) {
        event.preventDefault();
        void processSignalImageRef.current(pastedFile);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isParsingSignalImage]);

  const parsedQuantidadeTaxa = parseToFloat(quantidadeTaxa);
  const parsedQuantidade = parseToFloat(quantidade);

  // Decide how to calculate the fee in USD (valorTaxaUSD) - Correção A
  let valorTaxaUSD = 0;
  if (parsedQuantidadeTaxa > 0) {
    const baseUpper = (ativoBase || '').trim().toUpperCase();
    if (moedaTaxa === 'USDT' || moedaTaxa === 'USDC' || moedaTaxa === 'USD') {
      valorTaxaUSD = parsedQuantidadeTaxa;
    } else if (baseUpper && moedaTaxa === baseUpper) {
      const baseRefUsd =
        executionInputMode === 'NOTIONAL' ? resultados.totalAlavancadoUSD : resultados.investidoUSD;
      valorTaxaUSD =
        baseRefUsd > 0 && parsedQuantidade > 0
          ? (parsedQuantidadeTaxa / parsedQuantidade) * baseRefUsd
          : parsedQuantidadeTaxa * parseToFloat(precoCompra) * getQuotePriceInUSD();
    } else {
      valorTaxaUSD = taxaCorretoraUsd;
    }
  }

  const valorTaxaQuote = moedaTaxa === resultados.quote 
    ? parsedQuantidadeTaxa 
    : (resultados.investidoQuote > 0 ? (valorTaxaUSD / (resultados.investidoUSD / resultados.investidoQuote)) : 0);

  const resultadosLiquido = {
    investidoUSD: Math.max(0, resultados.investidoUSD - valorTaxaUSD),
    investidoQuote: resultados.tipoQuote === 'stable_usd'
      ? Math.max(0, resultados.investidoQuote - valorTaxaUSD)
      : Math.max(0, resultados.investidoQuote - valorTaxaQuote),
    quote: resultados.quote,
    tipoQuote: resultados.tipoQuote,
  };

  // Cálculo automático dos Stops de referência e Alvos percentuais
  const compraNum = parseToFloat(precoCompra);
  const stopNum = parseToFloat(stopLoss);
  const a1Num = parseToFloat(alvo1);
  const a2Num = parseToFloat(alvo2);
  const a3Num = parseToFloat(alvo3);

  let s1Calculado: number | null = null;
  let s2Calculado: number | null = null;
  let s3Calculado: number | null = null;
  let alvo1PctCalculado: number | null = null;
  let alvo2PctCalculado: number | null = null;
  let alvo3PctCalculado: number | null = null;

  if (compraNum > 0 && stopNum > 0) {
    const isShort = tipoOperacao === 'Short';
    const dist = Math.abs(compraNum - stopNum);
    
    s1Calculado = isShort ? (compraNum + 0.3 * dist) : (compraNum - 0.3 * dist);
    s2Calculado = isShort ? (compraNum + 0.7 * dist) : (compraNum - 0.7 * dist);
    s3Calculado = stopNum;

    if (dist > 0) {
      if (a1Num > 0) {
        const distAlvo1 = isShort ? (compraNum - a1Num) : (a1Num - compraNum);
        alvo1PctCalculado = (distAlvo1 / dist) * 100;
      }
      if (a2Num > 0) {
        const distAlvo2 = isShort ? (compraNum - a2Num) : (a2Num - compraNum);
        alvo2PctCalculado = (distAlvo2 / dist) * 100;
      }
      if (a3Num > 0) {
        const distAlvo3 = isShort ? (compraNum - a3Num) : (a3Num - compraNum);
        alvo3PctCalculado = (distAlvo3 / dist) * 100;
      }
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Guard validations
    if (!moeda.trim()) {
      setValidationError('Por favor, informe a moeda/ticker da operação (ex: BTC, ETH).');
      return;
    }

    const quote = (ativoCotacao || 'USDT').toUpperCase();
    const quotePriceInUsd = getQuotePriceInUSD();

    const parsePrice = (val: string): number | null => {
      if (!val) return null;
      const clean = val.replace(',', '.').trim();
      const parsed = parseFloat(clean);
      return isNaN(parsed) ? null : parsed;
    };

    const pCompraRaw = parsePrice(precoCompra);
    if (pCompraRaw === null || pCompraRaw <= 0) {
      setValidationError('O Preço de Entrada deve ser um valor numérico maior que zero.');
      return;
    }

    // Convert values to standardized USD prior to submission
    const pCompra = pCompraRaw * quotePriceInUsd;
    const qty = parseFloat(quantidade.replace(',', '.')) || 0;
    if (isNaN(qty) || qty <= 0) {
      setValidationError('A quantidade da posição deve ser maior que zero.');
      return;
    }

    // Validar todos os campos de gestão de risco (todos os 6 alvos)
    const camposRisco = [
      { key: 'stopLoss', value: stopLoss, label: 'Stop Loss' },
      { key: 'alvo1', value: alvo1, label: 'Alvo 1' },
      { key: 'alvo2', value: alvo2, label: 'Alvo 2' },
      { key: 'alvo3', value: alvo3, label: 'Alvo 3' },
      { key: 'alvo4', value: alvo4, label: 'Alvo 4' },
      { key: 'alvo5', value: alvo5, label: 'Alvo 5' },
      { key: 'alvo6', value: alvo6, label: 'Alvo 6' },
    ];
    
    let hasRiskError = false;
    const newRiskErrors: Record<string, string> = {};
    
    for (const campo of camposRisco) {
      const result = validarGestaoRisco(
        campo.key,
        campo.value,
        tipoOperacao,
        precoCompra
      );
      if (!result.valido) {
        newRiskErrors[campo.key] = result.mensagem;
        hasRiskError = true;
      }
    }
    
    if (hasRiskError) {
      setErrors(newRiskErrors);
      setValidationError('Corrija os campos de Gestão de Risco antes de registrar.');
      return;
    }

    const a1Raw = parsePrice(alvo1);
    const a1 = (a1Raw !== null && a1Raw !== 0) ? a1Raw * quotePriceInUsd : null;

    const slRaw = parsePrice(stopLoss);
    const sl = (slRaw !== null && slRaw !== 0) ? slRaw * quotePriceInUsd : null;

    if (a1 !== null && a1 !== 0) {
      if (tipoOperacao === 'Long' && a1 <= pCompra) {
        setValidationError('No Long, o Alvo 1 deve ser maior que o preço de entrada.');
        return;
      }
      if (tipoOperacao === 'Short' && a1 >= pCompra) {
        setValidationError('No Short, o Alvo 1 deve ser menor que o preço de entrada.');
        return;
      }
    }

    const a2Raw = parsePrice(alvo2);
    const a3Raw = parsePrice(alvo3);
    const a4Raw = parsePrice(alvo4);
    const a5Raw = parsePrice(alvo5);
    const a6Raw = parsePrice(alvo6);

    const rawTargetPrices = [a1Raw, a2Raw, a3Raw, a4Raw, a5Raw, a6Raw];
    const parsedClosePercents = alvosClosePct.map((str) => {
      const val = parseToFloat(str);
      return val > 0 ? Number(val.toFixed(2)) : null;
    });

    for (let i = 0; i < 6; i++) {
      const pct = parsedClosePercents[i];
      const targetPrice = rawTargetPrices[i];
      if (pct !== null && (targetPrice === null || targetPrice <= 0)) {
        setValidationError(`Informe o preço do Alvo ${i + 1} antes de definir ${pct}% de fechamento.`);
        return;
      }
    }

    const totalClosePercent = parsedClosePercents.reduce<number>((acc, v) => acc + (v || 0), 0);
    if (totalClosePercent > 100.01) {
      setValidationError(`A soma dos percentuais de saída dos alvos (${totalClosePercent.toFixed(1)}%) não pode ultrapassar 100%.`);
      return;
    }

    const existingDiaryExtra = tradeToEdit ? (() => {
      try {
        if (tradeToEdit.notas?.trim().startsWith('{')) {
          const parsed = JSON.parse(tradeToEdit.notas);
          if (parsed && Array.isArray(parsed.entradasHistorico)) {
            return { entradasHistorico: parsed.entradasHistorico };
          }
        }
      } catch {
        // ignore
      }
      return {};
    })() : {};

    const diaryData = {
      ...existingDiaryExtra,
      gatilhoEntrada,
      analiseContexto,
      acertouSetup,
      seguiuPlano,
      erroOperacional,
      notaTrade,
      emocaoTrade,
      disciplinaTrade,
      licaoAprendida,
      intencaoTrade,
      s1: s1Calculado,
      s2: s2Calculado,
      s3: s3Calculado,
      alvo1Pct: alvo1PctCalculado,
      alvo2Pct: alvo2PctCalculado,
      alvo3Pct: alvo3PctCalculado,
      alvosFechamentoPct: parsedClosePercents,
      exchangeMeta: (quote !== 'USD' && quote !== 'USDT' ? `[Moeda Original: ${quote}, Taxa de Câmbio: ${quotePriceInUsd.toFixed(4)}]` : '')
    };

    const effectiveLeverage =
      lockedLeverage !== null
        ? lockedLeverage
        : isLeveraged
        ? Math.max(1, parseFloat(leverageMultiplier.replace(',', '.')) || 1)
        : 1;
    const submittedQty =
      executionInputMode === 'NOTIONAL' && effectiveLeverage > 1
        ? qty / effectiveLeverage
        : qty;

    // Submit valid data, fully standardized to USD
    onSubmitTrade({
      data_hora: dataHora,
      exchange,
      conta_corretora_id: resolvedAccount?.id,
      conta_corretora_nome: resolvedAccount?.nome_conta || 'Conta Principal',
      moeda: moeda.trim().toUpperCase(),
      preco_compra: pCompra,
      quantidade: submittedQty,
      taxa_corretora_usd: valorTaxaUSD,
      stop_loss: sl,
      alvo_1: a1,
      alvo_2: (a2Raw !== null && a2Raw !== 0) ? a2Raw * quotePriceInUsd : null,
      alvo_3: (a3Raw !== null && a3Raw !== 0) ? a3Raw * quotePriceInUsd : null,
      alvo_4: (a4Raw !== null && a4Raw !== 0) ? a4Raw * quotePriceInUsd : null,
      alvo_5: (a5Raw !== null && a5Raw !== 0) ? a5Raw * quotePriceInUsd : null,
      alvo_6: (a6Raw !== null && a6Raw !== 0) ? a6Raw * quotePriceInUsd : null,
      tipo_operacao: tipoOperacao,
      estrategia,
      notas: JSON.stringify(diaryData),
      moeda_taxa: moedaTaxa,
      quantidade_taxa: parseFloat(quantidadeTaxa.replace(',', '.')) || 0,
      alavancagem: effectiveLeverage,
    });
  };

  const direction = tipoOperacao === 'Long' ? 'LONG' : tipoOperacao === 'Short' ? 'SHORT' : 'DEFAULT';
  const isLong = direction === 'LONG';
  const isShort = direction === 'SHORT';

  const focusColor = 'focus:border-[var(--accent-primary-fg)] focus:ring-1 focus:ring-[var(--accent-primary-fg)]/20';

  const classeCard = 'bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-3 sm:p-3.5 transition-colors';

  const classeIcone = 'w-3.5 h-3.5 text-[var(--text-muted)]';

  const classeBotaoSalvar = `h-8 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
    tipoOperacao === 'Long' || tipoOperacao === 'Short' 
      ? 'cursor-pointer bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] shadow-xs' 
      : 'cursor-not-allowed text-[var(--text-muted)] bg-[var(--bg-surface-subtle)] border border-[var(--border-color)]'
  }`;

  return (
    <div id="new-trade-form-container" className="max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none space-y-2.5 select-none font-sans">
      
      {/* ─── HEADER UNIFICADO EM 1 LINHA (DESKTOP): NOVA OPERAÇÃO + TRADE|HOLD + IMPORTAR PRINT + AÇÕES ─── */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isParsingSignalImage) setIsDraggingSignalImage(true);
        }}
        onDragLeave={() => setIsDraggingSignalImage(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingSignalImage(false);
          const droppedFile = e.dataTransfer?.files?.[0];
          if (droppedFile) {
            void processSignalImageFile(droppedFile);
          }
        }}
        className={`rounded-xl border px-3 py-2 transition-colors ${
          isDraggingSignalImage
            ? 'border-[var(--accent-info)] bg-[var(--accent-info-soft)]'
            : 'border-[var(--border-color)] bg-[var(--bg-surface)]'
        }`}
      >
        <input
          ref={signalFileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void processSignalImageFile(file);
            }
            e.target.value = '';
          }}
        />

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
          {/* Esquerda + Ações Mobile */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${
                tipoOperacao === 'Long'
                  ? 'bg-[var(--color-long)]'
                  : tipoOperacao === 'Short'
                  ? 'bg-[var(--color-short)]'
                  : (tradeToEdit ? 'bg-[var(--accent-warn)]' : 'bg-[var(--accent-primary-fg)]')
              }`}></span>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
                {tradeToEdit ? 'EDITAR TRADE' : 'NOVA OPERAÇÃO'}
              </h2>

              {!tradeToEdit && onSwitchToHold && (
                <>
                  <div className="h-4 w-px bg-[var(--border-color)] hidden sm:block" />
                  <div className="h-8 inline-flex items-center bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-lg p-0.5 text-xs shrink-0">
                    <button
                      type="button"
                      className="h-7 px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-medium cursor-default whitespace-nowrap flex items-center"
                    >
                      Trade
                    </button>
                    <button
                      type="button"
                      onClick={onSwitchToHold}
                      className="h-7 px-2.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] font-normal cursor-pointer transition-colors whitespace-nowrap flex items-center"
                    >
                      Hold
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Ações visíveis no mobile/tablet na 1ª linha */}
            <div className="flex xl:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleClearForm}
                className="h-8 px-2.5 border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-medium text-xs rounded-lg cursor-pointer transition-colors"
                title="Limpar"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="h-8 flex items-center gap-1 px-2.5 border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                title="Voltar"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Voltar</span>
              </button>
              <button
                type="submit"
                form="new-trade-form"
                className={classeBotaoSalvar}
                disabled={tipoOperacao !== 'Long' && tipoOperacao !== 'Short'}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {tradeToEdit ? 'Salvar' : 'Registrar'}
              </button>
            </div>
          </div>

          {/* Centro: Importar Print de Sinal inline */}
          <div className="flex items-center gap-2 flex-1 min-w-0 xl:justify-center border-t border-[var(--border-color)]/60 pt-2 xl:border-t-0 xl:pt-0">
            {signalImagePreview ? (
              <img
                src={signalImagePreview}
                alt="Preview do sinal"
                className="w-8 h-8 rounded-lg object-cover border border-[var(--border-color)] shrink-0"
              />
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
                <span>{isParsingSignalImage ? 'Lendo sinal...' : 'Print:'}</span>
              </span>
            )}

            <input
              ref={signalPasteInputRef}
              type="text"
              readOnly
              value=""
              disabled={isParsingSignalImage}
              onPaste={(e) => {
                const pastedFile = extractClipboardImageFile(e.clipboardData);
                if (pastedFile) {
                  e.preventDefault();
                  e.stopPropagation();
                  void processSignalImageFile(pastedFile);
                } else {
                  setSignalImageError('O conteúdo colado não é uma imagem. Copie o print da tela e cole aqui com Ctrl+V.');
                }
              }}
              placeholder="Cole o print (Ctrl+V) ou arraste..."
              className="hidden sm:block h-8 w-full xl:max-w-[260px] bg-[var(--bg-surface-subtle)] border border-dashed border-[var(--border-color)] focus:border-[var(--accent-primary-fg)] rounded-lg px-2.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none cursor-text transition-colors"
            />

            {signalImportSummary && (
              <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[160px] xl:hidden" title={signalImportSummary}>
                {signalImportSummary}
              </span>
            )}

            <div className="flex items-center gap-1.5 shrink-0 ml-auto sm:ml-0">
              {signalImagePreview && !isParsingSignalImage && (
                <button
                  type="button"
                  onClick={() => {
                    setSignalImagePreview(null);
                    setSignalImportSummary(null);
                    setSignalImageError(null);
                  }}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-color)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer transition-colors whitespace-nowrap"
                >
                  Remover
                </button>
              )}
              <button
                type="button"
                disabled={isParsingSignalImage}
                onClick={() => signalFileInputRef.current?.click()}
                className="h-8 px-3 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 text-[var(--accent-primary-text)] text-xs font-normal flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                {isParsingSignalImage ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analisando...</span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span className="sm:hidden">Importar Print</span>
                    <span className="hidden sm:inline">Escolher Imagem</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Direita Desktop: Ações */}
          <div className="hidden xl:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleClearForm}
              className="h-8 px-3 border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-medium text-xs rounded-lg cursor-pointer transition-colors whitespace-nowrap"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="h-8 flex items-center gap-1.5 px-3 border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Voltar
            </button>
            <button
              type="submit"
              form="new-trade-form"
              className={classeBotaoSalvar}
              id="btn-register-trade-form-submit"
              disabled={tipoOperacao !== 'Long' && tipoOperacao !== 'Short'}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {tradeToEdit ? 'Salvar' : 'Registrar'}
            </button>
          </div>
        </div>

        {signalImportSummary && (
          <div className="hidden xl:flex mt-1.5 pt-1.5 border-t border-[var(--border-color)]/60 text-[10px] text-[var(--text-muted)] items-center gap-1.5 truncate">
            <Sparkles className="w-3 h-3 text-[var(--accent-info)] shrink-0" />
            <span className="truncate">{signalImportSummary}</span>
          </div>
        )}

        {signalImageError && (
          <div className="mt-2 pt-2 border-t border-[var(--accent-destructive)]/25 text-[11px] text-[var(--accent-destructive)] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{signalImageError}</span>
          </div>
        )}
      </div>

      {validationError && (
        <div className="bg-[var(--accent-destructive-soft)] border border-[var(--accent-destructive)]/30 rounded-lg p-2.5 text-xs text-[var(--accent-destructive)] font-medium">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{validationError}</span>
          </div>
        </div>
      )}

      {/* Main Grid Form */}
      <form id="new-trade-form" onSubmit={handleSubmit} className="space-y-2.5 text-xs">
        
        {/* BLOCO A: Dados Gerais */}
        <div className={classeCard}>
          <div className="flex items-center gap-2 mb-2.5 border-b border-[var(--border-color)] pb-2">
            <Calendar className={classeIcone} />
            <h3 className="font-semibold text-[var(--text-main)] text-xs">Geral</h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-2.5 items-end">
            {/* Linha 1 - Esquerda: Direção (LONG / SHORT) alinhada aos campos da direita */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                Direção
              </label>
              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  type="button"
                  onClick={() => handleDirecao('Long')}
                  className={
                    tema === 'LONG'
                      ? 'h-8 bg-[var(--color-long)] border border-[var(--color-long)] text-[var(--on-signal)] font-medium text-xs px-2.5 rounded-lg shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap'
                      : 'h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-[var(--color-long)] hover:border-[var(--color-long)]/50 font-medium text-xs px-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap'
                  }
                >
                  ▲ LONG
                </button>
                <button
                  type="button"
                  onClick={() => handleDirecao('Short')}
                  className={
                    tema === 'SHORT'
                      ? 'h-8 bg-[var(--color-short)] border border-[var(--color-short)] text-[var(--on-signal)] font-medium text-xs px-2.5 rounded-lg shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap'
                      : 'h-8 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-[var(--color-short)] hover:border-[var(--color-short)]/50 font-medium text-xs px-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap'
                  }
                >
                  ▼ SHORT
                </button>
              </div>
            </div>

            {/* Linha 1 - Direita: Data / Hora, Corretora e Conta */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="col-span-2 sm:col-span-1 flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)] font-normal">Data / Hora</label>
                <DateTimeInput
                  value={dataHora}
                  onChange={setDataHora}
                  className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg pl-2.5 pr-8 text-xs text-[var(--text-main)] font-mono tabular-nums focus:outline-none transition-colors ${focusColor}`}
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)] font-normal">Corretora</label>
                <select
                  value={exchange}
                  onChange={(e) => handleChangeExchange(e.target.value)}
                  className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] focus:outline-none transition-colors cursor-pointer ${focusColor}`}
                >
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.nome}>
                      {inst.nome}
                    </option>
                  ))}
                  {institutions.length === 0 && (
                    <>
                      <option value="Binance">Binance</option>
                      <option value="Bybit">Bybit</option>
                      <option value="BitGet">BitGet</option>
                      <option value="Mexc">Mexc</option>
                      <option value="Kraken">Kraken</option>
                      <option value="OKX">OKX</option>
                      <option value="Crypto.com">Crypto.com</option>
                      <option value="Gate.io">Gate.io</option>
                      <option value="MetaMask">MetaMask</option>
                      <option value="Nubank">Nubank</option>
                    </>
                  )}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)] font-normal">Conta</label>
                <select
                  value={resolvedAccount?.id || ''}
                  onChange={(e) => setContaId(e.target.value)}
                  disabled={availableAccounts.length === 0}
                  className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] focus:outline-none transition-colors cursor-pointer ${focusColor}`}
                >
                  {availableAccounts.length > 0 ? (
                    availableAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.nome_conta}{acc.codigo_id ? ` (${acc.codigo_id})` : ''}
                      </option>
                    ))
                  ) : (
                    <option value="">Conta Principal</option>
                  )}
                </select>
              </div>
            </div>

            {/* Linha 2 - Esquerda: Estilo logo abaixo de LONG e SHORT */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">Estilo</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
                {[
                  { id: 'SCALPING', label: 'Scalp', Icon: Zap, desc: '0–4h' },
                  { id: 'DAY_TRADE', label: 'Day Trade', Icon: Sun, desc: '4–48h' },
                  { id: 'SWING_TRADE', label: 'Swing', Icon: Calendar, desc: '2–30d' },
                  { id: 'POSITION', label: 'Position', Icon: TrendingUp, desc: '+30d' },
                ].map(({ id, label, Icon, desc }) => {
                  const isSelected = intencaoTrade === id;
                  let colorClass = 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-[var(--border-hover)] hover:text-[var(--text-main)]';
                  
                  if (isSelected) {
                    if (tema === 'LONG') colorClass = 'bg-[var(--color-long-soft)] border-[var(--color-long)] text-[var(--color-long)] font-medium';
                    else if (tema === 'SHORT') colorClass = 'bg-[var(--color-short-soft)] border-[var(--color-short)] text-[var(--color-short)] font-medium';
                    else colorClass = 'bg-[var(--bg-surface-subtle)] border-[var(--border-hover)] text-[var(--text-main)] font-medium';
                  }

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setIntencaoTrade(id as any)}
                      title={`${label} (${desc})`}
                      className={`h-8 flex items-center justify-center gap-1.5 px-2 rounded-lg border transition-all cursor-pointer whitespace-nowrap ${colorClass}`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="text-[11px]">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Linha 2 - Direita: Ativo, Par e Cotação */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)] font-normal">Ativo</label>
                <input
                  type="text"
                  placeholder="BTC"
                  value={ativoBase}
                  onChange={(e) => handleChangeAtivoOuPar('ativo', e.target.value)}
                  className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors uppercase font-normal placeholder:text-[var(--text-muted)] ${focusColor}`}
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)] font-normal">Par</label>
                <input
                  type="text"
                  placeholder="USDT"
                  value={ativoCotacao}
                  onChange={(e) => handleChangeAtivoOuPar('par', e.target.value)}
                  className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors uppercase font-normal placeholder:text-[var(--text-muted)] ${focusColor}`}
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)] font-normal flex items-center justify-between">
                  <span>Cotação</span>
                  {isFetchingPrice && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-info)] animate-ping"></span>
                  )}
                </label>
                <input
                  type="text"
                  className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-muted)] font-mono focus:outline-none cursor-not-allowed opacity-90"
                  value={cotacaoAtual && parseToFloat(cotacaoAtual) > 0
                    ? formatSmart(parseToFloat(cotacaoAtual))
                    : '—'}
                  readOnly
                  tabIndex={-1}
                />
              </div>
            </div>
          </div>
        </div>
        {/* BLOCO B: Execução e Lógica de Taxas */}
        <div className={classeCard}>
          <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5 border-b border-[var(--border-color)] pb-2">
            <div className="flex items-center gap-2">
              <Percent className={classeIcone} />
              <h3 className="font-semibold text-[var(--text-main)] text-xs">Execução</h3>
            </div>
            <div className="h-8 inline-flex items-center bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-lg p-0.5 text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => setExecutionInputMode('MARGIN')}
                className={`h-7 px-2.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  executionInputMode === 'MARGIN'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-medium shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                title="Você informa o capital próprio (Margem); o app multiplica pela alavancagem para obter a posição total"
              >
                Por Margem
              </button>
              <button
                type="button"
                onClick={() => setExecutionInputMode('NOTIONAL')}
                className={`h-7 px-2.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  executionInputMode === 'NOTIONAL'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-medium shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                title="Igual ao histórico da corretora (Gate.io, Binance, Bitget): você informa o tamanho/Amount total da posição e a alavancagem calcula a margem automaticamente"
              >
                Por Posição (Corretora)
              </button>
            </div>
          </div>

          {matchingOpenTrade && (() => {
            const quotePriceUsd = getQuotePriceInUSD();
            const entryPriceUsd = parseToFloat(precoCompra) * quotePriceUsd;
            const entryQtyRaw = parseToFloat(quantidade);
            const effectiveLevForPreview = lockedLeverage ?? 1;
            const entryQty =
              executionInputMode === 'NOTIONAL' && effectiveLevForPreview > 1
                ? entryQtyRaw / effectiveLevForPreview
                : entryQtyRaw;
            const existingOpenQty = getActiveTradeQuantity(matchingOpenTrade);
            const slVal = parseToFloat(stopLoss);
            const a1Val = parseToFloat(alvo1);
            const a2Val = parseToFloat(alvo2);
            const a3Val = parseToFloat(alvo3);
            const a4Val = parseToFloat(alvo4);
            const a5Val = parseToFloat(alvo5);
            const a6Val = parseToFloat(alvo6);

            const mergePreview =
              entryPriceUsd > 0 && entryQty > 0
                ? previewMergedTradePosition(matchingOpenTrade, {
                    preco_compra: entryPriceUsd,
                    quantidade: entryQty,
                    stop_loss: slVal > 0 ? slVal * quotePriceUsd : null,
                    alvo_1: a1Val > 0 ? a1Val * quotePriceUsd : null,
                    alvo_2: a2Val > 0 ? a2Val * quotePriceUsd : null,
                    alvo_3: a3Val > 0 ? a3Val * quotePriceUsd : null,
                    alvo_4: a4Val > 0 ? a4Val * quotePriceUsd : null,
                    alvo_5: a5Val > 0 ? a5Val * quotePriceUsd : null,
                    alvo_6: a6Val > 0 ? a6Val * quotePriceUsd : null,
                  })
                : null;

            return (
              <div className="mb-3.5 p-3 rounded-lg border border-[var(--accent-info)]/30 bg-[var(--accent-info-soft)] text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-[var(--accent-info)] font-medium">
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Posição aberta encontrada em {matchingOpenTrade.moeda} ({matchingOpenTrade.tipo_operacao || 'Long'}) • {matchingOpenTrade.exchange} ({resolvedAccount?.nome_conta || 'Conta Principal'})
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--accent-info)]">
                    Alavancagem fixa: {lockedLeverage}x
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)] font-mono">
                  <span>
                    Atual: <strong className="text-[var(--text-main)] font-normal">{formatSmart(existingOpenQty)} {matchingOpenTrade.moeda}</strong> @ <strong className="text-[var(--text-main)] font-normal">${formatSmart(matchingOpenTrade.preco_compra)}</strong>
                  </span>
                  {mergePreview && (
                    <>
                      <span>→</span>
                      <span>
                        Soma projetada: <strong className="text-[var(--accent-info)] font-normal">{formatSmart(mergePreview.totalOpenQty)} {matchingOpenTrade.moeda}</strong> @ PM <strong className="text-[var(--accent-info)] font-normal">${formatSmart(mergePreview.newAvgPrice)}</strong>
                      </span>
                      {mergePreview.stop_loss && (
                        <span>
                          SL ajustado: <strong className="text-[var(--color-short)] font-normal">${formatSmart(mergePreview.stop_loss)}</strong>
                        </span>
                      )}
                      {mergePreview.alvo_1 && (
                        <span>
                          Alvo 1 ajustado: <strong className="text-[var(--color-long)] font-normal">${formatSmart(mergePreview.alvo_1)}</strong>
                        </span>
                      )}
                    </>
                  )}
                </div>

                <p className="text-[10px] text-[var(--text-muted)]">
                  Ao registrar, esta entrada será somada à posição aberta com preço médio ponderado. Alavancagem segue a 1ª operação; stops e alvos omitidos serão reescalados proporcionalmente (ou ponderados se preenchidos).
                </p>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 w-full mb-2.5 items-start">
            {/* Cotação Compra */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                Entrada ($)
              </label>
              <input
                className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors ${focusColor}`}
                type="text"
                inputMode="decimal"
                value={precoCompra}
                placeholder="—"
                onChange={(e) => {
                  handleExecucaoChange('cotacaoCompra', e.target.value);
                }}
              />
              {resultados.tipoQuote !== 'stable_usd' && precoCompra !== '' && parseToFloat(precoCompra) > 0 && (
                <span className="text-[10px] font-mono text-[var(--text-muted)]">
                  {`≈ ${formatSmartPreciso(precoCompra, resultados.tipoQuote)} ${resultados.quote}`}
                </span>
              )}
            </div>

            {/* Quantidade */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                {executionInputMode === 'NOTIONAL' ? 'Qtd Contrato' : 'Quantidade'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="—"
                value={quantidade}
                onChange={(e) => handleExecucaoChange('quantidade', e.target.value)}
                className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors ${focusColor}`}
                required
              />
              {quantidade && quantidade !== '0' && quantidade !== '0,00' && quantidade !== '0.00' && (
                <div className="text-[9px] text-[var(--text-muted)] font-mono leading-tight">
                  <span className="font-medium text-[var(--text-main)]" title={`Preciso: ${formatPreciso(quantidade)}`}>
                    {formatSmart(quantidade)}
                  </span>
                </div>
              )}
            </div>

            {/* Valor Investido */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                {executionInputMode === 'NOTIONAL' ? 'Posição / Amount ($)' : 'Total ($)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="—"
                value={valorInvestido}
                onChange={(e) => handleExecucaoChange('valorInvestido', e.target.value)}
                className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors ${focusColor}`}
              />
              {(resultados.tipo !== 'stable_usd' && resultados.investidoQuote > 0) || resultados.investidoUSD > 0 ? (
                <span
                  className="text-[10px] font-mono text-[var(--text-muted)]"
                  title={resultados.tipo !== 'stable_usd' ? `${formatPreciso(resultados.investidoQuote)} ${resultados.quote}` : ''}
                >
                  {resultados.tipo !== 'stable_usd' && resultados.investidoQuote > 0
                    ? `≈ ${formatSmart(resultados.investidoQuote)} ${resultados.quote}`
                    : `≈ $ ${formatSmart(resultados.investidoUSD)} USD`}
                </span>
              ) : null}
            </div>

            {/* Moeda Taxa */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                Moeda Taxa
              </label>
              <select
                value={moedaTaxa}
                onChange={(e) => setMoedaTaxa(e.target.value)}
                className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors cursor-pointer ${focusColor}`}
              >
                {getMoedaTaxaOptions().map((opt) => (
                   <option key={opt.value} value={opt.value}>
                     {opt.label}
                   </option>
                ))}
              </select>
            </div>

            {/* Valor Taxa */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                Qtd Taxa
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="—"
                value={quantidadeTaxa}
                onChange={(e) => setQuantidadeTaxa(formatNumberInput(e.target.value))}
                className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors ${focusColor}`}
              />
            </div>

            {/* Taxa USD */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                Taxa ($)
              </label>
              <input
                type="text"
                value={valorTaxaUSD > 0 ? `$ ${formatSmart(valorTaxaUSD)}` : '—'}
                className="h-8 w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-muted)] font-mono focus:outline-none cursor-not-allowed opacity-90 font-normal"
                readOnly
                disabled
              />
            </div>
          </div>

          <div className={`grid gap-2.5 w-full items-start ${isLeveraged ? 'grid-cols-2 lg:grid-cols-6' : 'grid-cols-2 lg:grid-cols-4'}`}>
            {/* Alavancado */}
            <div className="col-span-2 sm:col-span-1 flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal flex items-center justify-between gap-1">
                <span>Alavancado</span>
                {isLeverageLocked && (
                  <span className="text-[10px] text-[var(--accent-info)] font-mono">Fixa ({lockedLeverage}x)</span>
                )}
              </label>
              <div className="flex gap-2 w-full">
                <button
                  type="button"
                  disabled={isLeverageLocked}
                  onClick={() => !isLeverageLocked && setIsLeveraged(true)}
                  className={`h-8 flex-1 font-medium text-xs rounded-lg border transition-all text-center ${
                    isLeverageLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                  } ${
                    isLeveraged
                      ? tema === 'LONG'
                        ? 'bg-[var(--color-long)] text-[var(--on-signal)] border-[var(--color-long)] shadow-xs'
                        : tema === 'SHORT'
                        ? 'bg-[var(--color-short)] text-[var(--on-signal)] border-[var(--color-short)] shadow-xs'
                        : 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] border-[var(--accent-primary)] shadow-xs'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border-[var(--border-color)] hover:border-[var(--border-color-hover)]'
                  }`}
                >
                  SIM
                </button>
                <button
                  type="button"
                  disabled={isLeverageLocked}
                  onClick={() => {
                    if (!isLeverageLocked) {
                      setIsLeveraged(false);
                      setLeverageMultiplier('');
                    }
                  }}
                  className={`h-8 flex-1 font-medium text-xs rounded-lg border transition-all text-center ${
                    isLeverageLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                  } ${
                    !isLeveraged
                      ? tema === 'LONG'
                        ? 'bg-[var(--color-long)] text-[var(--on-signal)] border-[var(--color-long)] shadow-xs'
                        : tema === 'SHORT'
                        ? 'bg-[var(--color-short)] text-[var(--on-signal)] border-[var(--color-short)] shadow-xs'
                        : 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] border-[var(--accent-primary)] shadow-xs'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border-[var(--border-color)] hover:border-[var(--border-color-hover)]'
                  }`}
                >
                  NÃO
                </button>
              </div>
            </div>

            {isLeveraged && (
              <>
                {/* Multiplicador */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-[var(--text-muted)] font-normal">
                    Multiplicador
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="—"
                    disabled={!isLeveraged || isLeverageLocked}
                    value={isLeveraged ? leverageMultiplier : ''}
                    onChange={(e) => {
                      if (!isLeverageLocked) {
                        setLeverageMultiplier(formatNumberInput(e.target.value));
                      }
                    }}
                    className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors ${focusColor} ${
                      isLeverageLocked ? 'opacity-70 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                {/* Total Alavancado / Margem Alocada */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-[var(--text-muted)] font-normal">
                    {executionInputMode === 'NOTIONAL' ? 'Margem Alocada' : 'Exposição'}
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled={!isLeveraged}
                    value={
                      isLeveraged
                        ? executionInputMode === 'NOTIONAL'
                          ? resultados.investidoUSD > 0
                            ? `$ ${formatSmart(resultados.investidoUSD)}`
                            : '—'
                          : resultados.totalAlavancadoUSD > 0
                            ? `$ ${formatSmart(resultados.totalAlavancadoUSD)}`
                            : '—'
                        : '—'
                    }
                    className="h-8 w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--accent-warn)] font-mono focus:outline-none cursor-not-allowed opacity-90 font-normal"
                  />
                </div>
              </>
            )}

            {/* VOLUME ESTIMADO */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                {executionInputMode === 'NOTIONAL' ? 'Margem Bruta' : 'Volume Bruto'}
              </label>
              <input
                type="text"
                readOnly
                value={resultados.investidoUSD > 0 ? `$ ${formatSmart(resultados.investidoUSD)}` : '—'}
                className="h-8 w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-muted)] font-mono focus:outline-none cursor-not-allowed opacity-90 font-medium"
              />
              {resultados.tipoQuote !== 'stable_usd' && resultados.investidoQuote > 0 && (
                <span
                  className="text-[10px] font-mono text-[var(--text-muted)]"
                  title={formatPreciso(resultados.investidoQuote) + ' ' + resultados.quote}
                >
                  {`≈ ${formatSmart(resultados.investidoQuote)} ${resultados.quote}`}
                </span>
              )}
            </div>

            {/* VOLUME LÍQUIDO */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-[var(--text-muted)] font-normal">
                {executionInputMode === 'NOTIONAL' ? 'Margem Líquida' : 'Volume Líquido'}
              </label>
              <input
                type="text"
                readOnly
                value={resultadosLiquido.investidoUSD > 0 ? `$ ${formatSmart(resultadosLiquido.investidoUSD)}` : '—'}
                className="h-8 w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-muted)] font-mono focus:outline-none cursor-not-allowed opacity-90 font-medium"
              />
              {resultadosLiquido.tipoQuote !== 'stable_usd' && resultadosLiquido.investidoQuote > 0 && (
                <span
                  className="text-[10px] font-mono text-[var(--text-muted)]"
                  title={`${formatPreciso(resultadosLiquido.investidoQuote)} ${resultadosLiquido.quote}`}
                >
                  {`≈ ${formatSmart(resultadosLiquido.investidoQuote)} ${resultadosLiquido.quote}`}
                </span>
              )}
            </div>

            {isLeveraged && <div className="hidden lg:flex flex-col" />}
          </div>
        </div>

        {/* BLOCO C: Gestão de Risco */}
        <div className={classeCard}>
          <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5 border-b border-[var(--border-color)] pb-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className={classeIcone} />
              <h3 className="font-semibold text-[var(--text-main)] text-xs">Gestão de Risco</h3>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setShowModalRisco(true)}
                className="h-8 px-2.5 bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] hover:border-[var(--accent-info)]/50 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Calculator className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Calculadora de Risco</span>
              </button>
              <button
                type="button"
                onClick={() => setShowModalDiario(true)}
                className="h-8 px-2.5 bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] hover:border-[var(--accent-info)]/50 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Diário do Trade</span>
              </button>
            </div>
          </div>

          <div className="pb-1">
            {(() => {
              const entryNum = parseToFloat(precoCompra);
              const parsedQtyRaw = parseToFloat(quantidade);
              const quotePriceInUsd = getQuotePriceInUSD();
              const entryUsd = entryNum * quotePriceInUsd;
              const activeMult =
                lockedLeverage !== null
                  ? lockedLeverage
                  : isLeveraged
                  ? Math.max(1, parseFloat(leverageMultiplier.replace(',', '.')) || 1)
                  : 1;
              const qtyTotalForm =
                executionInputMode === 'NOTIONAL' && activeMult > 1
                  ? parsedQtyRaw / activeMult
                  : parsedQtyRaw;
              const hasDirection = tipoOperacao === 'Long' || tipoOperacao === 'Short';
              const tickerLabel = (ativoBase || moeda || '').trim().toUpperCase();

              const stopNum = parseToFloat(stopLoss);
              const stopPctDistance = stopNum > 0 ? getPercentageDistance(stopLoss, true) : '';
              const stopPnlUsd =
                hasDirection && entryUsd > 0 && stopNum > 0 && qtyTotalForm > 0
                  ? calculateProjectedLevelPnl({
                      entryPriceUsd: entryUsd,
                      exitPriceUsd: stopNum * quotePriceInUsd,
                      quantity: qtyTotalForm,
                      closePercent: 100,
                      direction: tipoOperacao,
                      leverage: activeMult,
                    })
                  : null;

              const totalClosePct = alvosClosePct.reduce((acc, s) => acc + parseToFloat(s), 0);
              const overAllocated = totalClosePct > 100.01;
              const exactAllocated = Math.abs(totalClosePct - 100) <= 0.05;

              const targetConfigs = [
                { label: 'Alvo 1', value: alvo1, setter: setAlvo1, errorKey: 'alvo1' },
                { label: 'Alvo 2', value: alvo2, setter: setAlvo2, errorKey: 'alvo2' },
                { label: 'Alvo 3', value: alvo3, setter: setAlvo3, errorKey: 'alvo3' },
                { label: 'Alvo 4', value: alvo4, setter: setAlvo4, errorKey: 'alvo4' },
                { label: 'Alvo 5', value: alvo5, setter: setAlvo5, errorKey: 'alvo5' },
                { label: 'Alvo 6', value: alvo6, setter: setAlvo6, errorKey: 'alvo6' },
              ];

              const targetPnlValues = targetConfigs.map((t, index) => {
                const numVal = parseToFloat(t.value);
                const closePctNum = parseToFloat(alvosClosePct[index] || '');
                if (!(hasDirection && entryUsd > 0 && numVal > 0 && qtyTotalForm > 0 && closePctNum > 0)) {
                  return null;
                }
                return calculateProjectedLevelPnl({
                  entryPriceUsd: entryUsd,
                  exitPriceUsd: numVal * quotePriceInUsd,
                  quantity: qtyTotalForm,
                  closePercent: closePctNum,
                  direction: tipoOperacao,
                  leverage: activeMult,
                });
              });

              const filledTargetPnls = targetPnlValues.filter((val): val is number => val !== null);
              const totalTargetPnlUsd =
                filledTargetPnls.length > 0
                  ? filledTargetPnls.reduce((sum, val) => sum + val, 0)
                  : null;

              const firstFilledTarget = targetConfigs.find((t) => parseToFloat(t.value) > 0);
              const singleTargetPnlUsd =
                totalTargetPnlUsd === null &&
                firstFilledTarget &&
                hasDirection &&
                entryUsd > 0 &&
                qtyTotalForm > 0
                  ? calculateProjectedLevelPnl({
                      entryPriceUsd: entryUsd,
                      exitPriceUsd: parseToFloat(firstFilledTarget.value) * quotePriceInUsd,
                      quantity: qtyTotalForm,
                      closePercent: 100,
                      direction: tipoOperacao,
                      leverage: activeMult,
                    })
                  : null;

              const projectedGrossPnl = totalTargetPnlUsd !== null ? totalTargetPnlUsd : singleTargetPnlUsd;
              const pnlSourceLabel =
                totalTargetPnlUsd !== null
                  ? 'Alvos %'
                  : singleTargetPnlUsd !== null && firstFilledTarget
                  ? firstFilledTarget.label
                  : null;
              const projectedNetPnl =
                projectedGrossPnl !== null ? projectedGrossPnl - valorTaxaUSD : null;
              const marginBaseUsd =
                resultados.investidoUSD > 0 ? resultados.investidoUSD : entryUsd * qtyTotalForm;
              const notionalPositionUsd = isLeveraged
                ? resultados.totalAlavancadoUSD > 0
                  ? resultados.totalAlavancadoUSD
                  : marginBaseUsd * activeMult
                : marginBaseUsd;
              const projectedRoiPct =
                projectedNetPnl !== null && marginBaseUsd > 0
                  ? (projectedNetPnl / marginBaseUsd) * 100
                  : null;

              return (
                <div className="flex flex-col gap-2.5">
                  {/* ALVOS (6 ALVOS DE TAKE PROFIT + % DA POSIÇÃO NA MESMA LINHA + PNL) */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] text-[var(--color-long)] font-normal flex items-center justify-between flex-wrap gap-1.5">
                      <span>Alvos (Take Profit)</span>
                      <span className="flex items-center gap-2 flex-wrap font-mono tabular-nums text-[10px]">
                        <span className={
                          overAllocated
                            ? 'text-[var(--accent-destructive)]'
                            : exactAllocated
                            ? 'text-[var(--color-long)]'
                            : 'text-[var(--text-muted)]'
                        }>
                          {totalClosePct > 0
                            ? `Alocado na saída: ${Number(totalClosePct.toFixed(2))}%${overAllocated ? ' (máx. 100%)' : ''}`
                            : 'Preço e % por alvo'}
                        </span>
                        {totalTargetPnlUsd !== null && (
                          <span className={totalTargetPnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}>
                            · Total: {totalTargetPnlUsd >= 0 ? '+' : '-'}$ {Math.abs(totalTargetPnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )}
                      </span>
                    </label>
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                      {targetConfigs.map((item, index) => {
                        const hasError = !!errors[item.errorKey as keyof typeof errors];
                        const errorMessage = errors[item.errorKey as keyof typeof errors];
                        const numVal = parseToFloat(item.value);
                        const pctDistance = numVal > 0 ? getPercentageDistance(item.value) : '';
                        const closePctStr = alvosClosePct[index] || '';
                        const closePctNum = parseToFloat(closePctStr);
                        const closeQtyEst = qtyTotalForm > 0 && closePctNum > 0 ? (qtyTotalForm * closePctNum) / 100 : 0;
                        const targetPnlUsd = targetPnlValues[index];

                        return (
                          <div key={index} className="flex flex-col relative group min-w-0">
                            <div className="flex items-center justify-between gap-1 px-0.5 mb-1">
                              <span className="text-[10px] text-[var(--text-muted)] font-mono font-medium truncate">
                                {item.label}
                              </span>
                              {pctDistance && (
                                <span className="text-[9px] font-mono tabular-nums font-normal text-[var(--color-long)] shrink-0">
                                  {pctDistance}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 min-w-0">
                              <input
                                type="text"
                                inputMode="decimal"
                                placeholder="Preço"
                                value={item.value || ''}
                                onChange={(e) => {
                                  const formatted = formatNumberInput(e.target.value);
                                  item.setter(formatted);
                                }}
                                className={`h-8 flex-1 min-w-0 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2 text-xs text-[var(--text-main)] font-mono tabular-nums focus:outline-none transition-colors ${focusColor} ${hasError ? 'border-[var(--accent-destructive)] ring-1 ring-[var(--accent-destructive)]/30' : ''}`}
                                title={`${item.label}${hasError ? ': ' + errorMessage : ''}`}
                              />
                              <div className="relative w-[54px] shrink-0">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder="0"
                                  value={closePctStr}
                                  onChange={(e) => {
                                    const formatted = formatNumberInput(e.target.value, 3, 2);
                                    const parsedVal = parseToFloat(formatted);
                                    const nextVal = parsedVal > 100 ? '100' : formatted;
                                    const targetPrices = [alvo1, alvo2, alvo3, alvo4, alvo5, alvo6].map((v) =>
                                      parseToFloat(v)
                                    );
                                    setAlvosClosePct((prev) =>
                                      recalculateTargetClosePercents({
                                        currentPercents: prev,
                                        targetPrices,
                                        changedIndex: index,
                                        rawValue: nextVal,
                                      })
                                    );
                                  }}
                                  className={`h-8 w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-md pl-1.5 pr-4 text-[11px] text-[var(--text-main)] font-mono tabular-nums focus:outline-none transition-colors ${focusColor} ${overAllocated && closePctNum > 0 ? 'border-[var(--accent-destructive)]/60' : ''}`}
                                  title={`Percentual da posição total para fechar no ${item.label}`}
                                />
                                <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[var(--text-muted)] font-mono">
                                  %
                                </span>
                              </div>
                            </div>
                            {targetPnlUsd !== null && (
                              <span
                                className={`text-[9px] font-mono tabular-nums px-0.5 mt-1 truncate ${
                                  targetPnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'
                                }`}
                                title={
                                  closeQtyEst > 0
                                    ? `PNL no ${item.label} • Qtd: ≈ ${formatPreciso(closeQtyEst)} ${tickerLabel}`
                                    : `PNL no ${item.label}`
                                }
                              >
                                {targetPnlUsd >= 0 ? '+' : '-'}$ {Math.abs(targetPnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            )}
                            {hasError && (
                              <span className="text-[9px] text-[var(--accent-destructive)] font-mono mt-0.5 leading-tight truncate" title={errorMessage}>
                                {errorMessage}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* STOP LOSS + FAIXA HORIZONTAL DE PRÉ-CÁLCULO EM UMA ÚNICA LINHA */}
                  <div className="pt-2.5 border-t border-[var(--border-color)]/60">
                    <div className="rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] px-3 py-2.5">
                      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                        {/* Stop Loss (Preço + 100%) */}
                        <div className="flex flex-col shrink-0 lg:w-[176px]">
                          <div className="flex items-center justify-between gap-1.5 mb-1">
                            <span className="text-[10px] uppercase tracking-wider text-[var(--color-short)] font-medium leading-none whitespace-nowrap">
                              Stop Loss
                            </span>
                            {(stopPctDistance || stopPnlUsd !== null) && (
                              <span className="flex items-center gap-1 text-[9px] font-mono tabular-nums leading-none whitespace-nowrap">
                                {stopPctDistance && (
                                  <span
                                    className={
                                      stopNum > 0 && stopPnlUsd !== null && stopPnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'
                                    }
                                    title="Distância percentual até o Stop Loss"
                                  >
                                    {stopPctDistance}
                                  </span>
                                )}
                                {stopPnlUsd !== null && (
                                  <span
                                    className={stopPnlUsd >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}
                                    title={`Stop em 100%${qtyTotalForm > 0 ? ` (${formatPreciso(qtyTotalForm)} ${tickerLabel})` : ''}`}
                                  >
                                    {stopPctDistance ? '· ' : ''}
                                    {stopPnlUsd >= 0 ? '+' : '-'}${Math.abs(stopPnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="Stop Loss"
                              value={stopLoss || ''}
                              onChange={(e) => {
                                const formatted = formatNumberInput(e.target.value);
                                setStopLoss(formatted);
                              }}
                              className={`h-8 flex-1 min-w-0 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2 text-xs text-[var(--text-main)] font-mono tabular-nums focus:outline-none transition-colors ${focusColor} ${errors.stopLoss ? 'border-[var(--accent-destructive)] ring-1 ring-[var(--accent-destructive)]/30' : ''}`}
                              title={`Stop Loss${errors.stopLoss ? ': ' + errors.stopLoss : ''}`}
                            />
                            <div className="relative w-[52px] shrink-0">
                              <input
                                type="text"
                                readOnly
                                tabIndex={-1}
                                value="100"
                                title="O Stop Loss encerra 100% da posição"
                                className="h-8 w-full bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-md pl-1.5 pr-4 text-[11px] text-[var(--text-main)] font-mono tabular-nums focus:outline-none cursor-default opacity-90"
                              />
                              <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[var(--text-muted)] font-mono">
                                %
                              </span>
                            </div>
                          </div>
                          {errors.stopLoss && (
                            <span className="text-[9px] text-[var(--accent-destructive)] font-mono mt-0.5 leading-tight truncate" title={errors.stopLoss}>
                              {errors.stopLoss}
                            </span>
                          )}
                        </div>

                        <div className="hidden lg:block w-px self-stretch bg-[var(--border-color)] shrink-0" />

                        {/* Métricas de Pré-Cálculo (Nocional / Taxas / PNL / ROI) */}
                        <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-3 gap-y-2 items-center">
                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] block leading-none mb-1.5 truncate">
                              Posição (Nocional){isLeveraged && activeMult > 1 ? ` · ${activeMult}x` : ''}
                            </span>
                            <span className="text-sm sm:text-[15px] font-bold font-mono tabular-nums text-[var(--text-main)] leading-tight block truncate">
                              {notionalPositionUsd > 0 ? `$${formatSmart(notionalPositionUsd)}` : '$0.00'}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] block leading-none mb-1.5 truncate">
                              Taxas Estimadas
                            </span>
                            <span className={`text-sm sm:text-[15px] font-bold font-mono tabular-nums leading-tight block truncate ${valorTaxaUSD > 0 ? 'text-[var(--accent-warn)]' : 'text-[var(--text-main)]'}`}>
                              {valorTaxaUSD > 0 ? `-$${formatSmart(valorTaxaUSD)}` : '$0.00'}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] block leading-none mb-1.5 truncate">
                              PNL Bruto{pnlSourceLabel ? ` · ${pnlSourceLabel}` : ''}
                            </span>
                            <span
                              className={`text-sm sm:text-[15px] font-bold font-mono tabular-nums leading-tight block truncate ${
                                projectedGrossPnl === null
                                  ? 'text-[var(--text-muted)]'
                                  : projectedGrossPnl >= 0
                                  ? 'text-[var(--color-long)]'
                                  : 'text-[var(--color-short)]'
                              }`}
                            >
                              {projectedGrossPnl === null
                                ? '—'
                                : `${projectedGrossPnl >= 0 ? '+' : '-'}$${Math.abs(projectedGrossPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] block leading-none mb-1.5 truncate">
                              PNL Líquido Real
                            </span>
                            <span
                              className={`text-sm sm:text-[15px] font-bold font-mono tabular-nums leading-tight block truncate ${
                                projectedNetPnl === null
                                  ? 'text-[var(--text-muted)]'
                                  : projectedNetPnl >= 0
                                  ? 'text-[var(--color-long)]'
                                  : 'text-[var(--color-short)]'
                              }`}
                            >
                              {projectedNetPnl === null
                                ? '—'
                                : `${projectedNetPnl >= 0 ? '+' : '-'}$${Math.abs(projectedNetPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] block leading-none mb-1.5 truncate">
                              ROI s/ Margem
                            </span>
                            <span
                              className={`text-sm sm:text-[15px] font-bold font-mono tabular-nums leading-tight block truncate ${
                                projectedRoiPct === null
                                  ? 'text-[var(--text-muted)]'
                                  : projectedRoiPct >= 0
                                  ? 'text-[var(--color-long)]'
                                  : 'text-[var(--color-short)]'
                              }`}
                            >
                              {projectedRoiPct === null
                                ? '—'
                                : `${projectedRoiPct >= 0 ? '+' : ''}${projectedRoiPct.toFixed(2)}%`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Ações do Rodapé (Cópia dos botões Registrar e Limpar) */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClearForm}
            className="h-8 px-3 border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-medium text-xs rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            Limpar
          </button>
          <button
            type="submit"
            form="new-trade-form"
            className={classeBotaoSalvar}
            disabled={tipoOperacao !== 'Long' && tipoOperacao !== 'Short'}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {tradeToEdit ? 'Salvar' : 'Registrar'}
          </button>
        </div>

        {/* Modal/Popup da Calculadora (B.4 & C.3) */}
        {showModalRisco && (() => {
          const entrada = parseToFloat(precoCompra);
          const stopLossNum = parseToFloat(stopLoss);
          const risco = Math.abs(entrada - stopLossNum); // distância = 1R
          const direcao = (tipoOperacao || 'LONG').toUpperCase();
          const riscoMax = parseToFloat(riscoMaximo) > 0 ? parseToFloat(riscoMaximo) : 20;

          // SEÇÃO 3 — STOPS DE REFERÊNCIA CALCULADOS:
          const distancia = Math.abs(entrada - stopLossNum);
          let s1 = 0;
          let s2 = 0;
          let s3 = stopLossNum; // 100%
          if (direcao === 'LONG') {
            s1 = entrada - (distancia * 0.30);
            s2 = entrada - (distancia * 0.70);
          } else {
            s1 = entrada + (distancia * 0.30);
            s2 = entrada + (distancia * 0.70);
          }

          // SEÇÃO 5 — RESULTADO:
          const multCalculadora = isLeveraged ? Math.max(1, parseToFloat(leverageMultiplier) || 1) : 1;
          const sugestaoQuantidadeExposicao = risco > 0 ? riscoMax / risco : 0;
          const sugestaoQuantidade = sugestaoQuantidadeExposicao / multCalculadora;
          const valorPosicao = sugestaoQuantidade * entrada;
          const valorExposicaoCalc = sugestaoQuantidadeExposicao * entrada;
          const pnlStop = direcao === 'LONG' 
            ? (stopLossNum - entrada) * sugestaoQuantidade * multCalculadora 
            : (entrada - stopLossNum) * sugestaoQuantidade * multCalculadora;

          const calcularAlvo = (ent: number, alv: number, sl: number, qty: number, dir: string) => {
            const riscoUnit = Math.abs(ent - sl);
            const recompensaUnit = Math.abs(alv - ent);
            const rr = riscoUnit > 0 ? recompensaUnit / riscoUnit : 0;
            
            let pnl;
            if (dir === 'LONG') {
              pnl = (alv - ent) * qty * multCalculadora;
            } else {
              pnl = (ent - alv) * qty * multCalculadora;
            }
            
            return { pnl, rr };
          };

          const labelAtivo = (ativoBase || moeda || 'ATIVO').toUpperCase();

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 animate-fade-in">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] rounded-2xl p-4 sm:p-5 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl">

                {/* Header */}
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--border-color)]">
                  <span className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-2">
                    <Calculator className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    Calculadora de Risco & Posição
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowModalRisco(false)}
                    className="h-8 w-8 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] text-sm font-normal transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* Corpo */}
                <div className="flex flex-col gap-3 text-xs">

                  {/* SEÇÃO 1 — DADOS DE ENTRADA */}
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal block mb-1">
                      Parâmetros da Operação
                    </span>
                    <div className="grid grid-cols-2 gap-2 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-2.5 font-mono">
                      <div>
                        <span className="text-[10px] text-[var(--text-muted)]">Entrada</span>
                        <p className="text-[var(--text-main)] text-xs font-normal mt-0.5">
                          $ {entrada > 0 ? formatSmart(entrada) : '—'}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-muted)]">Stop Loss</span>
                        <p className="text-[var(--accent-destructive)] text-xs font-normal mt-0.5">
                          $ {stopLossNum > 0 ? formatSmart(stopLossNum) : '—'}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-muted)]">Distância (1R)</span>
                        <p className="text-[var(--text-main)] text-xs font-normal mt-0.5">
                          $ {risco > 0 ? formatSmart(risco) : '—'}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-muted)]">Direção{multCalculadora > 1 ? ` · ${multCalculadora}x` : ''}</span>
                        <p className={`text-xs font-normal mt-0.5 ${direcao === 'LONG' ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
                          {direcao}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* SEÇÃO 2 — RISCO MÁXIMO */}
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal block mb-1">
                      Risco Máximo Aceitável ($)
                    </span>
                    <input
                      type="text"
                      placeholder="20"
                      value={riscoMaximo}
                      onChange={(e) => setRiscoMaximo(formatNumberInput(e.target.value))}
                      className={`h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-main)] font-mono focus:outline-none transition-colors ${focusColor}`}
                      autoFocus
                    />
                  </div>

                  {/* SEÇÃO 3 — STOPS DE REFERÊNCIA */}
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal block mb-1">
                      Stops de Referência
                    </span>
                    <div className="grid grid-cols-3 gap-2 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-2 font-mono">
                      <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-color)] text-center">
                        <span className="text-[9px] text-[var(--text-muted)] font-medium block">S1 (30%)</span>
                        <span className="text-[var(--text-main)] text-[11px] font-normal">
                          $ {s1 > 0 ? s1.toFixed(4) : '—'}
                        </span>
                      </div>
                      <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-color)] text-center">
                        <span className="text-[9px] text-[var(--text-muted)] font-medium block">S2 (70%)</span>
                        <span className="text-[var(--text-main)] text-[11px] font-normal">
                          $ {s2 > 0 ? s2.toFixed(4) : '—'}
                        </span>
                      </div>
                      <div className="bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-color)] text-center">
                        <span className="text-[9px] text-[var(--color-short)] font-medium block">S3 (Stop)</span>
                        <span className="text-[var(--color-short)] text-[11px] font-normal">
                          $ {s3 > 0 ? s3.toFixed(4) : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SEÇÃO 4 — ALVOS */}
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal block mb-1">
                      Alvos e Retorno Potencial
                    </span>
                    <div className="flex flex-col gap-1.5 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-2.5 font-mono">
                      {[alvo1, alvo2, alvo3, alvo4, alvo5, alvo6]
                        .map((alvoStr, idx) => ({
                          idx,
                          alvoStr,
                          val: parseToFloat(alvoStr),
                          closePct: parseToFloat(alvosClosePct[idx] || ''),
                        }))
                        .filter((item) => item.idx < 3 || item.val > 0 || item.closePct > 0)
                        .map(({ idx, val, closePct }) => {
                          if (val <= 0) {
                            return (
                              <div key={idx} className="flex justify-between items-center text-xs text-[var(--text-muted)] border-b border-[var(--border-color)] pb-1.5 last:border-b-0 last:pb-0">
                                <span>Alvo {idx + 1}: —</span>
                                <span className="text-[10px]">Sem meta</span>
                              </div>
                            );
                          }
                          const qtyAlvo = closePct > 0 ? sugestaoQuantidade * (closePct / 100) : sugestaoQuantidade;
                          const { pnl, rr } = calcularAlvo(entrada, val, stopLossNum, qtyAlvo, direcao);
                          return (
                            <div key={idx} className="flex justify-between items-center text-xs border-b border-[var(--border-color)] pb-1.5 last:border-b-0 last:pb-0 font-mono">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[var(--text-muted)] font-medium">Alvo {idx + 1}:</span>
                                <span className="text-[var(--text-main)] font-normal">$ {formatSmart(val)}</span>
                                {closePct > 0 && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--color-long-soft)] text-[var(--color-long)]">
                                    {closePct}%
                                  </span>
                                )}
                              </div>
                              <div className="text-right">
                                <span className="text-[var(--color-long)] font-normal block">+{pnl.toFixed(2)} USD</span>
                                <span className="text-[var(--text-muted)] text-[10px]">R:R {rr.toFixed(2)}:1</span>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {/* SEÇÃO 5 — RESULTADO */}
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal block mb-1">
                      Sugestão de Dimensionamento
                    </span>
                    <div className="flex flex-col gap-1.5 bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-2.5 font-mono text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-[var(--text-muted)]">Quantidade (Margem):</span>
                        <span className="text-[var(--text-main)] font-normal">
                          {sugestaoQuantidade > 0 ? `${sugestaoQuantidade.toFixed(sugestaoQuantidade < 1 ? 6 : 2)} ${labelAtivo}` : '—'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[var(--text-muted)]">Margem Alocada:</span>
                        <span className="text-[var(--text-main)] font-normal">
                          {valorPosicao > 0 ? `$ ${valorPosicao.toFixed(2)}` : '—'}
                        </span>
                      </div>
                      {multCalculadora > 1 && (
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--text-muted)]">Exposição ({multCalculadora}x):</span>
                          <span className="text-[var(--accent-warn)] font-normal">
                            {valorExposicaoCalc > 0 ? `$ ${valorExposicaoCalc.toFixed(2)}` : '—'}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-[var(--text-muted)]">Perda se Bater Stop:</span>
                        <span className={`font-normal ${pnlStop < 0 ? 'text-[var(--color-short)]' : 'text-[var(--text-muted)]'}`}>
                          {pnlStop !== 0 ? `$ ${pnlStop.toFixed(2)}` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SEÇÃO 6 — BOTÕES */}
                  <div className="flex gap-2 mt-1">
                    {sugestaoQuantidade > 0 ? (
                      <button
                        type="button"
                        className="flex-1 h-8 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-normal rounded-md transition-colors cursor-pointer shadow-xs"
                        onClick={() => {
                          const targetSuggestedQty =
                            executionInputMode === 'NOTIONAL'
                              ? sugestaoQuantidadeExposicao
                              : sugestaoQuantidade;
                          const valueToSet = targetSuggestedQty.toFixed(targetSuggestedQty < 1 ? 6 : 2);
                          handleExecucaoChange('quantidade', valueToSet);
                          setShowModalRisco(false);
                        }}
                      >
                        Aplicar Quantidade
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="flex-1 h-8 bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] text-xs font-normal rounded-md transition-colors cursor-pointer"
                      onClick={() => setShowModalRisco(false)}
                    >
                      Fechar
                    </button>
                  </div>

                </div>
              </div>
            </div>
          );
        })()}

        {/* Modal do Diário do Trade */}
        {showModalDiario && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 animate-fade-in">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] rounded-2xl p-4 sm:p-5 w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto">

              {/* Header */}
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--border-color)]">
                <span className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  Diário da Operação
                </span>
                <button
                  type="button"
                  onClick={() => setShowModalDiario(false)}
                  className="h-8 w-8 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] text-sm font-normal cursor-pointer transition-colors"
                >
                  ✕
                </button>
              </div>

              <div className="flex flex-col gap-3 text-xs">

                {/* ESTRATÉGIA */}
                <div className="space-y-2">
                  <div className="flex items-end gap-2">
                    <div className="flex flex-col flex-1">
                      <label className="text-[11px] text-[var(--text-muted)] font-normal mb-1">
                        Estratégia
                      </label>
                      <select
                        value={estrategia}
                        onChange={(e) => setEstrategia(e.target.value)}
                        className={`w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 cursor-pointer text-xs focus:outline-none text-[var(--text-main)] transition-colors ${focusColor}`}
                      >
                        {strategies.map((strat) => (
                          <option key={strat.id} value={strat.name} className="bg-[var(--bg-surface)] text-[var(--text-main)]">
                            {strat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddStrategy}
                      className="h-8 px-3 flex items-center justify-center rounded-lg font-normal text-sm cursor-pointer transition-colors border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface)] text-[var(--text-main)]"
                      title="Nova Estratégia"
                    >
                      {isAddingStrategy ? '✕' : '+'}
                    </button>
                  </div>

                  {isAddingStrategy && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-color)]">
                      <input
                        type="text"
                        value={newStrategyName}
                        onChange={(e) => setNewStrategyName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmNewStrategy();
                          }
                        }}
                        placeholder="Nome da nova estratégia..."
                        autoFocus
                        className="flex-1 h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                      />
                      <button
                        type="button"
                        onClick={handleConfirmNewStrategy}
                        disabled={!newStrategyName.trim()}
                        className="h-8 px-3 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-[var(--accent-primary-text)] text-xs font-normal cursor-pointer transition-colors"
                      >
                        Adicionar
                      </button>
                    </div>
                  )}
                </div>

                {/* Grid 2 colunas: Análise Pré-Trade + Pós-Trade */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                  {/* ─── Análise Pré-Trade ─── */}
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal mb-2 block">
                      Análise Pré-Trade
                    </span>
                    <div className="flex flex-col gap-2">
                      <select
                        className={`h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 cursor-pointer text-xs focus:outline-none text-[var(--text-main)] transition-colors ${focusColor}`}
                        value={gatilhoEntrada}
                        onChange={(e) => setGatilhoEntrada(e.target.value)}
                      >
                        <option value="" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Gatilho de Entrada...</option>
                        <option value="SALA_DE_SINAIS" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Sala de Sinais</option>
                        <option value="FVG" className="bg-[var(--bg-surface)] text-[var(--text-main)]">FVG — Fair Value Gap</option>
                        <option value="OB" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Order Block</option>
                        <option value="BOS" className="bg-[var(--bg-surface)] text-[var(--text-main)]">BOS — Break of Structure</option>
                        <option value="CHOCH" className="bg-[var(--bg-surface)] text-[var(--text-main)]">CHoCH — Change of Character</option>
                        <option value="LIQUIDEZ" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Liquidity Grab</option>
                        <option value="RETESTE" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Reteste S/R</option>
                        <option value="DIVERGENCIA" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Divergência RSI/MACD</option>
                        <option value="PADRAO_CANDLE" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Padrão de Candle</option>
                        <option value="NOTICIA" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Notícia / Evento</option>
                        <option value="OUTRO" className="bg-[var(--bg-surface)] text-[var(--text-main)]">Outro</option>
                      </select>
                      <textarea
                        rows={3}
                        placeholder="Contexto de mercado no momento da entrada..."
                        value={analiseContexto}
                        onChange={(e) => setAnaliseContexto(e.target.value)}
                        className={`w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg p-2.5 resize-none text-xs placeholder:text-[var(--text-muted)] focus:outline-none text-[var(--text-main)] transition-colors ${focusColor}`}
                      />
                    </div>
                  </div>

                  {/* ─── Análise Pós-Trade ─── */}
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)] font-normal mb-2 block">
                      Disciplina & Execução
                    </span>
                    <div className="flex flex-col gap-2 bg-[var(--bg-surface-subtle)] rounded-xl p-2.5 border border-[var(--border-color)] space-y-1">
                      
                      {/* Acertou o setup */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-main)]">Acertou setup?</span>
                        <div className="toggle-tres-estados flex gap-1">
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${acertouSetup === 'SIM' ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setAcertouSetup(acertouSetup === 'SIM' ? null : 'SIM')}
                          >
                            Sim
                          </button>
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${acertouSetup === 'NÃO' ? 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setAcertouSetup(acertouSetup === 'NÃO' ? null : 'NÃO')}
                          >
                            Não
                          </button>
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${acertouSetup === 'PARCIAL' ? 'bg-[var(--accent-warn)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-warn)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setAcertouSetup(acertouSetup === 'PARCIAL' ? null : 'PARCIAL')}
                          >
                            Parc
                          </button>
                        </div>
                      </div>

                      {/* Seguiu o plano */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-main)]">Seguiu plano?</span>
                        <div className="toggle-tres-estados flex gap-1">
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${seguiuPlano === 'SIM' ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setSeguiuPlano(seguiuPlano === 'SIM' ? null : 'SIM')}
                          >
                            Sim
                          </button>
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${seguiuPlano === 'NÃO' ? 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setSeguiuPlano(seguiuPlano === 'NÃO' ? null : 'NÃO')}
                          >
                            Não
                          </button>
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${seguiuPlano === 'PARCIAL' ? 'bg-[var(--accent-warn)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-warn)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setSeguiuPlano(seguiuPlano === 'PARCIAL' ? null : 'PARCIAL')}
                          >
                            Parc
                          </button>
                        </div>
                      </div>

                      {/* Erro operacional */}
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-main)]">Houve erro?</span>
                        <div className="toggle-tres-estados flex gap-1">
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${erroOperacional === true ? 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setErroOperacional(erroOperacional === true ? null : true)}
                          >
                            Sim
                          </button>
                          <button
                            type="button"
                            className={`px-2 py-1 rounded text-xs font-normal cursor-pointer border ${erroOperacional === false ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}
                            onClick={() => setErroOperacional(erroOperacional === false ? null : false)}
                          >
                            Não
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                </div>

                {/* ─── Avaliação do Trade ─── */}
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] font-normal mb-2 block">
                    Avaliação & Sentimento
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[var(--bg-surface-subtle)] rounded-xl p-2.5 border border-[var(--border-color)]">
                    
                    {/* Estrelas */}
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)] font-normal mb-1 block">
                        Nota Geral
                      </label>
                      <div className="flex gap-1 text-base text-[var(--accent-warn)] cursor-pointer">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span
                            key={n}
                            className={`transition-transform hover:scale-125 ${n <= notaTrade ? 'opacity-100' : 'opacity-30'}`}
                            onClick={() => setNotaTrade(n === notaTrade ? 0 : n)}
                          >
                            ★
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Emoção */}
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)] font-normal mb-1 block">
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
                            className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-all ${
                              emocaoTrade === item.code ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)] shadow-xs' : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent-info)]/50'
                            }`}
                            onClick={() => setEmocaoTrade(emocaoTrade === item.code ? null : item.code)}
                            title={item.label}
                          >
                            {item.emoji}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Disciplina */}
                    <div>
                      <label className="text-[10px] text-[var(--text-muted)] font-normal mb-1 block">
                        Disciplina
                      </label>
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          className={`w-full h-8 px-2 rounded-lg text-xs font-normal cursor-pointer border transition-colors ${
                            disciplinaTrade === 'SEGUIU' ? 'bg-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-info)]' : 'border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                          onClick={() => setDisciplinaTrade(disciplinaTrade === 'SEGUIU' ? null : 'SEGUIU')}
                        >
                          Seguiu o plano
                        </button>
                        <button
                          type="button"
                          className={`w-full h-8 px-2 rounded-lg text-xs font-normal cursor-pointer border transition-colors ${
                            disciplinaTrade === 'DESVIOU' ? 'bg-[var(--accent-warn)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-warn)]' : 'border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                          onClick={() => setDisciplinaTrade(disciplinaTrade === 'DESVIOU' ? null : 'DESVIOU')}
                        >
                          Desviou levemente
                        </button>
                        <button
                          type="button"
                          className={`w-full h-8 px-2 rounded-lg text-xs font-normal cursor-pointer border transition-colors ${
                            disciplinaTrade === 'IGNOROU' ? 'bg-[var(--accent-destructive)] text-[#FFFFFF] dark:text-[#05070A] border-[var(--accent-destructive)]' : 'border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                          onClick={() => setDisciplinaTrade(disciplinaTrade === 'IGNOROU' ? null : 'IGNOROU')}
                        >
                          Ignorou regras
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                {/* ─── Lição Aprendida ─── */}
                <div>
                  <span className="text-[11px] text-[var(--text-muted)] font-normal mb-1 block">
                    Aprendizado & Reflexão
                  </span>
                  <textarea
                    rows={2}
                    className={`w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl p-2.5 resize-none text-xs placeholder:text-[var(--text-muted)] focus:outline-none text-[var(--text-main)] transition-colors ${focusColor}`}
                    placeholder="O que você aprendeu com esta operação?"
                    value={licaoAprendida}
                    onChange={(e) => setLicaoAprendida(e.target.value)}
                  />
                </div>

                {/* Botões do modal */}
                <div className="flex gap-2 pt-2.5 border-t border-[var(--border-color)]">
                  <button
                    type="button"
                    className="flex-1 h-8 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-normal rounded-md transition-colors cursor-pointer shadow-xs"
                    onClick={() => setShowModalDiario(false)}
                  >
                    Salvar Análise
                  </button>
                  <button
                    type="button"
                    className="flex-1 h-8 bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] text-xs font-normal rounded-md transition-colors cursor-pointer"
                    onClick={() => setShowModalDiario(false)}
                  >
                    Fechar
                  </button>
                </div>

              </div>
            </div>
          </div>
        )}



      </form>
    </div>
  );
}
