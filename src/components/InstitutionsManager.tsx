import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Building2, 
  Trash2, 
  Edit3, 
  Plus, 
  Check, 
  X, 
  HelpCircle,
  TrendingUp,
  Wallet,
  Globe,
  DollarSign,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Layers,
  ArrowDownToLine,
  FileUp,
  FileText,
  CreditCard,
  Mail,
  Hash,
  Tag,
  Copy,
  ChevronDown,
  ChevronUp,
  Server
} from 'lucide-react';
import { Instituicao, InstituicaoConta, InstituicaoTipo, Trade, Hold } from '../types';
import type { QuantfuryImportSummary } from '../lib/quantfuryParser';
import { parseQuantfuryPdfFile } from '../lib/quantfuryPdfClient';
import {
  testExchangeConnection,
  fetchExchangeDiagnostics,
  getExchangeProfile,
  cleanCredential,
  cleanApiToken,
  ConnectionTestResult,
  ExchangeDiagnosticsResponse,
} from '../lib/exchangeApi';
import { getPrimaryAccount, resolveRecordAccount } from '../lib/institutionAccounts';
import { formatDateTimeDDMMAAHHMM, getLocalDateTimeInputValue } from '../lib/dateFormat';
import DateTimeInput from './DateTimeInput';
import ExchangeSyncModal from './ExchangeSyncModal';
import MasterPasswordModal from './MasterPasswordModal';
import InstitutionIcon, { PRESET_INSTITUTION_ICONS, detectIconFromName } from './InstitutionIcon';
import {
  hasMasterPasswordConfigured,
  isSessionUnlocked,
  getSessionPassword,
  clearSessionPassword,
  encryptInstitution,
  decryptInstitution,
  isEncrypted,
  hasLegacyPlaintextCredentials,
} from '../lib/cryptoStorage';

