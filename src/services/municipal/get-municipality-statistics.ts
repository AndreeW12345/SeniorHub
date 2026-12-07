import { httpsCallable } from 'firebase/functions';

import { readCallableErrorMessage } from '@/firebase/callable-error-message';
import { prepareCallableRequest } from '@/firebase/prepare-callable-request';

export type MunicipalityStatisticsPreset = '30d' | '90d' | '12m' | 'custom';

export type MunicipalityStatisticsMonthBucket = {
  month: string;
  publishedActivities: number;
  bookings: number;
  completedParticipations: number;
};

export type MunicipalityStatisticsCategoryBucket = {
  category: string;
  activityCount: number;
  bookingCount: number;
  suppressed: boolean;
};

export type MunicipalityStatistics = {
  municipalityId: string;
  municipalityName: string;
  preset: MunicipalityStatisticsPreset;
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

export type GetMunicipalityStatisticsResult =
  | { ok: true; statistics: MunicipalityStatistics }
  | { ok: false; errorMessage: string };

export type FetchMunicipalityStatisticsParams = {
  preset: MunicipalityStatisticsPreset;
  startDate?: string;
  endDate?: string;
};

export async function fetchMunicipalityStatistics(
  params: FetchMunicipalityStatisticsParams,
): Promise<GetMunicipalityStatisticsResult> {
  const prepared = await prepareCallableRequest();
  if (!prepared.ok) {
    return { ok: false, errorMessage: prepared.errorMessage };
  }

  try {
    const callable = httpsCallable<FetchMunicipalityStatisticsParams, MunicipalityStatistics>(
      prepared.functions,
      'getMunicipalityStatistics',
    );
    const response = await callable(params);
    return { ok: true, statistics: response.data };
  } catch (error) {
    return { ok: false, errorMessage: readCallableErrorMessage(error) };
  }
}