import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HttpsError } from 'firebase-functions/v2/https';

import { assertMunicipalAdminScopeConsistent } from '../lib/utils/assert-municipal-admin.js';

describe('assertMunicipalAdminScopeConsistent', () => {
  it('allows matching municipality scope', () => {
    assert.doesNotThrow(() =>
      assertMunicipalAdminScopeConsistent('tyreso-kommun', 'tyreso-kommun'),
    );
  });

  it('throws failed-precondition when municipality scope mismatches', () => {
    assert.throws(
      () => assertMunicipalAdminScopeConsistent('nacka-kommun', 'tyreso-kommun'),
      (error) =>
        error instanceof HttpsError &&
        error.code === 'failed-precondition' &&
        typeof error.message === 'string' &&
        error.message.includes('kommunkoppling'),
    );
  });

  it('throws failed-precondition when resolved municipality id is missing', () => {
    assert.throws(
      () => assertMunicipalAdminScopeConsistent(null, 'tyreso-kommun'),
      (error) => error instanceof HttpsError && error.code === 'failed-precondition',
    );
  });
});