interface InstitutionsManagerProps {
  institutions: Instituicao[];
  trades?: Trade[];
  holds?: Hold[];
  onAddInstitution: (inst: { 
    nome: string; 
    tipo: InstituicaoTipo; 
    cor_hex: string; 
    native_coin?: string;
    icone?: string;
    api_key?: string;
    api_secret?: string;
    passphrase?: string;
    ambiente?: 'Mainnet' | 'Testnet';
    status_conexao?: 'Conectado' | 'Pendente' | 'Erro' | 'Não configurado';
    contas?: InstituicaoConta[];
    initialAccount?: {
      nome_conta: string;
      codigo_id?: string;
      data_abertura?: string;
      email?: string;
      referencia?: string;
    };
  }) => void;
  onUpdateInstitution: (
    id: string,
    inst: Partial<Instituicao>,
    options?: { silent?: boolean }
  ) => void;
  onDeleteInstitution: (id: string) => void;
  onSaveAccount?: (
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
  ) => void;
  onDeleteAccount?: (institutionId: string, accountId: string) => void;
  onImportToTradeDesk?: (trades: Trade[]) => void;
  onImportToHoldDesk?: (holds: Hold[], options?: { replaceExchange?: string }) => void;
  onNavigateTab?: (tab: 'trades' | 'hold') => void;
  showNotification?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export default function InstitutionsManager({
  institutions,
  trades = [],
  holds = [],
  onAddInstitution,
  onUpdateInstitution,
  onDeleteInstitution,
  onSaveAccount = () => {},
  onDeleteAccount = () => {},
  onImportToTradeDesk = () => {},
  onImportToHoldDesk = () => {},
  onNavigateTab = () => {},
  showNotification = () => {},
}: InstitutionsManagerProps) {
  const getTodayDate = () => getLocalDateTimeInputValue();

  // Campos básicos
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<InstituicaoTipo>('CEX');
  const [corHex, setCorHex] = useState('#22c55e');
  const [nativeCoin, setNativeCoin] = useState('');
  const [icone, setIcone] = useState<string>('');
  const [customIconUrl, setCustomIconUrl] = useState<string>('');
  const [showAllIcons, setShowAllIcons] = useState<boolean>(false);

  type DraftAccount = {
    tempId: string;
    nome_conta: string;
    codigo_id: string;
    data_abertura: string;
    email: string;
    referencia: string;
    is_padrao: boolean;
  };

  const makeDraftAccount = (index: number, isDefault = false): DraftAccount => ({
    tempId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${index}`,
    nome_conta: index === 0 ? 'Conta Principal' : `Conta ${index + 1}`,
    codigo_id: '',
    data_abertura: getTodayDate(),
    email: '',
    referencia: '',
    is_padrao: isDefault,
  });

  // Contas iniciais ao cadastrar nova instituição (permite criar 1, 2 ou mais contas já no cadastro)
  const [draftAccounts, setDraftAccounts] = useState<DraftAccount[]>(() => [makeDraftAccount(0, true)]);

  // Gestão de múltiplas contas (na lista de instituições ou no modo de edição)
  const [expandedAccountsInstId, setExpandedAccountsInstId] = useState<string | null>(null);
  const [accountEditor, setAccountEditor] = useState<{
    institutionId: string;
    source: 'form' | 'list';
    id?: string;
    nome_conta: string;
    codigo_id: string;
    data_abertura: string;
    email: string;
    referencia: string;
    is_padrao: boolean;
  } | null>(null);

  // Campos de API
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [ambiente, setAmbiente] = useState<'Mainnet' | 'Testnet'>('Mainnet');

  // Visibilidade de senhas
  const [showSecret, setShowSecret] = useState(false);
  const [showPassphrase, setShowPassphrase] = useState(false);
  // Teste de conexão local no formulário
  const [testingFormConnection, setTestingFormConnection] = useState(false);
  const [formTestResult, setFormTestResult] = useState<ConnectionTestResult | null>(null);
  const [lastTestedSignature, setLastTestedSignature] = useState('');
  const [initialEditSignature, setInitialEditSignature] = useState('');

  // Diagnóstico de conectividade e IP de saída do servidor
  const [diagnostics, setDiagnostics] = useState<ExchangeDiagnosticsResponse | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(false);
  const [showDiagnosticsDetails, setShowDiagnosticsDetails] = useState(false);
  const [copiedServerIp, setCopiedServerIp] = useState(false);

  const loadDiagnostics = useCallback(async (refresh = false) => {
    setLoadingDiagnostics(true);
    try {
      const data = await fetchExchangeDiagnostics(refresh);
      if (data) setDiagnostics(data);
    } finally {
      setLoadingDiagnostics(false);
    }
  }, []);

  useEffect(() => {
    void loadDiagnostics(false);
  }, [loadDiagnostics]);

  const handleCopyServerIp = async () => {
    if (!diagnostics?.outboundIp) return;
    try {
      await navigator.clipboard.writeText(diagnostics.outboundIp);
      setCopiedServerIp(true);
      showNotification(`IP ${diagnostics.outboundIp} copiado para a área de transferência.`, 'info');
      setTimeout(() => setCopiedServerIp(false), 2000);
    } catch {
      showNotification('Não foi possível copiar o IP automaticamente.', 'error');
    }
  };

  const buildCredSignature = (
    n: string,
    amb: 'Mainnet' | 'Testnet',
    k: string,
    s: string,
    p: string
  ) => `${n.trim().toLowerCase()}|${amb}|${cleanApiToken(k)}|${cleanApiToken(s)}|${cleanCredential(p)}`;

  // Edit mode tracking & refs para rolagem/foco imediato ao editar chaves
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [decryptWarningInst, setDecryptWarningInst] = useState<Instituicao | null>(null);
  const [highlightedApiKeys, setHighlightedApiKeys] = useState(false);
  const formSectionRef = useRef<HTMLDivElement>(null);
  const apiKeysSectionRef = useRef<HTMLDivElement>(null);
  const apiKeyInputRef = useRef<HTMLInputElement>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const focusEditTarget = useCallback((focusApiKeys: boolean) => {
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }

    requestAnimationFrame(() => {
      setTimeout(() => {
        if (focusApiKeys && apiKeysSectionRef.current) {
          apiKeysSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setHighlightedApiKeys(true);
          apiKeyInputRef.current?.focus({ preventScroll: true });
          highlightTimerRef.current = setTimeout(() => {
            setHighlightedApiKeys(false);
            highlightTimerRef.current = null;
          }, 2400);
        } else if (formSectionRef.current) {
          formSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 80);
    });
  }, []);

  // Modal de Sincronização e Importação
  const [syncModalInstitution, setSyncModalInstitution] = useState<Instituicao | null>(null);

  // Importação de Relatório Quantfury (PDF) direto para Hold
  const [quantfuryModalOpen, setQuantfuryModalOpen] = useState(false);
  const [quantfuryTargetExchange, setQuantfuryTargetExchange] = useState('Quantfury');
  const [quantfuryTargetAccountId, setQuantfuryTargetAccountId] = useState('');
  const [quantfuryFileName, setQuantfuryFileName] = useState('');
  const [quantfuryUploading, setQuantfuryUploading] = useState(false);
  const [quantfuryError, setQuantfuryError] = useState<string | null>(null);
  const [quantfuryParsed, setQuantfuryParsed] = useState<{
    holds: Hold[];
    summary: QuantfuryImportSummary;
  } | null>(null);
  const [quantfuryReplaceExisting, setQuantfuryReplaceExisting] = useState(true);

  // Estado do Cofre / Senha Mestre
  const [vaultModal, setVaultModal] = useState<{
    isOpen: boolean;
    mode: 'set' | 'unlock';
    title?: string;
    description?: string;
  }>({ isOpen: false, mode: 'set' });
  const [pendingVaultAction, setPendingVaultAction] = useState<((masterPwd: string) => Promise<void>) | null>(null);
  const [vaultHasPassword, setVaultHasPassword] = useState<boolean>(() => hasMasterPasswordConfigured());
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(() => isSessionUnlocked());

  const refreshVaultFlags = () => {
    setVaultHasPassword(hasMasterPasswordConfigured());
    setVaultUnlocked(isSessionUnlocked());
  };

  const ensureVaultUnlocked = (
    action: (masterPwd: string) => Promise<void>,
    opts?: { title?: string; description?: string; forceMode?: 'set' | 'unlock' }
  ) => {
    const hasConfigured = hasMasterPasswordConfigured();
    const currentPwd = getSessionPassword();
    if (currentPwd && (hasConfigured || opts?.forceMode === 'unlock')) {
      void action(currentPwd);
      return;
    }

    setPendingVaultAction(() => action);
    setVaultModal({
      isOpen: true,
      mode: opts?.forceMode ?? (hasConfigured ? 'unlock' : 'set'),
      title: opts?.title,
      description: opts?.description,
    });
  };

  const resetForm = () => {
    setNome('');
    setTipo('CEX');
    setCorHex('#22c55e');
    setNativeCoin('');
    setIcone('');
    setCustomIconUrl('');
    setShowAllIcons(false);
    setDraftAccounts([makeDraftAccount(0, true)]);
    setApiKey('');
    setApiSecret('');
    setPassphrase('');
    setAmbiente('Mainnet');
    setShowSecret(false);
    setShowPassphrase(false);
    setEditingId(null);
    setDecryptWarningInst(null);
    setFormTestResult(null);
    setLastTestedSignature('');
    setInitialEditSignature('');
    setAccountEditor((prev) => (prev?.source === 'form' ? null : prev));
  };

  const handleNomeChange = (val: string) => {
    setNome(val);
    setFormTestResult(null);
    setLastTestedSignature('');
    // Se o usuário ainda não escolheu um ícone específico, tenta auto-detectar
    if (!icone && !customIconUrl) {
      const autoIcon = detectIconFromName(val);
      if (autoIcon) {
        setIcone(autoIcon);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;

    let preparedAccounts: InstituicaoConta[] | undefined;
    if (!editingId) {
      const sanitizedDrafts = draftAccounts.map((acc) => ({
        ...acc,
        nome_conta: acc.nome_conta.trim(),
      }));
      if (sanitizedDrafts.length === 0 || sanitizedDrafts.some((acc) => !acc.nome_conta)) {
        showNotification('Informe o nome de todas as contas adicionadas.', 'error');
        return;
      }
      const lowerNames = new Set<string>();
      for (const acc of sanitizedDrafts) {
        const key = acc.nome_conta.toLowerCase();
        if (lowerNames.has(key)) {
          showNotification(`Já existe outra conta com o nome "${acc.nome_conta}".`, 'error');
          return;
        }
        lowerNames.add(key);
      }
      const hasDefault = sanitizedDrafts.some((acc) => acc.is_padrao);
      const nowIso = new Date().toISOString();
      preparedAccounts = sanitizedDrafts.map((acc, idx) => ({
        id: `acc-${crypto.randomUUID().substring(0, 8)}`,
        nome_conta: acc.nome_conta,
        codigo_id: acc.codigo_id.trim(),
        data_abertura: acc.data_abertura.trim() || getTodayDate(),
        email: acc.email.trim(),
        referencia: acc.referencia.trim(),
        is_padrao: hasDefault ? acc.is_padrao : idx === 0,
        created_at: nowIso,
      }));
    }

    const finalIcone = customIconUrl.trim() || icone || detectIconFromName(nome.trim()) || undefined;
    const primaryPrepared = preparedAccounts?.find((a) => a.is_padrao) || preparedAccounts?.[0];

    const cleanedApiKey = cleanApiToken(apiKey);
    const cleanedApiSecret = cleanApiToken(apiSecret);
    const cleanedPassphrase = cleanCredential(passphrase);
    const currentSig = buildCredSignature(nome, ambiente, cleanedApiKey, cleanedApiSecret, cleanedPassphrase);
    const existingInst = editingId ? institutions.find((i) => i.id === editingId) : undefined;

    let resolvedStatus: 'Conectado' | 'Pendente' | 'Erro' | 'Não configurado' = 'Não configurado';
    if (cleanedApiKey && cleanedApiSecret) {
      if (formTestResult && lastTestedSignature === currentSig) {
        resolvedStatus = formTestResult.success ? 'Conectado' : 'Erro';
      } else if (existingInst && initialEditSignature === currentSig && existingInst.status_conexao) {
        resolvedStatus = existingInst.status_conexao;
      } else {
        resolvedStatus = 'Pendente';
      }
    }

    const basePayload = {
      nome: nome.trim(),
      tipo,
      cor_hex: corHex,
      native_coin: nativeCoin.trim().toUpperCase(),
      icone: finalIcone,
      api_key: cleanedApiKey,
      api_secret: cleanedApiSecret,
      passphrase: cleanedPassphrase,
      ambiente,
      status_conexao: resolvedStatus,
      ...(!editingId && preparedAccounts
        ? {
            contas: preparedAccounts,
            initialAccount: primaryPrepared
              ? {
                  nome_conta: primaryPrepared.nome_conta,
                  codigo_id: primaryPrepared.codigo_id,
                  data_abertura: primaryPrepared.data_abertura,
                  email: primaryPrepared.email,
                  referencia: primaryPrepared.referencia,
                }
              : undefined,
          }
        : {}),
    };

    const hasCredentialsToSave = Boolean(basePayload.api_key || basePayload.api_secret || basePayload.passphrase);
    const shouldPreserveUndecryptable = Boolean(
      editingId && decryptWarningInst && decryptWarningInst.id === editingId && !hasCredentialsToSave && existingInst
    );

    const persistWithEncryption = async (masterPwd: string) => {
      setSavingForm(true);
      try {
        const tempInst: Instituicao = {
          id: editingId || 'temp',
          nome: basePayload.nome,
          tipo: basePayload.tipo,
          cor_hex: basePayload.cor_hex,
          created_at: new Date().toISOString(),
          api_key: basePayload.api_key,
          api_secret: basePayload.api_secret,
          passphrase: basePayload.passphrase,
        };
        const encrypted = await encryptInstitution(tempInst, masterPwd);
        const encryptedPayload = {
          ...basePayload,
          api_key: encrypted.api_key,
          api_secret: encrypted.api_secret,
          passphrase: encrypted.passphrase,
        };

        if (editingId) {
          onUpdateInstitution(editingId, encryptedPayload);
        } else {
          onAddInstitution(encryptedPayload);
        }
        resetForm();
        refreshVaultFlags();
      } catch (err: any) {
        showNotification(err?.message || 'Não foi possível criptografar e salvar as chaves.', 'error');
      } finally {
        setSavingForm(false);
      }
    };

    if (hasCredentialsToSave) {
      ensureVaultUnlocked(persistWithEncryption, {
        title: hasMasterPasswordConfigured()
          ? 'Desbloquear Cofre para Salvar Chaves'
          : 'Proteger Chaves de API com Senha Mestre',
        description: hasMasterPasswordConfigured()
          ? 'Informe sua Senha Mestre para criptografar as credenciais antes de salvar.'
          : 'Crie uma Senha Mestre para criptografar suas chaves de API localmente em AES-GCM 256.',
      });
      return;
    }

    if (editingId) {
      if (shouldPreserveUndecryptable && existingInst) {
        const { api_key: _k, api_secret: _s, passphrase: _p, status_conexao: _st, ...metaOnly } = basePayload;
        onUpdateInstitution(editingId, metaOnly);
      } else {
        onUpdateInstitution(editingId, basePayload);
      }
    } else {
      onAddInstitution(basePayload);
    }

    resetForm();
  };

  const populateEditForm = (
    inst: Instituicao,
    opts?: { focusApiKeys?: boolean; undecryptableSource?: Instituicao | null }
  ) => {
    setEditingId(inst.id);
    setNome(inst.nome);
    setTipo(inst.tipo);
    setCorHex(inst.cor_hex);
    setNativeCoin(inst.native_coin || '');
    const currentIcon = inst.icone || detectIconFromName(inst.nome) || '';
    if (currentIcon.startsWith('http://') || currentIcon.startsWith('https://') || currentIcon.startsWith('data:image')) {
      setCustomIconUrl(currentIcon);
      setIcone('');
    } else {
      setIcone(currentIcon);
      setCustomIconUrl('');
    }
    const loadedKey = cleanCredential(inst.api_key);
    const loadedSecret = cleanCredential(inst.api_secret);
    const loadedPass = cleanCredential(inst.passphrase);
    const loadedAmb = inst.ambiente || 'Mainnet';
    setApiKey(loadedKey);
    setApiSecret(loadedSecret);
    setPassphrase(loadedPass);
    setAmbiente(loadedAmb);
    setDecryptWarningInst(opts?.undecryptableSource ?? null);
    setFormTestResult(null);
    setLastTestedSignature('');
    setInitialEditSignature(buildCredSignature(inst.nome, loadedAmb, loadedKey, loadedSecret, loadedPass));
    focusEditTarget(Boolean(opts?.focusApiKeys));
  };

  const handleEditClick = (inst: Instituicao, opts?: { focusApiKeys?: boolean }) => {
    const latest = institutions.find((i) => i.id === inst.id);
    const mergedInst: Instituicao = {
      ...(latest || inst),
      api_key: !isEncrypted(inst.api_key) ? inst.api_key : (latest?.api_key ?? inst.api_key),
      api_secret: !isEncrypted(inst.api_secret) ? inst.api_secret : (latest?.api_secret ?? inst.api_secret),
      passphrase: !isEncrypted(inst.passphrase) ? inst.passphrase : (latest?.passphrase ?? inst.passphrase),
    };

    const needsDecrypt =
      isEncrypted(mergedInst.api_key) || isEncrypted(mergedInst.api_secret) || isEncrypted(mergedInst.passphrase);
    if (!needsDecrypt) {
      populateEditForm(mergedInst, opts);
      return;
    }

    ensureVaultUnlocked(
      async (masterPwd) => {
        setLoadingEditId(mergedInst.id);
        try {
          const decrypted = await decryptInstitution(mergedInst, masterPwd);
          populateEditForm(decrypted, opts);
        } catch {
          showNotification(
            'Não foi possível descriptografar as chaves salvas. Você pode informar novas chaves ou tentar outra senha mestre.',
            'error'
          );
          populateEditForm(
            { ...mergedInst, api_key: '', api_secret: '', passphrase: '' },
            { focusApiKeys: true, undecryptableSource: mergedInst }
          );
        } finally {
          setLoadingEditId(null);
        }
      },
      {
        forceMode: 'unlock',
        title: 'Desbloquear para Editar Chaves',
        description: 'Informe a Senha Mestre para visualizar e editar as credenciais salvas.',
      }
    );
  };

  const handleOpenSyncModal = (inst: Instituicao) => {
    const needsDecrypt =
      isEncrypted(inst.api_key) || isEncrypted(inst.api_secret) || isEncrypted(inst.passphrase);
    if (!needsDecrypt) {
      setSyncModalInstitution(inst);
      return;
    }

    ensureVaultUnlocked(
      async (masterPwd) => {
        try {
          const decrypted = await decryptInstitution(inst, masterPwd);
          setSyncModalInstitution(decrypted);
        } catch {
          showNotification('Senha mestre incorreta ou falha ao desbloquear credenciais.', 'error');
        }
      },
      {
        forceMode: 'unlock',
        title: 'Desbloquear Credenciais da Corretora',
        description: 'Desbloqueie o cofre nesta sessão para autenticar e sincronizar saldos.',
      }
    );
  };

  const handleCancelEdit = () => {
    resetForm();
  };

  // Testar conexão real direto do formulário
  const handleTestFormConnection = async () => {
    const cleanedKey = cleanApiToken(apiKey);
    const cleanedSecret = cleanApiToken(apiSecret);
    const cleanedPass = cleanCredential(passphrase);

    if (!cleanedKey || !cleanedSecret) {
      showNotification('Preencha a API Key e o API Secret para testar.', 'info');
      return;
    }

    setTestingFormConnection(true);
    setFormTestResult(null);

    const tempInst: Instituicao = {
      id: editingId || 'temp',
      nome: nome.trim() || 'Corretora',
      tipo,
      cor_hex: corHex,
      created_at: new Date().toISOString(),
      api_key: cleanedKey,
      api_secret: cleanedSecret,
      passphrase: cleanedPass,
      ambiente,
    };
    const testedSig = buildCredSignature(tempInst.nome, ambiente, cleanedKey, cleanedSecret, cleanedPass);

    try {
      const result = await testExchangeConnection(tempInst);
      setFormTestResult(result);
      setLastTestedSignature(testedSig);

      if (editingId && initialEditSignature === testedSig) {
        onUpdateInstitution(
          editingId,
          {
            status_conexao: result.success ? 'Conectado' : 'Erro',
            ...(result.success ? { ultimo_sync: new Date().toISOString() } : {}),
          },
          { silent: true }
        );
      }

      if (result.success) {
        showNotification(`Conexão com ${tempInst.nome} autenticada! (${result.latencyMs}ms)`, 'success');
      } else {
        showNotification(result.message, 'error');
      }
    } catch {
      setFormTestResult({
        success: false,
        latencyMs: 0,
        exchangeName: tempInst.nome,
        message: 'Erro ao validar conexão com a corretora.',
        permissions: [],
      });
      setLastTestedSignature(testedSig);
    } finally {
      setTestingFormConnection(false);
    }
  };

  const getExistingHoldCountForExchange = (exchangeName: string) => {
    const key = exchangeName.trim().toLowerCase();
    return holds.filter((h) => (h.exchange || '').trim().toLowerCase() === key).length;
  };

  const handleOpenQuantfuryPdfModal = (exchangeName = 'Quantfury') => {
    const cleanName = exchangeName.trim() || 'Quantfury';
    const existingCount = getExistingHoldCountForExchange(cleanName);
    const qfInst = institutions.find((i) => i.nome.trim().toLowerCase() === cleanName.toLowerCase());
    const primaryAcc = getPrimaryAccount(qfInst);
    setQuantfuryTargetExchange(cleanName);
    setQuantfuryTargetAccountId(primaryAcc?.id || '');
    setQuantfuryReplaceExisting(existingCount > 0);
    setQuantfuryFileName('');
    setQuantfuryError(null);
    setQuantfuryParsed(null);
    setQuantfuryUploading(false);
    setQuantfuryModalOpen(true);
  };

  const handleQuantfuryPdfSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setQuantfuryFileName(file.name);
    setQuantfuryUploading(true);
    setQuantfuryError(null);
    setQuantfuryParsed(null);

    try {
      const parsed = await parseQuantfuryPdfFile(file, quantfuryTargetExchange);
      setQuantfuryParsed({
        holds: parsed.holds,
        summary: parsed.summary,
      });
    } catch (err) {
      setQuantfuryError(
        err instanceof Error ? err.message : 'Não foi possível processar o relatório PDF da Quantfury.'
      );
    } finally {
      setQuantfuryUploading(false);
      e.target.value = '';
    }
  };

  const handleConfirmQuantfuryImport = () => {
    if (!quantfuryParsed || quantfuryParsed.holds.length === 0) return;

    const targetInst = institutions.find(
      (i) => i.nome.trim().toLowerCase() === quantfuryTargetExchange.trim().toLowerCase()
    );
    const chosenAccount =
      targetInst?.contas?.find((c) => c.id === quantfuryTargetAccountId) || getPrimaryAccount(targetInst);

    if (!targetInst) {
      onAddInstitution({
        nome: quantfuryTargetExchange,
        tipo: 'CEX',
        cor_hex: '#00D1FF',
        icone: 'quantfury',
        ambiente: 'Mainnet',
        initialAccount: {
          nome_conta: 'Conta Principal',
        },
      });
    }

    const taggedHolds: Hold[] = quantfuryParsed.holds.map((h) => ({
      ...h,
      conta_corretora_id: chosenAccount?.id,
      conta_corretora_nome: chosenAccount?.nome_conta || 'Conta Principal',
    }));

    onImportToHoldDesk(taggedHolds, {
      replaceExchange: quantfuryReplaceExisting ? quantfuryTargetExchange : undefined,
    });

    showNotification(
      `${taggedHolds.length} lançamentos da ${quantfuryTargetExchange} (${chosenAccount?.nome_conta || 'Conta Principal'}) importados para Hold (UTC-3)!`,
      'success'
    );
    setQuantfuryModalOpen(false);
    onNavigateTab('hold');
  };

  // Helper icons for Institution Types
  const getTipoIcon = (t: InstituicaoTipo) => {
    switch (t) {
      case 'CEX': return <Globe className="w-3.5 h-3.5 text-[var(--accent-info)]" />;
      case 'DEX': return <TrendingUp className="w-3.5 h-3.5 text-[var(--accent-warn)]" />;
      case 'Wallet': return <Wallet className="w-3.5 h-3.5 text-[var(--accent-primary-fg)]" />;
      case 'Bank': return <DollarSign className="w-3.5 h-3.5 text-[var(--text-muted)]" />;
      default: return <HelpCircle className="w-3.5 h-3.5 text-[var(--text-muted)]" />;
    }
  };

  const getTipoLabel = (t: InstituicaoTipo) => {
    switch (t) {
      case 'CEX': return 'Centralizada (CEX)';
      case 'DEX': return 'Descentralizada (DEX)';
      case 'Wallet': return 'Carteira (Wallet)';
      case 'Bank': return 'Banco (Bank)';
      default: return t;
    }
  };

  const formProfile = getExchangeProfile(nome);
  const isPassphraseRequired = formProfile.requiresPassphrase;
  const formDiagEntry = formProfile.diagnosticId
    ? diagnostics?.exchanges.find((e) => e.id === formProfile.diagnosticId)
    : undefined;

  const onlineExchangesCount = diagnostics ? diagnostics.exchanges.filter((e) => e.status === 'ok').length : 0;
  const blockedExchangesCount = diagnostics ? diagnostics.exchanges.filter((e) => e.status === 'geo_blocked').length : 0;

  const totalAccounts = institutions.reduce((sum, inst) => sum + (inst.contas?.length || 0), 0);
  const quantfuryInst = institutions.find((i) => i.nome.toLowerCase().includes('quantfury'));

  return (
    <div className="max-w-7xl mx-auto group-data-[collapsed=true]/layout:max-w-none space-y-2.5 text-[var(--text-main)] font-sans">

      {/* ─── HEADER UNIFICADO: INSTITUIÇÕES ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-2.5 sm:px-3.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 transition-colors">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-main)] whitespace-nowrap">
            INSTITUIÇÕES
          </h2>
          <div className="h-4 w-px bg-[var(--border-color)] hidden sm:block" />
          <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {institutions.length} {institutions.length === 1 ? 'ativa' : 'ativas'} · {totalAccounts} {totalAccounts === 1 ? 'conta' : 'contas'} · AES-GCM 256
          </span>
        </div>

        <div className="flex items-center gap-1.5 ml-auto flex-wrap">
          {quantfuryInst && (
            <button
              type="button"
              onClick={() => handleOpenQuantfuryPdfModal(quantfuryInst.nome)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-[var(--accent-info)]/30 bg-[var(--accent-info-soft)] text-[var(--accent-info)] hover:opacity-90 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              title="Importar Relatório Quantfury (PDF) para Hold"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Importar PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              ensureVaultUnlocked(
                async () => {
                  refreshVaultFlags();
                  showNotification('Cofre de credenciais ativo e protegido com AES-GCM 256.', 'success');
                },
                {
                  title: vaultHasPassword ? 'Desbloquear Cofre' : 'Configurar Senha Mestre',
                  description: vaultHasPassword
                    ? 'Desbloqueie suas chaves de API para esta sessão.'
                    : 'Defina uma Senha Mestre para criptografar suas chaves de API no navegador.',
                }
              );
            }}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              vaultHasPassword && vaultUnlocked
                ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)]/30 text-[var(--accent-info)]'
                : vaultHasPassword
                ? 'bg-[var(--accent-warn-soft)] border-[var(--accent-warn)]/30 text-[var(--accent-warn)]'
                : 'bg-[var(--bg-surface-subtle)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
            title="Gerenciar criptografia AES-GCM das chaves de API"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {vaultHasPassword && vaultUnlocked
                ? 'Cofre Desbloqueado'
                : vaultHasPassword
                ? 'Desbloquear Cofre'
                : hasLegacyPlaintextCredentials()
                ? 'Proteger Chaves Existentes'
                : 'Configurar Cofre'}
            </span>
          </button>
        </div>
      </div>

      {/* ─── DIAGNÓSTICO DE REDE & IP DE SAÍDA DAS APIS ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg px-3 py-2 space-y-2 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[var(--text-main)]">
              <Server className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
              <span className="text-[11px] font-medium">IP de saída:</span>
              <span className="font-mono text-[11px] text-[var(--text-main)]">
                {diagnostics?.outboundIp
                  ? `${diagnostics.outboundIp}${diagnostics.country ? ` (${diagnostics.country})` : ''}`
                  : loadingDiagnostics
                  ? 'Consultando...'
                  : 'Indisponível'}
              </span>
            </div>
            {diagnostics?.outboundIp && (
              <button
                type="button"
                onClick={handleCopyServerIp}
                className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-input)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer transition-colors"
                title="Copiar IP de saída para cadastrar na whitelist da corretora"
              >
                {copiedServerIp ? <Check className="w-3 h-3 text-[var(--accent-info)]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedServerIp ? 'Copiado' : 'Copiar IP'}</span>
              </button>
            )}
            <div className="h-4 w-px bg-[var(--border-color)] hidden sm:block" />
            <div className="flex items-center gap-2 flex-wrap text-[11px]">
              {diagnostics ? (
                <>
                  <span className="text-[var(--accent-info)] font-medium tabular-nums">
                    {onlineExchangesCount} APIs acessíveis
                  </span>
                  {blockedExchangesCount > 0 && (
                    <span className="text-[var(--accent-warn)] font-medium tabular-nums inline-flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      {blockedExchangesCount} com bloqueio regional ({diagnostics.country || 'região'})
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[var(--text-muted)]">Verificando alcance das corretoras...</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => setShowDiagnosticsDetails((prev) => !prev)}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-input)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer transition-colors"
            >
              <span>{showDiagnosticsDetails ? 'Ocultar' : 'Ver corretoras'}</span>
              {showDiagnosticsDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void loadDiagnostics(true)}
              disabled={loadingDiagnostics}
              className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-input)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer disabled:opacity-40 transition-colors"
              title="Reverificar conectividade das corretoras"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDiagnostics ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {showDiagnosticsDetails && (
          <div className="pt-2 border-t border-[var(--border-color)] space-y-2">
            {diagnostics ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
                {diagnostics.exchanges.map((ex) => (
                  <div
                    key={ex.id}
                    className={`rounded-md border px-2 py-1.5 text-[11px] flex items-center justify-between gap-1.5 ${
                      ex.status === 'ok'
                        ? 'border-[var(--accent-info)]/25 bg-[var(--accent-info-soft)]'
                        : ex.status === 'geo_blocked'
                        ? 'border-[var(--accent-warn)]/25 bg-[var(--accent-warn-soft)]'
                        : 'border-[var(--accent-destructive)]/25 bg-[var(--accent-destructive-soft)]'
                    }`}
                  >
                    <span className="font-medium text-[var(--text-main)] truncate">{ex.label}</span>
                    <span
                      className={`text-[10px] font-mono shrink-0 ${
                        ex.status === 'ok'
                          ? 'text-[var(--accent-info)]'
                          : ex.status === 'geo_blocked'
                          ? 'text-[var(--accent-warn)]'
                          : 'text-[var(--accent-destructive)]'
                      }`}
                      title={ex.note || `HTTP ${ex.httpStatus}`}
                    >
                      {ex.status === 'ok'
                        ? `${ex.latencyMs}ms`
                        : ex.status === 'geo_blocked'
                        ? `Bloq. ${ex.httpStatus}`
                        : ex.status === 'timeout'
                        ? 'Timeout'
                        : 'Erro'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">Aguardando diagnóstico do servidor...</p>
            )}
            <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
              Corretoras marcadas como <strong>Bloq.</strong> restringem conexões vindas da região deste servidor em nuvem (independente da chave estar correta). Use importação CSV para elas ou rode o app localmente. Para chaves com lista de IP, use o IP acima (em nuvem ele pode mudar após reinicializações; mantenha sempre permissão <strong>Somente Leitura</strong>).
            </p>
          </div>
        )}
      </div>

      <div id="institutions-manager-container" className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 text-[var(--text-main)] font-sans">
      
      {/* PARTE A: FORMULÁRIO DE CADASTRO COM CAMPOS DE API (5 colunas) */}
      <div
        ref={formSectionRef}
        className={`lg:col-span-5 lg:self-start bg-[var(--bg-surface)] border rounded-lg p-3 sm:p-3.5 transition-colors space-y-2.5 ${
          editingId ? 'border-[var(--accent-info)]/50' : 'border-[var(--border-color)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-color)] pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className={`w-3.5 h-3.5 shrink-0 ${editingId ? 'text-[var(--accent-info)]' : 'text-[var(--accent-primary-fg)]'}`} />
            <h3 className="text-xs font-semibold text-[var(--text-main)] truncate">
              {editingId ? `Editar Instituição${nome.trim() ? ` · ${nome.trim()}` : ''}` : 'Nova Instituição'}
            </h3>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={() => focusEditTarget(true)}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-info)] hover:opacity-80 cursor-pointer whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3 h-3" />
              <span>Ir para chaves</span>
            </button>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">CEX · DEX · Wallet · Bank</span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5 text-xs">
          
          {/* Dados Principais */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                Nome da Instituição *
              </label>
              <input
                type="text"
                placeholder="ex: Binance, Bybit, OKX, MetaMask"
                value={nome}
                onChange={(e) => handleNomeChange(e.target.value)}
                className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] transition-colors"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                  Tipo *
                </label>
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as InstituicaoTipo)}
                  className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] transition-colors cursor-pointer"
                >
                  <option value="CEX">Corretora (CEX)</option>
                  <option value="DEX">DEX / DeFi</option>
                  <option value="Wallet">Carteira (Wallet)</option>
                  <option value="Bank">Banco (Bank)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                  Moeda Nativa (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="ex: BNB, BGB, OKB"
                  value={nativeCoin}
                  onChange={(e) => setNativeCoin(e.target.value)}
                  className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] uppercase font-mono tracking-wider focus:outline-none focus:border-[var(--accent-primary-fg)] transition-colors placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>

            {/* Campo: Ícone da Instituição */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-medium text-[var(--text-muted)]">
                  Ícone
                </label>
                <button
                  type="button"
                  onClick={() => setShowAllIcons(prev => !prev)}
                  className="text-[11px] text-[var(--accent-info)] hover:opacity-80 cursor-pointer font-normal transition-colors"
                >
                  {showAllIcons ? 'Menos Ícones' : 'Ver Todos'}
                </button>
              </div>

              {/* Preview e Ícone Atual Selecionado */}
              <div className="flex items-center gap-3 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg p-2.5">
                <div className="w-9 h-9 rounded-md bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-center shrink-0 shadow-xs">
                  <InstitutionIcon 
                    iconId={customIconUrl.trim() || icone} 
                    name={nome} 
                    tipo={tipo} 
                    color={corHex} 
                    className="w-5 h-5" 
                    size={20} 
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-normal text-[var(--text-main)] truncate">
                        {customIconUrl 
                          ? 'URL Personalizada' 
                          : (PRESET_INSTITUTION_ICONS.find(p => p.id.toLowerCase() === (icone || '').toLowerCase())?.label 
                              || (icone ? icone : (detectIconFromName(nome) ? `Auto: ${detectIconFromName(nome)}` : 'Padrão por Tipo')))}
                      </span>
                      {(() => {
                        const matched = PRESET_INSTITUTION_ICONS.find(p => p.id.toLowerCase() === (icone || detectIconFromName(nome) || '').toLowerCase());
                        if (matched?.website) {
                          return (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/25 font-mono">
                              Oficial ({matched.website})
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    {(icone || customIconUrl) && (
                      <button
                        type="button"
                        onClick={() => { setIcone(''); setCustomIconUrl(''); }}
                        className="text-[10px] text-[var(--text-muted)] hover:text-[var(--accent-destructive)] cursor-pointer font-normal transition-colors ml-2"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Grade de Ícones Pré-definidos */}
              <div className="mt-2 space-y-2">
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-36 overflow-y-auto p-1.5 bg-[var(--bg-surface-subtle)]/40 rounded-lg border border-[var(--border-color)]">
                  {(showAllIcons ? PRESET_INSTITUTION_ICONS : PRESET_INSTITUTION_ICONS.slice(0, 16)).map((preset) => {
                    const activeId = (icone || detectIconFromName(nome) || '').toLowerCase();
                    const isSelected = !customIconUrl && activeId === preset.id.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setIcone(preset.id);
                          setCustomIconUrl('');
                          if (preset.color) {
                            setCorHex(preset.color);
                          }
                        }}
                        title={preset.website ? `${preset.label} (Oficial ${preset.website})` : preset.label}
                        className={`p-1.5 rounded-md flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                          isSelected 
                            ? 'bg-[var(--accent-info-soft)] border-2 border-[var(--accent-info)] shadow-xs' 
                            : 'hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-color)]'
                        }`}
                      >
                        <InstitutionIcon 
                          iconId={preset.id} 
                          name={preset.label} 
                          color={preset.color || corHex} 
                          className="w-4 h-4 shrink-0" 
                          size={16} 
                        />
                        <span className="text-[8px] text-[var(--text-muted)] truncate w-full text-center leading-none font-normal">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Campo para URL personalizada de imagem (PNG, SVG, etc.) */}
                <div>
                  <input
                    type="url"
                    placeholder="Ou cole a URL de imagem do logotipo (https://...)"
                    value={customIconUrl}
                    onChange={(e) => {
                      setCustomIconUrl(e.target.value);
                      if (e.target.value) setIcone(e.target.value);
                    }}
                    className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary-fg)] transition-colors font-normal"
                  />
                </div>
              </div>
            </div>

            {/* Cor de Identificação */}
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                Cor de Identificação *
              </label>
              <div className="flex items-center gap-2.5 h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-1.5 text-[var(--text-main)]">
                <input
                  type="color"
                  value={corHex}
                  onChange={(e) => setCorHex(e.target.value)}
                  className="w-6 h-6 border-0 bg-transparent rounded cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  maxLength={7}
                  value={corHex.toUpperCase()}
                  onChange={(e) => setCorHex(e.target.value)}
                  placeholder="#FFFFFF"
                  className="bg-transparent border-0 flex-1 text-[var(--text-main)] font-mono font-normal text-xs focus:outline-none tracking-wider"
                />
                <div 
                  className="w-4 h-4 rounded-full border border-[var(--border-color)] mr-1 shrink-0"
                  style={{ backgroundColor: corHex }}
                />
              </div>

              {/* Sugestões de Cores */}
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">Cores:</span>
                {[
                  { hex: '#F3BA2F', title: 'Binance' },
                  { hex: '#111111', title: 'Bybit/OKX' },
                  { hex: '#00F0FF', title: 'Bitget' },
                  { hex: '#E17614', title: 'MetaMask' },
                  { hex: '#10b981', title: 'Emerald' },
                  { hex: '#3b82f6', title: 'Blue' },
                  { hex: '#8b5cf6', title: 'Purple' }
                ].map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setCorHex(preset.hex)}
                    title={preset.title}
                    className="w-4 h-4 rounded-full border border-[var(--border-color)] transition-transform hover:scale-125 cursor-pointer shadow-xs"
                    style={{ backgroundColor: preset.hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* SEÇÃO DE CONTAS DA INSTITUIÇÃO (CRIAÇÃO MULTI-CONTA OU GESTÃO INLINE NA EDIÇÃO) */}
          {!editingId ? (
            <div className="border border-[var(--accent-info)]/25 bg-[var(--accent-info-soft)] rounded-lg p-3 space-y-2.5 mt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
                  <span className="text-xs font-medium text-[var(--text-main)]">
                    Contas da Instituição * ({draftAccounts.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraftAccounts((prev) => [...prev, makeDraftAccount(prev.length, false)])
                  }
                  className="h-8 px-2.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-normal flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Conta</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {draftAccounts.map((draft, idx) => (
                  <div
                    key={draft.tempId}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)]/80 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-[var(--text-main)]">
                          Conta #{idx + 1}
                        </span>
                        {draft.is_padrao ? (
                          <span className="text-[9px] font-medium px-2 py-0.5 rounded bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/30">
                            Padrão
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftAccounts((prev) =>
                                prev.map((item) => ({
                                  ...item,
                                  is_padrao: item.tempId === draft.tempId,
                                }))
                              )
                            }
                            className="text-[10px] text-[var(--accent-info)] hover:underline cursor-pointer"
                          >
                            Definir padrão
                          </button>
                        )}
                      </div>

                      {draftAccounts.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftAccounts((prev) => {
                              const next = prev.filter((item) => item.tempId !== draft.tempId);
                              if (next.length > 0 && !next.some((item) => item.is_padrao)) {
                                next[0] = { ...next[0], is_padrao: true };
                              }
                              return next;
                            })
                          }
                          className="text-[10px] text-[var(--accent-destructive)] hover:opacity-80 flex items-center gap-1 cursor-pointer"
                          title="Remover esta conta"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remover</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">
                          Nome da Conta *
                        </label>
                        <input
                          type="text"
                          placeholder={idx === 0 ? 'ex: Conta Principal' : 'ex: Subconta Futuros'}
                          value={draft.nome_conta}
                          onChange={(e) =>
                            setDraftAccounts((prev) =>
                              prev.map((item) =>
                                item.tempId === draft.tempId ? { ...item, nome_conta: e.target.value } : item
                              )
                            )
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">
                          ID
                        </label>
                        <input
                          type="text"
                          placeholder="UID / Nº da conta"
                          value={draft.codigo_id}
                          onChange={(e) =>
                            setDraftAccounts((prev) =>
                              prev.map((item) =>
                                item.tempId === draft.tempId ? { ...item, codigo_id: e.target.value } : item
                              )
                            )
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">
                          Data / Hora de Abertura
                        </label>
                        <DateTimeInput
                          value={draft.data_abertura}
                          onChange={(val) =>
                            setDraftAccounts((prev) =>
                              prev.map((item) =>
                                item.tempId === draft.tempId ? { ...item, data_abertura: val } : item
                              )
                            )
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md pl-2.5 pr-8 text-xs font-mono tabular-nums text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">
                          E-mail
                        </label>
                        <input
                          type="email"
                          placeholder="conta@email.com"
                          value={draft.email}
                          onChange={(e) =>
                            setDraftAccounts((prev) =>
                              prev.map((item) =>
                                item.tempId === draft.tempId ? { ...item, email: e.target.value } : item
                              )
                            )
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">
                        Referência
                      </label>
                      <input
                        type="text"
                        placeholder="Observação, titular ou subconta..."
                        value={draft.referencia}
                        onChange={(e) =>
                          setDraftAccounts((prev) =>
                            prev.map((item) =>
                              item.tempId === draft.tempId ? { ...item, referencia: e.target.value } : item
                            )
                          )
                        }
                        className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (() => {
            const editingInst = institutions.find((i) => i.id === editingId);
            const editingAccounts = editingInst?.contas || [];
            if (!editingInst) return null;

            return (
              <div className="border border-[var(--accent-info)]/25 bg-[var(--accent-info-soft)] rounded-lg p-3 space-y-2.5 mt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
                    <span className="text-xs font-medium text-[var(--text-main)]">
                      Contas ({editingAccounts.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAccountEditor({
                        institutionId: editingInst.id,
                        source: 'form',
                        nome_conta: '',
                        codigo_id: '',
                        data_abertura: getTodayDate(),
                        email: '',
                        referencia: '',
                        is_padrao: editingAccounts.length === 0,
                      })
                    }
                    className="h-8 px-2.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-normal flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nova Conta</span>
                  </button>
                </div>

                {accountEditor && accountEditor.institutionId === editingInst.id && accountEditor.source === 'form' && (
                  <div className="p-2.5 rounded-lg border border-[var(--accent-info)]/35 bg-[var(--bg-surface)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[var(--text-main)]">
                        {accountEditor.id ? 'Editar Conta' : 'Adicionar Nova Conta'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAccountEditor(null)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">Nome da Conta *</label>
                        <input
                          type="text"
                          placeholder="ex: Subconta Futuros"
                          value={accountEditor.nome_conta}
                          onChange={(e) =>
                            setAccountEditor((prev) => (prev ? { ...prev, nome_conta: e.target.value } : null))
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">ID</label>
                        <input
                          type="text"
                          placeholder="UID / Nº da conta"
                          value={accountEditor.codigo_id}
                          onChange={(e) =>
                            setAccountEditor((prev) => (prev ? { ...prev, codigo_id: e.target.value } : null))
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">Data / Hora de Abertura</label>
                        <DateTimeInput
                          value={accountEditor.data_abertura}
                          onChange={(val) =>
                            setAccountEditor((prev) => (prev ? { ...prev, data_abertura: val } : null))
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md pl-2.5 pr-8 text-xs font-mono tabular-nums text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">E-mail</label>
                        <input
                          type="email"
                          placeholder="conta@email.com"
                          value={accountEditor.email}
                          onChange={(e) =>
                            setAccountEditor((prev) => (prev ? { ...prev, email: e.target.value } : null))
                          }
                          className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] text-[var(--text-muted)] mb-1">Referência</label>
                      <input
                        type="text"
                        placeholder="Observação ou referência..."
                        value={accountEditor.referencia}
                        onChange={(e) =>
                          setAccountEditor((prev) => (prev ? { ...prev, referencia: e.target.value } : null))
                        }
                        className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-main)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={accountEditor.is_padrao}
                          onChange={(e) =>
                            setAccountEditor((prev) => (prev ? { ...prev, is_padrao: e.target.checked } : null))
                          }
                          className="rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
                        />
                        <span>Definir como padrão</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAccountEditor(null)}
                          className="h-8 px-2.5 rounded-md border border-[var(--border-color)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!accountEditor.nome_conta.trim()) {
                              showNotification('Informe o nome da conta.', 'error');
                              return;
                            }
                            onSaveAccount(editingInst.id, {
                              id: accountEditor.id,
                              nome_conta: accountEditor.nome_conta,
                              codigo_id: accountEditor.codigo_id,
                              data_abertura: accountEditor.data_abertura,
                              email: accountEditor.email,
                              referencia: accountEditor.referencia,
                              is_padrao: accountEditor.is_padrao,
                            });
                            setAccountEditor(null);
                          }}
                          className="h-8 px-3 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Salvar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  {editingAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)]/80"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-medium text-[var(--text-main)] truncate">{acc.nome_conta}</span>
                          {acc.is_padrao && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/25">
                              Padrão
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[var(--text-muted)] truncate">
                          {acc.codigo_id ? `ID: ${acc.codigo_id} • ` : ''}
                          {acc.email || acc.referencia || (acc.data_abertura ? `Abertura: ${formatDateTimeDDMMAAHHMM(acc.data_abertura)}` : 'Sem detalhes adicionais')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAccountEditor({
                              institutionId: editingInst.id,
                              source: 'form',
                              id: acc.id,
                              nome_conta: acc.nome_conta,
                              codigo_id: acc.codigo_id || '',
                              data_abertura: acc.data_abertura || getTodayDate(),
                              email: acc.email || '',
                              referencia: acc.referencia || '',
                              is_padrao: Boolean(acc.is_padrao),
                            })
                          }
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                          title="Editar conta"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAccount(editingInst.id, acc.id)}
                          disabled={editingAccounts.length <= 1}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--accent-destructive)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          title={editingAccounts.length <= 1 ? 'Toda instituição precisa de pelo menos 1 conta' : 'Excluir conta'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* SEÇÃO DE CREDENCIAIS DE API */}
          <div
            ref={apiKeysSectionRef}
            className={`border bg-[var(--bg-surface-subtle)] rounded-lg p-3 space-y-2.5 mt-3 transition-all ${
              highlightedApiKeys
                ? 'border-[var(--accent-info)] ring-2 ring-[var(--accent-info)]/40'
                : 'border-[var(--border-color)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <KeyRound className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
                <span className="text-xs font-medium text-[var(--text-main)] truncate">
                  {editingId && nome.trim() ? `Chaves de API · ${nome.trim()}` : 'Chaves de API'}
                </span>
                {nome.trim() && formProfile.apiSupported && (
                  <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                    {formProfile.apiVersion !== '-' ? `(${formProfile.apiVersion})` : ''}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium text-[var(--text-muted)] shrink-0">
                Somente Leitura
              </span>
            </div>

            {decryptWarningInst && decryptWarningInst.id === editingId && (
              <div className="rounded-md border border-[var(--accent-warn)]/30 bg-[var(--accent-warn-soft)] p-2 text-[10px] text-[var(--accent-warn)] space-y-1.5 leading-relaxed">
                <p>
                  As chaves anteriores não puderam ser descriptografadas com a senha mestre atual. Digite novas chaves abaixo para substituí-las ao salvar (ou deixe em branco para manter as anteriores inalteradas).
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const target = decryptWarningInst;
                      clearSessionPassword();
                      refreshVaultFlags();
                      handleEditClick(target, { focusApiKeys: true });
                    }}
                    className="h-6 px-2 rounded border border-[var(--accent-warn)]/35 bg-[var(--accent-warn-soft)] hover:opacity-90 text-[10px] font-medium cursor-pointer"
                  >
                    Tentar outra senha
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDecryptWarningInst(null);
                      setApiKey('');
                      setApiSecret('');
                      setPassphrase('');
                      showNotification('As chaves antigas serão removidas ao clicar em Salvar.', 'info');
                    }}
                    className="h-6 px-2 rounded border border-[var(--accent-destructive)]/30 bg-[var(--accent-destructive-soft)] hover:opacity-90 text-[var(--accent-destructive)] text-[10px] font-medium cursor-pointer"
                  >
                    Remover chaves salvas
                  </button>
                </div>
              </div>
            )}

            {/* Aviso contextual da corretora detectada */}
            {nome.trim() && (
              formProfile.key === 'quantfury' ? (
                <p className="text-[10px] text-[var(--accent-info)] bg-[var(--accent-info-soft)] border border-[var(--accent-info)]/25 rounded-md px-2 py-1.5 leading-relaxed">
                  A Quantfury não possui API REST pública. Use o botão <strong>Importar Relatório PDF</strong> abaixo.
                </p>
              ) : !formProfile.apiSupported ? (
                <p className="text-[10px] text-[var(--text-muted)] bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2 py-1.5 leading-relaxed">
                  Leitura automática via API ainda não suportada para "{nome.trim()}". Integradas: Bitget, Gate.io, OKX, MEXC, KuCoin, BingX, Binance, Binance.US e Bybit.
                </p>
              ) : formDiagEntry?.status === 'geo_blocked' ? (
                <p className="text-[10px] text-[var(--accent-warn)] bg-[var(--accent-warn-soft)] border border-[var(--accent-warn)]/25 rounded-md px-2 py-1.5 leading-relaxed">
                  <strong>Bloqueio regional ({diagnostics?.country || 'servidor'}):</strong> a {formProfile.label} recusa conexões vindas deste servidor (HTTP {formDiagEntry.httpStatus}), mesmo com chaves válidas.
                  {formProfile.key === 'binance' ? ' Use CSV ou rode localmente (para conta americana, use "Binance.US").' : ' Use CSV ou rode localmente.'}
                </p>
              ) : (
                <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
                  {formProfile.recommendedPermissions}
                  {ambiente === 'Testnet' && formProfile.demoHint ? ` ${formProfile.demoHint}` : ''}
                </p>
              )
            )}

            {/* Campo API Key */}
            <div>
              <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">
                API Key
              </label>
              <input
                ref={apiKeyInputRef}
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="Chave pública..."
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setFormTestResult(null);
                  setLastTestedSignature('');
                }}
                className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            {/* Campo API Secret */}
            <div>
              <label className="block text-[10px] font-medium text-[var(--text-muted)] mb-1">
                API Secret
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  autoComplete="new-password"
                  spellCheck={false}
                  placeholder="Chave privada..."
                  value={apiSecret}
                  onChange={(e) => {
                    setApiSecret(e.target.value);
                    setFormTestResult(null);
                    setLastTestedSignature('');
                  }}
                  className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md pl-2.5 pr-8 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret(!showSecret)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  title={showSecret ? 'Ocultar' : 'Mostrar'}
                >
                  {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Campo Passphrase / Senha */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-medium text-[var(--text-muted)]">
                  Passphrase {isPassphraseRequired && <span className="text-[var(--accent-warn)] font-normal">* obrigatória</span>}
                </label>
                <span className="text-[9px] text-[var(--text-subtle)]">
                  OKX, KuCoin, Bitget
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPassphrase ? 'text' : 'password'}
                  autoComplete="new-password"
                  spellCheck={false}
                  placeholder={isPassphraseRequired ? 'Senha criada para a API (não a de login)...' : 'Opcional (apenas OKX, KuCoin, Bitget)...'}
                  value={passphrase}
                  onChange={(e) => {
                    setPassphrase(e.target.value);
                    setFormTestResult(null);
                    setLastTestedSignature('');
                  }}
                  className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md pl-2.5 pr-8 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase(!showPassphrase)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  title={showPassphrase ? 'Ocultar' : 'Mostrar'}
                >
                  {showPassphrase ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Ambiente */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[10px] font-medium text-[var(--text-muted)]">
                Ambiente:
              </span>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                  <input
                    type="radio"
                    name="ambiente"
                    checked={ambiente === 'Mainnet'}
                    onChange={() => {
                      setAmbiente('Mainnet');
                      setFormTestResult(null);
                      setLastTestedSignature('');
                    }}
                    className="accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
                  />
                  <span>Mainnet</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                  <input
                    type="radio"
                    name="ambiente"
                    checked={ambiente === 'Testnet'}
                    onChange={() => {
                      setAmbiente('Testnet');
                      setFormTestResult(null);
                      setLastTestedSignature('');
                    }}
                    className="accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
                  />
                  <span>Testnet / Demo</span>
                </label>
              </div>
            </div>

            {/* Feedback do Teste de Conexão do Formulário */}
            {formTestResult && (
              <div className={`p-2.5 rounded-md border text-xs flex items-start gap-2 ${
                formTestResult.success
                  ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)]/25 text-[var(--accent-info)]'
                  : 'bg-[var(--accent-destructive-soft)] border-[var(--accent-destructive)]/25 text-[var(--accent-destructive)]'
              }`}>
                {formTestResult.success ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-info)]" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-destructive)]" />
                )}
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-medium">{formTestResult.message}</p>
                  {(formTestResult.accountType || formTestResult.latencyMs > 0) && (
                    <p className="text-[10px] opacity-85 font-mono">
                      {[formTestResult.accountType, formTestResult.latencyMs > 0 ? `${formTestResult.latencyMs}ms` : ''].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {formTestResult.permissions.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {formTestResult.permissions.map((perm) => (
                        <span key={perm} className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-info-soft)] border border-[var(--accent-info)]/25">
                          {perm}
                        </span>
                      ))}
                    </div>
                  )}
                  {formTestResult.errorDetail && (
                    <p className="text-[10px] text-[var(--accent-destructive)] leading-relaxed">{formTestResult.errorDetail}</p>
                  )}
                  {formTestResult.guidanceSolution && (
                    <div className="mt-1 p-2 rounded bg-[var(--accent-warn-soft)] border border-[var(--accent-warn)]/25 text-[10px] text-[var(--accent-warn)] font-sans leading-relaxed space-y-1">
                      <span className="font-medium block text-[var(--accent-warn)]">
                        {formTestResult.success ? 'Recomendação:' : 'Como resolver:'}
                      </span>
                      <p>{formTestResult.guidanceSolution}</p>
                      {formTestResult.isIpError && diagnostics?.outboundIp && (
                        <button
                          type="button"
                          onClick={handleCopyServerIp}
                          className="h-6 px-2 rounded border border-[var(--accent-warn)]/30 bg-[var(--accent-warn-soft)] hover:opacity-90 text-[10px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedServerIp ? 'Copiado' : `Copiar IP ${diagnostics.outboundIp}`}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Botão de Testar Conexão Direto */}
            <div className="pt-1">
              <button
                type="button"
                onClick={handleTestFormConnection}
                disabled={testingFormConnection || !cleanApiToken(apiKey) || !cleanApiToken(apiSecret)}
                className="w-full h-8 px-3 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40 text-[var(--text-main)] text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                {testingFormConnection ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Autenticando na corretora...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                    Testar Conexão Real
                  </>
                )}
              </button>
            </div>
          </div>

          {/* IMPORTAÇÃO DE RELATÓRIO QUANTFURY (PDF) NO CADASTRO DA INSTITUIÇÃO */}
          {nome.toLowerCase().includes('quantfury') && (
            <div className="border border-[var(--accent-info)]/30 bg-[var(--accent-info-soft)] rounded-lg p-3 space-y-2 mt-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
                  <span className="text-xs font-medium text-[var(--text-main)]">
                    Relatório de Trading (PDF)
                  </span>
                </div>
                <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/25">
                  Hold • UTC-3
                </span>
              </div>
              <p className="text-[11px] font-normal text-[var(--text-muted)] leading-relaxed">
                Importe todas as posições abertas e fechadas do relatório oficial da Quantfury diretamente para o menu Hold.
              </p>
              <button
                type="button"
                onClick={() => handleOpenQuantfuryPdfModal(nome.trim() || 'Quantfury')}
                className="w-full h-8 px-3 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Importar Relatório PDF</span>
              </button>
            </div>
          )}

          {/* Botões do Formulário */}
          <div className="pt-1.5 flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="flex-1 h-8 bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-main)] text-xs font-medium rounded-md border border-[var(--border-color)] cursor-pointer transition-colors"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={savingForm}
              className="flex-1 h-8 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-[var(--accent-primary-text)] text-xs font-normal rounded-md cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-xs"
              id="btn-save-institution"
            >
              {savingForm ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Salvando...
                </>
              ) : editingId ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Salvar
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Registrar
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* PARTE B: LISTA DE CADASTROS COM AÇÃO DE TESTAR/SINCRONIZAR (7 colunas) */}
      <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg p-3 sm:p-3.5 flex flex-col h-full transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 border-b border-[var(--border-color)] pb-2">
          <h3 className="text-xs font-semibold text-[var(--text-main)]">
            Instituições Registradas
          </h3>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            {institutions.length} {institutions.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {institutions.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-10 text-center border border-dashed border-[var(--border-color)] rounded-lg bg-[var(--bg-surface-subtle)]/50">
            <Building2 className="w-7 h-7 text-[var(--text-muted)] mb-2" />
            <p className="text-xs font-medium text-[var(--text-main)]">Nenhuma instituição cadastrada</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Use o formulário ao lado para adicionar.</p>
          </div>
        ) : (
          <div className="space-y-2.5 flex-1">
            {institutions.map((inst) => {
              const hasApi = Boolean(inst.api_key && inst.api_secret);
              const accounts = inst.contas || [];
              const isAccountsOpen = expandedAccountsInstId === inst.id;
              const isQuantfury = inst.nome.toLowerCase().includes('quantfury');

              return (
                <div
                  key={inst.id}
                  className={`rounded-lg border transition-colors p-3 space-y-2 ${
                    editingId === inst.id || isAccountsOpen
                      ? 'border-[var(--accent-info)]/40 bg-[var(--accent-info-soft)]'
                      : 'border-[var(--border-color)] bg-[var(--bg-surface-subtle)]/30 hover:bg-[var(--bg-surface-subtle)]/55'
                  }`}
                >
                  {/* Linha 1: Identidade, Tipo e Status da API */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div
                        className="w-1 h-9 rounded-full shrink-0 mt-0.5"
                        style={{ backgroundColor: inst.cor_hex }}
                      />
                      <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-center shrink-0 overflow-hidden">
                        <InstitutionIcon
                          iconId={inst.icone}
                          name={inst.nome}
                          tipo={inst.tipo}
                          color={inst.cor_hex}
                          className="w-4 h-4"
                          size={18}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[var(--text-main)]">{inst.nome}</span>
                          <span className="text-[11px] text-[var(--text-muted)] font-mono">
                            {inst.tipo}{inst.native_coin ? ` · ${inst.native_coin}` : ''} · {inst.ambiente || 'Mainnet'}
                          </span>
                        </div>

                        {/* Resumo das contas vinculadas */}
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[11px] text-[var(--text-muted)]">
                          <span>
                            {accounts.length} {accounts.length === 1 ? 'conta:' : 'contas:'}
                          </span>
                          <span className="text-[var(--text-main)] truncate">
                            {accounts.map((acc) => `${acc.nome_conta}${acc.is_padrao ? ' (Padrão)' : ''}`).join(' · ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Status da API / Relatório */}
                    <div className="shrink-0 text-left sm:text-right">
                      {(() => {
                        const instProfile = getExchangeProfile(inst.nome);
                        const instDiag = instProfile.diagnosticId
                          ? diagnostics?.exchanges.find((e) => e.id === instProfile.diagnosticId)
                          : undefined;
                        if (hasApi) {
                          const isVerified = inst.status_conexao === 'Conectado';
                          const isError = inst.status_conexao === 'Erro';
                          return (
                            <div className="space-y-0.5">
                              <div
                                className={`inline-flex items-center gap-1.5 text-[10px] font-medium ${
                                  isVerified ? 'text-[var(--accent-info)]' : isError ? 'text-[var(--accent-destructive)]' : 'text-[var(--accent-warn)]'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isVerified ? 'bg-[var(--accent-info)]' : isError ? 'bg-[var(--accent-destructive)]' : 'bg-[var(--accent-warn)]'
                                  }`}
                                />
                                <span>
                                  {isVerified ? 'API Conectada' : isError ? 'Erro na API' : 'Aguardando teste'}
                                </span>
                              </div>
                              <p className="text-[9px] text-[var(--text-muted)] font-mono">
                                {instDiag?.status === 'geo_blocked'
                                  ? `Bloqueio regional (${diagnostics?.country || 'US'})`
                                  : inst.ultimo_sync
                                  ? `Sync: ${formatDateTimeDDMMAAHHMM(inst.ultimo_sync)}`
                                  : instProfile.apiSupported
                                  ? `${instProfile.label} ${instProfile.apiVersion}`
                                  : 'Sem API integrada'}
                              </p>
                            </div>
                          );
                        }
                        if (isQuantfury) {
                          return (
                            <div className="space-y-0.5">
                              <span className="text-[10px] font-medium text-[var(--accent-info)] block">
                                Relatório PDF
                              </span>
                              <p className="text-[9px] text-[var(--text-muted)]">
                                {getExistingHoldCountForExchange(inst.nome)} lançamentos no Hold
                              </p>
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-0.5">
                            <span className="text-[10px] font-medium text-[var(--text-subtle)] block">
                              {instProfile.apiSupported ? 'Sem API' : 'Manual / CSV'}
                            </span>
                            <p className={`text-[9px] ${instDiag?.status === 'geo_blocked' ? 'text-[var(--accent-warn)]' : 'text-[var(--text-muted)]'}`}>
                              {instDiag?.status === 'geo_blocked'
                                ? `Bloqueio regional (${diagnostics?.country || 'US'})`
                                : instProfile.apiSupported
                                ? 'Editar para configurar'
                                : 'Sem API integrada'}
                            </p>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Linha 2: Barra de Ações Responsiva (sem cortes laterais) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/70">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isAccountsOpen) {
                            setExpandedAccountsInstId(null);
                            if (accountEditor?.institutionId === inst.id && accountEditor.source === 'list') {
                              setAccountEditor(null);
                            }
                          } else {
                            setExpandedAccountsInstId(inst.id);
                            if (accountEditor?.source === 'list') setAccountEditor(null);
                          }
                        }}
                        className={`h-8 px-2.5 rounded-md text-xs font-normal transition-colors cursor-pointer flex items-center gap-1.5 border ${
                          isAccountsOpen
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-main)] border-[var(--border-color)]'
                        }`}
                        title="Visualizar e editar contas desta instituição"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Contas ({accounts.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setExpandedAccountsInstId(inst.id);
                          setAccountEditor({
                            institutionId: inst.id,
                            source: 'list',
                            nome_conta: '',
                            codigo_id: '',
                            data_abertura: getTodayDate(),
                            email: '',
                            referencia: '',
                            is_padrao: accounts.length === 0,
                          });
                        }}
                        className="h-8 px-2.5 rounded-md text-xs font-normal transition-colors cursor-pointer flex items-center gap-1 border border-[var(--accent-info)]/35 bg-[var(--accent-info-soft)] text-[var(--accent-info)] hover:opacity-90"
                        title="Criar uma nova conta ou subconta nesta instituição"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nova Conta</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isQuantfury ? (
                        <button
                          type="button"
                          onClick={() => handleOpenQuantfuryPdfModal(inst.nome)}
                          className="h-8 px-2.5 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] rounded-md text-xs font-normal transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                          title="Importar Relatório do histórico de trading da Quantfury (PDF) para Hold"
                        >
                          <FileUp className="w-3.5 h-3.5" />
                          <span>Importar PDF</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenSyncModal(inst)}
                          className="h-8 px-2.5 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] rounded-md text-xs font-normal transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                          title="Escolher contas e importar dados"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                          <span>Sincronizar</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleEditClick(inst)}
                        disabled={loadingEditId === inst.id}
                        className={`h-8 px-2.5 border rounded-md transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1 text-xs ${
                          editingId === inst.id
                            ? 'bg-[var(--accent-info-soft)] border-[var(--accent-info)]/40 text-[var(--accent-info)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] border-[var(--border-color)]'
                        }`}
                        title="Editar Chaves de API e Dados da Instituição"
                      >
                        {loadingEditId === inst.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Edit3 className="w-3.5 h-3.5" />
                        )}
                        <span>{editingId === inst.id ? 'Editando' : 'Editar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteInstitution(inst.id)}
                        className="h-8 w-8 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-destructive)] bg-[var(--bg-surface)] hover:bg-[var(--accent-destructive-soft)] border border-[var(--border-color)] hover:border-[var(--accent-destructive)]/30 rounded-md transition-colors cursor-pointer text-xs"
                        title="Excluir Instituição"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* SUB-PAINEL EXPANSÍVEL: GERENCIAMENTO DE MÚLTIPLAS CONTAS */}
                  {isAccountsOpen && (
                    <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl p-3 space-y-2.5 border-l-2 border-l-[var(--accent-info)]">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-color)]">
                        <div className="flex items-center gap-2">
                          <Layers className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                          <span className="text-xs font-medium text-[var(--text-main)]">
                            Contas de {inst.nome}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            ({accounts.length} {accounts.length === 1 ? 'conta cadastrada' : 'contas cadastradas'})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAccountEditor({
                              institutionId: inst.id,
                              source: 'list',
                              nome_conta: '',
                              codigo_id: '',
                              data_abertura: getTodayDate(),
                              email: '',
                              referencia: '',
                              is_padrao: accounts.length === 0,
                            })
                          }
                          className="h-8 px-2.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-normal flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Nova Conta</span>
                        </button>
                      </div>

                      {/* FORMULÁRIO INLINE DE CRIAR / EDITAR CONTA */}
                      {accountEditor && accountEditor.institutionId === inst.id && accountEditor.source === 'list' && (
                        <div className="p-3 rounded-lg border border-[var(--accent-info)]/30 bg-[var(--accent-info-soft)] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-medium text-[var(--text-main)]">
                              {accountEditor.id ? 'Editar Conta' : 'Adicionar Nova Conta'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setAccountEditor(null)}
                              className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] text-[var(--text-muted)] mb-1">Nome da Conta *</label>
                              <input
                                type="text"
                                placeholder="ex: Subconta Futuros"
                                value={accountEditor.nome_conta}
                                onChange={(e) =>
                                  setAccountEditor((prev) => prev ? { ...prev, nome_conta: e.target.value } : null)
                                }
                                className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[var(--text-muted)] mb-1">ID</label>
                              <input
                                type="text"
                                placeholder="UID / Nº da conta"
                                value={accountEditor.codigo_id}
                                onChange={(e) =>
                                  setAccountEditor((prev) => prev ? { ...prev, codigo_id: e.target.value } : null)
                                }
                                className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[var(--text-muted)] mb-1">Data / Hora de Abertura</label>
                              <DateTimeInput
                                value={accountEditor.data_abertura}
                                onChange={(val) =>
                                  setAccountEditor((prev) => prev ? { ...prev, data_abertura: val } : null)
                                }
                                className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md pl-2.5 pr-8 text-xs font-mono tabular-nums text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-[var(--text-muted)] mb-1">E-mail</label>
                              <input
                                type="email"
                                placeholder="conta@email.com"
                                value={accountEditor.email}
                                onChange={(e) =>
                                  setAccountEditor((prev) => prev ? { ...prev, email: e.target.value } : null)
                                }
                                className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[var(--text-muted)] mb-1">Referência</label>
                              <input
                                type="text"
                                placeholder="Observação ou referência..."
                                value={accountEditor.referencia}
                                onChange={(e) =>
                                  setAccountEditor((prev) => prev ? { ...prev, referencia: e.target.value } : null)
                                }
                                className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)]"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-main)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={accountEditor.is_padrao}
                                onChange={(e) =>
                                  setAccountEditor((prev) => prev ? { ...prev, is_padrao: e.target.checked } : null)
                                }
                                className="rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
                              />
                              <span>Definir como conta padrão</span>
                            </label>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAccountEditor(null)}
                                className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!accountEditor.nome_conta.trim()) {
                                    showNotification('Informe o nome da conta.', 'error');
                                    return;
                                  }
                                  onSaveAccount(inst.id, {
                                    id: accountEditor.id,
                                    nome_conta: accountEditor.nome_conta,
                                    codigo_id: accountEditor.codigo_id,
                                    data_abertura: accountEditor.data_abertura,
                                    email: accountEditor.email,
                                    referencia: accountEditor.referencia,
                                    is_padrao: accountEditor.is_padrao,
                                  });
                                  setAccountEditor(null);
                                }}
                                className="h-8 px-3 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] text-xs font-medium flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Salvar</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* LISTA DE CONTAS DA INSTITUIÇÃO */}
                      <div className="space-y-2">
                        {accounts.map((acc: InstituicaoConta) => {
                          const linkedTrades = trades.filter(
                            (t) =>
                              t.exchange?.trim().toLowerCase() === inst.nome.trim().toLowerCase() &&
                              resolveRecordAccount(t, institutions).key === acc.id
                          ).length;
                          const linkedHolds = holds.filter(
                            (h) =>
                              h.exchange?.trim().toLowerCase() === inst.nome.trim().toLowerCase() &&
                              resolveRecordAccount(h, institutions).key === acc.id
                          ).length;
                          const totalOps = linkedTrades + linkedHolds;

                          return (
                            <div
                              key={acc.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface-subtle)]/40"
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-medium text-[var(--text-main)]">{acc.nome_conta}</span>
                                  {acc.is_padrao && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--accent-info-soft)] text-[var(--accent-info)] border border-[var(--accent-info)]/25">
                                      Padrão
                                    </span>
                                  )}
                                  <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                                    {totalOps} {totalOps === 1 ? 'operação' : 'operações'}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[var(--text-muted)]">
                                  <span className="inline-flex items-center gap-1 font-mono">
                                    <Hash className="w-2.5 h-2.5 opacity-70" />
                                    ID: {acc.codigo_id || '—'}
                                  </span>
                                  <span>
                                    Abertura: {acc.data_abertura ? formatDateTimeDDMMAAHHMM(acc.data_abertura) : '—'}
                                  </span>
                                  {acc.email && (
                                    <span className="inline-flex items-center gap-1">
                                      <Mail className="w-2.5 h-2.5 opacity-70" />
                                      {acc.email}
                                    </span>
                                  )}
                                  {acc.referencia && (
                                    <span className="inline-flex items-center gap-1">
                                      <Tag className="w-2.5 h-2.5 opacity-70" />
                                      Ref: {acc.referencia}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAccountEditor({
                                      institutionId: inst.id,
                                      source: 'list',
                                      id: acc.id,
                                      nome_conta: acc.nome_conta,
                                      codigo_id: acc.codigo_id || '',
                                      data_abertura: acc.data_abertura || getTodayDate(),
                                      email: acc.email || '',
                                      referencia: acc.referencia || '',
                                      is_padrao: Boolean(acc.is_padrao),
                                    })
                                  }
                                  className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent-info)]/50 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1 cursor-pointer transition-colors"
                                  title="Editar conta"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteAccount(inst.id, acc.id)}
                                  disabled={accounts.length <= 1}
                                  className="h-8 px-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent-destructive)]/50 hover:text-[var(--accent-destructive)] disabled:opacity-40 disabled:cursor-not-allowed text-xs text-[var(--text-muted)] flex items-center gap-1 cursor-pointer transition-colors"
                                  title={
                                    accounts.length <= 1
                                      ? 'Toda instituição precisa de pelo menos 1 conta'
                                      : 'Excluir conta'
                                  }
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Excluir</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL DE TESTE DE CONEXÃO E IMPORTAÇÃO DE DADOS */}
      {syncModalInstitution && (
        <ExchangeSyncModal
          isOpen={Boolean(syncModalInstitution)}
          onClose={() => setSyncModalInstitution(null)}
          institution={syncModalInstitution}
          onImportToTradeDesk={onImportToTradeDesk}
          onImportToHoldDesk={onImportToHoldDesk}
          onNavigateTab={onNavigateTab}
          showNotification={showNotification}
          onEditInstitution={(inst) => handleEditClick(inst, { focusApiKeys: true })}
          outboundIp={diagnostics?.outboundIp || null}
          onConnectionStatusChange={(status, syncedAt) => {
            onUpdateInstitution(
              syncModalInstitution.id,
              {
                status_conexao: status,
                ...(syncedAt ? { ultimo_sync: syncedAt } : {}),
              },
              { silent: true }
            );
          }}
        />
      )}

      {/* MODAL DO COFRE / SENHA MESTRE */}
      <MasterPasswordModal
        isOpen={vaultModal.isOpen}
        mode={vaultModal.mode}
        title={vaultModal.title}
        description={vaultModal.description}
        onSuccess={async (pwd) => {
          setVaultModal((prev) => ({ ...prev, isOpen: false }));
          refreshVaultFlags();
          if (pendingVaultAction) {
            const fn = pendingVaultAction;
            setPendingVaultAction(null);
            await fn(pwd);
          }
        }}
        onCancel={() => {
          setVaultModal((prev) => ({ ...prev, isOpen: false }));
          setPendingVaultAction(null);
        }}
      />

      {/* MODAL DE IMPORTAÇÃO DO RELATÓRIO QUANTFURY (PDF) PARA HOLD */}
      {quantfuryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !quantfuryUploading && setQuantfuryModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl shadow-2xl overflow-hidden text-[var(--text-main)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--accent-info-soft)] border border-[var(--accent-info)]/30 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-[var(--accent-info)]" />
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[var(--text-main)]">
                    Importar Relatório {quantfuryTargetExchange} (PDF)
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Todas as transações serão lançadas em Hold no fuso UTC-3 (Brasília)
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={quantfuryUploading}
                onClick={() => setQuantfuryModalOpen(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 text-xs">
              {(() => {
                const targetInst = institutions.find(
                  (i) => i.nome.trim().toLowerCase() === quantfuryTargetExchange.trim().toLowerCase()
                );
                const qfAccounts = targetInst?.contas || [];
                if (qfAccounts.length === 0) return null;
                return (
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Conta de Destino ({quantfuryTargetExchange})
                    </label>
                    <select
                      value={quantfuryTargetAccountId}
                      onChange={(e) => setQuantfuryTargetAccountId(e.target.value)}
                      className="w-full h-8 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-md px-2.5 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary-fg)] cursor-pointer"
                    >
                      {qfAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.nome_conta}{acc.codigo_id ? ` (ID: ${acc.codigo_id})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}

              <label className="block border border-dashed border-[var(--border-color)] hover:border-[var(--accent-info)]/60 bg-[var(--bg-surface-subtle)]/60 rounded-xl p-5 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleQuantfuryPdfSelected}
                  disabled={quantfuryUploading}
                  className="hidden"
                />
                {quantfuryUploading ? (
                  <div className="flex flex-col items-center gap-2 py-2">
                    <Loader2 className="w-6 h-6 text-[var(--accent-info)] animate-spin" />
                    <span className="text-xs font-medium text-[var(--text-main)]">
                      Processando {quantfuryFileName || 'PDF'}...
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Extraindo posições abertas, fechadas e convertendo datas para UTC-3
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5">
                    <FileUp className="w-6 h-6 text-[var(--accent-info)]" />
                    <span className="text-xs font-medium text-[var(--text-main)]">
                      {quantfuryFileName
                        ? `Arquivo selecionado: ${quantfuryFileName}`
                        : 'Clique para selecionar o PDF do histórico de trading'}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Aceita o Relatório do histórico de trading oficial da Quantfury (.pdf)
                    </span>
                  </div>
                )}
              </label>

              {quantfuryError && (
                <div className="p-3 rounded-lg border border-[var(--accent-destructive)]/30 bg-[var(--accent-destructive-soft)] text-[var(--accent-destructive)] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="text-xs leading-relaxed">{quantfuryError}</span>
                </div>
              )}

              {quantfuryParsed && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl border border-[var(--accent-info)]/30 bg-[var(--accent-info-soft)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[var(--accent-info)]">
                        Resumo do Relatório
                      </span>
                      {quantfuryParsed.summary.periodLabel && (
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {quantfuryParsed.summary.periodLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">Transações</span>
                        <span className="text-sm font-semibold tabular-nums">
                          {quantfuryParsed.summary.totalTransactions}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">Posições Abertas</span>
                        <span className="text-sm font-semibold tabular-nums">
                          {quantfuryParsed.summary.openAssetsCount} ativos
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">Ciclos Fechados</span>
                        <span className="text-sm font-semibold tabular-nums">
                          {quantfuryParsed.summary.closedCyclesCount}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)]">
                        <span className="text-[10px] text-[var(--text-muted)] block">L&amp;P Realizado</span>
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            quantfuryParsed.summary.realizedPnlTotal >= 0
                              ? 'text-[var(--color-long)]'
                              : 'text-[var(--color-short)]'
                          }`}
                        >
                          {quantfuryParsed.summary.realizedPnlTotal >= 0 ? '+' : '-'}$
                          {Math.abs(quantfuryParsed.summary.realizedPnlTotal).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {quantfuryParsed.summary.clientName && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Titular: <span className="text-[var(--text-main)]">{quantfuryParsed.summary.clientName}</span>
                      </p>
                    )}
                  </div>

                  {getExistingHoldCountForExchange(quantfuryTargetExchange) > 0 && (
                    <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={quantfuryReplaceExisting}
                        onChange={(e) => setQuantfuryReplaceExisting(e.target.checked)}
                        className="mt-0.5 rounded border-[var(--border-color)] accent-[#1D4ED8] dark:accent-[#7BB2FF] focus:ring-0"
                      />
                      <span className="text-[11px] text-[var(--text-main)] leading-relaxed">
                        Substituir lançamentos anteriores da <strong>{quantfuryTargetExchange}</strong> no Hold (
                        {getExistingHoldCountForExchange(quantfuryTargetExchange)} registros) para evitar duplicidade
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-4 py-2.5 border-t border-[var(--border-color)] bg-[var(--bg-surface-subtle)]/40">
              <button
                type="button"
                disabled={quantfuryUploading}
                onClick={() => setQuantfuryModalOpen(false)}
                className="h-8 px-3 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer disabled:opacity-40"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!quantfuryParsed || quantfuryUploading}
                onClick={handleConfirmQuantfuryImport}
                className="h-8 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 text-[var(--accent-primary-text)] text-xs font-medium cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Importar para Hold</span>
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
}
