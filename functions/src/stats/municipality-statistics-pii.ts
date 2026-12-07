const FORBIDDEN_RESPONSE_KEYS = new Set([
  'uid',
  'userId',
  'email',
  'phone',
  'name',
  'displayName',
  'photoURL',
  'applicantUid',
  'participants',
]);

const EMAIL_VALUE_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function visitValue(value: unknown, path: string, violations: string[]): void {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') {
    return;
  }

  if (typeof value === 'string') {
    if (EMAIL_VALUE_PATTERN.test(value.trim())) {
      violations.push(`${path}: suspicious scalar`);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => visitValue(item, `${path}[${index}]`, violations));
    return;
  }

  if (typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_RESPONSE_KEYS.has(key)) {
        violations.push(`${path}.${key}`);
      }
      visitValue(nested, `${path}.${key}`, violations);
    }
  }
}

/** Ensures aggregated statistics payloads never include participant-level fields. */
export function assertMunicipalityStatisticsResponseHasNoPii(payload: unknown): void {
  const violations: string[] = [];
  visitValue(payload, 'root', violations);
  if (violations.length > 0) {
    throw new Error(`Municipality statistics response contains forbidden fields: ${violations.join(', ')}`);
  }
}