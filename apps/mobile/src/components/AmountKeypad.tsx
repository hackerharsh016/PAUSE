import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Delete } from 'lucide-react-native';
import { Colors, Radii, Spacing, Typography } from '../theme/tokens';

const ROWS: string[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'BACKSPACE'],
];

/**
 * 3-column accessible numeric amount keypad (56dp minimum row height).
 * Strictly for payment amount entry — never used as a PIN keypad.
 */
export function AmountKeypad({
  onKeyPress,
  disabled = false,
}: {
  onKeyPress: (key: string) => void;
  disabled?: boolean;
}) {
  return (
    <View style={[styles.grid, disabled && styles.disabled]}>
      {ROWS.map((row, rIdx) => (
        <View key={rIdx} style={styles.row}>
          {row.map((key) => {
            const isBackspace = key === 'BACKSPACE';
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={isBackspace ? 'Delete digit' : key === '.' ? 'Decimal point' : key}
                disabled={disabled}
                onPress={() => onKeyPress(key)}
                style={({ pressed }) => [styles.key, pressed && !disabled && styles.pressed]}
              >
                {isBackspace ? (
                  <Delete size={22} color={Colors.onSurface} />
                ) : (
                  <Text style={styles.keyText}>{key}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: Spacing.xs },
  disabled: { opacity: 0.4 },
  row: { flexDirection: 'row', gap: Spacing.xs },
  key: {
    flex: 1,
    minHeight: 56,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: Colors.surfaceRaised },
  keyText: {
    ...Typography.h2,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
});
