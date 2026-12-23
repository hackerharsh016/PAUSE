import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldCheck } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { StateView } from '../../src/components/StateView';
import { BOTTOM_TAB_RESERVED_PADDING, Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 49 — Safety tab placeholder (full Safety Hub ships in Task 09). */
export default function SafetyTabPlaceholder() {
  const router = useRouter();
  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.container}>
          <Text style={styles.title}>Safety</Text>
          <StateView
            icon={<ShieldCheck size={26} color={Colors.primary} />}
            title="Safety tools coming in Tasks 08–09"
            body="Guardian network (Task 08), device signals, scam checker, awareness library, and emergency assistance 1930 / cybercrime.gov.in (Task 09) are scheduled next."
          />
          {__DEV__ ? (
            <GlassButton
              label="Open Intent Lab (Dev Only)"
              variant="secondary"
              onPress={() => router.push('/intent-lab')}
            />
          ) : null}
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: Spacing.lg, paddingBottom: BOTTOM_TAB_RESERVED_PADDING, gap: Spacing.md },
  title: { ...Typography.h1, color: Colors.onSurface },
});
