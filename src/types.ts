export type TradeStatus = 'Aberto' | 'Fechado_Gain' | 'Fechado_Loss';

export type InstituicaoTipo = 'CEX' | 'DEX' | 'Wallet' | 'Bank';

export interface InstituicaoConta {
  id: string;
  nome_conta: string;
  codigo_id?: string;
  data_abertura?: string;
  email?: string;
  referencia?: string;
  is_padrao?: boolean;
  created_at: string;
}

export interface Instituicao {
  id: string;
  nome: string;
  tipo: InstituicaoTipo;
  cor_hex: string;
  created_at: string;
  native_coin?: string;
  icone?: string; // ID do ícone pré-definido, nome do ícone lucide, ou URL de imagem
  contas?: InstituicaoConta[];
  // Credenciais de API
  api_key?: string;
  api_secret?: string;
  passphrase?: string; // Senha / frase de acesso (OKX, KuCoin, Bitget)
  ambiente?: 'Mainnet' | 'Testnet';
  status_conexao?: 'Conectado' | 'Pendente' | 'Erro' | 'Não configurado';
  ultimo_sync?: string;
}

export type ExchangeAccountCategory = 'all' | 'spot' | 'futures' | 'bots' | 'funding' | 'earn';

export interface FetchedExchangeTrade {
  id: string;
  data_hora: string;
  symbol: string;
  moeda: string;
  tipo: 'Compra' | 'Venda';
  tipo_operacao: 'Long' | 'Short';
  preco: number;
  quantidade: number;
  valor_total: number;
  taxa_usd: number;
  moeda_taxa?: string;
  quantidade_taxa?: number;
  exchange: string;
  status: 'Aberto' | 'Executado' | 'Parcial';
  account_type?: 'Spot' | 'Futuros' | 'Bots' | 'Funding' | 'Earn';
  leverage?: number;
  pnl_estimado?: number;
  realized_pnl?: number;
  preco_liquidacao?: number;
  margem?: number;
  estrategia_origem?: string;
  order_id?: string;
  role?: string;
  is_close?: boolean;
}

export interface FetchedExchangeBalance {
  id: string;
  asset: string;
  free: number;
  locked: number;
  total: number;
  current_price: number;
  entry_price?: number;
  usd_value: number;
  exchange: string;
  account_type: 'Spot' | 'Futuros' | 'Bots' | 'Funding' | 'Earn';
  unrealized_pnl?: number;
  leverage?: number;
  liquidation_price?: number;
  side?: 'Long' | 'Short';
  margin?: number;
  margin_coin?: string;
  is_position?: boolean;
  price_missing?: boolean;
}

export type BrokerName = 
  | 'Binance' 
  | 'Bybit' 
  | 'OKX' 
  | 'Mexc' 
  | 'Bitget' 
  | 'Gate.io' 
  | 'Kraken' 
  | 'KuCoin' 
  | 'Coinbase'
  | 'Outra';

export interface BrokerAssetBalance {
  asset: string;
  free: number;
  locked: number;
  total: number;
  usdValue: number;
  precoMedio?: number;
  valorInvestido?: number;
  pnlUsd?: number;
  pnlPercent?: number;
  walletType?: 'Spot' | 'Earn' | 'Funding' | 'Consolidado';
}

export interface BrokerAccount {
  id: string;
  broker: string; // Ex: Binance, Bybit, OKX, etc.
  nome_conta: string; // Ex: "Binance - Conta Principal", "Binance - Futuros", "Subconta 02"
  tipo_mercado: 'Spot' | 'Futuros' | 'Ambos';
  ambiente: 'Mainnet' | 'Testnet';
  api_key: string;
  api_secret: string;
  passphrase?: string; // Para corretoras como OKX, KuCoin, Bitget
  status: 'Conectado' | 'Erro' | 'Pendente' | 'Desconectado';
  status_mensagem?: string;
  ultimo_sync?: string;
  saldo_total_usd: number;
  saldo_disponivel_usd: number;
  balances?: BrokerAssetBalance[];
  cor_hex: string;
  ativo: boolean;
  created_at: string;
}

export interface Trade {
  id: string;
  data_hora: string;
  exchange: string;
  moeda: string; // Ticker (ex: BTC, ETH)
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
  status: TradeStatus;
  pnl_realizado: number;
  quantidade_restante?: number;
  tipo_operacao?: 'Long' | 'Short';
  estrategia?: string;
  notas?: string;
  moeda_taxa?: string;
  quantidade_taxa?: number;
  trackPosicao?: number;
  alavancagem?: number;
  preco_saida?: number;
  conta_corretora_id?: string;
  conta_corretora_nome?: string;
}

export interface CoinPrice {
  moeda: string;
  name: string;
  current_price: number;
  change_24h: number;
}

export interface Hold {
  id: string;
  data_hora: string;
  exchange: string;
  moeda: string; // Ticker (ex: BTC, ETH)
  tipo: 'Compra' | 'Venda';
  preco_compra: number; // Cotação na Compra
  quantidade: number;
  valor_investido: number; // total USD
  alvo_1?: number | null;
  alvo_2?: number | null;
  alvo_3?: number | null;
  notas?: string;
  created_at?: string;
  conta_corretora_id?: string;
  conta_corretora_nome?: string;
  pnl_realizado?: number;
  valor_posicao_reduzido?: number;
  is_fecho?: boolean;
  tipo_posicao?: 'Long' | 'Short';
  ordem_sequencia?: number;
}

export interface PendingExitRequest {
  alertId?: string;
  tradeId: string;
  triggerType: 'target' | 'stop_loss' | 'manual';
  triggerPrice?: number;
  targetLevel?: number;
  isTerminalTarget?: boolean;
}

