"use server";

import {
  supabase,
  isSupabaseReachable,
  isSupabaseNetworkError,
  markSupabaseOffline,
} from '../lib/supabase';
import { Instituicao, InstituicaoTipo } from '../types';

export interface CreateInstitutionInput {
  nome: string;
  tipo: InstituicaoTipo;
  cor_hex: string;
}

/**
 * Busca todas as instituições cadastradas na tabela 'instituicoes'
 * @returns Array de Instituicao
 */
export async function getInstitutions(): Promise<{ data: Instituicao[] | null; error: string | null }> {
  try {
    if (!isSupabaseReachable()) {
      return { data: [], error: null };
    }

    const { data, error } = await supabase
      .from('instituicoes')
      .select('*')
      .order('nome', { ascending: true });

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
        return { data: [], error: null };
      }
      throw error;
    }

    return { data: (data || []) as Instituicao[], error: null };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
      return { data: [], error: null };
    }
    console.warn('Falha ao buscar instituições do Supabase:', err);
    return { data: null, error: err?.message || 'Erro desconhecido ao buscar instituições.' };
  }
}

/**
 * Cria/Insere uma nova instituição produtora no Supabase
 * @param input Dados da instituição
 */
export async function createInstitution(input: CreateInstitutionInput): Promise<{ data: Instituicao | null; error: string | null }> {
  try {
    if (!input.nome.trim()) {
      return { data: null, error: 'O nome da instituição é obrigatório.' };
    }

    if (!isSupabaseReachable()) {
      return { data: null, error: null };
    }

    const { data, error } = await supabase
      .from('instituicoes')
      .insert([
        {
          nome: input.nome.trim(),
          tipo: input.tipo,
          cor_hex: input.cor_hex || '#3b82f6',
        }
      ])
      .select()
      .maybeSingle();

    if (error) {
      if (isSupabaseNetworkError(error)) {
        markSupabaseOffline();
        return { data: null, error: null };
      }
      throw error;
    }

    return { data: data as Instituicao | null, error: null };
  } catch (err: any) {
    if (isSupabaseNetworkError(err)) {
      markSupabaseOffline();
      return { data: null, error: null };
    }
    console.warn('Falha ao criar instituição no Supabase:', err);
    return { data: null, error: err?.message || 'Erro inesperado ao salvar instituição.' };
  }
}

import { encryptInstitution, getSessionPassword } from '../lib/cryptoStorage';

/**
 * Salva instituições no localStorage garantindo que credenciais de API sejam criptografadas
 */
export async function saveLocalInstitutions(
  institutions: Instituicao[],
  masterPassword?: string
): Promise<Instituicao[]> {
  if (typeof window === 'undefined') return institutions;
  try {
    const pwd = masterPassword || getSessionPassword();
    let toSave = institutions;
    if (pwd) {
      toSave = await Promise.all(institutions.map(inst => encryptInstitution(inst, pwd)));
    }
    localStorage.setItem('@kryp-terminal:institutions', JSON.stringify(toSave));
    return toSave;
  } catch (e) {
    console.error('Erro ao salvar instituições no localStorage:', e);
    return institutions;
  }
}

