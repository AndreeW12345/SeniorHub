import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseApproveOrganizerApplicationInput } from '../lib/utils/approve-organizer-application-validation.js';
import { isOrganizerApplicationReviewableStatus } from '../lib/utils/organizer-application-status.js';

describe('approve-organizer-application-validation', () => {
  it('parses application and organization ids', () => {
    assert.deepEqual(parseApproveOrganizerApplicationInput({
      applicationId: 'app123',
      organizationId: 'spf-tyreso',
    }), {
      applicationId: 'app123',
      organizationId: 'spf-tyreso',
      sendAdminInvite: true,
    });
  });

  it('allows disabling admin invite', () => {
    assert.deepEqual(parseApproveOrganizerApplicationInput({
      applicationId: 'app123',
      organizationId: 'spf-tyreso',
      sendAdminInvite: false,
    })?.sendAdminInvite, false);
  });
});

describe('organizer-application-status', () => {
  it('detects reviewable statuses', () => {
    assert.equal(isOrganizerApplicationReviewableStatus('Ny'), true);
    assert.equal(isOrganizerApplicationReviewableStatus('Under granskning'), true);
    assert.equal(isOrganizerApplicationReviewableStatus('Godkänd'), false);
  });
});