import { Hold, CoinPrice } from '../types';

export const BINANCE_PORTFOLIO_CSV_CONTENT = `data_hora,exchange,moeda,tipo,preco_compra,quantidade,valor_investido,alvo_1,alvo_2,alvo_3,notas
2026-01-01T12:00:00Z,Binance,BTC,Compra,76178.21,0.01911331,1456.02,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,SOL,Compra,77.86,4.82531666,375.70,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,ETH,Compra,3189.27,0.19363004,617.54,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,BNB,Compra,499.42,0.30206126,150.85,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,UNI,Compra,14.95,17.50773587,261.74,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,NEAR,Compra,5.18,25.14362895,130.24,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,ADA,Compra,0.97877727,474.87129131,464.79,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,AVAX,Compra,36.07,8.109244,292.50,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,LINK,Compra,10.32,6.39841712,66.03,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,CAKE,Compra,15.22,29.86533869,454.55,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,RAY,Compra,5.25,23.48564688,123.30,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,ENA,Compra,0.84293558,111.81687587,94.25,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,AR,Compra,24.97,6.01134649,150.10,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,POL,Compra,0.10196,218.49255653,22.28,,,,"Swap concluído (MATIC para POL)"
2026-01-01T12:00:00Z,Binance,TIA,Compra,5.37,30.25081822,162.45,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,SEI,Compra,0.58299049,274.22870555,159.87,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,PENDLE,Compra,6.00,5.73249811,34.39,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,DOT,Compra,14.31,9.94596584,142.33,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,BCH,Compra,176.34,0.04013206,7.08,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,RUNE,Compra,3.68,15.27049766,56.20,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,TWT,Compra,1.27,17.08597777,21.70,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,1INCH,Compra,0.88845501,60.84763692,54.06,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,HBAR,Compra,0.38,65.2598531,24.80,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,GALA,Compra,0.042536,2511.73270563,106.84,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,ALGO,Compra,0.2526,45.24019299,11.43,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,CHZ,Compra,0.20305263,340.73881534,69.19,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,VET,Compra,0.15419112,648.8323662,100.04,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,DCR,Compra,26.00,0.289,7.51,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,XVS,Compra,29.80,1.11389142,33.19,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,OGN,Compra,0.99636866,91.54858865,91.22,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,ORDI,Compra,37.56,0.50252499,18.88,,,,"Posição Spot Binance"
2026-01-01T12:00:00Z,Binance,ZIL,Compra,0.04047757,436.05455076,17.65,,,,"Posição Spot Binance"`;

