import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Contacts from 'expo-contacts';
import { Contact } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Spacing } from '../../src/theme/tokens';

/**
 * Screen 13 — Pay using contacts (/pay/contacts).
 * Uses OS picker on user action ONLY — zero bulk address-book upload.
 * Unmapped contacts route honestly to Screen 15.
 */
export default function ContactsPayScreen() {
  const router = useRouter();
  const setPermission = useOnboardingStore((s) => s.setPermission);
  const [status, setStatus] = useState<string>(
    'Choose one contact from your device. PAUSE never uploads your address book. Contacts without a saved local UPI ID need manual entry.',
  );

  const pickContact = async () => {
    try {
      const perm = await Contacts.requestPermissionsAsync();
      setPermission('contacts', perm.granted ? 'granted' : 'denied');
      if (!perm.granted) {
        setStatus('Contacts permission not granted. You can enter a UPI ID manually.');
        return;
      }
      const picked = await Contacts.presentContactPickerAsync();
      if (!picked) return;
      router.push({
        pathname: '/pay/receiver-unresolved',
        params: {
          label: picked.name ?? 'Selected contact',
          reason: 'No local UPI ID mapping is saved for this contact yet.',
        },
      });
    } catch {
      setStatus('Contact picker is unavailable on this device. Enter a UPI ID manually.');
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Contacts" />
        <View style={styles.content}>
          <StateView
            icon={<Contact size={28} color={Colors.primary} />}
            title="Select a contact"
            body={status}
            primaryLabel="Choose contact"
            onPrimary={() => void pickContact()}
            secondaryLabel="Enter UPI ID instead"
            onSecondary={() => router.push('/pay/upi-id')}
          />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'center' },
});
