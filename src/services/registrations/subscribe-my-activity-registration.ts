import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';

import {
  normalizeRegistrationStatus,
  type RegistrationStatus,
} from '@/constants/registrations';
import { FIRESTORE_COLLECTIONS } from '@/firebase/collections';
import { getFirestoreDb, isFirebaseConfigured } from '@/firebase/config';

/** Active registration status for the signed-in user, or null when not booked. */
export type MyActivityRegistrationStatus = RegistrationStatus | null;

export type MyActivityRegistrationSnapshot = {
  status: MyActivityRegistrationStatus;
  /** Server-assigned queue index; only set when status is waitlist and value is valid. */
  waitlistPosition: number | null;
};

const EMPTY_REGISTRATION_SNAPSHOT: MyActivityRegistrationSnapshot = {
  status: null,
  waitlistPosition: null,
};

function readWaitlistPosition(
  data: Record<string, unknown>,
  status: MyActivityRegistrationStatus,
): number | null {
  if (status !== 'waitlist') {
    return null;
  }

  const raw = data.waitlistPosition;
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1) {
    return raw;
  }

  return null;
}

function readMyActivityRegistration(
  data: Record<string, unknown> | undefined,
): MyActivityRegistrationSnapshot {
  if (!data) {
    return EMPTY_REGISTRATION_SNAPSHOT;
  }

  const normalized = normalizeRegistrationStatus(data.status);
  const status: MyActivityRegistrationStatus =
    normalized === 'cancelled' ? null : normalized;
  const waitlistPosition = readWaitlistPosition(data, status);

  return { status, waitlistPosition };
}

/**
 * Live subscription to activities/{activityId}/registrations/{uid}.
 * Returns null when the document is missing or cancelled.
 */
export function subscribeMyActivityRegistration(
  activityId: string,
  uid: string,
  onUpdate: (snapshot: MyActivityRegistrationSnapshot) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const trimmedActivityId = activityId.trim();
  const trimmedUid = uid.trim();

  if (!trimmedActivityId || !trimmedUid || !isFirebaseConfigured()) {
    onUpdate(EMPTY_REGISTRATION_SNAPSHOT);
    return () => undefined;
  }

  let activeUnsub: Unsubscribe | null = null;
  let cancelled = false;

  void getFirestoreDb()
    .then((db) => {
      if (cancelled) {
        return;
      }

      if (!db) {
        onUpdate(EMPTY_REGISTRATION_SNAPSHOT);
        return;
      }

      activeUnsub = onSnapshot(
        doc(
          db,
          FIRESTORE_COLLECTIONS.activities,
          trimmedActivityId,
          FIRESTORE_COLLECTIONS.registrations,
          trimmedUid,
        ),
        (snapshot) => {
          onUpdate(readMyActivityRegistration(snapshot.data()));
        },
        (error) => {
          console.warn('[SeniorHub] Kunde inte lyssna på egen anmälan:', error);
          onError?.(error);
          onUpdate(EMPTY_REGISTRATION_SNAPSHOT);
        },
      );
    })
    .catch((error) => {
      if (cancelled) {
        return;
      }

      onError?.(error instanceof Error ? error : new Error(String(error)));
      onUpdate(EMPTY_REGISTRATION_SNAPSHOT);
    });

  return () => {
    cancelled = true;
    activeUnsub?.();
  };
}
