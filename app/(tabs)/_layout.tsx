import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, usePathname, useRouter } from 'expo-router';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useAuth } from '@/lib/auth-context';

const NAV_ITEMS = [
  { name: 'index', route: '/(tabs)', label: 'Forge', icon: 'flame' as const },
  { name: 'library', route: '/(tabs)/library', label: 'Library', icon: 'barbell' as const },
  { name: 'habits', route: '/(tabs)/habits', label: 'Habits', icon: 'checkbox' as const },
  { name: 'motivation', route: '/(tabs)/motivation', label: 'Goggins', icon: 'flash' as const },
  { name: 'achievements', route: '/(tabs)/achievements', label: 'Trophies', icon: 'trophy' as const },
];

export default function TabLayout() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();

  const isActive = (name: string) => {
    if (name === 'index') return pathname === '/' || pathname === '/(tabs)' || pathname === '/index';
    return pathname.includes(name);
  };

  return (
    <View style={styles.root}>
      {isDesktop && (
        <View style={styles.sidebar}>
          <View style={styles.brandRow}>
            <Image source={require('../../assets/stickers/stay_hard.png')} style={styles.brandIcon} />
            <View>
              <Text style={styles.brandTitle}>DISCIPLINE</Text>
              <Text style={styles.brandSub}>FORGE</Text>
            </View>
          </View>

          {user && (
            <View style={styles.userPill}>
              <Text style={styles.userName} numberOfLines={1}>
                {user.profile.display_name}
              </Text>
              <Text style={styles.userStats}>
                LVL {user.profile.level} · {user.profile.current_streak}d streak
              </Text>
            </View>
          )}

          <View style={styles.navList}>
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.name);
              return (
                <TouchableOpacity
                  key={item.name}
                  style={[styles.navBtn, active && styles.navBtnActive]}
                  onPress={() => router.replace(item.route as never)}>
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={active ? '#00E676' : '#8B949E'}
                  />
                  <Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.content}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: '#00E676',
            tabBarInactiveTintColor: '#6E7681',
            tabBarStyle: isDesktop
              ? { display: 'none' }
              : {
                  backgroundColor: '#0D1117',
                  borderTopColor: '#1F2633',
                  height: 60,
                  paddingBottom: 6,
                  paddingTop: 6,
                },
            tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
          }}>
          <Tabs.Screen
            name="index"
            options={{
              title: 'Forge',
              tabBarIcon: ({ color, size }) => <Ionicons name="flame" size={size} color={color} />,
            }}
          />
          <Tabs.Screen
            name="library"
            options={{
              title: 'Library',
              tabBarIcon: ({ color, size }) => <Ionicons name="barbell" size={size} color={color} />,
            }}
          />
          <Tabs.Screen
            name="habits"
            options={{
              title: 'Habits',
              tabBarIcon: ({ color, size }) => <Ionicons name="checkbox" size={size} color={color} />,
            }}
          />
          <Tabs.Screen
            name="motivation"
            options={{
              title: 'Goggins',
              tabBarIcon: ({ color, size }) => <Ionicons name="flash" size={size} color={color} />,
            }}
          />
          <Tabs.Screen
            name="achievements"
            options={{
              title: 'Trophies',
              tabBarIcon: ({ color, size }) => <Ionicons name="trophy" size={size} color={color} />,
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#07090C' },
  sidebar: {
    width: 224,
    backgroundColor: '#0D1117',
    borderRightWidth: 1,
    borderRightColor: '#1F2633',
    padding: 16,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  brandIcon: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: '#00E676' },
  brandTitle: { color: '#F0F6FC', fontSize: 14, fontWeight: '900', letterSpacing: 1.5 },
  brandSub: { color: '#00E676', fontSize: 11, fontWeight: '900', letterSpacing: 2 },
  userPill: {
    backgroundColor: '#11151C',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1F2633',
    marginBottom: 18,
  },
  userName: { color: '#F0F6FC', fontSize: 14, fontWeight: '800' },
  userStats: { color: '#00E676', fontSize: 11, fontWeight: '700', marginTop: 3 },
  navList: { gap: 6 },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  navBtnActive: { backgroundColor: '#111D18', borderWidth: 1, borderColor: '#00E676' },
  navLabel: { color: '#8B949E', fontSize: 14, fontWeight: '700' },
  navLabelActive: { color: '#F0F6FC' },
  content: { flex: 1, minWidth: 0 },
});
