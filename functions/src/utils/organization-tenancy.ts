import { normalizeOrganizationId } from './organization-validation';

export const ORGANIZATION_TYPES = ['municipality', 'association'] as const;

export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

export const DEFAULT_ORGANIZATION_TYPE: OrganizationType = 'association';

export function isOrganizationType(value: unknown): value is OrganizationType {
  return typeof value === 'string' && ORGANIZATION_TYPES.includes(value as OrganizationType);
}

export function normalizeOrganizationType(value: unknown): OrganizationType {
  return isOrganizationType(value) ? value : DEFAULT_ORGANIZATION_TYPE;
}

export function readOrganizationTypeFromDocument(
  data: Record<string, unknown> | undefined,
): OrganizationType {
  return normalizeOrganizationType(data?.type);
}

export function organizationDocumentIsMunicipality(
  data: Record<string, unknown> | undefined,
): boolean {
  return readOrganizationTypeFromDocument(data) === 'municipality';
}

/**
 * True when an association may be linked to municipalityId (parent doc exists and is a municipality).
 */
export function validateMunicipalityParentForAssociation(
  parentExists: boolean,
  parentData: Record<string, unknown> | undefined,
): boolean {
  if (!parentExists) {
    return false;
  }

  return organizationDocumentIsMunicipality(parentData);
}

export function resolveParsedMunicipalityId(
  type: OrganizationType,
  rawMunicipalityId: unknown,
): string | null {
  if (type !== 'association') {
    return null;
  }

  return normalizeOrganizationId(rawMunicipalityId);
}