export const binanceRawData = [
  { moeda: 'BTC', name: 'Bitcoin', preco_compra: 76178.21, quantidade: 0.01911331, valor_investido: 1456.02, current_price: 83595.98 },
  { moeda: 'SOL', name: 'Solana', preco_compra: 77.86, quantidade: 4.82531666, valor_investido: 375.70, current_price: 107.28 },
  { moeda: 'ETH', name: 'Ethereum', preco_compra: 3189.27, quantidade: 0.19363004, valor_investido: 617.54, current_price: 2516.67 },
  { moeda: 'BNB', name: 'BNB', preco_compra: 499.42, quantidade: 0.30206126, valor_investido: 150.85, current_price: 742.38 },
  { moeda: 'UNI', name: 'Uniswap', preco_compra: 14.95, quantidade: 17.50773587, valor_investido: 261.74, current_price: 7.39 },
  { moeda: 'NEAR', name: 'NEAR Protocol', preco_compra: 5.18, quantidade: 25.14362895, valor_investido: 130.24, current_price: 2.149 },
  { moeda: 'ADA', name: 'Cardano', preco_compra: 0.97877727, quantidade: 474.87129131, valor_investido: 464.79, current_price: 0.3842 },
  { moeda: 'AVAX', name: 'Avalanche', preco_compra: 36.07, quantidade: 8.109244, valor_investido: 292.50, current_price: 19.86 },
  { moeda: 'LINK', name: 'Chainlink', preco_compra: 10.32, quantidade: 6.39841712, valor_investido: 66.03, current_price: 13.91 },
  { moeda: 'CAKE', name: 'PancakeSwap', preco_compra: 15.22, quantidade: 29.86533869, valor_investido: 454.55, current_price: 1.834 },
  { moeda: 'RAY', name: 'Raydium', preco_compra: 5.25, quantidade: 23.48564688, valor_investido: 123.30, current_price: 2.213 },
  { moeda: 'ENA', name: 'Ethena', preco_compra: 0.84293558, quantidade: 111.81687587, valor_investido: 94.25, current_price: 0.3853 },
  { moeda: 'AR', name: 'Arweave', preco_compra: 24.97, quantidade: 6.01134649, valor_investido: 150.10, current_price: 8.65 },
  { moeda: 'POL', name: 'Polygon', preco_compra: 0.10196, quantidade: 218.49255653, valor_investido: 22.28, current_price: 0.10196, notas: 'Swap concluído (MATIC para POL)' },
  { moeda: 'TIA', name: 'Celestia', preco_compra: 5.37, quantidade: 30.25081822, valor_investido: 162.45, current_price: 2.502 },
  { moeda: 'SEI', name: 'Sei', preco_compra: 0.58299049, quantidade: 274.22870555, valor_investido: 159.87, current_price: 0.2874 },
  { moeda: 'PENDLE', name: 'Pendle', preco_compra: 6.00, quantidade: 5.73249811, valor_investido: 34.39, current_price: 4.881 },
  { moeda: 'DOT', name: 'Polkadot', preco_compra: 14.31, quantidade: 9.94596584, valor_investido: 142.33, current_price: 4.093 },
  { moeda: 'BCH', name: 'Bitcoin Cash', preco_compra: 176.34, quantidade: 0.04013206, valor_investido: 7.08, current_price: 440.3 },
  { moeda: 'RUNE', name: 'THORChain', preco_compra: 3.68, quantidade: 15.27049766, valor_investido: 56.20, current_price: 1.258 },
  { moeda: 'TWT', name: 'Trust Wallet Token', preco_compra: 1.27, quantidade: 17.08597777, valor_investido: 21.70, current_price: 0.8177 },
  { moeda: '1INCH', name: '1inch Network', preco_compra: 0.88845501, quantidade: 60.84763692, valor_investido: 54.06, current_price: 0.2396 },
  { moeda: 'HBAR', name: 'Hedera', preco_compra: 0.38, quantidade: 65.2598531, valor_investido: 24.80, current_price: 0.1659 },
  { moeda: 'GALA', name: 'GALA', preco_compra: 0.042536, quantidade: 2511.73270563, valor_investido: 106.84, current_price: 0.01633 },
  { moeda: 'ALGO', name: 'Algorand', preco_compra: 0.2526, quantidade: 45.24019299, valor_investido: 11.43, current_price: 0.1764 },
  { moeda: 'CHZ', name: 'Chiliz', preco_compra: 0.20305263, quantidade: 340.73881534, valor_investido: 69.19, current_price: 0.05436 },
  { moeda: 'VET', name: 'VeChain', preco_compra: 0.15419112, quantidade: 648.8323662, valor_investido: 100.04, current_price: 0.0234 },
  { moeda: 'DCR', name: 'Decred', preco_compra: 26.00, quantidade: 0.289, valor_investido: 7.51, current_price: 19.98 },
  { moeda: 'XVS', name: 'Venus', preco_compra: 29.80, quantidade: 1.11389142, valor_investido: 33.19, current_price: 7.15 },
  { moeda: 'OGN', name: 'Origin Protocol', preco_compra: 0.99636866, quantidade: 91.54858865, valor_investido: 91.22, current_price: 0.088 },
  { moeda: 'ORDI', name: 'ORDI', preco_compra: 37.56, quantidade: 0.50252499, valor_investido: 18.88, current_price: 15.65 },
  { moeda: 'ZIL', name: 'Zilliqa', preco_compra: 0.04047757, quantidade: 436.05455076, valor_investido: 17.65, current_price: 0.01353 }
];

export const binanceSpotHolds: Hold[] = binanceRawData.map((item, index) => ({
  id: `binance-spot-${index + 1}-${item.moeda.toLowerCase()}`,
  data_hora: '2026-01-01T12:00:00Z',
  exchange: 'Binance',
  moeda: item.moeda,
  tipo: 'Compra' as const,
  preco_compra: item.preco_compra,
  quantidade: item.quantidade,
  valor_investido: item.valor_investido,
  notas: item.notas || 'Posição Spot Binance (01/01/2026)'
}));

export const binanceCoinPrices: CoinPrice[] = binanceRawData.map(item => ({
  moeda: item.moeda,
  name: item.name,
  current_price: item.current_price,
  change_24h: Number(((item.current_price - item.preco_compra) / item.preco_compra * 100).toFixed(2))
}));

