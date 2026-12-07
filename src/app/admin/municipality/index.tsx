import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { MunicipalAdminGuard } from '@/components/municipal-admin-guard';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { CardShadow, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import {
  fetchMunicipalityOverview,
  type MunicipalityOverview,
} from '@/services/municipal/get-municipality-overview';

export default function MunicipalAdminHomeScreen() {
  return (
    <MunicipalAdminGuard>
      <MunicipalAdminHomeContent />
    </MunicipalAdminGuard>
  );
}

function MunicipalAdminHomeContent() {
  const theme = useTheme();
  const router = useRouter();
  const { signOut } = useAuth();
  const [overview, setOverview] = useState<MunicipalityOverview | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const result = await fetchMunicipalityOverview();
    if (!result.ok) {
      setOverview(null);
      setErrorMessage(result.errorMessage);
    } else {
      setOverview(result.overview);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSignOut = useCallback(async () => {
    const result = await signOut();
    if (result.ok) {
      router.replace('/admin/login' as Href);
    }
  }, [router, signOut]);

  return (
    <ScreenLayout
      title="Kommunöversikt"
      subtitle={overview?.municipalityName ?? 'Aggregerad statistik utan deltagaruppgifter'}
      omitTabInset>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/admin/municipality/statistics' as Href)}
          style={[styles.linkButton, { backgroundColor: theme.primary }]}>
          <ThemedText type="bodyLarge" style={styles.primaryButtonText}>
            Statistikdashboard
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/admin/municipality/applications' as Href)}
          style={[styles.linkButton, { backgroundColor: theme.primaryLight, borderWidth: 1, borderColor: theme.primary }]}>
          <ThemedText type="bodyLarge" themeColor="primary" style={styles.secondaryButtonText}>
            Föreningsansökningar
          </ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void loadOverview()}>
          <ThemedText type="bodyLarge" themeColor="primary">
            Uppdatera
          </ThemedText>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void handleSignOut()}>
          <ThemedText type="bodyLarge" themeColor="textSecondary">
            Logga ut
          </ThemedText>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : null}

      {errorMessage ? (
        <ThemedText type="bodyLarge" themeColor="favorite">
          {errorMessage}
        </ThemedText>
      ) : null}

      {overview && !isLoading ? (
        <View style={[styles.card, CardShadow, { backgroundColor: theme.card }]}>
          <ThemedText type="sectionTitle">Sammanfattning</ThemedText>
          <StatRow label="Anslutna föreningar" value={String(overview.associationCount)} />
          <StatRow label="Aktiva aktiviteter" value={String(overview.activeActivities)} />
          <StatRow label="Registrerade deltagare (antal)" value={String(overview.registeredParticipants)} />
          <StatRow label="Väntelista (antal)" value={String(overview.waitlistCount)} />
        </View>
      ) : null}

      <View style={[styles.card, CardShadow, { backgroundColor: theme.card }]}>
        <ThemedText type="sectionTitle">Statistik</ThemedText>
        <ThemedText type="bodyLarge" themeColor="textSecondary">
          Öppna statistikdashboarden för diagram, tidsfilter och aggregerade nyckeltal utan
          personuppgifter.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statRow}>
      <ThemedText type="body" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="bodyLarge">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.four,
    marginBottom: Spacing.four,
  },
  linkButton: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  centered: {
    alignItems: 'center',
    paddingVertical: Spacing.six,
  },
  card: {
    borderRadius: Radius.lg,
    padding: Spacing.four,
    gap: Spacing.three,
    marginBottom: Spacing.four,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  associationRow: {
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  secondaryButtonText: {
    fontWeight: '600',
  },
});