import { HttpsError } from 'firebase-functions/v2/https';

import { organizationDocumentIsMunicipality } from './organization-tenancy';
import { readAdminRoleFromDocument } from './super-admin-policy';

export const MUNICIPAL_ADMIN_ROLE = 'municipal' as const;

export function isMunicipalAdminRole(role: string | null | undefined): boolean {
  return role === MUNICIPAL_ADMIN_ROLE;
}

export function readMunicipalityIdFromAdminData(
  data: Record<string, unknown> | undefined,
): string | null {
  const municipalityId = data?.municipalityId;
  if (typeof municipalityId === 'string' && municipalityId.trim().length > 0) {
    return municipalityId.trim();
  }

  const organizationId = data?.organizationId;
  if (typeof organizationId === 'string' && organizationId.trim().length > 0) {
    return organizationId.trim();
  }

  return null;
}

export function assertMunicipalAdminDocument(
  exists: boolean,
  data: Record<string, unknown> | undefined,
): string {
  if (!exists) {
    throw new HttpsError('permission-denied', 'Du har inte behörighet för den här åtgärden.');
  }

  const role = readAdminRoleFromDocument(data);
  if (!isMunicipalAdminRole(role)) {
    throw new HttpsError('permission-denied', 'Du har inte behörighet för den här åtgärden.');
  }

  const municipalityId = readMunicipalityIdFromAdminData(data);
  const organizationId =
    typeof data?.organizationId === 'string' ? data.organizationId.trim() : '';

  if (!municipalityId || !organizationId || municipalityId !== organizationId) {
    throw new HttpsError(
      'failed-precondition',
      'Kommunadminkontot saknar giltig kommunkoppling.',
    );
  }

  return municipalityId;
}

export function assertMunicipalityOrganizationDocument(
  exists: boolean,
  data: Record<string, unknown> | undefined,
  expectedMunicipalityId: string,
  organizationDocId: string,
): void {
  if (!exists) {
    throw new HttpsError('failed-precondition', 'Kommunorganisationen kunde inte hittas.');
  }

  if (organizationDocId.trim() !== expectedMunicipalityId.trim()) {
    throw new HttpsError('failed-precondition', 'Kommunorganisationen matchar inte.');
  }

  if (!organizationDocumentIsMunicipality(data)) {
    throw new HttpsError('failed-precondition', 'Organisationen är inte en kommun.');
  }
}