import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  parseQuantfuryReportLines,
  type QuantfuryParseResult,
} from './quantfuryParser';

let workerConfigured = false;

function ensurePdfWorker() {
  if (!workerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export async function extractQuantfuryLinesFromPdfBuffer(
  buffer: ArrayBuffer | Uint8Array
): Promise<string[]> {
  ensurePdfWorker();

  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const loadingTask = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const allLines: string[] = [];

  try {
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

      // Agrupa itens na mesma linha visual (tolerância vertical de 3pt) ordenando de cima para baixo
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
  } finally {
    await loadingTask.destroy();
  }

  return allLines;
}

export async function parseQuantfuryPdfFile(
  file: File,
  exchangeName = 'Quantfury'
): Promise<QuantfuryParseResult> {
  const buffer = await file.arrayBuffer();
  const lines = await extractQuantfuryLinesFromPdfBuffer(buffer);
  const parsed = parseQuantfuryReportLines(lines, exchangeName);

  if (parsed.holds.length === 0) {
    throw new Error(
      'Nenhuma transação da Quantfury encontrada neste PDF. Verifique se é o Relatório do histórico de trading oficial da Quantfury.'
    );
  }

  return parsed;
}
