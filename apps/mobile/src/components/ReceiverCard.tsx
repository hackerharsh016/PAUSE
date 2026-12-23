import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Pencil } from 'lucide-react-native';
import { Colors, MIN_TOUCH_TARGET, Radii, Spacing, Typography } from '../theme/tokens';

export interface ReceiverCardProps {
  name: string | null;
  vpa: string;
  sourceLabel?: string;
  onPress?: () => void;
  trailingIcon?: 'chevron' | 'edit' | 'none';
}

function initialsFrom(name: string | null, vpa: string): string {
  const src = (name && name.trim()) || vpa;
  const parts = src.split(/[\s.@_-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

/**
 * Displays receiver identity honestly — NEVER renders a fake verified green tick
 * without an authorised bank/PSP verification source.
 */
export function ReceiverCard({
  name,
  vpa,
  sourceLabel,
  onPress,
  trailingIcon = 'none',
}: ReceiverCardProps) {
  const body = (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initialsFrom(name, vpa)}</Text>
      </View>
      <View style={styles.info}>
        <View style={styles.nameLine}>
          <Text style={styles.name} numberOfLines={1}>
            {name || vpa.split('@')[0]}
          </Text>
          {sourceLabel ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{sourceLabel}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.vpa} numberOfLines={1}>
          {vpa}
        </Text>
      </View>
      {trailingIcon === 'chevron' ? <ChevronRight size={20} color={Colors.textMuted} /> : null}
      {trailingIcon === 'edit' ? <Pencil size={18} color={Colors.textSecondary} /> : null}
    </View>
  );

  if (!onPress) return <View style={styles.card}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.lg,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: MIN_TOUCH_TARGET + 12,
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceRaised,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Typography.label, color: Colors.onSurface },
  info: { flex: 1, gap: 2 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { ...Typography.body, color: Colors.onSurface, flexShrink: 1 },
  badge: {
    borderRadius: Radii.pill,
    backgroundColor: Colors.lowSurface,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(193,231,216,0.22)',
  },
  badgeText: { ...Typography.caption, color: Colors.primary, fontSize: 11 },
  vpa: { ...Typography.bodySmall, color: Colors.textMuted },
  pressed: { opacity: 0.8 },
});
