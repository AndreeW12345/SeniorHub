import { createOrganizerSlug } from './create-organizer-slug';
import {
  normalizeOrganizationType,
  resolveParsedMunicipalityId,
  type OrganizationType,
} from './organization-tenancy';
import { readBoundedString } from './input-validation';

export const MIN_ORGANIZATION_ID_LENGTH = 2;
export const MAX_ORGANIZATION_ID_LENGTH = 64;
export const MAX_ORGANIZATION_NAME_LENGTH = 200;

/** Tenant ids reserved for platform use — cannot be created via onboarding. */
export const RESERVED_ORGANIZATION_IDS = new Set(['seniorhub']);

const ORGANIZATION_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeOrganizationId(value: unknown): string | null {
  const raw = readBoundedString(value, MAX_ORGANIZATION_ID_LENGTH);
  if (!raw) {
    return null;
  }

  const normalized = raw.toLowerCase();
  if (
    normalized.length < MIN_ORGANIZATION_ID_LENGTH ||
    !ORGANIZATION_ID_PATTERN.test(normalized)
  ) {
    return null;
  }

  if (RESERVED_ORGANIZATION_IDS.has(normalized)) {
    return null;
  }

  return normalized;
}

export function readOrganizationName(value: unknown): string | null {
  return readBoundedString(value, MAX_ORGANIZATION_NAME_LENGTH);
}

export type CreateOrganizationInput = {
  organizationId: string;
  name: string;
  type: OrganizationType;
  municipalityId: string | null;
};

/** Parses callable input; ignores unknown fields (including role). */
export function parseCreateOrganizationInput(data: unknown): CreateOrganizationInput | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }

  const record = data as Record<string, unknown>;
  const organizationId = normalizeOrganizationId(record.organizationId);
  const name = readOrganizationName(record.name);
  const type = normalizeOrganizationType(record.type);

  if (!organizationId || !name) {
    return null;
  }

  const municipalityId = resolveParsedMunicipalityId(type, record.municipalityId);

  if (type === 'municipality' && record.municipalityId != null) {
    const rawId = normalizeOrganizationId(record.municipalityId);
    if (rawId) {
      return null;
    }
  }

  if (
    type === 'association' &&
    record.municipalityId != null &&
    typeof record.municipalityId === 'string' &&
    record.municipalityId.trim().length > 0 &&
    !municipalityId
  ) {
    return null;
  }

  if (type === 'municipality' && municipalityId) {
    return null;
  }

  return { organizationId, name, type, municipalityId };
}

export function buildNewOrganizationFields(input: CreateOrganizationInput): Record<string, unknown> {
  const fields: Record<string, unknown> = {
    id: input.organizationId,
    name: input.name,
    slug: createOrganizerSlug(input.name),
    type: input.type,
  };

  if (input.type === 'association' && input.municipalityId) {
    fields.municipalityId = input.municipalityId;
  }

  return fields;
}
