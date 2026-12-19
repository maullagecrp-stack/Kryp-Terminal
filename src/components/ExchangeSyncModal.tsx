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
  AlertTriangle,
  Copy
} from 'lucide-react';
import { Instituicao, FetchedExchangeTrade, FetchedExchangeBalance, Trade, Hold, ExchangeAccountCategory } from '../types';
import {
  testExchangeConnection,
  fetchExchangeTrades,
  fetchExchangeBalances,
  getExchangeProfile,
  ConnectionTestResult,
} from '../lib/exchangeApi';
import { getPrimaryAccount } from '../lib/institutionAccounts';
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
  onConnectionStatusChange?: (status: 'Conectado' | 'Erro', syncedAt?: string) => void;
  outboundIp?: string | null;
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
  onConnectionStatusChange,
  outboundIp,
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
  const [hasFetched, setHasFetched] = useState(false);
  const [fetchedTrades, setFetchedTrades] = useState<FetchedExchangeTrade[]>([]);
  const [fetchedBalances, setFetchedBalances] = useState<FetchedExchangeBalance[]>([]);
  const [fetchErrors, setFetchErrors] = useState<string[]>([]);
  const [fetchWarnings, setFetchWarnings] = useState<string[]>([]);
  const [checkedEndpoints, setCheckedEndpoints] = useState<string[]>([]);
  const [fetchGuidance, setFetchGuidance] = useState<string | undefined>(undefined);
  const [fetchIsIpError, setFetchIsIpError] = useState(false);
  const [hiddenSmallCount, setHiddenSmallCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [copiedIp, setCopiedIp] = useState(false);

  const resetFetchState = () => {
    setHasFetched(false);
    setFetchedTrades([]);
    setFetchedBalances([]);
    setFetchErrors([]);
    setFetchWarnings([]);
    setCheckedEndpoints([]);
    setFetchGuidance(undefined);
    setFetchIsIpError(false);
    setHiddenSmallCount(0);
    setSelectedIds(new Set());
  };

  // Reset e inicialização ao abrir
  useEffect(() => {
    if (isOpen && institution) {
      setTestResult(null);
      resetFetchState();
      setCoinFilter('');
      setAccountCategory('all');

      // Auto testa se já possui chaves
      if (institution.api_key && institution.api_secret) {
        void handleTestConnection();
      }
    }
  }, [isOpen, institution?.id]);

  if (!isOpen || !institution) return null;

  const hasCredentials = Boolean(institution.api_key && institution.api_secret);
  const exchangeProfile = getExchangeProfile(institution.nome);
  const effectiveIp = testResult?.outboundIp || outboundIp || null;
  const requiresSymbolForTrades =
    dataType === 'trades' &&
    (exchangeProfile.key === 'mexc' ||
      exchangeProfile.key === 'bingx' ||
      exchangeProfile.key === 'binance_us' ||
      (exchangeProfile.key === 'binance' && accountCategory === 'spot'));

  const handleCopyIp = async () => {
    if (!effectiveIp) return;
    try {
      await navigator.clipboard.writeText(effectiveIp);
      setCopiedIp(true);
      showNotification(`IP ${effectiveIp} copiado!`, 'info');
      setTimeout(() => setCopiedIp(false), 2000);
    } catch {
      showNotification('Não foi possível copiar o IP automaticamente.', 'error');
    }
  };

  // Executa teste de conexão real
  const handleTestConnection = async () => {
    setTestingConnection(true);
    try {
      const result = await testExchangeConnection(institution);
      setTestResult(result);
      onConnectionStatusChange?.(
        result.success ? 'Conectado' : 'Erro',
        result.success ? new Date().toISOString() : undefined
      );
      if (result.success) {
        showNotification(`Conexão com ${institution.nome} autenticada! (${result.latencyMs}ms)`, 'success');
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
      onConnectionStatusChange?.('Erro');
      showNotification('Falha ao testar conexão com a corretora.', 'error');
    } finally {
      setTestingConnection(false);
    }
  };

  // Busca dados reais na corretora (sem fallback fictício)
  const handleFetchData = async (overrideHideSmall?: boolean) => {
    if (!hasCredentials) {
      showNotification('Configure a API Key e Secret da instituição antes de consultar.', 'error');
      return;
    }

    const useHideSmall = overrideHideSmall !== undefined ? overrideHideSmall : hideSmallBalances;
    setLoadingData(true);
    setHasFetched(false);
    setFetchErrors([]);
    setFetchWarnings([]);
    setCheckedEndpoints([]);
    setFetchGuidance(undefined);
    setFetchIsIpError(false);
    setHiddenSmallCount(0);
    setSelectedIds(new Set());

    try {
      if (dataType === 'trades') {
        const result = await fetchExchangeTrades(institution, {
          accountCategory,
          timeframe,
          coinFilter,
        });
        setFetchedTrades(result.items);
        setFetchedBalances([]);
        setFetchErrors(result.errors);
        setFetchWarnings(result.warnings);
        setCheckedEndpoints(result.checkedEndpoints);
        setFetchGuidance(result.guidanceSolution);
        setFetchIsIpError(Boolean(result.isIpError));
        setHasFetched(true);
        setSelectedIds(new Set(result.items.map((t) => t.id)));

        if (result.checkedEndpoints.length > 0 && result.errors.length === 0) {
          onConnectionStatusChange?.('Conectado', result.fetchedAt);
        } else if (result.errors.length > 0 && result.checkedEndpoints.length === 0) {
          onConnectionStatusChange?.('Erro');
        }

        if (result.items.length > 0) {
          showNotification(`${result.items.length} operação(ões) real(is) obtida(s) da ${institution.nome}.`, 'success');
        } else if (result.errors.length > 0) {
          showNotification(result.errors[0], 'error');
        } else if (result.warnings.length > 0) {
          showNotification(result.warnings[0], 'info');
        } else {
          showNotification('Consulta concluída: nenhuma operação encontrada neste filtro.', 'info');
        }
      } else {
        const result = await fetchExchangeBalances(institution, {
          accountCategory,
          coinFilter,
          hideSmallBalances: useHideSmall,
        });
        setFetchedBalances(result.items);
        setFetchedTrades([]);
        setFetchErrors(result.errors);
        setFetchWarnings(result.warnings);
        setCheckedEndpoints(result.checkedEndpoints);
        setFetchGuidance(result.guidanceSolution);
        setFetchIsIpError(Boolean(result.isIpError));
        setHiddenSmallCount(result.hiddenSmallCount || 0);
        setHasFetched(true);
        setSelectedIds(new Set(result.items.map((b) => b.id)));

        if (result.checkedEndpoints.length > 0 && result.errors.length === 0) {
          onConnectionStatusChange?.('Conectado', result.fetchedAt);
        } else if (result.errors.length > 0 && result.checkedEndpoints.length === 0) {
          onConnectionStatusChange?.('Erro');
        }

        if (result.items.length > 0) {
          showNotification(`${result.items.length} saldo(s)/posição(ões) real(is) obtido(s) da ${institution.nome}.`, 'success');
        } else if (result.errors.length > 0) {
          showNotification(result.errors[0], 'error');
        } else if ((result.hiddenSmallCount || 0) > 0) {
          showNotification(`Nenhum ativo >= $1.00. Há ${result.hiddenSmallCount} saldo(s) pequeno(s) oculto(s).`, 'info');
        } else if (result.warnings.length > 0) {
          showNotification(result.warnings[0], 'info');
        } else {
          showNotification('Consulta concluída: nenhum saldo encontrado nesta conta.', 'info');
        }
      }
    } catch (err: any) {
      const msg = err?.message || 'Erro inesperado ao consultar a corretora.';
      setFetchErrors([msg]);
      setHasFetched(true);
      showNotification(msg, 'error');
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
  const totalUsdValue =
    dataType === 'balances'
      ? fetchedBalances.filter((b) => selectedIds.has(b.id)).reduce((acc, curr) => acc + curr.usd_value, 0)
      : fetchedTrades.filter((t) => selectedIds.has(t.id)).reduce((acc, curr) => acc + curr.valor_total, 0);

  const totalUnrealizedPnl =
    dataType === 'balances'
      ? fetchedBalances.filter((b) => selectedIds.has(b.id) && b.unrealized_pnl).reduce((acc, curr) => acc + (curr.unrealized_pnl || 0), 0)
      : 0;

  const primaryAccount = getPrimaryAccount(institution);

  const formatFeeUsd = (val: number) => {
    if (!Number.isFinite(val) || val === 0) return '$0.00';
    if (Math.abs(val) < 0.01) return `$${val.toFixed(6)}`;
    if (Math.abs(val) < 1) return `$${val.toFixed(4)}`;
    return `$${val.toFixed(2)}`;
  };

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
        const entry = t.preco;
        const lev = t.leverage && t.leverage > 1 ? t.leverage : 1;
        return {
          id: `trade-api-${crypto.randomUUID().slice(0, 8)}`,
          data_hora: t.data_hora,
          exchange: institution.nome,
          conta_corretora_id: primaryAccount?.id,
          conta_corretora_nome: primaryAccount?.nome_conta,
          moeda: t.moeda,
          preco_compra: entry,
          quantidade: lev > 1 ? Number((t.quantidade / lev).toFixed(8)) : t.quantidade,
          taxa_corretora_usd: Number((t.taxa_usd || 0).toFixed(8)),
          stop_loss: null,
          alvo_1: null,
          alvo_2: null,
          alvo_3: null,
          alvo_4: null,
          alvo_5: null,
          alvo_6: null,
          status: 'Aberto',
          pnl_realizado: 0,
          tipo_operacao: t.tipo_operacao,
          estrategia: t.estrategia_origem || (t.account_type ? `API ${t.account_type}` : 'Sincronização API'),
          notas: `Importado via API ${institution.nome} [${t.account_type || 'Geral'}] (${t.symbol}${t.role ? ` • ${t.role}` : ''})`,
          moeda_taxa: t.moeda_taxa || 'USDT',
          quantidade_taxa: t.quantidade_taxa ?? t.taxa_usd,
          alavancagem: lev,
        };
      });
    } else {
      // Converte saldos ou posições de futuros selecionadas para operações na Trade Desk
      const selected = fetchedBalances.filter(b => selectedIds.has(b.id) && !b.asset.includes('(Margem'));
      tradesToInsert = selected.map(b => {
        const entry = b.entry_price && b.entry_price > 0 ? b.entry_price : (b.current_price > 0 ? b.current_price : 0);
        const isShort = b.side === 'Short';
        const rawTicker = b.asset.split(' ')[0].replace(/USDT$|USDC$/i, '').replace(/\[.*\]/, '').trim();
        const lev = b.leverage && b.leverage > 1 ? b.leverage : 1;

        return {
          id: `trade-api-${crypto.randomUUID().slice(0, 8)}`,
          data_hora: new Date().toISOString(),
          exchange: institution.nome,
          conta_corretora_id: primaryAccount?.id,
          conta_corretora_nome: primaryAccount?.nome_conta,
          moeda: rawTicker || b.asset,
          preco_compra: entry,
          quantidade: lev > 1 ? Number((b.total / lev).toFixed(8)) : b.total,
          taxa_corretora_usd: 0,
          stop_loss: b.liquidation_price && b.liquidation_price > 0 ? b.liquidation_price : null,
          alvo_1: null,
          alvo_2: null,
          alvo_3: null,
          alvo_4: null,
          alvo_5: null,
          alvo_6: null,
          status: 'Aberto',
          pnl_realizado: 0,
          tipo_operacao: isShort ? 'Short' : 'Long',
          estrategia: b.account_type === 'Futuros' ? `Futuros ${lev}x` : 'Posição Spot',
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
      const selected = fetchedBalances.filter(b => selectedIds.has(b.id) && !b.asset.includes('(Margem'));
      holdsToInsert = selected.map(b => {
        const rawTicker = b.asset.split(' ')[0].replace(/\[.*\]/, '').trim();
        return {
          id: crypto.randomUUID(),
          data_hora: new Date().toISOString(),
          exchange: institution.nome,
          conta_corretora_id: primaryAccount?.id,
          conta_corretora_nome: primaryAccount?.nome_conta,
          moeda: rawTicker,
          tipo: 'Compra',
          preco_compra: b.entry_price && b.entry_price > 0 ? b.entry_price : b.current_price,
          quantidade: b.total,
          valor_investido: b.usd_value,
          alvo_1: null,
          alvo_2: null,
          alvo_3: null,
          notas: `Saldo ${b.account_type} sincronizado via API ${institution.nome}`
        };
      });
    } else {
      const selected = fetchedTrades.filter(t => selectedIds.has(t.id));
      holdsToInsert = selected.map(t => ({
        id: crypto.randomUUID(),
        data_hora: t.data_hora,
        exchange: institution.nome,
        conta_corretora_id: primaryAccount?.id,
        conta_corretora_nome: primaryAccount?.nome_conta,
        moeda: t.moeda,
        tipo: t.tipo === 'Venda' ? 'Venda' : 'Compra',
        preco_compra: t.preco,
        quantidade: t.quantidade,
        valor_investido: t.valor_total,
        alvo_1: null,
        alvo_2: null,
        alvo_3: null,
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
        return 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-fg)] border-[var(--border-color)]';
      case 'Bots':
        return 'bg-[var(--accent-info-soft)] text-[var(--accent-info)] border-[var(--accent-info)]/30';
      case 'Funding':
        return 'bg-[var(--accent-warn-soft)] text-[var(--accent-warn)] border-[var(--accent-warn)]/30';
      case 'Earn':
        return 'bg-[var(--accent-info-soft)] text-[var(--accent-info)] border-[var(--accent-info)]/30';
      default:
        return 'bg-[var(--bg-surface-subtle)] text-[var(--text-main)] border-[var(--border-color)]';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden animate-fade-in">
        
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-[var(--border-color)] bg-[var(--bg-surface-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-3 h-8 rounded-full shrink-0 shadow-xs"
              style={{ backgroundColor: institution.cor_hex }}
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-normal text-[var(--text-main)]">
                  Central de Sincronização & Seleção de Contas
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-normal bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/30">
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
            className="h-8 w-8 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 text-xs text-[var(--text-main)]">
          
          {/* Card de Status da Conexão */}
          <div className="bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                testResult?.success
                  ? 'bg-[var(--accent-info-soft)] text-[var(--accent-info)]'
                  : testResult && !testResult.success
                  ? 'bg-[var(--accent-destructive-soft)] text-[var(--accent-destructive)]'
                  : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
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

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-normal text-xs text-[var(--text-main)]">
                    Status da Conexão com {institution.nome}:
                  </span>
                  {hasCredentials ? (
                    <span className={`font-mono text-[11px] font-normal ${
                      testingConnection
                        ? 'text-[var(--accent-warn)]'
                        : testResult?.success
                        ? 'text-[var(--accent-info)]'
                        : testResult && !testResult.success
                        ? 'text-[var(--accent-destructive)]'
                        : 'text-[var(--accent-warn)]'
                    }`}>
                      {testingConnection
                        ? 'Autenticando...'
                        : testResult?.success
                        ? 'Conectado e Autenticado'
                        : testResult && !testResult.success
                        ? testResult.isGeoBlocked
                          ? 'Bloqueio Regional'
                          : 'Falha na Autenticação'
                        : 'Pronto para teste'}
                    </span>
                  ) : (
                    <span className="text-[var(--accent-destructive)] font-normal text-[11px]">
                      Chaves de API não cadastradas
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {testResult?.message || (hasCredentials
                    ? `Chave cadastrada: (...${institution.api_key?.slice(-6)}) • ${exchangeProfile.label} ${exchangeProfile.apiVersion}`
                    : 'Acesse o menu de edição da instituição para inserir API Key, Secret e Passphrase.')}
                </p>

                {testResult?.accountType && testResult.success && (
                  <p className="text-[10px] font-mono text-[var(--text-subtle)] mt-0.5">
                    {testResult.accountType}
                  </p>
                )}

                {testResult?.errorDetail && (
                  <p className="text-[11px] text-[var(--accent-destructive)] font-mono mt-1 bg-[var(--accent-destructive-soft)] p-1.5 rounded border border-[var(--accent-destructive)]/25">
                    {testResult.errorDetail}
                  </p>
                )}

                {testResult?.guidanceSolution && (
                  <div className="mt-2 p-2 rounded bg-[var(--accent-warn-soft)] border border-[var(--accent-warn)]/25 text-[10px] text-[var(--accent-warn)] font-sans leading-relaxed space-y-1.5">
                    <div>
                      <span className="font-medium block mb-0.5 text-[var(--accent-warn)]">
                        {testResult.success ? 'Recomendação:' : `Como resolver (${institution.nome}):`}
                      </span>
                      {testResult.guidanceSolution}
                    </div>
                    {testResult.isIpError && effectiveIp && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="font-mono text-[10px]">IP de saída: {effectiveIp}</span>
                        <button
                          type="button"
                          onClick={handleCopyIp}
                          className="h-6 px-2 rounded border border-[var(--accent-warn)]/30 bg-[var(--accent-warn-soft)] hover:opacity-90 text-[10px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedIp ? 'Copiado' : 'Copiar IP'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {testResult?.permissions && testResult.permissions.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap mt-2">
                    {testResult.permissions.map(p => (
                      <span key={p} className="inline-flex items-center gap-1 text-[10px] bg-[var(--accent-info-soft)] text-[var(--accent-info)] px-2 py-0.5 rounded border border-[var(--accent-info)]/25 font-medium">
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

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onEditInstitution && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditInstitution(institution);
                  }}
                  className="btn-secondary text-xs"
                  title="Editar chave API, Secret ou Passphrase da instituição"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[var(--accent-warn)]" />
                  Editar Chaves
                </button>
              )}

              <button
                onClick={handleTestConnection}
                disabled={testingConnection || !hasCredentials}
                className={`h-8 px-3 rounded-md font-normal text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  hasCredentials
                    ? 'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] shadow-xs'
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
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-3 sm:p-3.5 shadow-xs space-y-3">
            
            {/* 1. SELEÇÃO DA CONTA / SUBCONTA (SPOT, FUTUROS, BOTS, FUNDING) */}
            <div>
              <label className="block text-[11px] font-normal text-[var(--text-main)] uppercase tracking-wider mb-2 flex items-center gap-2">
                <WalletCards className="w-4 h-4 text-[var(--accent-info)]" />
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
                  const catId = item.id as ExchangeAccountCategory;
                  const isSelected = accountCategory === catId;
                  const isSupportedCat =
                    catId === 'all' ||
                    (dataType === 'balances'
                      ? exchangeProfile.supportedBalanceCategories.includes(catId)
                      : exchangeProfile.supportedTradeCategories.includes(catId));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAccountCategory(catId);
                        resetFetchState();
                      }}
                      title={!isSupportedCat ? `Não disponível via API para ${exchangeProfile.label}` : item.desc}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 shadow-2xs ${
                        isSelected
                          ? 'border-[var(--accent-info)] bg-[var(--accent-info-soft)] text-[var(--text-main)] ring-1 ring-[var(--accent-info)]'
                          : isSupportedCat
                          ? 'border-[var(--border-color)] bg-[var(--bg-input)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          : 'border-[var(--border-color)] bg-[var(--bg-input)]/50 text-[var(--text-muted)] opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-[var(--accent-info)]' : 'text-[var(--text-muted)]'}`} />
                        {isSelected ? (
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-info)]" />
                        ) : !isSupportedCat ? (
                          <span className="text-[9px] font-mono text-[var(--text-subtle)]">N/D</span>
                        ) : null}
                      </div>
                      <div>
                        <p className={`font-normal text-xs ${isSelected ? 'text-[var(--accent-info)]' : ''}`}>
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
                <div className="grid grid-cols-2 gap-1 bg-[var(--bg-input)] h-8 p-0.5 rounded-lg border border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => {
                      setDataType('balances');
                      resetFetchState();
                    }}
                    className={`h-7 px-2 rounded-md font-normal text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      dataType === 'balances'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] shadow-xs'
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
                      resetFetchState();
                    }}
                    className={`h-7 px-2 rounded-md font-normal text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                      dataType === 'trades'
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] shadow-xs'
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
                      className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer"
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
                    <label className="flex items-center gap-2 h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 cursor-pointer hover:border-[var(--border-hover)] transition-colors">
                      <input
                        type="checkbox"
                        checked={hideSmallBalances}
                        onChange={(e) => setHideSmallBalances(e.target.checked)}
                        className="rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0 cursor-pointer"
                      />
                      <span className="text-xs font-medium">Ocultar saldos &lt; $1.00 USD</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Filtro por moeda */}
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-normal text-[var(--text-muted)] mb-1.5">
                  {requiresSymbolForTrades ? 'Ativo / Par (obrigatório nesta API) *' : 'Filtrar Ativo Específico'}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={requiresSymbolForTrades ? 'ex: BTC, ETH, SOL...' : 'ex: BTC, ETH, SOL, BGB...'}
                    value={coinFilter}
                    onChange={(e) => setCoinFilter(e.target.value.toUpperCase())}
                    className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md pl-2.5 pr-7 text-xs uppercase font-mono focus:outline-none focus:border-[var(--accent-primary-fg)]"
                  />
                  {coinFilter && (
                    <button
                      onClick={() => setCoinFilter('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

            </div>

            {/* BOTÃO PRINCIPAL DE CONSULTAR API */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2">
              <span className="text-[11px] text-[var(--text-muted)]">
                Consulta em tempo real na conta <strong>{getCategoryLabel(accountCategory)}</strong>
              </span>

              <button
                type="button"
                onClick={() => void handleFetchData()}
                disabled={loadingData || !hasCredentials || !exchangeProfile.apiSupported}
                className="w-full sm:w-auto h-8 px-4 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-[var(--accent-primary-text)] font-normal rounded-md cursor-pointer transition-colors text-xs flex items-center justify-center gap-1.5 shadow-xs"
              >
                {loadingData ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Consultando API...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    Buscar Dados
                  </>
                )}
              </button>
            </div>
          </div>

          {/* PAINEL DE DADOS OBTIDOS COM REVISÃO E SELEÇÃO */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-3 sm:p-3.5 shadow-xs space-y-3">
            
            {/* Cabeçalho dos Resultados e Métricas */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[var(--border-color)] pb-2.5">
              <div>
                <h3 className="text-xs font-normal text-[var(--text-main)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--accent-info)]" />
                  Dados Obtidos da Corretora
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {checkedEndpoints.length > 0
                    ? `Consultado ao vivo: ${checkedEndpoints.join(' · ')}${hiddenSmallCount > 0 ? ` · ${hiddenSmallCount} saldo(s) < $1 oculto(s)` : ''}`
                    : 'Revise todos os ativos reais retornados e marque apenas os que deseja inserir na sua mesa.'}
                </p>
              </div>

              {currentList.length > 0 && (
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2 tabular-nums text-[11px] bg-[var(--bg-surface-subtle)] px-2.5 py-1 rounded-lg border border-[var(--border-color)]">
                    <span className="text-[var(--text-muted)]">Total Selecionado:</span>
                    <span className="font-normal text-[var(--text-main)]">
                      ${totalUsdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    {totalUnrealizedPnl !== 0 && (
                      <span className={`font-bold ml-1.5 ${totalUnrealizedPnl >= 0 ? 'text-[var(--color-long)]' : 'text-[var(--color-short)]'}`}>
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
                      className="text-xs text-[var(--accent-info)] hover:underline font-normal cursor-pointer"
                    >
                      {allSelected ? 'Desmarcar Todos' : 'Selecionar Todos'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Avisos parciais ou erros quando também houve dados carregados */}
            {hasFetched && !loadingData && (fetchWarnings.length > 0 || (fetchErrors.length > 0 && currentList.length > 0)) && (
              <div className="space-y-1.5">
                {fetchErrors.length > 0 && currentList.length > 0 && (
                  <div className="p-2.5 rounded-lg border border-[var(--accent-destructive)]/30 bg-[var(--accent-destructive-soft)] text-[var(--accent-destructive)] text-[11px] space-y-1">
                    {fetchErrors.map((err, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{err}</span>
                      </div>
                    ))}
                  </div>
                )}
                {fetchWarnings.length > 0 && (
                  <div className="p-2.5 rounded-lg border border-[var(--accent-warn)]/30 bg-[var(--accent-warn-soft)] text-[var(--accent-warn)] text-[11px] space-y-1">
                    {fetchWarnings.map((warn, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{warn}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {loadingData ? (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-8 h-8 text-[var(--accent-info)] animate-spin mb-2.5" />
                <p className="text-xs font-normal text-[var(--text-main)]">
                  Consultando API ({institution.nome} — {getCategoryLabel(accountCategory)})...
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Aguardando resposta assinada da corretora.
                </p>
              </div>
            ) : hasFetched && fetchErrors.length > 0 && currentList.length === 0 ? (
              <div className="p-4 border border-[var(--accent-destructive)]/30 rounded-xl bg-[var(--accent-destructive-soft)] space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-[var(--accent-destructive)] shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="text-xs font-medium text-[var(--accent-destructive)]">
                      Não foi possível obter os dados da {institution.nome}
                    </p>
                    {fetchErrors.map((err, i) => (
                      <p key={i} className="text-[11px] text-[var(--text-main)] leading-relaxed">
                        {err}
                      </p>
                    ))}
                    {fetchGuidance && (
                      <div className="mt-2 p-2 rounded bg-[var(--accent-warn-soft)] border border-[var(--accent-warn)]/25 text-[11px] text-[var(--accent-warn)] leading-relaxed space-y-1.5">
                        <p>{fetchGuidance}</p>
                        {fetchIsIpError && effectiveIp && (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px]">IP de saída: {effectiveIp}</span>
                            <button
                              type="button"
                              onClick={handleCopyIp}
                              className="h-6 px-2 rounded border border-[var(--accent-warn)]/30 bg-[var(--accent-warn-soft)] hover:opacity-90 text-[10px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              {copiedIp ? 'Copiado' : 'Copiar IP'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleFetchData()}
                    className="h-8 px-3 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Tentar novamente
                  </button>
                  {onEditInstitution && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditInstitution(institution);
                      }}
                      className="h-8 px-3 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[var(--accent-warn)]" />
                      Editar Chaves
                    </button>
                  )}
                </div>
              </div>
            ) : currentList.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-[var(--border-color)] rounded-xl bg-[var(--bg-surface-subtle)]/50 px-4">
                <Globe className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2 opacity-40" />
                <p className="text-xs font-normal text-[var(--text-main)]">
                  {hasFetched
                    ? hiddenSmallCount > 0
                      ? `Nenhum saldo igual ou superior a $1.00 (${hiddenSmallCount} saldo(s) pequeno(s) oculto(s)).`
                      : `Nenhum registro real encontrado na ${institution.nome} para esta seleção.`
                    : 'Nenhum registro carregado nesta seleção.'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 max-w-md mx-auto">
                  {hasFetched
                    ? 'A consulta retornou sem itens. Nenhum dado fictício é exibido. Ajuste a conta, o período ou o filtro se necessário.'
                    : `Clique em "Buscar Dados" acima para consultar os saldos ou ordens reais da sua conta na ${institution.nome}.`}
                </p>
                {hasFetched && hiddenSmallCount > 0 && dataType === 'balances' && (
                  <button
                    type="button"
                    onClick={() => {
                      setHideSmallBalances(false);
                      void handleFetchData(false);
                    }}
                    className="mt-3 h-8 px-3 rounded-md border border-[var(--accent-info)]/35 bg-[var(--accent-info-soft)] text-[var(--accent-info)] hover:opacity-90 text-xs cursor-pointer"
                  >
                    Mostrar todos os saldos ({hiddenSmallCount})
                  </button>
                )}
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
                          className="rounded border-[var(--border-color)] cursor-pointer accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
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
                            isSelected ? 'bg-[var(--accent-info-soft)]' : 'hover:bg-[var(--bg-surface-subtle)]'
                          }`}
                        >
                          <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(item.id)}
                              className="rounded border-[var(--border-color)] cursor-pointer accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
                            />
                          </td>
                          <td className="p-2.5 font-normal text-[var(--text-main)]">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span>{item.asset}</span>
                              {item.unrealized_pnl !== undefined && item.unrealized_pnl !== 0 && (
                                <span className={`text-[9px] px-1 py-0.5 rounded font-normal ${
                                  item.unrealized_pnl >= 0 ? 'bg-[var(--color-long-soft)] text-[var(--color-long)]' : 'bg-[var(--color-short-soft)] text-[var(--color-short)]'
                                }`}>
                                  {item.unrealized_pnl >= 0 ? '+' : ''}${item.unrealized_pnl.toFixed(2)}
                                </span>
                              )}
                              {item.liquidation_price ? (
                                <span className="text-[9px] text-[var(--accent-warn)] bg-[var(--accent-warn-soft)] px-1 py-0.5 rounded border border-[var(--accent-warn)]/25" title="Preço de Liquidação">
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
                          <td className="p-2.5 text-right text-[var(--text-muted)]" title={item.price_missing ? 'Cotação ao vivo indisponível' : undefined}>
                            {item.price_missing || item.current_price <= 0
                              ? '—'
                              : `$${item.current_price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: item.current_price < 1 ? 6 : 4 })}`}
                          </td>
                          <td className="p-2.5 text-right font-normal text-[var(--text-main)]">
                            {item.price_missing || item.current_price <= 0
                              ? '—'
                              : `$${item.usd_value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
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
                          className="rounded border-[var(--border-color)] cursor-pointer accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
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
                            isSelected ? 'bg-[var(--accent-info-soft)]' : 'hover:bg-[var(--bg-surface-subtle)]'
                          }`}
                        >
                          <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(item.id)}
                              className="rounded border-[var(--border-color)] cursor-pointer accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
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
                                ? 'bg-[var(--color-long-soft)] text-[var(--color-long)]'
                                : 'bg-[var(--color-short-soft)] text-[var(--color-short)]'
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
                          <td className="p-2.5 text-right text-[var(--text-muted)]" title={item.moeda_taxa ? `${item.quantidade_taxa ?? item.taxa_usd} ${item.moeda_taxa}` : undefined}>
                            {formatFeeUsd(item.taxa_usd)}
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
        <div className="px-4 py-2.5 border-t border-[var(--border-color)] bg-[var(--bg-surface-subtle)] flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="text-[11px] text-[var(--text-muted)]">
            {selectedIds.size > 0 ? (
              <span className="font-normal text-[var(--accent-info)]">
                ✓ {selectedIds.size} registro(s) marcado(s) • Total: ${totalUsdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            ) : (
              <span>Nenhum registro marcado. Selecione os itens acima para importar.</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={onClose}
              className="flex-1 sm:flex-none h-8 px-3 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-medium text-xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              onClick={handleInsertIntoTradeDesk}
              disabled={selectedIds.size === 0}
              className="flex-1 sm:flex-none h-8 px-3 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 text-[var(--accent-primary-text)] font-normal rounded-md transition-colors cursor-pointer text-xs flex items-center justify-center gap-1.5 shadow-xs"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Inserir na Trade Desk ({selectedIds.size})
            </button>

            <button
              onClick={handleInsertIntoHoldDesk}
              disabled={selectedIds.size === 0}
              className="flex-1 sm:flex-none h-8 px-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] disabled:opacity-40 text-[var(--text-main)] font-normal rounded-md transition-colors cursor-pointer text-xs flex items-center justify-center gap-1.5 shadow-xs"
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
