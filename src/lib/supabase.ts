import { createClient } from '@supabase/supabase-js';

// Bulletproof environment variable lookup for Vite SPA, server-side Node, and Next.js environments
const supabaseUrl = 
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_URL) ||
  (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_URL) ||
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_SUPABASE_URL) ||
  '';

const supabaseAnonKey = 
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_ANON_KEY) ||
  (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_ANON_KEY) ||
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
  '';

// Simple validation function for URL to avoid invalid URL errors
const isValidUrl = (url: string) => {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (
    lower.includes('your-supabase-url-here') ||
    lower.includes('placeholder') ||
    lower.includes('my_supabase')
  ) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const hasValidCredentials = Boolean(
  isValidUrl(supabaseUrl) &&
  supabaseAnonKey &&
  !supabaseAnonKey.toLowerCase().includes('your-supabase-anon-key-here') &&
  !supabaseAnonKey.toLowerCase().includes('placeholder')
);

export const isSupabaseConfigured = hasValidCredentials;

let supabaseOfflineUntil = 0;

export const isSupabaseReachable = (): boolean => {
  if (!hasValidCredentials) return false;
  return Date.now() >= supabaseOfflineUntil;
};

export const markSupabaseOffline = (cooldownMs = 60_000): void => {
  supabaseOfflineUntil = Date.now() + cooldownMs;
};

export const isSupabaseNetworkError = (err: unknown): boolean => {
  if (!err) return false;
  if (err instanceof TypeError) return true;
  const anyErr = err as Record<string, unknown>;
  const text = [
    typeof err === 'string' ? err : '',
    typeof anyErr.message === 'string' ? anyErr.message : '',
    typeof anyErr.details === 'string' ? anyErr.details : '',
    typeof anyErr.name === 'string' ? anyErr.name : '',
  ]
    .join(' ')
    .toLowerCase();

  return (
    text.includes('failed to fetch') ||
    text.includes('networkerror') ||
    text.includes('network request failed') ||
    text.includes('load failed') ||
    text.includes('authretryablefetcherror') ||
    text.includes('err_failed') ||
    text.includes('err_name_not_resolved') ||
    text.includes('econnrefused')
  );
};

// Helper mock to avoid crashing the app when Supabase is not configured
const createMockSupabase = () => {
  const dummyResult = { data: null, error: null };
  
  const fromMock = (_table: string) => {
    const chain = {
      select: () => chain,
      insert: () => chain,
      update: () => chain,
      delete: () => chain,
      eq: () => chain,
      order: () => chain,
      single: () => Promise.resolve({ data: null, error: null }),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      then: (onfulfilled?: (value: any) => any) => {
        const p = Promise.resolve({ data: [], error: null });
        return onfulfilled ? p.then(onfulfilled) : p;
      }
    };
    return chain;
  };

  return {
    auth: {
      getUser: () => Promise.resolve({ data: { user: null }, error: null }),
      signUp: () => Promise.resolve(dummyResult),
      signInWithPassword: () => Promise.resolve(dummyResult),
      signOut: () => Promise.resolve(dummyResult),
    },
    from: fromMock,
  } as any;
};

export const supabase = hasValidCredentials 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : createMockSupabase();

