import test from 'node:test';
import assert from 'node:assert/strict';
import {
  personalInfoSchema,
  professionalInfoSchema,
  preferencesSchema,
  consentSchema,
} from '../../lib/validation/application.ts';
import { documentService } from '../../lib/services/documents.ts';

test('Validation: Personal info requires valid email and mandatory fields', () => {
  const invalid = personalInfoSchema.safeParse({
    firstName: '',
    lastName: 'Dlamini',
    email: 'not-an-email',
    phone: '123',
    city: '',
    province: 'Invalid Province',
  });
  assert.equal(invalid.success, false);

  const valid = personalInfoSchema.safeParse({
    firstName: 'Sipho',
    lastName: 'Dlamini',
    email: 'sipho@example.co.za',
    phone: '+27 82 123 4567',
    city: 'Johannesburg',
    province: 'Gauteng',
    country: 'South Africa',
  });
  assert.equal(valid.success, true);
});

test('Validation: Consent for application processing is strictly mandatory', () => {
  const rejected = consentSchema.safeParse({
    consentProcessing: false,
    consentSharing: true,
    consentMarketing: true,
  });
  assert.equal(rejected.success, false);

  const accepted = consentSchema.safeParse({
    consentProcessing: true,
    consentSharing: false,
    consentMarketing: false,
  });
  assert.equal(accepted.success, true);
});

test('Document Service: Enforces 10MB limit and approved MIME types', () => {
  const oversize = documentService.validateFile('cv.pdf', 'application/pdf', 15 * 1024 * 1024);
  assert.equal(oversize.valid, false);
  assert.match(oversize.error || '', /10MB/);

  const invalidMime = documentService.validateFile('script.exe', 'application/x-msdownload', 1024);
  assert.equal(invalidMime.valid, false);
  assert.match(invalidMime.error || '', /Invalid file format/);

  const validDoc = documentService.validateFile('resume.pdf', 'application/pdf', 1024 * 500);
  assert.equal(validDoc.valid, true);
});

test('Document Service: Magic-byte validation rejects spoofed file content', () => {
  const spoofedPdf = new TextEncoder().encode('This is plain text pretending to be PDF');
  assert.equal(documentService.validateFileContent(spoofedPdf, 'application/pdf').valid, false);

  const realPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  assert.equal(documentService.validateFileContent(realPdf, 'application/pdf').valid, true);

  const realDocx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  assert.equal(
    documentService.validateFileContent(
      realDocx,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ).valid,
    true
  );

  const realPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
  assert.equal(documentService.validateFileContent(realPng, 'image/png').valid, true);
});
