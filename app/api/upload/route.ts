import { NextRequest, NextResponse } from 'next/server';
import { documentService } from '@/lib/services/documents';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`upload:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many uploads. Please wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds || 60) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const kind = (formData.get('kind') as string) || 'cv';

    if (!file) {
      return NextResponse.json({ ok: false, error: 'No file provided' }, { status: 400 });
    }

    const mimeType = file.type || 'application/octet-stream';
    const metaValidation = documentService.validateFile(file.name, mimeType, file.size);
    if (!metaValidation.valid) {
      return NextResponse.json({ ok: false, error: metaValidation.error }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentValidation = documentService.validateFileContent(bytes, mimeType);
    if (!contentValidation.valid) {
      return NextResponse.json({ ok: false, error: contentValidation.error }, { status: 400 });
    }

    const storagePath = documentService.generateStoragePath(kind, file.name);
    await documentService.uploadDocument(storagePath, bytes, mimeType);

    return NextResponse.json({
      ok: true,
      file: {
        kind: ['cv', 'portfolio', 'certificate', 'reference', 'identity'].includes(kind) ? kind : 'cv',
        storagePath,
        originalName: file.name,
        mimeType,
        sizeBytes: file.size,
      },
    });
  } catch (err: any) {
    console.error('Upload error:', err?.message || err);
    return NextResponse.json({ ok: false, error: 'File upload processing failed' }, { status: 500 });
  }
}
