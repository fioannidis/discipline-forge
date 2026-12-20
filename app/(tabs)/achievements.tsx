import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getApiBase, getStoredToken } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function AchievementsScreen() {
  const { user, logout } = useAuth();
  if (!user) return null;

  const unlockedMap = new Map(user.achievements.map((a) => [a.id, a.unlocked_at]));

  const handleExport = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const blob = new Blob([JSON.stringify(user, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `disciplineforge-${user.username}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const t = getStoredToken();
      if (t) {
        void fetch(`${getApiBase()}/api/export`, { headers: { Authorization: `Bearer ${t}` } });
      }
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Profile Summary */}
      <View style={styles.topCard}>
        <View>
          <Text style={styles.name}>{user.profile.display_name}</Text>
          <Text style={styles.meta}>
            @{user.username} · Best Streak: {user.profile.best_streak}d · {user.workouts.length} Workouts
          </Text>
        </View>
        <View style={styles.topBtns}>
          <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
            <Ionicons name="download-outline" size={16} color="#00E676" />
            <Text style={styles.exportText}>Backup</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <Ionicons name="log-out-outline" size={16} color="#FF6B6B" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Achievements */}
      <Text style={styles.sectionTitle}>
        ACHIEVEMENTS ({user.achievements.length}/{user.achievement_catalog.length})
      </Text>
      <View style={styles.grid}>
        {user.achievement_catalog.map((ach) => {
          const unlockedAt = unlockedMap.get(ach.id);
          return (
            <View key={ach.id} style={[styles.achCard, unlockedAt ? styles.achUnlocked : styles.achLocked]}>
              <View style={styles.achTop}>
                <Ionicons
                  name={unlockedAt ? 'trophy' : 'lock-closed'}
                  size={22}
                  color={unlockedAt ? '#00E676' : '#484F58'}
                />
                <Text style={styles.achXp}>+{ach.xp} XP</Text>
              </View>
              <Text style={styles.achTitle}>{ach.title}</Text>
              <Text style={styles.achDesc}>{ach.desc}</Text>
              <Text style={styles.achStatus}>
                {unlockedAt ? `Unlocked ${unlockedAt.slice(0, 10)}` : 'Locked'}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Workout History */}
      <Text style={[styles.sectionTitle, { marginTop: 22 }]}>
        WORKOUT HISTORY ({user.workouts.length})
      </Text>
      {user.workouts.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No workouts logged yet. Complete a session in the Forge tab!</Text>
        </View>
      ) : (
        user.workouts.map((w) => (
          <View key={w.id} style={styles.historyCard}>
            <View style={styles.historyTop}>
              <Text style={styles.historyTitle}>{w.title}</Text>
              <Text style={styles.historyXp}>+{w.xp} XP</Text>
            </View>
            <Text style={styles.historyMeta}>
              {w.date} · {Math.max(1, Math.round(w.duration_sec / 60))} min · {w.exercises.length} exercises
            </Text>
            {w.notes ? <Text style={styles.historyNote}>{w.notes}</Text> : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 16, paddingBottom: 40, maxWidth: 920, width: '100%', alignSelf: 'center' },
  topCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2633',
    marginBottom: 18,
    flexWrap: 'wrap',
    gap: 10,
  },
  name: { color: '#F0F6FC', fontSize: 18, fontWeight: '900' },
  meta: { color: '#8B949E', fontSize: 12, marginTop: 3 },
  topBtns: { flexDirection: 'row', gap: 8 },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#00E676',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  exportText: { color: '#00E676', fontWeight: '800', fontSize: 12 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#FF6B6B',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  logoutText: { color: '#FF6B6B', fontWeight: '800', fontSize: 12 },
  sectionTitle: { color: '#8B949E', fontSize: 12, fontWeight: '900', letterSpacing: 1, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  achCard: {
    flexGrow: 1,
    flexBasis: 195,
    backgroundColor: '#11151C',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  achUnlocked: { borderColor: '#00E676', backgroundColor: '#0D1914' },
  achLocked: { borderColor: '#1F2633', opacity: 0.7 },
  achTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  achXp: { color: '#FF6B35', fontWeight: '800', fontSize: 11 },
  achTitle: { color: '#F0F6FC', fontSize: 15, fontWeight: '800' },
  achDesc: { color: '#8B949E', fontSize: 12, marginTop: 4, lineHeight: 17 },
  achStatus: { color: '#00E676', fontSize: 11, fontWeight: '700', marginTop: 8 },
  emptyBox: { backgroundColor: '#11151C', borderRadius: 14, padding: 18 },
  emptyText: { color: '#8B949E', textAlign: 'center', fontSize: 13 },
  historyCard: {
    backgroundColor: '#11151C',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1F2633',
  },
  historyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyTitle: { color: '#F0F6FC', fontSize: 15, fontWeight: '800' },
  historyXp: { color: '#00E676', fontSize: 12, fontWeight: '800' },
  historyMeta: { color: '#8B949E', fontSize: 12, marginTop: 4 },
  historyNote: { color: '#C9D1D9', fontSize: 12, marginTop: 6, fontStyle: 'italic' },
});
