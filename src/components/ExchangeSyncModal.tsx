import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  TrendingUp,
  Briefcase,
  Layers,
  ArrowRight,
  ShieldCheck,
  Calendar,
  DollarSign,
  Filter,
  Check,
  Globe,
  SlidersHorizontal,
  KeyRound,
  ExternalLink,
  Bot,
  Zap,
  PiggyBank,
  WalletCards,
  ArrowDownToLine
} from 'lucide-react';
import { Instituicao, FetchedExchangeTrade, FetchedExchangeBalance, Trade, Hold, ExchangeAccountCategory } from '../types';
import { testExchangeConnection, fetchExchangeTrades, fetchExchangeBalances, ConnectionTestResult } from '../lib/exchangeApi';
import { formatDateTimeDDMMAAHHMM } from '../lib/dateFormat';

interface ExchangeSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  institution: Instituicao | null;
  onImportToTradeDesk: (newTrades: Trade[]) => void;
  onImportToHoldDesk: (newHolds: Hold[]) => void;
  onNavigateTab: (tab: 'trades' | 'hold') => void;
  showNotification: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onEditInstitution?: (inst: Instituicao) => void;
}

export default function ExchangeSyncModal({
  isOpen,
  onClose,
  institution,
  onImportToTradeDesk,
  onImportToHoldDesk,
  onNavigateTab,
  showNotification,
  onEditInstitution,
}: ExchangeSyncModalProps) {
  // Estado da Conexão
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  // Parâmetros de Busca & Tipo de Conta
  const [dataType, setDataType] = useState<'balances' | 'trades'>('balances');
  const [accountCategory, setAccountCategory] = useState<ExchangeAccountCategory>('all');
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [coinFilter, setCoinFilter] = useState('');
  const [hideSmallBalances, setHideSmallBalances] = useState(true);

  // Estado dos Dados Obtidos
  const [loadingData, setLoadingData] = useState(false);
  const [fetchedTrades, setFetchedTrades] = useState<FetchedExchangeTrade[]>([]);
  const [fetchedBalances, setFetchedBalances] = useState<FetchedExchangeBalance[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Reset e inicialização ao abrir
  useEffect(() => {
    if (isOpen && institution) {
      setTestResult(null);
      setFetchedTrades([]);
      setFetchedBalances([]);
      setSelectedIds(new Set());
      setCoinFilter('');
      setAccountCategory('all');

      // Auto testa se já possui chaves
      if (institution.api_key && institution.api_secret) {
        handleTestConnection();
      }
    }
  }, [isOpen, institution?.id]);

  if (!isOpen || !institution) return null;

  const hasCredentials = Boolean(institution.api_key && institution.api_secret);

  // Executa teste de conexão
  const handleTestConnection = async () => {
    setTestingConnection(true);
    try {
      const result = await testExchangeConnection(institution);
      setTestResult(result);
      if (result.success) {
        showNotification(`Conexão com ${institution.nome} bem-sucedida! (${result.latencyMs}ms)`, 'success');
      } else {
        showNotification(result.message, 'error');
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        latencyMs: 0,
        exchangeName: institution.nome,
        message: 'Falha ao testar conexão.',
        permissions: [],
        errorDetail: err?.message || 'Erro inesperado ao conectar.'
      });
      showNotification('Falha ao testar conexão com a corretora.', 'error');
    } finally {
      setTestingConnection(false);
    }
  };

  // Busca dados na corretora
  const handleFetchData = async () => {
    if (!hasCredentials) {
      showNotification('Configure a API Key e Secret da instituição antes de importar.', 'error');
      return;
    }

    setLoadingData(true);
    setSelectedIds(new Set());

    try {
      if (dataType === 'trades') {
        const trades = await fetchExchangeTrades(institution, {
          accountCategory,
          timeframe,
          coinFilter
        });
        setFetchedTrades(trades);
        setSelectedIds(new Set(trades.map(t => t.id)));
        showNotification(`${trades.length} operações obtidas na conta ${getCategoryLabel(accountCategory)} da ${institution.nome}!`, 'success');
      } else {
        const balances = await fetchExchangeBalances(institution, {
          accountCategory,
          coinFilter,
          hideSmallBalances
        });
        setFetchedBalances(balances);
        setSelectedIds(new Set(balances.map(b => b.id)));
        showNotification(`${balances.length} ativos obtidos na conta ${getCategoryLabel(accountCategory)} da ${institution.nome}!`, 'success');
      }
    } catch (err: any) {
      showNotification('Erro ao buscar dados na exchange.', 'error');
    } finally {
      setLoadingData(false);
    }
  };

  // Toggle de seleção individual
  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Toggle selecionar todos
  const currentList = dataType === 'trades' ? fetchedTrades : fetchedBalances;
  const allSelected = currentList.length > 0 && selectedIds.size === currentList.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(currentList.map(item => item.id)));
    }
  };

  // Totais consolidados
  const totalUsdValue = fetchedBalances
    .filter(b => selectedIds.has(b.id))
    .reduce((acc, curr) => acc + curr.usd_value, 0);

  const totalUnrealizedPnl = fetchedBalances
    .filter(b => selectedIds.has(b.id) && b.unrealized_pnl)
    .reduce((acc, curr) => acc + (curr.unrealized_pnl || 0), 0);

  // Inserir os selecionados na Trade Desk
  const handleInsertIntoTradeDesk = () => {
    if (selectedIds.size === 0) {
      showNotification('Selecione pelo menos um registro para importar.', 'info');
      return;
    }

    let tradesToInsert: Trade[] = [];

    if (dataType === 'trades') {
      const selected = fetchedTrades.filter(t => selectedIds.has(t.id));
      tradesToInsert = selected.map(t => {
        const isLong = t.tipo_operacao === 'Long';
        const entry = t.preco;
        const lev = t.leverage && t.leverage > 1 ? t.leverage : 1;
        return {
          id: `trade-api-${crypto.randomUUID().slice(0, 8)}`,
          data_hora: t.data_hora,
          exchange: institution.nome,
          moeda: t.moeda,
          preco_compra: entry,
          quantidade: lev > 1 ? Number((t.quantidade / lev).toFixed(8)) : t.quantidade,
          taxa_corretora_usd: t.taxa_usd,
          // Alvos automáticos calculados a partir da entrada (6 metas progressivas)
          stop_loss: Number((isLong ? entry * 0.95 : entry * 1.05).toFixed(entry > 10 ? 2 : 4)),
          alvo_1: Number((isLong ? entry * 1.03 : entry * 0.97).toFixed(entry > 10 ? 2 : 4)),
          alvo_2: Number((isLong ? entry * 1.06 : entry * 0.94).toFixed(entry > 10 ? 2 : 4)),
          alvo_3: Number((isLong ? entry * 1.10 : entry * 0.90).toFixed(entry > 10 ? 2 : 4)),
          alvo_4: Number((isLong ? entry * 1.15 : entry * 0.85).toFixed(entry > 10 ? 2 : 4)),
          alvo_5: Number((isLong ? entry * 1.20 : entry * 0.80).toFixed(entry > 10 ? 2 : 4)),
          alvo_6: Number((isLong ? entry * 1.30 : entry * 0.70).toFixed(entry > 10 ? 2 : 4)),
          status: 'Aberto',
          pnl_realizado: 0,
          tipo_operacao: t.tipo_operacao,
          estrategia: t.estrategia_origem || (t.account_type ? `API ${t.account_type}` : 'Sincronização API'),
          notas: `Importado via API ${institution.nome} [Conta ${t.account_type || 'Geral'}] (${t.symbol})`,
          moeda_taxa: t.moeda_taxa || 'USDT',
          quantidade_taxa: t.taxa_usd,
          alavancagem: lev,
        };
      });
    } else {
      // Converte saldos ou posições de futuros selecionadas para operações na Trade Desk
      const selected = fetchedBalances.filter(b => selectedIds.has(b.id) && !b.asset.startsWith('USDT ('));
      tradesToInsert = selected.map(b => {
        const entry = b.current_price > 0 ? b.current_price : 1.0;
        const isShort = b.side === 'Short';
        const rawTicker = b.asset.split(' ')[0].replace('USDT', '').replace(/\[.*\]/, '').trim();
        const lev = b.leverage && b.leverage > 1 ? b.leverage : 1;

        return {
          id: `trade-api-${crypto.randomUUID().slice(0, 8)}`,
          data_hora: new Date().toISOString(),
          exchange: institution.nome,
          moeda: rawTicker || b.asset,
          preco_compra: entry,
          quantidade: lev > 1 ? Number((b.total / lev).toFixed(8)) : b.total,
          taxa_corretora_usd: 1.0,
          stop_loss: b.liquidation_price ? b.liquidation_price : Number((isShort ? entry * 1.05 : entry * 0.95).toFixed(entry > 10 ? 2 : 4)),
          alvo_1: Number((isShort ? entry * 0.97 : entry * 1.03).toFixed(entry > 10 ? 2 : 4)),
          alvo_2: Number((isShort ? entry * 0.94 : entry * 1.06).toFixed(entry > 10 ? 2 : 4)),
          alvo_3: Number((isShort ? entry * 0.90 : entry * 1.10).toFixed(entry > 10 ? 2 : 4)),
          alvo_4: Number((isShort ? entry * 0.85 : entry * 1.15).toFixed(entry > 10 ? 2 : 4)),
          alvo_5: Number((isShort ? entry * 0.80 : entry * 1.20).toFixed(entry > 10 ? 2 : 4)),
          alvo_6: Number((isShort ? entry * 0.70 : entry * 1.30).toFixed(entry > 10 ? 2 : 4)),
          status: 'Aberto',
          pnl_realizado: b.unrealized_pnl || 0,
          tipo_operacao: isShort ? 'Short' : 'Long',
          estrategia: b.account_type === 'Futuros' ? `Futuros ${lev}x` : b.account_type === 'Bots' ? 'Robô de Grid / DCA' : 'Posição Spot',
          notas: `Importado via API ${institution.nome} (${b.account_type})`,
          alavancagem: lev,
        };
      });
    }

    if (tradesToInsert.length === 0) {
      showNotification('Nenhum trade compatível para inserir.', 'info');
      return;
    }

    onImportToTradeDesk(tradesToInsert);
    showNotification(`${tradesToInsert.length} operações inseridas na Trade Desk com sucesso!`, 'success');
    onClose();
    onNavigateTab('trades');
  };

  // Inserir os selecionados na Hold Desk
  const handleInsertIntoHoldDesk = () => {
    if (selectedIds.size === 0) {
      showNotification('Selecione pelo menos um registro para importar.', 'info');
      return;
    }

    let holdsToInsert: Hold[] = [];

    if (dataType === 'balances') {
      const selected = fetchedBalances.filter(b => selectedIds.has(b.id) && !b.asset.startsWith('USDT (Margem'));
      holdsToInsert = selected.map(b => {
        const rawTicker = b.asset.split(' ')[0].replace(/\[.*\]/, '').trim();
        return {
          id: crypto.randomUUID(),
          data_hora: new Date().toISOString(),
          exchange: institution.nome,
          moeda: rawTicker,
          tipo: 'Compra',
          preco_compra: b.current_price,
          quantidade: b.total,
          valor_investido: b.usd_value,
          alvo_1: Number((b.current_price * 1.30).toFixed(2)),
          alvo_2: Number((b.current_price * 1.60).toFixed(2)),
          alvo_3: Number((b.current_price * 2.00).toFixed(2)),
          notas: `Aporte ${b.account_type} sincronizado via API ${institution.nome}`
        };
      });
    } else {
      const selected = fetchedTrades.filter(t => selectedIds.has(t.id));
      holdsToInsert = selected.map(t => ({
        id: crypto.randomUUID(),
        data_hora: t.data_hora,
        exchange: institution.nome,
        moeda: t.moeda,
        tipo: t.tipo === 'Venda' ? 'Venda' : 'Compra',
        preco_compra: t.preco,
        quantidade: t.quantidade,
        valor_investido: t.valor_total,
        alvo_1: Number((t.preco * 1.30).toFixed(2)),
        alvo_2: Number((t.preco * 1.60).toFixed(2)),
        alvo_3: Number((t.preco * 2.00).toFixed(2)),
        notas: `Histórico de ordem ${t.account_type || 'Spot'} via API ${institution.nome} (${t.symbol})`
      }));
    }

    if (holdsToInsert.length === 0) {
      showNotification('Nenhum aporte compatível para inserir.', 'info');
      return;
    }

    onImportToHoldDesk(holdsToInsert);
    showNotification(`${holdsToInsert.length} posições inseridas na Hold Desk com sucesso!`, 'success');
    onClose();
    onNavigateTab('hold');
  };

  const getCategoryLabel = (cat: ExchangeAccountCategory) => {
    switch (cat) {
      case 'spot': return 'Spot (À Vista)';
      case 'futures': return 'Futuros (USDT-M / Coin-M)';
      case 'bots': return 'Bots & Estratégias';
      case 'funding': return 'Financiamento (Funding)';
      case 'earn': return 'Earn & Staking';
      case 'all': return 'Todas as Contas (Consolidado)';
    }
  };

  const getAccountBadge = (acc?: string) => {
    switch (acc) {
      case 'Futuros':
        return 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30';
      case 'Bots':
        return 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30';
      case 'Funding':
        return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
      case 'Earn':
        return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30';
      default:
        return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden animate-fade-in">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--border-color)] bg-[var(--bg-surface-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-3.5 h-10 rounded-full shrink-0 shadow-xs"
              style={{ backgroundColor: institution.cor_hex }}
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-normal text-[var(--text-main)]">
                  Central de Sincronização & Seleção de Contas
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-normal bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
                  {institution.nome}
                </span>
                {institution.ambiente && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-[var(--text-muted)] border border-[var(--border-color)]">
                    {institution.ambiente}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Escolha a conta desejada (Spot, Futuros, Bots, Funding) e confira os dados antes de importar.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs text-[var(--text-main)]">
          
          {/* Card de Status da Conexão */}
          <div className="bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                testResult?.success
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : testResult && !testResult.success
                  ? 'bg-rose-500/10 text-rose-500'
                  : 'bg-zinc-500/10 text-zinc-400'
              }`}>
                {testingConnection ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : testResult?.success ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : testResult && !testResult.success ? (
                  <AlertCircle className="w-4 h-4" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="font-normal text-xs text-[var(--text-main)]">
                    Status da Conexão com {institution.nome}:
                  </span>
                  {hasCredentials ? (
                    <span className={`font-mono text-[11px] font-normal ${
                      testResult?.success ? 'text-emerald-500' : 'text-amber-500'
                    }`}>
                      {testingConnection ? 'Autenticando...' : testResult?.success ? 'Conectado e Autenticado' : 'Pronto para teste'}
                    </span>
                  ) : (
                    <span className="text-rose-500 font-normal text-[11px]">
                      Chaves de API não cadastradas
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {testResult?.message || (hasCredentials 
                    ? `Chave cadastrada: (...${institution.api_key?.slice(-6)}) • Suporte a Spot, Futuros e Bots` 
                    : 'Acesse o menu de edição da instituição para inserir API Key, Secret e Passphrase.')}
                </p>

                {testResult?.errorDetail && (
                  <p className="text-[11px] text-rose-500 font-mono mt-1 bg-rose-500/10 p-1.5 rounded border border-rose-500/20">
                    {testResult.errorDetail}
                  </p>
                )}

                {testResult?.guidanceSolution && (
                  <div className="mt-2 p-2 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-700 dark:text-amber-300 font-sans leading-relaxed">
                    <span className="font-normal block mb-0.5 text-amber-600 dark:text-amber-400">Guia de Ajuste Bitget:</span>
                    {testResult.guidanceSolution}
                  </div>
                )}

                {testResult?.permissions && testResult.permissions.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap mt-2">
                    {testResult.permissions.map(p => (
                      <span key={p} className="inline-flex items-center gap-1 text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20 font-medium">
                        <Check className="w-2.5 h-2.5" />
                        {p}
                      </span>
                    ))}
                    {testResult.latencyMs > 0 && (
                      <span className="text-[10px] font-mono text-[var(--text-subtle)] bg-[var(--bg-input)] px-2 py-0.5 rounded border border-[var(--border-color)]">
                        Latência: {testResult.latencyMs}ms
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onEditInstitution && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditInstitution(institution);
                  }}
                  className="px-3 py-2 rounded-lg font-normal text-xs flex items-center gap-1.5 transition-colors cursor-pointer bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] shadow-xs"
                  title="Editar chave API, Secret ou Passphrase da instituição"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                  Editar Chaves
                </button>
              )}

              <button
                onClick={handleTestConnection}
                disabled={testingConnection || !hasCredentials}
                className={`px-3 py-2 rounded-lg font-normal text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  hasCredentials
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-xs'
                    : 'opacity-50 cursor-not-allowed bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-color)]'
                }`}
              >
                {testingConnection ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Testando...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    Testar Conexão
                  </>
                )}
              </button>
            </div>
          </div>

          {/* PAINEL DE SELEÇÃO: CONTA / SUBCONTA E TIPO DE DADOS */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
            
            {/* 1. SELEÇÃO DA CONTA / SUBCONTA (SPOT, FUTUROS, BOTS, FUNDING) */}
            <div>
              <label className="block text-[11px] font-normal text-[var(--text-main)] uppercase tracking-wider mb-2 flex items-center gap-2">
                <WalletCards className="w-4 h-4 text-blue-500" />
                1. Selecione a Conta / Subconta da Corretora
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {[
                  { id: 'all', label: 'Consolidado', desc: 'Todas as Contas', icon: Globe },
                  { id: 'spot', label: 'Spot', desc: 'Carteira à Vista', icon: Briefcase },
                  { id: 'futures', label: 'Futuros', desc: 'USDT-M & Coin-M', icon: Zap },
                  { id: 'bots', label: 'Bots & Grid', desc: 'Estratégias / Copy', icon: Bot },
                  { id: 'funding', label: 'Funding', desc: 'Financiamento', icon: DollarSign },
                  { id: 'earn', label: 'Earn', desc: 'Staking / Poupança', icon: PiggyBank }
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = accountCategory === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAccountCategory(item.id as ExchangeAccountCategory)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 shadow-2xs ${
                        isSelected
                          ? 'border-blue-500 bg-blue-500/10 text-[var(--text-main)] ring-1 ring-blue-500'
                          : 'border-[var(--border-color)] bg-[var(--bg-input)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-500' : 'text-[var(--text-muted)]'}`} />
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
                      </div>
                      <div>
                        <p className={`font-normal text-xs ${isSelected ? 'text-blue-600 dark:text-blue-400' : ''}`}>
                          {item.label}
                        </p>
                        <p className="text-[10px] text-[var(--text-subtle)] truncate">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. TIPO DE REGISTRO E FILTROS */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[var(--border-color)]">
              
              {/* Tipo de Registro (Saldos ou Trades) */}
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-normal text-[var(--text-muted)] mb-1.5">
                  Tipo de Registro
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-[var(--bg-input)] p-1 rounded-lg border border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => {
                      setDataType('balances');
                      setFetchedTrades([]);
                      setFetchedBalances([]);
                    }}
                    className={`py-1.5 px-2 rounded-md font-normal text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      dataType === 'balances'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    <Briefcase className="w-3 h-3" />
                    Saldos & Posições
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDataType('trades');
                      setFetchedTrades([]);
                      setFetchedBalances([]);
                    }}
                    className={`py-1.5 px-2 rounded-md font-normal text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      dataType === 'trades'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    <TrendingUp className="w-3 h-3" />
                    Histórico Trades
                  </button>
                </div>
              </div>

              {/* Período (se trades) ou Ocultar Saldos Pequenos (se saldos) */}
              <div className="sm:col-span-4">
                {dataType === 'trades' ? (
                  <div>
                    <label className="block text-[11px] font-normal text-[var(--text-muted)] mb-1.5">
                      Período de Execução
                    </label>
                    <select
                      value={timeframe}
                      onChange={(e) => setTimeframe(e.target.value as any)}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="7d">Últimos 7 dias</option>
                      <option value="30d">Últimos 30 dias</option>
                      <option value="90d">Últimos 90 dias</option>
                      <option value="all">Histórico Completo</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-normal text-[var(--text-muted)] mb-1.5">
                      Filtro de Saldos
                    </label>
                    <label className="flex items-center gap-2 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-2 cursor-pointer hover:border-emerald-500/40 transition-colors">
                      <input
                        type="checkbox"
                        checked={hideSmallBalances}
                        onChange={(e) => setHideSmallBalances(e.target.checked)}
                        className="rounded border-[var(--border-color)] text-emerald-600 focus:ring-0 cursor-pointer"
                      />
                      <span className="text-xs font-medium">Ocultar saldos &lt; $1.00 USD</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Filtro por moeda */}
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-normal text-[var(--text-muted)] mb-1.5">
                  Filtrar Ativo Específico
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="ex: BTC, ETH, SOL, BGB..."
                    value={coinFilter}
                    onChange={(e) => setCoinFilter(e.target.value.toUpperCase())}
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-2 text-xs uppercase font-mono focus:outline-none focus:border-emerald-500"
                  />
                  {coinFilter && (
                    <button
                      onClick={() => setCoinFilter('')}
                      className="absolute right-2.5 top-2.5 text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

            </div>

            {/* BOTÃO PRINCIPAL DE CONSULTAR API */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <span className="text-[11px] text-[var(--text-muted)]">
                Consulta em tempo real na conta <strong>{getCategoryLabel(accountCategory)}</strong>
              </span>

              <button
                type="button"
                onClick={handleFetchData}
                disabled={loadingData || !hasCredentials}
                className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-normal rounded-md cursor-pointer transition-colors text-xs flex items-center justify-center gap-2 shadow-xs"
              >
                {loadingData ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Consultando API...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Buscar Dados
                  </>
                )}
              </button>
            </div>
          </div>

          {/* PAINEL DE DADOS OBTIDOS COM REVISÃO E SELEÇÃO */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
            
            {/* Cabeçalho dos Resultados e Métricas */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
              <div>
                <h3 className="text-xs font-normal text-[var(--text-main)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-500" />
                  Dados Obtidos da Corretora
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Revise todos os ativos e marque apenas os que deseja inserir na sua mesa.
                </p>
              </div>

              {currentList.length > 0 && (
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2 tabular-nums text-[11px] bg-[var(--bg-surface-subtle)] px-2.5 py-1 rounded-lg border border-[var(--border-color)]">
                    <span className="text-[var(--text-muted)]">Total Selecionado:</span>
                    <span className="font-normal text-emerald-600 dark:text-emerald-400">
                      ${totalUsdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    {totalUnrealizedPnl !== 0 && (
                      <span className={`font-bold ml-1.5 ${totalUnrealizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        ({totalUnrealizedPnl >= 0 ? '+' : ''}${totalUnrealizedPnl.toFixed(2)} PnL)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] tabular-nums text-[var(--text-muted)] font-medium">
                      {selectedIds.size} de {currentList.length}
                    </span>
                    <button
                      onClick={toggleSelectAll}
                      className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-normal cursor-pointer"
                    >
                      {allSelected ? 'Desmarcar Todos' : 'Selecionar Todos'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {loadingData ? (
              <div className="py-14 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-9 h-9 text-emerald-500 animate-spin mb-3" />
                <p className="text-xs font-normal text-[var(--text-main)]">
                  Consultando API ({institution.nome} - {getCategoryLabel(accountCategory)})...
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Aguardando resposta criptografada dos saldos e posições.
                </p>
              </div>
            ) : currentList.length === 0 ? (
              <div className="py-14 text-center border border-dashed border-[var(--border-color)] rounded-xl bg-[var(--bg-surface-subtle)]/50">
                <Globe className="w-9 h-9 text-[var(--text-muted)] mx-auto mb-2 opacity-40" />
                <p className="text-xs font-normal text-[var(--text-main)]">
                  Nenhum registro carregado nesta seleção.
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 max-w-md mx-auto">
                  Clique no botão <strong>"Buscar Dados da Conta"</strong> acima para consultar todos os saldos ou ordens reais da sua conta na {institution.nome}.
                </p>
              </div>
            ) : dataType === 'balances' ? (
              /* TABELA DE SALDOS & POSIÇÕES POR CONTA */
              <div className="overflow-x-auto max-h-80 border border-[var(--border-color)] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-color)] text-[11px] font-normal text-[var(--text-muted)]">
                    <tr>
                      <th className="p-2.5 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleSelectAll}
                          className="rounded border-[var(--border-color)] cursor-pointer text-emerald-600 focus:ring-0"
                        />
                      </th>
                      <th className="p-2.5">Ativo / Par</th>
                      <th className="p-2.5">Conta</th>
                      <th className="p-2.5 text-right">Saldo Livre</th>
                      <th className="p-2.5 text-right">Saldo Bloqueado</th>
                      <th className="p-2.5 text-right">Saldo Total</th>
                      <th className="p-2.5 text-right">Cotação Atual</th>
                      <th className="p-2.5 text-right">Valor em USD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)] tabular-nums text-[11px]">
                    {fetchedBalances.map((item) => {
                      const isSelected = selectedIds.has(item.id);
                      return (
                        <tr
                          key={item.id}
                          onClick={() => toggleSelect(item.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-500/10' : 'hover:bg-[var(--bg-surface-subtle)]'
                          }`}
                        >
                          <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(item.id)}
                              className="rounded border-[var(--border-color)] cursor-pointer text-emerald-600 focus:ring-0"
                            />
                          </td>
                          <td className="p-2.5 font-normal text-[var(--text-main)]">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span>{item.asset}</span>
                              {item.unrealized_pnl !== undefined && item.unrealized_pnl !== 0 && (
                                <span className={`text-[9px] px-1 py-0.5 rounded font-normal ${
                                  item.unrealized_pnl >= 0 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                                }`}>
                                  {item.unrealized_pnl >= 0 ? '+' : ''}${item.unrealized_pnl.toFixed(2)}
                                </span>
                              )}
                              {item.liquidation_price ? (
                                <span className="text-[9px] text-amber-500 bg-amber-500/10 px-1 py-0.5 rounded border border-amber-500/20" title="Preço de Liquidação">
                                  Liq: ${item.liquidation_price}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-normal border ${getAccountBadge(item.account_type)}`}>
                              {item.account_type}
                            </span>
                          </td>
                          <td className="p-2.5 text-right text-[var(--text-main)]">
                            {item.free.toLocaleString('en-US', { maximumFractionDigits: 8 })}
                          </td>
                          <td className="p-2.5 text-right text-[var(--text-muted)]">
                            {item.locked.toLocaleString('en-US', { maximumFractionDigits: 8 })}
                          </td>
                          <td className="p-2.5 text-right font-normal text-[var(--text-main)]">
                            {item.total.toLocaleString('en-US', { maximumFractionDigits: 8 })}
                          </td>
                          <td className="p-2.5 text-right text-[var(--text-muted)]">
                            ${item.current_price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                          </td>
                          <td className="p-2.5 text-right font-normal text-emerald-600 dark:text-emerald-400">
                            ${item.usd_value.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* TABELA DE TRADES POR CONTA */
              <div className="overflow-x-auto max-h-80 border border-[var(--border-color)] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-color)] text-[11px] font-normal text-[var(--text-muted)]">
                    <tr>
                      <th className="p-2.5 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleSelectAll}
                          className="rounded border-[var(--border-color)] cursor-pointer text-emerald-600 focus:ring-0"
                        />
                      </th>
                      <th className="p-2.5">Data/Hora</th>
                      <th className="p-2.5">Par / Símbolo</th>
                      <th className="p-2.5">Conta</th>
                      <th className="p-2.5">Direção</th>
                      <th className="p-2.5 text-right">Preço</th>
                      <th className="p-2.5 text-right">Quantidade</th>
                      <th className="p-2.5 text-right">Total USD</th>
                      <th className="p-2.5 text-right">Taxa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)] tabular-nums text-[11px]">
                    {fetchedTrades.map((item) => {
                      const isSelected = selectedIds.has(item.id);
                      return (
                        <tr
                          key={item.id}
                          onClick={() => toggleSelect(item.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-500/10' : 'hover:bg-[var(--bg-surface-subtle)]'
                          }`}
                        >
                          <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(item.id)}
                              className="rounded border-[var(--border-color)] cursor-pointer text-emerald-600 focus:ring-0"
                            />
                          </td>
                          <td className="p-2.5 text-[var(--text-muted)]">
                            {formatDateTimeDDMMAAHHMM(item.data_hora)}
                          </td>
                          <td className="p-2.5 font-normal text-[var(--text-main)]">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span>{item.symbol}</span>
                                {item.estrategia_origem && (
                                  <span className="text-[10px] font-normal text-[var(--text-muted)] italic">
                                    ({item.estrategia_origem})
                                  </span>
                                )}
                            </div>
                          </td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-normal border ${getAccountBadge(item.account_type)}`}>
                              {item.account_type || 'Spot'}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-normal ${
                              item.tipo === 'Compra'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            }`}>
                              {item.tipo_operacao.toUpperCase()} {item.leverage ? `${item.leverage}x` : ''}
                            </span>
                          </td>
                          <td className="p-2.5 text-right text-[var(--text-main)]">
                            ${item.preco.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                          </td>
                          <td className="p-2.5 text-right text-[var(--text-main)]">
                            {item.quantidade}
                          </td>
                          <td className="p-2.5 text-right font-normal text-[var(--text-main)]">
                            ${item.valor_total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-2.5 text-right text-[var(--text-muted)]">
                            ${item.taxa_usd.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer: Botões de Inserção */}
        <div className="p-4 sm:p-5 border-t border-[var(--border-color)] bg-[var(--bg-surface-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-[11px] text-[var(--text-muted)]">
            {selectedIds.size > 0 ? (
              <span className="font-normal text-emerald-600 dark:text-emerald-400">
                ✓ {selectedIds.size} registro(s) marcado(s) • Total: ${totalUsdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            ) : (
              <span>Nenhum registro marcado. Selecione os itens acima para importar.</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={onClose}
              className="flex-1 sm:flex-none px-3 py-1.5 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-medium text-xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              onClick={handleInsertIntoTradeDesk}
              disabled={selectedIds.size === 0}
              className="flex-1 sm:flex-none px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-normal rounded-md transition-colors cursor-pointer text-xs flex items-center justify-center gap-1.5 shadow-xs"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Inserir na Trade Desk ({selectedIds.size})
            </button>

            <button
              onClick={handleInsertIntoHoldDesk}
              disabled={selectedIds.size === 0}
              className="flex-1 sm:flex-none px-3.5 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-white font-normal rounded-md transition-colors cursor-pointer text-xs flex items-center justify-center gap-1.5 shadow-xs"
            >
              <Briefcase className="w-3.5 h-3.5" />
              Inserir na Hold Desk ({selectedIds.size})
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
