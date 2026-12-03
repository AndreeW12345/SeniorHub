import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MUNICIPAL_ADMIN_ROLE,
  assertMunicipalAdminDocument,
  isMunicipalAdminRole,
  readMunicipalityIdFromAdminData,
} from '../lib/utils/municipal-admin-policy.js';

describe('municipal-admin-policy', () => {
  it('detects municipal admin role', () => {
    assert.equal(isMunicipalAdminRole(MUNICIPAL_ADMIN_ROLE), true);
    assert.equal(isMunicipalAdminRole('admin'), false);
  });

  it('reads municipalityId with organizationId fallback', () => {
    assert.equal(
      readMunicipalityIdFromAdminData({
        role: MUNICIPAL_ADMIN_ROLE,
        organizationId: 'tyreso-kommun',
      }),
      'tyreso-kommun',
    );
    assert.equal(
      readMunicipalityIdFromAdminData({
        role: MUNICIPAL_ADMIN_ROLE,
        organizationId: 'tyreso-kommun',
        municipalityId: 'tyreso-kommun',
      }),
      'tyreso-kommun',
    );
  });

  it('assertMunicipalAdminDocument requires matching ids', () => {
    assert.equal(
      assertMunicipalAdminDocument(true, {
        role: MUNICIPAL_ADMIN_ROLE,
        organizationId: 'tyreso-kommun',
        municipalityId: 'tyreso-kommun',
      }),
      'tyreso-kommun',
    );
  });

  it('rejects non-municipal admin', () => {
    assert.throws(
      () =>
        assertMunicipalAdminDocument(true, {
          role: 'admin',
          organizationId: 'spf-tyreso',
        }),
      /behörighet/,
    );
  });

  it('rejects municipal admin without matching organizationId', () => {
    assert.throws(
      () =>
        assertMunicipalAdminDocument(true, {
          role: MUNICIPAL_ADMIN_ROLE,
          organizationId: 'tyreso-kommun',
          municipalityId: 'nacka-kommun',
        }),
      /kommunkoppling/,
    );
  });
});