import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { GOGGINS_CARDS, GogginsCard } from '@/lib/data';

function speakQuote(text: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    u.pitch = 0.85;
    window.speechSynthesis.speak(u);
  }
}

export default function MotivationScreen() {
  const [featured, setFeatured] = useState<GogginsCard>(GOGGINS_CARDS[0]);
  const [mirrorNote, setMirrorNote] = useState('');

  const pickRandom = () => {
    const others = GOGGINS_CARDS.filter((c) => c.id !== featured.id);
    const next = others[Math.floor(Math.random() * others.length)] || GOGGINS_CARDS[0];
    setFeatured(next);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>GOGGINS MINDSET</Text>
          <Text style={styles.sub}>Stickers, quotes, and clips to lock in before every set.</Text>
        </View>
        <TouchableOpacity style={styles.hitBtn} onPress={pickRandom}>
          <Ionicons name="flash" size={16} color="#07090C" />
          <Text style={styles.hitBtnText}>HIT ME</Text>
        </TouchableOpacity>
      </View>

      {/* Featured Sticker Card */}
      <View style={styles.featuredCard}>
        <Image source={featured.sticker} style={styles.featuredImg} />
        <Text style={styles.featuredTag}>{featured.tag}</Text>
        <Text style={styles.featuredQuote}>&ldquo;{featured.quote}&rdquo;</Text>
        <Text style={styles.featuredLesson}>{featured.lesson}</Text>
        <View style={styles.actionRow}>
          {Platform.OS === 'web' ? (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => speakQuote(`${featured.tag}. ${featured.quote}`)}>
              <Ionicons name="volume-high" size={16} color="#00E676" />
              <Text style={styles.actionText}>Speak Quote</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => Linking.openURL(featured.clipQuery)}>
            <Ionicons name="play-circle" size={16} color="#FF6B35" />
            <Text style={[styles.actionText, { color: '#FF6B35' }]}>Watch Clips</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Accountability Mirror */}
      <View style={styles.mirrorCard}>
        <Text style={styles.mirrorTitle}>ACCOUNTABILITY MIRROR</Text>
        <Text style={styles.mirrorHint}>
          Write the hard truth or promise you are keeping today.
        </Text>
        <TextInput
          style={styles.mirrorInput}
          placeholder="I will not skip my last 2 sets today..."
          placeholderTextColor="#6E7681"
          value={mirrorNote}
          onChangeText={setMirrorNote}
          multiline
        />
      </View>

      {/* All Sticker Cards */}
      <Text style={styles.gridLabel}>STICKER PACK</Text>
      <View style={styles.grid}>
        {GOGGINS_CARDS.map((card) => (
          <TouchableOpacity
            key={card.id}
            style={[styles.stickerCard, featured.id === card.id && styles.stickerActive]}
            onPress={() => setFeatured(card)}
            activeOpacity={0.85}>
            <Image source={card.sticker} style={styles.stickerImg} />
            <Text style={styles.stickerTag}>{card.tag}</Text>
            <Text style={styles.stickerQuote} numberOfLines={3}>
              &ldquo;{card.quote}&rdquo;
            </Text>
            <TouchableOpacity
              style={styles.clipPill}
              onPress={() => Linking.openURL(card.clipQuery)}>
              <Ionicons name="logo-youtube" size={14} color="#FF6B35" />
              <Text style={styles.clipPillText}>Clips</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07090C' },
  content: { padding: 16, paddingBottom: 40, maxWidth: 920, width: '100%', alignSelf: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10 },
  title: { color: '#F0F6FC', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  sub: { color: '#8B949E', fontSize: 13, marginTop: 2 },
  hitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  hitBtnText: { color: '#07090C', fontWeight: '900', fontSize: 13 },
  featuredCard: {
    backgroundColor: '#11151C',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#252E3D',
    marginBottom: 16,
  },
  featuredImg: { width: 150, height: 150, borderRadius: 24, marginBottom: 14 },
  featuredTag: { color: '#FF6B35', fontSize: 13, fontWeight: '900', letterSpacing: 1.2, textAlign: 'center' },
  featuredQuote: {
    color: '#F0F6FC',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 25,
  },
  featuredLesson: { color: '#8B949E', fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  actionText: { color: '#00E676', fontWeight: '800', fontSize: 13 },
  mirrorCard: {
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#00E676',
    marginBottom: 18,
  },
  mirrorTitle: { color: '#00E676', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  mirrorHint: { color: '#8B949E', fontSize: 12, marginTop: 3, marginBottom: 10 },
  mirrorInput: {
    backgroundColor: '#07090C',
    borderWidth: 1,
    borderColor: '#252E3D',
    borderRadius: 12,
    color: '#F0F6FC',
    padding: 12,
    minHeight: 68,
    fontSize: 14,
  },
  gridLabel: { color: '#8B949E', fontSize: 12, fontWeight: '900', letterSpacing: 1, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stickerCard: {
    flexGrow: 1,
    flexBasis: 200,
    backgroundColor: '#11151C',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2633',
    alignItems: 'center',
  },
  stickerActive: { borderColor: '#FF6B35' },
  stickerImg: { width: 88, height: 88, borderRadius: 16, marginBottom: 10 },
  stickerTag: { color: '#FF6B35', fontSize: 11, fontWeight: '900', textAlign: 'center' },
  stickerQuote: { color: '#C9D1D9', fontSize: 12, textAlign: 'center', marginTop: 6, lineHeight: 17 },
  clipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: '#07090C',
  },
  clipPillText: { color: '#E6EDF3', fontSize: 11, fontWeight: '700' },
});
