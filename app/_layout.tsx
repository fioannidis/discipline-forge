import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import 'react-native-reanimated';

import { AuthScreen } from '@/components/AuthScreen';
import { SpotifyDock } from '@/components/SpotifyBar';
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
    <View style={styles.shell}>
      {banner ? (
        <TouchableOpacity style={styles.banner} onPress={clearBanner} activeOpacity={0.85}>
          <Text style={styles.bannerText}>{banner}</Text>
        </TouchableOpacity>
      ) : null}
      <View style={styles.mainArea}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#07090C' } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="workout-active" />
          <Stack.Screen name="exercise/[id]" />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
      </View>
      <SpotifyDock />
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
  shell: { flex: 1, backgroundColor: '#07090C' },
  mainArea: { flex: 1, minHeight: 0 },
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
