import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseMunicipalityStatisticsInput } from '../lib/utils/municipality-statistics-validation.js';

describe('parseMunicipalityStatisticsInput', () => {
  const reference = new Date('2026-03-15T12:00:00.000Z');

  it('parses 30d preset', () => {
    const parsed = parseMunicipalityStatisticsInput({ preset: '30d' }, reference);
    assert.ok(parsed);
    assert.equal(parsed.preset, '30d');
    assert.equal(parsed.endDate, '2026-03-15');
    assert.equal(parsed.startDate, '2026-02-14');
  });

  it('parses custom ISO range', () => {
    const parsed = parseMunicipalityStatisticsInput(
      { preset: 'custom', startDate: '2026-01-01', endDate: '2026-01-31' },
      reference,
    );
    assert.ok(parsed);
    assert.equal(parsed.startDate, '2026-01-01');
    assert.equal(parsed.endDate, '2026-01-31');
  });

  it('rejects invalid custom range', () => {
  assert.equal(
      parseMunicipalityStatisticsInput(
        { preset: 'custom', startDate: '2026-02-01', endDate: '2026-01-01' },
        reference,
      ),
      null,
    );
  });

  it('rejects unknown preset', () => {
    assert.equal(parseMunicipalityStatisticsInput({ preset: '7d' }, reference), null);
  });
});