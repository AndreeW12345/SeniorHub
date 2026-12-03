# Municipal tenancy (organizations)

## Firestore fields

`organizations/{organizationId}`:

| Field | Values | Notes |
|-------|--------|--------|
| `type` | `municipality` \| `association` | Missing → read as `association` |
| `municipalityId` | org id | Only on `association`; parent must be `type: municipality` |

Kommun-organisationer ska **inte** ha `municipalityId`.

## Who can write tenancy fields

| Action | Allowed |
|--------|---------|
| Superadmin callable `createOrganization` | Yes (`type`, optional `municipalityId`) |
| Superadmin client update (Firestore rules) | Yes |
| Org-admin profile save | **No** — rules block `type` / `municipalityId` |
| Backfill script (Admin SDK) | Yes (controlled ops) |

## Org-admin profile keys

See `ORGANIZATION_PROFILE_UPDATE_KEYS` in `src/constants/organization-tenancy.ts` (mirrored in `firestore.rules`).

## Backfill

Optional: `scripts/backfill-organization-tenancy.mjs --dry-run` — does not remove data; only adds `type: association` when missing.