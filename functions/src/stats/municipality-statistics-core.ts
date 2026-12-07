import type { Firestore } from 'firebase-admin/firestore';

import { COLLECTIONS } from '../notifications/types';
import type { ParsedMunicipalityStatisticsInput } from '../utils/municipality-statistics-validation';
import { assertMunicipalityStatisticsResponseHasNoPii } from './municipality-statistics-pii';
import { resolveMunicipalityOrganizationScope } from './municipality-scope';

export const MIN_SEGMENT_DISPLAY_COUNT = 5;

const ACTIVITY_CATEGORIES = [
  'Promenad',
  'Fika',
  'Spel',
  'Musik',
  'Träning',
  'Kultur',
  'Frivilligt',
] as const;

type ActivityCategoryLabel = (typeof ACTIVITY_CATEGORIES)[number];

export type MunicipalityStatisticsMonthBucket = {
  month: string;
  publishedActivities: number;
  bookings: number;
  completedParticipations: number;
};

export type MunicipalityStatisticsCategoryBucket = {
  category: ActivityCategoryLabel | 'Övrigt';
  activityCount: number;
  bookingCount: number;
  suppressed: boolean;
};

export type MunicipalityStatistics = {
  municipalityId: string;
  municipalityName: string;
  preset: ParsedMunicipalityStatisticsInput['preset'];
  startDate: string;
  endDate: string;
  previousPeriodStartDate: string;
  previousPeriodEndDate: string;
  totals: {
    publishedActivities: number;
    totalBookings: number;
    completedParticipations: number;
    activeAssociations: number;
  };
  comparison: {
    bookingsPercentChange: number | null;
    participationsPercentChange: number | null;
  };
  monthlySeries: MunicipalityStatisticsMonthBucket[];
  participationSeries: MunicipalityStatisticsMonthBucket[];
  categoryDistribution: MunicipalityStatisticsCategoryBucket[];
  popularActivityTypes: MunicipalityStatisticsCategoryBucket[];
};

