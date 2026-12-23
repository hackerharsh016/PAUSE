import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Typography } from '../theme/tokens';
import { GlassButton } from './GlassButton';
import { GlassSurface } from './GlassSurface';

export interface StateViewProps {
  icon?: React.ReactNode;
  title: string;
  body: string;
  variant?: 'default' | 'medium' | 'high' | 'low';
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export function StateView({
  icon,
  title,
  body,
  variant = 'default',
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: StateViewProps) {
  return (
    <GlassSurface variant={variant} style={styles.card}>
      {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {primaryLabel && onPrimary ? (
        <GlassButton label={primaryLabel} onPress={onPrimary} style={styles.cta} />
      ) : null}
      {secondaryLabel && onSecondary ? (
        <GlassButton label={secondaryLabel} onPress={onSecondary} variant="secondary" />
      ) : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm, alignItems: 'stretch' },
  iconWrap: { marginBottom: Spacing.xxs },
  title: { ...Typography.h2, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
  cta: { marginTop: Spacing.xs },
});
