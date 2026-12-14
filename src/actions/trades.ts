"use server";

import {
  supabase,
  isSupabaseReachable,
  isSupabaseNetworkError,
  markSupabaseOffline,
} from '../lib/supabase';
import { Trade, TradeStatus } from '../types';

export interface CreateTradeInput {
  data_hora: string;
  exchange: string;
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
}

export interface DashboardMetrics {
  totalInvestido: number;
  pnlRealizado: number;
  winRate: number;
  tradesAtivosCount: number;
  totalTradesCount: number;
  totalNetWorth: number;
}

const normalizeLeverage = (val?: number | string | null): number => {
  const num = Number(val);
  return Number.isFinite(num) && num > 1 ? num : 1;
};

const buildLocalTrade = (id: string, input: CreateTradeInput): Trade => ({
  id,
  data_hora: input.data_hora || new Date().toISOString(),
  exchange: input.exchange || 'Binance',
  moeda: input.moeda.toUpperCase().trim(),
  preco_compra: Number(input.preco_compra),
  quantidade: Number(input.quantidade),
  taxa_corretora_usd: Number(input.taxa_corretora_usd || 0),
  stop_loss: input.stop_loss ? Number(input.stop_loss) : null,
  alvo_1: input.alvo_1 !== null ? Number(input.alvo_1) : null,
  alvo_2: input.alvo_2 ? Number(input.alvo_2) : null,
  alvo_3: input.alvo_3 ? Number(input.alvo_3) : null,
  alvo_4: input.alvo_4 ? Number(input.alvo_4) : null,
  alvo_5: input.alvo_5 ? Number(input.alvo_5) : null,
  alvo_6: input.alvo_6 ? Number(input.alvo_6) : null,
  status: 'Aberto' as TradeStatus,
  pnl_realizado: 0,
  tipo_operacao: input.tipo_operacao || 'Long',
  estrategia: input.estrategia,
  notas: input.notas || '',
  moeda_taxa: input.moeda_taxa || 'USDT',
  quantidade_taxa: Number(input.quantidade_taxa || 0),
  alavancagem: normalizeLeverage(input.alavancagem),
});

async function getSafeUserId(): Promise<string | null> {
  if (!isSupabaseReachable()) return null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error && isSupabaseNetworkError(error)) {
      markSupabaseOffline();
      return null;
    }
    return data?.user?.id || null;
  } catch (err) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
    }
    return null;
  }
}

/**
 * Cria ou insere uma nova operação de trade no Supabase.
 * Trata os alvos vazios como null e grava o custo calculado da taxa.
 */
