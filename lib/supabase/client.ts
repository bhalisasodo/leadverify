import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getServerEnv } from '@/lib/config/env';

let supabaseAdminClient: SupabaseClient | null = null;
let keyChecked = false;

/**
 * Works out which kind of key was supplied without ever logging the key itself.
 * Row Level Security silently returns ZERO rows for an anon/publishable key, which makes
 * every status lookup look like "not found" - so we shout about it in the server logs.
 */
function detectKeyRole(key: string): string {
  if (key.startsWith('sb_secret_')) return 'service_role';
  if (key.startsWith('sb_publishable_')) return 'anon';
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1] || '', 'base64url').toString('utf8'));
    return typeof payload?.role === 'string' ? payload.role : 'unknown';
  } catch {
    return 'unknown';
  }
}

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

  if (!keyChecked) {
    keyChecked = true;
    const role = detectKeyRole(supabaseServiceRoleKey);
    if (role !== 'service_role') {
      console.error(
        `[Supabase] SUPABASE_SERVICE_ROLE_KEY looks like a "${role}" key, not a service_role/secret key. ` +
          'Row Level Security will hide every applicant row, so the status tracker and admin lists will be empty.'
      );
    }
  }

  if (!supabaseAdminClient) {
    supabaseAdminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      // Next.js 14 caches fetch() GET responses by default; status lookups must always be live.
      global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    });
  }

  return supabaseAdminClient;
}
