import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { Colors, Radii, Spacing } from '../theme/tokens';

export interface GlassSurfaceProps extends ViewProps {
  variant?: 'default' | 'raised' | 'sheet' | 'low' | 'medium' | 'high';
  padded?: boolean;
}

/**
 * Tinted smoked-glass surface with restrained 1dp pale edge highlight.
 * Uses performant tinted surfaces by default (avoids expensive nested live blur stacks).
 */
export function GlassSurface({
  variant = 'default',
  padded = true,
  style,
  children,
  ...rest
}: GlassSurfaceProps) {
  return (
    <View
      style={[
        styles.base,
        variant === 'default' && styles.defaultSurface,
        variant === 'raised' && styles.raisedSurface,
        variant === 'sheet' && styles.sheetSurface,
        variant === 'low' && styles.lowSurface,
        variant === 'medium' && styles.mediumSurface,
        variant === 'high' && styles.highSurface,
        padded && styles.padded,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  padded: {
    padding: Spacing.lg,
  },
  defaultSurface: { backgroundColor: Colors.glass },
  raisedSurface: { backgroundColor: Colors.surfaceRaised },
  sheetSurface: {
    backgroundColor: Colors.surfaceSheet,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  lowSurface: { backgroundColor: Colors.lowSurface, borderColor: 'rgba(193,231,216,0.28)' },
  mediumSurface: { backgroundColor: Colors.mediumSurface, borderColor: 'rgba(232,185,120,0.36)' },
  highSurface: { backgroundColor: Colors.highSurface, borderColor: 'rgba(242,161,154,0.36)' },
});