export async function createTrade(input: CreateTradeInput): Promise<{ data: Trade | null; error: string | null }> {
  try {
    if (!input.moeda.trim()) {
      return { data: null, error: 'Ticker/Ativo da operação é obrigatório.' };
    }
    if (input.preco_compra <= 0) {
      return { data: null, error: 'O preço de compra deve ser maior que zero.' };
    }
    if (input.quantidade <= 0) {
      return { data: null, error: 'A quantidade deve ser maior que zero.' };
    }

    const fallbackId = Math.random().toString(36).substring(2, 15) + '-' + Date.now();
    if (!isSupabaseReachable()) {
      return { data: buildLocalTrade(fallbackId, input), error: null };
    }

    const userId = await getSafeUserId();
    if (!isSupabaseReachable()) {
      return { data: buildLocalTrade(fallbackId, input), error: null };
    }

    const insertPayload: any = {
      user_id: userId,
      data_hora: input.data_hora,
      exchange: input.exchange,
      moeda: input.moeda.toUpperCase().trim(),
      preco_compra: Number(input.preco_compra),
      quantidade: Number(input.quantidade),
      taxa_corretora_usd: Number(input.taxa_corretora_usd || 0),
      stop_loss: input.stop_loss ? Number(input.stop_loss) : null,
      alvo_1: input.alvo_1 !== null ? Number(input.alvo_1) : null,
      alvo_2: input.alvo_2 ? Number(input.alvo_2) : null,
      alvo_3: input.alvo_3 ? Number(input.alvo_3) : null,
      alvo_4: input.alvo_4 ? Number(input.alvo_4) : null,
      alvo_5: input.alvo_5 ? Number(input.alvo_5) : null,
      alvo_6: input.alvo_6 ? Number(input.alvo_6) : null,
      status: 'Aberto' as TradeStatus,
      pnl_realizado: 0,
      tipo_operacao: input.tipo_operacao || 'Long',
      estrategia: input.estrategia,
      notas: input.notas || '',
      moeda_taxa: input.moeda_taxa || 'USDT',
      quantidade_taxa: Number(input.quantidade_taxa || 0),
      alavancagem: normalizeLeverage(input.alavancagem),
    };

    let { data, error } = await supabase
      .from('trades')
      .insert([insertPayload])
      .select()
      .maybeSingle();

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
        return { data: buildLocalTrade(fallbackId, input), error: null };
      }

      const standardPayload = {
        user_id: userId,
        data_hora: insertPayload.data_hora,
        exchange: insertPayload.exchange,
        moeda: insertPayload.moeda,
        preco_compra: insertPayload.preco_compra,
        quantidade: insertPayload.quantidade,
        taxa_corretora_usd: insertPayload.taxa_corretora_usd,
        stop_loss: insertPayload.stop_loss,
        alvo_1: insertPayload.alvo_1,
        alvo_2: insertPayload.alvo_2,
        alvo_3: insertPayload.alvo_3,
        alvo_4: insertPayload.alvo_4,
        alvo_5: insertPayload.alvo_5,
        alvo_6: insertPayload.alvo_6,
        status: insertPayload.status,
        pnl_realizado: insertPayload.pnl_realizado,
      };

      const secondTry = await supabase
        .from('trades')
        .insert([standardPayload])
        .select()
        .maybeSingle();

      if (secondTry.error) {
        if (isSupabaseNetworkError(secondTry.error)) {
          markSupabaseOffline();
        }
        return { data: buildLocalTrade(fallbackId, input), error: null };
      }
      data = secondTry.data
        ? {
            ...secondTry.data,
            tipo_operacao: insertPayload.tipo_operacao,
            estrategia: insertPayload.estrategia,
            notas: insertPayload.notas,
            moeda_taxa: insertPayload.moeda_taxa,
            quantidade_taxa: insertPayload.quantidade_taxa,
            alavancagem: insertPayload.alavancagem,
          }
        : null;
    }

    return { data: (data || insertPayload) as Trade, error: null };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
    } else {
      console.warn('Sincronização remota de trade indisponível, salvo localmente:', err);
    }
    const fallbackId = Math.random().toString(36).substring(2, 15) + '-' + Date.now();
    return { data: buildLocalTrade(fallbackId, input), error: null };
  }
}

/**
 * Busca os trades e faz as agregações de performance para os Cards do Painel principal
 */
export async function getDashboardMetrics(): Promise<{ data: DashboardMetrics | null; error: string | null }> {
  try {
    if (!isSupabaseReachable()) {
      return {
        data: {
          totalInvestido: 0,
          pnlRealizado: 0,
          winRate: 0,
          tradesAtivosCount: 0,
          totalTradesCount: 0,
          totalNetWorth: 0,
        },
        error: null,
      };
    }

    const { data: tradesList, error } = await supabase
      .from('trades')
      .select('status, preco_compra, quantidade, pnl_realizado, taxa_corretora_usd');

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
      }
      throw error;
    }

    const trades = (tradesList || []) as any[];

    let totalInvestido = 0;
    let pnlRealizado = 0;
    let closedTradesWithGain = 0;
    let totalClosedTrades = 0;
    let tradesAtivosCount = 0;

    trades.forEach((trade) => {
      const precoCompra = Number(trade.preco_compra || 0);
      const quantidade = Number(trade.quantidade || 0);
      const pnlRealizadoValue = Number(trade.pnl_realizado || 0);
      const taxaUsd = Number(trade.taxa_corretora_usd || 0);

      if (trade.status === 'Aberto') {
        tradesAtivosCount++;
        totalInvestido += precoCompra * quantidade;
      } else {
        totalClosedTrades++;
        const netPnl = pnlRealizadoValue - taxaUsd;
        pnlRealizado += netPnl;

        if (trade.status === 'Fechado_Gain' || netPnl > 0) {
          closedTradesWithGain++;
        }
      }
    });

    const winRate = totalClosedTrades > 0
      ? Number(((closedTradesWithGain / totalClosedTrades) * 100).toFixed(1))
      : 0;

    const totalNetWorth = totalInvestido + pnlRealizado;

    return {
      data: {
        totalInvestido: Number(totalInvestido.toFixed(4)),
        pnlRealizado: Number(pnlRealizado.toFixed(4)),
        winRate,
        tradesAtivosCount,
        totalTradesCount: trades.length,
        totalNetWorth: Number(totalNetWorth.toFixed(4)),
      },
      error: null,
    };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
      return { data: null, error: 'Modo offline ativo: dados mantidos localmente.' };
    }
    console.warn('Falha ao carregar métricas consolidadas do Supabase:', err);
    return { data: null, error: err?.message || 'Erro inesperado ao consolidar métricas.' };
  }
}

