import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import {
  formatDateTimeDDMMAAHHMM,
  formatDateTimeInputMask,
  parseDateTimeDDMMAAHHMM,
  toLocalDateTimeInputValue,
} from '../lib/dateFormat';

interface DateTimeInputProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  wrapperClassName?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  placeholder?: string;
  'aria-label'?: string;
}

const formatDisplayValue = (value: string): string => {
  if (!value) return '';
  const formatted = formatDateTimeDDMMAAHHMM(value);
  return formatted === '—' ? '' : formatted;
};

const INVALID_MSG = 'Use o formato dd/mm/aa hh:mm (24h).';

export default function DateTimeInput({
  value,
  onChange,
  className = 'h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg pl-2.5 pr-8 text-xs font-mono tabular-nums text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]',
  wrapperClassName = 'w-full',
  required = false,
  disabled = false,
  id,
  name,
  placeholder = 'dd/mm/aa hh:mm',
  'aria-label': ariaLabel,
}: DateTimeInputProps) {
  const [text, setText] = useState<string>(() => formatDisplayValue(value));
  const [touched, setTouched] = useState<boolean>(false);
  const lastEmittedRef = useRef<string>(value);
  const textInputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    setText(formatDisplayValue(value));
    setTouched(false);
    textInputRef.current?.setCustomValidity('');
  }, [value]);

  const isInvalid =
    text.trim().length > 0 &&
    (touched || text.length >= 14) &&
    parseDateTimeDDMMAAHHMM(text) === null;

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = formatDateTimeInputMask(e.target.value);
    setText(masked);

    if (masked === '') {
      e.target.setCustomValidity('');
      lastEmittedRef.current = '';
      onChange('');
      return;
    }

    const parsed = parseDateTimeDDMMAAHHMM(masked);
    if (parsed) {
      e.target.setCustomValidity('');
      lastEmittedRef.current = parsed;
      onChange(parsed);
    } else {
      e.target.setCustomValidity(INVALID_MSG);
    }
  };

  const handleBlur = () => {
    setTouched(true);
    if (text.trim().length > 0 && parseDateTimeDDMMAAHHMM(text) === null) {
      textInputRef.current?.setCustomValidity(INVALID_MSG);
    }
  };

  const handleOpenPicker = () => {
    if (disabled) return;
    const el = pickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // fallback para navegadores sem showPicker
      }
    }
    el.focus();
    el.click();
  };

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.value;
    if (!picked) {
      setText('');
      setTouched(false);
      textInputRef.current?.setCustomValidity('');
      lastEmittedRef.current = '';
      onChange('');
      return;
    }
    const normalized = toLocalDateTimeInputValue(picked);
    if (!normalized) return;
    setText(formatDisplayValue(normalized));
    setTouched(false);
    textInputRef.current?.setCustomValidity('');
    lastEmittedRef.current = normalized;
    onChange(normalized);
  };

  return (
    <div className={wrapperClassName}>
      <div className="relative w-full">
        <input
          ref={textInputRef}
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          required={required}
          value={text}
          onChange={handleTextChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          aria-label={ariaLabel || 'Data e hora no formato dd/mm/aa hh:mm (24h)'}
          aria-invalid={isInvalid || undefined}
          title="Formato: dd/mm/aa hh:mm (24h)"
          className={`${className} ${isInvalid ? 'border-[var(--accent-destructive)] focus:border-[var(--accent-destructive)]' : ''}`}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={handleOpenPicker}
          aria-label="Selecionar data e hora"
          title="Selecionar no calendário"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Calendar className="w-3.5 h-3.5" />
        </button>
        <input
          ref={pickerRef}
          type="datetime-local"
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          value={toLocalDateTimeInputValue(value)}
          onChange={handlePickerChange}
          className="absolute right-1 bottom-0 w-4 h-4 opacity-0 pointer-events-none"
        />
      </div>
      {isInvalid && (
        <p className="mt-0.5 text-[10px] text-[var(--accent-destructive)] leading-tight">{INVALID_MSG}</p>
      )}
    </div>
  );
}
