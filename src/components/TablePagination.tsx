import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface TablePaginationProps {
  totalItems: number;
  pageSize: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  label?: string;
}

export default function TablePagination({
  totalItems,
  pageSize,
  currentPage,
  onPageChange,
  onPageSizeChange,
  label = 'registros',
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  if (totalItems === 0) return null;

  return (
    <div className="px-3 py-2.5 border-t border-[var(--border-color)] bg-[var(--bg-surface-subtle)]/30 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
      <div className="flex items-center gap-3">
        <span className="tabular-nums">
          Mostrando <strong className="text-[var(--text-main)] font-medium">{startIdx}–{endIdx}</strong> de{' '}
          <strong className="text-[var(--text-main)] font-medium">{totalItems}</strong> {label}
        </span>

        <label className="inline-flex items-center gap-1.5">
          <span className="hidden sm:inline">Por página:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="bg-[var(--bg-input)] border border-[var(--border-color)] rounded px-1.5 py-1 text-[11px] text-[var(--text-main)] tabular-nums cursor-pointer"
          >
            {[25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="inline-flex items-center gap-1 px-2.5 min-h-[40px] sm:min-h-[28px] rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40 text-[var(--text-main)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Anterior</span>
        </button>

        <span className="px-2 tabular-nums text-[var(--text-main)] whitespace-nowrap">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="inline-flex items-center gap-1 px-2.5 min-h-[40px] sm:min-h-[28px] rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40 text-[var(--text-main)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Próxima</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
