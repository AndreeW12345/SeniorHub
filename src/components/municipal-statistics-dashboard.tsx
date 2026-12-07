import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';

import { AdminStatCard } from '@/components/admin-stat-card';
import { SimpleBarChart } from '@/components/statistics/simple-bar-chart';
import { ThemedText } from '@/components/themed-text';
import { CardShadow, Radius, Spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useTheme } from '@/hooks/use-theme';
import {
  fetchMunicipalityStatistics,
  type FetchMunicipalityStatisticsParams,
  type MunicipalityStatistics,
  type MunicipalityStatisticsPreset,
} from '@/services/municipal/get-municipality-statistics';

const PRESET_OPTIONS: { id: MunicipalityStatisticsPreset; label: string }[] = [
  { id: '30d', label: '30 dagar' },
  { id: '90d', label: '90 dagar' },
  { id: '12m', label: '12 månader' },
  { id: 'custom', label: 'Anpassat' },
];

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  return `${month}/${year}`;
}

function formatComparison(value: number | null): string {
  if (value === null) {
    return '—';
  }

  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value} %`;
}

function formatPeriodLabel(startDate: string, endDate: string): string {
  return `${startDate} – ${endDate}`;
}

export function MunicipalStatisticsDashboard() {
  const theme = useTheme();
  const { isCompact } = useResponsive();
  const [preset, setPreset] = useState<MunicipalityStatisticsPreset>('90d');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [statistics, setStatistics] = useState<MunicipalityStatistics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestParams = useMemo((): FetchMunicipalityStatisticsParams => {
    if (preset !== 'custom') {
      return { preset };
    }

    return {
      preset,
      startDate: customStartDate.trim(),
      endDate: customEndDate.trim(),
    };
  }, [customEndDate, customStartDate, preset]);

  const loadStatistics = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const result = await fetchMunicipalityStatistics(requestParams);
    if (!result.ok) {
      setStatistics(null);
      setErrorMessage(result.errorMessage);
    } else {
      setStatistics(result.statistics);
    }

    setIsLoading(false);
  }, [requestParams]);

  useFocusEffect(
    useCallback(() => {
      void loadStatistics();
    }, [loadStatistics]),
  );

  const monthlyActivityItems = useMemo(
    () =>
      (statistics?.monthlySeries ?? []).map((bucket) => ({
        id: `activities-${bucket.month}`,
        label: formatMonthLabel(bucket.month),
        value: bucket.publishedActivities,
      })),
    [statistics],
  );

  const monthlyBookingItems = useMemo(
    () =>
      (statistics?.monthlySeries ?? []).map((bucket) => ({
        id: `bookings-${bucket.month}`,
        label: formatMonthLabel(bucket.month),
        value: bucket.bookings,
      })),
    [statistics],
  );

  const participationItems = useMemo(
    () =>
      (statistics?.participationSeries ?? []).map((bucket) => ({
        id: `participations-${bucket.month}`,
        label: formatMonthLabel(bucket.month),
        value: bucket.completedParticipations,
      })),
    [statistics],
  );

  const categoryItems = useMemo(
    () =>
      (statistics?.categoryDistribution ?? [])
        .filter((bucket) => !bucket.suppressed)
        .map((bucket) => ({
          id: bucket.category,
          label: bucket.category,
          value: bucket.activityCount,
        })),
    [statistics],
  );

  const popularTypeItems = useMemo(
    () =>
      (statistics?.popularActivityTypes ?? []).map((bucket) => ({
        id: `popular-${bucket.category}`,
        label: bucket.category,
        value: bucket.bookingCount,
      })),
    [statistics],
  );

  return (
    <View style={styles.container}>
      <View style={[styles.filterCard, CardShadow, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <ThemedText type="sectionTitle">Tidsfilter</ThemedText>
        <View style={styles.presetRow}>
          {PRESET_OPTIONS.map((option) => {
            const selected = preset === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                onPress={() => setPreset(option.id)}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: selected ? theme.primary : theme.background,
                    borderColor: theme.primary,
                  },
                ]}>
                <ThemedText
                  type="body"
                  style={{ color: selected ? '#FFFFFF' : theme.primary, fontWeight: '600' }}>
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        {preset === 'custom' ? (
          <View style={styles.customRangeRow}>
            <View style={styles.customField}>
              <ThemedText type="body" themeColor="textSecondary">
                Från (ÅÅÅÅ-MM-DD)
              </ThemedText>
              <TextInput
                value={customStartDate}
                onChangeText={setCustomStartDate}
                placeholder="2025-01-01"
                autoCapitalize="none"
                style={[styles.input, { borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <View style={styles.customField}>
              <ThemedText type="body" themeColor="textSecondary">
                Till (ÅÅÅÅ-MM-DD)
              </ThemedText>
              <TextInput
                value={customEndDate}
                onChangeText={setCustomEndDate}
                placeholder="2025-03-31"
                autoCapitalize="none"
                style={[styles.input, { borderColor: theme.border, color: theme.text }]}
              />
            </View>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => void loadStatistics()}>
          <ThemedText type="bodyLarge" themeColor="primary" style={styles.applyLabel}>
            Uppdatera statistik
          </ThemedText>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.primary} />
          <ThemedText type="bodyLarge" themeColor="textSecondary">
            Hämtar kommunal statistik...
          </ThemedText>
        </View>
      ) : null}

      {errorMessage ? (
        <ThemedText type="bodyLarge" themeColor="favorite">
          {errorMessage}
        </ThemedText>
      ) : null}

      {statistics && !isLoading ? (
        <>
          <ThemedText type="bodyLarge" themeColor="textSecondary">
            {statistics.municipalityName} ·{' '}
            {formatPeriodLabel(statistics.startDate, statistics.endDate)}
          </ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            Endast sammanställda siffror – inga personuppgifter eller individnivå.
          </ThemedText>

          <View style={styles.section}>
            <ThemedText type="sectionTitle">Nyckeltal</ThemedText>
            <View style={[styles.grid, isCompact && styles.gridCompact]}>
              <AdminStatCard
                label="Publicerade aktiviteter"
                value={String(statistics.totals.publishedActivities)}
              />
              <AdminStatCard label="Bokningar" value={String(statistics.totals.totalBookings)} />
              <AdminStatCard
                label="Genomförda deltaganden"
                value={String(statistics.totals.completedParticipations)}
              />
              <AdminStatCard
                label="Aktiva föreningar"
                value={String(statistics.totals.activeAssociations)}
              />
              <AdminStatCard
                label="Bokningar vs föregående period"
                value={formatComparison(statistics.comparison.bookingsPercentChange)}
              />
              <AdminStatCard
                label="Deltagande vs föregående period"
                value={formatComparison(statistics.comparison.participationsPercentChange)}
              />
            </View>
          </View>

          <SimpleBarChart
            title="Aktiviteter per månad"
            items={monthlyActivityItems}
            emptyMessage="Inga publicerade aktiviteter i valt intervall."
          />
          <SimpleBarChart
            title="Bokningar per månad"
            items={monthlyBookingItems}
            emptyMessage="Inga bokningar i valt intervall."
          />
          <SimpleBarChart
            title="Deltagande över tid"
            items={participationItems}
            emptyMessage="Inga genomförda deltaganden i valt intervall."
          />
          <SimpleBarChart
            title="Aktiviteter per kategori"
            items={categoryItems}
            emptyMessage="Ingen kategorifördelning att visa."
          />
          <SimpleBarChart
            title="Populäraste aktivitetstyper (minst 5 bokningar)"
            items={popularTypeItems}
            emptyMessage="Ingen aktivitetstyp når tröskeln för visning (5 bokningar)."
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.six,
    width: '100%',
  },
  section: {
    gap: Spacing.four,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.four,
  },
  gridCompact: {
    flexDirection: 'column',
  },
  filterCard: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: Spacing.five,
    gap: Spacing.four,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  presetChip: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  customRangeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.four,
  },
  customField: {
    flexGrow: 1,
    minWidth: 160,
    gap: Spacing.one,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  applyLabel: {
    fontWeight: '700',
  },
  centered: {
    alignItems: 'center',
    gap: Spacing.four,
    paddingVertical: Spacing.six,
  },
});