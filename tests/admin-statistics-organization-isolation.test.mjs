import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { filterActivitiesForAdminScope } from '../src/utils/activity-organization.ts';

describe('association statistics isolation', () => {
  const activities = [
    {
      id: 'a1',
      organizationId: 'forening-a',
      title: 'A',
      date: '2026-12-01',
      category: 'Fika',
    },
    {
      id: 'a2',
      organizationId: 'forening-b',
      title: 'B',
      date: '2026-12-02',
      category: 'Promenad',
    },
  ];

  it('allows an association to see only its own activities', () => {
    const mine = filterActivitiesForAdminScope(activities, {
      organizationId: 'forening-a',
      role: 'admin',
    }, 'mine');

    assert.equal(mine.length, 1);
    assert.equal(mine[0]?.organizationId, 'forening-a');
  });

  it('prevents association A from listing association B activities in mine scope', () => {
    const mine = filterActivitiesForAdminScope(activities, {
      organizationId: 'forening-a',
      role: 'admin',
    }, 'mine');

    assert.equal(mine.some((activity) => activity.organizationId === 'forening-b'), false);
  });
});