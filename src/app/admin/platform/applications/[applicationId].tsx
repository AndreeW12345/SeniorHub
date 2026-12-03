import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { FormCheckbox } from '@/components/form-checkbox';
import { FormField } from '@/components/form-field';
import { SuperAdminGuard } from '@/components/super-admin-guard';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { ORGANIZER_APPLICATION_STATUS } from '@/constants/organizer-application';
import { CardShadow, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { approveOrganizerApplicationViaCallable } from '@/services/super-admin/approve-organizer-application';
import {
  fetchSuperAdminOrganizerApplication,
  type SuperAdminOrganizerApplication,
} from '@/services/super-admin/organizer-applications';
import {
  suggestOrganizationIdFromAssociationName,
} from '@/utils/organizer-application-approval';
import { normalizeOrganizationIdInput } from '@/utils/organization-id-validation';

export default function SuperAdminApplicationDetailScreen() {
  return (
    <SuperAdminGuard>
      <SuperAdminApplicationDetailContent />
    </SuperAdminGuard>
  );
}

function SuperAdminApplicationDetailContent() {
  const theme = useTheme();
  const router = useRouter();
  const { applicationId: applicationIdParam } = useLocalSearchParams<{ applicationId: string }>();
  const applicationId = applicationIdParam?.trim() ?? '';

  const [application, setApplication] = useState<SuperAdminOrganizerApplication | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [organizationId, setOrganizationId] = useState('');
  const [organizationIdError, setOrganizationIdError] = useState<string | undefined>();
  const [sendAdminInvite, setSendAdminInvite] = useState(true);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canApprove = useMemo(() => {
    if (!application) {
      return false;
    }

    return (
      application.status === ORGANIZER_APPLICATION_STATUS.new ||
      application.status === ORGANIZER_APPLICATION_STATUS.underReview
    );
  }, [application]);

  const loadApplication = useCallback(async () => {
    if (!applicationId) {
      return;
    }

    setIsLoading(true);
    const item = await fetchSuperAdminOrganizerApplication(applicationId);
    setApplication(item);

    if (item) {
      setOrganizationId(suggestOrganizationIdFromAssociationName(item.organization));
    }

    setIsLoading(false);
  }, [applicationId]);

  useEffect(() => {
    void loadApplication();
  }, [loadApplication]);

  const handleApprove = async () => {
    const normalizedOrganizationId = normalizeOrganizationIdInput(organizationId);
    setOrganizationIdError(normalizedOrganizationId ? undefined : 'Ange ett giltigt organisations-id.');

    if (!applicationId || !normalizedOrganizationId) {
      return;
    }

    setSubmitError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const result = await approveOrganizerApplicationViaCallable({
        applicationId,
        organizationId: normalizedOrganizationId,
        sendAdminInvite,
      });

      if (!result.ok) {
        setSubmitError(result.errorMessage);
        return;
      }

      setSuccessMessage(
        result.result.adminInviteSent
          ? `Föreningen skapades (${result.result.organizationId}) och admininbjudan skickades.`
          : `Föreningen skapades (${result.result.organizationId}).`,
      );
      await loadApplication();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!applicationId) {
    return (
      <ScreenLayout title="Ansökan" subtitle="Ogiltigt id" showBackButton>
        <ThemedText type="bodyLarge" themeColor="textSecondary">
          Ansökan kunde inte öppnas.
        </ThemedText>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout title="Ansökan" subtitle={application?.organization ?? applicationId} showBackButton omitTabInset>
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : null}

      {application ? (
        <View style={[styles.card, CardShadow, { backgroundColor: theme.card }]}>
          <ThemedText type="sectionTitle">{application.organization}</ThemedText>
          <ThemedText type="body">
            {application.name} · {application.email} · {application.phone}
          </ThemedText>
          <ThemedText type="body">Status: {application.status}</ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            Kommun-id: {application.municipalityId ?? '—'}
          </ThemedText>
          {application.organizationId ? (
            <ThemedText type="body" themeColor="primary">
              Organisation: {application.organizationId}
            </ThemedText>
          ) : null}
          <ThemedText type="body" themeColor="textSecondary">
            {application.description}
          </ThemedText>
        </View>
      ) : (
        <ThemedText type="bodyLarge" themeColor="textSecondary">
          Ansökan hittades inte.
        </ThemedText>
      )}

      {canApprove && application ? (
        <View style={styles.approveBlock}>
          <FormField
            label="Nytt organisations-id för föreningen"
            value={organizationId}
            onChangeText={setOrganizationId}
            error={organizationIdError}
            autoCapitalize="none"
            editable={!isSubmitting}
          />
          <FormCheckbox
            label="Skicka admininbjudan till sökandes e-post"
            checked={sendAdminInvite}
            onChange={setSendAdminInvite}
            disabled={isSubmitting}
          />
          {submitError ? (
            <ThemedText type="bodyLarge" themeColor="favorite">
              {submitError}
            </ThemedText>
          ) : null}
          {successMessage ? (
            <ThemedText type="bodyLarge" themeColor="primary">
              {successMessage}
            </ThemedText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={() => void handleApprove()}
            style={({ pressed }) => [
              styles.approveButton,
              { backgroundColor: theme.primary },
              (pressed || isSubmitting) && styles.pressed,
            ]}>
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <ThemedText type="bodyLarge" style={styles.approveButtonText}>
                Godkänn och skapa förening
              </ThemedText>
            )}
          </Pressable>
        </View>
      ) : null}

      {application?.organizationId ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push(`/admin/platform/organization/${application.organizationId}` as Href)
          }>
          <ThemedText type="linkPrimary">Öppna föreningens profil</ThemedText>
        </Pressable>
      ) : null}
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
  approveBlock: {
    gap: Spacing.three,
    marginBottom: Spacing.four,
  },
  approveButton: {
    minHeight: 60,
    borderRadius: Radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  approveButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.9,
  },
});