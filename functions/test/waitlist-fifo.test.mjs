import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  compareWaitlistFifo,
  readRegisteredAtMillis,
  sortWaitlistDocs,
  WAITLIST_INVALID_REGISTERED_AT_MS,
} from '../lib/utils/waitlist-fifo.js';

function doc(id, registeredAt) {
  return {
    id,
    data: () => ({ registeredAt }),
  };
}

describe('waitlist FIFO ordering', () => {
  it('sorts by registeredAt ascending', () => {
    const a = new Date('2026-01-01T10:00:00Z');
    const b = new Date('2026-01-01T11:00:00Z');
    const ordered = sortWaitlistDocs([doc('user-b', b), doc('user-a', a)]);

    assert.deepEqual(
      ordered.map((entry) => entry.id),
      ['user-a', 'user-b'],
    );
  });

  it('uses document id as tie-break when registeredAt is equal', () => {
    const same = new Date('2026-01-01T10:00:00Z');
    const ordered = sortWaitlistDocs([
      doc('user-z', same),
      doc('user-a', same),
      doc('user-m', same),
    ]);

    assert.deepEqual(
      ordered.map((entry) => entry.id),
      ['user-a', 'user-m', 'user-z'],
    );
  });

  it('places invalid registeredAt values last, with id tie-break among them', () => {
    const valid = new Date('2026-01-01T10:00:00Z');
    const ordered = sortWaitlistDocs([
      doc('user-b', undefined),
      doc('user-a', valid),
      doc('user-c', undefined),
    ]);

    assert.deepEqual(
      ordered.map((entry) => entry.id),
      ['user-a', 'user-b', 'user-c'],
    );
    assert.equal(readRegisteredAtMillis(undefined), WAITLIST_INVALID_REGISTERED_AT_MS);
    assert.equal(compareWaitlistFifo(doc('x', valid), doc('y', undefined)), -1);
  });
});