import crypto from 'crypto';
import { getSupabase } from '@/lib/supabase/client';

export interface UploadedFileMeta {
  kind: 'cv' | 'portfolio' | 'certificate' | 'reference' | 'identity';
  storagePath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const BUCKET_NAME = 'applicant-documents';

function hasPrefix(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((byte, idx) => bytes[idx] === byte);
}

export const documentService = {
  validateFile(originalName: string, mimeType: string, sizeBytes: number): { valid: boolean; error?: string } {
    if (!originalName || sizeBytes <= 0) {
      return { valid: false, error: 'File appears to be empty' };
    }
    if (sizeBytes > MAX_FILE_SIZE_BYTES) {
      return { valid: false, error: 'File exceeds maximum allowed limit of 10MB' };
    }
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      return { valid: false, error: 'Invalid file format. Allowed types: PDF, DOC, DOCX, PNG, JPEG' };
    }
    return { valid: true };
  },

  /**
   * Verifies actual file magic bytes match the declared MIME type so spoofed extensions are rejected.
   */
  validateFileContent(bytes: Uint8Array, mimeType: string): { valid: boolean; error?: string } {
    if (bytes.length === 0) {
      return { valid: false, error: 'Uploaded file is empty' };
    }

    switch (mimeType) {
      case 'application/pdf':
        // %PDF
        return hasPrefix(bytes, [0x25, 0x50, 0x44, 0x46])
          ? { valid: true }
          : { valid: false, error: 'File content does not match a valid PDF document' };
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        // ZIP-based OOXML (PK\x03\x04)
        return hasPrefix(bytes, [0x50, 0x4b, 0x03, 0x04])
          ? { valid: true }
          : { valid: false, error: 'File content does not match a valid DOCX document' };
      case 'application/msword':
        // OLE2 Compound Document (D0 CF 11 E0)
        return hasPrefix(bytes, [0xd0, 0xcf, 0x11, 0xe0])
          ? { valid: true }
          : { valid: false, error: 'File content does not match a valid DOC document' };
      case 'image/png':
        return hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47])
          ? { valid: true }
          : { valid: false, error: 'File content does not match a valid PNG image' };
      case 'image/jpeg':
        return hasPrefix(bytes, [0xff, 0xd8, 0xff])
          ? { valid: true }
          : { valid: false, error: 'File content does not match a valid JPEG image' };
      default:
        return { valid: false, error: 'Unsupported MIME type' };
    }
  },

  generateStoragePath(kind: string, originalName: string): string {
    const safeKind = ['cv', 'portfolio', 'certificate', 'reference', 'identity'].includes(kind) ? kind : 'cv';
    const safeExt = originalName.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'bin';
    const randomId = crypto.randomUUID();
    return `${safeKind}/${randomId}.${safeExt}`;
  },

  async uploadDocument(storagePath: string, bytes: Uint8Array, mimeType: string): Promise<void> {
    const supabase = getSupabase();
    if (!supabase) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Supabase Storage is not configured in production.');
      }
      return;
    }

    const { error } = await supabase.storage.from(BUCKET_NAME).upload(storagePath, bytes, {
      contentType: mimeType,
      upsert: false,
    });

    if (error) {
      throw new Error(`Storage upload failed: ${error.message}`);
    }
  },

  async getSignedUrl(storagePath: string, expiresInSeconds = 900): Promise<string> {
    const supabase = getSupabase();
    if (!supabase) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Supabase Storage is not configured in production.');
      }
      return `/api/documents/preview?path=${encodeURIComponent(storagePath)}&exp=${Date.now() + expiresInSeconds * 1000}`;
    }

    const normalizedPath = storagePath.replace(/^applicant-documents\//, '');
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(normalizedPath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new Error(`Failed to generate signed document URL: ${error?.message || 'Unknown error'}`);
    }

    return data.signedUrl;
  },
};
