import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Info, 
  TrendingUp, 
  TrendingDown, 
  Target, 
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { Hold, Instituicao } from '../types';
import { getPrimaryAccount } from '../lib/institutionAccounts';
import { getLocalDateTimeInputValue, toLocalDateTimeInputValue } from '../lib/dateFormat';
import DateTimeInput from './DateTimeInput';

interface NewHoldFormProps {
  institutions: Instituicao[];
  holdToEdit?: Hold | null;
  onSubmitHold: (newHoldData: {
    data_hora: string;
    exchange: string;
    conta_corretora_id?: string;
    conta_corretora_nome?: string;
    moeda: string;
    tipo: 'Compra' | 'Venda';
    tipo_posicao: 'Long' | 'Short';
    preco_compra: number;
    quantidade: number;
    valor_investido: number;
    alvo_1: number | null;
    alvo_2: number | null;
    alvo_3: number | null;
    notas: string;
  }) => void;
  onCancel: () => void;
  onSwitchToTrade?: () => void;
}

export default function NewHoldForm({
  institutions,
  holdToEdit,
  onSubmitHold,
  onCancel,
  onSwitchToTrade
}: NewHoldFormProps) {
  const formatForDateTimeInput = (isoOrStr?: string) =>
    toLocalDateTimeInputValue(isoOrStr) || getLocalDateTimeInputValue();

  const resolveInitialAccountId = (instName: string, existingAccId?: string, existingAccName?: string) => {
    const inst = institutions.find((i) => i.nome.toLowerCase() === instName.toLowerCase());
    const accounts = inst?.contas || [];
    if (existingAccId && accounts.some((a) => a.id === existingAccId)) return existingAccId;
    if (existingAccName) {
      const byName = accounts.find((a) => a.nome_conta.toLowerCase() === existingAccName.trim().toLowerCase());
      if (byName) return byName.id;
    }
    return getPrimaryAccount(inst)?.id || '';
  };

  const initialExchange = holdToEdit?.exchange || institutions[0]?.nome || 'Binance';
  const initialPosicao: 'Long' | 'Short' =
    holdToEdit?.tipo_posicao || (holdToEdit?.tipo === 'Venda' ? 'Short' : 'Long');

  // State handles
  const [dataHora, setDataHora] = useState(() => formatForDateTimeInput(holdToEdit?.data_hora));
  const [exchange, setExchange] = useState(initialExchange);
  const [contaId, setContaId] = useState(() =>
    resolveInitialAccountId(initialExchange, holdToEdit?.conta_corretora_id, holdToEdit?.conta_corretora_nome)
  );
  const [moeda, setMoeda] = useState(holdToEdit?.moeda || '');
  const [tipoPosicao, setTipoPosicao] = useState<'Long' | 'Short'>(initialPosicao);
  const [tipo, setTipo] = useState<'Compra' | 'Venda'>(holdToEdit?.tipo || 'Compra');

  const selectedInstitution = institutions.find(
    (inst) => inst.nome.toLowerCase() === exchange.toLowerCase()
  );
  const availableAccounts = selectedInstitution?.contas || [];
  const resolvedAccount =
    availableAccounts.find((acc) => acc.id === contaId) || getPrimaryAccount(selectedInstitution);

  const handleExchangeChange = (nextExchange: string) => {
    setExchange(nextExchange);
    const nextInst = institutions.find(
      (inst) => inst.nome.toLowerCase() === nextExchange.toLowerCase()
    );
    setContaId(getPrimaryAccount(nextInst)?.id || '');
  };
  
  const [precoCompra, setPrecoCompra] = useState(
    holdToEdit ? String(holdToEdit.preco_compra) : ''
  );
  const [quantidade, setQuantidade] = useState(
    holdToEdit ? String(holdToEdit.quantidade) : ''
  );
  const [valorInvestido, setValorInvestido] = useState(
    holdToEdit ? String(holdToEdit.valor_investido) : ''
  );
  
  const [alvo1, setAlvo1] = useState(holdToEdit?.alvo_1 ? String(holdToEdit.alvo_1) : '');
  const [alvo2, setAlvo2] = useState(holdToEdit?.alvo_2 ? String(holdToEdit.alvo_2) : '');
  const [alvo3, setAlvo3] = useState(holdToEdit?.alvo_3 ? String(holdToEdit.alvo_3) : '');
  const [notas, setNotas] = useState(holdToEdit?.notas || '');
  
  const [validationError, setValidationError] = useState<string | null>(null);

  type FieldKey = 'preco' | 'qtd' | 'total';
  const manualOrderRef = useRef<FieldKey[]>(holdToEdit ? ['qtd', 'preco'] : []);

  useEffect(() => {
    if (!holdToEdit) return;
    const ex = holdToEdit.exchange || institutions[0]?.nome || 'Binance';
    const pos: 'Long' | 'Short' =
      holdToEdit.tipo_posicao || (holdToEdit.tipo === 'Venda' ? 'Short' : 'Long');
    setDataHora(formatForDateTimeInput(holdToEdit.data_hora));
    setExchange(ex);
    setContaId(resolveInitialAccountId(ex, holdToEdit.conta_corretora_id, holdToEdit.conta_corretora_nome));
    setMoeda(holdToEdit.moeda || '');
    setTipoPosicao(pos);
    setTipo(holdToEdit.tipo || 'Compra');
    setPrecoCompra(String(holdToEdit.preco_compra));
    setQuantidade(String(holdToEdit.quantidade));
    setValorInvestido(String(holdToEdit.valor_investido));
    setAlvo1(holdToEdit.alvo_1 ? String(holdToEdit.alvo_1) : '');
    setAlvo2(holdToEdit.alvo_2 ? String(holdToEdit.alvo_2) : '');
    setAlvo3(holdToEdit.alvo_3 ? String(holdToEdit.alvo_3) : '');
    setNotas(holdToEdit.notas || '');
    setValidationError(null);
    manualOrderRef.current = ['qtd', 'preco'];
  }, [holdToEdit, institutions]);

  // Helper parser (suporta formato BR e US, ex: 2658,38 ou 2,658.38)
  const parseToFloat = (val: string): number => {
    const trimmed = val.trim();
    if (!trimmed) return 0;

    const lastComma = trimmed.lastIndexOf(',');
    const lastDot = trimmed.lastIndexOf('.');
    let normalized = trimmed;

    if (lastComma !== -1 && lastDot !== -1) {
      if (lastDot > lastComma) {
        normalized = trimmed.replace(/,/g, '');
      } else {
        normalized = trimmed.replace(/\./g, '').replace(',', '.');
      }
    } else if (lastComma !== -1) {
      normalized = trimmed.replace(',', '.');
    } else if ((trimmed.match(/\./g) || []).length > 1) {
      normalized = trimmed.replace(/\./g, '');
    }

    const parsed = parseFloat(normalized);
    return isNaN(parsed) ? 0 : parsed;
  };

  const applySmartCalculation = (
    changed: FieldKey,
    rawStr: string,
    nextP: number,
    nextQ: number,
    nextV: number
  ) => {
    const isClearedOrZero =
      rawStr.trim() === '' ||
      (changed === 'preco' && nextP <= 0) ||
      (changed === 'qtd' && nextQ <= 0) ||
      (changed === 'total' && nextV <= 0);

    if (isClearedOrZero) {
      manualOrderRef.current = manualOrderRef.current.filter((f) => f !== changed);
      return;
    }

    const order = [...manualOrderRef.current.filter((f) => f !== changed), changed];
    manualOrderRef.current = order;

    const positiveCount = (nextP > 0 ? 1 : 0) + (nextQ > 0 ? 1 : 0) + (nextV > 0 ? 1 : 0);
    let target: FieldKey | null = null;

    if (positiveCount === 2) {
      if (nextP > 0 && nextQ > 0 && nextV <= 0) target = 'total';
      else if (nextP > 0 && nextV > 0 && nextQ <= 0) target = 'qtd';
      else if (nextQ > 0 && nextV > 0 && nextP <= 0) target = 'preco';
    } else if (positiveCount === 3) {
      const validOthers = order.filter((f) => f !== changed);
      const prevManual = validOthers.length > 0 ? validOthers[validOthers.length - 1] : null;

      if (prevManual) {
        const keep = new Set<FieldKey>([prevManual, changed]);
        if (!keep.has('total')) target = 'total';
        else if (!keep.has('qtd')) target = 'qtd';
        else target = 'preco';
      } else {
        target = changed === 'total' ? 'qtd' : 'total';
      }
    }

    if (target === 'qtd' && nextP > 0 && nextV > 0) {
      setQuantidade(String(Number((nextV / nextP).toFixed(8))));
    } else if (target === 'preco' && nextQ > 0 && nextV > 0) {
      setPrecoCompra(String(Number((nextV / nextQ).toFixed(8))));
    } else if (target === 'total' && nextP > 0 && nextQ > 0) {
      setValorInvestido(String(Number((nextP * nextQ).toFixed(8))));
    }
  };

  const handlePrecoCompraChange = (rawVal: string) => {
    const val = rawVal.replace(/[^0-9.,]/g, '');
    setPrecoCompra(val);
    applySmartCalculation('preco', val, parseToFloat(val), parseToFloat(quantidade), parseToFloat(valorInvestido));
  };

  const handleQuantidadeChange = (rawVal: string) => {
    const val = rawVal.replace(/[^0-9.,]/g, '');
    setQuantidade(val);
    applySmartCalculation('qtd', val, parseToFloat(precoCompra), parseToFloat(val), parseToFloat(valorInvestido));
  };

  const handleValorInvestidoChange = (rawVal: string) => {
    const val = rawVal.replace(/[^0-9.,]/g, '');
    setValorInvestido(val);
    applySmartCalculation('total', val, parseToFloat(precoCompra), parseToFloat(quantidade), parseToFloat(val));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!moeda.trim()) {
      setValidationError('Por favor, informe o ativo (ex: BTC, ETH).');
      return;
    }

    const priceNum = parseToFloat(precoCompra);
    if (priceNum <= 0) {
      setValidationError('A cotação de entrada/saída deve ser um valor válido maior que zero.');
      return;
    }

    const qtyNum = parseToFloat(quantidade);
    if (qtyNum <= 0) {
      setValidationError('A quantidade total deve ser maior que zero.');
      return;
    }

    const valueNum = parseToFloat(valorInvestido);
    if (valueNum <= 0) {
      setValidationError('O valor investido final deve ser maior que zero.');
      return;
    }

    const parseOptionalAlvo = (val: string): number | null => {
      if (!val.trim()) return null;
      const num = parseToFloat(val);
      return num > 0 ? num : null;
    };

    onSubmitHold({
      data_hora: dataHora,
      exchange,
      conta_corretora_id: resolvedAccount?.id,
      conta_corretora_nome: resolvedAccount?.nome_conta || 'Conta Principal',
      moeda: moeda.toUpperCase().trim(),
      tipo,
      tipo_posicao: tipoPosicao,
      preco_compra: priceNum,
      quantidade: qtyNum,
      valor_investido: valueNum,
      alvo_1: parseOptionalAlvo(alvo1),
      alvo_2: parseOptionalAlvo(alvo2),
      alvo_3: parseOptionalAlvo(alvo3),
      notas: notas.trim()
    });
  };

  return (
    <div id="new-hold-form-container" className="max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none space-y-2.5 select-none font-sans text-[var(--text-main)]">
      
      {/* ─── HEADER UNIFICADO: NOVA OPERAÇÃO + TOGGLE TRADE | HOLD + AÇÕES ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl px-3 py-2 flex items-center justify-between gap-2 flex-wrap transition-colors">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${
              tipoPosicao === 'Long' ? 'bg-[var(--color-long)]' : 'bg-[var(--color-short)]'
            }`} />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
              {holdToEdit ? `EDITAR HOLD · ${holdToEdit.moeda}` : 'NOVA OPERAÇÃO'}
            </h2>
          </div>

          {onSwitchToTrade && !holdToEdit && (
            <>
              <div className="h-4 w-px bg-[var(--border-color)] hidden sm:block" />
              <div className="h-8 inline-flex items-center bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={onSwitchToTrade}
                  className="h-7 px-2.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] font-normal cursor-pointer transition-colors whitespace-nowrap flex items-center"
                >
                  Trade
                </button>
                <button
                  type="button"
                  className="h-7 px-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-medium cursor-default whitespace-nowrap flex items-center"
                >
                  Hold
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button 
            type="button"
            onClick={onCancel}
            className="h-8 flex items-center gap-1.5 px-3 border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
            id="btn-close-hold-form"
          >
            <X className="w-3.5 h-3.5" />
            Voltar
          </button>
          <button
            type="submit"
            form="new-hold-form"
            className="h-8 px-3 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Target className="w-3.5 h-3.5" />
            {holdToEdit ? 'Salvar' : 'Registrar Hold'}
          </button>
        </div>
      </div>

      <form id="new-hold-form" onSubmit={handleSubmit} className="space-y-2.5 text-xs">
        
        {validationError && (
          <div className="bg-[var(--accent-destructive-soft)] border border-[var(--accent-destructive)]/25 rounded-xl p-2.5 text-xs text-[var(--accent-destructive)] flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-[var(--accent-destructive)] shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Bloco A: Geral & Direção */}
        <div className="bg-[var(--bg-surface)] p-3 sm:p-3.5 border border-[var(--border-color)] rounded-xl space-y-2.5">
          <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2">
            <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <h3 className="font-semibold text-[var(--text-main)] text-xs">Geral</h3>
          </div>
          
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="col-span-2 sm:col-span-1 flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                Data / Hora
              </label>
              <DateTimeInput
                value={dataHora}
                onChange={setDataHora}
                className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg pl-2.5 pr-8 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono tabular-nums"
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                Corretora / Carteira
              </label>
              <select
                value={exchange}
                onChange={(e) => handleExchangeChange(e.target.value)}
                className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs cursor-pointer"
                required
              >
                {institutions.map(inst => (
                  <option key={inst.id} value={inst.nome}>{inst.nome}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                Conta
              </label>
              <select
                value={resolvedAccount?.id || ''}
                onChange={(e) => setContaId(e.target.value)}
                className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs cursor-pointer"
                disabled={availableAccounts.length === 0}
              >
                {availableAccounts.length > 0 ? (
                  availableAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.nome_conta}{acc.codigo_id ? ` (${acc.codigo_id})` : ''}
                    </option>
                  ))
                ) : (
                  <option value="">Conta Principal</option>
                )}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1 flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                Ativo
              </label>
              <input
                type="text"
                placeholder="BTC"
                value={moeda}
                onChange={(e) => setMoeda(e.target.value.toUpperCase())}
                className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-[var(--text-main)] placeholder:text-[var(--text-muted)] uppercase font-normal focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                Posição
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTipoPosicao('Long');
                    setTipo('Compra');
                  }}
                  className={`h-8 text-xs font-medium rounded-lg border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                    tipoPosicao === 'Long'
                      ? 'bg-[var(--color-long)] border-[var(--color-long)] text-[var(--on-signal)]'
                      : 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)] text-[var(--color-long)] hover:border-[var(--color-long)]/50'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Long
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipoPosicao('Short');
                    setTipo('Venda');
                  }}
                  className={`h-8 text-xs font-medium rounded-lg border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                    tipoPosicao === 'Short'
                      ? 'bg-[var(--color-short)] border-[var(--color-short)] text-[var(--on-signal)]'
                      : 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)] text-[var(--color-short)] hover:border-[var(--color-short)]/50'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  Short
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-normal text-[var(--text-muted)]">
                  Movimento
                </label>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {(tipoPosicao === 'Long' && tipo === 'Compra') || (tipoPosicao === 'Short' && tipo === 'Venda')
                    ? 'Abertura / Adição'
                    : 'Redução / Fecho'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTipo('Compra')}
                  className={`h-8 text-xs font-medium rounded-lg border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                    tipo === 'Compra'
                      ? 'bg-[var(--accent-info)] border-[var(--accent-info)] text-[#FFFFFF] dark:text-[#05070A]'
                      : 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Compra
                </button>
                <button
                  type="button"
                  onClick={() => setTipo('Venda')}
                  className={`h-8 text-xs font-medium rounded-lg border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                    tipo === 'Venda'
                      ? 'bg-[var(--accent-warn)] border-[var(--accent-warn)] text-[#FFFFFF] dark:text-[#05070A]'
                      : 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  Venda
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bloco B: Valores */}
        <div className="bg-[var(--bg-surface)] p-3 sm:p-3.5 border border-[var(--border-color)] rounded-xl space-y-2.5">
          <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2">
            <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <h3 className="font-semibold text-[var(--text-main)] text-xs">Execução</h3>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                {tipo === 'Compra' ? 'Preço de Compra ($)' : 'Preço de Venda ($)'}
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-xs">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={precoCompra}
                  onChange={(e) => handlePrecoCompraChange(e.target.value)}
                  className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg pl-6 pr-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                Quantidade
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={quantidade}
                onChange={(e) => handleQuantidadeChange(e.target.value)}
                className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono tabular-nums"
                required
              />
            </div>

            <div className="col-span-2 md:col-span-1 flex flex-col gap-1">
              <label className="text-[11px] font-normal text-[var(--text-muted)]">
                Total ($)
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-xs">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={valorInvestido}
                  onChange={(e) => handleValorInvestidoChange(e.target.value)}
                  className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg pl-6 pr-2.5 text-[var(--text-main)] font-normal focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono tabular-nums"
                  required
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bloco C: Alvos & Notas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-7 bg-[var(--bg-surface)] p-3 sm:p-3.5 border border-[var(--border-color)] rounded-xl space-y-2.5">
            <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2">
              <Target className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <h3 className="font-semibold text-[var(--text-main)] text-xs">Alvos (Opcional)</h3>
            </div>
            
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)]">Alvo 1 ($)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={alvo1}
                  onChange={(e) => setAlvo1(e.target.value.replace(/[^0-9.,]/g, ''))}
                  className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)]">Alvo 2 ($)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={alvo2}
                  onChange={(e) => setAlvo2(e.target.value.replace(/[^0-9.,]/g, ''))}
                  className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-[var(--text-muted)]">Alvo 3 ($)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={alvo3}
                  onChange={(e) => setAlvo3(e.target.value.replace(/[^0-9.,]/g, ''))}
                  className="h-8 w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-2.5 text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[var(--bg-surface)] p-3 sm:p-3.5 border border-[var(--border-color)] rounded-xl space-y-2.5">
            <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2">
              <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <h3 className="font-semibold text-[var(--text-main)] text-xs">Notas</h3>
            </div>
            <textarea
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Anotações sobre a operação..."
              rows={2}
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg text-[var(--text-main)] placeholder:text-[var(--text-muted)] text-xs focus:outline-none focus:border-[var(--accent-primary-fg)] leading-relaxed resize-none"
            />
          </div>
        </div>

        {/* Buttons footer */}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3 border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
            id="btn-cancel-hold-form-submit"
          >
            Cancelar
          </button>
          
          <button
            type="submit"
            className="h-8 px-3 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
            id="btn-confirm-hold-form-submit"
          >
            {holdToEdit ? 'Salvar Alterações' : 'Registrar Hold'}
          </button>
        </div>

      </form>
    </div>
  );
}
