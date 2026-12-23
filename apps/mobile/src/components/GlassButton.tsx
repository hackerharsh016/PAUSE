import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';
import {
  Colors,
  MIN_TOUCH_TARGET,
  PRIMARY_BUTTON_HEIGHT,
  Radii,
  SECONDARY_BUTTON_HEIGHT,
  Spacing,
  Typography,
} from '../theme/tokens';

export interface GlassButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
}

export function GlassButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: GlassButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'ghost' && styles.ghost,
        variant === 'danger' && styles.danger,
        isDisabled && variant === 'primary' && styles.disabledPrimary,
        isDisabled && variant !== 'primary' && styles.disabledOther,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' ? Colors.onPrimary : Colors.onSurface}
        />
      ) : (
        <Text
          style={[
            styles.text,
            variant === 'primary' && styles.primaryText,
            variant === 'secondary' && styles.secondaryText,
            variant === 'ghost' && styles.ghostText,
            variant === 'danger' && styles.dangerText,
            isDisabled && styles.disabledText,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    minHeight: MIN_TOUCH_TARGET,
  },
  primary: {
    minHeight: PRIMARY_BUTTON_HEIGHT,
    backgroundColor: Colors.primary,
  },
  secondary: {
    minHeight: SECONDARY_BUTTON_HEIGHT,
    backgroundColor: Colors.surfaceRaised,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  ghost: {
    minHeight: MIN_TOUCH_TARGET,
    backgroundColor: 'transparent',
  },
  danger: {
    minHeight: PRIMARY_BUTTON_HEIGHT,
    backgroundColor: Colors.highSurface,
    borderWidth: 1,
    borderColor: Colors.high,
  },
  disabledPrimary: {
    backgroundColor: Colors.disabled,
  },
  disabledOther: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  text: { ...Typography.body, fontWeight: '600', textAlign: 'center' },
  primaryText: { color: Colors.onPrimary },
  secondaryText: { color: Colors.onSurface },
  ghostText: { color: Colors.textSecondary },
  dangerText: { color: Colors.high },
  disabledText: { color: Colors.onDisabled },
});
