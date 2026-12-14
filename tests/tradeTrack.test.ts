import { describe, it, expect } from 'vitest';
import { calculateTradeTrack } from '../src/lib/tradeTrack';

describe('calculateTradeTrack', () => {
  it('interpola progresso contínuo entre Entrada e A1 sem pular prematuramente para A1', () => {
    const track = calculateTradeTrack({
      compra: 100,
      cotacao: 110, // 50% do caminho até A1 (120)
      stopLoss: 90,
      targets: [120, 140],
      direcao: 'LONG',
      status: 'ABERTO',
    });

    const nodeE = track.nodes.find((n) => n.label === 'E')!;
    const nodeA1 = track.nodes.find((n) => n.label === 'A1')!;
    const expectedMid = (nodeE.xPercent + nodeA1.xPercent) / 2;

    expect(track.markerPercent).toBeCloseTo(expectedMid, 4);
    expect(nodeA1.reached).toBe(false);
    expect(track.tone).toBe('profit');
    expect(track.statusLabel).toContain('50% até A1');
  });

  it('não inventa nós falsos S1/S2/S3 quando stopLoss é zero ou ausente', () => {
    const track = calculateTradeTrack({
      compra: 100,
      cotacao: 95,
      stopLoss: 0,
      targets: [120, 140],
      direcao: 'LONG',
      status: 'ABERTO',
    });

    expect(track.hasStop).toBe(false);
    expect(track.nodes.some((n) => n.tipo === 'stop')).toBe(false);
    expect(track.nodes.map((n) => n.label)).toEqual(['E', 'A1', 'A2']);
    expect(track.markerPercent).toBeLessThan(track.entryPercent);
    expect(track.tone).toBe('stop');
  });

  it('mapeia direção SHORT com SL à esquerda da entrada e alvos de queda à direita', () => {
    const track = calculateTradeTrack({
      compra: 100,
      cotacao: 90, // caiu 10%: lucro no Short, metade do caminho até A1 (80)
      stopLoss: 110,
      targets: [80, 60],
      direcao: 'SHORT',
      status: 'ABERTO',
    });

    const nodeSL = track.nodes.find((n) => n.label === 'SL')!;
    const nodeE = track.nodes.find((n) => n.label === 'E')!;
    const nodeA1 = track.nodes.find((n) => n.label === 'A1')!;

    expect(nodeSL.xPercent).toBe(0);
    expect(nodeE.xPercent).toBeGreaterThan(nodeSL.xPercent);
    expect(nodeA1.xPercent).toBeGreaterThan(nodeE.xPercent);
    expect(track.markerPercent).toBeCloseTo((nodeE.xPercent + nodeA1.xPercent) / 2, 4);
    expect(track.tone).toBe('profit');
    expect(track.priceChangePct).toBeCloseTo(10, 4);
  });

  it('usa precoSaida ou PnL implícito com alavancagem para trades encerrados', () => {
    const closedWithExit = calculateTradeTrack({
      compra: 100,
      cotacao: 95, // cotação ao vivo irrelevante no fechado
      precoSaida: 120,
      stopLoss: 90,
      targets: [120, 140],
      direcao: 'LONG',
      status: 'WIN',
      pnl: 200,
    });

    const a1 = closedWithExit.nodes.find((n) => n.label === 'A1')!;
    expect(a1.reached).toBe(true);
    expect(closedWithExit.markerPercent).toBeCloseTo(a1.xPercent, 4);
    expect(closedWithExit.statusLabel).toContain('Win · A1');

    // Sem precoSaida explícito: compra 100, qty 1, alavancagem 10x, pnl +200 -> unitDelta = 20 -> preço implícito 120
    const closedImplied = calculateTradeTrack({
      compra: 100,
      cotacao: 95,
      stopLoss: 90,
      targets: [120, 140],
      direcao: 'LONG',
      status: 'WIN',
      pnl: 200,
      quantidade: 1,
      alavancagem: 10,
    });

    expect(closedImplied.markerPercent).toBeCloseTo(a1.xPercent, 4);
    expect(closedImplied.priceChangePct).toBeCloseTo(20, 4);
  });
});
