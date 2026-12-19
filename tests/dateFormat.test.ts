import { describe, it, expect } from 'vitest';
import {
  formatDateDDMMAA,
  formatDateTimeDDMMAAHHMM,
  formatDateTimeInputMask,
  parseDateTimeDDMMAAHHMM,
  toLocalDateTimeInputValue,
} from '../src/lib/dateFormat';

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
    expect(formatDateTimeDDMMAAHHMM('')).toBe('—');
    expect(formatDateTimeDDMMAAHHMM(null)).toBe('—');
    expect(formatDateTimeDDMMAAHHMM('32/01/26 10:00')).toBe('—');
    expect(formatDateTimeDDMMAAHHMM('15/03/26 25:00')).toBe('—');
  });

  it('formata data e hora no padrão dd/mm/aa hh:mm (24h)', () => {
    expect(formatDateTimeDDMMAAHHMM(new Date(2026, 2, 15, 0, 0))).toBe('15/03/26 00:00');
    expect(formatDateTimeDDMMAAHHMM(new Date(2026, 2, 15, 14, 7))).toBe('15/03/26 14:07');
    expect(formatDateTimeDDMMAAHHMM(new Date(2026, 2, 15, 23, 59))).toBe('15/03/26 23:59');
    expect(formatDateTimeDDMMAAHHMM('2026-03-15')).toBe('15/03/26 00:00');
    expect(formatDateTimeDDMMAAHHMM('2026-03-15T19:42:18')).toBe('15/03/26 19:42');
    expect(formatDateTimeDDMMAAHHMM('2026-03-15 08:05')).toBe('15/03/26 08:05');
    expect(formatDateTimeDDMMAAHHMM('15/03/26 09:45')).toBe('15/03/26 09:45');
    expect(formatDateTimeDDMMAAHHMM('15/03/2026 21:30:55')).toBe('15/03/26 21:30');
    expect(formatDateTimeDDMMAAHHMM('15/03/26')).toBe('15/03/26 00:00');
    expect(formatDateTimeDDMMAAHHMM('15/03/2026 02:15 PM')).toBe('15/03/26 14:15');
    expect(formatDateTimeDDMMAAHHMM('15/03/2026 12:05 AM')).toBe('15/03/26 00:05');
  });

  it('aplica máscara progressiva dd/mm/aa hh:mm e aceita colagem ISO ou ano de 4 dígitos', () => {
    expect(formatDateTimeInputMask('1')).toBe('1');
    expect(formatDateTimeInputMask('1503')).toBe('15/03');
    expect(formatDateTimeInputMask('150326')).toBe('15/03/26');
    expect(formatDateTimeInputMask('15032614')).toBe('15/03/26 14');
    expect(formatDateTimeInputMask('1503261407')).toBe('15/03/26 14:07');
    expect(formatDateTimeInputMask('150326140799')).toBe('15/03/26 14:07');
    expect(formatDateTimeInputMask('15/03/2026 19:30')).toBe('15/03/26 19:30');
    expect(formatDateTimeInputMask('2026-03-15T19:30')).toBe('15/03/26 19:30');
  });

  it('valida e converte dd/mm/aa hh:mm (24h) para YYYY-MM-DDTHH:mm local', () => {
    expect(parseDateTimeDDMMAAHHMM('15/03/26 00:00')).toBe('2026-03-15T00:00');
    expect(parseDateTimeDDMMAAHHMM('15/03/26 23:59')).toBe('2026-03-15T23:59');
    expect(parseDateTimeDDMMAAHHMM('29/02/24 12:30')).toBe('2024-02-29T12:30');
    expect(parseDateTimeDDMMAAHHMM('29/02/25 12:30')).toBeNull();
    expect(parseDateTimeDDMMAAHHMM('31/02/26 10:00')).toBeNull();
    expect(parseDateTimeDDMMAAHHMM('15/13/26 10:00')).toBeNull();
    expect(parseDateTimeDDMMAAHHMM('15/03/26 24:00')).toBeNull();
    expect(parseDateTimeDDMMAAHHMM('15/03/26 12:60')).toBeNull();
    expect(parseDateTimeDDMMAAHHMM('15/03/26')).toBeNull();
  });

  it('normaliza diferentes entradas para YYYY-MM-DDTHH:mm sem deslocar datas locais', () => {
    expect(toLocalDateTimeInputValue('2026-04-09')).toBe('2026-04-09T00:00');
    expect(toLocalDateTimeInputValue('2026-04-09T18:22')).toBe('2026-04-09T18:22');
    expect(toLocalDateTimeInputValue('09/04/26 18:22')).toBe('2026-04-09T18:22');
    expect(toLocalDateTimeInputValue('')).toBe('');
  });
});
