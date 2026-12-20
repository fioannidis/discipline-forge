import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '@/lib/auth-context';
import {
  controlSpotify,
  disconnectSpotify,
  fetchSpotifyPlayback,
  getSavedSpotifyClientId,
  getSpotifyTokens,
  handleSpotifyCallbackIfPresent,
  SpotifyTrack,
  startSpotifyLogin,
} from '@/lib/spotify';

export function SpotifyBar() {
  const { user, updateProfile } = useAuth();
  const [connected, setConnected] = useState(Boolean(getSpotifyTokens()));
  const [showSetup, setShowSetup] = useState(false);
  const [clientId, setClientId] = useState(
    () => getSavedSpotifyClientId() || user?.profile.spotify_client_id || ''
  );
  const [track, setTrack] = useState<SpotifyTrack | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const t = await fetchSpotifyPlayback();
      setTrack(t);
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    handleSpotifyCallbackIfPresent().then((ok) => {
      if (ok) {
        setConnected(true);
        poll();
      }
    });
  }, [poll]);

  useEffect(() => {
    if (!connected) return;
    poll();
    const id = setInterval(poll, 5000);
    return () => clearInterval(id);
  }, [connected, poll]);

  if (Platform.OS !== 'web') return null;

  const connect = async () => {
    setErr(null);
    try {
      if (user && clientId.trim() && clientId.trim() !== user.profile.spotify_client_id) {
        await updateProfile({ spotify_client_id: clientId.trim() });
      }
      await startSpotifyLogin(clientId);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Spotify connection failed');
    }
  };

  const act = async (action: 'play' | 'pause' | 'next' | 'previous') => {
    setErr(null);
    try {
      await controlSpotify(action);
      setTimeout(poll, 400);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Control failed');
    }
  };

  if (!connected) {
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.left}>
            <Ionicons name="musical-notes" size={20} color="#1DB954" />
            <View>
              <Text style={styles.title}>SPOTIFY CONTROL (100% LOCAL)</Text>
              <Text style={styles.sub}>Direct browser-to-Spotify PKCE · zero cloud servers</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.setupBtn} onPress={() => setShowSetup((s) => !s)}>
            <Text style={styles.setupBtnText}>{showSetup ? 'Close' : 'Connect'}</Text>
          </TouchableOpacity>
        </View>

        {showSetup && (
          <View style={styles.setupBox}>
            <Text style={styles.hint}>
              100% local: create a free app at developer.spotify.com, add{' '}
              <Text style={styles.mono}>{typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8787'}</Text>{' '}
              as Redirect URI, and paste your Client ID below:
            </Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Spotify Client ID..."
                placeholderTextColor="#6E7681"
                value={clientId}
                onChangeText={setClientId}
              />
              <TouchableOpacity style={styles.connectBtn} onPress={connect}>
                <Text style={styles.connectBtnText}>AUTHORIZE</Text>
              </TouchableOpacity>
            </View>
            {err ? <Text style={styles.err}>{err}</Text> : null}
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.left, { flex: 1 }]}>
          {track?.cover_url ? (
            <Image source={{ uri: track.cover_url }} style={styles.cover} />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Ionicons name="musical-note" size={20} color="#1DB954" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.trackName} numberOfLines={1}>
              {track ? track.name : 'Nothing playing on Spotify'}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {track ? `${track.artist} · ${track.device_name}` : 'Start a track on Spotify · 100% local PKCE'}
            </Text>
          </View>
        </View>
        <View style={styles.controls}>
          <TouchableOpacity onPress={() => act('previous')} style={styles.ctrlBtn}>
            <Ionicons name="play-skip-back" size={18} color="#F0F6FC" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => act(track?.is_playing ? 'pause' : 'play')}
            style={[styles.ctrlBtn, styles.playBtn]}>
            <Ionicons name={track?.is_playing ? 'pause' : 'play'} size={18} color="#07090C" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => act('next')} style={styles.ctrlBtn}>
            <Ionicons name="play-skip-forward" size={18} color="#F0F6FC" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              disconnectSpotify();
              setConnected(false);
              setTrack(null);
            }}
            style={styles.ctrlBtn}>
            <Ionicons name="close-circle-outline" size={18} color="#6E7681" />
          </TouchableOpacity>
        </View>
      </View>
      {err ? <Text style={styles.err}>{err}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1F2633',
    borderLeftWidth: 4,
    borderLeftColor: '#1DB954',
    marginBottom: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: '#F0F6FC', fontSize: 12, fontWeight: '900', letterSpacing: 0.6 },
  sub: { color: '#8B949E', fontSize: 11, marginTop: 1 },
  setupBtn: {
    backgroundColor: '#1DB954',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  setupBtnText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  setupBox: { marginTop: 10, gap: 8 },
  hint: { color: '#8B949E', fontSize: 11, lineHeight: 16 },
  mono: { color: '#00E676', fontWeight: '700' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 10,
    color: '#F0F6FC',
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  connectBtn: { backgroundColor: '#1DB954', borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' },
  connectBtnText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  cover: { width: 42, height: 42, borderRadius: 8 },
  coverPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#07090C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackName: { color: '#F0F6FC', fontSize: 13, fontWeight: '800' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctrlBtn: { padding: 7, borderRadius: 8, backgroundColor: '#1C2330' },
  playBtn: { backgroundColor: '#1DB954' },
  err: { color: '#FF6B6B', fontSize: 11, marginTop: 6 },
});
