import { NextRequest, NextResponse } from 'next/server';
import { applicationService } from '@/lib/services/applications';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`withdraw:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ ok: false, error: 'Too many requests' }, { status: 429 });
    }

    const { token } = await req.json();
    if (!token || typeof token !== 'string') {
      return NextResponse.json({ ok: false, error: 'Token is required' }, { status: 400 });
    }

    const success = await applicationService.withdrawByToken(token);
    if (!success) {
      return NextResponse.json({ ok: false, error: 'Application not found or could not be withdrawn' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, message: 'Application has been successfully withdrawn' });
  } catch (err: any) {
    console.error('Withdraw error:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'Error processing withdrawal' }, { status: 500 });
  }
}
