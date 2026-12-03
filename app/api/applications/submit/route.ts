import { NextRequest, NextResponse } from 'next/server';
import { fullApplicationSchema } from '@/lib/validation/application';
import { applicationService, DuplicateApplicationError } from '@/lib/services/applications';
import { checkRateLimit, getClientIp, hashClientIp } from '@/lib/security/rateLimit';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`submit:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests. Please try again shortly.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds || 60) } }
      );
    }

    const body = await req.json();

    // Accessible anti-bot honeypot: silently reject if a hidden bot trap field is populated
    if (typeof body?.website === 'string' && body.website.trim().length > 0) {
      return NextResponse.json({ ok: false, error: 'Invalid submission' }, { status: 400 });
    }

    const parseResult = fullApplicationSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Validation failed. Please review your entries.',
          issues: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await applicationService.submit(parseResult.data, hashClientIp(req));
    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    if (error instanceof DuplicateApplicationError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 409 });
    }
    console.error('Error submitting application:', error?.message || error);
    return NextResponse.json(
      { ok: false, error: 'Internal server error processing application' },
      { status: 500 }
    );
  }
}
