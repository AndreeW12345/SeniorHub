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
import { assertSuperAdmin } from '../utils/assert-super-admin';
import {
  assertMunicipalityOrganizationForInvite,
  buildMunicipalAdminDocumentFields,
  inviteMunicipalAdminRejectedError,
  readExistingMunicipalAdminSnapshot,
  resolveInviteMunicipalAdminDecision,
} from '../utils/invite-municipal-admin-policy';
import { parseInviteMunicipalAdminInput } from '../utils/invite-municipal-admin-validation';
import { readOrganizationNameFromDocument } from '../utils/invite-organizer-admin-policy';
import { assertRateLimit } from '../utils/rate-limit';
import { INVITE_ORGANIZER_ADMIN_EMAIL_COOLDOWN_MS } from '../utils/invite-organizer-admin-policy';

const INVITE_MUNICIPAL_ADMIN_SUPERADMIN_COOLDOWN_MS = 2_000;

export type InviteMunicipalAdminResponse = {
  ok: true;
  uid: string;
  municipalityId: string;
  alreadyAdmin: boolean;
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
      console.error('[inviteMunicipalAdmin] Auth lookup failed.', code || 'unknown_error');
      throw new HttpsError('internal', 'Inbjudan kunde inte skickas.');
    }
  }

  const created = await auth.createUser({
    email: params.email,
    emailVerified: false,
    ...(params.displayName ? { displayName: params.displayName } : {}),
  });

  return { uid: created.uid };
}

/** Provisions a municipal admin for a municipality organization. Superadmin-only. */
export const inviteMunicipalAdmin = onCall(
  {
    ...europeWest1CallableOptions(),
    secrets: [RESEND_API_KEY],
  },
  async (request): Promise<InviteMunicipalAdminResponse> => {
    const { uid: superAdminUid } = await assertSuperAdmin(request);

    const parsed = parseInviteMunicipalAdminInput(request.data);
    if (!parsed) {
      throw new HttpsError('invalid-argument', 'Inbjudan kunde inte skickas.');
    }

    await assertRateLimit({
      docPath: `security/inviteMunicipalAdmin/attempts/${superAdminUid}`,
      cooldownMs: INVITE_MUNICIPAL_ADMIN_SUPERADMIN_COOLDOWN_MS,
    });
    await assertRateLimit({
      docPath: `security/inviteMunicipalAdmin/email/${encodeURIComponent(parsed.email)}`,
      cooldownMs: INVITE_ORGANIZER_ADMIN_EMAIL_COOLDOWN_MS,
    });

    const db = getFirestore();
    const municipalityRef = db.collection(COLLECTIONS.organizations).doc(parsed.municipalityId);
    const municipalitySnapshot = await municipalityRef.get();

    assertMunicipalityOrganizationForInvite(
      municipalitySnapshot.exists,
      municipalitySnapshot.data() as Record<string, unknown> | undefined,
      parsed.municipalityId,
      municipalitySnapshot.id,
    );

    const municipalityName =
      readOrganizationNameFromDocument(municipalitySnapshot.data()) ?? parsed.municipalityId;

    const authUser = await resolveOrCreateAuthUser({
      email: parsed.email,
      displayName: parsed.displayName,
    });

    const adminSnapshot = await db.collection(COLLECTIONS.admins).doc(authUser.uid).get();
    const adminState = readExistingMunicipalAdminSnapshot(
      adminSnapshot.exists,
      adminSnapshot.data() as Record<string, unknown> | undefined,
    );
    const decision = resolveInviteMunicipalAdminDecision(adminState, parsed.municipalityId);

    if (decision.kind === 'rejected') {
      throw inviteMunicipalAdminRejectedError();
    }

    if (decision.writeAdminDocument) {
      const adminFields = buildMunicipalAdminDocumentFields({
        municipalityId: parsed.municipalityId,
        email: parsed.email,
        displayName: parsed.displayName,
      });

      await db
        .collection(COLLECTIONS.admins)
        .doc(authUser.uid)
        .set({
          ...adminFields,
          updatedAt: FieldValue.serverTimestamp(),
        });
    }

    const passwordResetLink = await getAuth().generatePasswordResetLink(
      parsed.email,
      buildOrganizerAdminPasswordResetActionCodeSettings(),
    );

    await sendOrganizerAdminInviteEmail({
      apiKey: RESEND_API_KEY.value(),
      to: parsed.email,
      organizationName: municipalityName,
      passwordResetLink,
    });

    return {
      ok: true,
      uid: authUser.uid,
      municipalityId: parsed.municipalityId,
      alreadyAdmin: decision.kind === 'already_in_municipality',
    };
  },
);