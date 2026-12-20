import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '@/lib/auth-context';
import { BUILTIN_EXERCISES, getExerciseThumb } from '@/lib/data';

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [restSec, setRestSec] = useState(0);

  useEffect(() => {
    if (restSec <= 0) return;
    const t = setTimeout(() => setRestSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [restSec]);

  const exercise = useMemo(() => {
    const all = [...(user?.custom_exercises || []), ...BUILTIN_EXERCISES];
    return all.find((e) => e.id === id) || BUILTIN_EXERCISES[0];
  }, [id, user?.custom_exercises]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color="#F0F6FC" />
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>

      <View style={styles.hero}>
        <Image source={getExerciseThumb(exercise)} style={styles.img} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{exercise.title}</Text>
          <Text style={styles.meta}>
            {exercise.muscle} · {exercise.sets_reps}
          </Text>
          <View style={styles.badges}>
            <Text style={styles.badge}>{exercise.type.toUpperCase()}</Text>
            <Text style={styles.badge}>{exercise.seated ? 'SEATED' : 'STANDING'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>FORM CUES</Text>
        <Text style={styles.cardText}>{exercise.details}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>REST TIMER</Text>
        <Text style={styles.restClock}>
          {restSec > 0 ? `${Math.floor(restSec / 60)}:${String(restSec % 60).padStart(2, '0')}` : 'Ready'}
        </Text>
        <View style={styles.restRow}>
          {[60, 90, 120].map((sec) => (
            <TouchableOpacity key={sec} style={styles.restBtn} onPress={() => setRestSec(sec)}>
              <Text style={styles.restBtnText}>{sec}s</Text>
            </TouchableOpacity>
          ))}
          {restSec > 0 && (
            <TouchableOpacity style={[styles.restBtn, styles.stopBtn]} onPress={() => setRestSec(0)}>
              <Text style={[styles.restBtnText, { color: '#FF6B6B' }]}>Reset</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <TouchableOpacity style={styles.startBtn} onPress={() => router.push('/workout-active' as never)}>
        <Ionicons name="flame" size={18} color="#07090C" />
        <Text style={styles.startBtnText}>START WORKOUT SESSION</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 18, maxWidth: 760, width: '100%', alignSelf: 'center', paddingBottom: 40 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  backText: { color: '#F0F6FC', fontSize: 15, fontWeight: '700' },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: '#11151C',
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1F2633',
    marginBottom: 14,
  },
  img: { width: 88, height: 88, borderRadius: 18, backgroundColor: '#07090C' },
  title: { color: '#F0F6FC', fontSize: 22, fontWeight: '900' },
  meta: { color: '#00E676', fontSize: 14, fontWeight: '700', marginTop: 4 },
  badges: { flexDirection: 'row', gap: 8, marginTop: 8 },
  badge: {
    color: '#8B949E',
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    fontSize: 11,
    fontWeight: '800',
  },
  card: {
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2633',
    marginBottom: 14,
  },
  cardLabel: { color: '#8B949E', fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 8 },
  cardText: { color: '#E6EDF3', fontSize: 15, lineHeight: 22 },
  restClock: { color: '#F0F6FC', fontSize: 32, fontWeight: '900', marginBottom: 10 },
  restRow: { flexDirection: 'row', gap: 8 },
  restBtn: {
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#00E676',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  stopBtn: { borderColor: '#FF6B6B' },
  restBtnText: { color: '#00E676', fontWeight: '800', fontSize: 13 },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#00E676',
    paddingVertical: 15,
    borderRadius: 14,
    marginTop: 6,
  },
  startBtnText: { color: '#07090C', fontWeight: '900', fontSize: 14, letterSpacing: 0.8 },
});
