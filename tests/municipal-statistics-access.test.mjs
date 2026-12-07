import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getMunicipalAdminGuardRedirectTarget,
  isMunicipalAdminAccount,
} from '../src/utils/municipal-admin-access.ts';

describe('municipal statistics access guards', () => {
  it('identifies Tyresö municipal admin account', () => {
    const account = {
      organizationId: 'tyreso-kommun',
      municipalityId: 'tyreso-kommun',
      role: 'municipal',
    };
    assert.equal(isMunicipalAdminAccount(account), true);
    assert.equal(getMunicipalAdminGuardRedirectTarget({
      isInitializing: false,
      isVerifying: false,
      isAdmin: true,
      verifiedAccount: account,
    }), null);
  });

  it('redirects non-municipal admins away from municipal screens', () => {
    const associationAdmin = {
      organizationId: 'tyreso-pensionarsforening',
      role: 'admin',
    };

    assert.equal(
      getMunicipalAdminGuardRedirectTarget({
        isInitializing: false,
        isVerifying: false,
        isAdmin: true,
        verifiedAccount: associationAdmin,
      }),
      '/admin',
    );
  });
});