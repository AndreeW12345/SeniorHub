import type { Firestore } from 'firebase-admin/firestore';

import { COLLECTIONS } from '../notifications/types';
import { organizationDocumentIsMunicipality } from '../utils/organization-tenancy';

function readStringField(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export type MunicipalityOrganizationScope = {
  municipalityId: string;
  municipalityName: string;
  associationIds: string[];
  scopedOrganizationIds: Set<string>;
};

/** Resolves municipality name and association org ids linked to the municipality tenant. */
export async function resolveMunicipalityOrganizationScope(
  db: Firestore,
  municipalityId: string,
): Promise<MunicipalityOrganizationScope> {
  const trimmedMunicipalityId = municipalityId.trim();
  const organizationsSnapshot = await db.collection(COLLECTIONS.organizations).get();

  const associationIds: string[] = [];
  let municipalityName = trimmedMunicipalityId;

  for (const document of organizationsSnapshot.docs) {
    const data = document.data() as Record<string, unknown>;

    if (document.id === trimmedMunicipalityId && organizationDocumentIsMunicipality(data)) {
      municipalityName = readStringField(data, 'name') ?? document.id;
      continue;
    }

    const linkedMunicipalityId = readStringField(data, 'municipalityId');
    if (linkedMunicipalityId === trimmedMunicipalityId) {
      associationIds.push(document.id);
    }
  }

  return {
    municipalityId: trimmedMunicipalityId,
    municipalityName,
    associationIds,
    scopedOrganizationIds: new Set([trimmedMunicipalityId, ...associationIds]),
  };
}