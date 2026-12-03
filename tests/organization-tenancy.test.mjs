import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  normalizeOrganizationType,
  DEFAULT_ORGANIZATION_TYPE,
} from '../src/constants/organization-tenancy.ts';

describe('normalizeOrganizationType', () => {
  it('falls back to association', () => {
    assert.equal(normalizeOrganizationType(undefined), DEFAULT_ORGANIZATION_TYPE);
    assert.equal(normalizeOrganizationType('club'), DEFAULT_ORGANIZATION_TYPE);
    assert.equal(normalizeOrganizationType('municipality'), 'municipality');
  });
});

describe('legacy organization documents (read semantics)', () => {
  it('missing type is treated as association when normalized', () => {
    const legacyData = { name: 'SPF Tyresö', slug: 'spf-tyreso' };
    assert.equal(normalizeOrganizationType(legacyData.type), 'association');
  });
});