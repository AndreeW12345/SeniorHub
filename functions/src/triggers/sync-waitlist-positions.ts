import { randomUUID } from 'node:crypto';

import {
  FieldValue,
  getFirestore,
  Timestamp,
  type DocumentReference,
  type Firestore,
} from 'firebase-admin/firestore';

import { COLLECTIONS } from '../notifications/types';
import { sortWaitlistDocs } from '../utils/waitlist-fifo';

/** Safety margin under Firestore's 500 document-operation limit per transaction. */
export const WAITLIST_SYNC_MAX_DOCS = 200;

const WAITLIST_SYNC_LOCK_PATH = 'waitlistPositionSync';
const WAITLIST_SYNC_SYSTEM_COLLECTION = 'system';
const ACTIVE_LEASE_MS = 90_000;

export class WaitlistSyncLockedError extends Error {
  constructor(activityId: string) {
    super(`Waitlist position sync lock active for activity ${activityId}`);
    this.name = 'WaitlistSyncLockedError';
  }
}

export class WaitlistSyncTooLargeError extends Error {
  constructor(activityId: string, size: number) {
    super(
      `Waitlist size ${size} exceeds Spår A limit (${WAITLIST_SYNC_MAX_DOCS}) for activity ${activityId}`,
    );
    this.name = 'WaitlistSyncTooLargeError';
  }
}

function getLockRef(db: Firestore, activityId: string): DocumentReference {
  return db
    .collection(COLLECTIONS.activities)
    .doc(activityId)
    .collection(WAITLIST_SYNC_SYSTEM_COLLECTION)
    .doc(WAITLIST_SYNC_LOCK_PATH);
}

function isActiveLock(data: FirebaseFirestore.DocumentData | undefined, nowMs: number): boolean {
  if (!data) {
    return false;
  }

  const token = data.lockToken;
  if (typeof token !== 'string' || !token.trim()) {
    return false;
  }

  const lockedUntil = data.lockedUntil;
  if (lockedUntil && typeof lockedUntil === 'object' && 'toMillis' in lockedUntil) {
    const untilMs = (lockedUntil as Timestamp).toMillis();
    return Number.isFinite(untilMs) && untilMs > nowMs;
  }

  return false;
}

function readCurrentWaitlistPosition(
  data: FirebaseFirestore.DocumentData | undefined,
): number | undefined {
  const value = data?.waitlistPosition;
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    return Math.floor(value);
  }

  return undefined;
}

/**
 * Atomically assigns 1-based waitlistPosition for every waitlist registration on an activity.
 * Lock acquisition, waitlist read, position writes, and lock release occur in one transaction
 * with all reads before any writes.
 */
export async function syncWaitlistPositions(activityId: string): Promise<void> {
  const trimmedActivityId = activityId.trim();
  if (!trimmedActivityId) {
    return;
  }

  const db = getFirestore();
  const lockRef = getLockRef(db, trimmedActivityId);
  const registrationsRef = db
    .collection(COLLECTIONS.activities)
    .doc(trimmedActivityId)
    .collection(COLLECTIONS.registrations);
  const waitlistQuery = registrationsRef.where('status', '==', 'waitlist');
  const lockToken = randomUUID();
  const nowMs = Date.now();

  await db.runTransaction(async (transaction) => {
  // —— Reads (must complete before any set/update) ——
    const lockSnap = await transaction.get(lockRef);
    const waitlistSnap = await transaction.get(waitlistQuery);

    if (isActiveLock(lockSnap.data(), nowMs)) {
      throw new WaitlistSyncLockedError(trimmedActivityId);
    }

    if (waitlistSnap.size > WAITLIST_SYNC_MAX_DOCS) {
      throw new WaitlistSyncTooLargeError(trimmedActivityId, waitlistSnap.size);
    }

    const ordered = sortWaitlistDocs(waitlistSnap.docs);
    const positionUpdates: Array<{ ref: DocumentReference; position: number }> =
      [];

    for (let index = 0; index < ordered.length; index += 1) {
      const doc = ordered[index];
      const position = index + 1;
      const current = readCurrentWaitlistPosition(doc.data());

      if (current !== position) {
        positionUpdates.push({ ref: doc.ref, position });
      }
    }

    // —— Writes ——
    transaction.set(
      lockRef,
      {
        lockToken,
        lockedUntil: Timestamp.fromMillis(nowMs + ACTIVE_LEASE_MS),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    for (const { ref, position } of positionUpdates) {
      transaction.update(ref, { waitlistPosition: position });
    }

    transaction.set(
      lockRef,
      {
        lockedUntil: Timestamp.fromMillis(0),
        lockToken: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  });
}