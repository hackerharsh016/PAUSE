import React from 'react';
import { Link } from 'expo-router';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';

export default function BootstrapHome() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.brand}>pause.</Text>
        <Text style={styles.title}>Task 01 bootstrap shell</Text>
        <Text style={styles.body}>
          Development build skeleton only. No live payments, banking credentials, or trained ML
          model are active in this milestone.
        </Text>

        <Link href="/intent-lab" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Intent Lab and native device probe"
            style={styles.cta}
          >
            <Text style={styles.ctaText}>Open Intent Lab (Dev Only)</Text>
          </Pressable>
        </Link>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Boundary invariants</Text>
          <Text style={styles.cardText}>• Amounts strictly integer paise (INR)</Text>
          <Text style={styles.cardText}>• Dry-run default; live UPI handoff gated</Text>
          <Text style={styles.cardText}>• Unavailable signals remain unknown (never false)</Text>
          <Text style={styles.cardText}>• No UPI PIN, OTP, SMS, or broad package queries</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#091419' },
  container: { flex: 1, padding: 20, gap: 16, justifyContent: 'center' },
  brand: { color: '#C1E7D8', fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  title: { color: '#F4F5EF', fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  body: { color: '#B6C8C8', fontSize: 16, lineHeight: 24 },
  cta: {
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: '#C1E7D8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 8,
  },
  ctaText: { color: '#102B27', fontSize: 16, fontWeight: '700' },
  card: {
    borderRadius: 20,
    backgroundColor: '#14272D',
    borderWidth: 1,
    borderColor: 'rgba(216,242,233,0.16)',
    padding: 20,
    gap: 8,
    marginTop: 12,
  },
  cardTitle: { color: '#F4F5EF', fontSize: 16, fontWeight: '600', marginBottom: 4 },
  cardText: { color: '#B6C8C8', fontSize: 14, lineHeight: 20 },
});
