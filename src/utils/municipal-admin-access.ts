import type { AdminAccount } from '@/constants/admin-account';

export function isMunicipalAdminAccount(account: AdminAccount | null | undefined): boolean {
  return account?.role === 'municipal';
}

/** Municipality organization id for queries and Firestore scope. */
export function readMunicipalScopeId(account: AdminAccount | null | undefined): string | null {
  if (!account || account.role !== 'municipal') {
    return null;
  }

  const municipalityId = account.municipalityId?.trim();
  if (municipalityId) {
    return municipalityId;
  }

  const organizationId = account.organizationId.trim();
  return organizationId.length > 0 ? organizationId : null;
}

export function getMunicipalAdminGuardRedirectTarget(params: {
  isInitializing: boolean;
  isVerifying: boolean;
  isAdmin: boolean;
  verifiedAccount: AdminAccount | null;
}): string | null {
  if (params.isInitializing || params.isVerifying) {
    return null;
  }

  if (!params.isAdmin) {
    return '/admin/login';
  }

  if (!isMunicipalAdminAccount(params.verifiedAccount)) {
    return '/admin';
  }

  return null;
}