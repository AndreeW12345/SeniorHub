import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ThemedText } from '@/components/themed-text';
import type { Organization } from '@/constants/organizations';
import { CardShadow, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchMunicipalityOrganizations } from '@/services/organizations/fetch-municipality-organizations';

type MunicipalityOrganizationPickerProps = {
  municipalityId: string;
  onMunicipalityChange: (next: { municipalityId: string; municipalityName: string }) => void;
  error?: string;
  disabled?: boolean;
};

export function MunicipalityOrganizationPicker({
  municipalityId,
  onMunicipalityChange,
  error,
  disabled = false,
}: MunicipalityOrganizationPickerProps) {
  const theme = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [municipalities, setMunicipalities] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const items = await fetchMunicipalityOrganizations();
        if (isMounted) {
          setMunicipalities(items);
        }
      } catch (loadFailure) {
        if (isMounted) {
          setLoadError(
            loadFailure instanceof Error ? loadFailure.message : 'Kunde inte hämta kommuner.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void load();

    return () => {
      isMounted = false;
    };
  }, []);

  const selected = useMemo(
    () => municipalities.find((item) => item.id === municipalityId) ?? null,
    [municipalities, municipalityId],
  );

  const displayValue = selected?.name ?? (municipalityId ? municipalityId : 'Välj kommun');

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        Kommun
      </ThemedText>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Välj kommun"
        accessibilityState={{ expanded: isOpen, disabled: disabled || isLoading }}
        disabled={disabled || isLoading || municipalities.length === 0}
        onPress={() => setIsOpen((open) => !open)}
        style={({ pressed }) => [
          styles.trigger,
          CardShadow,
          {
            backgroundColor: theme.card,
            borderColor: error ? theme.favorite : theme.border,
          },
          pressed && !disabled && styles.pressed,
        ]}>
        {isLoading ? (
          <ActivityIndicator color={theme.primary} />
        ) : (
          <ThemedText type="bodyLarge" style={styles.triggerText}>
            {displayValue}
          </ThemedText>
        )}
        <SymbolView
          tintColor={theme.primary}
          name={{ ios: 'chevron.down', android: 'arrow_drop_down', web: 'arrow_drop_down' }}
          size={24}
        />
      </Pressable>

      {error ? (
        <ThemedText type="small" themeColor="favorite">
          {error}
        </ThemedText>
      ) : null}

      {loadError ? (
        <ThemedText type="small" themeColor="favorite">
          {loadError}
        </ThemedText>
      ) : null}

      {!isLoading && municipalities.length === 0 ? (
        <ThemedText type="body" themeColor="textSecondary">
          Inga kommuner är registrerade ännu. Kontakta SeniorHub om din kommun saknas.
        </ThemedText>
      ) : null}

      {isOpen ? (
        <View style={[styles.options, CardShadow, { backgroundColor: theme.card }]}>
          {municipalities.map((municipality) => {
            const isSelected = municipality.id === municipalityId;

            return (
              <Pressable
                key={municipality.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  onMunicipalityChange({
                    municipalityId: municipality.id,
                    municipalityName: municipality.name,
                  });
                  setIsOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    backgroundColor: isSelected ? theme.primaryLight : theme.card,
                  },
                  pressed && styles.pressed,
                ]}>
                <ThemedText type="bodyLarge" style={styles.optionText}>
                  {municipality.name}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  trigger: {
    minHeight: 60,
    borderRadius: Radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three + 2,
    gap: Spacing.two,
  },
  triggerText: {
    flex: 1,
    fontWeight: '600',
  },
  options: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  option: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  optionText: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.92,
  },
});