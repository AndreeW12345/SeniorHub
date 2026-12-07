import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';

import { europeWest1CallableOptions } from '../config/callable-options';
import { buildMunicipalityStatistics } from '../stats/municipality-statistics-core';
import { assertMunicipalAdmin } from '../utils/assert-municipal-admin';
import { parseMunicipalityStatisticsInput } from '../utils/municipality-statistics-validation';
import { assertRateLimit } from '../utils/rate-limit';

const MUNICIPALITY_STATISTICS_COOLDOWN_MS = 2_000;

export type GetMunicipalityStatisticsResponse = Awaited<
  ReturnType<typeof buildMunicipalityStatistics>
>;

/**
 * Municipality statistics dashboard payload — aggregated counts only, no participant PII.
 * Scope is derived exclusively from admins/{uid}; client-supplied municipalityId cannot expand access.
 */
export const getMunicipalityStatistics = onCall(
  europeWest1CallableOptions(),
  async (request): Promise<GetMunicipalityStatisticsResponse> => {
    const { uid, municipalityId } = await assertMunicipalAdmin(request);

    if (request.data != null && typeof request.data === 'object') {
      const record = request.data as Record<string, unknown>;
      const requestedMunicipalityId =
        typeof record.municipalityId === 'string' ? record.municipalityId.trim() : null;

      if (requestedMunicipalityId && requestedMunicipalityId !== municipalityId) {
        throw new HttpsError('permission-denied', 'Du har inte behörighet för den här kommunen.');
      }
    }

    const range = parseMunicipalityStatisticsInput(request.data);
    if (!range) {
      throw new HttpsError(
        'invalid-argument',
        'Ogiltigt tidsintervall. Välj 30 dagar, 90 dagar, 12 månader eller anpassade datum.',
      );
    }

    await assertRateLimit({
      docPath: `security/getMunicipalityStatistics/attempts/${uid}`,
      cooldownMs: MUNICIPALITY_STATISTICS_COOLDOWN_MS,
    });

    const db = getFirestore();
    return buildMunicipalityStatistics(db, municipalityId, range);
  },
);