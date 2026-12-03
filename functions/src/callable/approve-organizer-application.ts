import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { europeWest1CallableOptions } from '../config/callable-options';
import { RESEND_API_KEY } from '../config/secrets';
import {
  buildOrganizerAdminPasswordResetActionCodeSettings,
  sendOrganizerAdminInviteEmail,
} from '../email/organizer-admin-invite-emails';
import { COLLECTIONS } from '../notifications/types';
import { parseApproveOrganizerApplicationInput } from '../utils/approve-organizer-application-validation';
import { assertSuperAdmin } from '../utils/assert-super-admin';
import { createOrganizerSlug } from '../utils/create-organizer-slug';
import {
  buildOrganizerAdminDocumentFields,
  inviteOrganizerAdminRejectedError,
  readExistingAdminSnapshot,
  readOrganizationNameFromDocument,
  resolveInviteOrganizerAdminDecision,
} from '../utils/invite-organizer-admin-policy';
import { readEmail } from '../utils/input-validation';
import { buildNewOrganizationFields } from '../utils/organization-validation';
import {
  ORGANIZER_APPLICATION_STATUS,
  isOrganizerApplicationReviewableStatus,
} from '../utils/organizer-application-status';
import { organizationDocumentIsMunicipality, validateMunicipalityParentForAssociation } from '../utils/organization-tenancy';
import { assertRateLimit } from '../utils/rate-limit';

const APPROVE_APPLICATION_COOLDOWN_MS = 3_000;

export type ApproveOrganizerApplicationResponse = {
  ok: true;
  applicationId: string;
  organizationId: string;
  adminInviteSent: boolean;
  adminAlreadyProvisioned: boolean;
};

async function resolveOrCreateAuthUser(params: {
  email: string;
  displayName: string | null;
}): Promise<{ uid: string }> {
  const auth = getAuth();

  try {
    const existing = await auth.getUserByEmail(params.email);
    return { uid: existing.uid };
  } catch (error) {
    const code =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof (error as { code: unknown }).code === 'string'
        ? (error as { code: string }).code
        : '';

    if (code !== 'auth/user-not-found') {
      console.error('[approveOrganizerApplication] Auth lookup failed.', code || 'unknown_error');
      throw new HttpsError('internal', 'Ansökan kunde inte godkännas.');
    }
  }

  const created = await auth.createUser({
    email: params.email,
    emailVerified: false,
    ...(params.displayName ? { displayName: params.displayName } : {}),
  });

  return { uid: created.uid };
}

/**
 * Creates the association organization, marks the application approved, and optionally invites the applicant as org admin.
 */
