import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

const globalForSupabase = globalThis as typeof globalThis & {
  __mavitaiSupabaseClient?: SupabaseClient | null;
};

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null;

  if (!globalForSupabase.__mavitaiSupabaseClient) {
    globalForSupabase.__mavitaiSupabaseClient = createClient(
      supabaseUrl,
      supabaseAnonKey
    );
  }

  return globalForSupabase.__mavitaiSupabaseClient;
}