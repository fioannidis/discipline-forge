import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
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

export function SpotifyDock() {
  const { user, updateProfile } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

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
      // ignore transient errors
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

  return (
    <View style={[styles.dock, isDesktop ? styles.dockDesktop : styles.dockMobile]}>
      {showSetup && !connected && (
        <View style={styles.setupDrawer}>
          <Text style={styles.hint}>
            100% local PKCE (no cloud server). Add{' '}
            <Text style={styles.mono}>
              {typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8787'}
            </Text>{' '}
            as Redirect URI in Spotify Developer Dashboard:
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Paste Spotify Client ID..."
              placeholderTextColor="#6E7681"
              value={clientId}
              onChangeText={setClientId}
            />
            <TouchableOpacity style={styles.connectBtn} onPress={connect}>
              <Text style={styles.connectBtnText}>GO</Text>
            </TouchableOpacity>
          </View>
          {err ? <Text style={styles.err}>{err}</Text> : null}
        </View>
      )}

      {!connected ? (
        <View style={styles.row}>
          <View style={styles.left}>
            <Ionicons name="musical-notes" size={18} color="#1DB954" />
            <Text style={styles.title} numberOfLines={1}>
              Spotify · 100% Local
            </Text>
          </View>
          <TouchableOpacity style={styles.setupBtn} onPress={() => setShowSetup((s) => !s)}>
            <Text style={styles.setupBtnText}>{showSetup ? 'Close' : 'Connect Spotify'}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.row}>
          <View style={[styles.left, { flex: 1 }]}>
            {track?.cover_url ? (
              <Image source={{ uri: track.cover_url }} style={styles.cover} />
            ) : (
              <View style={styles.coverPlaceholder}>
                <Ionicons name="musical-note" size={16} color="#1DB954" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.trackName} numberOfLines={1}>
                {track ? track.name : 'Nothing playing'}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {track ? `${track.artist} · ${track.device_name}` : '100% local PKCE'}
              </Text>
            </View>
          </View>
          <View style={styles.controls}>
            <TouchableOpacity onPress={() => act('previous')} style={styles.ctrlBtn}>
              <Ionicons name="play-skip-back" size={15} color="#F0F6FC" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => act(track?.is_playing ? 'pause' : 'play')}
              style={[styles.ctrlBtn, styles.playBtn]}>
              <Ionicons name={track?.is_playing ? 'pause' : 'play'} size={15} color="#07090C" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => act('next')} style={styles.ctrlBtn}>
              <Ionicons name="play-skip-forward" size={15} color="#F0F6FC" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                disconnectSpotify();
                setConnected(false);
                setTrack(null);
              }}
              style={styles.ctrlBtn}>
              <Ionicons name="close" size={15} color="#6E7681" />
            </TouchableOpacity>
          </View>
        </View>
      )}
      {connected && err ? <Text style={styles.err}>{err}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    backgroundColor: '#0D1117',
    borderTopWidth: 1,
    borderTopColor: '#1F2633',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dockDesktop: {
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  dockMobile: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  title: { color: '#E6EDF3', fontSize: 12, fontWeight: '800' },
  sub: { color: '#8B949E', fontSize: 11 },
  setupBtn: {
    backgroundColor: '#1DB954',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  setupBtnText: { color: '#07090C', fontWeight: '900', fontSize: 11 },
  setupDrawer: {
    backgroundColor: '#11151C',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1DB954',
    gap: 6,
  },
  hint: { color: '#8B949E', fontSize: 11, lineHeight: 15 },
  mono: { color: '#00E676', fontWeight: '700' },
  inputRow: { flexDirection: 'row', gap: 6 },
  input: {
    flex: 1,
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 8,
    color: '#F0F6FC',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
  },
  connectBtn: { backgroundColor: '#1DB954', borderRadius: 8, paddingHorizontal: 14, justifyContent: 'center' },
  connectBtnText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  cover: { width: 36, height: 36, borderRadius: 6 },
  coverPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: '#161B22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackName: { color: '#F0F6FC', fontSize: 13, fontWeight: '800' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctrlBtn: { padding: 7, borderRadius: 16, backgroundColor: '#161B22' },
  playBtn: { backgroundColor: '#1DB954' },
  err: { color: '#FF6B6B', fontSize: 11, marginTop: 4 },
});