export const approveOrganizerApplication = onCall(
  {
    ...europeWest1CallableOptions(),
    secrets: [RESEND_API_KEY],
  },
  async (request): Promise<ApproveOrganizerApplicationResponse> => {
    const { uid: superAdminUid } = await assertSuperAdmin(request);

    const parsed = parseApproveOrganizerApplicationInput(request.data);
    if (!parsed) {
      throw new HttpsError('invalid-argument', 'Ansökan kunde inte godkännas.');
    }

    await assertRateLimit({
      docPath: `security/approveOrganizerApplication/attempts/${superAdminUid}`,
      cooldownMs: APPROVE_APPLICATION_COOLDOWN_MS,
    });

    const db = getFirestore();
    const applicationRef = db.collection(COLLECTIONS.organizerApplications).doc(parsed.applicationId);
    const organizationRef = db.collection(COLLECTIONS.organizations).doc(parsed.organizationId);

    const transactionResult = await db.runTransaction(async (transaction) => {
      const applicationSnapshot = await transaction.get(applicationRef);

      if (!applicationSnapshot.exists) {
        throw new HttpsError('not-found', 'Ansökan kunde inte hittas.');
      }

      const applicationData = applicationSnapshot.data() as Record<string, unknown>;
      const existingOrganizationId =
        typeof applicationData.organizationId === 'string'
          ? applicationData.organizationId.trim()
          : '';

      if (existingOrganizationId && existingOrganizationId === parsed.organizationId) {
        const applicantEmail = readEmail(applicationData.email);
        if (!applicantEmail) {
          throw new HttpsError('failed-precondition', 'Ansökan saknar giltig e-post.');
        }

        return {
          applicantEmail,
          applicantName:
            typeof applicationData.name === 'string' ? applicationData.name.trim() : null,
          municipalityId:
            typeof applicationData.municipalityId === 'string'
              ? applicationData.municipalityId.trim()
              : '',
          organizationName:
            typeof applicationData.organization === 'string'
              ? applicationData.organization.trim()
              : '',
          idempotent: true,
        };
      }

      if (existingOrganizationId && existingOrganizationId !== parsed.organizationId) {
        throw new HttpsError(
          'failed-precondition',
          'Ansökan är redan kopplad till en annan organisation.',
        );
      }

      if (!isOrganizerApplicationReviewableStatus(applicationData.status)) {
        throw new HttpsError('failed-precondition', 'Ansökan kan inte godkännas i nuvarande status.');
      }

      const municipalityId =
        typeof applicationData.municipalityId === 'string'
          ? applicationData.municipalityId.trim()
          : '';

      if (!municipalityId) {
        throw new HttpsError('failed-precondition', 'Ansökan saknar kommunkoppling.');
      }

      const municipalityRef = db.collection(COLLECTIONS.organizations).doc(municipalityId);
      const [organizationSnapshot, municipalitySnapshot] = await Promise.all([
        transaction.get(organizationRef),
        transaction.get(municipalityRef),
      ]);

      const municipalityData = municipalitySnapshot.data() as Record<string, unknown> | undefined;

      if (
        !validateMunicipalityParentForAssociation(municipalitySnapshot.exists, municipalityData) ||
        !organizationDocumentIsMunicipality(municipalityData)
      ) {
        throw new HttpsError('failed-precondition', 'Ansökans kommun är ogiltig.');
      }

      if (organizationSnapshot.exists) {
        throw new HttpsError('already-exists', 'Organisations-id används redan.');
      }

      const organizationName =
        typeof applicationData.organization === 'string'
          ? applicationData.organization.trim()
          : '';

      if (!organizationName) {
        throw new HttpsError('failed-precondition', 'Ansökan saknar föreningsnamn.');
      }

      const applicantEmail = readEmail(applicationData.email);
      if (!applicantEmail) {
        throw new HttpsError('failed-precondition', 'Ansökan saknar giltig e-post.');
      }

      const organizationFields = buildNewOrganizationFields({
        organizationId: parsed.organizationId,
        name: organizationName,
        type: 'association',
        municipalityId,
      });

      transaction.set(organizationRef, {
        ...organizationFields,
        slug: createOrganizerSlug(organizationName),
        updatedAt: FieldValue.serverTimestamp(),
      });

      transaction.update(applicationRef, {
        status: ORGANIZER_APPLICATION_STATUS.approved,
        organizationId: parsed.organizationId,
        reviewedAt: FieldValue.serverTimestamp(),
        reviewedByAdminUid: superAdminUid,
      });

      return {
        applicantEmail,
        applicantName:
          typeof applicationData.name === 'string' ? applicationData.name.trim() : null,
        municipalityId,
        organizationName,
        idempotent: false,
      };
    });

    let adminInviteSent = false;
    let adminAlreadyProvisioned = false;

    if (parsed.sendAdminInvite && transactionResult.applicantEmail) {
      const organizationSnapshot = await organizationRef.get();
      const organizationName =
        readOrganizationNameFromDocument(organizationSnapshot.data()) ?? parsed.organizationId;

      const authUser = await resolveOrCreateAuthUser({
        email: transactionResult.applicantEmail,
        displayName: transactionResult.applicantName,
      });

      const adminSnapshot = await db.collection(COLLECTIONS.admins).doc(authUser.uid).get();
      const adminState = readExistingAdminSnapshot(adminSnapshot.exists, adminSnapshot.data());
      const decision = resolveInviteOrganizerAdminDecision(adminState, parsed.organizationId);

      if (decision.kind === 'rejected') {
        throw inviteOrganizerAdminRejectedError();
      }

      if (decision.writeAdminDocument) {
        const adminFields = buildOrganizerAdminDocumentFields({
          organizationId: parsed.organizationId,
          email: transactionResult.applicantEmail,
          displayName: transactionResult.applicantName,
        });

        await db
          .collection(COLLECTIONS.admins)
          .doc(authUser.uid)
          .set({
            ...adminFields,
            updatedAt: FieldValue.serverTimestamp(),
          });
      } else {
        adminAlreadyProvisioned = true;
      }

      const passwordResetLink = await getAuth().generatePasswordResetLink(
        transactionResult.applicantEmail,
        buildOrganizerAdminPasswordResetActionCodeSettings(),
      );

      await sendOrganizerAdminInviteEmail({
        apiKey: RESEND_API_KEY.value(),
        to: transactionResult.applicantEmail,
        organizationName,
        passwordResetLink,
      });

      adminInviteSent = true;
    }

    return {
      ok: true,
      applicationId: parsed.applicationId,
      organizationId: parsed.organizationId,
      adminInviteSent,
      adminAlreadyProvisioned,
    };
  },
);