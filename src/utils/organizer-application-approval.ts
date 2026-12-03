import { createOrganizerSlug } from '@/utils/organizer-slug';
import { normalizeOrganizationIdInput } from '@/utils/organization-id-validation';

function readEmail(value: string): string | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return null;
  }

  return trimmed;
}

export function suggestOrganizationIdFromAssociationName(organizationName: string): string {
  const slug = createOrganizerSlug(organizationName);
  return normalizeOrganizationIdInput(slug) ?? '';
}

export function buildApproveOrganizerApplicationCallablePayload(params: {
  applicationId: string;
  organizationId: string;
  sendAdminInvite?: boolean;
}): {
  applicationId: string;
  organizationId: string;
  sendAdminInvite?: boolean;
} | null {
  const applicationId = params.applicationId.trim();
  const organizationId = normalizeOrganizationIdInput(params.organizationId);

  if (!applicationId || !organizationId) {
    return null;
  }

  return {
    applicationId,
    organizationId,
    ...(params.sendAdminInvite === false ? { sendAdminInvite: false } : {}),
  };
}

export function buildInviteMunicipalAdminCallablePayload(params: {
  municipalityId: string;
  email: string;
  displayName: string;
}): {
  municipalityId: string;
  email: string;
  displayName?: string;
} | null {
  const municipalityId = normalizeOrganizationIdInput(params.municipalityId);
  const email = readEmail(params.email);

  if (!municipalityId || !email) {
    return null;
  }

  const displayName = params.displayName.trim();

  return {
    municipalityId,
    email,
    ...(displayName ? { displayName } : {}),
  };
}