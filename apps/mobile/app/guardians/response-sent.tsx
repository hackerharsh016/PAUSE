import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2 } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { useGuardianStore } from '../../src/services/guardianService';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 48 — Guardian response recorded (/guardians/response-sent). */
export default function GuardianResponseRecordedScreen() {
  const router = useRouter();
  const last = useGuardianStore((s) => s.lastResponse);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.center}>
            <GlassSurface style={styles.card}>
              <CheckCircle2 size={32} color={Colors.low} />
              <Text style={styles.title}>Response recorded</Text>
              <Text style={styles.sub}>The sender makes the final payment decision.</Text>
              {last ? (
                <View style={styles.meta}>
                  <Text style={styles.metaText}>
                    Advice:{' '}
                    {last.advice === 'RECOMMEND_CANCEL'
                      ? 'Recommend cancelling'
                      : 'Looks okay after verification'}
                  </Text>
                  <Text style={styles.metaText}>Sender: {last.senderLabel}</Text>
                </View>
              ) : null}
            </GlassSurface>
          </View>
          <GlassButton label="Done" onPress={() => router.replace('/notifications')} />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'space-between' },
  center: { flex: 1, justifyContent: 'center' },
  card: { alignItems: 'center', padding: Spacing.xl, gap: Spacing.sm },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
  meta: { width: '100%', borderTopWidth: 1, borderTopColor: Colors.glassBorder, paddingTop: Spacing.sm, gap: 4 },
  metaText: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center' },
});
