import { Hold, CoinPrice } from '../types';

export const BITGET_PORTFOLIO_CSV_CONTENT = `data_hora,exchange,moeda,tipo,preco_compra,quantidade,valor_investido,alvo_1,alvo_2,alvo_3,notas
2026-01-01T12:00:00Z,Bitget,BTC,Compra,96713.7,0.01056914,1022.18,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,LINK,Compra,11.947,51.60451116,616.52,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,USDT,Compra,1.00,285.59549878,285.60,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,SOL,Compra,103.64,1.62978317,168.91,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,ETH,Compra,3075.56,0.06611208,203.33,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,BGB,Compra,1.8597,57.76968397,107.43,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,AERO,Compra,0.8332,51.48695123,42.90,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,PENDLE,Compra,2.018,19.61153496,39.58,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,DOT,Compra,1.0989,14.69957219,16.15,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,ADA,Compra,0.217047,21.97682799,4.77,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,POL,Compra,0.090855,45.01681825,4.09,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,ORDI,Compra,82.655,0.997,82.41,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,FET,Compra,0.18862,18.07868118,3.41,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,INJ,Compra,8.18105,0.40703824,3.33,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,GMX,Compra,43.08,0.38,16.37,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,CAKE,Compra,4.273,1.2692,5.42,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,LUNC,Compra,0.00004633,56544.84155496,2.62,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,ARB,Compra,2.04046,13.003278,26.53,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,KNC,Compra,0.8379,19.7474,16.55,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,IMX,Compra,2.8732,14.7299,42.32,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,ETC,Compra,7.649818,0.23529973,1.80,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,LDO,Compra,0.377746,3.9974,1.51,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,APE,Compra,1.8902,9.9973,18.90,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,GRAM,Compra,1.34085,0.99190812,1.33,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,DOGS,Compra,0.0000376,32183.87123936,1.21,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,MINA,Compra,0.98346,13.97,13.74,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,AXS,Compra,9.579,0.9991,9.57,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,KSM,Compra,56.211,0.199,11.19,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,ENJ,Compra,0.36815,29.8,10.97,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,OP,Compra,4.751,4.99,23.71,,,,"Posição Spot Bitget"
2026-01-01T12:00:00Z,Bitget,VELO,Compra,0.004068,66.37049856,0.27,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,MANA,Compra,0.083036,3.2516,0.27,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,DYDX,Compra,0.109962,2.0007,0.22,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,ZORA,Compra,0.00611,19.63929125,0.12,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,US,Compra,0.00569,15.8175,0.09,,,,"Posição Spot Bitget (Custo estimado por saldo)"
2026-01-01T12:00:00Z,Bitget,DATA,Compra,0.16338,0.42844967,0.07,,,,"Posição Spot Bitget (Custo estimado por saldo)"`;

export interface BitgetRawItem {
  moeda: string;
  name: string;
  preco_compra: number;
  quantidade: number;
  valor_investido: number;
  current_price: number;
  notas?: string;
}

