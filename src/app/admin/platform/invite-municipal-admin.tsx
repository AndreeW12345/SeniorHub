import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { MunicipalityOrganizationPicker } from '@/components/become-organizer/municipality-organization-picker';
import { FormField } from '@/components/form-field';
import { SuperAdminGuard } from '@/components/super-admin-guard';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { inviteMunicipalAdminViaCallable } from '@/services/super-admin/invite-municipal-admin';

export default function InviteMunicipalAdminScreen() {
  return (
    <SuperAdminGuard>
      <InviteMunicipalAdminContent />
    </SuperAdminGuard>
  );
}

function InviteMunicipalAdminContent() {
  const theme = useTheme();
  const [municipalityId, setMunicipalityId] = useState('');
  const [municipalityError, setMunicipalityError] = useState<string | undefined>();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [displayName, setDisplayName] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInvite = useCallback(async () => {
    const trimmedEmail = email.trim();
    const trimmedMunicipalityId = municipalityId.trim();

    setMunicipalityError(trimmedMunicipalityId ? undefined : 'Välj kommun.');
    setEmailError(trimmedEmail ? undefined : 'Ange e-postadress.');
    setSubmitError(null);
    setSuccessMessage(null);

    if (!trimmedMunicipalityId || !trimmedEmail) {
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await inviteMunicipalAdminViaCallable({
        municipalityId: trimmedMunicipalityId,
        email: trimmedEmail,
        displayName,
      });

      if (!result.ok) {
        setSubmitError(result.errorMessage);
        return;
      }

      setSuccessMessage(
        result.invite.alreadyAdmin
          ? 'Personen var redan kommunadmin. En ny inbjudan skickades.'
          : 'Kommunadmin inbjuden. Personen får e-post för att välja lösenord.',
      );
      setEmail('');
      setDisplayName('');
    } finally {
      setIsSubmitting(false);
    }
  }, [displayName, email, municipalityId]);

  return (
    <ScreenLayout
      title="Bjud in kommunadmin"
      subtitle="Kopplar roll municipal till vald kommun"
      showBackButton
      omitTabInset>
      <View style={styles.form}>
        <MunicipalityOrganizationPicker
          municipalityId={municipalityId}
          onMunicipalityChange={({ municipalityId: nextId }) => {
            setMunicipalityId(nextId);
            setMunicipalityError(undefined);
          }}
          error={municipalityError}
          disabled={isSubmitting}
        />
        <FormField
          label="E-postadress"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          error={emailError}
          editable={!isSubmitting}
        />
        <FormField
          label="Visningsnamn (valfritt)"
          value={displayName}
          onChangeText={setDisplayName}
          editable={!isSubmitting}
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
          onPress={() => void handleInvite()}
          style={({ pressed }) => [
            styles.submitButton,
            { backgroundColor: theme.primary },
            (pressed || isSubmitting) && styles.pressed,
          ]}>
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <ThemedText type="bodyLarge" style={styles.submitButtonText}>
              Skicka inbjudan
            </ThemedText>
          )}
        </Pressable>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.four,
  },
  submitButton: {
    minHeight: 60,
    borderRadius: Radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.9,
  },
});