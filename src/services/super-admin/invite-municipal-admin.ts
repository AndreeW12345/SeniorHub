import { httpsCallable } from 'firebase/functions';

import { readCallableErrorMessage } from '@/firebase/callable-error-message';
import { prepareCallableRequest } from '@/firebase/prepare-callable-request';
import { buildInviteMunicipalAdminCallablePayload } from '@/utils/organizer-application-approval';

export type InviteMunicipalAdminCallableResponse = {
  ok: true;
  uid: string;
  municipalityId: string;
  alreadyAdmin: boolean;
};

export type InviteMunicipalAdminViaCallableResult =
  | { ok: true; invite: InviteMunicipalAdminCallableResponse }
  | { ok: false; errorMessage: string };

type CallableRequest = {
  municipalityId: string;
  email: string;
  displayName?: string;
};

export async function inviteMunicipalAdminViaCallable(params: {
  municipalityId: string;
  email: string;
  displayName: string;
}): Promise<InviteMunicipalAdminViaCallableResult> {
  const payload = buildInviteMunicipalAdminCallablePayload(params);
  if (!payload) {
    return { ok: false, errorMessage: 'Inbjudan kunde inte skickas.' };
  }

  const prepared = await prepareCallableRequest();
  if (!prepared.ok) {
    return { ok: false, errorMessage: prepared.errorMessage };
  }

  try {
    const callable = httpsCallable<CallableRequest, InviteMunicipalAdminCallableResponse>(
      prepared.functions,
      'inviteMunicipalAdmin',
    );

    const response = await callable(payload);
    const uid = response.data.uid?.trim();
    const municipalityId = response.data.municipalityId?.trim();

    if (!uid || !municipalityId || municipalityId !== payload.municipalityId) {
      return { ok: false, errorMessage: 'Inbjudan kunde inte skickas.' };
    }

    return {
      ok: true,
      invite: {
        ok: true,
        uid,
        municipalityId,
        alreadyAdmin: response.data.alreadyAdmin === true,
      },
    };
  } catch (error) {
    return { ok: false, errorMessage: readCallableErrorMessage(error) };
  }
}