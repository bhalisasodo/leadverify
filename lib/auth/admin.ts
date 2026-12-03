import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabase } from '@/lib/supabase/client';
import { hasRequiredAdminRole } from '@/lib/auth/roles';
import type { AdminRole, AdministrativeUser } from '@/lib/types/talent';

export type AdminSessionResult =
  | { ok: true; admin: AdministrativeUser }
  | { ok: false; response: NextResponse };

/**
 * Verifies that the current request carries a valid Supabase Auth session
 * belonging to an active row in `administrative_users` with the required role.
 */
export async function requireAdminSession(requiredRole: AdminRole = 'reviewer'): Promise<AdminSessionResult> {
  const supabaseServer = createSupabaseServerClient();
  const supabaseAdmin = getSupabase();

  if (!supabaseServer || !supabaseAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'Authentication service is not configured.' },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabaseServer.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 }),
    };
  }

  const { data: adminRow, error: adminError } = await supabaseAdmin
    .from('administrative_users')
    .select('id, auth_user_id, email, role, active, created_at')
    .eq('auth_user_id', user.id)
    .eq('active', true)
    .maybeSingle();

  if (adminError || !adminRow) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: 'Admin access denied.' }, { status: 403 }),
    };
  }

  const admin: AdministrativeUser = {
    id: adminRow.id,
    authUserId: adminRow.auth_user_id,
    email: adminRow.email,
    role: adminRow.role as AdminRole,
    active: adminRow.active,
    createdAt: adminRow.created_at,
  };

  if (!hasRequiredAdminRole(admin.role, requiredRole)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: `Insufficient permissions. Requires ${requiredRole} role.` },
        { status: 403 }
      ),
    };
  }

  return { ok: true, admin };
}
