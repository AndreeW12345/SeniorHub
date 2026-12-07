import { initializeApp } from 'firebase-admin/app';

import { assertPhoneAvailableForProfile } from './callable/assert-phone-available-for-profile';
import { bookActivityRegistration } from './callable/book-activity-registration';
import { requestLoginMagicLink } from './callable/check-login-email';
import { createOrganization } from './callable/create-organization';
import { deleteOrganization } from './callable/delete-organization';
import { inviteOrganizerAdmin } from './callable/invite-organizer-admin';
import { listOrganizationAdmins } from './callable/list-organization-admins';
import { revokeOrganizerAdmin } from './callable/revoke-organizer-admin';
import { deleteUserAccount } from './callable/delete-user-account';
import { geocodeActivityPlace } from './callable/geocode-activity-place';
import { getMunicipalityOverview } from './callable/get-municipality-overview';
import { getMunicipalityStatistics } from './callable/get-municipality-statistics';
import { approveOrganizerApplication } from './callable/approve-organizer-application';
import { inviteMunicipalAdmin } from './callable/invite-municipal-admin';
import { scheduledActivityReminders } from './scheduled/activity-reminders';
import { onActivityUpdated } from './triggers/on-activity-updated';
import { onOrganizerApplicationCreated } from './triggers/on-organizer-application-created';
import { onRegistrationUpdated } from './triggers/on-registration-updated';
import { onRegistrationCreated } from './triggers/on-registration-created';

initializeApp();

export {
  assertPhoneAvailableForProfile,
  bookActivityRegistration,
  createOrganization,
  deleteOrganization,
  inviteOrganizerAdmin,
  listOrganizationAdmins,
  revokeOrganizerAdmin,
  requestLoginMagicLink,
  deleteUserAccount,
  onRegistrationCreated,
  onRegistrationUpdated,
  onOrganizerApplicationCreated,
  onActivityUpdated,
  scheduledActivityReminders,
  geocodeActivityPlace,
  getMunicipalityOverview,
  getMunicipalityStatistics,
  approveOrganizerApplication,
  inviteMunicipalAdmin,
};
