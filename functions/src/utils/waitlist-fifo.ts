/** Invalid or missing registeredAt sorts last in the waitlist (before tie-break by doc id). */
export const WAITLIST_INVALID_REGISTERED_AT_MS = Number.POSITIVE_INFINITY;

export function readRegisteredAtMillis(data: FirebaseFirestore.DocumentData | undefined): number {
  const value = data?.registeredAt;
  if (value && typeof value === 'object' && 'toDate' in value) {
    const date = (value as FirebaseFirestore.Timestamp).toDate();
    const ms = date.getTime();
    return Number.isFinite(ms) ? ms : WAITLIST_INVALID_REGISTERED_AT_MS;
  }

  return WAITLIST_INVALID_REGISTERED_AT_MS;
}

type WaitlistFifoDoc = {
  id: string;
  data: () => FirebaseFirestore.DocumentData;
};

/**
 * Deterministic FIFO: registeredAt ascending, then document id (registration uid).
 */
export function compareWaitlistFifo(a: WaitlistFifoDoc, b: WaitlistFifoDoc): number {
  const aMs = readRegisteredAtMillis(a.data());
  const bMs = readRegisteredAtMillis(b.data());

  if (aMs !== bMs) {
    return aMs - bMs;
  }

  return a.id.localeCompare(b.id);
}

export function sortWaitlistDocs<T extends WaitlistFifoDoc>(docs: T[]): T[] {
  return [...docs].sort(compareWaitlistFifo);
}