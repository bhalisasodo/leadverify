import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth/admin';
import { getSupabase } from '@/lib/supabase/client';
import { documentService } from '@/lib/services/documents';
import { applicationService } from '@/lib/services/applications';

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession('reviewer');
  if (!auth.ok) return auth.response;

  try {
    const { documentId } = (await req.json()) as { documentId?: string };
    if (!documentId) {
      return NextResponse.json({ ok: false, error: 'documentId is required' }, { status: 400 });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ ok: false, error: 'Storage is not configured' }, { status: 503 });
    }

    const { data: doc, error } = await supabase
      .from('documents')
      .select('id, applicant_id, storage_path, original_name, scan_status')
      .eq('id', documentId)
      .is('deleted_at', null)
      .maybeSingle();

    if (error || !doc) {
      return NextResponse.json({ ok: false, error: 'Document not found' }, { status: 404 });
    }

    if (doc.scan_status === 'quarantined') {
      return NextResponse.json({ ok: false, error: 'Document is quarantined and cannot be opened' }, { status: 403 });
    }

    const signedUrl = await documentService.getSignedUrl(doc.storage_path, 900);

    await applicationService.recordAuditLog({
      actorId: auth.admin.authUserId,
      actorType: 'admin',
      action: 'document.signed_url_issued',
      entity: 'document',
      entityId: doc.id,
      metadata: {
        applicantId: doc.applicant_id,
        originalName: doc.original_name,
        adminEmail: auth.admin.email,
      },
    });

    return NextResponse.json({ ok: true, url: signedUrl });
  } catch (err: any) {
    console.error('Signed URL error:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'Failed to generate signed document URL' }, { status: 500 });
  }
}
