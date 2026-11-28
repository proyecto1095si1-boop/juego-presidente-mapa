import React from 'react';
import { Slot } from 'expo-router';

/**
 * Layout raíz de Expo Router (/app/_layout.tsx) para builds con expo-dev-client.
 */
export default function RootLayout() {
  return <Slot />;
}
