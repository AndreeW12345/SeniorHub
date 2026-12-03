import { httpsCallable } from 'firebase/functions';

import { readCallableErrorMessage } from '@/firebase/callable-error-message';
import { prepareCallableRequest } from '@/firebase/prepare-callable-request';

export type MunicipalityOverviewAssociation = {
  organizationId: string;
  name: string;
  activeActivities: number;
  registeredParticipants: number;
};

export type MunicipalityOverview = {
  municipalityId: string;
  municipalityName: string;
  associationCount: number;
  activeActivities: number;
  registeredParticipants: number;
  waitlistCount: number;
  associations: MunicipalityOverviewAssociation[];
};

export type GetMunicipalityOverviewResult =
  | { ok: true; overview: MunicipalityOverview }
  | { ok: false; errorMessage: string };

export async function fetchMunicipalityOverview(): Promise<GetMunicipalityOverviewResult> {
  const prepared = await prepareCallableRequest();
  if (!prepared.ok) {
    return { ok: false, errorMessage: prepared.errorMessage };
  }

  try {
    const callable = httpsCallable<Record<string, never>, MunicipalityOverview>(
      prepared.functions,
      'getMunicipalityOverview',
    );
    const response = await callable({});
    return { ok: true, overview: response.data };
  } catch (error) {
    return { ok: false, errorMessage: readCallableErrorMessage(error) };
  }
}