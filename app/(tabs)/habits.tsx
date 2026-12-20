import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '@/lib/auth-context';
import { ALL_MACHINES, FOCUS_OPTIONS } from '@/lib/data';

export default function HabitsScreen() {
  const { user, toggleHabit, addHabit, deleteHabit, updateProfile } = useAuth();
  const [newHabit, setNewHabit] = useState('');
  const [focus, setFocus] = useState(user?.profile.focus || 'arms_hypertrophy');
  const [seatedOnly, setSeatedOnly] = useState(user?.profile.constraints.seated_only ?? false);
  const [machines, setMachines] = useState<string[]>(user?.profile.constraints.machine_allowed || []);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const today = new Date().toISOString().slice(0, 10);

  const handleAddHabit = async () => {
    if (!newHabit.trim()) return;
    await addHabit(newHabit.trim());
    setNewHabit('');
  };

  const toggleMachine = (key: string) => {
    setMachines((prev) => (prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]));
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      await updateProfile({
        focus,
        constraints: { seated_only: seatedOnly, machine_allowed: machines },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>DAILY DISCIPLINE</Text>
      <Text style={styles.sub}>Every check earns +10 XP and persists locally across restarts.</Text>

      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Add a daily habit (e.g. Read 20 mins)..."
          placeholderTextColor="#6E7681"
          value={newHabit}
          onChangeText={setNewHabit}
          onSubmitEditing={handleAddHabit}
        />
        <TouchableOpacity style={styles.addBtn} onPress={handleAddHabit}>
          <Text style={styles.addBtnText}>ADD</Text>
        </TouchableOpacity>
      </View>

      {user.habits.map((h) => {
        const doneToday = h.dates.includes(today);
        return (
          <View key={h.id} style={[styles.habitRow, doneToday && styles.habitRowDone]}>
            <TouchableOpacity style={styles.habitTap} onPress={() => toggleHabit(h.id)}>
              <Ionicons
                name={doneToday ? 'checkbox' : 'square-outline'}
                size={24}
                color={doneToday ? '#00E676' : '#6E7681'}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.habitTitle, doneToday && styles.habitTitleDone]}>{h.title}</Text>
                <Text style={styles.habitCount}>{h.dates.length} total days completed</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => deleteHabit(h.id)} style={{ padding: 6 }}>
              <Ionicons name="trash-outline" size={18} color="#6E7681" />
            </TouchableOpacity>
          </View>
        );
      })}

      {/* Training Constraints */}
      <Text style={[styles.title, { marginTop: 24 }]}>TRAINING CONSTRAINTS</Text>
      <Text style={styles.sub}>Controls which exercises appear in your Forge tab.</Text>

      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardLabel}>Seated-Only Mode</Text>
            <Text style={styles.cardHint}>Hide standing exercises automatically.</Text>
          </View>
          <Switch
            value={seatedOnly}
            onValueChange={setSeatedOnly}
            trackColor={{ false: '#252E3D', true: '#00E676' }}
            thumbColor="#F0F6FC"
          />
        </View>

        <Text style={[styles.cardLabel, { marginTop: 14, marginBottom: 8 }]}>Primary Focus</Text>
        <View style={styles.chipWrap}>
          {FOCUS_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[styles.chip, focus === opt.key && styles.chipActive]}
              onPress={() => setFocus(opt.key)}>
              <Text style={[styles.chipText, focus === opt.key && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.cardLabel, { marginTop: 16, marginBottom: 8 }]}>Allowed Machines</Text>
        <View style={styles.chipWrap}>
          {ALL_MACHINES.map((m) => {
            const on = machines.includes(m.key);
            return (
              <TouchableOpacity
                key={m.key}
                style={[styles.chip, on && styles.chipActive]}
                onPress={() => toggleMachine(m.key)}>
                <Text style={[styles.chipText, on && styles.chipTextActive]}>{m.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={saveSettings} disabled={saving}>
          <Text style={styles.saveBtnText}>{saving ? 'SAVING...' : 'SAVE CONSTRAINTS'}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 16, paddingBottom: 40, maxWidth: 920, width: '100%', alignSelf: 'center' },
  title: { color: '#F0F6FC', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  sub: { color: '#8B949E', fontSize: 13, marginTop: 3, marginBottom: 14 },
  addRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  input: {
    flex: 1,
    backgroundColor: '#11151C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 12,
    color: '#F0F6FC',
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  addBtn: { backgroundColor: '#00E676', borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  addBtnText: { color: '#07090C', fontWeight: '900', fontSize: 13 },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#11151C',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1F2633',
  },
  habitRowDone: { borderColor: '#00E676', backgroundColor: '#0D1914' },
  habitTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  habitTitle: { color: '#F0F6FC', fontSize: 15, fontWeight: '700' },
  habitTitleDone: { color: '#00E676' },
  habitCount: { color: '#8B949E', fontSize: 11, marginTop: 2 },
  card: {
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2633',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardLabel: { color: '#F0F6FC', fontSize: 14, fontWeight: '800' },
  cardHint: { color: '#8B949E', fontSize: 12, marginTop: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
  },
  chipActive: { backgroundColor: '#0D1914', borderColor: '#00E676' },
  chipText: { color: '#8B949E', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#00E676' },
  saveBtn: {
    backgroundColor: '#00E676',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
  },
  saveBtnText: { color: '#07090C', fontWeight: '900', fontSize: 13, letterSpacing: 0.8 },
});
