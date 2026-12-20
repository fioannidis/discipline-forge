import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '@/lib/auth-context';
import { BUILTIN_EXERCISES, Exercise, filterExercises, getExerciseThumb, GOGGINS_CARDS } from '@/lib/data';

export default function ForgeScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const allExercises = useMemo<Exercise[]>(() => {
    return [...(user?.custom_exercises || []), ...BUILTIN_EXERCISES];
  }, [user?.custom_exercises]);

  const filtered = useMemo(() => {
    if (!user) return [];
    return filterExercises(allExercises, user.profile.constraints, user.profile.hidden_exercises);
  }, [allExercises, user]);

  if (!user) return null;

  const { profile } = user;
  const levelBase = (profile.level - 1) * 250;
  const pct = Math.min(100, Math.round(((profile.xp - levelBase) / 250) * 100));
  const dailyQuote = GOGGINS_CARDS[new Date().getDate() % GOGGINS_CARDS.length];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Hero Stats */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.greeting}>WELCOME BACK, {profile.display_name.toUpperCase()}</Text>
            <Text style={styles.focusTag}>
              Focus: {profile.focus.replace('_', ' ')}
              {profile.constraints.seated_only ? ' · Seated Only' : ''}
            </Text>
          </View>
          <View style={styles.streakPill}>
            <Ionicons name="flame" size={16} color="#FF6B35" />
            <Text style={styles.streakText}>{profile.current_streak}d streak</Text>
          </View>
        </View>

        <View style={styles.xpRow}>
          <Text style={styles.levelText}>LVL {profile.level}</Text>
          <Text style={styles.xpText}>
            {profile.xp} / {profile.next_level_xp} XP
          </Text>
        </View>
        <View style={styles.xpBarBg}>
          <View style={[styles.xpBarFill, { width: `${pct}%` }]} />
        </View>
      </View>

      {/* Primary App CTA -> Active Workout Screen */}
      <TouchableOpacity
        style={styles.startWorkoutBtn}
        onPress={() => router.push('/workout-active' as never)}
        activeOpacity={0.85}>
        <Ionicons name="play-circle" size={24} color="#07090C" />
        <View style={{ flex: 1 }}>
          <Text style={styles.startTitle}>START WORKOUT SESSION</Text>
          <Text style={styles.startSub}>
            {filtered.length} exercises ready · Live timer &amp; post-workout photo
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#07090C" />
      </TouchableOpacity>

      {/* Daily Goggins Strip -> Goggins Tab */}
      <TouchableOpacity
        style={styles.quoteCard}
        onPress={() => router.push('/(tabs)/motivation' as never)}
        activeOpacity={0.85}>
        <Image source={dailyQuote.sticker} style={styles.quoteImg} />
        <View style={{ flex: 1 }}>
          <Text style={styles.quoteTag}>{dailyQuote.tag}</Text>
          <Text style={styles.quoteText} numberOfLines={2}>
            &ldquo;{dailyQuote.quote}&rdquo;
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#6E7681" />
      </TouchableOpacity>

      {/* Today's Exercises -> Exercise Detail Screen */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>TODAY&apos;S PLAN ({filtered.length})</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/library' as never)}>
          <Text style={styles.linkText}>Open Library →</Text>
        </TouchableOpacity>
      </View>

      {filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No exercises match your current constraints. Adjust them in the Habits tab.
          </Text>
        </View>
      ) : (
        filtered.map((ex) => (
          <TouchableOpacity
            key={ex.id}
            style={styles.exCard}
            onPress={() => router.push(`/exercise/${ex.id}` as never)}
            activeOpacity={0.85}>
            <Image source={getExerciseThumb(ex)} style={styles.exThumb} />
            <View style={{ flex: 1 }}>
              <Text style={styles.exTitle}>{ex.title}</Text>
              <Text style={styles.exMeta}>
                {ex.sets_reps} · {ex.muscle} · {ex.type}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#484F58" />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 16, paddingBottom: 32, maxWidth: 920, width: '100%', alignSelf: 'center' },
  heroCard: {
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2633',
    marginBottom: 12,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  greeting: { color: '#F0F6FC', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  focusTag: { color: '#00E676', fontSize: 12, fontWeight: '700', marginTop: 3, textTransform: 'uppercase' },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1D1410',
    borderWidth: 1,
    borderColor: '#FF6B35',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  streakText: { color: '#FF6B35', fontWeight: '800', fontSize: 12 },
  xpRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, marginBottom: 6 },
  levelText: { color: '#F0F6FC', fontWeight: '800', fontSize: 12 },
  xpText: { color: '#8B949E', fontWeight: '700', fontSize: 12 },
  xpBarBg: { height: 8, backgroundColor: '#1C2330', borderRadius: 4, overflow: 'hidden' },
  xpBarFill: { height: '100%', backgroundColor: '#00E676' },
  startWorkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#00E676',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  startTitle: { color: '#07090C', fontSize: 15, fontWeight: '900', letterSpacing: 0.6 },
  startSub: { color: '#063B20', fontSize: 12, fontWeight: '700', marginTop: 2 },
  quoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#FF6B35',
    marginBottom: 16,
  },
  quoteImg: { width: 48, height: 48, borderRadius: 12 },
  quoteTag: { color: '#FF6B35', fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  quoteText: { color: '#E6EDF3', fontSize: 13, marginTop: 2, lineHeight: 18 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { color: '#8B949E', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  linkText: { color: '#00E676', fontSize: 12, fontWeight: '700' },
  emptyBox: { backgroundColor: '#11151C', padding: 20, borderRadius: 14 },
  emptyText: { color: '#8B949E', textAlign: 'center' },
  exCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#11151C',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1F2633',
  },
  exThumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#07090C' },
  exTitle: { color: '#F0F6FC', fontSize: 15, fontWeight: '800' },
  exMeta: { color: '#00E676', fontSize: 12, fontWeight: '700', marginTop: 2 },
});
