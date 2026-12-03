/**
 * Centralized environment access helpers.
 * Server-only secrets must never be imported into client components.
 */

export function getPublicEnv() {
  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  };
}

export function getServerEnv() {
  return {
    ...getPublicEnv(),
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    resendApiKey: process.env.RESEND_API_KEY || '',
    emailFrom: process.env.EMAIL_FROM || 'LeadVerify Talent Network <onboarding@resend.dev>',
    ipHashSecret: process.env.IP_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'leadverify-dev-salt',
  };
}

export function isSupabaseAdminConfigured(): boolean {
  const { supabaseUrl, supabaseServiceRoleKey } = getServerEnv();
  return Boolean(supabaseUrl && supabaseServiceRoleKey);
}

export function isSupabasePublicConfigured(): boolean {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  return Boolean(supabaseUrl && supabaseAnonKey);
}