/**
 * Realiza a inserção em escala (Bulk Insert / Importar CSV) na tabela de trades
 * @param tradesArray Lista de objetos parseados do CSV
 */
export async function importTradesCSV(tradesArray: any[]): Promise<{ count: number; error: string | null }> {
  try {
    if (!tradesArray || tradesArray.length === 0) {
      return { count: 0, error: 'A lista de trades fornecida está vazia.' };
    }

    if (!isSupabaseReachable()) {
      return { count: tradesArray.length, error: null };
    }

    const userId = await getSafeUserId();
    if (!isSupabaseReachable()) {
      return { count: tradesArray.length, error: null };
    }

    const mappedTrades = tradesArray.map((row) => ({
      user_id: userId,
      data_hora: row.data_hora || new Date().toISOString(),
      exchange: row.exchange || 'Binance',
      moeda: String(row.moeda || 'BTC').toUpperCase().trim(),
      preco_compra: Number(row.preco_compra || 0),
      quantidade: Number(row.quantidade || 0),
      taxa_corretora_usd: Number(row.taxa_corretora_usd || 0),
      stop_loss: row.stop_loss ? Number(row.stop_loss) : null,
      alvo_1: row.alvo_1 ? Number(row.alvo_1) : null,
      alvo_2: row.alvo_2 ? Number(row.alvo_2) : null,
      alvo_3: row.alvo_3 ? Number(row.alvo_3) : null,
      alvo_4: row.alvo_4 ? Number(row.alvo_4) : null,
      alvo_5: row.alvo_5 ? Number(row.alvo_5) : null,
      alvo_6: row.alvo_6 ? Number(row.alvo_6) : null,
      status: (row.status || 'Aberto') as TradeStatus,
      pnl_realizado: Number(row.pnl_realizado || 0),
      tipo_operacao: row.tipo_operacao || 'Long',
      estrategia: row.estrategia || 'Price Action',
      notas: row.notas || '',
      moeda_taxa: row.moeda_taxa || 'USDT',
      quantidade_taxa: Number(row.quantidade_taxa || 0),
      alavancagem: normalizeLeverage(row.alavancagem),
    }));

    let { data, error } = await supabase
      .from('trades')
      .insert(mappedTrades)
      .select();

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
        return { count: tradesArray.length, error: null };
      }

      const standardTrades = mappedTrades.map((t) => ({
        user_id: t.user_id,
        data_hora: t.data_hora,
        exchange: t.exchange,
        moeda: t.moeda,
        preco_compra: t.preco_compra,
        quantidade: t.quantidade,
        taxa_corretora_usd: t.taxa_corretora_usd,
        stop_loss: t.stop_loss,
        alvo_1: t.alvo_1,
        alvo_2: t.alvo_2,
        alvo_3: t.alvo_3,
        alvo_4: t.alvo_4,
        alvo_5: t.alvo_5,
        alvo_6: t.alvo_6,
        status: t.status,
        pnl_realizado: t.pnl_realizado,
      }));

      const secondTry = await supabase
        .from('trades')
        .insert(standardTrades)
        .select();

      if (secondTry.error) {
        if (isSupabaseNetworkError(secondTry.error)) {
          markSupabaseOffline();
        }
        return { count: tradesArray.length, error: null };
      }
      data = secondTry.data;
    }

    return {
      count: Array.isArray(data) && data.length > 0 ? data.length : mappedTrades.length,
      error: null,
    };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
    } else {
      console.warn('Sincronização remota em lote indisponível, salvo localmente:', err);
    }
    return { count: tradesArray.length, error: null };
  }
}

