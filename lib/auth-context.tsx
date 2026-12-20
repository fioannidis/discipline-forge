import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AchievementDef, api, getStoredToken, setStoredToken, UserState } from './api';
import { Exercise } from './data';

interface AuthContextValue {
  user: UserState | null;
  loading: boolean;
  banner: string | null;
  clearBanner: () => void;
  login: (u: string, p: string) => Promise<void>;
  register: (u: string, p: string, name?: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  logout: () => void;
  logoutAll: () => Promise<void>;
  updateProfile: (p: Partial<UserState['profile']>) => Promise<void>;
  logWorkout: (title: string, exercises: string[], durationSec: number, notes?: string) => Promise<number>;
  toggleHabit: (id: string) => Promise<void>;
  addHabit: (title: string) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  addExercise: (ex: Omit<Exercise, 'id'>) => Promise<void>;
  updateExercise: (id: string, ex: Partial<Exercise>) => Promise<void>;
  deleteExercise: (id: string) => Promise<void>;
  uploadPhoto: (image_b64: string, caption: string) => Promise<void>;
  deletePhoto: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserState | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const notifyUnlocked = useCallback((items: AchievementDef[], extra?: string) => {
    if (items && items.length > 0) {
      setBanner(`Achievement Unlocked: ${items.map((i) => i.title).join(', ')}!`);
    } else if (extra) {
      setBanner(extra);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .getMe()
      .then((u) => setUser(u))
      .catch(() => setStoredToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (u: string, p: string) => {
    const res = await api.login(u, p);
    setStoredToken(res.token);
    setUser(res.user);
  };

  const register = async (u: string, p: string, name?: string) => {
    const res = await api.register(u, p, name);
    setStoredToken(res.token);
    setUser(res.user);
  };

  const demoLogin = async () => {
    const res = await api.demoLogin();
    setStoredToken(res.token);
    setUser(res.user);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  const logoutAll = async () => {
    await api.logoutAll();
    logout();
  };

  const updateProfile = async (payload: Partial<UserState['profile']>) => {
    const res = await api.updateProfile(payload);
    setUser(res.user);
    setBanner('Saved to local disk.');
  };

  const logWorkout = async (title: string, exercises: string[], durationSec: number, notes?: string) => {
    const res = await api.logWorkout({ title, exercises, duration_sec: durationSec, notes });
    setUser(res.user);
    notifyUnlocked(res.newly_unlocked, `Workout saved! +${res.gained_xp} XP`);
    return res.gained_xp;
  };

  const toggleHabit = async (id: string) => {
    const res = await api.toggleHabit(id);
    setUser(res.user);
    if (res.newly_unlocked.length > 0) notifyUnlocked(res.newly_unlocked);
  };

  const addHabit = async (title: string) => {
    const res = await api.addHabit(title);
    setUser(res.user);
  };

  const deleteHabit = async (id: string) => {
    const res = await api.deleteHabit(id);
    setUser(res.user);
  };

  const addExercise = async (ex: Omit<Exercise, 'id'>) => {
    const res = await api.addExercise(ex);
    setUser(res.user);
    notifyUnlocked(res.newly_unlocked, `Added "${ex.title}" to your library.`);
  };

  const updateExercise = async (id: string, ex: Partial<Exercise>) => {
    const res = await api.updateExercise(id, ex);
    setUser(res.user);
    setBanner('Exercise updated.');
  };

  const deleteExercise = async (id: string) => {
    const res = await api.deleteExercise(id);
    setUser(res.user);
    setBanner('Exercise deleted.');
  };

  const uploadPhoto = async (image_b64: string, caption: string) => {
    const res = await api.uploadPhoto(image_b64, caption);
    setUser(res.user);
    notifyUnlocked(res.newly_unlocked, 'Progress photo saved locally!');
  };

  const deletePhoto = async (id: string) => {
    const res = await api.deletePhoto(id);
    setUser(res.user);
    setBanner('Photo deleted.');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        banner,
        clearBanner: () => setBanner(null),
        login,
        register,
        demoLogin,
        logout,
        logoutAll,
        updateProfile,
        logWorkout,
        toggleHabit,
        addHabit,
        deleteHabit,
        addExercise,
        updateExercise,
        deleteExercise,
        uploadPhoto,
        deletePhoto,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
