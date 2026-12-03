import type { AdminRole } from '@/lib/types/talent';

/**
 * Evaluates whether an administrative user's role satisfies the required permission level.
 * super_admin inherits all reviewer and verifier capabilities.
 */
export function hasRequiredAdminRole(actualRole: AdminRole, requiredRole: AdminRole = 'reviewer'): boolean {
  if (actualRole === 'super_admin') {
    return true;
  }
  return actualRole === requiredRole;
}
