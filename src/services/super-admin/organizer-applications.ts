import { collection, doc, getDoc, getDocs } from 'firebase/firestore';

import {
  ORGANIZER_APPLICATION_STATUS,
  type OrganizerApplicationStatus,
} from '@/constants/organizer-application';
import { FIRESTORE_COLLECTIONS } from '@/firebase/collections';
import { getFirestoreDb } from '@/firebase/config';

export type SuperAdminOrganizerApplication = {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  description: string;
  status: OrganizerApplicationStatus | string;
  municipalityId?: string;
  organizationId?: string;
};

function mapDocument(id: string, data: Record<string, unknown>): SuperAdminOrganizerApplication | null {
  const email = typeof data.email === 'string' ? data.email.trim() : '';
  if (!email) {
    return null;
  }

  return {
    id,
    name: typeof data.name === 'string' ? data.name.trim() : '',
    email,
    phone: typeof data.phone === 'string' ? data.phone.trim() : '',
    organization: typeof data.organization === 'string' ? data.organization.trim() : '',
    description: typeof data.description === 'string' ? data.description : '',
    status: typeof data.status === 'string' ? data.status : ORGANIZER_APPLICATION_STATUS.new,
    municipalityId:
      typeof data.municipalityId === 'string' ? data.municipalityId.trim() : undefined,
    organizationId:
      typeof data.organizationId === 'string' ? data.organizationId.trim() : undefined,
  };
}

export async function listSuperAdminOrganizerApplications(): Promise<SuperAdminOrganizerApplication[]> {
  const db = await getFirestoreDb();
  if (!db) {
    return [];
  }

  const snapshot = await getDocs(collection(db, FIRESTORE_COLLECTIONS.organizerApplications));

  return snapshot.docs
    .map((document) => mapDocument(document.id, document.data()))
  .filter((item): item is SuperAdminOrganizerApplication => item !== null)
    .sort((a, b) => a.organization.localeCompare(b.organization, 'sv'));
}

export async function fetchSuperAdminOrganizerApplication(
  applicationId: string,
): Promise<SuperAdminOrganizerApplication | null> {
  const trimmedId = applicationId.trim();
  if (!trimmedId) {
    return null;
  }

  const db = await getFirestoreDb();
  if (!db) {
    return null;
  }

  const snapshot = await getDoc(doc(db, FIRESTORE_COLLECTIONS.organizerApplications, trimmedId));
  if (!snapshot.exists()) {
    return null;
  }

  return mapDocument(snapshot.id, snapshot.data());
}