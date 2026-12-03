import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildNewOrganizationFields,
  parseCreateOrganizationInput,
} from '../lib/utils/organization-validation.js';
import {
  organizationDocumentIsMunicipality,
  validateMunicipalityParentForAssociation,
} from '../lib/utils/organization-tenancy.js';

describe('parseCreateOrganizationInput tenancy', () => {
  it('defaults type to association without municipalityId', () => {
    const parsed = parseCreateOrganizationInput({
      organizationId: 'spf-tyreso',
      name: 'SPF Tyresö',
    });
    assert.deepEqual(parsed, {
      organizationId: 'spf-tyreso',
      name: 'SPF Tyresö',
      type: 'association',
      municipalityId: null,
    });
  });

  it('accepts municipality type without municipalityId', () => {
    const parsed = parseCreateOrganizationInput({
      organizationId: 'tyreso-kommun',
      name: 'Tyresö kommun',
      type: 'municipality',
    });
    assert.equal(parsed?.type, 'municipality');
    assert.equal(parsed?.municipalityId, null);
  });

  it('rejects municipality with municipalityId', () => {
    assert.equal(
      parseCreateOrganizationInput({
        organizationId: 'tyreso-kommun',
        name: 'Tyresö kommun',
        type: 'municipality',
        municipalityId: 'other-kommun',
      }),
      null,
    );
  });

  it('accepts association with municipalityId', () => {
    const parsed = parseCreateOrganizationInput({
      organizationId: 'spf-tyreso',
      name: 'SPF Tyresö',
      type: 'association',
      municipalityId: 'tyreso-kommun',
    });
    assert.equal(parsed?.municipalityId, 'tyreso-kommun');
  });

  it('rejects invalid municipalityId', () => {
    assert.equal(
      parseCreateOrganizationInput({
        organizationId: 'spf-tyreso',
        name: 'SPF Tyresö',
        type: 'association',
        municipalityId: 'Bad Id',
      }),
      null,
    );
  });
});

describe('buildNewOrganizationFields tenancy', () => {
  it('writes type on municipality org without municipalityId', () => {
    const fields = buildNewOrganizationFields({
      organizationId: 'tyreso-kommun',
      name: 'Tyresö kommun',
      type: 'municipality',
      municipalityId: null,
    });
    assert.equal(fields.type, 'municipality');
    assert.equal(Object.hasOwn(fields, 'municipalityId'), false);
  });

  it('writes municipalityId for association when set', () => {
    const fields = buildNewOrganizationFields({
      organizationId: 'spf-tyreso',
      name: 'SPF Tyresö',
      type: 'association',
      municipalityId: 'tyreso-kommun',
    });
    assert.equal(fields.municipalityId, 'tyreso-kommun');
  });
});

describe('validateMunicipalityParentForAssociation', () => {
  it('accepts existing municipality document', () => {
    assert.equal(
      validateMunicipalityParentForAssociation(true, { name: 'Tyresö kommun', type: 'municipality' }),
      true,
    );
  });

  it('rejects missing document', () => {
    assert.equal(validateMunicipalityParentForAssociation(false, undefined), false);
  });

  it('rejects association parent', () => {
    assert.equal(
      validateMunicipalityParentForAssociation(true, { name: 'SPF', type: 'association' }),
      false,
    );
  });

  it('rejects legacy document without type', () => {
    assert.equal(validateMunicipalityParentForAssociation(true, { name: 'Legacy' }), false);
  });
});

describe('organizationDocumentIsMunicipality', () => {
  it('detects municipality type', () => {
    assert.equal(organizationDocumentIsMunicipality({ type: 'municipality' }), true);
    assert.equal(organizationDocumentIsMunicipality({ type: 'association' }), false);
    assert.equal(organizationDocumentIsMunicipality({}), false);
  });
});