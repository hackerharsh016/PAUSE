import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Circle } from 'lucide-react-native';
import { Colors, Radii, Spacing, Typography } from '../theme/tokens';

export interface ProviderOption {
  packageName: string;
  label: string;
  shortCode: string;
  available: boolean;
  unavailableReason?: string;
  isDemoAdapter?: boolean;
}

export function ProviderSelector({
  options,
  selectedPackage,
  onSelect,
}: {
  options: ProviderOption[];
  selectedPackage: string | null;
  onSelect: (opt: ProviderOption) => void;
}) {
  return (
    <View style={styles.list}>
      {options.map((opt) => {
        const selected = opt.packageName === selectedPackage;
        return (
          <Pressable
            key={opt.packageName}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: !opt.available }}
            disabled={!opt.available}
            onPress={() => onSelect(opt)}
            style={({ pressed }) => [
              styles.row,
              selected && styles.rowSelected,
              !opt.available && styles.rowUnavailable,
              pressed && opt.available && styles.pressed,
            ]}
          >
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{opt.shortCode}</Text>
            </View>
            <View style={styles.info}>
              <Text style={[styles.label, !opt.available && styles.mutedText]}>{opt.label}</Text>
              {opt.unavailableReason ? (
                <Text style={styles.sub}>{opt.unavailableReason}</Text>
              ) : opt.isDemoAdapter ? (
                <Text style={styles.demoSub}>Illustrative demo adapter only — no real payment</Text>
              ) : (
                <Text style={styles.sub}>Installed compatible UPI app</Text>
              )}
            </View>
            {!opt.available ? (
              <Text style={styles.unavailTag}>Unavailable</Text>
            ) : selected ? (
              <CheckCircle2 size={22} color={Colors.primary} />
            ) : (
              <Circle size={22} color={Colors.outline} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 68,
    borderRadius: Radii.lg,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  rowSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.lowSurface,
  },
  rowUnavailable: { opacity: 0.55 },
  pressed: { opacity: 0.85 },
  badge: {
    width: 40,
    height: 40,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { ...Typography.label, color: Colors.onSurface },
  info: { flex: 1, gap: 2 },
  label: { ...Typography.body, color: Colors.onSurface },
  mutedText: { color: Colors.textMuted },
  sub: { ...Typography.caption, color: Colors.textMuted },
  demoSub: { ...Typography.caption, color: Colors.medium },
  unavailTag: { ...Typography.caption, color: Colors.textMuted },
});
