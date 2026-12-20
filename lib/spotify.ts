import { Platform } from 'react-native';

const SP_TOKEN_KEY = 'df_spotify_token';
const SP_VERIFIER_KEY = 'df_spotify_verifier';
const SP_CLIENT_KEY = 'df_spotify_client_id';

export interface SpotifyTrack {
  is_playing: boolean;
  name: string;
  artist: string;
  album: string;
  cover_url: string;
  progress_ms: number;
  duration_ms: number;
  device_name: string;
}

interface StoredSpotify {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
}

function lsGet(k: string): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
}

function lsSet(k: string, v: string | null): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    if (v === null) window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, v);
  } catch {
    // ignore
  }
}

export function getSavedSpotifyClientId(): string {
  return lsGet(SP_CLIENT_KEY) || '';
}

export function saveSpotifyClientId(id: string): void {
  lsSet(SP_CLIENT_KEY, id.trim() || null);
}

export function getSpotifyTokens(): StoredSpotify | null {
  const raw = lsGet(SP_TOKEN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSpotify;
  } catch {
    return null;
  }
}

export function disconnectSpotify(): void {
  lsSet(SP_TOKEN_KEY, null);
  lsSet(SP_VERIFIER_KEY, null);
}

function b64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function startSpotifyLogin(clientId: string): Promise<void> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    throw new Error('Spotify local PKCE login is supported on Web.');
  }
  const cleanId = clientId.trim();
  if (!cleanId) throw new Error('Enter your Spotify App Client ID first.');
  saveSpotifyClientId(cleanId);

  const rand = new Uint8Array(64);
  window.crypto.getRandomValues(rand);
  const verifier = b64url(rand.buffer);
  lsSet(SP_VERIFIER_KEY, verifier);

  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = b64url(digest);
  const redirectUri = window.location.origin;

  const params = new URLSearchParams({
    client_id: cleanId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: 'user-read-playback-state user-modify-playback-state user-read-currently-playing',
  });
  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function handleSpotifyCallbackIfPresent(): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return false;

  const verifier = lsGet(SP_VERIFIER_KEY);
  const clientId = getSavedSpotifyClientId();
  if (!verifier || !clientId) return false;

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: window.location.origin,
    code_verifier: verifier,
  });
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) return false;
  const data = await res.json();
  lsSet(
    SP_TOKEN_KEY,
    JSON.stringify({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + (data.expires_in || 3600) * 1000,
    })
  );
  lsSet(SP_VERIFIER_KEY, null);
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  window.history.replaceState({}, '', url.pathname + url.search);
  return true;
}

async function getValidAccessToken(): Promise<string | null> {
  const tok = getSpotifyTokens();
  if (!tok) return null;
  if (Date.now() < tok.expires_at - 60_000) {
    return tok.access_token;
  }
  const clientId = getSavedSpotifyClientId();
  if (!tok.refresh_token || !clientId) return null;
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: tok.refresh_token,
    }).toString(),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const updated: StoredSpotify = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || tok.refresh_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000,
  };
  lsSet(SP_TOKEN_KEY, JSON.stringify(updated));
  return updated.access_token;
}

export async function fetchSpotifyPlayback(): Promise<SpotifyTrack | null> {
  const token = await getValidAccessToken();
  if (!token) return null;
  const res = await fetch('https://api.spotify.com/v1/me/player', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 204 || !res.ok) return null;
  const data = await res.json();
  if (!data?.item) return null;
  return {
    is_playing: Boolean(data.is_playing),
    name: data.item.name || 'Unknown Track',
    artist: (data.item.artists || []).map((a: { name: string }) => a.name).join(', '),
    album: data.item.album?.name || '',
    cover_url: data.item.album?.images?.[0]?.url || '',
    progress_ms: data.progress_ms || 0,
    duration_ms: data.item.duration_ms || 1,
    device_name: data.device?.name || 'Spotify',
  };
}

export async function controlSpotify(action: 'play' | 'pause' | 'next' | 'previous'): Promise<void> {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Spotify not connected');
  const method = action === 'play' || action === 'pause' ? 'PUT' : 'POST';
  const res = await fetch(`https://api.spotify.com/v1/me/player/${action}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Open Spotify on a device first (Premium required for remote control).');
  }
}