function readStringField(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function parseFirestoreDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    const date = (value as { toDate: () => Date }).toDate();
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function isoDateFromDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseIsoDateToUtc(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function addDaysIso(isoDate: string, days: number): string {
  const date = parseIsoDateToUtc(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDateFromDate(date);
}

function isDateWithinInclusiveRange(date: Date | null, startIso: string, endIso: string): boolean {
  if (!date) {
    return false;
  }

  const value = isoDateFromDate(date);
  return value >= startIso && value <= endIso;
}

function isActivityCancelled(data: Record<string, unknown>): boolean {
  const status = readStringField(data, 'status');
  if (status === 'cancelled' || status === 'inställd' || status === 'installd') {
    return true;
  }

  if (data.cancelled === true || data.isCancelled === true) {
    return true;
  }

  return parseFirestoreDate(data.cancelledAt) !== null;
}

function normalizeCategory(value: unknown): ActivityCategoryLabel {
  if (typeof value !== 'string') {
    return 'Frivilligt';
  }

  const trimmed = value.trim();
  const legacyMap: Record<string, ActivityCategoryLabel> = {
    Motion: 'Träning',
  };

  if (legacyMap[trimmed]) {
    return legacyMap[trimmed];
  }

  if ((ACTIVITY_CATEGORIES as readonly string[]).includes(trimmed)) {
    return trimmed as ActivityCategoryLabel;
  }

  return 'Frivilligt';
}

function monthKeyFromIsoDate(isoDate: string): string {
  return isoDate.slice(0, 7);
}

function enumerateMonthsBetween(startIso: string, endIso: string): string[] {
  const months: string[] = [];
  let cursor = monthKeyFromIsoDate(startIso);
  const endMonth = monthKeyFromIsoDate(endIso);

  while (cursor <= endMonth) {
    months.push(cursor);
    const [year, month] = cursor.split('-').map((part) => Number.parseInt(part, 10));
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    cursor = `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
  }

  return months;
}

function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : null;
  }

  return Math.round(((current - previous) / previous) * 100);
}

function buildCategoryBuckets(
  activityCounts: Map<ActivityCategoryLabel, number>,
  bookingCounts: Map<ActivityCategoryLabel, number>,
): MunicipalityStatisticsCategoryBucket[] {
  const buckets: MunicipalityStatisticsCategoryBucket[] = [];

  for (const category of ACTIVITY_CATEGORIES) {
    const activityCount = activityCounts.get(category) ?? 0;
    const bookingCount = bookingCounts.get(category) ?? 0;
    buckets.push({
      category,
      activityCount,
      bookingCount,
      suppressed: activityCount > 0 && activityCount < MIN_SEGMENT_DISPLAY_COUNT,
    });
  }

  return buckets
    .filter((bucket) => bucket.activityCount > 0 || bucket.bookingCount > 0)
    .sort((a, b) => b.bookingCount - a.bookingCount || a.category.localeCompare(b.category, 'sv'));
}

function previousPeriodRange(startIso: string, endIso: string): {
  previousPeriodStartDate: string;
  previousPeriodEndDate: string;
} {
  const start = parseIsoDateToUtc(startIso);
  const end = parseIsoDateToUtc(endIso);
  const dayCount = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  const previousEnd = addDaysIso(startIso, -1);
  const previousStart = addDaysIso(previousEnd, -(dayCount - 1));

  return {
    previousPeriodStartDate: previousStart,
    previousPeriodEndDate: previousEnd,
  };
}

type PeriodAccumulator = {
  publishedActivities: number;
  totalBookings: number;
  completedParticipations: number;
  activeAssociationIds: Set<string>;
  monthlyPublished: Map<string, number>;
  monthlyBookings: Map<string, number>;
  monthlyParticipations: Map<string, number>;
  categoryActivityCounts: Map<ActivityCategoryLabel, number>;
  categoryBookingCounts: Map<ActivityCategoryLabel, number>;
};

function createAccumulator(): PeriodAccumulator {
  return {
    publishedActivities: 0,
    totalBookings: 0,
    completedParticipations: 0,
    activeAssociationIds: new Set<string>(),
    monthlyPublished: new Map<string, number>(),
    monthlyBookings: new Map<string, number>(),
    monthlyParticipations: new Map<string, number>(),
    categoryActivityCounts: new Map<ActivityCategoryLabel, number>(),
    categoryBookingCounts: new Map<ActivityCategoryLabel, number>(),
  };
}

async function accumulateMunicipalityPeriod(
  db: Firestore,
  scopedOrganizationIds: Set<string>,
  associationIds: string[],
  startIso: string,
  endIso: string,
  reference: Date,
): Promise<PeriodAccumulator> {
  const accumulator = createAccumulator();
  const associationIdSet = new Set(associationIds);
  const activitiesSnapshot = await db.collection(COLLECTIONS.activities).get();
  const referenceIso = isoDateFromDate(reference);

  for (const activityDocument of activitiesSnapshot.docs) {
    const data = activityDocument.data() as Record<string, unknown>;
    const organizationId = readStringField(data, 'organizationId');

    if (!organizationId || !scopedOrganizationIds.has(organizationId)) {
      continue;
    }

    if (isActivityCancelled(data)) {
      continue;
    }

    const createdAt = parseFirestoreDate(data.createdAt);
    const activityDate = parseFirestoreDate(readStringField(data, 'date'));
    const category = normalizeCategory(data.category);

    const publishedInRange = isDateWithinInclusiveRange(createdAt, startIso, endIso);
    if (publishedInRange) {
      accumulator.publishedActivities += 1;
      if (associationIdSet.has(organizationId)) {
        accumulator.activeAssociationIds.add(organizationId);
      }

      const month = createdAt ? monthKeyFromIsoDate(isoDateFromDate(createdAt)) : null;
      if (month) {
        accumulator.monthlyPublished.set(month, (accumulator.monthlyPublished.get(month) ?? 0) + 1);
        accumulator.categoryActivityCounts.set(
          category,
          (accumulator.categoryActivityCounts.get(category) ?? 0) + 1,
        );
      }
    }

    const activityDateIso = activityDate ? isoDateFromDate(activityDate) : null;
    const isCompleted =
      activityDateIso !== null && activityDateIso <= referenceIso && activityDateIso <= endIso;

    const registrationsSnapshot = await activityDocument.ref
      .collection(COLLECTIONS.registrations)
      .get();

    let registeredInPeriod = 0;
    let participationsForActivity = 0;

    for (const registration of registrationsSnapshot.docs) {
      const registrationData = registration.data() as Record<string, unknown>;
      const status = registrationData.status;
      const registeredAt = parseFirestoreDate(registrationData.registeredAt);

      if (status === 'registered' && isDateWithinInclusiveRange(registeredAt, startIso, endIso)) {
        registeredInPeriod += 1;
        accumulator.totalBookings += 1;

        const bookingMonth = registeredAt
          ? monthKeyFromIsoDate(isoDateFromDate(registeredAt))
          : null;
        if (bookingMonth) {
          accumulator.monthlyBookings.set(
            bookingMonth,
            (accumulator.monthlyBookings.get(bookingMonth) ?? 0) + 1,
          );
          accumulator.categoryBookingCounts.set(
            category,
            (accumulator.categoryBookingCounts.get(category) ?? 0) + 1,
          );
        }
      }

      if (
        status === 'registered' &&
        isCompleted &&
        activityDate &&
        isDateWithinInclusiveRange(activityDate, startIso, endIso)
      ) {
        participationsForActivity += 1;
      }
    }

    if (participationsForActivity > 0) {
      accumulator.completedParticipations += participationsForActivity;
      const participationMonth = activityDateIso ? monthKeyFromIsoDate(activityDateIso) : null;
      if (participationMonth) {
        accumulator.monthlyParticipations.set(
          participationMonth,
          (accumulator.monthlyParticipations.get(participationMonth) ?? 0) +
            participationsForActivity,
        );
      }
    }

    if (registeredInPeriod > 0 && associationIdSet.has(organizationId)) {
      accumulator.activeAssociationIds.add(organizationId);
    }
  }

  return accumulator;
}

function buildMonthlySeries(
  months: string[],
  published: Map<string, number>,
  bookings: Map<string, number>,
  participations: Map<string, number>,
): MunicipalityStatisticsMonthBucket[] {
  return months.map((month) => ({
    month,
    publishedActivities: published.get(month) ?? 0,
    bookings: bookings.get(month) ?? 0,
    completedParticipations: participations.get(month) ?? 0,
  }));
}

export async function buildMunicipalityStatistics(
  db: Firestore,
  municipalityId: string,
  range: ParsedMunicipalityStatisticsInput,
  reference: Date = new Date(),
): Promise<MunicipalityStatistics> {
  const scope = await resolveMunicipalityOrganizationScope(db, municipalityId);
  const previous = previousPeriodRange(range.startDate, range.endDate);

  const current = await accumulateMunicipalityPeriod(
    db,
    scope.scopedOrganizationIds,
    scope.associationIds,
    range.startDate,
    range.endDate,
    reference,
  );

  const prior = await accumulateMunicipalityPeriod(
    db,
    scope.scopedOrganizationIds,
    scope.associationIds,
    previous.previousPeriodStartDate,
    previous.previousPeriodEndDate,
    reference,
  );

  const months = enumerateMonthsBetween(range.startDate, range.endDate);

  const response: MunicipalityStatistics = {
    municipalityId: scope.municipalityId,
    municipalityName: scope.municipalityName,
    preset: range.preset,
    startDate: range.startDate,
    endDate: range.endDate,
    previousPeriodStartDate: previous.previousPeriodStartDate,
    previousPeriodEndDate: previous.previousPeriodEndDate,
    totals: {
      publishedActivities: current.publishedActivities,
      totalBookings: current.totalBookings,
      completedParticipations: current.completedParticipations,
      activeAssociations: current.activeAssociationIds.size,
    },
    comparison: {
      bookingsPercentChange: percentChange(
        current.totalBookings,
        prior.totalBookings,
      ),
      participationsPercentChange: percentChange(
        current.completedParticipations,
        prior.completedParticipations,
      ),
    },
    monthlySeries: buildMonthlySeries(
      months,
      current.monthlyPublished,
      current.monthlyBookings,
      current.monthlyParticipations,
    ),
    participationSeries: buildMonthlySeries(
      months,
      current.monthlyPublished,
      current.monthlyBookings,
      current.monthlyParticipations,
    ),
    categoryDistribution: buildCategoryBuckets(
      current.categoryActivityCounts,
      current.categoryBookingCounts,
    ),
    popularActivityTypes: buildCategoryBuckets(
      current.categoryActivityCounts,
      current.categoryBookingCounts,
    ).filter((bucket) => bucket.bookingCount >= MIN_SEGMENT_DISPLAY_COUNT),
  };

  assertMunicipalityStatisticsResponseHasNoPii(response);
  return response;
}