import test from 'node:test';
import assert from 'node:assert/strict';
import { hasRequiredAdminRole } from '../../lib/auth/roles.ts';

test('Admin RBAC: super_admin inherits reviewer and verifier permissions', () => {
  assert.equal(hasRequiredAdminRole('super_admin', 'super_admin'), true);
  assert.equal(hasRequiredAdminRole('super_admin', 'reviewer'), true);
  assert.equal(hasRequiredAdminRole('super_admin', 'verifier'), true);
});

test('Admin RBAC: reviewer and verifier are scoped strictly to their roles', () => {
  assert.equal(hasRequiredAdminRole('reviewer', 'reviewer'), true);
  assert.equal(hasRequiredAdminRole('reviewer', 'verifier'), false);
  assert.equal(hasRequiredAdminRole('reviewer', 'super_admin'), false);

  assert.equal(hasRequiredAdminRole('verifier', 'verifier'), true);
  assert.equal(hasRequiredAdminRole('verifier', 'reviewer'), false);
  assert.equal(hasRequiredAdminRole('verifier', 'super_admin'), false);
});
