import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  convertQuantfuryUtcToUtcMinus3,
  parseQuantfuryReportLines,
} from '../src/lib/quantfuryParser';
import { calculateSpotSummary } from '../src/lib/portfolioMath';
import { formatDateDDMMAA } from '../src/lib/dateFormat';
import type { CoinPrice, Hold } from '../src/types';

async function extractLinesFromPdf(pdfPath: string): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const bytes = fs.readFileSync(pdfPath);
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });
  const pdfDoc = await loadingTask.promise;
  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();

    const items: Array<{ str: string; x: number; y: number }> = [];
    for (const rawItem of content.items as Array<{ str?: string; transform?: number[] }>) {
      const str = typeof rawItem.str === 'string' ? rawItem.str.trim() : '';
      if (!str || !Array.isArray(rawItem.transform) || rawItem.transform.length < 6) continue;
      items.push({
        str,
        x: Number(rawItem.transform[4]) || 0,
        y: Number(rawItem.transform[5]) || 0,
      });
    }

    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows: Array<{ y: number; cells: Array<{ x: number; str: string }> }> = [];
    for (const item of items) {
      const lastRow = rows[rows.length - 1];
      if (lastRow && Math.abs(lastRow.y - item.y) <= 3) {
        lastRow.cells.push({ x: item.x, str: item.str });
      } else {
        rows.push({ y: item.y, cells: [{ x: item.x, str: item.str }] });
      }
    }

    for (const row of rows) {
      row.cells.sort((a, b) => a.x - b.x);
      const lineText = row.cells.map((c) => c.str).join(' ').replace(/\s+/g, ' ').trim();
      if (lineText) allLines.push(lineText);
    }
  }

  return allLines;
}

