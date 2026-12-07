import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { assertMunicipalityStatisticsResponseHasNoPii } from '../lib/stats/municipality-statistics-pii.js';

describe('assertMunicipalityStatisticsResponseHasNoPii', () => {
  it('allows aggregated municipality statistics payload', () => {
    const payload = {
      municipalityId: 'tyreso-kommun',
      municipalityName: 'Tyresö kommun',
      totals: {
        publishedActivities: 12,
        totalBookings: 48,
        completedParticipations: 40,
        activeAssociations: 8,
      },
      monthlySeries: [{ month: '2026-01', publishedActivities: 3, bookings: 5, completedParticipations: 4 }],
      categoryDistribution: [{ category: 'Promenad', activityCount: 5, bookingCount: 10, suppressed: false }],
    };

    assert.doesNotThrow(() => assertMunicipalityStatisticsResponseHasNoPii(payload));
  });

  it('rejects participant-level fields', () => {
    const payload = {
      municipalityId: 'tyreso-kommun',
      participants: [{ name: 'Test', email: 'a@b.se' }],
    };

    assert.throws(() => assertMunicipalityStatisticsResponseHasNoPii(payload), /forbidden fields/);
  });
});