import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import 'react-native-reanimated';

import { AuthScreen } from '@/components/AuthScreen';
import { AuthProvider, useAuth } from '@/lib/auth-context';

export const unstable_settings = {
  anchor: '(tabs)',
};

function AppGate() {
  const { user, loading, banner, clearBanner } = useAuth();

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(clearBanner, 4000);
    return () => clearTimeout(t);
  }, [banner, clearBanner]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#00E676" />
        <Text style={styles.loadingText}>Loading your forge...</Text>
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#07090C' }}>
      {banner ? (
        <TouchableOpacity style={styles.banner} onPress={clearBanner} activeOpacity={0.85}>
          <Text style={styles.bannerText}>{banner}</Text>
        </TouchableOpacity>
      ) : null}
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <AuthProvider>
        <AppGate />
        <StatusBar style="light" />
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: '#07090C', justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: '#8B949E', fontSize: 14, fontWeight: '600' },
  banner: {
    backgroundColor: '#00E676',
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 100,
  },
  bannerText: { color: '#07090C', fontWeight: '900', fontSize: 13 },
});
