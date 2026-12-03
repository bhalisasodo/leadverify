import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { applicationService } from '@/lib/services/applications';
import type { ApplicationStatus, VerificationType, VerificationStatus } from '@/lib/types/talent';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminSession('reviewer');
  if (!auth.ok) return auth.response;

  try {
    const record = await applicationService.getById(params.id);
    if (!record) {
      return NextResponse.json({ ok: false, error: 'Application not found' }, { status: 404 });
    }

    await applicationService.recordAuditLog({
      actorId: auth.admin.authUserId,
      actorType: 'admin',
      action: 'application.viewed',
      entity: 'applicant',
      entityId: params.id,
      metadata: { email: auth.admin.email, role: auth.admin.role },
    });

    return NextResponse.json({ ok: true, application: record });
  } catch (err: any) {
    console.error('Error fetching application detail:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'Error fetching application' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'update_status') {
      const auth = await requireAdminSession('reviewer');
      if (!auth.ok) return auth.response;

      const { status, note } = body as {
        status: ApplicationStatus;
        note?: string;
      };

      if (!status || !note?.trim()) {
        return NextResponse.json(
          { ok: false, error: 'Status and an audit note are required' },
          { status: 400 }
        );
      }

      const success = await applicationService.updateStatus(
        params.id,
        status,
        auth.admin.email,
        note.trim(),
        auth.admin.authUserId
      );

      if (!success) {
        return NextResponse.json({ ok: false, error: 'Application not found or update failed' }, { status: 404 });
      }

      return NextResponse.json({ ok: true, message: 'Status updated successfully' });
    }

    if (action === 'record_verification') {
      const auth = await requireAdminSession('verifier');
      if (!auth.ok) return auth.response;

      const { type, status, evidenceReference, notes } = body as {
        type: VerificationType;
        status: VerificationStatus;
        evidenceReference?: string;
        notes?: string;
      };

      if (!type || !status) {
        return NextResponse.json({ ok: false, error: 'Type and status are required' }, { status: 400 });
      }

      if (status === 'verified' && !evidenceReference?.trim()) {
        return NextResponse.json(
          { ok: false, error: 'Evidence reference is required when marking verification as verified' },
          { status: 400 }
        );
      }

      const success = await applicationService.recordVerification(
        params.id,
        type,
        status,
        auth.admin.authUserId,
        evidenceReference?.trim(),
        notes?.trim()
      );

      if (!success) {
        return NextResponse.json({ ok: false, error: 'Failed to record verification' }, { status: 404 });
      }

      return NextResponse.json({ ok: true, message: 'Verification recorded successfully' });
    }

    return NextResponse.json({ ok: false, error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    console.error('Error processing admin update:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'Error processing admin update' }, { status: 500 });
  }
}
