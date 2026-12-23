import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#091419' },
          headerTintColor: '#F4F5EF',
          contentStyle: { backgroundColor: '#091419' },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'pause.' }} />
        <Stack.Screen name="intent-lab" options={{ title: 'Intent Lab (Dev Only)' }} />
      </Stack>
    </>
  );
}
