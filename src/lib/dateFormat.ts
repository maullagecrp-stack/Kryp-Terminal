/**
 * Utilitários padronizados de formatação de data e hora para toda a interface.
 * - Somente data: dd/mm/aa
 * - Data e hora:  dd/mm/aa hh:mm
 */

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function formatDateDDMMAA(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '—';

    // Já está no formato dd/mm/aa
    const matchShort = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
    if (matchShort) return trimmed;

    // Formato dd/mm/aaaa -> dd/mm/aa
    const matchBr4 = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (matchBr4) {
      return `${matchBr4[1]}/${matchBr4[2]}/${matchBr4[3].slice(-2)}`;
    }

    // Data pura YYYY-MM-DD (evita deslocamento de fuso horário)
    const matchIsoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (matchIsoDateOnly) {
      return `${matchIsoDateOnly[3]}/${matchIsoDateOnly[2]}/${matchIsoDateOnly[1].slice(-2)}`;
    }
  }

  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) {
    if (typeof value === 'string') {
      const fallbackMatch = value.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (fallbackMatch) {
        return `${fallbackMatch[3]}/${fallbackMatch[2]}/${fallbackMatch[1].slice(-2)}`;
      }
    }
    return '—';
  }

  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = String(d.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
}

export function formatDateTimeDDMMAAHHMM(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '—';

    // Já está no formato dd/mm/aa hh:mm
    if (/^\d{2}\/\d{2}\/\d{2}\s+\d{2}:\d{2}$/.test(trimmed)) {
      return trimmed;
    }

    // Data pura YYYY-MM-DD sem horário
    const matchIsoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (matchIsoDateOnly) {
      return `${matchIsoDateOnly[3]}/${matchIsoDateOnly[2]}/${matchIsoDateOnly[1].slice(-2)} 00:00`;
    }
  }

  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) {
    return typeof value === 'string' ? formatDateDDMMAA(value) : '—';
  }

  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = String(d.getFullYear()).slice(-2);
  const hours = pad2(d.getHours());
  const minutes = pad2(d.getMinutes());
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function getLocalDateTimeInputValue(date: Date = new Date()): string {
  const tzOffsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}