export function downloadBinanceCsvFile() {
  const blob = new Blob([BINANCE_PORTFOLIO_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'importacao_portfolio_spot_2026.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const BINANCE_HOLD_ACCOUNT_ID = 'inst-binance-hold';
export const BINANCE_HOLD_ACCOUNT_NAME = 'Hold';

const binanceHoldCsv20261213Raw: Array<{
  moeda: string;
  nome: string;
  quantidade: number;
  preco_compra: number;
  valor_investido: number;
}> = [
  { moeda: 'BTC', nome: 'Bitcoin', quantidade: 0.019117475, preco_compra: 95908.86, valor_investido: 1833.54 },
  { moeda: 'ETH', nome: 'Ethereum', quantidade: 0.194024174, preco_compra: 2729.96, valor_investido: 529.68 },
  { moeda: 'SOL', nome: 'Solana', quantidade: 4.842735895, preco_compra: 77.86, valor_investido: 377.06 },
  { moeda: 'BNB', nome: 'BNB', quantidade: 0.30206126, preco_compra: 547.54, valor_investido: 165.39 },
  { moeda: 'UNI', nome: 'Uniswap', quantidade: 17.50911623, preco_compra: 14.95, valor_investido: 261.76 },
  { moeda: 'NEAR', nome: 'NEAR Protocol', quantidade: 25.15393317, preco_compra: 5.18, valor_investido: 130.3 },
  { moeda: 'ADA', nome: 'Cardano', quantidade: 474.9747812, preco_compra: 0.97877727, valor_investido: 464.89 },
  { moeda: 'AVAX', nome: 'Avalanche', quantidade: 8.11299981, preco_compra: 36.07, valor_investido: 292.64 },
  { moeda: 'LINK', nome: 'ChainLink', quantidade: 6.398545654, preco_compra: 7.22, valor_investido: 46.2 },
  { moeda: 'CAKE', nome: 'PancakeSwap', quantidade: 29.86761749, preco_compra: 15.22, valor_investido: 454.59 },
  { moeda: 'RAY', nome: 'Raydium', quantidade: 23.53746131, preco_compra: 5.25, valor_investido: 123.57 },
  { moeda: 'POL', nome: 'Polygon Ecosystem Token', quantidade: 218.4925565, preco_compra: 0.06227, valor_investido: 13.61 },
  { moeda: 'AR', nome: 'Arweave', quantidade: 6.011467175, preco_compra: 24.97, valor_investido: 150.11 },
  { moeda: 'ENA', nome: 'Ethena', quantidade: 111.8934622, preco_compra: 0.84293558, valor_investido: 94.32 },
  { moeda: 'SEI', nome: 'Sei', quantidade: 274.4845306, preco_compra: 0.58299049, valor_investido: 160.02 },
  { moeda: 'BCH', nome: 'Bitcoin Cash', quantidade: 0.04024111, preco_compra: 176.34, valor_investido: 7.1 },
  { moeda: 'TIA', nome: 'Celestia', quantidade: 30.31529636, preco_compra: 5.37, valor_investido: 162.79 },
  { moeda: 'RUNE', nome: 'THORChain', quantidade: 15.2892007, preco_compra: 3.68, valor_investido: 56.26 },
  { moeda: 'PENDLE', nome: 'Pendle', quantidade: 5.733809654, preco_compra: 6, valor_investido: 34.4 },
  { moeda: 'DOT', nome: 'Polkadot', quantidade: 9.948037931, preco_compra: 14.31, valor_investido: 142.36 },
  { moeda: 'ALGO', nome: 'Algorand', quantidade: 45.28007934, preco_compra: 0.2526, valor_investido: 11.44 },
  { moeda: 'TWT', nome: 'Trust Wallet Token', quantidade: 17.09095173, preco_compra: 1.27, valor_investido: 21.71 },
  { moeda: 'HBAR', nome: 'Hedera Hashgraph', quantidade: 65.26875622, preco_compra: 0.38, valor_investido: 24.8 },
  { moeda: '1INCH', nome: '1inch', quantidade: 60.91349061, preco_compra: 0.88845501, valor_investido: 54.12 },
  { moeda: 'GALA', nome: 'Gala', quantidade: 2513.438879, preco_compra: 0.042536, valor_investido: 106.91 },
  { moeda: 'DCR', nome: 'Decred', quantidade: 0.289, preco_compra: 26, valor_investido: 7.51 },
  { moeda: 'VET', nome: 'VeChain', quantidade: 648.8812271, preco_compra: 0.15419112, valor_investido: 100.05 },
  { moeda: 'CHZ', nome: 'Chiliz', quantidade: 341.0083308, preco_compra: 0.20305263, valor_investido: 69.24 },
  { moeda: 'XVS', nome: 'Venus', quantidade: 1.115374149, preco_compra: 29.8, valor_investido: 33.24 },
];

export const binanceHoldCsvRecords20261213: Hold[] = binanceHoldCsv20261213Raw.map((item, index) => ({
  id: `binance-hold-csv-20261213-${index + 1}-${item.moeda.toLowerCase()}`,
  data_hora: '2026-12-13T12:00:00Z',
  exchange: 'Binance',
  conta_corretora_id: BINANCE_HOLD_ACCOUNT_ID,
  conta_corretora_nome: BINANCE_HOLD_ACCOUNT_NAME,
  moeda: item.moeda,
  tipo: 'Compra' as const,
  preco_compra: item.preco_compra,
  quantidade: item.quantidade,
  valor_investido: item.valor_investido,
  notas: `Binance Hold · ${item.nome}`,
}));
