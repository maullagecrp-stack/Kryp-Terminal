import { describe, it, expect } from 'vitest';
import { formatDateDDMMAA, formatDateTimeDDMMAAHHMM } from '../src/lib/dateFormat';

describe('dateFormat', () => {
  it('formata datas ISO puras para dd/mm/aa sem deslocamento de fuso horário', () => {
    expect(formatDateDDMMAA('2026-04-09')).toBe('09/04/26');
    expect(formatDateDDMMAA('25/12/2026')).toBe('25/12/26');
    expect(formatDateDDMMAA('05/03/26')).toBe('05/03/26');
  });

  it('retorna travessão para entradas vazias ou inválidas', () => {
    expect(formatDateDDMMAA('')).toBe('—');
    expect(formatDateDDMMAA(null)).toBe('—');
    expect(formatDateDDMMAA('invalido')).toBe('—');
  });

  it('formata data e hora no padrão dd/mm/aa hh:mm', () => {
    const localDate = new Date(2026, 2, 15, 14, 7); // 15/03/2026 14:07 local
    expect(formatDateTimeDDMMAAHHMM(localDate)).toBe('15/03/26 14:07');
    expect(formatDateTimeDDMMAAHHMM('2026-03-15')).toBe('15/03/26 00:00');
    expect(formatDateTimeDDMMAAHHMM('15/03/26 09:45')).toBe('15/03/26 09:45');
  });
});
