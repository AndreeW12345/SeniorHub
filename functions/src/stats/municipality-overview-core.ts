import type { Firestore } from 'firebase-admin/firestore';

import { COLLECTIONS } from '../notifications/types';
import { organizationDocumentIsMunicipality } from '../utils/organization-tenancy';

export type MunicipalityAssociationSummary = {
  organizationId: string;
  name: string;
  activeActivities: number;
  registeredParticipants: number;
};

export type MunicipalityOverview = {
  municipalityId: string;
  municipalityName: string;
  associationCount: number;
  activeActivities: number;
  registeredParticipants: number;
  waitlistCount: number;
  associations: MunicipalityAssociationSummary[];
};

function readStringField(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function isActivityActive(date: string | null, reference: Date): boolean {
  if (!date) {
    return false;
  }

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  const ref = new Date(reference);
  ref.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);
  return parsed.getTime() >= ref.getTime();
}

export async function buildMunicipalityOverview(
  db: Firestore,
  municipalityId: string,
  reference: Date = new Date(),
): Promise<MunicipalityOverview> {
  const trimmedMunicipalityId = municipalityId.trim();
  const organizationsSnapshot = await db.collection(COLLECTIONS.organizations).get();

  const associationIds: string[] = [];
  const associationNames = new Map<string, string>();
  let municipalityName = trimmedMunicipalityId;

  for (const document of organizationsSnapshot.docs) {
    const data = document.data() as Record<string, unknown>;
    const name = readStringField(data, 'name') ?? document.id;

    if (document.id === trimmedMunicipalityId && organizationDocumentIsMunicipality(data)) {
      municipalityName = name;
      continue;
    }

    const linkedMunicipalityId = readStringField(data, 'municipalityId');
    if (linkedMunicipalityId === trimmedMunicipalityId) {
      associationIds.push(document.id);
      associationNames.set(document.id, name);
    }
  }

  const scopedOrganizationIds = new Set([trimmedMunicipalityId, ...associationIds]);
  const perOrgActive = new Map<string, number>();
  const perOrgRegistered = new Map<string, number>();

  for (const organizationId of scopedOrganizationIds) {
    perOrgActive.set(organizationId, 0);
    perOrgRegistered.set(organizationId, 0);
  }

  let activeActivities = 0;
  let registeredParticipants = 0;
  let waitlistCount = 0;

  const activitiesSnapshot = await db.collection(COLLECTIONS.activities).get();

  for (const activityDocument of activitiesSnapshot.docs) {
    const data = activityDocument.data() as Record<string, unknown>;
    const organizationId = readStringField(data, 'organizationId');

    if (!organizationId || !scopedOrganizationIds.has(organizationId)) {
      continue;
    }

    if (isActivityActive(readStringField(data, 'date'), reference)) {
      activeActivities += 1;
      perOrgActive.set(organizationId, (perOrgActive.get(organizationId) ?? 0) + 1);
    }

    const registrationsSnapshot = await activityDocument.ref
      .collection(COLLECTIONS.registrations)
      .get();

    for (const registration of registrationsSnapshot.docs) {
      const status = registration.data().status;
      if (status === 'registered') {
        registeredParticipants += 1;
        perOrgRegistered.set(organizationId, (perOrgRegistered.get(organizationId) ?? 0) + 1);
      }
      if (status === 'waitlist') {
        waitlistCount += 1;
      }
    }
  }

  const associations: MunicipalityAssociationSummary[] = associationIds
    .map((organizationId) => ({
      organizationId,
      name: associationNames.get(organizationId) ?? organizationId,
      activeActivities: perOrgActive.get(organizationId) ?? 0,
      registeredParticipants: perOrgRegistered.get(organizationId) ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'sv'));

  return {
    municipalityId: trimmedMunicipalityId,
    municipalityName,
    associationCount: associationIds.length,
    activeActivities,
    registeredParticipants,
    waitlistCount,
    associations,
  };
}