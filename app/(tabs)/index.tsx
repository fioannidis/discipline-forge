import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@/lib/auth-context';
import { BUILTIN_EXERCISES, Exercise, filterExercises, GOGGINS_CARDS } from '@/lib/data';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ForgeScreen() {
  const { user, logWorkout, addExercise } = useAuth();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSets, setNewSets] = useState('4 x 12');
  const [newMuscle, setNewMuscle] = useState('Arms');
  const [newSeated, setNewSeated] = useState(true);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const allExercises = useMemo<Exercise[]>(() => {
    return [...BUILTIN_EXERCISES, ...(user?.custom_exercises || [])];
  }, [user?.custom_exercises]);

  const filtered = useMemo(() => {
    if (!user) return [];
    return filterExercises(allExercises, user.profile.constraints);
  }, [allExercises, user]);

  if (!user) return null;

  const { profile } = user;
  const levelBase = (profile.level - 1) * 250;
  const pct = Math.min(100, Math.round(((profile.xp - levelBase) / 250) * 100));
  const dailyQuote = GOGGINS_CARDS[new Date().getDate() % GOGGINS_CARDS.length];

  const toggleEx = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const finishWorkout = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const doneList = selectedIds.length > 0 ? selectedIds : filtered.map((e) => e.title);
      await logWorkout(
        `${profile.focus.replace('_', ' ').toUpperCase()} Session`,
        doneList,
        elapsed,
        notes.trim()
      );
      setRunning(false);
      setElapsed(0);
      setSelectedIds([]);
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  const handleAddExercise = async () => {
    if (!newTitle.trim()) return;
    await addExercise({
      title: newTitle.trim(),
      type: 'dumbbell',
      seated: newSeated,
      sets_reps: newSets.trim() || '3 x 12',
      muscle: newMuscle.trim() || 'General',
      details: 'Custom exercise added to your local forge.',
    });
    setNewTitle('');
    setShowAdd(false);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Header Stats */}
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

      {/* Daily Goggins Strip */}
      <View style={styles.quoteCard}>
        <Image source={dailyQuote.sticker} style={styles.quoteImg} />
        <View style={{ flex: 1 }}>
          <Text style={styles.quoteTag}>{dailyQuote.tag}</Text>
          <Text style={styles.quoteText}>&ldquo;{dailyQuote.quote}&rdquo;</Text>
        </View>
      </View>

      {/* Active Session Bar */}
      <View style={styles.sessionBar}>
        <View>
          <Text style={styles.sessionLabel}>ACTIVE SESSION</Text>
          <Text style={styles.timer}>{formatTimer(elapsed)}</Text>
        </View>
        <View style={styles.sessionBtns}>
          <TouchableOpacity
            style={[styles.smallBtn, running ? styles.pauseBtn : styles.startBtn]}
            onPress={() => setRunning((r) => !r)}>
            <Text style={styles.smallBtnText}>{running ? 'PAUSE' : elapsed > 0 ? 'RESUME' : 'START'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.smallBtn, styles.finishBtn]}
            onPress={finishWorkout}
            disabled={saving}>
            <Text style={styles.finishBtnText}>{saving ? 'SAVING...' : 'COMPLETE & SAVE'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TextInput
        style={styles.noteInput}
        placeholder="Session notes (optional, e.g. +2.5kg on Hammer Curls)..."
        placeholderTextColor="#6E7681"
        value={notes}
        onChangeText={setNotes}
      />

      {/* Exercise List Header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>TODAY&apos;S FORGE ({filtered.length})</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowAdd((s) => !s)}>
          <Ionicons name={showAdd ? 'close' : 'add'} size={16} color="#00E676" />
          <Text style={styles.addBtnText}>{showAdd ? 'Cancel' : 'Add Exercise'}</Text>
        </TouchableOpacity>
      </View>

      {showAdd && (
        <View style={styles.addForm}>
          <TextInput
            style={styles.formInput}
            placeholder="Exercise name (e.g. Concentration Curl)"
            placeholderTextColor="#6E7681"
            value={newTitle}
            onChangeText={setNewTitle}
          />
          <View style={styles.formRow}>
            <TextInput
              style={[styles.formInput, { flex: 1 }]}
              placeholder="Sets x Reps"
              placeholderTextColor="#6E7681"
              value={newSets}
              onChangeText={setNewSets}
            />
            <TextInput
              style={[styles.formInput, { flex: 1 }]}
              placeholder="Muscle"
              placeholderTextColor="#6E7681"
              value={newMuscle}
              onChangeText={setNewMuscle}
            />
          </View>
          <TouchableOpacity
            style={styles.seatedRow}
            onPress={() => setNewSeated((s) => !s)}>
            <Ionicons
              name={newSeated ? 'checkbox' : 'square-outline'}
              size={20}
              color="#00E676"
            />
            <Text style={styles.seatedText}>Seated-friendly exercise</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveExBtn} onPress={handleAddExercise}>
            <Text style={styles.saveExText}>SAVE CUSTOM EXERCISE</Text>
          </TouchableOpacity>
        </View>
      )}

      {filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No exercises match your current constraints. Adjust them in the Habits tab.
          </Text>
        </View>
      ) : (
        filtered.map((ex) => {
          const checked = selectedIds.includes(ex.id);
          return (
            <TouchableOpacity
              key={ex.id}
              style={[styles.exCard, checked && styles.exCardDone]}
              onPress={() => toggleEx(ex.id)}
              activeOpacity={0.85}>
              <View style={styles.exTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exTitle}>{ex.title}</Text>
                  <Text style={styles.exMeta}>
                    {ex.sets_reps} · {ex.muscle} · {ex.type}
                    {ex.seated ? ' · seated' : ''}
                  </Text>
                </View>
                <Ionicons
                  name={checked ? 'checkmark-circle' : 'ellipse-outline'}
                  size={28}
                  color={checked ? '#00E676' : '#484F58'}
                />
              </View>
              <Text style={styles.exDetails}>{ex.details}</Text>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 16, paddingBottom: 40, maxWidth: 920, width: '100%', alignSelf: 'center' },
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
  quoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#FF6B35',
    marginBottom: 12,
  },
  quoteImg: { width: 54, height: 54, borderRadius: 12 },
  quoteTag: { color: '#FF6B35', fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  quoteText: { color: '#E6EDF3', fontSize: 13, marginTop: 2, lineHeight: 18 },
  sessionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2633',
    marginBottom: 10,
    flexWrap: 'wrap',
    gap: 10,
  },
  sessionLabel: { color: '#8B949E', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  timer: { color: '#F0F6FC', fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'] },
  sessionBtns: { flexDirection: 'row', gap: 8 },
  smallBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  startBtn: { backgroundColor: '#1F2633' },
  pauseBtn: { backgroundColor: '#FF6B35' },
  smallBtnText: { color: '#F0F6FC', fontWeight: '800', fontSize: 12 },
  finishBtn: { backgroundColor: '#00E676' },
  finishBtnText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  noteInput: {
    backgroundColor: '#11151C',
    borderWidth: 1,
    borderColor: '#1F2633',
    borderRadius: 12,
    color: '#F0F6FC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginBottom: 16,
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { color: '#8B949E', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnText: { color: '#00E676', fontWeight: '700', fontSize: 13 },
  addForm: {
    backgroundColor: '#11151C',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#263042',
    marginBottom: 14,
    gap: 10,
  },
  formRow: { flexDirection: 'row', gap: 8 },
  formInput: {
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 10,
    color: '#F0F6FC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  seatedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  seatedText: { color: '#E6EDF3', fontSize: 13, fontWeight: '600' },
  saveExBtn: { backgroundColor: '#00E676', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  saveExText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  emptyBox: { backgroundColor: '#11151C', padding: 20, borderRadius: 14 },
  emptyText: { color: '#8B949E', textAlign: 'center' },
  exCard: {
    backgroundColor: '#11151C',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1F2633',
    borderLeftWidth: 4,
    borderLeftColor: '#00E676',
  },
  exCardDone: { borderColor: '#00E676', backgroundColor: '#0D1914' },
  exTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  exTitle: { color: '#F0F6FC', fontSize: 16, fontWeight: '800' },
  exMeta: { color: '#00E676', fontSize: 12, fontWeight: '700', marginTop: 2 },
  exDetails: { color: '#8B949E', fontSize: 13, marginTop: 8, lineHeight: 19 },
});