describe('quantfuryParser', () => {
  it('converte datas UTC da Quantfury para UTC-3 corretamente', () => {
    const midnightCross = convertQuantfuryUtcToUtcMinus3('20/02/2024 12:05:12 AM UTC');
    expect(midnightCross).not.toBeNull();
    expect(midnightCross!.dataHoraUtcMinus3).toBe('2024-02-19T21:05:12');
    expect(midnightCross!.dateOnlyUtcMinus3).toBe('2024-02-19');
    expect(formatDateDDMMAA(midnightCross!.dataHoraUtcMinus3)).toBe('19/02/24');

    const afternoon = convertQuantfuryUtcToUtcMinus3('01/10/2026 03:30:00 PM UTC');
    expect(afternoon).not.toBeNull();
    expect(afternoon!.dataHoraUtcMinus3).toBe('2026-10-01T12:30:00');
    expect(formatDateDDMMAA(afternoon!.dataHoraUtcMinus3)).toBe('01/10/26');
  });

  it('lê todas as posições abertas e fechadas do relatório PDF real da Quantfury e iguala os cálculos', async () => {
    const pdfPath = path.resolve(
      process.cwd(),
      'public/assets/aistudio/Relat_rio_do_hist_rico_de_trading_30.11.2026_7044c9a0.pdf'
    );
    expect(fs.existsSync(pdfPath)).toBe(true);

    const lines = await extractLinesFromPdf(pdfPath);
    const parsed = parseQuantfuryReportLines(lines, 'Quantfury');

    expect(parsed.summary.openAssetsCount).toBe(9);
    expect(parsed.summary.openTransactions).toBe(79);
    expect(parsed.summary.closedTransactions).toBeGreaterThan(0);
    expect(parsed.summary.closedCyclesCount).toBeGreaterThan(0);
    expect(parsed.holds.length).toBe(
      parsed.summary.openTransactions + parsed.summary.closedTransactions
    );

    // Verifica que todas as datas não possuem 'Z' e exibem dd/mm/aa
    for (const h of parsed.holds) {
      expect(h.data_hora.endsWith('Z')).toBe(false);
      expect(formatDateDDMMAA(h.data_hora)).toMatch(/^\d{2}\/\d{2}\/\d{2}$/);
    }

    // Verifica precisão matemática dos saldos abertos via calculateSpotSummary
    const spotPrices: CoinPrice[] = [
      { moeda: 'DOT', name: 'Polkadot', current_price: 0.642, change_24h: 0 },
      { moeda: 'POL', name: 'Polygon', current_price: 0.07421, change_24h: 0 },
      { moeda: 'UNI', name: 'Uniswap', current_price: 4.667, change_24h: 0 },
      { moeda: 'RENDER', name: 'Render', current_price: 1.287, change_24h: 0 },
      { moeda: 'BTC', name: 'Bitcoin', current_price: 58772.12, change_24h: 0 },
      { moeda: 'AAVE', name: 'Aave', current_price: 93.91, change_24h: 0 },
      { moeda: 'ARB', name: 'Arbitrum', current_price: 0.1097, change_24h: 0 },
      { moeda: 'ETH', name: 'Ethereum', current_price: 1638.4, change_24h: 0 },
      { moeda: 'SUI', name: 'Sui', current_price: 0.6527, change_24h: 0 },
    ];

    const spot = calculateSpotSummary(parsed.holds, spotPrices);
    expect(spot.assets).toHaveLength(9);

    const bySymbol = new Map(spot.assets.map((a) => [a.moeda, a]));
    expect(bySymbol.get('DOT')?.investedUsd).toBeCloseTo(140, 2);
    expect(bySymbol.get('POL')?.investedUsd).toBeCloseTo(50, 2);
    expect(bySymbol.get('UNI')?.investedUsd).toBeCloseTo(105, 2);
    expect(bySymbol.get('RENDER')?.investedUsd).toBeCloseTo(60, 2);
    expect(bySymbol.get('BTC')?.investedUsd).toBeCloseTo(280, 2);
    expect(bySymbol.get('AAVE')?.investedUsd).toBeCloseTo(150, 2);
    expect(bySymbol.get('ARB')?.investedUsd).toBeCloseTo(80, 2);
    expect(bySymbol.get('ETH')?.investedUsd).toBeCloseTo(75, 2);
    expect(bySymbol.get('SUI')?.investedUsd).toBeCloseTo(20, 2);

    // Verifica que ciclos fechados (incluindo Shorts e reaberturas no mesmo segundo como ADA) zeraram corretamente
    expect(bySymbol.get('ADA')).toBeUndefined();
    expect(bySymbol.get('SOL')).toBeUndefined();
    expect(bySymbol.get('LINK')).toBeUndefined();

    // Verifica total realized L&P
    expect(spot.realizedPnlUsd).toBeCloseTo(parsed.summary.realizedPnlTotal, 2);
  });

  it('separa redução parcial + realização no ciclo ativo sem contaminar ciclos fechados anteriores', () => {
    const mockHolds: Hold[] = [
      // Ciclo fechado anterior em ARB: -5.00
      {
        id: '1',
        data_hora: '2025-01-01T10:00:00',
        exchange: 'Quantfury',
        moeda: 'ARB',
        tipo: 'Compra',
        preco_compra: 1.0,
        quantidade: 50,
        valor_investido: 50,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        tipo_posicao: 'Long',
        ordem_sequencia: 1,
      },
      {
        id: '2',
        data_hora: '2025-01-02T10:00:00',
        exchange: 'Quantfury',
        moeda: 'ARB',
        tipo: 'Venda',
        preco_compra: 0.9,
        quantidade: 50,
        valor_investido: 45,
        valor_posicao_reduzido: 50,
        pnl_realizado: -5,
        is_fecho: true,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        tipo_posicao: 'Long',
        ordem_sequencia: 2,
      },
      // Ciclo ativo em ARB: compra $90, reduz $10 com -0.56 -> aberto $80
      {
        id: '3',
        data_hora: '2026-09-25T10:00:00',
        exchange: 'Quantfury',
        moeda: 'ARB',
        tipo: 'Compra',
        preco_compra: 0.2166,
        quantidade: 415.51246537,
        valor_investido: 90,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        tipo_posicao: 'Long',
        ordem_sequencia: 3,
      },
      {
        id: '4',
        data_hora: '2026-09-26T10:00:00',
        exchange: 'Quantfury',
        moeda: 'ARB',
        tipo: 'Venda',
        preco_compra: 0.2044,
        quantidade: 46.20033927,
        valor_investido: 9.44,
        valor_posicao_reduzido: 10,
        pnl_realizado: -0.56,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
        tipo_posicao: 'Long',
        ordem_sequencia: 4,
      },
    ];

    const spot = calculateSpotSummary(mockHolds, [
      { moeda: 'ARB', name: 'Arbitrum', current_price: 0.11055, change_24h: 0 },
    ]);
    expect(spot.assets).toHaveLength(1);
    expect(spot.assets[0].investedUsd).toBeCloseTo(80, 2);
    expect(spot.assets[0].netQty).toBeCloseTo(369.3121261, 6);
    expect(spot.realizedPnlUsd).toBeCloseTo(-5.56, 2);
  });
});
