import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { MunicipalAdminGuard } from '@/components/municipal-admin-guard';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { ORGANIZER_APPLICATION_STATUS } from '@/constants/organizer-application';
import { CardShadow, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import {
  listMunicipalOrganizerApplications,
  reviewMunicipalOrganizerApplication,
  type MunicipalOrganizerApplication,
} from '@/services/municipal/organizer-applications';

export default function MunicipalApplicationsScreen() {
  return (
    <MunicipalAdminGuard>
      <MunicipalApplicationsContent />
    </MunicipalAdminGuard>
  );
}

function MunicipalApplicationsContent() {
  const theme = useTheme();
  const { adminAccount } = useAuth();
  const [applications, setApplications] = useState<MunicipalOrganizerApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    if (!adminAccount) {
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const items = await listMunicipalOrganizerApplications(adminAccount);
      setApplications(items);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Kunde inte läsa ansökningar.');
    } finally {
      setIsLoading(false);
    }
  }, [adminAccount]);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const handleReview = async (
    applicationId: string,
    status: typeof ORGANIZER_APPLICATION_STATUS.approved | typeof ORGANIZER_APPLICATION_STATUS.rejected,
  ) => {
    if (!adminAccount) {
      return;
    }

    setActionError(null);
    const result = await reviewMunicipalOrganizerApplication({
      account: adminAccount,
      applicationId,
      status,
      rejectionReason:
        status === ORGANIZER_APPLICATION_STATUS.rejected
          ? 'Ansökan avslås av kommunen.'
          : undefined,
    });

    if (!result.ok) {
      setActionError(result.errorMessage);
      return;
    }

    await loadApplications();
  };

  return (
    <ScreenLayout
      title="Föreningsansökningar"
      subtitle="Ansökningar kopplade till din kommun"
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

      {actionError ? (
        <ThemedText type="body" themeColor="favorite">
          {actionError}
        </ThemedText>
      ) : null}

      {!isLoading && applications.length === 0 ? (
        <ThemedText type="bodyLarge" themeColor="textSecondary">
          Inga ansökningar med kommunkoppling hittades.
        </ThemedText>
      ) : null}

      {applications.map((application) => (
        <View
          key={application.id}
          style={[styles.card, CardShadow, { backgroundColor: theme.card }]}>
          <ThemedText type="sectionTitle">{application.organization}</ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            {application.name} · {application.email} · {application.phone}
          </ThemedText>
          <ThemedText type="body">Status: {application.status}</ThemedText>
          <ThemedText type="body" themeColor="textSecondary" numberOfLines={4}>
            {application.description}
          </ThemedText>
          {application.status === ORGANIZER_APPLICATION_STATUS.new ? (
            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleReview(application.id, ORGANIZER_APPLICATION_STATUS.approved)}
                style={[styles.actionButton, { backgroundColor: theme.primary }]}>
                <ThemedText type="body" style={styles.primaryButtonText}>
                  Godkänn
                </ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleReview(application.id, ORGANIZER_APPLICATION_STATUS.rejected)}
                style={[styles.actionButton, { borderColor: theme.border, borderWidth: 1 }]}>
                <ThemedText type="body">Avslå</ThemedText>
              </Pressable>
            </View>
          ) : null}
        </View>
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
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  actionButton: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});