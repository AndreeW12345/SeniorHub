import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { SuperAdminGuard } from '@/components/super-admin-guard';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { ORGANIZER_APPLICATION_STATUS } from '@/constants/organizer-application';
import { CardShadow, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  listSuperAdminOrganizerApplications,
  type SuperAdminOrganizerApplication,
} from '@/services/super-admin/organizer-applications';

export default function SuperAdminApplicationsScreen() {
  return (
    <SuperAdminGuard>
      <SuperAdminApplicationsContent />
    </SuperAdminGuard>
  );
}

function SuperAdminApplicationsContent() {
  const theme = useTheme();
  const router = useRouter();
  const [applications, setApplications] = useState<SuperAdminOrganizerApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const items = await listSuperAdminOrganizerApplications();
      setApplications(items);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Kunde inte läsa ansökningar.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const pending = applications.filter(
    (application) =>
      application.status === ORGANIZER_APPLICATION_STATUS.new ||
      application.status === ORGANIZER_APPLICATION_STATUS.underReview,
  );

  return (
    <ScreenLayout
      title="Arrangörsansökningar"
      subtitle="Granska och godkänn nya föreningar"
      showBackButton
      omitTabInset>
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

      <ThemedText type="body" themeColor="textSecondary">
        {pending.length} väntar på beslut · {applications.length} totalt
      </ThemedText>

      {applications.map((application) => (
        <Pressable
          key={application.id}
          accessibilityRole="button"
          onPress={() =>
            router.push(`/admin/platform/applications/${application.id}` as Href)
          }
          style={[styles.card, CardShadow, { backgroundColor: theme.card }]}>
          <ThemedText type="sectionTitle">{application.organization}</ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            {application.name} · {application.email}
          </ThemedText>
          <ThemedText type="body">Status: {application.status}</ThemedText>
          {application.municipalityId ? (
            <ThemedText type="body" themeColor="textSecondary">
              Kommun: {application.municipalityId}
            </ThemedText>
          ) : null}
        </Pressable>
      ))}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    paddingVertical: Spacing.six,
  },
  card: {
    borderRadius: Radius.lg,
    padding: Spacing.four,
    gap: Spacing.one,
    marginTop: Spacing.three,
  },
});