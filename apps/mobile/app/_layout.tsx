import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useRequestHistoryStore } from '../src/orchestrator/historyStore';
import { usePaymentOrchestrator } from '../src/orchestrator/usePaymentOrchestrator';
import { configureGenericNotificationHandler } from '../src/services/pushRegistration';
import { useOnboardingStore } from '../src/stores/onboardingStore';
import { Colors } from '../src/theme/tokens';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
    mutations: { retry: 0 }, // Never blindly retry payment mutations
  },
});

export default function RootLayout() {
  useEffect(() => {
    void configureGenericNotificationHandler().catch(() => {});
    void useOnboardingStore.getState().hydrateSession();
    void useRequestHistoryStore.getState().hydrateHistory();
    void usePaymentOrchestrator.getState().hydrateRecovery();

    const sub = AppState.addEventListener('change', (next) => {
      usePaymentOrchestrator.getState().dispatch({
        type: next === 'active' ? 'APP_FOREGROUNDED' : 'APP_BACKGROUNDED',
      });
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: Colors.background },
            animation: 'fade_from_bottom',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="splash" />
          <Stack.Screen name="welcome" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="pay/provider" options={{ presentation: 'transparentModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="intent-lab" options={{ headerShown: true, title: 'Intent Lab (Dev Only)', headerStyle: { backgroundColor: Colors.background }, headerTintColor: Colors.onSurface }} />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
