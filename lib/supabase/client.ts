import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getServerEnv } from '@/lib/config/env';

let supabaseAdminClient: SupabaseClient | null = null;

/**
 * Returns a server-only Supabase client authenticated with the Service Role key.
 * Returns null in local/test mode when Supabase env vars are not configured.
 */
export function getSupabase(): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    throw new Error('getSupabase() is server-only and must never be called in the browser.');
  }

  const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return null;
  }

  if (!supabaseAdminClient) {
    supabaseAdminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  return supabaseAdminClient;
}
