"use server";

import {
  supabase,
  isSupabaseReachable,
  isSupabaseNetworkError,
  markSupabaseOffline,
} from '../lib/supabase';
import { Hold } from '../types';

export interface CreateHoldInput {
  data_hora: string;
  exchange: string;
  moeda: string;
  tipo: 'Compra' | 'Venda';
  preco_compra: number;
  quantidade: number;
  valor_investido: number;
  alvo_1?: number | null;
  alvo_2?: number | null;
  alvo_3?: number | null;
  notas?: string;
}

/**
 * Cria ou insere um novo aporte/venda de longo prazo (Hold position) no Supabase.
 */
export async function createHold(input: CreateHoldInput): Promise<{ data: Hold | null; error: string | null }> {
  try {
    if (!input.moeda.trim()) {
      return { data: null, error: 'Ticker/Ativo do aporte é obrigatório.' };
    }
    if (input.preco_compra <= 0) {
      return { data: null, error: 'A cotação de compra deve ser maior que zero.' };
    }
    if (input.quantidade <= 0) {
      return { data: null, error: 'A quantidade deve ser maior que zero.' };
    }

    const localHold: Hold = {
      id: Math.random().toString(36).substring(2, 15) + '-' + Date.now(),
      data_hora: input.data_hora,
      exchange: input.exchange,
      moeda: input.moeda.toUpperCase().trim(),
      tipo: input.tipo,
      preco_compra: Number(input.preco_compra),
      quantidade: Number(input.quantidade),
      valor_investido: Number(input.valor_investido),
      alvo_1: input.alvo_1 ? Number(input.alvo_1) : null,
      alvo_2: input.alvo_2 ? Number(input.alvo_2) : null,
      alvo_3: input.alvo_3 ? Number(input.alvo_3) : null,
      notas: input.notas || '',
    };

    if (!isSupabaseReachable()) {
      return { data: localHold, error: null };
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError && isSupabaseNetworkError(userError)) {
      markSupabaseOffline();
      return { data: localHold, error: null };
    }
    const userId = userData?.user?.id || null;

    const insertPayload: any = {
      user_id: userId,
      data_hora: input.data_hora,
      exchange: input.exchange,
      moeda: input.moeda.toUpperCase().trim(),
      tipo: input.tipo,
      preco_compra: Number(input.preco_compra),
      quantidade: Number(input.quantidade),
      valor_investido: Number(input.valor_investido),
      alvo_1: input.alvo_1 ? Number(input.alvo_1) : null,
      alvo_2: input.alvo_2 ? Number(input.alvo_2) : null,
      alvo_3: input.alvo_3 ? Number(input.alvo_3) : null,
      notas: input.notas || '',
    };

    const { data, error } = await supabase
      .from('holds')
      .insert([insertPayload])
      .select()
      .maybeSingle();

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
      } else {
        console.warn('Falha ao salvar hold no Supabase, mantido localmente:', error);
      }
      return { data: localHold, error: null };
    }

    return { data: (data || localHold) as Hold, error: null };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
    } else {
      console.warn('Falha ao salvar hold no Supabase:', err);
    }
    return { data: null, error: err?.message || 'Erro inesperado ao salvar aporte hold.' };
  }
}

/**
 * Busca a lista total de operações de Hold no Supabase.
 */
export async function getHolds(): Promise<{ data: Hold[] | null; error: string | null }> {
  try {
    if (!isSupabaseReachable()) {
      return { data: [], error: null };
    }

    const { data, error } = await supabase
      .from('holds')
      .select('*')
      .order('data_hora', { ascending: false });

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
        return { data: [], error: null };
      }
      throw error;
    }

    return { data: (data || []) as Hold[], error: null };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
      return { data: [], error: null };
    }
    console.warn('Falha ao buscar holds no Supabase:', err);
    return { data: null, error: err?.message || 'Erro inesperado ao buscar dados de hold.' };
  }
}

