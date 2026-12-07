import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SimpleBarChartItem = {
  id: string;
  label: string;
  value: number;
};

type SimpleBarChartProps = {
  title: string;
  items: SimpleBarChartItem[];
  valueSuffix?: string;
  emptyMessage?: string;
};

/** Lightweight bar chart without third-party chart dependencies. */
export function SimpleBarChart({
  title,
  items,
  valueSuffix = '',
  emptyMessage = 'Ingen data i valt intervall.',
}: SimpleBarChartProps) {
  const theme = useTheme();
  const maxValue = items.reduce((max, item) => Math.max(max, item.value), 0);

  return (
    <View style={styles.section}>
      <ThemedText type="sectionTitle">{title}</ThemedText>
      {items.length === 0 || maxValue <= 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <ThemedText type="bodyLarge" themeColor="textSecondary">
            {emptyMessage}
          </ThemedText>
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((item) => {
            const widthPercent = Math.max(6, Math.round((item.value / maxValue) * 100));
            return (
              <View key={item.id} style={styles.row}>
                <ThemedText type="body" style={styles.label}>
                  {item.label}
                </ThemedText>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${widthPercent}%`, backgroundColor: theme.primary },
                    ]}
                  />
                </View>
                <ThemedText type="bodyLarge" style={styles.value}>
                  {item.value}
                  {valueSuffix}
                </ThemedText>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
  list: {
    gap: Spacing.three,
  },
  row: {
    gap: Spacing.two,
  },
  label: {
    fontWeight: '600',
  },
  barTrack: {
    height: 12,
    borderRadius: Radius.pill,
    backgroundColor: '#E8F2FA',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  value: {
    fontWeight: '700',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: Spacing.five,
    alignItems: 'center',
  },
});