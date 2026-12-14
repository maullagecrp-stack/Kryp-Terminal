import { describe, it, expect } from 'vitest';
import { CoinPrice, Instituicao, Trade } from '../src/types';
import {
  applyTradeExit,
  collectTradeAlertTriggers,
  findMatchingOpenTrade,
  getRemainingTradeFee,
  mergeOpenTradePosition,
  mergeTradeLevelOptionB,
  mergeTradeTargetClosePercents,
  parseTradeEntryHistory,
  parseTradeExitHistory,
  parseTradeTargetClosePercents,
  parseNotasObject,
  parseTradeDiaryFields,
  updateTradeDiaryNotas,
  consolidateOpenTrades,
  rebalanceTargetClosePercentsAfterPartialExit,
} from '../src/lib/tradeMerge';

const institutions: Instituicao[] = [
  {
    id: 'inst-binance',
    nome: 'Binance',
    tipo: 'CEX',
    cor_hex: '#f59e0b',
    created_at: '2026-01-01T00:00:00Z',
    contas: [
      {
        id: 'acc-main',
        nome_conta: 'Conta Principal',
        is_padrao: true,
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'acc-fut',
        nome_conta: 'Futuros',
        is_padrao: false,
        created_at: '2026-01-01T00:00:00Z',
      },
    ],
  },
];

function makeOpenTrade(overrides: Partial<Trade> = {}): Trade {
  return {
    id: 'trade-1',
    data_hora: '2026-05-01T10:00',
    exchange: 'Binance',
    conta_corretora_id: 'acc-main',
    conta_corretora_nome: 'Conta Principal',
    moeda: 'BTC',
    preco_compra: 60000,
    quantidade: 1,
    taxa_corretora_usd: 10,
    stop_loss: 54000,
    alvo_1: 66000,
    alvo_2: 72000,
    alvo_3: null,
    alvo_4: null,
    alvo_5: null,
    alvo_6: null,
    status: 'Aberto',
    pnl_realizado: 0,
    tipo_operacao: 'Long',
    estrategia: 'Price Action',
    notas: JSON.stringify({ gatilhoEntrada: 'Rompimento', analiseContexto: 'Suporte H4' }),
    alavancagem: 10,
    ...overrides,
  };
}

