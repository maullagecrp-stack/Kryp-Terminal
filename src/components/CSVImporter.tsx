import React, { useState, useRef } from 'react';
import { 
  FileSpreadsheet, 
  Upload, 
  X, 
  Check, 
  AlertCircle, 
  Download, 
  TrendingUp, 
  TrendingDown, 
  Database,
  Loader2,
  Trash2
} from 'lucide-react';
import { importTradesCSV } from '../actions/trades';
import { Trade, TradeStatus } from '../types';
import { toLocalDateTimeInputValue } from '../lib/dateFormat';

interface CSVImporterProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (count: number, newTrades: any[]) => void;
}

export default function CSVImporter({ isOpen, onClose, onImportSuccess }: CSVImporterProps) {
  const [isDragActive, setIsDragActive] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [previewTrades, setPreviewTrades] = useState<any[]>([]);
  const [originalRowsCount, setOriginalRowsCount] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Custom function to download the template
  const handleDownloadTemplate = () => {
    const headers = 'data_hora,exchange,moeda,preco_compra,quantidade,alavancagem,taxa_corretora_usd,stop_loss,alvo_1,alvo_2,alvo_3,alvo_4,alvo_5,alvo_6,status,pnl_realizado,tipo_operacao,estrategia,notas,moeda_taxa,quantidade_taxa';
    const exampleValue = '2026-06-14T12:00:00Z,Binance,BTC,67500.00,0.5,1,15.50,64000.00,69000.00,71000.00,,,,Aberto,0,Long,Price Action,Entrada em suporte,USDT,15.5';
    
    const csvContent = "data:text/csv;charset=utf-8," + headers + "\n" + exampleValue;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "kryp_terminal_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Safe split values for csv parsing
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let inQuotes = false;
    let currentField = '';
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' || char === "'") {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(currentField.trim());
        currentField = '';
      } else {
        currentField += char;
      }
    }
    result.push(currentField.trim());
    return result;
  };

  // Parsing & mapping function supporting both Custom and Binance layouts
  const parseAndMapCSV = (text: string) => {
    try {
      const rawLines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
      if (rawLines.length <= 1) {
        throw new Error('O arquivo CSV está vazio ou contém apenas os cabeçalhos.');
      }

      const headers = parseCSVLine(rawLines[0]).map(h => h.toLowerCase().replace(/["']/g, '').trim());
      const parsedList: any[] = [];

      // Check if it's Binance formatted CSV or our standard format
      const isBinance = headers.includes('market') && headers.includes('fee') && (headers.includes('type') || headers.includes('direction'));

      for (let i = 1; i < rawLines.length; i++) {
        const line = rawLines[i].trim();
        if (!line) continue;

        const values = parseCSVLine(line).map(v => v.replace(/["']/g, '').trim());
        if (values.length < 3) continue;

        // safe extract index helpers
        const getVal = (colNames: string[]) => {
          for (const name of colNames) {
            const idx = headers.indexOf(name.toLowerCase());
            if (idx !== -1 && idx < values.length) {
              return values[idx];
            }
          }
          return null;
        };

        const rawDataHora = getVal(['data_hora', 'date(utc)', 'date', 'time', 'timestamp']);
        let dataHora = rawDataHora || new Date().toISOString();
        if (rawDataHora && /^\d{2}\/\d{2}\/\d{2,4}/.test(rawDataHora.trim())) {
          const normalized = toLocalDateTimeInputValue(rawDataHora.trim());
          if (normalized) dataHora = normalized;
        }
        let exchange = getVal(['exchange', 'source', 'broker']) || 'Binance';
        let rawMarket = getVal(['moeda', 'market', 'pair', 'asset', 'symbol']) || 'BTC';
        
        // Clean Binance pair ticker (e.g. BTCUSDT -> BTC)
        let moeda = rawMarket.toUpperCase();
        if (isBinance && moeda.endsWith('USDT')) {
          moeda = moeda.substring(0, moeda.length - 4);
        } else if (isBinance && moeda.endsWith('BUSD')) {
          moeda = moeda.substring(0, moeda.length - 4);
        }

        const precoCompra = parseFloat(getVal(['preco_compra', 'price', 'entry_price', 'preco']) || '0');
        const quantidade = parseFloat(getVal(['quantidade', 'amount', 'executed', 'qty', 'volume']) || '0');
        const taxaCorretoraUsd = parseFloat(getVal(['taxa_corretora_usd', 'fee', 'taxa', 'commission']) || '0');
        
        const stopLossVal = getVal(['stop_loss', 'stop', 'sl']);
        const stopLoss = stopLossVal ? parseFloat(stopLossVal) : null;

        const parseAlvo = (alvoHeaders: string[]) => {
          const val = getVal(alvoHeaders);
          return val ? parseFloat(val) : null;
        };

        const statusRaw = getVal(['status', 'state']) || 'Aberto';
        let status: TradeStatus = 'Aberto';
        if (statusRaw.toLowerCase().includes('gain') || statusRaw.toLowerCase() === 'fechado_gain') {
          status = 'Fechado_Gain';
        } else if (statusRaw.toLowerCase().includes('loss') || statusRaw.toLowerCase() === 'fechado_loss') {
          status = 'Fechado_Loss';
        }

        const pnlRaw = getVal(['pnl_realizado', 'pnl', 'realised_pnl', 'profit']);
        const pnlRealizado = pnlRaw ? parseFloat(pnlRaw) : 0;

        let tipoOperacao: 'Long' | 'Short' = 'Long';
        const typeRaw = getVal(['tipo_operacao', 'type', 'side', 'direction']);
        if (typeRaw) {
          const lowerType = typeRaw.toLowerCase();
          if (lowerType.includes('sell') || lowerType.includes('short') || lowerType.includes('venda')) {
            tipoOperacao = 'Short';
          }
        }

        const estrategia = getVal(['estrategia', 'strategy', 'setup']) || 'Price Action';
        const notas = getVal(['notas', 'notes', 'comment']) || '';
        const moedaTaxa = getVal(['moeda_taxa', 'fee_coin', 'feecoin']) || 'USDT';
        const quantidadeTaxa = parseFloat(getVal(['quantidade_taxa', 'fee', 'fee_amount']) || '0');
        const alavancagemRaw = parseFloat(getVal(['alavancagem', 'leverage', 'multiplicador']) || '1');
        const alavancagem = !isNaN(alavancagemRaw) && alavancagemRaw > 1 ? alavancagemRaw : 1;

        parsedList.push({
          data_hora: dataHora,
          exchange,
          moeda,
          preco_compra: isNaN(precoCompra) ? 0 : precoCompra,
          quantidade: isNaN(quantidade) ? 0 : quantidade,
          taxa_corretora_usd: isNaN(taxaCorretoraUsd) ? 0 : taxaCorretoraUsd,
          stop_loss: isNaN(Number(stopLoss)) ? null : stopLoss,
          alvo_1: parseAlvo(['alvo_1', 'target_1', 'tp1']),
          alvo_2: parseAlvo(['alvo_2', 'target_2', 'tp2']),
          alvo_3: parseAlvo(['alvo_3', 'target_3', 'tp3']),
          alvo_4: parseAlvo(['alvo_4', 'target_4', 'tp4']),
          alvo_5: parseAlvo(['alvo_5', 'target_5', 'tp5']),
          alvo_6: parseAlvo(['alvo_6', 'target_6', 'tp6']),
          status,
          pnl_realizado: isNaN(pnlRealizado) ? 0 : pnlRealizado,
          tipo_operacao: tipoOperacao,
          estrategia,
          notas,
          moeda_taxa: moedaTaxa,
          quantidade_taxa: isNaN(quantidadeTaxa) ? 0 : quantidadeTaxa,
          alavancagem,
        });
      }

      setOriginalRowsCount(rawLines.length - 1);
      setPreviewTrades(parsedList);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Erro ao processar as colunas do CSV.');
    }
  };

  // Handle uploaded file triggering
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processCSVFile(file);
  };

  const processCSVFile = (file: File) => {
    if (!file.name.endsWith('.csv')) {
      setError('Formato inválido. Selecione apenas arquivos de planilha .CSV.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        parseAndMapCSV(text);
      }
    };
    reader.onerror = () => {
      setError('Falha ao ler o arquivo selecionado.');
    };
    reader.readAsText(file);
  };

  // Drag states helper handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processCSVFile(e.dataTransfer.files[0]);
    }
  };

  // Clear current upload preview
  const handleClearPreview = () => {
    setPreviewTrades([]);
    setOriginalRowsCount(0);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Call Server Action to import items in bulk
  const handleConfirmImport = async () => {
    if (previewTrades.length === 0) return;
    
    setLoading(true);
    setError(null);

    try {
      const res = await importTradesCSV(previewTrades);

      if (res.error) {
        setError(res.error);
      } else {
        onImportSuccess(res.count, previewTrades);
        handleClearPreview();
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Erro de conexão ao salvar operações no Supabase.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs select-none font-sans">
      
      {/* Modal Container */}
      <div 
        className="w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-[var(--text-main)]"
        id="csv-importer-modal"
      >
        
        {/* Header bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[var(--accent-info)]" />
            <h3 className="text-xs font-normal text-[var(--text-main)]">
              Importar Operações via CSV
            </h3>
          </div>
          <button 
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Main body/container */}
        <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3 text-xs">
          
          {error && (
            <div className="bg-[var(--accent-destructive-soft)] border border-[var(--accent-destructive)]/30 p-3 rounded-xl flex gap-2.5 text-[var(--accent-destructive)] text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-destructive)]" />
              <div>
                <strong className="block mb-0.5">Falha no processamento:</strong>
                {error}
              </div>
            </div>
          )}

          {previewTrades.length === 0 ? (
            /* Drag anddrop zone */
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Importe seu histórico de operações. O sistema aceita o formato padrão da Binance ou o modelo simplificado do aplicativo.
              </p>

              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-3 ${
                  isDragActive 
                    ? 'border-[var(--accent-primary-fg)] bg-[var(--accent-primary-soft)]' 
                    : 'border-[var(--border-color)] hover:border-[var(--border-hover)] bg-[var(--bg-surface-subtle)]/50 hover:bg-[var(--bg-surface-subtle)]'
                }`}
              >
                <input 
                  type="file" 
                  ref={fileInputRef}
                  accept=".csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                
                <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-full text-[var(--text-muted)] shadow-xs">
                  <Upload className="w-5 h-5 text-[var(--accent-primary-fg)]" />
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-normal text-[var(--text-main)]">
                    Arraste o arquivo .CSV aqui ou clique para selecionar
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Suporta até 1.000 linhas por importação.
                  </p>
                </div>
              </div>

              {/* Utility template info panel */}
              <div className="bg-[var(--bg-surface-subtle)] border border-[var(--border-color)] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-xs">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-normal text-[var(--text-main)] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                    Modelo Padronizado CSV
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Baixe a planilha modelo com os campos pré-configurados.
                  </p>
                </div>

                <button
                  onClick={handleDownloadTemplate}
                  className="btn-secondary text-xs shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--accent-primary-fg)]" />
                  Baixar Modelo
                </button>
              </div>
            </div>
          ) : (
            /* Upload preview state */
            <div className="space-y-3">
              
              {/* Summary panel */}
              <div className="bg-[var(--bg-surface-subtle)] p-3 rounded-xl border border-[var(--border-color)] flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="text-[10px] uppercase font-normal text-[var(--text-muted)]">Resumo da Leitura</div>
                  <div className="text-[var(--text-main)] text-xs font-normal">
                    Encontradas <span className="text-[var(--accent-info)] font-bold">{previewTrades.length}</span> operações válidas.
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleClearPreview}
                    className="h-8 flex items-center gap-1.5 px-2.5 border border-[var(--accent-destructive)]/30 bg-[var(--accent-destructive-soft)] hover:bg-[var(--accent-destructive)]/20 text-[var(--accent-destructive)] font-normal rounded-md text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Descartar
                  </button>
                </div>
              </div>

              {/* Preview table (Top 5 items high density render) */}
              <div className="space-y-2">
                <h4 className="text-[11px] font-normal text-[var(--text-muted)] flex items-center gap-1">
                  <Check className="w-3 h-3 text-[var(--accent-info)]" />
                  Pré-visualização (Primeiros 5 registros)
                </h4>

                <div className="border border-[var(--border-color)] rounded-xl overflow-hidden divide-y divide-[var(--border-color)] max-h-[220px] overflow-y-auto">
                  {previewTrades.slice(0, 5).map((t, idx) => {
                    const isLong = t.tipo_operacao === 'Long';
                    const hasGain = t.status === 'Fechado_Gain' || t.pnl_realizado > 0;
                    return (
                      <div key={idx} className="p-2.5 bg-[var(--bg-surface)] flex items-center justify-between gap-4 text-xs">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[var(--text-muted)] font-mono text-[10px]">{idx + 1}.</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-normal ${
                              isLong ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border border-[var(--color-long)]/25' : 'bg-[var(--color-short-soft)] text-[var(--color-short)] border border-[var(--color-short)]/25'
                            }`}>
                              {t.tipo_operacao}
                            </span>
                            <strong className="text-[var(--text-main)]">{t.moeda}</strong>
                            <span className="text-[var(--text-muted)] text-[10px]">{t.exchange}</span>
                          </div>
                          
                          <div className="text-[11px] text-[var(--text-muted)] font-mono">
                            Preço: <strong className="text-[var(--text-main)]">${t.preco_compra.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong> | Qtd: <strong className="text-[var(--text-main)]">{t.quantidade}</strong>
                          </div>
                        </div>

                        <div className="text-right space-y-0.5 font-mono">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-normal ${
                            t.status === 'Aberto' 
                              ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-color)]'
                              : hasGain ? 'bg-[var(--color-long-soft)] text-[var(--color-long)] border border-[var(--color-long)]/25' : 'bg-[var(--color-short-soft)] text-[var(--color-short)] border border-[var(--color-short)]/25'
                          }`}>
                            {t.status}
                          </span>
                          
                          <div className={`text-xs font-normal ${
                            t.pnl_realizado > 0 ? 'text-[var(--color-long)]' : t.pnl_realizado < 0 ? 'text-[var(--color-short)]' : 'text-[var(--text-muted)]'
                          }`}>
                            {t.pnl_realizado > 0 ? '+' : ''}${t.pnl_realizado.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Modal Action footer */}
        <div className="px-4 py-2.5 bg-[var(--bg-surface-subtle)] border-t border-[var(--border-color)] flex items-center justify-between shrink-0">
          <span className="text-[11px] text-[var(--text-muted)]">
            Importador CSV
          </span>

          <div className="flex gap-2">
            <button
              onClick={onClose}
              disabled={loading}
              className="btn-secondary text-xs"
            >
              Fechar
            </button>

            {previewTrades.length > 0 && (
              <button
                onClick={handleConfirmImport}
                disabled={loading}
                className="h-8 flex items-center gap-1.5 px-3 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] font-normal rounded-md text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Importando...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 font-normal" />
                    Confirmar {previewTrades.length} registros
                  </>
                )}
              </button>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
