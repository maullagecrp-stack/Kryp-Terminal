/**
 * Utilitários padronizados de formatação e leitura de data e hora para toda a interface.
 * - Padrão universal exibido na UI: dd/mm/aa hh:mm (relógio 24h, 00:00–23:59)
 * - Somente data (uso legado/testes): dd/mm/aa
 */

const pad2 = (n: number): string => String(n).padStart(2, '0');

const expandYear = (yearStr: string): number => {
  const num = Number(yearStr);
  return yearStr.length === 2 ? 2000 + num : num;
};

const isValidDateTimeParts = (
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number
): boolean => {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes)
  ) {
    return false;
  }
  if (year < 1970 || year > 2199) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  if (hours < 0 || hours > 23) return false;
  if (minutes < 0 || minutes > 59) return false;

  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
};

interface ParsedDateTimeParts {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
}

const parseLocalStringParts = (trimmed: string): ParsedDateTimeParts | null => {
  // dd/mm/aa [hh:mm[:ss] [AM|PM]] ou dd/mm/aaaa [hh:mm[:ss] [AM|PM]]
  const matchBr = trimmed.match(
    /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})(?:[\s,T]+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?)?$/i
  );
  if (matchBr) {
    const day = Number(matchBr[1]);
    const month = Number(matchBr[2]);
    const year = expandYear(matchBr[3]);
    let hours = matchBr[4] !== undefined ? Number(matchBr[4]) : 0;
    const minutes = matchBr[5] !== undefined ? Number(matchBr[5]) : 0;
    const meridiem = matchBr[6]?.toUpperCase();

    if (meridiem) {
      if (hours < 1 || hours > 12) return null;
      if (meridiem === 'PM' && hours < 12) hours += 12;
      if (meridiem === 'AM' && hours === 12) hours = 0;
    }

    return isValidDateTimeParts(year, month, day, hours, minutes)
      ? { year, month, day, hours, minutes }
      : null;
  }

  // ISO sem timezone: YYYY-MM-DD ou YYYY-MM-DD[T ]HH:mm[:ss[.sss]]
  const matchIsoLocal = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/
  );
  if (matchIsoLocal) {
    const year = Number(matchIsoLocal[1]);
    const month = Number(matchIsoLocal[2]);
    const day = Number(matchIsoLocal[3]);
    const hours = matchIsoLocal[4] !== undefined ? Number(matchIsoLocal[4]) : 0;
    const minutes = matchIsoLocal[5] !== undefined ? Number(matchIsoLocal[5]) : 0;

    return isValidDateTimeParts(year, month, day, hours, minutes)
      ? { year, month, day, hours, minutes }
      : null;
  }

  return null;
};

const formatPartsDDMMAAHHMM = (p: ParsedDateTimeParts): string =>
  `${pad2(p.day)}/${pad2(p.month)}/${String(p.year).slice(-2)} ${pad2(p.hours)}:${pad2(p.minutes)}`;

const formatPartsIsoLocal = (p: ParsedDateTimeParts): string =>
  `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hours)}:${pad2(p.minutes)}`;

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

    const localParts = parseLocalStringParts(trimmed);
    if (localParts) {
      return formatPartsDDMMAAHHMM(localParts);
    }

    // Rejeita explicitamente strings no padrão dd/mm/... com dia/mês/hora inválidos
    if (/^\d{2}\/\d{2}\/\d{2,4}(?:\s|$)/.test(trimmed)) {
      return '—';
    }
  }

  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) {
    if (typeof value === 'string') {
      const fallback = formatDateDDMMAA(value);
      return fallback !== '—' ? `${fallback} 00:00` : '—';
    }
    return '—';
  }

  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = String(d.getFullYear()).slice(-2);
  const hours = pad2(d.getHours());
  const minutes = pad2(d.getMinutes());
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function getLocalDateTimeInputValue(date: Date = new Date()): string {
  if (isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function toLocalDateTimeInputValue(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';

    const localParts = parseLocalStringParts(trimmed);
    if (localParts) {
      return formatPartsIsoLocal(localParts);
    }
  }

  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return '';
  return getLocalDateTimeInputValue(d);
}

/**
 * Converte uma string completa no formato dd/mm/aa hh:mm (24h) para YYYY-MM-DDTHH:mm local.
 * Aceita também ano com 4 dígitos (dd/mm/aaaa hh:mm) e segundos opcionais.
 */
export function parseDateTimeDDMMAAHHMM(text: string): string | null {
  const trimmed = text.trim();
  const match = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})\s+(\d{2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = expandYear(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);

  if (!isValidDateTimeParts(year, month, day, hours, minutes)) return null;
  return formatPartsIsoLocal({ year, month, day, hours, minutes });
}

/**
 * Aplica máscara progressiva dd/mm/aa hh:mm (até 10 dígitos).
 * Ao colar ISO ou dd/mm/aaaa hh:mm, normaliza automaticamente para dd/mm/aa hh:mm.
 */
export function formatDateTimeInputMask(raw: string): string {
  const trimmed = raw.trim();

  // Colagem de ISO (com ou sem timezone)
  if (/^\d{4}-\d{2}-\d{2}(?:[T\s].+)?$/.test(trimmed)) {
    const formatted = formatDateTimeDDMMAAHHMM(trimmed);
    if (formatted !== '—') return formatted;
  }

  // Colagem de dd/mm/aaaa [hh:mm]
  const br4Match = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/);
  const source = br4Match ? `${br4Match[1]}/${br4Match[2]}/${br4Match[3].slice(-2)}${br4Match[4]}` : raw;

  const digits = source.replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  if (digits.length <= 6) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 6)} ${digits.slice(6)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 6)} ${digits.slice(6, 8)}:${digits.slice(8, 10)}`;
}
