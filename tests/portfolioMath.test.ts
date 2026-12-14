import { describe, it, expect } from 'vitest';
import {
  calculateSpotSummary,
  calculatePortfolioSnapshot,
  formatMoneyValue,
} from '../src/lib/portfolioMath';
import type { Trade, Hold, CoinPrice } from '../src/types';

const mockPrices: CoinPrice[] = [
  { moeda: 'BTC', name: 'Bitcoin', current_price: 90000, change_24h: 2.5 },
  { moeda: 'ETH', name: 'Ethereum', current_price: 3000, change_24h: -1.2 },
  { moeda: 'SOL', name: 'Solana', current_price: 150, change_24h: 4.0 },
];

describe('portfolioMath', () => {
  it('calcula PnL não realizado corretamente para operações Long e Short', () => {
    const trades: Trade[] = [
      {
        id: 't-long',
        data_hora: '2026-03-01T10:00:00Z',
        exchange: 'Binance',
        moeda: 'BTC',
        preco_compra: 80000,
        quantidade: 0.5,
        taxa_corretora_usd: 10,
        stop_loss: 75000,
        alvo_1: 95000,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        status: 'Aberto',
        pnl_realizado: 0,
        tipo_operacao: 'Long',
      },
      {
        id: 't-short',
        data_hora: '2026-03-02T10:00:00Z',
        exchange: 'Bybit',
        moeda: 'ETH',
        preco_compra: 3200,
        quantidade: 2,
        taxa_corretora_usd: 5,
        stop_loss: 3500,
        alvo_1: 2800,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        status: 'Aberto',
        pnl_realizado: 0,
        tipo_operacao: 'Short',
      },
    ];

    const snap = calculatePortfolioSnapshot(trades, [], mockPrices, 'trades');
    // Long: (90000 - 80000) * 0.5 - 10 = 4990
    // Short: (3200 - 3000) * 2 - 5 = 395
    expect(snap.openPnlUsd).toBeCloseTo(4990 + 395, 6);
    // Stop risk Long: |(75000 - 80000) * 0.5 - 10| = 2510
    // Stop risk Short: |(3200 - 3500) * 2 - 5| = 605
    expect(snap.openStopRiskUsd).toBeCloseTo(2510 + 605, 6);
    expect(snap.openTradesWithoutStop).toBe(0);
  });

  it('calcula preço médio ponderado e lucro realizado em vendas parciais no Spot', () => {
    const holds: Hold[] = [
      {
        id: 'h1',
        data_hora: '2026-01-10T10:00:00Z',
        exchange: 'Binance',
        moeda: 'SOL',
        tipo: 'Compra',
        preco_compra: 100,
        quantidade: 10,
        valor_investido: 1000,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
      },
      {
        id: 'h2',
        data_hora: '2026-02-10T10:00:00Z',
        exchange: 'Binance',
        moeda: 'SOL',
        tipo: 'Compra',
        preco_compra: 200,
        quantidade: 10,
        valor_investido: 2000,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
      },
      {
        id: 'h3',
        data_hora: '2026-03-01T10:00:00Z',
        exchange: 'Binance',
        moeda: 'SOL',
        tipo: 'Venda',
        preco_compra: 180,
        quantidade: 5,
        valor_investido: 900,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
      },
    ];

    const spot = calculateSpotSummary(holds, mockPrices);
    // Preço médio antes da venda: 3000 / 20 = 150
    // Vendeu 5 a 180 (900) com custo de 5*150 (750) => realizado = +150
    // Restante: 15 SOL, custo 2250, preço atual 150 => valor 2250, não realizado = 0
    expect(spot.realizedPnlUsd).toBeCloseTo(150, 6);
    expect(spot.investedUsd).toBeCloseTo(2250, 6);
    expect(spot.currentValueUsd).toBeCloseTo(2250, 6);
    expect(spot.assets).toHaveLength(1);
    expect(spot.assets[0].netQty).toBeCloseTo(15, 6);
    expect(spot.assets[0].avgEntryPrice).toBeCloseTo(150, 6);
  });

  it('consolida escopos all, trades e hold e conta trades sem stop loss', () => {
    const trades: Trade[] = [
      {
        id: 't1',
        data_hora: '2026-03-05T10:00:00Z',
        exchange: 'Binance',
        moeda: 'BTC',
        preco_compra: 85000,
        quantidade: 0.1,
        taxa_corretora_usd: 0,
        stop_loss: null,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        status: 'Aberto',
        pnl_realizado: 0,
        tipo_operacao: 'Long',
      },
    ];
    const holds: Hold[] = [
      {
        id: 'h1',
        data_hora: '2026-03-01T10:00:00Z',
        exchange: 'Ledger',
        moeda: 'ETH',
        tipo: 'Compra',
        preco_compra: 2500,
        quantidade: 1,
        valor_investido: 2500,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
      },
    ];

    const allSnap = calculatePortfolioSnapshot(trades, holds, mockPrices, 'all');
    const tradesOnly = calculatePortfolioSnapshot(trades, holds, mockPrices, 'trades');
    const holdOnly = calculatePortfolioSnapshot(trades, holds, mockPrices, 'hold');

    expect(allSnap.openTradesWithoutStop).toBe(1);
    expect(allSnap.netWorthUsd).toBeCloseTo(tradesOnly.netWorthUsd + holdOnly.netWorthUsd, 6);
    expect(allSnap.allocations.map((a) => a.name)).toEqual(['BTC', 'ETH']);
  });

  it('formata valores monetários corretamente em USD e BRL', () => {
    const usd = formatMoneyValue(1000, 'USD', 5.5, { signed: true });
    const brl = formatMoneyValue(100, 'BRL', 5.5, { signed: false });
    expect(usd).toBe('+$1,000.00');
    expect(brl).toBe('R$ 550,00');
  });

  it('calcula PnL corretamente para posição Short ativa no Hold', () => {
    const holds: Hold[] = [
      {
        id: 'short-1',
        data_hora: '2026-10-15T14:00:00',
        exchange: 'Quantfury',
        moeda: 'ETH',
        tipo: 'Venda',
        tipo_posicao: 'Short',
        preco_compra: 3500,
        quantidade: 1,
        valor_investido: 3500,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
      },
    ];

    // Preço atual no mockPrices é 3000 -> Short de 1 ETH aberto a 3500 gera +500 não realizado
    const spot = calculateSpotSummary(holds, mockPrices);
    expect(spot.assets).toHaveLength(1);
    expect(spot.assets[0].investedUsd).toBeCloseTo(3500, 2);
    expect(spot.assets[0].currentValueUsd).toBeCloseTo(4000, 2);
    expect(spot.assets[0].unrealizedPnlUsd).toBeCloseTo(500, 2);
  });

  it('mantém ciclos independentes para contas distintas na mesma instituição', () => {
    const holds: Hold[] = [
      {
        id: 'acc1-long',
        data_hora: '2026-05-01T10:00:00',
        exchange: 'Quantfury',
        conta_corretora_id: 'acc-1',
        conta_corretora_nome: 'Conta Long',
        moeda: 'ETH',
        tipo: 'Compra',
        tipo_posicao: 'Long',
        preco_compra: 2500,
        quantidade: 1,
        valor_investido: 2500,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
      },
      {
        id: 'acc2-short',
        data_hora: '2026-05-02T10:00:00',
        exchange: 'Quantfury',
        conta_corretora_id: 'acc-2',
        conta_corretora_nome: 'Conta Hedge',
        moeda: 'ETH',
        tipo: 'Venda',
        tipo_posicao: 'Short',
        preco_compra: 3500,
        quantidade: 1,
        valor_investido: 3500,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
      },
    ];

    // Conta 1 (Long @ 2500, atual 3000): investido 2500, atual 3000, PnL +500
    // Conta 2 (Short @ 3500, atual 3000): investido 3500, atual 4000, PnL +500
    const spot = calculateSpotSummary(holds, mockPrices);
    expect(spot.investedUsd).toBeCloseTo(6000, 2);
    expect(spot.currentValueUsd).toBeCloseTo(7000, 2);
    expect(spot.unrealizedPnlUsd).toBeCloseTo(1000, 2);
  });

  it('multiplica PnL não realizado e risco de stop pela alavancagem mantendo margem como custo', () => {
    const trades: Trade[] = [
      {
        id: 't-lev-long',
        data_hora: '2026-06-01T10:00:00Z',
        exchange: 'MEXC',
        moeda: 'SOL',
        preco_compra: 100, // mock SOL = 150 (+50%)
        quantidade: 1, // margem = $100
        alavancagem: 10, // exposição = $1000
        taxa_corretora_usd: 2,
        stop_loss: 95,
        alvo_1: 200,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        status: 'Aberto',
        pnl_realizado: 0,
        tipo_operacao: 'Long',
      },
      {
        id: 't-lev-short',
        data_hora: '2026-06-02T10:00:00Z',
        exchange: 'MEXC',
        moeda: 'ETH',
        preco_compra: 3100, // mock ETH = 3000 (+100 delta)
        quantidade: 0.5, // margem = $1550
        alavancagem: 5, // exposição = $7750
        taxa_corretora_usd: 5,
        stop_loss: 3200,
        alvo_1: 2800,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        status: 'Aberto',
        pnl_realizado: 0,
        tipo_operacao: 'Short',
      },
    ];

    const snap = calculatePortfolioSnapshot(trades, [], mockPrices, 'trades');
    // Long 10x: (150 - 100) * 1 * 10 - 2 = +498
    // Short 5x: (3100 - 3000) * 0.5 * 5 - 5 = +245
    expect(snap.openPnlUsd).toBeCloseTo(498 + 245, 6);
    // Invested margin cost stays unleveraged: (100 + 2) + (1550 + 5) = 1657
    expect(snap.tradesInvestedUsd).toBeCloseTo(1657, 6);
    // Stop risk Long 10x: |(95 - 100) * 1 * 10 - 2| = 52
    // Stop risk Short 5x: |(3100 - 3200) * 0.5 * 5 - 5| = 255
    expect(snap.openStopRiskUsd).toBeCloseTo(52 + 255, 6);
  });
});
