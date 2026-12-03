/** Tenant kind for organizations collection. */
export const ORGANIZATION_TYPES = ['municipality', 'association'] as const;

export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

export const DEFAULT_ORGANIZATION_TYPE: OrganizationType = 'association';

/** Keys org admins may change via saveOrganizationToFirestore (must match Firestore rules). */
export const ORGANIZATION_PROFILE_UPDATE_KEYS = [
  'id',
  'name',
  'slug',
  'description',
  'logoUrl',
  'website',
  'membershipUrl',
  'email',
  'phone',
  'city',
  'updatedAt',
] as const;

export function isOrganizationType(value: unknown): value is OrganizationType {
  return typeof value === 'string' && ORGANIZATION_TYPES.includes(value as OrganizationType);
}

export function normalizeOrganizationType(value: unknown): OrganizationType {
  return isOrganizationType(value) ? value : DEFAULT_ORGANIZATION_TYPE;
}