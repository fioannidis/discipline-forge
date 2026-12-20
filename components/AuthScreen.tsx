import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@/lib/auth-context';

export function AuthScreen() {
  const { login, register, demoLogin } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(username, password);
      } else {
        await register(username, password, displayName);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const quickDemo = async () => {
    setError(null);
    setBusy(true);
    try {
      await demoLogin();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not connect to local server');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <Image source={require('../assets/stickers/stay_hard.png')} style={styles.logo} />
          </View>
          <Text style={styles.title}>DISCIPLINEFORGE</Text>
          <Text style={styles.subtitle}>
            Local-first training, habits &amp; mindset. Saved directly to your machine.
          </Text>

          <View style={styles.switchRow}>
            <TouchableOpacity
              style={[styles.switchBtn, mode === 'login' && styles.switchActive]}
              onPress={() => {
                setMode('login');
                setError(null);
              }}>
              <Text style={[styles.switchText, mode === 'login' && styles.switchTextActive]}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.switchBtn, mode === 'register' && styles.switchActive]}
              onPress={() => {
                setMode('register');
                setError(null);
              }}>
              <Text style={[styles.switchText, mode === 'register' && styles.switchTextActive]}>
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'register' && (
            <TextInput
              style={styles.input}
              placeholder="Display name (e.g. Filip)"
              placeholderTextColor="#6E7681"
              value={displayName}
              onChangeText={setDisplayName}
            />
          )}

          <TextInput
            style={styles.input}
            placeholder="Username (3-24 chars)"
            placeholderTextColor="#6E7681"
            autoCapitalize="none"
            value={username}
            onChangeText={setUsername}
          />
          <TextInput
            style={styles.input}
            placeholder="Password (min 4 chars)"
            placeholderTextColor="#6E7681"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity style={styles.primaryBtn} onPress={submit} disabled={busy}>
            {busy ? (
              <ActivityIndicator color="#07090C" />
            ) : (
              <Text style={styles.primaryText}>
                {mode === 'login' ? 'ENTER THE FORGE' : 'CREATE & START'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.demoBtn} onPress={quickDemo} disabled={busy}>
            <Text style={styles.demoText}>Quick Start: Local Athlete Profile</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#11151C',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#1F2633',
  },
  badgeRow: { alignItems: 'center', marginBottom: 12 },
  logo: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: '#00E676' },
  title: {
    color: '#F0F6FC',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    color: '#8B949E',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 19,
  },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: '#07090C',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  switchBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  switchActive: { backgroundColor: '#1C2330' },
  switchText: { color: '#8B949E', fontWeight: '700', fontSize: 13 },
  switchTextActive: { color: '#00E676' },
  input: {
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 12,
    color: '#F0F6FC',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  error: { color: '#FF6B6B', fontSize: 13, marginBottom: 12, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: '#00E676',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryText: { color: '#07090C', fontWeight: '900', fontSize: 15, letterSpacing: 1 },
  demoBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A3444',
    alignItems: 'center',
  },
  demoText: { color: '#E6EDF3', fontWeight: '700', fontSize: 13 },
});