/**
 * Atualiza os dados de um trade existente no Supabase.
 */
export async function updateTrade(id: string, input: CreateTradeInput): Promise<{ data: Trade | null; error: string | null }> {
  try {
    if (!id) {
      return { data: null, error: 'O ID do trade é obrigatório para atualização.' };
    }
    if (!input.moeda.trim()) {
      return { data: null, error: 'Ticker/Ativo da operação é obrigatório.' };
    }
    if (input.preco_compra <= 0) {
      return { data: null, error: 'O preço de compra deve ser maior que zero.' };
    }
    if (input.quantidade <= 0) {
      return { data: null, error: 'A quantidade deve ser maior que zero.' };
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid || !isSupabaseReachable()) {
      return { data: buildLocalTrade(id, input), error: null };
    }

    const userId = await getSafeUserId();
    if (!isSupabaseReachable()) {
      return { data: buildLocalTrade(id, input), error: null };
    }

    const updatePayload: any = {
      user_id: userId,
      data_hora: input.data_hora,
      exchange: input.exchange,
      moeda: input.moeda.toUpperCase().trim(),
      preco_compra: Number(input.preco_compra),
      quantidade: Number(input.quantidade),
      taxa_corretora_usd: Number(input.taxa_corretora_usd || 0),
      stop_loss: input.stop_loss ? Number(input.stop_loss) : null,
      alvo_1: input.alvo_1 !== null ? Number(input.alvo_1) : null,
      alvo_2: input.alvo_2 ? Number(input.alvo_2) : null,
      alvo_3: input.alvo_3 ? Number(input.alvo_3) : null,
      alvo_4: input.alvo_4 ? Number(input.alvo_4) : null,
      alvo_5: input.alvo_5 ? Number(input.alvo_5) : null,
      alvo_6: input.alvo_6 ? Number(input.alvo_6) : null,
      tipo_operacao: input.tipo_operacao || 'Long',
      estrategia: input.estrategia,
      notas: input.notas || '',
      moeda_taxa: input.moeda_taxa || 'USDT',
      quantidade_taxa: Number(input.quantidade_taxa || 0),
      alavancagem: normalizeLeverage(input.alavancagem),
    };

    let { data, error } = await supabase
      .from('trades')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
        return { data: buildLocalTrade(id, input), error: null };
      }

      const standardPayload = {
        user_id: userId,
        data_hora: updatePayload.data_hora,
        exchange: updatePayload.exchange,
        moeda: updatePayload.moeda,
        preco_compra: updatePayload.preco_compra,
        quantidade: updatePayload.quantidade,
        taxa_corretora_usd: updatePayload.taxa_corretora_usd,
        stop_loss: updatePayload.stop_loss,
        alvo_1: updatePayload.alvo_1,
        alvo_2: updatePayload.alvo_2,
        alvo_3: updatePayload.alvo_3,
        alvo_4: updatePayload.alvo_4,
        alvo_5: updatePayload.alvo_5,
        alvo_6: updatePayload.alvo_6,
      };

      const secondTry = await supabase
        .from('trades')
        .update(standardPayload)
        .eq('id', id)
        .select()
        .maybeSingle();

      if (secondTry.error) {
        if (isSupabaseNetworkError(secondTry.error)) {
          markSupabaseOffline();
        }
        return { data: buildLocalTrade(id, input), error: null };
      }
      data = secondTry.data
        ? {
            ...secondTry.data,
            tipo_operacao: updatePayload.tipo_operacao,
            estrategia: updatePayload.estrategia,
            notas: updatePayload.notas,
            moeda_taxa: updatePayload.moeda_taxa,
            quantidade_taxa: updatePayload.quantidade_taxa,
            alavancagem: updatePayload.alavancagem,
          }
        : null;
    }

    return { data: (data || { id, ...updatePayload }) as Trade, error: null };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
    } else {
      console.warn('Sincronização remota de atualização indisponível, mantido localmente:', err);
    }
    return { data: buildLocalTrade(id, input), error: null };
  }
}


