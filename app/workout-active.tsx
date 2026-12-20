import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@/lib/auth-context';
import { BUILTIN_EXERCISES, filterExercises, getExerciseThumb } from '@/lib/data';

function fmt(sec: number): string {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

export default function ActiveWorkoutScreen() {
  const router = useRouter();
  const { user, logWorkout, uploadPhoto } = useAuth();
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [rest, setRest] = useState(0);
  const [checked, setChecked] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [completedXp, setCompletedXp] = useState<number | null>(null);
  const [caption, setCaption] = useState('');
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (paused || completedXp !== null) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [paused, completedXp]);

  useEffect(() => {
    if (rest <= 0) return;
    const id = setTimeout(() => setRest((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [rest]);

  const exercises = useMemo(() => {
    if (!user) return [];
    const all = [...(user.custom_exercises || []), ...BUILTIN_EXERCISES];
    return filterExercises(all, user.profile.constraints, user.profile.hidden_exercises);
  }, [user]);

  if (!user) return null;

  const toggle = (id: string) => {
    setChecked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const finish = async () => {
    setSaving(true);
    try {
      const list = checked.length > 0 ? checked : exercises.map((e) => e.title);
      const xp = await logWorkout(
        `${user.profile.focus.replace('_', ' ').toUpperCase()} Session`,
        list,
        elapsed,
        notes.trim()
      );
      setCompletedXp(xp);
    } finally {
      setSaving(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setPhotoMsg('Photo must be under 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const b64 = typeof reader.result === 'string' ? reader.result : '';
      if (!b64) return;
      await uploadPhoto(b64, caption.trim() || 'Post-Workout Proof');
      setPhotoMsg('Photo saved to your Progress Gallery!');
    };
    reader.readAsDataURL(file);
  };

  if (completedXp !== null) {
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.summaryContent}>
        <View style={styles.summaryCard}>
          <Ionicons name="trophy" size={56} color="#00E676" />
          <Text style={styles.summaryTitle}>SESSION COMPLETE</Text>
          <Text style={styles.summaryXp}>+{completedXp} XP EARNED · {fmt(elapsed)}</Text>

          {Platform.OS === 'web' && (
            <View style={styles.uploadBox}>
              <Text style={styles.uploadLabel}>UPLOAD POST-WORKOUT PHOTO (OPTIONAL)</Text>
              <TextInput
                style={styles.input}
                placeholder="Caption (e.g. Day 14 arm pump)..."
                placeholderTextColor="#6E7681"
                value={caption}
                onChangeText={setCaption}
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={handleFile}
              />
              <TouchableOpacity style={styles.photoBtn} onPress={() => fileRef.current?.click()}>
                <Ionicons name="camera" size={18} color="#07090C" />
                <Text style={styles.photoBtnText}>Choose Progress Photo</Text>
              </TouchableOpacity>
              {photoMsg ? <Text style={styles.photoOk}>{photoMsg}</Text> : null}
            </View>
          )}

          <TouchableOpacity style={styles.doneBtn} onPress={() => router.replace('/(tabs)' as never)}>
            <Text style={styles.doneBtnText}>RETURN TO FORGE</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={22} color="#F0F6FC" />
          <Text style={styles.backText}>Exit</Text>
        </TouchableOpacity>
        <Text style={styles.clock}>{fmt(elapsed)}</Text>
        <TouchableOpacity style={styles.pauseBtn} onPress={() => setPaused((p) => !p)}>
          <Text style={styles.pauseText}>{paused ? 'Resume' : 'Pause'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.restBar}>
        <Text style={styles.restLabel}>REST: {rest > 0 ? `${rest}s` : 'OFF'}</Text>
        <View style={styles.restBtns}>
          {[60, 90].map((s) => (
            <TouchableOpacity key={s} style={styles.restChip} onPress={() => setRest(s)}>
              <Text style={styles.restChipText}>{s}s</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {exercises.map((ex) => {
        const on = checked.includes(ex.id);
        return (
          <TouchableOpacity
            key={ex.id}
            style={[styles.exRow, on && styles.exRowOn]}
            onPress={() => toggle(ex.id)}>
            <Image source={getExerciseThumb(ex)} style={styles.thumb} />
            <View style={{ flex: 1 }}>
              <Text style={styles.exTitle}>{ex.title}</Text>
              <Text style={styles.exMeta}>{ex.sets_reps} · {ex.muscle}</Text>
            </View>
            <Ionicons
              name={on ? 'checkmark-circle' : 'ellipse-outline'}
              size={28}
              color={on ? '#00E676' : '#484F58'}
            />
          </TouchableOpacity>
        );
      })}

      <TextInput
        style={styles.notes}
        placeholder="Workout notes (weights, PRs, how it felt)..."
        placeholderTextColor="#6E7681"
        value={notes}
        onChangeText={setNotes}
      />

      <TouchableOpacity style={styles.finishBtn} onPress={finish} disabled={saving}>
        <Text style={styles.finishText}>{saving ? 'SAVING...' : 'COMPLETE & SAVE WORKOUT'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 18, maxWidth: 800, width: '100%', alignSelf: 'center', paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#11151C',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1F2633',
    marginBottom: 12,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backText: { color: '#F0F6FC', fontWeight: '700' },
  clock: { color: '#00E676', fontSize: 28, fontWeight: '900', fontVariant: ['tabular-nums'] },
  pauseBtn: { backgroundColor: '#1F2633', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  pauseText: { color: '#F0F6FC', fontWeight: '800', fontSize: 12 },
  restBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#11151C',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 14,
  },
  restLabel: { color: '#FF6B35', fontWeight: '900', fontSize: 13 },
  restBtns: { flexDirection: 'row', gap: 8 },
  restChip: { backgroundColor: '#07090C', borderWidth: 1, borderColor: '#252E3D', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  restChipText: { color: '#F0F6FC', fontWeight: '800', fontSize: 12 },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#11151C',
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1F2633',
  },
  exRowOn: { borderColor: '#00E676', backgroundColor: '#0D1914' },
  thumb: { width: 46, height: 46, borderRadius: 10 },
  exTitle: { color: '#F0F6FC', fontSize: 15, fontWeight: '800' },
  exMeta: { color: '#00E676', fontSize: 12, fontWeight: '700', marginTop: 2 },
  notes: {
    backgroundColor: '#11151C',
    borderWidth: 1,
    borderColor: '#1F2633',
    borderRadius: 12,
    color: '#F0F6FC',
    padding: 12,
    fontSize: 13,
    marginTop: 6,
    marginBottom: 14,
  },
  finishBtn: { backgroundColor: '#00E676', borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  finishText: { color: '#07090C', fontWeight: '900', fontSize: 14, letterSpacing: 0.8 },
  summaryContent: { flexGrow: 1, justifyContent: 'center', padding: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  summaryCard: {
    backgroundColor: '#11151C',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#00E676',
    gap: 12,
  },
  summaryTitle: { color: '#F0F6FC', fontSize: 22, fontWeight: '900', letterSpacing: 1 },
  summaryXp: { color: '#00E676', fontSize: 14, fontWeight: '800' },
  uploadBox: { width: '100%', backgroundColor: '#07090C', borderRadius: 14, padding: 14, gap: 10, marginTop: 6 },
  uploadLabel: { color: '#8B949E', fontSize: 11, fontWeight: '900', textAlign: 'center' },
  input: {
    backgroundColor: '#11151C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 10,
    color: '#F0F6FC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#5AA7FF',
    paddingVertical: 11,
    borderRadius: 10,
  },
  photoBtnText: { color: '#07090C', fontWeight: '900', fontSize: 13 },
  photoOk: { color: '#00E676', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  doneBtn: { width: '100%', backgroundColor: '#00E676', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 6 },
  doneBtnText: { color: '#07090C', fontWeight: '900', fontSize: 14 },
});
