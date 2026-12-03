import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildMunicipalAdminDocumentFields,
  resolveInviteMunicipalAdminDecision,
} from '../lib/utils/invite-municipal-admin-policy.js';
import { parseInviteMunicipalAdminInput } from '../lib/utils/invite-municipal-admin-validation.js';

describe('invite-municipal-admin-policy', () => {
  it('builds municipal admin document with matching ids', () => {
    const fields = buildMunicipalAdminDocumentFields({
      municipalityId: 'tyreso-kommun',
      email: 'kommun@example.com',
      displayName: 'Kommun Admin',
    });

    assert.equal(fields.role, 'municipal');
    assert.equal(fields.organizationId, 'tyreso-kommun');
    assert.equal(fields.municipalityId, 'tyreso-kommun');
  });

  it('allows provisioning new admin', () => {
    assert.deepEqual(resolveInviteMunicipalAdminDecision(
      { exists: false, organizationId: null, municipalityId: null, role: null },
      'tyreso-kommun',
    ), { kind: 'provision', writeAdminDocument: true });
  });

  it('rejects association admin for other organization', () => {
    assert.deepEqual(resolveInviteMunicipalAdminDecision(
      {
        exists: true,
        organizationId: 'spf-tyreso',
        municipalityId: null,
        role: 'admin',
      },
      'tyreso-kommun',
    ), { kind: 'rejected', reason: 'other_scope' });
  });
});

describe('parseInviteMunicipalAdminInput', () => {
  it('parses municipalityId and email', () => {
    assert.deepEqual(parseInviteMunicipalAdminInput({
      municipalityId: 'tyreso-kommun',
      email: 'Kommun@Example.Com',
    }), {
      municipalityId: 'tyreso-kommun',
      email: 'kommun@example.com',
      displayName: null,
    });
  });
});