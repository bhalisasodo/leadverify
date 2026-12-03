import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';

export async function GET() {
  const auth = await requireAdminSession('reviewer');
  if (!auth.ok) {
    // Allow verifiers who don't inherit reviewer? Wait: check if user is any active admin role.
    const verifierAuth = await requireAdminSession('verifier');
    if (!verifierAuth.ok) {
      return auth.response;
    }
    return NextResponse.json({ ok: true, admin: verifierAuth.admin });
  }

  return NextResponse.json({ ok: true, admin: auth.admin });
}
