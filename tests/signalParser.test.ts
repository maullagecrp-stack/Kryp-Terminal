import { describe, it, expect } from 'vitest';
import {
  buildSignalDiaryNote,
  calculateProjectedLevelPnl,
  formatSignalNumberString,
  getDefaultTargetClosePercents,
  inferSignalDirection,
  mapTimeframeToTradeStyle,
  recalculateTargetClosePercents,
} from '../src/lib/signalParser';

describe('signalParser', () => {
  it('maps timeframes cleanly to trade styles (Scalp, Day Trade, Swing Trade, Position)', () => {
    expect(mapTimeframeToTradeStyle('5m')).toBe('SCALPING');
    expect(mapTimeframeToTradeStyle('15m')).toBe('SCALPING');
    expect(mapTimeframeToTradeStyle('30m')).toBe('DAY_TRADE');
    expect(mapTimeframeToTradeStyle('1h')).toBe('DAY_TRADE');
    expect(mapTimeframeToTradeStyle('4h')).toBe('DAY_TRADE');
    expect(mapTimeframeToTradeStyle('12h')).toBe('SWING_TRADE');
    expect(mapTimeframeToTradeStyle('1d')).toBe('SWING_TRADE');
    expect(mapTimeframeToTradeStyle('3d')).toBe('POSITION');
    expect(mapTimeframeToTradeStyle('1w')).toBe('POSITION');
    expect(mapTimeframeToTradeStyle('1M')).toBe('POSITION');
  });

  it('infers Short vs Long from entry, stop loss, and targets even if text direction is missing', () => {
    // Print #CFX example: entry 0.027580, targets below, stop 0.028821 above -> Short
    expect(
      inferSignalDirection(
        undefined,
        0.02758,
        0.028821,
        [0.026891, 0.026201, 0.025512, 0.024822, 0.024133, 0.023443]
      )
    ).toBe('Short');

    // Long example: entry 100, targets above, stop 95 below
    expect(
      inferSignalDirection('SHORT', 100, 95, [105, 110, 115])
    ).toBe('Long');
  });

  it('generates automatic target close percentages summing to 100%', () => {
    expect(getDefaultTargetClosePercents(6)).toEqual(['50', '20', '10', '10', '5', '5']);
    expect(getDefaultTargetClosePercents(5)).toEqual(['50', '20', '15', '10', '5', '']);
    expect(getDefaultTargetClosePercents(4)).toEqual(['50', '25', '15', '10', '', '']);
    expect(getDefaultTargetClosePercents(3)).toEqual(['50', '30', '20', '', '', '']);
    expect(getDefaultTargetClosePercents(0)).toEqual(['', '', '', '', '', '']);
  });

  it('formats small crypto prices without scientific notation and builds diary context note', () => {
    expect(formatSignalNumberString(0.02758)).toBe('0.02758');
    expect(formatSignalNumberString(0.00000045)).toBe('0.00000045');

    const note = buildSignalDiaryNote({
      tempoGrafico: '1h',
      scoreQualidade: '82/100',
      resumoContexto: 'CFX Futures',
    });
    expect(note).toBe('Sala de Sinais · Tempo Gráfico: 1h · Score: 82/100 — CFX Futures');
  });

  it('recalculates remaining target close percentages sequentially (Option A) keeping sum at 100%', () => {
    const prices6 = [10, 11, 12, 13, 14, 15];

    // Alvo 1 = 30% -> 70% dividido igualmente entre os 5 restantes (14% cada)
    const afterAlvo1 = recalculateTargetClosePercents({
      currentPercents: ['50', '20', '10', '10', '5', '5'],
      targetPrices: prices6,
      changedIndex: 0,
      rawValue: '30',
    });
    expect(afterAlvo1).toEqual(['30', '14', '14', '14', '14', '14']);

    // Em seguida, Alvo 2 = 20% -> Alvo 1 fica 30%, e os 50% restantes dividem entre Alvos 3..6 (12.5% cada)
    const afterAlvo2 = recalculateTargetClosePercents({
      currentPercents: afterAlvo1,
      targetPrices: prices6,
      changedIndex: 1,
      rawValue: '20',
    });
    expect(afterAlvo2).toEqual(['30', '20', '12.5', '12.5', '12.5', '12.5']);

    // Caso Alvo 1 seja 100% -> zera os outros alvos ativos
    const fullAlvo1 = recalculateTargetClosePercents({
      currentPercents: afterAlvo2,
      targetPrices: prices6,
      changedIndex: 0,
      rawValue: '100',
    });
    expect(fullAlvo1).toEqual(['100', '0', '0', '0', '0', '0']);

    // 4 alvos ativos (Alvos 5 e 6 sem preço): Alvo 1 = 30% -> 70% / 3 = 23.34 + 23.33 + 23.33 = 100%
    const partialPrices = [10, 11, 12, 13, 0, 0];
    const after4Targets = recalculateTargetClosePercents({
      currentPercents: ['50', '25', '15', '10', '', ''],
      targetPrices: partialPrices,
      changedIndex: 0,
      rawValue: '30',
    });
    expect(after4Targets).toEqual(['30', '23.34', '23.33', '23.33', '', '']);
    const sum4 = after4Targets.reduce((acc, s) => acc + (parseFloat(s) || 0), 0);
    expect(sum4).toBeCloseTo(100, 6);
  });

  it('calculates projected PnL for targets and stop loss considering direction, leverage, and close percentage', () => {
    // Long: entry 100, qty 2, 10x, Target 1 = 110 closing 50% -> (110 - 100) * 1 * 10 = +100
    expect(
      calculateProjectedLevelPnl({
        entryPriceUsd: 100,
        exitPriceUsd: 110,
        quantity: 2,
        closePercent: 50,
        direction: 'Long',
        leverage: 10,
      })
    ).toBeCloseTo(100, 6);

    // Short: entry 100, qty 2, 10x, Stop = 105 closing 100% -> (100 - 105) * 2 * 10 = -100
    expect(
      calculateProjectedLevelPnl({
        entryPriceUsd: 100,
        exitPriceUsd: 105,
        quantity: 2,
        closePercent: 100,
        direction: 'Short',
        leverage: 10,
      })
    ).toBeCloseTo(-100, 6);
  });
});
