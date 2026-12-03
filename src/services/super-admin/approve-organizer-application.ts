import { httpsCallable } from 'firebase/functions';

import { readCallableErrorMessage } from '@/firebase/callable-error-message';
import { prepareCallableRequest } from '@/firebase/prepare-callable-request';
import { buildApproveOrganizerApplicationCallablePayload } from '@/utils/organizer-application-approval';

export type ApproveOrganizerApplicationCallableResponse = {
  ok: true;
  applicationId: string;
  organizationId: string;
  adminInviteSent: boolean;
  adminAlreadyProvisioned: boolean;
};

export type ApproveOrganizerApplicationViaCallableResult =
  | { ok: true; result: ApproveOrganizerApplicationCallableResponse }
  | { ok: false; errorMessage: string };

type CallableRequest = {
  applicationId: string;
  organizationId: string;
  sendAdminInvite?: boolean;
};

export async function approveOrganizerApplicationViaCallable(params: {
  applicationId: string;
  organizationId: string;
  sendAdminInvite?: boolean;
}): Promise<ApproveOrganizerApplicationViaCallableResult> {
  const payload = buildApproveOrganizerApplicationCallablePayload(params);
  if (!payload) {
    return { ok: false, errorMessage: 'Ansökan kunde inte godkännas.' };
  }

  const prepared = await prepareCallableRequest();
  if (!prepared.ok) {
    return { ok: false, errorMessage: prepared.errorMessage };
  }

  try {
    const callable = httpsCallable<CallableRequest, ApproveOrganizerApplicationCallableResponse>(
      prepared.functions,
      'approveOrganizerApplication',
    );
    const response = await callable(payload);
    return { ok: true, result: response.data };
  } catch (error) {
    return { ok: false, errorMessage: readCallableErrorMessage(error) };
  }
}