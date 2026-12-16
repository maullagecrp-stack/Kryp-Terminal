import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Plus,
  Download,
  Upload,
  Target,
  Play,
  CheckCircle2,
  XCircle,
  Trash2,
  Database,
  Grid,
  Info,
  Layers2,
  FileCheck2,
  Building2,
  Sun,
  Moon,
  Settings,
  ChevronDown,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from 'lucide-react';
import DashboardView from './components/DashboardView';
import PriceAlertsBanner from './components/PriceAlertsBanner';
import PortfolioTickerCarousel from './components/PortfolioTickerCarousel';
import { Trade, CoinPrice, TradeStatus, Instituicao, InstituicaoConta, InstituicaoTipo, Hold, PendingExitRequest } from './types';
import { initialCoinPrices, initialInstitutions } from './data/mockData';
import { quantfuryTrades, quantfuryHoldRecords } from './data/quantfuryData';
import {
  binanceHoldCsvRecords20261213,
  BINANCE_HOLD_ACCOUNT_ID,
  BINANCE_HOLD_ACCOUNT_NAME,
} from './data/binancePositions';
import {
  bitgetHoldPrincipalRecords20261215,
  BITGET_PRINCIPAL_ACCOUNT_ID,
  BITGET_PRINCIPAL_ACCOUNT_NAME,
} from './data/bitgetPositions';
import { Briefcase } from 'lucide-react';
import { updateTrade } from './actions/trades';
import { detectIconFromName } from './components/InstitutionIcon';
import {
  createDefaultAccountForInstitution,
  ensureInstitutionHasDefaultAccount,
  getPrimaryAccount,
  normalizeInstitutionsList,
  resolveRecordAccount,
} from './lib/institutionAccounts';
import { fetchLiveCoinPrices } from './lib/priceUpdater';
import { DisplayCurrency, getTradeLeverage } from './lib/portfolioMath';
import { findMatchingOpenTrade, mergeOpenTradePosition, consolidateOpenTrades, collectTradeAlertTriggers } from './lib/tradeMerge';
import {
  createBackupPayload,
  validateAndParseBackup,
  mergeById,
  CryptoTrackBackupPayload,
  BackupValidationSummary,
  MAX_BACKUP_FILE_BYTES,
} from './lib/backupManager';
import { fetchUsdBrlQuote, getCachedUsdBrlRate, UsdBrlQuote } from './lib/currencyService';
import { subscribeLivePriceStream, StreamTransportStatus } from './lib/wsPriceStream';
import { formatDateTimeDDMMAAHHMM } from './lib/dateFormat';

import DBBlueprint from './components/DBBlueprint';
import InstitutionsManager from './components/InstitutionsManager';
import NewTradeForm from './components/NewTradeForm';
import CSVImporter from './components/CSVImporter';
import TradeDeskView from './components/TradeDeskView';
import HoldDeskView from './components/HoldDeskView';
import NewHoldForm from './components/NewHoldForm';