export const bitgetRawData: BitgetRawItem[] = [
  { moeda: 'BTC', name: 'Bitcoin', preco_compra: 96713.7, quantidade: 0.01056914, valor_investido: 1022.18, current_price: 81349.97, notas: 'Posição Spot Bitget' },
  { moeda: 'LINK', name: 'Chainlink', preco_compra: 11.947, quantidade: 51.60451116, valor_investido: 616.52, current_price: 11.848, notas: 'Posição Spot Bitget' },
  { moeda: 'USDT', name: 'Tether USD', preco_compra: 1.00, quantidade: 285.59549878, valor_investido: 285.60, current_price: 0.9987, notas: 'Posição Spot Bitget' },
  { moeda: 'SOL', name: 'Solana', preco_compra: 103.64, quantidade: 1.62978317, valor_investido: 168.91, current_price: 102.58, notas: 'Posição Spot Bitget' },
  { moeda: 'ETH', name: 'Ethereum', preco_compra: 3075.56, quantidade: 0.06611208, valor_investido: 203.33, current_price: 2389.91, notas: 'Posição Spot Bitget' },
  { moeda: 'BGB', name: 'Bitget Token', preco_compra: 1.8597, quantidade: 57.76968397, valor_investido: 107.43, current_price: 1.8658, notas: 'Posição Spot Bitget' },
  { moeda: 'AERO', name: 'Aerodrome Finance', preco_compra: 0.8332, quantidade: 51.48695123, valor_investido: 42.90, current_price: 0.8223, notas: 'Posição Spot Bitget' },
  { moeda: 'PENDLE', name: 'Pendle', preco_compra: 2.018, quantidade: 19.61153496, valor_investido: 39.58, current_price: 1.9942, notas: 'Posição Spot Bitget' },
  { moeda: 'DOT', name: 'Polkadot', preco_compra: 1.0989, quantidade: 14.69957219, valor_investido: 16.15, current_price: 1.0878, notas: 'Posição Spot Bitget' },
  { moeda: 'ADA', name: 'Cardano', preco_compra: 0.217047, quantidade: 21.97682799, valor_investido: 4.77, current_price: 0.217047, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'POL', name: 'Polygon Ecosystem Token', preco_compra: 0.090855, quantidade: 45.01681825, valor_investido: 4.09, current_price: 0.090855, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'ORDI', name: 'ORDI', preco_compra: 82.655, quantidade: 0.997, valor_investido: 82.41, current_price: 3.671, notas: 'Posição Spot Bitget' },
  { moeda: 'FET', name: 'Artificial Superintelligence Alliance', preco_compra: 0.18862, quantidade: 18.07868118, valor_investido: 3.41, current_price: 0.18862, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'INJ', name: 'Injective', preco_compra: 8.18105, quantidade: 0.40703824, valor_investido: 3.33, current_price: 8.18105, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'GMX', name: 'GMX', preco_compra: 43.08, quantidade: 0.38, valor_investido: 16.37, current_price: 8.3947, notas: 'Posição Spot Bitget' },
  { moeda: 'CAKE', name: 'PancakeSwap', preco_compra: 4.273, quantidade: 1.2692, valor_investido: 5.42, current_price: 2.1667, notas: 'Posição Spot Bitget' },
  { moeda: 'LUNC', name: 'Terra Classic', preco_compra: 0.00004633, quantidade: 56544.84155496, valor_investido: 2.62, current_price: 0.00004633, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'ARB', name: 'Arbitrum', preco_compra: 2.04046, quantidade: 13.003278, valor_investido: 26.53, current_price: 0.18072, notas: 'Posição Spot Bitget' },
  { moeda: 'KNC', name: 'Kyber Network Crystal', preco_compra: 0.8379, quantidade: 19.7474, valor_investido: 16.55, current_price: 0.11849, notas: 'Posição Spot Bitget' },
  { moeda: 'IMX', name: 'Immutable', preco_compra: 2.8732, quantidade: 14.7299, valor_investido: 42.32, current_price: 0.15343, notas: 'Posição Spot Bitget' },
  { moeda: 'ETC', name: 'Ethereum Classic', preco_compra: 7.649818, quantidade: 0.23529973, valor_investido: 1.80, current_price: 7.649818, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'LDO', name: 'Lido DAO', preco_compra: 0.377746, quantidade: 3.9974, valor_investido: 1.51, current_price: 0.377746, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'APE', name: 'ApeCoin', preco_compra: 1.8902, quantidade: 9.9973, valor_investido: 18.90, current_price: 0.13904, notas: 'Posição Spot Bitget' },
  { moeda: 'GRAM', name: 'Gram', preco_compra: 1.34085, quantidade: 0.99190812, valor_investido: 1.33, current_price: 1.34085, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'DOGS', name: 'DOGS', preco_compra: 0.0000376, quantidade: 32183.87123936, valor_investido: 1.21, current_price: 0.0000376, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'MINA', name: 'Mina', preco_compra: 0.98346, quantidade: 13.97, valor_investido: 13.74, current_price: 0.07158, notas: 'Posição Spot Bitget' },
  { moeda: 'AXS', name: 'Axie Infinity', preco_compra: 9.579, quantidade: 0.9991, valor_investido: 9.57, current_price: 1.0009, notas: 'Posição Spot Bitget' },
  { moeda: 'KSM', name: 'Kusama', preco_compra: 56.211, quantidade: 0.199, valor_investido: 11.19, current_price: 4.1708, notas: 'Posição Spot Bitget' },
  { moeda: 'ENJ', name: 'Enjin Coin', preco_compra: 0.36815, quantidade: 29.8, valor_investido: 10.97, current_price: 0.02751, notas: 'Posição Spot Bitget' },
  { moeda: 'OP', name: 'Optimism', preco_compra: 4.751, quantidade: 4.99, valor_investido: 23.71, current_price: 0.12425, notas: 'Posição Spot Bitget' },
  { moeda: 'VELO', name: 'Velodrome Finance', preco_compra: 0.004068, quantidade: 66.37049856, valor_investido: 0.27, current_price: 0.004068, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'MANA', name: 'Decentraland', preco_compra: 0.083036, quantidade: 3.2516, valor_investido: 0.27, current_price: 0.083036, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'DYDX', name: 'dYdX', preco_compra: 0.109962, quantidade: 2.0007, valor_investido: 0.22, current_price: 0.109962, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'ZORA', name: 'Zora', preco_compra: 0.00611, quantidade: 19.63929125, valor_investido: 0.12, current_price: 0.00611, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'US', name: 'Universal Store of Value', preco_compra: 0.00569, quantidade: 15.8175, valor_investido: 0.09, current_price: 0.00569, notas: 'Posição Spot Bitget (Custo estimado por saldo)' },
  { moeda: 'DATA', name: 'Streamr', preco_compra: 0.16338, quantidade: 0.42844967, valor_investido: 0.07, current_price: 0.16338, notas: 'Posição Spot Bitget (Custo estimado por saldo)' }
];