describe('tradeMerge', () => {
  it('matches only open trades with same asset, exchange, account, and direction', () => {
    const trades: Trade[] = [
      makeOpenTrade({ id: 'closed', status: 'Fechado_Gain' }),
      makeOpenTrade({ id: 'short-diff', tipo_operacao: 'Short' }),
      makeOpenTrade({ id: 'acc-diff', conta_corretora_id: 'acc-fut', conta_corretora_nome: 'Futuros' }),
      makeOpenTrade({ id: 'ex-diff', exchange: 'Bybit' }),
      makeOpenTrade({ id: 'match-1' }),
    ];

    const match = findMatchingOpenTrade(
      trades,
      {
        moeda: 'btc',
        exchange: 'binance',
        conta_corretora_id: 'acc-main',
        conta_corretora_nome: 'Conta Principal',
        tipo_operacao: 'Long',
      },
      institutions
    );

    expect(match?.id).toBe('match-1');

    const noMatchShort = findMatchingOpenTrade(
      trades.filter((t) => t.id === 'match-1'),
      {
        moeda: 'BTC',
        exchange: 'Binance',
        conta_corretora_id: 'acc-main',
        tipo_operacao: 'Short',
      },
      institutions
    );
    expect(noMatchShort).toBeNull();
  });

  it('merges position with weighted average price, sums quantities/fees, and locks leverage from first trade', () => {
    const existing = makeOpenTrade({
      preco_compra: 60000,
      quantidade: 1,
      taxa_corretora_usd: 10,
      alavancagem: 10,
    });

    const merged = mergeOpenTradePosition(
      existing,
      {
        data_hora: '2026-05-01T14:00',
        exchange: 'Binance',
        conta_corretora_id: 'acc-main',
        conta_corretora_nome: 'Conta Principal',
        moeda: 'BTC',
        preco_compra: 62000,
        quantidade: 1,
        taxa_corretora_usd: 12,
        stop_loss: 56000,
        alvo_1: 68000,
        alvo_2: null,
        alvo_3: 75000,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        tipo_operacao: 'Long',
        alavancagem: 5, // incoming attempts different leverage, must stay 10
      },
      institutions
    );

    expect(merged.alavancagem).toBe(10);
    expect(merged.quantidade).toBe(2);
    expect(merged.preco_compra).toBeCloseTo(61000, 6);
    expect(merged.taxa_corretora_usd).toBe(22);

    // Both present -> weighted average
    expect(merged.stop_loss).toBeCloseTo(55000, 6);
    expect(merged.alvo_1).toBeCloseTo(67000, 6);
    // Existing only (72000 at 60000 = +20%) -> scaled to 61000 * 1.2 = 73200
    expect(merged.alvo_2).toBeCloseTo(73200, 6);
    // Incoming only -> adopted
    expect(merged.alvo_3).toBe(75000);
    expect(merged.alvo_4).toBeNull();
  });

  it('applies Opção B proportional scaling accurately for Short positions when new stops/targets are omitted', () => {
    // Old entry 100, SL 110 (+10%), Alvo 1 90 (-10%); new avg 110 => SL 121 (+10%), Alvo 1 99 (-10%)
    const scaledSl = mergeTradeLevelOptionB(110, null, 1, 1, 100, 110);
    const scaledTp = mergeTradeLevelOptionB(90, 0, 1, 1, 100, 110);

    expect(scaledSl).toBeCloseTo(121, 6);
    expect(scaledTp).toBeCloseTo(99, 6);
  });

  it('preserves active quantidade_restante when scaling into a partially closed open position', () => {
    const existing = makeOpenTrade({
      preco_compra: 100,
      quantidade: 4,
      quantidade_restante: 2, // 2 already closed earlier
    });

    const merged = mergeOpenTradePosition(
      existing,
      {
        data_hora: '2026-05-02T10:00',
        exchange: 'Binance',
        conta_corretora_id: 'acc-main',
        moeda: 'BTC',
        preco_compra: 130,
        quantidade: 1,
        taxa_corretora_usd: 2,
        stop_loss: null,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        tipo_operacao: 'Long',
      },
      institutions
    );

    expect(merged.quantidade_restante).toBe(3); // 2 + 1 open
    expect(merged.quantidade).toBe(5); // 4 + 1 historical
    expect(merged.preco_compra).toBeCloseTo((100 * 2 + 130 * 1) / 3, 6);
  });

  it('accumulates entradasHistorico across 3 consecutive entries and preserves diary context', () => {
    const first = makeOpenTrade({
      preco_compra: 10,
      quantidade: 10,
      notas: 'Entrada inicial manual',
    });

    const second = mergeOpenTradePosition(
      first,
      {
        data_hora: '2026-05-01T12:00',
        exchange: 'Binance',
        conta_corretora_id: 'acc-main',
        moeda: 'BTC',
        preco_compra: 20,
        quantidade: 10,
        taxa_corretora_usd: 1,
        stop_loss: null,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        tipo_operacao: 'Long',
        notas: JSON.stringify({ analiseContexto: 'Reforço no pullback' }),
      },
      institutions
    );

    const third = mergeOpenTradePosition(
      second,
      {
        data_hora: '2026-05-01T15:00',
        exchange: 'Binance',
        conta_corretora_id: 'acc-main',
        moeda: 'BTC',
        preco_compra: 30,
        quantidade: 10,
        taxa_corretora_usd: 1,
        stop_loss: null,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        tipo_operacao: 'Long',
      },
      institutions
    );

    const history = parseTradeEntryHistory(third.notas);
    expect(history).toHaveLength(3);
    expect(history.map((h) => h.preco)).toEqual([10, 20, 30]);
    expect(third.quantidade).toBe(30);
    expect(third.preco_compra).toBeCloseTo(20, 6);

    const diary = parseNotasObject(third.notas);
    expect(diary.analiseContexto).toContain('Entrada inicial manual');
    expect(diary.analiseContexto).toContain('Reforço no pullback');
  });

  it('consolidates pre-existing duplicate open trades chronologically including legacy/stale account IDs', () => {
    const newerBtc = makeOpenTrade({
      id: 'btc-new',
      data_hora: '2026-12-02T10:00',
      exchange: 'Mexc',
      conta_corretora_id: 'inst-mexc-default',
      conta_corretora_nome: 'Conta Principal',
      moeda: 'BTC',
      preco_compra: 60094,
      quantidade: 5 / 60094,
      stop_loss: 59513,
      alvo_1: 62356,
      alvo_2: null,
      alavancagem: 5, // later trade had different lev, must preserve older 10x
    });
    const otherSui = makeOpenTrade({
      id: 'sui-1',
      data_hora: '2026-12-01T12:00',
      exchange: 'Mexc',
      conta_corretora_id: 'inst-mexc-default',
      conta_corretora_nome: 'Conta Principal',
      moeda: 'SUI',
      preco_compra: 0.6799,
      quantidade: 350 / 0.6799,
      tipo_operacao: 'Short',
      alavancagem: 5,
    });
    const olderBtc = makeOpenTrade({
      id: 'btc-old',
      data_hora: '2026-12-01T09:00',
      exchange: 'MEXC',
      conta_corretora_id: 'stale-legacy-id',
      conta_corretora_nome: 'Conta Principal',
      moeda: 'BTC',
      preco_compra: 61010,
      quantidade: 15 / 61010,
      stop_loss: 59000,
      alvo_1: 61500,
      alvo_2: 62000,
      alavancagem: 10,
    });

    const result = consolidateOpenTrades([newerBtc, otherSui, olderBtc], institutions);
    expect(result.mergedCount).toBe(1);
    expect(result.trades).toHaveLength(2);

    const mergedBtc = result.trades.find((t) => t.moeda === 'BTC')!;
    expect(mergedBtc.id).toBe('btc-old');
    expect(mergedBtc.alavancagem).toBe(10);
    const expectedQty = 15 / 61010 + 5 / 60094;
    expect(mergedBtc.quantidade).toBeCloseTo(expectedQty, 8);
    expect(mergedBtc.preco_compra).toBeCloseTo(20 / expectedQty, 2);
    expect(parseTradeEntryHistory(mergedBtc.notas)).toHaveLength(2);

    // Idempotent second pass
    const secondPass = consolidateOpenTrades(result.trades, institutions);
    expect(secondPass.mergedCount).toBe(0);
    expect(secondPass.trades).toBe(result.trades);
  });

  it('parses, preserves, and merges target close percentages (alvosFechamentoPct) across consolidated entries', () => {
    const emptyPcts = parseTradeTargetClosePercents('nota texto simples');
    expect(emptyPcts).toEqual([null, null, null, null, null, null]);

    const firstNotas = JSON.stringify({
      alvosFechamentoPct: [50, 20, 10, 10, 5, 5],
    });
    expect(parseTradeTargetClosePercents(firstNotas)).toEqual([50, 20, 10, 10, 5, 5]);

    const firstTrade = makeOpenTrade({
      quantidade: 1,
      notas: firstNotas,
    });

    // Second entry omits close percentages -> must keep existing allocation plan
    const mergedPreserve = mergeOpenTradePosition(
      firstTrade,
      {
        data_hora: '2026-05-02T10:00',
        exchange: 'Binance',
        conta_corretora_id: 'acc-main',
        moeda: 'BTC',
        preco_compra: 62000,
        quantidade: 1,
        taxa_corretora_usd: 5,
        stop_loss: null,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        alvo_4: null,
        alvo_5: null,
        alvo_6: null,
        tipo_operacao: 'Long',
      },
      institutions
    );
    expect(parseTradeTargetClosePercents(mergedPreserve.notas)).toEqual([50, 20, 10, 10, 5, 5]);

    // Weighted merge when both entries define close percentages
    const weighted = mergeTradeTargetClosePercents(
      JSON.stringify({ alvosFechamentoPct: [50, 50, null, null, null, null] }),
      JSON.stringify({ alvosFechamentoPct: [30, 70, null, null, null, null] }),
      1,
      1
    );
    expect(weighted).toEqual([40, 60, null, null, null, null]);
  });

  it('closes 100% of position in Mode 1 (TOTAL) even at an intermediate target while keeping history', () => {
    const trade = makeOpenTrade({
      preco_compra: 100,
      quantidade: 2,
      taxa_corretora_usd: 4,
      alavancagem: 5,
      alvo_1: 110,
      alvo_2: 120,
      notas: JSON.stringify({ alvosFechamentoPct: [50, 50, null, null, null, null] }),
    });

    const res = applyTradeExit(trade, {
      mode: 'TOTAL',
      exitPrice: 110,
      exitDate: '2026-05-05T10:00',
      exitQty: 2,
      hitTargetIndex: 0,
    });

    expect(res.isFullClose).toBe(true);
    expect(res.newRemaining).toBe(0);
    // Gross = (110 - 100) * 2 * 5 = 100, Fee = 4 => Net = 96
    expect(res.exitPnl).toBeCloseTo(96, 6);
    expect(res.updatedTrade.status).toBe('Fechado_Gain');
    expect(res.updatedTrade.quantidade_restante).toBe(0);
    expect(res.updatedTrade.preco_saida).toBe(110);
    expect(getRemainingTradeFee(res.updatedTrade)).toBe(0);
    expect(parseTradeExitHistory(res.updatedTrade.notas)).toHaveLength(1);
  });

  it('performs Mode 2 partial close with kept entry price, Stop Loss rebalancing, proportional fee, and target % renormalization', () => {
    const trade = makeOpenTrade({
      preco_compra: 100,
      quantidade: 10,
      taxa_corretora_usd: 20,
      stop_loss: 90,
      alvo_1: 110,
      alvo_2: 120,
      alvo_3: 130,
      alavancagem: 2,
      notas: JSON.stringify({ alvosFechamentoPct: [50, 30, 20, null, null, null] }),
    });

    // Partial close of 50% (5 units) at Alvo 1 ($110), moving SL to Breakeven ($100)
    const step1 = applyTradeExit(trade, {
      mode: 'PARCIAL',
      exitPrice: 110,
      exitDate: '2026-05-05T10:00',
      exitQty: 5,
      newStopLoss: 100,
      rebalanceRemainingTargets: true,
      hitTargetIndex: 0,
    });

    expect(step1.isFullClose).toBe(false);
    expect(step1.newRemaining).toBe(5);
    expect(step1.updatedTrade.status).toBe('Aberto');
    // Entry price MUST remain unchanged
    expect(step1.updatedTrade.preco_compra).toBe(100);
    expect(step1.updatedTrade.quantidade).toBe(10);
    expect(step1.updatedTrade.quantidade_restante).toBe(5);
    expect(step1.updatedTrade.stop_loss).toBe(100);
    // Proportional fee: 20 * (5/10) = 10; Gross = (110-100)*5*2 = 100 => Net = 90
    expect(step1.taxaProporcional).toBe(10);
    expect(step1.exitPnl).toBe(90);
    expect(step1.updatedTrade.pnl_realizado).toBe(90);
    // Historical broker fee intact; remaining fee is 10
    expect(step1.updatedTrade.taxa_corretora_usd).toBe(20);
    expect(getRemainingTradeFee(step1.updatedTrade)).toBe(10);
    // Rebalanced target %: Alvo 1 cleared, Alvo 2 (30/50 = 60%), Alvo 3 (20/50 = 40%)
    expect(parseTradeTargetClosePercents(step1.updatedTrade.notas)).toEqual([
      null,
      60,
      40,
      null,
      null,
      null,
    ]);

    // Final close of remaining 5 units at Alvo 3 ($130)
    const step2 = applyTradeExit(step1.updatedTrade, {
      mode: 'TOTAL',
      exitPrice: 130,
      exitDate: '2026-05-06T12:00',
      exitQty: 5,
      hitTargetIndex: 2,
    });

    expect(step2.isFullClose).toBe(true);
    expect(step2.newRemaining).toBe(0);
    expect(step2.taxaProporcional).toBe(10);
    // Gross = (130-100)*5*2 = 300, Fee = 10 => Net = 290; Total Realized = 90 + 290 = 380
    expect(step2.exitPnl).toBe(290);
    expect(step2.updatedTrade.pnl_realizado).toBe(380);
    expect(step2.updatedTrade.status).toBe('Fechado_Gain');
    expect(parseTradeExitHistory(step2.updatedTrade.notas)).toHaveLength(2);
  });

  it('rebalances remaining target close percents cleanly via helper', () => {
    const trade = makeOpenTrade({
      alvo_1: 110,
      alvo_2: 120,
      alvo_3: 130,
      alvo_4: null,
      notas: JSON.stringify({ alvosFechamentoPct: [40, 30, 30, null, null, null] }),
    });

    expect(rebalanceTargetClosePercentsAfterPartialExit(trade, 0)).toEqual([
      null,
      50,
      50,
      null,
      null,
      null,
    ]);
  });

  it('collects multiple open trade alert triggers without mutating or auto-closing trades', () => {
    const trades: Trade[] = [
      makeOpenTrade({ id: 't-target', moeda: 'BTC', stop_loss: 54000, alvo_1: 65000, alvo_2: 70000 }),
      makeOpenTrade({ id: 't-stop', moeda: 'ETH', preco_compra: 3000, stop_loss: 2800, alvo_1: 3500, alvo_2: null }),
      makeOpenTrade({ id: 't-closed', moeda: 'SOL', status: 'Fechado_Gain', alvo_1: 100 }),
    ];

    const prices: CoinPrice[] = [
      { moeda: 'BTC', name: 'Bitcoin', current_price: 66000, change_24h: 2.5 },
      { moeda: 'ETH', name: 'Ethereum', current_price: 2750, change_24h: -3.1 },
      { moeda: 'SOL', name: 'Solana', current_price: 200, change_24h: 4.0 },
    ];

    const triggers = collectTradeAlertTriggers(trades, prices);
    expect(triggers).toHaveLength(2);
    expect(triggers[0]).toMatchObject({
      tradeId: 't-target',
      triggerType: 'target',
      triggerPrice: 65000,
      targetLevel: 1,
      isTerminalTarget: false,
    });
    expect(triggers[1]).toMatchObject({
      tradeId: 't-stop',
      triggerType: 'stop_loss',
      triggerPrice: 2800,
    });
    // Must never auto-close open trades
    expect(trades[0].status).toBe('Aberto');
    expect(trades[1].status).toBe('Aberto');
  });

  it('parses diary fields from JSON and legacy plain-text/boolean formats', () => {
    const plain = parseTradeDiaryFields('Entrada por rompimento limpo no H1');
    expect(plain.analiseContexto).toBe('Entrada por rompimento limpo no H1');
    expect(plain.notaTrade).toBe(0);
    expect(plain.acertouSetup).toBeNull();

    const legacyJson = JSON.stringify({
      gatilhoEntrada: 'Reteste EMA20',
      acertouSetup: 'Sim',
      seguiuPlano: true,
      erroOperacional: 'Não',
      notaTrade: 4.4,
      emocaoTrade: 'CALMO',
      disciplinaTrade: 'SEGUIU',
      licaoAprendida: 'Aguardar fechamento do candle',
      intencaoTrade: 'SWING_TRADE',
    });

    const parsed = parseTradeDiaryFields(legacyJson);
    expect(parsed).toEqual({
      gatilhoEntrada: 'Reteste EMA20',
      analiseContexto: '',
      acertouSetup: 'SIM',
      seguiuPlano: 'SIM',
      erroOperacional: false,
      notaTrade: 4,
      emocaoTrade: 'CALMO',
      disciplinaTrade: 'SEGUIU',
      licaoAprendida: 'Aguardar fechamento do candle',
      intencaoTrade: 'SWING_TRADE',
    });
  });

  it('updates trade diary notas without clobbering targets, entry history, or exit history', () => {
    const initialNotas = JSON.stringify({
      gatilhoEntrada: 'Pullback',
      alvosFechamentoPct: [50, 50, null, null, null, null],
      entradasHistorico: [
        { data_hora: '2026-05-01T10:00', preco: 100, quantidade: 2, margem_usd: 200, taxa_usd: 1 },
      ],
      saidasHistorico: [
        {
          data_hora: '2026-05-02T10:00',
          tipo: 'PARCIAL',
          preco_saida: 110,
          quantidade_realizada: 1,
          quantidade_restante_pos: 1,
          pnl_realizado_usd: 9.5,
          taxa_proporcional_usd: 0.5,
        },
      ],
    });

    const updatedNotas = updateTradeDiaryNotas(initialNotas, {
      seguiuPlano: 'SIM',
      notaTrade: 5,
      emocaoTrade: 'CALMO',
      licaoAprendida: 'Gestão de parcial funcionou perfeitamente',
    });

    expect(parseTradeTargetClosePercents(updatedNotas)).toEqual([50, 50, null, null, null, null]);
    expect(parseTradeEntryHistory(updatedNotas)).toHaveLength(1);
    expect(parseTradeExitHistory(updatedNotas)).toHaveLength(1);
    const parsedDiary = parseTradeDiaryFields(updatedNotas);
    expect(parsedDiary.gatilhoEntrada).toBe('Pullback');
    expect(parsedDiary.seguiuPlano).toBe('SIM');
    expect(parsedDiary.notaTrade).toBe(5);
    expect(parsedDiary.licaoAprendida).toBe('Gestão de parcial funcionou perfeitamente');
  });

  it('persists diaryUpdate fields alongside exit history during applyTradeExit', () => {
    const trade = makeOpenTrade({
      preco_compra: 100,
      quantidade: 2,
      taxa_corretora_usd: 2,
      alavancagem: 1,
      notas: JSON.stringify({
        gatilhoEntrada: 'Rompimento de LTB',
        alvosFechamentoPct: [50, 50, null, null, null, null],
      }),
    });

    const res = applyTradeExit(trade, {
      mode: 'TOTAL',
      exitPrice: 120,
      exitDate: '2026-05-10T15:00',
      exitQty: 2,
      hitTargetIndex: 1,
      diaryUpdate: {
        acertouSetup: 'SIM',
        seguiuPlano: 'SIM',
        erroOperacional: false,
        disciplinaTrade: 'SEGUIU',
        emocaoTrade: 'CALMO',
        notaTrade: 5,
        licaoAprendida: 'Deixar o trade correr até o alvo final',
      },
    });

    expect(res.updatedTrade.status).toBe('Fechado_Gain');
    expect(parseTradeExitHistory(res.updatedTrade.notas)).toHaveLength(1);
    const diary = parseTradeDiaryFields(res.updatedTrade.notas);
    expect(diary.gatilhoEntrada).toBe('Rompimento de LTB');
    expect(diary.acertouSetup).toBe('SIM');
    expect(diary.seguiuPlano).toBe('SIM');
    expect(diary.erroOperacional).toBe(false);
    expect(diary.disciplinaTrade).toBe('SEGUIU');
    expect(diary.emocaoTrade).toBe('CALMO');
    expect(diary.notaTrade).toBe(5);
    expect(diary.licaoAprendida).toBe('Deixar o trade correr até o alvo final');
  });
});