const initialHolds: Hold[] = [];

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('@kryp:theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'dark';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('@kryp:theme', theme);
  }, [theme]);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    confirmText: 'Confirmar',
    onConfirm: () => {},
  });

  const handleClearTrades = () => {
    setTrades([]);
    localStorage.setItem('@kryp-terminal:trades', JSON.stringify([]));
    showNotification('Todos os trades foram apagados com sucesso.', 'info');
  };

  const handleClearHolds = () => {
    setHolds([]);
    localStorage.setItem('@kryp-terminal:holds', JSON.stringify([]));
    showNotification('Todos os registros de Hold foram apagados com sucesso.', 'info');
  };

  const handleClearAllData = () => {
    setTrades([]);
    setHolds([]);
    localStorage.setItem('@kryp-terminal:trades', JSON.stringify([]));
    localStorage.setItem('@kryp-terminal:holds', JSON.stringify([]));
    showNotification('Todos os dados foram limpos com sucesso. O terminal está pronto para dados reais!', 'success');
  };

  const [activeTab, setActiveTab] = useState<'dashboard' | 'trades' | 'blueprint' | 'instituicoes' | 'dados' | 'new-trade' | 'hold' | 'new-hold'>('dashboard');
  const [trades, setTrades] = useState<Trade[]>(() => {
    if (typeof window !== 'undefined') {
      const savedTrades = localStorage.getItem('@kryp-terminal:trades');
      if (savedTrades !== null) {
        try {
          const parsed = JSON.parse(savedTrades);
          if (Array.isArray(parsed)) {
            // Remove quaisquer trades fictícios de exemplo (mock-1, mock-2, etc.)
            return parsed.filter((t: any) => !t.id?.toString().startsWith('mock-'));
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
    return quantfuryTrades;
  });

  useEffect(() => {
    localStorage.setItem('@kryp-terminal:trades', JSON.stringify(trades));
  }, [trades]);

  const [tradeToEdit, setTradeToEdit] = useState<Trade | null>(null);
  const [holdToEdit, setHoldToEdit] = useState<Hold | null>(null);
  const [pendingExitQueue, setPendingExitQueue] = useState<PendingExitRequest[]>([]);

  const [holds, setHolds] = useState<Hold[]>(() => {
    if (typeof window !== 'undefined') {
      const savedHolds = localStorage.getItem('@kryp-terminal:holds');
      if (savedHolds !== null) {
        try {
          const parsed = JSON.parse(savedHolds);
          if (Array.isArray(parsed)) {
            // Remove quaisquer holds fictícios de exemplo (hold-btc-1, etc.) e lotes desfeitos
            return parsed.filter(
              (h: any) =>
                !h.id?.toString().startsWith('hold-') &&
                !h.id?.toString().startsWith('binance-hold-20261213-') &&
                !h.id?.toString().startsWith('bitget-hold-principal-20261215-')
            );
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
    return [...bitgetHoldPrincipalRecords20261215, ...binanceHoldCsvRecords20261213, ...quantfuryHoldRecords];
  });

  useEffect(() => {
    localStorage.setItem('@kryp-terminal:holds', JSON.stringify(holds));
  }, [holds]);

  const [coinPrices, setCoinPrices] = useState<CoinPrice[]>(initialCoinPrices);

  const [institutions, setInstitutions] = useState<Instituicao[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('@kryp-terminal:institutions');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Garante que a Quantfury esteja na lista de instituições
            const hasQf = parsed.some((i: any) => i.nome?.toLowerCase() === 'quantfury');
            let working = parsed;
            if (!hasQf) {
              const qfInst: Instituicao = {
                id: 'inst-quantfury',
                nome: 'Quantfury',
                tipo: 'CEX',
                cor_hex: '#00D1FF',
                icone: 'quantfury',
                created_at: '2024-01-06T10:00:00Z',
              };
              working = [qfInst, ...parsed];
            }
            // Enriquecer registros legados sem icone e garantir conta padrão editável
            const enriched = normalizeInstitutionsList(
              working.map((inst: Instituicao) => {
                if (!inst.icone) {
                  const detected = detectIconFromName(inst.nome);
                  if (detected) return { ...inst, icone: detected };
                }
                return inst;
              })
            );
            localStorage.setItem('@kryp-terminal:institutions', JSON.stringify(enriched));
            return enriched;
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
    return initialInstitutions;
  });

  useEffect(() => {
    localStorage.setItem('@kryp-terminal:institutions', JSON.stringify(institutions));
  }, [institutions]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const seedKey = '@kryp-terminal:seed-binance-hold-csv-2026-12-13';
    if (localStorage.getItem(seedKey) === 'done') return;
    localStorage.setItem(seedKey, 'done');

    const existingBinance = institutions.find((i) => i.nome.trim().toLowerCase() === 'binance');
    const existingHoldAcc = existingBinance?.contas?.find(
      (acc) => acc.id === BINANCE_HOLD_ACCOUNT_ID || acc.nome_conta.trim().toLowerCase() === 'hold'
    );
    const resolvedAccountId = existingHoldAcc?.id || BINANCE_HOLD_ACCOUNT_ID;
    const resolvedAccountName = existingHoldAcc?.nome_conta || BINANCE_HOLD_ACCOUNT_NAME;

    if (!existingBinance || !existingHoldAcc) {
      setInstitutions((prev) => {
        const binanceIdx = prev.findIndex((i) => i.nome.trim().toLowerCase() === 'binance');
        const newHoldAccount: InstituicaoConta = {
          id: resolvedAccountId,
          nome_conta: resolvedAccountName,
          codigo_id: '',
          data_abertura: '2026-12-13',
          email: '',
          referencia: '',
          is_padrao: false,
          created_at: '2026-12-13T12:00:00Z',
        };

        if (binanceIdx === -1) {
          const binanceInst = ensureInstitutionHasDefaultAccount({
            id: 'inst-binance',
            nome: 'Binance',
            tipo: 'CEX',
            cor_hex: '#F3BA2F',
            icone: 'binance',
            created_at: '2026-06-14T10:00:00Z',
            native_coin: 'BNB',
            contas: [
              createDefaultAccountForInstitution('inst-binance', '2026-06-14T10:00:00Z'),
              newHoldAccount,
            ],
          });
          return [...prev, binanceInst];
        }

        const currentBinance = prev[binanceIdx];
        const currentAccounts = Array.isArray(currentBinance.contas) ? currentBinance.contas : [];
        const alreadyHas = currentAccounts.some(
          (acc) => acc.id === resolvedAccountId || acc.nome_conta.trim().toLowerCase() === 'hold'
        );
        if (alreadyHas) return prev;

        return prev.map((inst, idx) =>
          idx === binanceIdx
            ? { ...currentBinance, contas: [...currentAccounts, newHoldAccount] }
            : inst
        );
      });
    }

    setHolds((prev) => {
      const existingIds = new Set(prev.map((h) => h.id));
      const recordsToAdd = binanceHoldCsvRecords20261213
        .filter((item) => !existingIds.has(item.id))
        .map((item) => ({
          ...item,
          conta_corretora_id: resolvedAccountId,
          conta_corretora_nome: resolvedAccountName,
        }));
      if (recordsToAdd.length === 0) return prev;
      return [...recordsToAdd, ...prev];
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const seedKey = '@kryp-terminal:seed-bitget-hold-principal-v2-2026-12-15';
    if (localStorage.getItem(seedKey) === 'done') return;
    localStorage.setItem(seedKey, 'done');

    const existingBitget = institutions.find((i) => i.nome.trim().toLowerCase() === 'bitget');
    const existingPrincipalAcc =
      getPrimaryAccount(existingBitget) ||
      existingBitget?.contas?.find(
        (acc) => acc.id === BITGET_PRINCIPAL_ACCOUNT_ID || acc.nome_conta.trim().toLowerCase() === 'conta principal'
      );
    const resolvedExchangeName = existingBitget?.nome || 'BitGet';
    const resolvedAccountId = existingPrincipalAcc?.id || BITGET_PRINCIPAL_ACCOUNT_ID;
    const resolvedAccountName = existingPrincipalAcc?.nome_conta || BITGET_PRINCIPAL_ACCOUNT_NAME;

    if (!existingBitget) {
      setInstitutions((prev) => {
        if (prev.some((i) => i.nome.trim().toLowerCase() === 'bitget')) return prev;
        const bitgetInst = ensureInstitutionHasDefaultAccount({
          id: 'inst-bitget',
          nome: 'BitGet',
          tipo: 'CEX',
          cor_hex: '#00F0FF',
          icone: 'bitget',
          created_at: '2026-06-14T10:12:00Z',
          native_coin: 'BGB',
          contas: [
            createDefaultAccountForInstitution('inst-bitget', '2026-06-14T10:12:00Z', {
              id: resolvedAccountId,
              nome_conta: resolvedAccountName,
            }),
          ],
        });
        return [...prev, bitgetInst];
      });
    }

    setHolds((prev) => {
      const existingIds = new Set(prev.map((h) => h.id));
      const recordsToAdd = bitgetHoldPrincipalRecords20261215
        .filter((item) => !existingIds.has(item.id))
        .map((item) => ({
          ...item,
          exchange: resolvedExchangeName,
          conta_corretora_id: resolvedAccountId,
          conta_corretora_nome: resolvedAccountName,
        }));
      if (recordsToAdd.length === 0) return prev;
      return [...recordsToAdd, ...prev];
    });
  }, []);

  useEffect(() => {
    const { trades: consolidated, mergedCount } = consolidateOpenTrades(trades, institutions);
    if (mergedCount > 0) {
      setTrades(consolidated);
    }
  }, [trades, institutions]);
  const [tickerFilter, setTickerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<TradeStatus | 'Todos'>('Todos');
  const [simulatedActivePnL, setSimulatedActivePnL] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [isCsvImportOpen, setIsCsvImportOpen] = useState<boolean>(false);
  const [saldoBanca, setSaldoBanca] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('@kryp-terminal:saldo-banca');
      if (saved !== null) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed)) return parsed;
      }
    }
    return 10000.00;
  });

  useEffect(() => {
    localStorage.setItem('@kryp-terminal:saldo-banca', saldoBanca.toString());
  }, [saldoBanca]);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('@kryp-terminal:sidebar-collapsed') === 'true';
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem('@kryp-terminal:sidebar-collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  const [downloadingDoc, setDownloadingDoc] = useState<'tech' | 'user' | null>(null);

  const [currency, setCurrency] = useState<DisplayCurrency>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('@kryp-terminal:currency');
      if (saved === 'BRL' || saved === 'USD') return saved;
    }
    return 'USD';
  });

  useEffect(() => {
    localStorage.setItem('@kryp-terminal:currency', currency);
  }, [currency]);

  const [usdBrlQuote, setUsdBrlQuote] = useState<UsdBrlQuote>(() => getCachedUsdBrlRate());
  const [wsStatus, setWsStatus] = useState<StreamTransportStatus>('connecting');

  const [backupIncludeCreds, setBackupIncludeCreds] = useState<boolean>(false);
  const backupFileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBackupRestore, setPendingBackupRestore] = useState<{
    backup: CryptoTrackBackupPayload;
    summary: BackupValidationSummary;
  } | null>(null);

  const navigateTab = useCallback(
    (tab: 'dashboard' | 'trades' | 'blueprint' | 'instituicoes' | 'dados' | 'new-trade' | 'hold' | 'new-hold') => {
      if (tab !== 'new-hold') setHoldToEdit(null);
      setActiveTab(tab);
      setMobileSidebarOpen(false);
    },
    []
  );

  const handleDownloadWordDoc = async (kind: 'tech' | 'user') => {
    if (downloadingDoc) return;
    setDownloadingDoc(kind);
    try {
      const mod = await import('./lib/docGenerator');
      if (kind === 'tech') {
        await mod.downloadTechnicalDoc();
        showNotification('Documentação Técnica (.docx) baixada com sucesso!', 'success');
      } else {
        await mod.downloadUserManualDoc();
        showNotification('Manual do Usuário (.docx) baixado com sucesso!', 'success');
      }
    } catch {
      showNotification('Não foi possível gerar o arquivo Word no momento.', 'error');
    } finally {
      setDownloadingDoc(null);
    }
  };

  // Adiciona instituição com credenciais de API, ícone e conta inicial
  const handleAddInstitution = (newInst: { 
    nome: string; 
    tipo: InstituicaoTipo; 
    cor_hex: string; 
    native_coin?: string;
    icone?: string;
    api_key?: string;
    api_secret?: string;
    passphrase?: string;
    ambiente?: 'Mainnet' | 'Testnet';
    contas?: InstituicaoConta[];
    initialAccount?: {
      nome_conta: string;
      codigo_id?: string;
      data_abertura?: string;
      email?: string;
      referencia?: string;
    };
  }) => {
    if (institutions.some(i => i.nome.toLowerCase() === newInst.nome.toLowerCase())) {
      showNotification(`A instituição "${newInst.nome}" já está cadastrada!`, 'error');
      return;
    }
    const instId = 'inst-' + crypto.randomUUID().substring(0, 8);
    const createdAt = new Date().toISOString();
    const initialContas: InstituicaoConta[] =
      Array.isArray(newInst.contas) && newInst.contas.length > 0
        ? newInst.contas
        : [
            createDefaultAccountForInstitution(instId, createdAt, {
              id: `acc-${crypto.randomUUID().substring(0, 8)}`,
              nome_conta: newInst.initialAccount?.nome_conta?.trim() || 'Conta Principal',
              codigo_id: newInst.initialAccount?.codigo_id?.trim() || '',
              data_abertura: newInst.initialAccount?.data_abertura?.trim() || createdAt.slice(0, 10),
              email: newInst.initialAccount?.email?.trim() || '',
              referencia: newInst.initialAccount?.referencia?.trim() || '',
              is_padrao: true,
              created_at: createdAt,
            }),
          ];

    const created: Instituicao = {
      id: instId,
      nome: newInst.nome,
      tipo: newInst.tipo,
      cor_hex: newInst.cor_hex,
      native_coin: newInst.native_coin,
      icone: newInst.icone || detectIconFromName(newInst.nome) || undefined,
      contas: initialContas,
      api_key: newInst.api_key,
      api_secret: newInst.api_secret,
      passphrase: newInst.passphrase,
      ambiente: newInst.ambiente,
      status_conexao: newInst.api_key && newInst.api_secret ? 'Conectado' : 'Não configurado',
      created_at: createdAt
    };
    setInstitutions(prev => [...prev, created]);
    showNotification(`Instituição "${created.nome}" cadastrada com sucesso!`, 'success');
  };

  // Atualiza instituição com credenciais de API
  const handleUpdateInstitution = (id: string, updatedData: Partial<Instituicao>) => {
    if (updatedData.nome) {
      const nameCollision = institutions.some(i => i.id !== id && i.nome.toLowerCase() === updatedData.nome!.toLowerCase());
      if (nameCollision) {
        showNotification(`Outra instituição já utiliza o nome "${updatedData.nome}"!`, 'error');
        return;
      }
    }

    const oldInst = institutions.find(i => i.id === id);
    const oldNome = oldInst?.nome;

    setInstitutions(prev => prev.map(i => i.id === id ? { ...i, ...updatedData } : i));
    
    // Cascading Rename in trades and holds
    if (oldNome && updatedData.nome && oldNome !== updatedData.nome) {
      setTrades(prev => prev.map(t => t.exchange === oldNome ? { ...t, exchange: updatedData.nome! } : t));
      setHolds(prev => prev.map(h => h.exchange === oldNome ? { ...h, exchange: updatedData.nome! } : h));
    }

    showNotification(`Instituição atualizada com sucesso!`, 'success');
  };

  // Salva (cria ou edita) uma conta dentro de uma instituição
  const handleSaveInstitutionAccount = (
    institutionId: string,
    accountData: {
      id?: string;
      nome_conta: string;
      codigo_id?: string;
      data_abertura?: string;
      email?: string;
      referencia?: string;
      is_padrao?: boolean;
    }
  ) => {
    const targetInst = institutions.find((i) => i.id === institutionId);
    if (!targetInst) return;

    const cleanName = accountData.nome_conta.trim();
    if (!cleanName) {
      showNotification('Informe o nome da conta.', 'error');
      return;
    }

    const existingAccounts = targetInst.contas || [];
    const duplicateName = existingAccounts.some(
      (c) => c.id !== accountData.id && c.nome_conta.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicateName) {
      showNotification(`Já existe uma conta chamada "${cleanName}" em ${targetInst.nome}.`, 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    let updatedAccounts: InstituicaoConta[];
    let renamedAccountId: string | null = null;

    if (accountData.id) {
      const prevAcc = existingAccounts.find((c) => c.id === accountData.id);
      if (prevAcc && prevAcc.nome_conta !== cleanName) {
        renamedAccountId = prevAcc.id;
      }
      updatedAccounts = existingAccounts.map((c) => {
        if (c.id === accountData.id) {
          return {
            ...c,
            nome_conta: cleanName,
            codigo_id: accountData.codigo_id?.trim() || '',
            data_abertura: accountData.data_abertura?.trim() || c.data_abertura || nowIso.slice(0, 10),
            email: accountData.email?.trim() || '',
            referencia: accountData.referencia?.trim() || '',
            is_padrao: accountData.is_padrao ?? c.is_padrao,
          };
        }
        return accountData.is_padrao ? { ...c, is_padrao: false } : c;
      });
    } else {
      const newAcc: InstituicaoConta = {
        id: `acc-${crypto.randomUUID().slice(0, 8)}`,
        nome_conta: cleanName,
        codigo_id: accountData.codigo_id?.trim() || '',
        data_abertura: accountData.data_abertura?.trim() || nowIso.slice(0, 10),
        email: accountData.email?.trim() || '',
        referencia: accountData.referencia?.trim() || '',
        is_padrao: accountData.is_padrao ?? existingAccounts.length === 0,
        created_at: nowIso,
      };
      updatedAccounts = [
        ...(accountData.is_padrao ? existingAccounts.map((c) => ({ ...c, is_padrao: false })) : existingAccounts),
        newAcc,
      ];
    }

    setInstitutions((prev) =>
      prev.map((i) => (i.id === institutionId ? { ...i, contas: updatedAccounts } : i))
    );

    if (renamedAccountId) {
      setTrades((prev) =>
        prev.map((t) =>
          t.conta_corretora_id === renamedAccountId ? { ...t, conta_corretora_nome: cleanName } : t
        )
      );
      setHolds((prev) =>
        prev.map((h) =>
          h.conta_corretora_id === renamedAccountId ? { ...h, conta_corretora_nome: cleanName } : h
        )
      );
    }

    showNotification(
      accountData.id
        ? `Conta "${cleanName}" atualizada em ${targetInst.nome}!`
        : `Conta "${cleanName}" adicionada em ${targetInst.nome}!`,
      'success'
    );
  };

  // Exclui uma conta de uma instituição
  const handleDeleteInstitutionAccount = (institutionId: string, accountId: string) => {
    const targetInst = institutions.find((i) => i.id === institutionId);
    if (!targetInst) return;

    const existingAccounts = targetInst.contas || [];
    if (existingAccounts.length <= 1) {
      showNotification('Toda instituição precisa manter ao menos uma conta cadastrada.', 'error');
      return;
    }

    const acc = existingAccounts.find((c) => c.id === accountId);
    if (!acc) return;

    const instKey = targetInst.nome.trim().toLowerCase();
    const accNameKey = acc.nome_conta.trim().toLowerCase();
    const usedInTrades = trades.some(
      (t) =>
        t.conta_corretora_id === accountId ||
        (t.exchange?.trim().toLowerCase() === instKey &&
          t.conta_corretora_nome?.trim().toLowerCase() === accNameKey)
    );
    const usedInHolds = holds.some(
      (h) =>
        h.conta_corretora_id === accountId ||
        (h.exchange?.trim().toLowerCase() === instKey &&
          h.conta_corretora_nome?.trim().toLowerCase() === accNameKey)
    );

    if (usedInTrades || usedInHolds) {
      showNotification(
        `Não é possível excluir a conta "${acc.nome_conta}" pois existem operações vinculadas a ela.`,
        'error'
      );
      return;
    }

    const remaining = existingAccounts.filter((c) => c.id !== accountId);
    if (!remaining.some((c) => c.is_padrao) && remaining.length > 0) {
      remaining[0] = { ...remaining[0], is_padrao: true };
    }

    setInstitutions((prev) =>
      prev.map((i) => (i.id === institutionId ? { ...i, contas: remaining } : i))
    );
    showNotification(`Conta "${acc.nome_conta}" removida de ${targetInst.nome}.`, 'info');
  };

  // Importar Trades sincronizados da Exchange
  const handleImportTradesFromExchange = (newTrades: Trade[]) => {
    setTrades(prev => consolidateOpenTrades([...newTrades, ...prev], institutions).trades);
    // Adiciona moedas ao rastreador de cotações se não existirem (em lote)
    setCoinPrices(prev => {
      const existing = new Set(prev.map(c => c.moeda.toUpperCase()));
      const additions: CoinPrice[] = [];
      for (const t of newTrades) {
        const ticker = t.moeda.toUpperCase().trim();
        if (ticker && !existing.has(ticker)) {
          existing.add(ticker);
          additions.push({
            moeda: ticker,
            name: ticker,
            current_price: t.preco_compra,
            change_24h: 0.0
          });
        }
      }
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  };

  // Importar Posições de Hold sincronizadas da Exchange ou Relatório PDF
  const handleImportHoldsFromExchange = (
    newHolds: Hold[],
    options?: { replaceExchange?: string }
  ) => {
    const replaceKey = options?.replaceExchange?.trim().toLowerCase();
    setHolds(prev => {
      const base = replaceKey
        ? prev.filter(h => (h.exchange || '').trim().toLowerCase() !== replaceKey)
        : prev;
      const incomingIds = new Set(newHolds.map(h => h.id));
      const dedupedBase = base.filter(h => !incomingIds.has(h.id));
      return [...newHolds, ...dedupedBase];
    });

    setCoinPrices(prev => {
      const existing = new Set(prev.map(c => c.moeda.toUpperCase()));
      const additions: CoinPrice[] = [];
      for (const h of newHolds) {
        const ticker = h.moeda.toUpperCase().trim();
        if (ticker && !existing.has(ticker)) {
          existing.add(ticker);
          additions.push({
            moeda: ticker,
            name: ticker,
            current_price: h.preco_compra,
            change_24h: 0.0
          });
        }
      }
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  };

  // Remove instituição
  const handleDeleteInstitution = (id: string) => {
    const inst = institutions.find(i => i.id === id);
    if (!inst) return;

    // Check if active trades still use this institution
    const inUse = trades.some(t => t.exchange === inst.nome);
    if (inUse) {
      showNotification(`Não é possível excluir "${inst.nome}" pois ela está sendo usada em trades cadastrados!`, 'error');
      return;
    }

    setInstitutions(prev => prev.filter(i => i.id !== id));
    showNotification(`Instituição "${inst.nome}" removida do sistema!`, 'info');
  };

  // Cadastrar trade detalhado do formulário avançado
  const handleRegisterDetailedTrade = (newTradeData: {
    data_hora: string;
    exchange: string;
    conta_corretora_id?: string;
    conta_corretora_nome?: string;
    moeda: string;
    preco_compra: number;
    quantidade: number;
    taxa_corretora_usd: number;
    stop_loss: number | null;
    alvo_1: number | null;
    alvo_2: number | null;
    alvo_3: number | null;
    alvo_4: number | null;
    alvo_5: number | null;
    alvo_6: number | null;
    tipo_operacao: 'Long' | 'Short';
    estrategia: string;
    notas: string;
    moeda_taxa: string;
    quantidade_taxa: number;
    alavancagem?: number;
  }) => {
    const matchedInst = institutions.find(
      (i) => i.nome.trim().toLowerCase() === newTradeData.exchange.trim().toLowerCase()
    );
    const fallbackAccount = getPrimaryAccount(matchedInst);
    const resolvedAccountId = newTradeData.conta_corretora_id || fallbackAccount?.id;
    const resolvedAccountName = newTradeData.conta_corretora_nome || fallbackAccount?.nome_conta || 'Conta Principal';
    const resolvedLeverage = newTradeData.alavancagem && newTradeData.alavancagem > 1 ? newTradeData.alavancagem : 1;

    if (tradeToEdit) {
      setTrades(prev => prev.map(t => t.id === tradeToEdit.id ? { 
        ...t, 
        ...newTradeData,
        alavancagem: resolvedLeverage,
        conta_corretora_id: resolvedAccountId,
        conta_corretora_nome: resolvedAccountName,
        moeda: newTradeData.moeda.toUpperCase().trim()
      } : t));

      updateTrade(tradeToEdit.id, { ...newTradeData, alavancagem: resolvedLeverage }).catch(err => {
        console.warn("Sincronização remota em segundo plano indisponível:", err);
      });

      setTradeToEdit(null);
      setActiveTab('trades');
      showNotification(`Operação em ${newTradeData.moeda.toUpperCase()} atualizada com sucesso!`, 'success');
      return;
    }

    const ticker = newTradeData.moeda.toUpperCase().trim();
    const matchingOpen = findMatchingOpenTrade(
      trades,
      {
        moeda: ticker,
        exchange: newTradeData.exchange,
        conta_corretora_id: resolvedAccountId,
        conta_corretora_nome: resolvedAccountName,
        tipo_operacao: newTradeData.tipo_operacao,
      },
      institutions
    );

    if (matchingOpen) {
      const mergedTrade = mergeOpenTradePosition(
        matchingOpen,
        {
          ...newTradeData,
          conta_corretora_id: resolvedAccountId,
          conta_corretora_nome: resolvedAccountName,
          moeda: ticker,
          alavancagem: resolvedLeverage,
        },
        institutions
      );

      setTrades(prev => prev.map(t => (t.id === matchingOpen.id ? mergedTrade : t)));

      updateTrade(matchingOpen.id, {
        data_hora: mergedTrade.data_hora,
        exchange: mergedTrade.exchange,
        moeda: mergedTrade.moeda,
        preco_compra: mergedTrade.preco_compra,
        quantidade: mergedTrade.quantidade,
        taxa_corretora_usd: mergedTrade.taxa_corretora_usd,
        stop_loss: mergedTrade.stop_loss,
        alvo_1: mergedTrade.alvo_1,
        alvo_2: mergedTrade.alvo_2,
        alvo_3: mergedTrade.alvo_3,
        alvo_4: mergedTrade.alvo_4,
        alvo_5: mergedTrade.alvo_5,
        alvo_6: mergedTrade.alvo_6,
        tipo_operacao: mergedTrade.tipo_operacao || newTradeData.tipo_operacao,
        estrategia: mergedTrade.estrategia || newTradeData.estrategia,
        notas: mergedTrade.notas || '',
        moeda_taxa: mergedTrade.moeda_taxa || newTradeData.moeda_taxa,
        quantidade_taxa: mergedTrade.quantidade_taxa || 0,
        alavancagem: mergedTrade.alavancagem,
      }).catch(err => {
        console.warn("Sincronização remota em segundo plano indisponível:", err);
      });

      if (!coinPrices.some(c => c.moeda === ticker)) {
        setCoinPrices(prev => [
          ...prev,
          {
            moeda: ticker,
            name: ticker,
            current_price: newTradeData.preco_compra,
            change_24h: 0.0,
          },
        ]);
      }

      setActiveTab('trades');
      showNotification(
        `Posição em ${mergedTrade.moeda} somada! Novo preço médio: $${mergedTrade.preco_compra.toFixed(4)}`,
        'success'
      );
      return;
    }

    const newTrade: Trade = {
      id: crypto.randomUUID(),
      data_hora: newTradeData.data_hora,
      exchange: newTradeData.exchange,
      conta_corretora_id: resolvedAccountId,
      conta_corretora_nome: resolvedAccountName,
      moeda: ticker,
      preco_compra: newTradeData.preco_compra,
      quantidade: newTradeData.quantidade,
      taxa_corretora_usd: newTradeData.taxa_corretora_usd,
      stop_loss: newTradeData.stop_loss,
      alvo_1: newTradeData.alvo_1,
      alvo_2: newTradeData.alvo_2,
      alvo_3: newTradeData.alvo_3,
      alvo_4: newTradeData.alvo_4,
      alvo_5: newTradeData.alvo_5,
      alvo_6: newTradeData.alvo_6,
      status: 'Aberto',
      pnl_realizado: 0,
      tipo_operacao: newTradeData.tipo_operacao,
      estrategia: newTradeData.estrategia,
      notas: newTradeData.notas,
      moeda_taxa: newTradeData.moeda_taxa,
      quantidade_taxa: newTradeData.quantidade_taxa,
      alavancagem: resolvedLeverage,
    };

    setTrades(prev => [newTrade, ...prev]);

    // Check if the current coin selected is in our virtual prices tracker, otherwise add it!
    if (!coinPrices.some(c => c.moeda === ticker)) {
      setCoinPrices(prev => [
        ...prev,
        {
          moeda: ticker,
          name: ticker,
          current_price: newTradeData.preco_compra,
          change_24h: 0.0
        }
      ]);
    }

    setActiveTab('trades');
    showNotification(`Trade em ${newTrade.moeda} registrado com sucesso!`);
  };

  // Cadastrar hold detalhado do formulário de longo prazo
  const handleRegisterDetailedHold = (newHoldData: {
    data_hora: string;
    exchange: string;
    conta_corretora_id?: string;
    conta_corretora_nome?: string;
    moeda: string;
    tipo: 'Compra' | 'Venda';
    tipo_posicao?: 'Long' | 'Short';
    preco_compra: number;
    quantidade: number;
    valor_investido: number;
    alvo_1: number | null;
    alvo_2: number | null;
    alvo_3: number | null;
    notas: string;
  }) => {
    const matchedInst = institutions.find(
      (i) => i.nome.trim().toLowerCase() === newHoldData.exchange.trim().toLowerCase()
    );
    const fallbackAccount = getPrimaryAccount(matchedInst);
    const resolvedAccountId = newHoldData.conta_corretora_id || fallbackAccount?.id;
    const resolvedAccountName = newHoldData.conta_corretora_nome || fallbackAccount?.nome_conta || 'Conta Principal';

    const normalizedTicker = newHoldData.moeda.toUpperCase().trim();

    if (holdToEdit) {
      setHolds(prev =>
        prev.map(h =>
          h.id === holdToEdit.id
            ? {
                ...h,
                data_hora: newHoldData.data_hora,
                exchange: newHoldData.exchange,
                conta_corretora_id: resolvedAccountId,
                conta_corretora_nome: resolvedAccountName,
                moeda: normalizedTicker,
                tipo: newHoldData.tipo,
                tipo_posicao: newHoldData.tipo_posicao || 'Long',
                preco_compra: newHoldData.preco_compra,
                quantidade: newHoldData.quantidade,
                valor_investido: newHoldData.valor_investido,
                alvo_1: newHoldData.alvo_1,
                alvo_2: newHoldData.alvo_2,
                alvo_3: newHoldData.alvo_3,
                notas: newHoldData.notas,
              }
            : h
        )
      );
      setHoldToEdit(null);
    } else {
      const newHold: Hold = {
        id: crypto.randomUUID(),
        data_hora: newHoldData.data_hora,
        exchange: newHoldData.exchange,
        conta_corretora_id: resolvedAccountId,
        conta_corretora_nome: resolvedAccountName,
        moeda: normalizedTicker,
        tipo: newHoldData.tipo,
        tipo_posicao: newHoldData.tipo_posicao || 'Long',
        preco_compra: newHoldData.preco_compra,
        quantidade: newHoldData.quantidade,
        valor_investido: newHoldData.valor_investido,
        alvo_1: newHoldData.alvo_1,
        alvo_2: newHoldData.alvo_2,
        alvo_3: newHoldData.alvo_3,
        notas: newHoldData.notas,
      };

      setHolds(prev => [newHold, ...prev]);
    }

    // Check if the current coin selected is in our virtual prices tracker, otherwise add it!
    if (!coinPrices.some(c => c.moeda === normalizedTicker)) {
      setCoinPrices(prev => [
        ...prev,
        {
          moeda: normalizedTicker,
          name: normalizedTicker,
          current_price: newHoldData.preco_compra,
          change_24h: 0.0
        }
      ]);
    }

    setActiveTab('hold');
    showNotification(
      holdToEdit
        ? `Operação Hold em ${normalizedTicker} atualizada com sucesso!`
        : `Operação Hold em ${normalizedTicker} registrada com sucesso!`
    );
  };

  // Form State for manual trade entry
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    exchange: 'Binance',
    moeda: 'BTC',
    preco_compra: '',
    quantidade: '',
    taxa_corretora_usd: '2.50',
    stop_loss: '',
    alvo_1: '',
    alvo_2: '',
    alvo_3: '',
    alvo_4: '',
    alvo_5: '',
    alvo_6: '',
  });

  // Feedback notifications
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const notificationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotification = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setNotification({ message, type });
    notificationTimerRef.current = setTimeout(() => {
      setNotification(null);
      notificationTimerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (notificationTimerRef.current) {
        clearTimeout(notificationTimerRef.current);
      }
    };
  }, []);

  // Moedas do portfólio (Hold / Spot e Trades)
  const portfolioCoins = useMemo(() => {
    const set = new Set<string>();
    holds.forEach(h => {
      if (h.moeda) set.add(h.moeda.trim().toUpperCase());
    });
    trades.forEach(t => {
      if (t.moeda) set.add(t.moeda.trim().toUpperCase());
    });
    return Array.from(set);
  }, [holds, trades]);

  const portfolioCoinsKey = useMemo(() => portfolioCoins.join(','), [portfolioCoins]);

  const [isRefreshingPrices, setIsRefreshingPrices] = useState(false);
  const [lastPricesUpdate, setLastPricesUpdate] = useState<Date | null>(null);
  const coinPricesRef = useRef(coinPrices);
  const portfolioCoinsRef = useRef(portfolioCoins);
  const isRefreshingPricesRef = useRef(false);

  useEffect(() => {
    coinPricesRef.current = coinPrices;
  }, [coinPrices]);

  useEffect(() => {
    portfolioCoinsRef.current = portfolioCoins;
  }, [portfolioCoins]);

  const refreshLivePrices = useCallback(async (showNotice = false) => {
    if (isRefreshingPricesRef.current) return;
    isRefreshingPricesRef.current = true;
    setIsRefreshingPrices(true);
    try {
      const res = await fetchLiveCoinPrices(coinPricesRef.current, portfolioCoinsRef.current);
      if (res.updatedPrices && res.updatedPrices.length > 0) {
        setCoinPrices(res.updatedPrices);
        setLastPricesUpdate(new Date());
        if (showNotice) {
          showNotification(`${res.updatedCount} cotações atualizadas em tempo real via ${res.source}!`, 'success');
        }
      }
    } catch (err) {
      console.debug('Erro ao atualizar cotações ao vivo:', err);
    } finally {
      isRefreshingPricesRef.current = false;
      setIsRefreshingPrices(false);
    }
  }, [showNotification]);

  // Carrega cotações ao vivo automaticamente ao inicializar e quando a lista de ativos do portfólio muda
  useEffect(() => {
    refreshLivePrices(false);
  }, [portfolioCoinsKey, refreshLivePrices]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshLivePrices(false);
    }, 45000);
    return () => clearInterval(interval);
  }, [refreshLivePrices]);

  // Busca cotação oficial USD/BRL do backend na inicialização e a cada 60s
  useEffect(() => {
    let active = true;
    const syncRate = async () => {
      const quote = await fetchUsdBrlQuote();
      if (active) setUsdBrlQuote(quote);
    };
    syncRate();
    const timer = setInterval(syncRate, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // Stream WebSocket ao vivo (Binance @miniTicker + USDTBRL) com fallback automático para REST
  useEffect(() => {
    const baseTickers = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'LINK', 'AVAX', 'DOGE', 'DOT'];
    const dynamicTickers = portfolioCoinsKey ? portfolioCoinsKey.split(',').filter(Boolean) : [];
    const mergedTickers = Array.from(new Set([...dynamicTickers, ...baseTickers]));

    const unsubscribe = subscribeLivePriceStream({
      tickers: mergedTickers,
      onStatusChange: (status) => {
        setWsStatus(status);
      },
      onTickBatch: (updates, liveUsdBrl) => {
        if (updates.length > 0) {
          setCoinPrices((prev) => {
            const bySymbol = new Map(updates.map((u) => [u.symbol.toUpperCase(), u]));
            const next = prev.map((coin) => {
              const hit = bySymbol.get(coin.moeda.toUpperCase());
              if (!hit) return coin;
              bySymbol.delete(coin.moeda.toUpperCase());
              return {
                ...coin,
                current_price: hit.price,
                change_24h: hit.change24h,
              };
            });
            bySymbol.forEach((hit) => {
              next.push({
                moeda: hit.symbol,
                name: hit.symbol,
                current_price: hit.price,
                change_24h: hit.change24h,
              });
            });
            return next;
          });
          setLastPricesUpdate(new Date());
        }

        if (liveUsdBrl && liveUsdBrl > 0) {
          setUsdBrlQuote({
            rate: liveUsdBrl,
            source: 'Binance WS USDT/BRL',
            updatedAt: new Date().toISOString(),
          });
        }
      },
    });

    return () => {
      unsubscribe();
    };
  }, [portfolioCoinsKey]);

  // Exportação / Importação de Backup Completo em JSON
  const handleExportBackupJson = () => {
    const payload = createBackupPayload(
      {
        trades,
        holds,
        institutions,
        saldoBanca,
        theme,
        currency,
      },
      { includeEncryptedCredentials: backupIncludeCreds }
    );
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateSlug = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cryptotrack-backup-${dateSlug}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification('Backup JSON exportado com sucesso!', 'success');
  };

  const handleBackupFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (backupFileInputRef.current) backupFileInputRef.current.value = '';
    if (!file) return;

    if (file.size > MAX_BACKUP_FILE_BYTES) {
      showNotification('Arquivo de backup excede o limite máximo de 10 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = String(evt.target?.result || '');
      const result = validateAndParseBackup(text);
      if (result.valid === false) {
        showNotification(result.error, 'error');
        return;
      }
      setPendingBackupRestore({
        backup: result.backup,
        summary: result.summary,
      });
    };
    reader.onerror = () => {
      showNotification('Erro ao ler o arquivo de backup selecionado.', 'error');
    };
    reader.readAsText(file);
  };

  const handleConfirmBackupRestore = (mode: 'merge' | 'replace') => {
    if (!pendingBackupRestore) return;
    const { data } = pendingBackupRestore.backup;

    if (mode === 'replace') {
      setTrades(data.trades);
      setHolds(data.holds);
      setInstitutions(normalizeInstitutionsList(data.institutions));
      setSaldoBanca(data.saldoBanca);
      setTheme(data.theme);
      if (data.currency) setCurrency(data.currency);
      showNotification(
        `Backup restaurado (substituição): ${data.trades.length} trades, ${data.holds.length} posições Spot e ${data.institutions.length} instituições.`,
        'success'
      );
    } else {
      setTrades((prev) => mergeById(prev, data.trades));
      setHolds((prev) => mergeById(prev, data.holds));
      setInstitutions((prev) => normalizeInstitutionsList(mergeById(prev, data.institutions)));
      showNotification(
        `Backup mesclado com sucesso aos dados atuais!`,
        'success'
      );
    }

    setPendingBackupRestore(null);
  };

  // CSV Template Generation
  const downloadCsvTemplate = () => {
    const csvHeaders = 'data_hora,exchange,moeda,tipo_operacao,alavancagem,preco_compra,quantidade,taxa_corretora_usd,stop_loss,alvo_1,alvo_2,alvo_3,alvo_4,alvo_5,alvo_6,status,pnl_realizado\n';
    const sampleRows = `2026-06-14T01:00:00Z,Binance,SOL,Long,1,135.00,10.0,1.50,120.0,140.0,145.0,150.0,160.0,175.0,190.0,Aberto,0\n2026-06-11T12:00:00Z,Bybit,ETH,Short,5,3200.00,0.5,5.00,3350.0,3100.0,3000.0,2900.0,,,,Aberto,0`;
    const blob = new Blob([csvHeaders + sampleRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'template_trades.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification('Template CSV baixado com sucesso!');
  };

  // Export all trades to CSV from sidebar
  const handleExportTradesCSV = () => {
    if (trades.length === 0) {
      showNotification('Não há operações registradas para exportar.', 'error');
      return;
    }

    const headers = [
      'Data/Hora',
      'Moeda/Ativo',
      'Custódia/Exchange',
      'Conta',
      'Tipo de Operação',
      'Alavancagem',
      'Preço de Entrada',
      'Quantidade (Margem)',
      'Exposição (USD)',
      'Taxa Corretora (USD)',
      'Stop Loss',
      'Alvo 1',
      'Alvo 2',
      'Alvo 3',
      'Alvo 4',
      'Alvo 5',
      'Alvo 6',
      'Status',
      'PnL Realizado (USD)',
      'Notas',
    ];

    const escapeCSV = (val: string | null | undefined) => {
      if (val === null || val === undefined) return '';
      const s = String(val).replace(/"/g, '""');
      if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes(';')) {
        return `"${s}"`;
      }
      return s;
    };

    const rows = trades.map((trade) => {
      const coinPriceObj = coinPrices.find((c) => c.moeda.toUpperCase() === trade.moeda.toUpperCase());
      const currentPrice = coinPriceObj ? coinPriceObj.current_price : trade.preco_compra;
      const mult = getTradeLeverage(trade);
      const isShort = trade.tipo_operacao === 'Short';
      const margemUsd = trade.preco_compra * trade.quantidade;
      const exposicaoUsd = margemUsd * mult;

      let pnlValue = 0;
      if (trade.status === 'Aberto') {
        const priceDelta = isShort ? trade.preco_compra - currentPrice : currentPrice - trade.preco_compra;
        pnlValue = priceDelta * trade.quantidade * mult - (trade.taxa_corretora_usd || 0);
      } else {
        pnlValue = trade.pnl_realizado;
      }

      const resolvedAcc = resolveRecordAccount(trade, institutions);
      return [
        escapeCSV(trade.data_hora),
        escapeCSV(trade.moeda),
        escapeCSV(trade.exchange),
        escapeCSV(resolvedAcc.nome),
        escapeCSV(trade.tipo_operacao || 'Long'),
        `${mult}x`,
        trade.preco_compra,
        trade.quantidade,
        Number(exposicaoUsd.toFixed(4)),
        trade.taxa_corretora_usd,
        trade.stop_loss || '',
        trade.alvo_1 || '',
        trade.alvo_2 || '',
        trade.alvo_3 || '',
        trade.alvo_4 || '',
        trade.alvo_5 || '',
        trade.alvo_6 || '',
        escapeCSV(trade.status),
        Number(pnlValue.toFixed(4)),
        escapeCSV(trade.notas || ''),
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `trade_desk_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showNotification(`Exportação de ${trades.length} registros concluída com sucesso!`, 'success');
  };

  // Submit Manual Form
  const handleAddNewTrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.moeda || !formData.preco_compra || !formData.quantidade) {
      showNotification('Preencha os campos obrigatórios (Moeda, Preço de Compra, Quantidade).', 'error');
      return;
    }

    const preco_compra = parseFloat(formData.preco_compra);
    const quantidade = parseFloat(formData.quantidade);
    const taxa_corretora_usd = parseFloat(formData.taxa_corretora_usd) || 0;

    const parseNum = (val: string) => val ? parseFloat(val) : null;

    const newTrade: Trade = {
      id: crypto.randomUUID(),
      data_hora: new Date().toISOString(),
      exchange: formData.exchange,
      moeda: formData.moeda.toUpperCase().trim(),
      preco_compra,
      quantidade,
      taxa_corretora_usd,
      stop_loss: parseNum(formData.stop_loss),
      alvo_1: parseNum(formData.alvo_1),
      alvo_2: parseNum(formData.alvo_2),
      alvo_3: parseNum(formData.alvo_3),
      alvo_4: parseNum(formData.alvo_4),
      alvo_5: parseNum(formData.alvo_5),
      alvo_6: parseNum(formData.alvo_6),
      status: 'Aberto',
      pnl_realizado: 0,
    };

    setTrades(prev => consolidateOpenTrades([newTrade, ...prev], institutions).trades);
    
    // Check if the current coin selected is in our virtual prices tracker, otherwise add it!
    const ticker = formData.moeda.toUpperCase().trim();
    if (!coinPrices.some(c => c.moeda === ticker)) {
      setCoinPrices(prev => [
        ...prev,
        {
          moeda: ticker,
          name: ticker,
          current_price: preco_compra * 1.05, // Default to slightly higher than bought
          change_24h: 1.5
        }
      ]);
    }

    setShowAddForm(false);
    showNotification(`Operação em ${newTrade.moeda} adicionada com sucesso!`);
    
    // Clear Form
    setFormData({
      exchange: 'Binance',
      moeda: 'BTC',
      preco_compra: '',
      quantidade: '',
      taxa_corretora_usd: '2.50',
      stop_loss: '',
      alvo_1: '',
      alvo_2: '',
      alvo_3: '',
      alvo_4: '',
      alvo_5: '',
      alvo_6: '',
    });
  };

  // Delete trade
  const handleDeleteTrade = (id: string) => {
    setTrades(prev => prev.filter(t => t.id !== id));
    showNotification('Trade removido do diário.', 'info');
  };

  // Simulation engine update (adjust prices)
  const handlePriceChange = (moeda: string, newPrice: number) => {
    if (newPrice < 0) return;
    setCoinPrices(prev =>
      prev.map(c => (c.moeda === moeda ? { ...c, current_price: Number(newPrice.toFixed(8)) } : c))
    );
  };

  // Motor de Validação de Trades:
  // Se bate no Stop Loss -> Fechado_Loss. Se bate em Alvos, calcula lucros.
  // We can let the user trigger the check, or auto-run are triggered upon prices updates!
  // To follow the user requirement: "O sistema deve consultar a cotação online... Se a cotação atual bater no stop_loss, o trade é finalizado"
  // Let's implement an execution module so the user can see the trigger alerts!
  // Motor de Validação de Trades:
  // Se bate no Stop Loss -> Fechado_Loss. Se bate em Alvos, calcula lucros.
  // Suporta operações Long e Short
  const runValidationEngine = () => {
    const triggers = collectTradeAlertTriggers(trades, coinPrices);
    if (triggers.length > 0) {
      setPendingExitQueue(triggers);
      setActiveTab('trades');
      showNotification(
        `${triggers.length} alerta(s) detectado(s). Confirme cada saída manualmente na tela Registrar Saída.`,
        'info'
      );
    } else {
      showNotification('Nenhum stop loss ou alvo atingido no momento.', 'info');
    }
  };

  // Run automatically when prices change to keep user alerted!
  useEffect(() => {
    // Check if any open trades are immediately meeting criteria
    const triggerDetections: string[] = [];
    trades.forEach(t => {
      if (t.status !== 'Aberto') return;
      const currentPrice = coinPrices.find(c => c.moeda === t.moeda)?.current_price;
      if (!currentPrice) return;

      if (t.stop_loss !== null && currentPrice <= t.stop_loss) {
        triggerDetections.push(`${t.moeda} bateu no Stop Loss ($${t.stop_loss})`);
      }
      if (t.alvo_6 !== null && currentPrice >= t.alvo_6) {
        triggerDetections.push(`${t.moeda} bateu no Alvo Final ($${t.alvo_6})`);
      }
    });

    if (triggerDetections.length > 0) {
      // Just flag that a trigger trigger is available
    }
  }, [coinPrices, trades]);

  // Calculations for dynamic dashboard metrics
  let totalInvested = 0;
  let totalCurrentValue = 0;
  let totalRealizedPnl = 0;

  trades.forEach(trade => {
    const cost = (trade.preco_compra * trade.quantidade) + trade.taxa_corretora_usd;
    
    if (trade.status === 'Aberto') {
      totalInvested += cost;
      const coinPriceObj = coinPrices.find(c => c.moeda === trade.moeda);
      const currentPrice = coinPriceObj ? coinPriceObj.current_price : trade.preco_compra;
      totalCurrentValue += (currentPrice * trade.quantidade);
    } else {
      totalRealizedPnl += trade.pnl_realizado;
    }
  });

  // Open trades PnL
  const openTradesPnl = totalCurrentValue - totalInvested;
  
  const totalPnlValue = openTradesPnl + totalRealizedPnl;
  const totalPnlPercent = totalInvested > 0 ? (totalPnlValue / totalInvested) * 100 : 0;

  // Filtered trades
  const filteredTrades = trades.filter(t => {
    const matchesTicker = t.moeda.toLowerCase().includes(tickerFilter.toLowerCase());
    const matchesStatus = statusFilter === 'Todos' ? true : t.status === statusFilter;
    return matchesTicker && matchesStatus;
  });

  return (
    <div className="bg-[var(--bg-app)] text-[var(--text-main)] min-h-screen w-full flex font-sans overflow-hidden antialiased transition-colors duration-200">
      {/* Dynamic Alert Banner */}
      {notification && (
        <div
          id="toast-notification"
          className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-medium shadow-xl transition-all duration-300 ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-500 backdrop-blur-md'
              : notification.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/40 text-rose-500 backdrop-blur-md'
              : 'bg-slate-500/10 border-slate-500/30 text-[var(--text-main)] backdrop-blur-md'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : notification.type === 'error' ? (
            <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-sky-500 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Backdrop Mobile da Sidebar */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation (Drawer no mobile, recolhível no desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-56 border-r border-[var(--border-color)] flex flex-col bg-[var(--bg-surface)] shrink-0 h-[100dvh] select-none transition-[transform,width,opacity] duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } ${
          sidebarCollapsed
            ? 'lg:w-0 lg:overflow-hidden lg:border-r-0 lg:opacity-0 lg:pointer-events-none'
            : 'lg:w-56 lg:opacity-100'
        }`}
      >
        <div className="w-56 flex flex-col h-full shrink-0">
        <div className="px-3.5 h-12 lg:h-11 border-b border-[var(--border-color)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 bg-blue-600 text-white rounded-md flex items-center justify-center font-bold text-xs shrink-0">
              C
            </div>
            <h1 className="text-sm font-bold tracking-tight text-[var(--text-main)] leading-none whitespace-nowrap">
              CryptoTrack
            </h1>
          </div>

          <div className="flex items-center gap-1">
            {/* Theme Toggle Button */}
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-1.5 rounded-md border border-[var(--border-color)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer min-h-[36px] min-w-[36px] lg:min-h-0 lg:min-w-0 flex items-center justify-center"
              title={`Mudar para modo ${theme === 'dark' ? 'claro' : 'escuro'}`}
              aria-label="Alternar tema"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-700" />
              )}
            </button>

            {/* Collapse sidebar on desktop */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="hidden lg:flex p-1.5 rounded-md border border-[var(--border-color)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer items-center justify-center"
              title="Recolher menu lateral"
              aria-label="Recolher menu lateral"
              id="sidebar-btn-collapse"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>

            {/* Close drawer on mobile */}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label="Fechar menu"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        
        <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
          <button
            onClick={() => navigateTab('dashboard')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 lg:py-1.5 min-h-[40px] lg:min-h-0 rounded-lg text-xs transition-colors text-left cursor-pointer whitespace-nowrap ${
              activeTab === 'dashboard'
                ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
            }`}
          >
            <Grid className="w-3.5 h-3.5 shrink-0" />
            <span>Visão Geral</span>
          </button>

          <button
            onClick={() => navigateTab('trades')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 lg:py-1.5 min-h-[40px] lg:min-h-0 rounded-lg text-xs transition-colors text-left cursor-pointer whitespace-nowrap ${
              activeTab === 'trades'
                ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
            }`}
            id="sidebar-btn-trades"
          >
            <Layers2 className="w-3.5 h-3.5 shrink-0" />
            <span>Trades</span>
          </button>

          <button
            onClick={() => navigateTab('hold')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 lg:py-1.5 min-h-[40px] lg:min-h-0 rounded-lg text-xs transition-colors text-left cursor-pointer whitespace-nowrap ${
              activeTab === 'hold'
                ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
            }`}
            id="sidebar-btn-hold"
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span>Hold</span>
          </button>

          {/* Configurações */}
          <div className="pt-2 mt-2 border-t border-[var(--border-color)]/70">
            <button
              onClick={() => {
                setSettingsOpen(prev => !prev);
                if (activeTab !== 'instituicoes' && activeTab !== 'blueprint' && activeTab !== 'dados') {
                  navigateTab('instituicoes');
                }
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 lg:py-1.5 min-h-[40px] lg:min-h-0 rounded-lg text-xs transition-colors text-left cursor-pointer whitespace-nowrap ${
                activeTab === 'instituicoes' || activeTab === 'blueprint' || activeTab === 'dados'
                  ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
              }`}
              id="sidebar-btn-configuracoes"
            >
              <div className="flex items-center gap-2.5">
                <Settings className="w-3.5 h-3.5 shrink-0" />
                <span>Configurações</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 text-[var(--text-muted)] ${
                  settingsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {settingsOpen && (
              <div className="ml-2 pl-2 border-l border-[var(--border-color)] space-y-0.5 pt-1 mt-0.5">
                <button
                  onClick={() => navigateTab('instituicoes')}
                  className={`w-full flex items-center gap-2 px-2 py-2 lg:py-1.5 min-h-[38px] lg:min-h-0 rounded-md text-xs transition-colors text-left cursor-pointer whitespace-nowrap ${
                    activeTab === 'instituicoes'
                      ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
                  }`}
                  id="sidebar-btn-instituicoes"
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Instituições</span>
                </button>

                <button
                  onClick={() => navigateTab('dados')}
                  className={`w-full flex items-center gap-2 px-2 py-2 lg:py-1.5 min-h-[38px] lg:min-h-0 rounded-md text-xs transition-colors text-left cursor-pointer whitespace-nowrap ${
                    activeTab === 'dados'
                      ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
                  }`}
                  id="sidebar-btn-dados"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Dados &amp; Backup</span>
                </button>

                <button
                  onClick={() => navigateTab('blueprint')}
                  className={`w-full flex items-center gap-2 px-2 py-2 lg:py-1.5 min-h-[38px] lg:min-h-0 rounded-md text-xs transition-colors text-left cursor-pointer whitespace-nowrap ${
                    activeTab === 'blueprint'
                      ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)]'
                  }`}
                  id="sidebar-btn-blueprint"
                >
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span>Schema SQL</span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-2.5 space-y-1.5">
            <button
              onClick={() => {
                setTradeToEdit(null);
                navigateTab('new-trade');
              }}
              className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 lg:py-1.5 min-h-[40px] lg:min-h-0 rounded-lg text-xs font-medium transition-colors text-center cursor-pointer whitespace-nowrap ${
                activeTab === 'new-trade' || activeTab === 'new-hold'
                  ? 'bg-blue-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
              id="sidebar-btn-new-trade"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Novo Trade</span>
            </button>

            <button
              onClick={() => {
                runValidationEngine();
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-2 lg:py-1.5 min-h-[40px] lg:min-h-0 border rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isSimulating
                  ? 'border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                  : 'border-[var(--border-color)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              id="sidebar-btn-validation"
            >
              <Play className="w-3 h-3 text-blue-500 shrink-0" />
              <span>Simular Cotações</span>
            </button>
          </div>
        </nav>

        <div className="p-2.5 mt-auto border-t border-[var(--border-color)] bg-[var(--bg-surface-subtle)]/30 space-y-1">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                setIsCsvImportOpen(true);
                setMobileSidebarOpen(false);
              }}
              className="flex items-center justify-center gap-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-[var(--text-main)] py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              id="sidebar-btn-import"
            >
              <Upload className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
              <span>Importar</span>
            </button>
            <button
              onClick={() => {
                handleExportTradesCSV();
                setMobileSidebarOpen(false);
              }}
              className="flex items-center justify-center gap-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] text-[var(--text-main)] py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              id="sidebar-btn-export"
              title="Exportar operações para CSV"
            >
              <Download className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
              <span>Exportar</span>
            </button>
          </div>
          <button
            onClick={() => {
              downloadCsvTemplate();
              setMobileSidebarOpen(false);
            }}
            className="w-full flex items-center justify-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-main)] py-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap"
            id="sidebar-btn-template"
          >
            <Download className="w-3 h-3 shrink-0" />
            <span>Modelo CSV</span>
          </button>
        </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className="group/layout flex-1 flex flex-col overflow-hidden h-[100dvh] bg-[var(--bg-app)] transition-colors duration-200 min-w-0"
      >
        
        {/* Top Ticker & View Header */}
        <header className="h-12 lg:h-11 border-b border-[var(--border-color)] bg-[var(--bg-surface)] px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-20">
          <div className="flex items-center lg:hidden shrink-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -ml-1.5 rounded-lg text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer shrink-0"
              aria-label="Abrir navegação"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {sidebarCollapsed && (
            <div className="hidden lg:flex items-center shrink-0 pr-2 border-r border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                className="inline-flex items-center justify-center p-1.5 rounded-md border border-[var(--border-color)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer shrink-0"
                title="Expandir menu lateral"
                aria-label="Expandir menu lateral"
                id="header-btn-expand-sidebar"
              >
                <PanelLeftOpen className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Carrossel de Cotações com os Tokens do Portfólio Ao Vivo */}
          <div className="flex-1 min-w-0 hidden sm:flex items-center">
            <PortfolioTickerCarousel
              coinPrices={coinPrices}
              portfolioCoins={portfolioCoins}
              onRefreshLivePrices={() => refreshLivePrices(true)}
              isRefreshing={isRefreshingPrices}
              lastUpdated={lastPricesUpdate}
            />
          </div>

          {/* Top Right Quick Actions + Status Ao Vivo */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={runValidationEngine}
              title="Validar stop loss e alvos nos trades abertos"
              aria-label="Validar stop loss e alvos nos trades abertos"
              className="h-8 w-8 flex items-center justify-center rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-blue-500 transition-colors cursor-pointer"
            >
              <Target className="w-3.5 h-3.5" />
            </button>

            <div
              className={`hidden sm:flex items-center gap-1.5 text-[10px] border px-2 py-0.5 rounded-md font-normal whitespace-nowrap shrink-0 ${
                wsStatus === 'ws'
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
                  : wsStatus === 'connecting'
                  ? 'text-[var(--text-muted)] bg-[var(--bg-surface-subtle)] border-[var(--border-color)]'
                  : 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25'
              }`}
              title={
                wsStatus === 'ws'
                  ? 'Streaming WebSocket Binance em tempo real ativo'
                  : wsStatus === 'connecting'
                  ? 'Conectando ao stream WebSocket...'
                  : 'Fallback REST ativo (atualização periódica)'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wsStatus === 'ws'
                    ? 'bg-emerald-500 animate-pulse'
                    : wsStatus === 'connecting'
                    ? 'bg-slate-400 animate-pulse'
                    : 'bg-amber-500'
                }`}
              />
              <span>{wsStatus === 'ws' ? 'Ao Vivo • WS' : wsStatus === 'connecting' ? 'Conectando' : 'Ao Vivo • REST'}</span>
            </div>
          </div>
        </header>

        {/* Dynamic Inner Layout Switcher */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3.5">
          <div className="max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none space-y-2.5">
          {/* Visual Alert System for Stop Loss & Registered Targets */}
          <PriceAlertsBanner
            trades={trades}
            coinPrices={coinPrices}
            onStartExitQueue={(reqs) => {
              if (reqs.length > 0) {
                setPendingExitQueue(reqs);
                setActiveTab('trades');
              }
            }}
            onOpenSingleExit={(req) => {
              setPendingExitQueue([req]);
              setActiveTab('trades');
            }}
            onNavigateToTrades={() => navigateTab('trades')}
          />
          
          {activeTab === 'dados' ? (
            /* GERENCIAMENTO DE DADOS */
            <div className="space-y-2.5 max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none">
              {/* Cabeçalho Padrão 1-linha */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
                    DADOS &amp; BACKUP
                  </h2>
                  <span className="hidden sm:inline-block h-4 w-px bg-[var(--border-color)]" />
                  <div className="flex items-center gap-3 text-xs tabular-nums text-[var(--text-muted)]">
                    <span>
                      <strong className="text-[var(--text-main)] font-semibold">{trades.length}</strong> trades
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[var(--text-main)] font-semibold">{holds.length}</strong> hold
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[var(--text-main)] font-semibold">{institutions.length}</strong> instituições
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportBackupJson}
                    className="btn-primary text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => backupFileInputRef.current?.click()}
                    className="btn-secondary text-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importar JSON</span>
                  </button>
                  <input
                    ref={backupFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleBackupFileSelected}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                {/* Backup & Cofre */}
                <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-main)]">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>Backup Completo</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Trades, Hold, Instituições e Banca em JSON versionado.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 text-[11px] text-[var(--text-muted)] cursor-pointer select-none pt-1 border-t border-[var(--border-color)]/70">
                    <input
                      type="checkbox"
                      checked={backupIncludeCreds}
                      onChange={(e) => setBackupIncludeCreds(e.target.checked)}
                      className="rounded border-[var(--border-color)] accent-blue-600"
                    />
                    <span>Incluir cofre AES-GCM criptografado</span>
                  </label>
                </div>

                {/* Limpeza */}
                <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--text-main)] block">Limpeza Local</span>
                    <p className="text-[11px] text-[var(--text-muted)]">Remova registros sem alterar instituições.</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => {
                        setConfirmModal({
                          isOpen: true,
                          title: 'Limpar Todos os Trades',
                          description: 'Apagar todos os trades cadastrados da mesa de operações? Esta ação não pode ser desfeita.',
                          confirmText: 'Apagar Trades',
                          onConfirm: handleClearTrades,
                        });
                      }}
                      className="btn-secondary !px-2.5 text-[11px]"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Trades ({trades.length})</span>
                    </button>

                    <button
                      onClick={() => {
                        setConfirmModal({
                          isOpen: true,
                          title: 'Limpar Todos os Holds',
                          description: 'Apagar todos os registros de carteira spot? Esta ação não pode ser desfeita.',
                          confirmText: 'Apagar Holds',
                          onConfirm: handleClearHolds,
                        });
                      }}
                      className="btn-secondary !px-2.5 text-[11px]"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Holds ({holds.length})</span>
                    </button>

                    <button
                      onClick={() => {
                        setConfirmModal({
                          isOpen: true,
                          title: 'Zerar Todos os Dados',
                          description: 'Zerar todos os trades e posições de hold para reiniciar com dados 100% reais?',
                          confirmText: 'Zerar Dados',
                          onConfirm: handleClearAllData,
                        });
                      }}
                      className="h-8 px-2.5 rounded-md border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-[11px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Zerar Tudo</span>
                    </button>
                  </div>
                </div>

                {/* Documentação (.docx) */}
                <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--text-main)] block">Manuais (.docx)</span>
                    <p className="text-[11px] text-[var(--text-muted)]">Documentação técnica e guia do usuário.</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={downloadingDoc !== null}
                      onClick={() => handleDownloadWordDoc('tech')}
                      className="btn-secondary !px-2.5 text-[11px] disabled:opacity-60"
                    >
                      <FileCheck2 className="w-3 h-3" />
                      <span>{downloadingDoc === 'tech' ? 'Gerando...' : 'Técnica'}</span>
                      <Download className="w-3 h-3 opacity-70" />
                    </button>

                    <button
                      type="button"
                      disabled={downloadingDoc !== null}
                      onClick={() => handleDownloadWordDoc('user')}
                      className="btn-secondary !px-2.5 text-[11px] disabled:opacity-60"
                    >
                      <FileCheck2 className="w-3 h-3" />
                      <span>{downloadingDoc === 'user' ? 'Gerando...' : 'Usuário'}</span>
                      <Download className="w-3 h-3 opacity-70" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === 'blueprint' ? (
              /* DATABASE BLUEPRINT */
              <div className="space-y-2.5 max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
                    SCHEMA SQL
                  </h2>
                  <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                    PostgreSQL · RLS Ativo
                  </span>
                </div>
                <DBBlueprint />
              </div>
            ) : activeTab === 'instituicoes' ? (
              /* GERENCIADOR DE INSTITUIÇÕES */
              <InstitutionsManager
                institutions={institutions}
                trades={trades}
                holds={holds}
                onAddInstitution={handleAddInstitution}
                onUpdateInstitution={handleUpdateInstitution}
                onDeleteInstitution={handleDeleteInstitution}
                onSaveAccount={handleSaveInstitutionAccount}
                onDeleteAccount={handleDeleteInstitutionAccount}
                onImportToTradeDesk={handleImportTradesFromExchange}
                onImportToHoldDesk={handleImportHoldsFromExchange}
                onNavigateTab={(tab) => setActiveTab(tab)}
                showNotification={showNotification}
              />
            ) : activeTab === 'new-trade' || activeTab === 'new-hold' ? (
              /* FORMULÁRIO UNIFICADO DE NOVA OPERAÇÃO (CATEGORIA TRADE vs HOLD) */
              activeTab === 'new-trade' ? (
                <NewTradeForm
                  institutions={institutions}
                  openTrades={trades.filter(t => t.status === 'Aberto')}
                  onSubmitTrade={handleRegisterDetailedTrade}
                  onCancel={() => {
                    setActiveTab('trades');
                    setTradeToEdit(null);
                  }}
                  onSwitchToHold={!tradeToEdit ? () => {
                    setTradeToEdit(null);
                    setHoldToEdit(null);
                    setActiveTab('new-hold');
                  } : undefined}
                  tradeToEdit={tradeToEdit}
                  saldoBanca={saldoBanca}
                  theme={theme}
                />
              ) : (
                <NewHoldForm
                  institutions={institutions}
                  holdToEdit={holdToEdit}
                  onSubmitHold={handleRegisterDetailedHold}
                  onCancel={() => {
                    setHoldToEdit(null);
                    setActiveTab('hold');
                  }}
                  onSwitchToTrade={!holdToEdit ? () => {
                    setTradeToEdit(null);
                    setHoldToEdit(null);
                    setActiveTab('new-trade');
                  } : undefined}
                />
              )
            ) : activeTab === 'trades' ? (
              /* MESA DE TRADES */
              <TradeDeskView
                trades={trades}
                setTrades={setTrades}
                coinPrices={coinPrices}
                setCoinPrices={setCoinPrices}
                institutions={institutions}
                onDeleteTrade={handleDeleteTrade}
                onRegisterDetailedTrade={handleRegisterDetailedTrade}
                onEditTrade={(trade) => {
                  setTradeToEdit(trade);
                  setActiveTab('new-trade');
                }}
                showNotification={showNotification}
                setIsCsvImportOpen={setIsCsvImportOpen}
                isSimulating={isSimulating}
                setIsSimulating={setIsSimulating}
                simulatedActivePnL={simulatedActivePnL}
                setSimulatedActivePnL={setSimulatedActivePnL}
                downloadCsvTemplate={downloadCsvTemplate}
                onLaunchTradeClick={() => {
                  setTradeToEdit(null);
                  setActiveTab('new-trade');
                }}
                saldoBanca={saldoBanca}
                setSaldoBanca={setSaldoBanca}
                pendingExitQueue={pendingExitQueue}
                onAdvanceExitQueue={() => setPendingExitQueue((prev) => prev.slice(1))}
                onClearExitQueue={() => setPendingExitQueue([])}
                theme={theme}
              />
            ) : activeTab === 'hold' ? (
              <HoldDeskView
                holds={holds}
                setHolds={setHolds}
                coinPrices={coinPrices}
                setCoinPrices={setCoinPrices}
                institutions={institutions}
                onLaunchHoldClick={() => {
                  setHoldToEdit(null);
                  setActiveTab('new-hold');
                }}
                onEditHold={(hold) => {
                  setHoldToEdit(hold);
                  setActiveTab('new-hold');
                }}
                showNotification={showNotification}
                theme={theme}
              />
            ) : (
              /* DASHBOARD PRINCIPAL */
              <DashboardView
                trades={trades}
                holds={holds}
                institutions={institutions}
                coinPrices={coinPrices}
                isSimulating={isSimulating}
                simulatedActivePnL={simulatedActivePnL}
                currency={currency}
                onCurrencyChange={setCurrency}
                usdBrlRate={usdBrlQuote.rate}
                usdBrlSource={usdBrlQuote.source}
                onLaunchTradeClick={() => navigateTab('new-trade')}
                onLaunchHoldClick={() => navigateTab('new-hold')}
                theme={theme}
              />
            )}
          </div>
        </div>

        {/* Clean Minimalist Footer */}
        <footer className="border-t border-[var(--border-color)] bg-[var(--bg-surface)] shrink-0 py-1.5 text-[11px] text-[var(--text-muted)] select-none">
          <div className="max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none px-3 sm:px-4 flex items-center justify-between gap-2">
            <span>CryptoTrack</span>
            <span className="tabular-nums">
              USD/BRL R$ {usdBrlQuote.rate.toFixed(2)} · {wsStatus === 'ws' ? 'WebSocket Ativo' : 'Sincronizado'}
            </span>
          </div>
        </footer>
      </main>

      {isCsvImportOpen && (
        <CSVImporter 
          isOpen={isCsvImportOpen} 
          onClose={() => setIsCsvImportOpen(false)} 
          onImportSuccess={(count, newTrades) => {
            setTrades(prev => consolidateOpenTrades([...newTrades, ...prev], institutions).trades);
            showNotification(`${count} registros importados com sucesso!`, 'success');
          }} 
        />
      )}

      {/* MODAL DE CONFIRMAÇÃO DE RESTAURAÇÃO DE BACKUP JSON */}
      {pendingBackupRestore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-[var(--text-main)]">Restaurar Backup JSON</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Exportado em {formatDateTimeDDMMAAHHMM(pendingBackupRestore.summary.exportedAt)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">Trades</span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-main)]">{pendingBackupRestore.summary.tradesCount}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">Spot</span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-main)]">{pendingBackupRestore.summary.holdsCount}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">Instituições</span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-main)]">{pendingBackupRestore.summary.institutionsCount}</span>
              </div>
            </div>

            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Escolha <strong className="text-[var(--text-main)]">Mesclar</strong> para adicionar apenas novos registros mantendo os atuais, ou <strong className="text-[var(--text-main)]">Substituir Tudo</strong> para restaurar exatamente este snapshot.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setPendingBackupRestore(null)}
                className="px-3 py-2 rounded-lg text-xs font-normal text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleConfirmBackupRestore('merge')}
                className="px-3 py-2 rounded-lg text-xs font-normal text-[var(--text-main)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface)] border border-[var(--border-color)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Mesclar Dados
              </button>
              <button
                type="button"
                onClick={() => handleConfirmBackupRestore('replace')}
                className="px-3 py-2 rounded-lg text-xs font-normal text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
              >
                Substituir Tudo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE LIMPEZA DE DADOS */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-normal text-[var(--text-main)]">{confirmModal.title}</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">Ação irreversível de higienização</p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-main)] leading-relaxed font-normal">
              {confirmModal.description}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 rounded-lg text-xs font-normal text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(prev => ({ ...prev, isOpen: false }));
                }}
                className="px-4 py-2 rounded-lg text-xs font-normal text-white bg-rose-600 hover:bg-rose-700 transition-colors cursor-pointer shadow-xs"
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