export const bitgetSpotHolds: Hold[] = bitgetRawData.map((item, index) => ({
  id: `bitget-spot-${index + 1}-${item.moeda.toLowerCase()}`,
  data_hora: '2026-01-01T12:00:00Z',
  exchange: 'Bitget',
  moeda: item.moeda,
  tipo: 'Compra' as const,
  preco_compra: item.preco_compra,
  quantidade: item.quantidade,
  valor_investido: item.valor_investido,
  notas: item.notas || 'Posição Spot Bitget (01/01/2026)'
}));

export const bitgetCoinPrices: CoinPrice[] = bitgetRawData.map(item => ({
  moeda: item.moeda,
  name: item.name,
  current_price: item.current_price,
  change_24h: Number(((item.current_price - item.preco_compra) / item.preco_compra * 100).toFixed(2))
}));

export function downloadBitgetCsvFile() {
  const blob = new Blob([BITGET_PORTFOLIO_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'importacao_portfolio_bitget_2026.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const BITGET_PRINCIPAL_ACCOUNT_ID = 'inst-bitget-default';
export const BITGET_PRINCIPAL_ACCOUNT_NAME = 'Conta Principal';

const bitgetHoldPrincipal20261215Raw: Array<{
  moeda: string;
  quantidade: number;
  disponivel: number;
  preco_compra: number;
}> = [
  { moeda: 'BTC', quantidade: 0.01136193, disponivel: 0.01136193, preco_compra: 45268.37 },
  { moeda: 'LINK', quantidade: 51.62905479, disponivel: 51.62905479, preco_compra: 7.08 },
  { moeda: 'SOL', quantidade: 1.63605844, disponivel: 1.63605844, preco_compra: 56.02 },
  { moeda: 'BGB', quantidade: 57.70709717, disponivel: 57.70709717, preco_compra: 1.2091 },
  { moeda: 'USDT', quantidade: 51.68566989, disponivel: 51.68566989, preco_compra: 1 },
  { moeda: 'PENDLE', quantidade: 19.64197424, disponivel: 19.64197424, preco_compra: 0.864 },
  { moeda: 'AERO', quantidade: 51.78389292, disponivel: 51.78389292, preco_compra: 0.3249 },
  { moeda: 'DOT', quantidade: 14.73647031, disponivel: 12.73417031, preco_compra: 0.5399 },
  { moeda: 'ETH', quantidade: 0.00276684, disponivel: 0.00016684, preco_compra: 2996.56 },
  { moeda: 'ADA', quantidade: 21.97682799, disponivel: 21.97682799, preco_compra: 0 },
  { moeda: 'POL', quantidade: 45.01681825, disponivel: 27.93681825, preco_compra: 0 },
  { moeda: 'GMX', quantidade: 0.38, disponivel: 0, preco_compra: 43.08 },
  { moeda: 'LUNC', quantidade: 56544.84, disponivel: 56544.84, preco_compra: 0 },
  { moeda: 'ORDI', quantidade: 0.997, disponivel: 0, preco_compra: 82.655 },
  { moeda: 'INJ', quantidade: 0.40703824, disponivel: 0.40703824, preco_compra: 0 },
  { moeda: 'CAKE', quantidade: 1.2692, disponivel: 0, preco_compra: 4.273 },
  { moeda: 'KNC', quantidade: 19.7474, disponivel: 0, preco_compra: 0.8379 },
  { moeda: 'FET', quantidade: 18.07868118, disponivel: 18.07868118, preco_compra: 0 },
  { moeda: 'ARB', quantidade: 13.003278, disponivel: 0.023278, preco_compra: 2.04046 },
  { moeda: 'ETC', quantidade: 0.23566087, disponivel: 0.23566087, preco_compra: 0 },
  { moeda: 'IMX', quantidade: 14.7299, disponivel: 4.7619, preco_compra: 2.8732 },
  { moeda: 'LDO', quantidade: 3.9974, disponivel: 0, preco_compra: 0 },
  { moeda: 'GRAM', quantidade: 0.99190812, disponivel: 0.99190812, preco_compra: 0 },
  { moeda: 'DOGS', quantidade: 32183.87, disponivel: 32183.87, preco_compra: 0 },
  { moeda: 'AXS', quantidade: 0.9991, disponivel: 0, preco_compra: 9.579 },
  { moeda: 'MINA', quantidade: 13.97, disponivel: 0, preco_compra: 0.98346 },
  { moeda: 'ENJ', quantidade: 29.8, disponivel: 0, preco_compra: 0.36815 },
];

export const bitgetHoldPrincipalRecords20261215: Hold[] = bitgetHoldPrincipal20261215Raw.map((item, index) => {
  const invested = item.preco_compra > 0 ? Number((item.quantidade * item.preco_compra).toFixed(2)) : 0;
  const locked = Math.max(0, Number((item.quantidade - item.disponivel).toFixed(8)));
  const notesParts = ['BitGet Hold · Conta Principal'];
  if (locked > 1e-8) {
    notesParts.push(`Disp: ${item.disponivel}`);
  }
  if (item.preco_compra === 0) {
    notesParts.push('Custo não informado');
  }
  return {
    id: `bitget-hold-principal-v2-20261215-${index + 1}-${item.moeda.toLowerCase()}`,
    data_hora: '2026-12-15T12:00:00Z',
    exchange: 'BitGet',
    conta_corretora_id: BITGET_PRINCIPAL_ACCOUNT_ID,
    conta_corretora_nome: BITGET_PRINCIPAL_ACCOUNT_NAME,
    moeda: item.moeda,
    tipo: 'Compra' as const,
    tipo_posicao: 'Long' as const,
    preco_compra: item.preco_compra,
    quantidade: item.quantidade,
    valor_investido: invested,
    ordem_sequencia: index + 1,
    notas: notesParts.join(' · '),
  };
});

