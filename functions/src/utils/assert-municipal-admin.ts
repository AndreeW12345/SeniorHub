import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';

import { COLLECTIONS } from '../notifications/types';
import {
  assertMunicipalAdminDocument,
  assertMunicipalityOrganizationDocument,
  readMunicipalityIdFromAdminData,
} from './municipal-admin-policy';
import { requireAuthenticatedUid } from './super-admin-policy';

export type MunicipalAdminContext = {
  uid: string;
  municipalityId: string;
};

/** Ensures resolved municipality scope matches the validated admin tenant (exported for tests). */
export function assertMunicipalAdminScopeConsistent(
  resolvedMunicipalityId: string | null,
  expectedMunicipalityId: string,
): void {
  if (!resolvedMunicipalityId || resolvedMunicipalityId !== expectedMunicipalityId) {
    throw new HttpsError(
      'failed-precondition',
      'Kommunadminkontot saknar giltig kommunkoppling.',
    );
  }
}

/**
 * Verifies admins/{uid} is a municipal admin and the linked organization is type municipality.
 */
export async function assertMunicipalAdmin(
  request: CallableRequest<unknown>,
): Promise<MunicipalAdminContext> {
  const uid = requireAuthenticatedUid(request.auth);
  const db = getFirestore();

  const adminSnapshot = await db.collection(COLLECTIONS.admins).doc(uid).get();
  const municipalityId = assertMunicipalAdminDocument(
    adminSnapshot.exists,
    adminSnapshot.data() as Record<string, unknown> | undefined,
  );

  const organizationSnapshot = await db
    .collection(COLLECTIONS.organizations)
    .doc(municipalityId)
    .get();

  assertMunicipalityOrganizationDocument(
    organizationSnapshot.exists,
    organizationSnapshot.data() as Record<string, unknown> | undefined,
    municipalityId,
    organizationSnapshot.id,
  );

  const resolvedId = readMunicipalityIdFromAdminData(
    adminSnapshot.data() as Record<string, unknown> | undefined,
  );
  assertMunicipalAdminScopeConsistent(resolvedId, municipalityId);

  return { uid, municipalityId };
}