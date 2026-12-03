import { HttpsError } from 'firebase-functions/v2/https';

import { isMunicipalAdminRole, MUNICIPAL_ADMIN_ROLE } from './municipal-admin-policy';
import { organizationDocumentIsMunicipality } from './organization-tenancy';
import { isSuperAdminRole, readAdminRoleFromDocument } from './super-admin-policy';

export type InviteMunicipalAdminDecision =
  | { kind: 'provision'; writeAdminDocument: true }
  | { kind: 'already_in_municipality'; writeAdminDocument: false }
  | { kind: 'rejected'; reason: 'other_scope' | 'superadmin_account' };

export type ExistingAdminSnapshot = {
  exists: boolean;
  organizationId: string | null;
  municipalityId: string | null;
  role: string | null;
};

export function readExistingMunicipalAdminSnapshot(
  exists: boolean,
  data: Record<string, unknown> | undefined,
): ExistingAdminSnapshot {
  if (!exists) {
    return { exists: false, organizationId: null, municipalityId: null, role: null };
  }

  const organizationIdRaw = data?.organizationId;
  const organizationId =
    typeof organizationIdRaw === 'string' && organizationIdRaw.trim().length > 0
      ? organizationIdRaw.trim()
      : null;

  const municipalityIdRaw = data?.municipalityId;
  const municipalityId =
    typeof municipalityIdRaw === 'string' && municipalityIdRaw.trim().length > 0
      ? municipalityIdRaw.trim()
      : organizationId;

  return {
    exists: true,
    organizationId,
    municipalityId,
    role: readAdminRoleFromDocument(data),
  };
}

export function resolveInviteMunicipalAdminDecision(
  admin: ExistingAdminSnapshot,
  targetMunicipalityId: string,
): InviteMunicipalAdminDecision {
  if (!admin.exists) {
    return { kind: 'provision', writeAdminDocument: true };
  }

  if (isSuperAdminRole(admin.role)) {
    return { kind: 'rejected', reason: 'superadmin_account' };
  }

  if (
    isMunicipalAdminRole(admin.role) &&
    admin.municipalityId === targetMunicipalityId &&
    admin.organizationId === targetMunicipalityId
  ) {
    return { kind: 'already_in_municipality', writeAdminDocument: false };
  }

  return { kind: 'rejected', reason: 'other_scope' };
}

export function buildMunicipalAdminDocumentFields(input: {
  municipalityId: string;
  email: string;
  displayName: string | null;
}): Record<string, string> {
  const payload: Record<string, string> = {
    organizationId: input.municipalityId,
    municipalityId: input.municipalityId,
    role: MUNICIPAL_ADMIN_ROLE,
    email: input.email,
  };

  if (input.displayName) {
    payload.displayName = input.displayName;
  }

  return payload;
}

export function assertMunicipalityOrganizationForInvite(
  exists: boolean,
  data: Record<string, unknown> | undefined,
  municipalityId: string,
  documentId: string,
): void {
  if (!exists || documentId.trim() !== municipalityId.trim()) {
    throw new HttpsError('not-found', 'Kommunen kunde inte hittas.');
  }

  if (!organizationDocumentIsMunicipality(data)) {
    throw new HttpsError('failed-precondition', 'Organisationen är inte en kommun.');
  }
}

export function inviteMunicipalAdminRejectedError(): HttpsError {
  return new HttpsError('failed-precondition', 'Inbjudan kunde inte skickas.');
}