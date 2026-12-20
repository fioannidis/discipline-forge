import { Platform } from 'react-native';
import { Constraints, Exercise } from './data';

const TOKEN_KEY = 'df_auth_token';
let memoryToken: string | null = null;

export function getApiBase(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const port = window.location.port;
    if (port === '8787' || port === '') {
      return '';
    }
  }
  return 'http://127.0.0.1:8787';
}

export function getStoredToken(): string | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return memoryToken;
    }
  }
  return memoryToken;
}

export function setStoredToken(token: string | null): void {
  memoryToken = token;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (token) window.localStorage.setItem(TOKEN_KEY, token);
      else window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

export function getPhotoUrl(relativePath: string): string {
  const token = getStoredToken();
  const base = getApiBase();
  return `${base}${relativePath}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  category: string;
  xp: number;
  target: number;
  progress: number;
}

export interface UnlockedAchievement {
  id: string;
  title: string;
  unlocked_at: string;
}

export interface HabitItem {
  id: string;
  title: string;
  dates: string[];
}

export interface WorkoutEntry {
  id: string;
  date: string;
  timestamp: string;
  title: string;
  exercises: string[];
  duration_sec: number;
  notes: string;
  xp: number;
}

export interface ProgressPhoto {
  id: string;
  filename: string;
  url: string;
  caption: string;
  date: string;
  created_at: string;
}

export interface SecurityEvent {
  type: string;
  detail: string;
  at: string;
}

export interface UserState {
  username: string;
  created_at: string;
  profile: {
    display_name: string;
    focus: string;
    constraints: Constraints;
    daily_reminder_time: number;
    xp: number;
    level: number;
    next_level_xp: number;
    current_streak: number;
    best_streak: number;
    last_workout_date: string | null;
    hidden_exercises: string[];
    spotify_client_id: string;
  };
  security: {
    last_login: string | null;
    failed_attempts: number;
    max_attempts: number;
    events: SecurityEvent[];
  };
  habits: HabitItem[];
  workouts: WorkoutEntry[];
  custom_exercises: Exercise[];
  photos: ProgressPhoto[];
  achievements: UnlockedAchievement[];
  achievement_catalog: AchievementDef[];
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${getApiBase()}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({ error: 'Invalid server response' }));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  register: (username: string, password: string, display_name?: string) =>
    request<{ token: string; user: UserState }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, display_name }),
    }),
  login: (username: string, password: string) =>
    request<{ token: string; user: UserState }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  demoLogin: () =>
    request<{ token: string; user: UserState }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  logoutAll: () => request<{ ok: boolean }>('/api/auth/logout-all', { method: 'POST', body: '{}' }),
  getMe: () => request<UserState>('/api/me'),
  updateProfile: (payload: Partial<UserState['profile']>) =>
    request<{ user: UserState }>('/api/profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logWorkout: (payload: { title: string; exercises: string[]; duration_sec: number; notes?: string }) =>
    request<{ user: UserState; gained_xp: number; newly_unlocked: AchievementDef[] }>('/api/workouts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleHabit: (habit_id: string, date?: string) =>
    request<{ user: UserState; newly_unlocked: AchievementDef[] }>('/api/habits/toggle', {
      method: 'POST',
      body: JSON.stringify({ habit_id, date }),
    }),
  addHabit: (title: string) =>
    request<{ user: UserState }>('/api/habits', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  deleteHabit: (habit_id: string) =>
    request<{ user: UserState }>(`/api/habits/${habit_id}`, {
      method: 'DELETE',
    }),
  addExercise: (ex: Omit<Exercise, 'id'>) =>
    request<{ user: UserState; newly_unlocked: AchievementDef[] }>('/api/exercises', {
      method: 'POST',
      body: JSON.stringify(ex),
    }),
  updateExercise: (id: string, ex: Partial<Exercise>) =>
    request<{ user: UserState }>(`/api/exercises/${id}`, {
      method: 'PUT',
      body: JSON.stringify(ex),
    }),
  deleteExercise: (id: string) =>
    request<{ user: UserState }>(`/api/exercises/${id}`, {
      method: 'DELETE',
    }),
  uploadPhoto: (image_b64: string, caption: string) =>
    request<{ user: UserState; newly_unlocked: AchievementDef[] }>('/api/photos', {
      method: 'POST',
      body: JSON.stringify({ image_b64, caption }),
    }),
  deletePhoto: (id: string) =>
    request<{ user: UserState }>(`/api/photos/${id}`, {
      method: 'DELETE',
    }),
};
