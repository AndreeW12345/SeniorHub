import type { Organization } from '@/constants/organizations';
import { fetchOrganizationsFromFirestore } from '@/services/organizations/fetch-organizations';

/** Lists tenant organizations with type municipality (public read). */
export async function fetchMunicipalityOrganizations(): Promise<Organization[]> {
  const organizations = await fetchOrganizationsFromFirestore({ source: 'server' });
  return organizations.filter((organization) => organization.type === 'municipality');
}