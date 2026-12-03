import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { applicationService } from '@/lib/services/applications';

export async function GET() {
  const auth = await requireAdminSession('reviewer');
  if (!auth.ok) return auth.response;

  try {
    const metrics = await applicationService.getOverviewMetrics();
    return NextResponse.json({ ok: true, metrics });
  } catch (err: any) {
    console.error('Admin overview error:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'Failed to fetch overview metrics' }, { status: 500 });
  }
}
