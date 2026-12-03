import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';

import type { AdminAccount } from '@/constants/admin-account';
import {
  ORGANIZER_APPLICATION_STATUS,
  type OrganizerApplicationStatus,
} from '@/constants/organizer-application';
import { FIRESTORE_COLLECTIONS } from '@/firebase/collections';
import { getFirestoreDb } from '@/firebase/config';
import { readMunicipalScopeId } from '@/utils/municipal-admin-access';

export type MunicipalOrganizerApplication = {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  description: string;
  status: OrganizerApplicationStatus | string;
  municipalityId?: string;
  createdAt: Date | null;
};

function mapApplicationDocument(
  id: string,
  data: Record<string, unknown>,
): MunicipalOrganizerApplication | null {
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const email = typeof data.email === 'string' ? data.email.trim() : '';
  if (!name || !email) {
    return null;
  }

  const createdAtValue = data.createdAt as Timestamp | undefined;
  const createdAt =
    createdAtValue && typeof createdAtValue.toDate === 'function'
      ? createdAtValue.toDate()
      : null;

  return {
    id,
    name,
    email,
    phone: typeof data.phone === 'string' ? data.phone.trim() : '',
    organization: typeof data.organization === 'string' ? data.organization.trim() : '',
    description: typeof data.description === 'string' ? data.description : '',
    status: typeof data.status === 'string' ? data.status : ORGANIZER_APPLICATION_STATUS.new,
    municipalityId:
      typeof data.municipalityId === 'string' ? data.municipalityId.trim() : undefined,
    createdAt,
  };
}

export async function listMunicipalOrganizerApplications(
  account: AdminAccount,
): Promise<MunicipalOrganizerApplication[]> {
  const scopeId = readMunicipalScopeId(account);
  if (!scopeId) {
    return [];
  }

  const db = await getFirestoreDb();
  if (!db) {
    return [];
  }

  const applicationsQuery = query(
    collection(db, FIRESTORE_COLLECTIONS.organizerApplications),
    where('municipalityId', '==', scopeId),
  );

  const snapshot = await getDocs(applicationsQuery);
  const items: MunicipalOrganizerApplication[] = [];

  for (const document of snapshot.docs) {
    const mapped = mapApplicationDocument(document.id, document.data());
    if (mapped) {
      items.push(mapped);
    }
  }

  return items.sort((a, b) => {
    const aTime = a.createdAt?.getTime() ?? 0;
    const bTime = b.createdAt?.getTime() ?? 0;
    return bTime - aTime;
  });
}

export type ReviewOrganizerApplicationResult = { ok: true } | { ok: false; errorMessage: string };

export async function reviewMunicipalOrganizerApplication(params: {
  account: AdminAccount;
  applicationId: string;
  status: OrganizerApplicationStatus | string;
  rejectionReason?: string;
}): Promise<ReviewOrganizerApplicationResult> {
  const scopeId = readMunicipalScopeId(params.account);
  const trimmedId = params.applicationId.trim();

  if (!scopeId || !trimmedId) {
    return { ok: false, errorMessage: 'Ogiltig ansökan eller behörighet.' };
  }

  const db = await getFirestoreDb();
  if (!db) {
    return { ok: false, errorMessage: 'Firestore kunde inte initieras.' };
  }

  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.organizerApplications, trimmedId), {
      status: params.status,
      reviewedAt: serverTimestamp(),
      reviewedByAdminUid: params.account.uid,
      ...(params.rejectionReason?.trim()
        ? { rejectionReason: params.rejectionReason.trim() }
        : {}),
    });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      errorMessage: error instanceof Error ? error.message : 'Kunde inte uppdatera ansökan.',
    };
  }
}