import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@/lib/auth-context';
import {
  BUILTIN_EXERCISES,
  Exercise,
  getExerciseThumb,
  MUSCLE_CATEGORIES,
  MuscleCategory,
  searchWgerExercises,
  WgerSuggestion,
} from '@/lib/data';

export default function LibraryScreen() {
  const router = useRouter();
  const { user, addExercise, updateExercise, deleteExercise, updateProfile } = useAuth();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | MuscleCategory>('All');
  const [webResults, setWebResults] = useState<WgerSuggestion[]>([]);
  const [searchingWeb, setSearchingWeb] = useState(false);
  const [webErr, setWebErr] = useState<string | null>(null);

  // Add / Edit form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [muscle, setMuscle] = useState('Arms');
  const [setsReps, setSetsReps] = useState('4 x 12');
  const [type, setType] = useState<Exercise['type']>('dumbbell');
  const [seated, setSeated] = useState(true);
  const [details, setDetails] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const customIds = useMemo(() => new Set((user?.custom_exercises || []).map((e) => e.id)), [user?.custom_exercises]);
  const hiddenIds = user?.profile.hidden_exercises || [];

  const allExercises = useMemo(() => {
    return [...(user?.custom_exercises || []), ...BUILTIN_EXERCISES];
  }, [user?.custom_exercises]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (category !== 'All') {
        const cat = (ex.category || ex.muscle || '').toLowerCase();
        if (!cat.includes(category.toLowerCase())) return false;
      }
      if (!q) return true;
      return `${ex.title} ${ex.muscle} ${ex.type}`.toLowerCase().includes(q);
    });
  }, [allExercises, category, query]);

  if (!user) return null;

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setMuscle('Arms');
    setSetsReps('4 x 12');
    setType('dumbbell');
    setSeated(true);
    setDetails('');
    setImageUrl('');
    setShowForm(true);
  };

  const openEdit = (ex: Exercise) => {
    setEditingId(ex.id);
    setTitle(ex.title);
    setMuscle(ex.muscle);
    setSetsReps(ex.sets_reps);
    setType(ex.type);
    setSeated(ex.seated);
    setDetails(ex.details);
    setImageUrl(ex.image_url || '');
    setShowForm(true);
  };

  const saveForm = async () => {
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      muscle: muscle.trim() || 'General',
      sets_reps: setsReps.trim() || '3 x 12',
      type,
      seated,
      details: details.trim() || 'Controlled eccentric, full range of motion.',
      image_url: imageUrl.trim(),
    };
    if (editingId && customIds.has(editingId)) {
      await updateExercise(editingId, payload);
    } else {
      await addExercise(payload);
    }
    setShowForm(false);
  };

  const toggleHideBuiltin = async (id: string) => {
    const next = hiddenIds.includes(id)
      ? hiddenIds.filter((x) => x !== id)
      : [...hiddenIds, id];
    await updateProfile({ hidden_exercises: next });
  };

  const runWebSearch = async () => {
    if (!query.trim()) return;
    setSearchingWeb(true);
    setWebErr(null);
    try {
      const res = await searchWgerExercises(query);
      setWebResults(res);
    } catch (e: unknown) {
      setWebErr(e instanceof Error ? e.message : 'Web search failed');
    } finally {
      setSearchingWeb(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>EXERCISE LIBRARY</Text>
          <Text style={styles.sub}>Lyfta-style catalog · Search local or pull from wger.de</Text>
        </View>
        <TouchableOpacity style={styles.newBtn} onPress={openNew}>
          <Ionicons name="add" size={16} color="#07090C" />
          <Text style={styles.newBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color="#6E7681" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises (e.g. curl, press, squat)..."
            placeholderTextColor="#6E7681"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={runWebSearch}
          />
          {query ? (
            <TouchableOpacity onPress={() => { setQuery(''); setWebResults([]); }}>
              <Ionicons name="close-circle" size={16} color="#6E7681" />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity style={styles.webBtn} onPress={runWebSearch} disabled={searchingWeb}>
          {searchingWeb ? (
            <ActivityIndicator size="small" color="#07090C" />
          ) : (
            <Text style={styles.webBtnText}>Web DB</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Muscle Category Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
        {MUSCLE_CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.catChip, category === cat && styles.catChipActive]}
            onPress={() => setCategory(cat)}>
            <Text style={[styles.catText, category === cat && styles.catTextActive]}>{cat}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Add / Edit Form */}
      {showForm && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>{editingId ? 'Edit Exercise' : 'Create Exercise'}</Text>
          <TextInput
            style={styles.input}
            placeholder="Exercise Name"
            placeholderTextColor="#6E7681"
            value={title}
            onChangeText={setTitle}
          />
          <View style={styles.row2}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Muscle (e.g. Biceps)"
              placeholderTextColor="#6E7681"
              value={muscle}
              onChangeText={setMuscle}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Sets x Reps (4 x 12)"
              placeholderTextColor="#6E7681"
              value={setsReps}
              onChangeText={setSetsReps}
            />
          </View>
          <View style={styles.typeRow}>
            {(['dumbbell', 'machine', 'cable', 'barbell', 'bodyweight'] as const).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.typeChip, type === t && styles.typeChipOn]}
                onPress={() => setType(t)}>
                <Text style={[styles.typeText, type === t && styles.typeTextOn]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={styles.input}
            placeholder="Image URL (optional)"
            placeholderTextColor="#6E7681"
            value={imageUrl}
            onChangeText={setImageUrl}
          />
          <TextInput
            style={styles.input}
            placeholder="Form cues / details"
            placeholderTextColor="#6E7681"
            value={details}
            onChangeText={setDetails}
          />
          <TouchableOpacity style={styles.seatedToggle} onPress={() => setSeated((s) => !s)}>
            <Ionicons name={seated ? 'checkbox' : 'square-outline'} size={20} color="#00E676" />
            <Text style={styles.seatedLabel}>Seated-friendly exercise</Text>
          </TouchableOpacity>
          <View style={styles.formActions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowForm(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={saveForm}>
              <Text style={styles.saveText}>{editingId ? 'SAVE CHANGES' : 'ADD EXERCISE'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Web DB Results */}
      {webErr ? <Text style={styles.err}>{webErr}</Text> : null}
      {webResults.length > 0 && (
        <View style={styles.webBox}>
          <Text style={styles.webHeader}>ONLINE RESULTS (WGER.DE)</Text>
          {webResults.map((w, idx) => (
            <View key={`${w.title}-${idx}`} style={styles.webRow}>
              {w.image_url ? (
                <Image source={{ uri: w.image_url }} style={styles.thumb} />
              ) : (
                <View style={styles.thumbFallback}>
                  <Ionicons name="globe-outline" size={20} color="#00E676" />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.exTitle}>{w.title}</Text>
                <Text style={styles.exMeta}>{w.category}</Text>
              </View>
              <TouchableOpacity
                style={styles.importBtn}
                onPress={() =>
                  addExercise({
                    title: w.title,
                    muscle: w.category,
                    type: 'dumbbell',
                    seated: true,
                    sets_reps: '3 x 12',
                    details: 'Imported from wger.de open exercise library.',
                    image_url: w.image_url,
                  })
                }>
                <Text style={styles.importText}>+ Add</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Local Library Cards */}
      {visible.map((ex) => {
        const isCustom = customIds.has(ex.id);
        const isHidden = hiddenIds.includes(ex.id);
        return (
          <View key={ex.id} style={[styles.card, isHidden && { opacity: 0.45 }]}>
            <TouchableOpacity
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
              onPress={() => router.push(`/exercise/${ex.id}` as never)}
              activeOpacity={0.85}>
              <Image source={getExerciseThumb(ex)} style={styles.thumb} />
              <View style={{ flex: 1 }}>
                <View style={styles.cardTop}>
                  <Text style={styles.exTitle}>{ex.title}</Text>
                  {isCustom ? <Text style={styles.customBadge}>CUSTOM</Text> : null}
                </View>
                <Text style={styles.exMeta}>
                  {ex.muscle} · {ex.sets_reps} · {ex.type}
                  {ex.seated ? ' · seated' : ''}
                </Text>
                <Text style={styles.exDetails} numberOfLines={2}>
                  {ex.details}
                </Text>
              </View>
            </TouchableOpacity>
            <View style={styles.cardActions}>
              {isCustom ? (
                <>
                  <TouchableOpacity onPress={() => openEdit(ex)} style={styles.iconBtn}>
                    <Ionicons name="create-outline" size={18} color="#5AA7FF" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteExercise(ex.id)} style={styles.iconBtn}>
                    <Ionicons name="trash-outline" size={18} color="#FF6B6B" />
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity onPress={() => toggleHideBuiltin(ex.id)} style={styles.iconBtn}>
                  <Ionicons
                    name={isHidden ? 'eye-outline' : 'eye-off-outline'}
                    size={18}
                    color={isHidden ? '#00E676' : '#6E7681'}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 16, paddingBottom: 40, maxWidth: 920, width: '100%', alignSelf: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { color: '#F0F6FC', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  sub: { color: '#8B949E', fontSize: 12, marginTop: 2 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#00E676',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  newBtnText: { color: '#07090C', fontWeight: '900', fontSize: 13 },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#11151C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, color: '#F0F6FC', paddingVertical: 10, fontSize: 14 },
  webBtn: { backgroundColor: '#5AA7FF', borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
  webBtnText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  catRow: { gap: 8, paddingBottom: 12 },
  catChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#11151C',
    borderWidth: 1,
    borderColor: '#1F2633',
  },
  catChipActive: { backgroundColor: '#0D1914', borderColor: '#00E676' },
  catText: { color: '#8B949E', fontSize: 12, fontWeight: '700' },
  catTextActive: { color: '#00E676' },
  formCard: {
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#263042',
    marginBottom: 14,
    gap: 10,
  },
  formTitle: { color: '#F0F6FC', fontSize: 15, fontWeight: '800' },
  row2: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 10,
    color: '#F0F6FC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#07090C', borderWidth: 1, borderColor: '#252E3D' },
  typeChipOn: { borderColor: '#00E676', backgroundColor: '#0D1914' },
  typeText: { color: '#8B949E', fontSize: 11, fontWeight: '700' },
  typeTextOn: { color: '#00E676' },
  seatedToggle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  seatedLabel: { color: '#E6EDF3', fontSize: 13, fontWeight: '600' },
  formActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#1F2633' },
  cancelText: { color: '#E6EDF3', fontWeight: '700', fontSize: 12 },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: '#00E676' },
  saveText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  err: { color: '#FF6B6B', fontSize: 12, marginBottom: 8 },
  webBox: {
    backgroundColor: '#11151C',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#5AA7FF',
    marginBottom: 14,
    gap: 10,
  },
  webHeader: { color: '#5AA7FF', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  webRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  importBtn: { backgroundColor: '#00E676', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  importText: { color: '#07090C', fontWeight: '900', fontSize: 12 },
  card: {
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
  thumb: { width: 54, height: 54, borderRadius: 12, backgroundColor: '#07090C' },
  thumbFallback: { width: 54, height: 54, borderRadius: 12, backgroundColor: '#07090C', alignItems: 'center', justifyContent: 'center' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exTitle: { color: '#F0F6FC', fontSize: 15, fontWeight: '800' },
  customBadge: { color: '#FF6B35', fontSize: 10, fontWeight: '900' },
  exMeta: { color: '#00E676', fontSize: 12, fontWeight: '700', marginTop: 2 },
  exDetails: { color: '#8B949E', fontSize: 12, marginTop: 3 },
  cardActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { padding: 7 },
});
