export const MUNICIPALITY_STATISTICS_PRESETS = ['30d', '90d', '12m', 'custom'] as const;
export type MunicipalityStatisticsPreset = (typeof MUNICIPALITY_STATISTICS_PRESETS)[number];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ParsedMunicipalityStatisticsInput = {
  preset: MunicipalityStatisticsPreset;
  startDate: string;
  endDate: string;
};

function parseIsoDate(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!ISO_DATE_PATTERN.test(trimmed)) {
    return null;
  }

  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return trimmed;
}

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatReferenceIso(reference: Date): string {
  return reference.toISOString().slice(0, 10);
}

/** Parses callable input. Client municipalityId is ignored at call sites after auth scope is resolved. */
export function parseMunicipalityStatisticsInput(
  data: unknown,
  reference: Date = new Date(),
): ParsedMunicipalityStatisticsInput | null {
  if (data == null || typeof data !== 'object') {
    return null;
  }

  const record = data as Record<string, unknown>;
  const presetRaw = typeof record.preset === 'string' ? record.preset.trim() : '';
  if (!MUNICIPALITY_STATISTICS_PRESETS.includes(presetRaw as MunicipalityStatisticsPreset)) {
    return null;
  }

  const preset = presetRaw as MunicipalityStatisticsPreset;
  const endDate = formatReferenceIso(reference);

  if (preset === 'custom') {
    const startDate = parseIsoDate(record.startDate);
    const customEndDate = parseIsoDate(record.endDate);
    if (!startDate || !customEndDate) {
      return null;
    }

    if (startDate > customEndDate) {
      return null;
    }

    return { preset, startDate, endDate: customEndDate };
  }

  const startDate =
    preset === '30d'
      ? addDaysIso(endDate, -29)
      : preset === '90d'
        ? addDaysIso(endDate, -89)
        : addDaysIso(endDate, -364);

  return { preset, startDate, endDate };
}