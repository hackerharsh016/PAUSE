import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../theme/tokens';

/**
 * Shared static Obsidian Glass canvas: #091419 with a single restrained
 * top-right petrol (#193C42) light field fading into #071014.
 */
export function AppBackground({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[Colors.secondary, Colors.background, Colors.backgroundDeep]}
        start={{ x: 0.95, y: 0.0 }}
        end={{ x: 0.15, y: 0.75 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});
