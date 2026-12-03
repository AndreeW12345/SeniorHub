/**
 * Optional backfill: set type=association on organizations missing `type`.
 * Usage: node scripts/backfill-organization-tenancy.mjs [--dry-run]
 * Requires GOOGLE_APPLICATION_CREDENTIALS or emulator.
 */
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { 'dry-run': { type: 'boolean', default: true } },
});

const dryRun = values['dry-run'] !== false;

console.info(`[backfill-organization-tenancy] dry-run=${dryRun}`);
console.info(
  'Not executed automatically. Import firebase-admin and iterate organizations when credentials are configured.',
);