import { readBoundedString } from './input-validation';
import { normalizeOrganizationId } from './organization-validation';

export type ApproveOrganizerApplicationInput = {
  applicationId: string;
  organizationId: string;
  sendAdminInvite: boolean;
};

const MAX_APPLICATION_ID_LENGTH = 128;

export function parseApproveOrganizerApplicationInput(
  data: unknown,
): ApproveOrganizerApplicationInput | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }

  const record = data as Record<string, unknown>;
  const applicationId = readBoundedString(record.applicationId, MAX_APPLICATION_ID_LENGTH);
  const organizationId = normalizeOrganizationId(record.organizationId);

  if (!applicationId || !organizationId) {
    return null;
  }

  const sendAdminInvite = record.sendAdminInvite !== false;

  return {
    applicationId,
    organizationId,
    sendAdminInvite,
  };
}