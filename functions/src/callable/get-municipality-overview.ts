import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';

import { europeWest1CallableOptions } from '../config/callable-options';
import { buildMunicipalityOverview } from '../stats/municipality-overview-core';
import { assertMunicipalAdmin } from '../utils/assert-municipal-admin';
import { assertRateLimit } from '../utils/rate-limit';

const MUNICIPALITY_OVERVIEW_COOLDOWN_MS = 2_000;

export type GetMunicipalityOverviewResponse = Awaited<ReturnType<typeof buildMunicipalityOverview>>;

/**
 * Aggregated municipality overview without participant PII. Municipality scope is taken from admins/{uid} only.
 */
export const getMunicipalityOverview = onCall(
  europeWest1CallableOptions(),
  async (request): Promise<GetMunicipalityOverviewResponse> => {
    const { uid, municipalityId } = await assertMunicipalAdmin(request);

    if (request.data != null && typeof request.data === 'object') {
      const record = request.data as Record<string, unknown>;
      const requestedMunicipalityId =
        typeof record.municipalityId === 'string' ? record.municipalityId.trim() : null;

      if (requestedMunicipalityId && requestedMunicipalityId !== municipalityId) {
        throw new HttpsError('permission-denied', 'Du har inte behörighet för den här kommunen.');
      }
    }

    await assertRateLimit({
      docPath: `security/getMunicipalityOverview/attempts/${uid}`,
      cooldownMs: MUNICIPALITY_OVERVIEW_COOLDOWN_MS,
    });

    const db = getFirestore();
    return buildMunicipalityOverview(db, municipalityId);
  },
);