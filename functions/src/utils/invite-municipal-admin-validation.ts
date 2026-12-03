import { readEmail, readRegistrationName } from './input-validation';
import { normalizeOrganizationId } from './organization-validation';

export type InviteMunicipalAdminInput = {
  municipalityId: string;
  email: string;
  displayName: string | null;
};

export function parseInviteMunicipalAdminInput(data: unknown): InviteMunicipalAdminInput | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }

  const record = data as Record<string, unknown>;
  const municipalityId = normalizeOrganizationId(record.municipalityId ?? record.organizationId);
  const email = readEmail(record.email);
  const displayName = readRegistrationName(record.displayName);

  if (!municipalityId || !email) {
    return null;
  }

  return {
    municipalityId,
    email,
    displayName,
  };
}