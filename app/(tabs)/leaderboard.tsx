import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { JyooMascot } from '../../components/JyooMascot';
import { BrandColors, BrandFonts } from '../../constants/Brand';
import { api, PublicJyooUser } from '../../lib/api';

export default function LeagueTabScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<PublicJyooUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.leaderboard()
      .then((data) => setRows(data.leaderboard))
      .finally(() => setLoading(false));
  }, []);

  const champion = rows[0];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>league</Text>
          <Text style={styles.title}>Valley League</Text>
        </View>
        <Pressable onPress={() => router.push('/friends')} style={styles.addButton}>
          <Ionicons name="person-add" size={17} color={BrandColors.white} />
        </Pressable>
      </View>

      <View style={styles.podium}>
        <View style={styles.podiumCopy}>
          <Text style={styles.podiumLabel}>This week’s guardian</Text>
          <Text style={styles.podiumName}>{loading ? 'Loading...' : champion?.display_name || 'Invite friends'}</Text>
          <View style={styles.podiumMeta}>
            <Ionicons name="star" size={16} color={BrandColors.coral} />
            <Text style={styles.podiumPoints}>{champion ? `${champion.points} points` : 'Start a league with friends'}</Text>
          </View>
        </View>
        <JyooMascot mood="joy" size={78} />
      </View>

      <View style={styles.board}>
        {loading ? (
          <Text style={styles.empty}>Loading rankings...</Text>
        ) : rows.length === 0 ? (
          <Text style={styles.empty}>Add friends to start a real leaderboard.</Text>
        ) : (
          rows.map((row, index) => (
            <View key={row.id} style={[styles.row, index === 0 && styles.firstRow]}>
              <View style={[styles.rankBadge, index === 0 && styles.gold]}>
                <Text style={styles.rank}>{index + 1}</Text>
              </View>
              <View style={styles.person}>
                <Text style={styles.name}>{row.display_name}</Text>
                <Text style={styles.note}>{row.streak} day streak</Text>
              </View>
              <Text style={styles.points}>{row.points}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 38 },
  header: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.8 },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 32, lineHeight: 33 },
  addButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: BrandColors.ink },
  podium: { minHeight: 142, borderRadius: 24, backgroundColor: BrandColors.yellow, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12, marginTop: 8 },
  podiumCopy: { flex: 1 },
  podiumLabel: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  podiumName: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 36, lineHeight: 38, marginTop: 3 },
  podiumMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  podiumPoints: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 15 },
  board: { marginTop: 18, gap: 8 },
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingHorizontal: 10 },
  firstRow: { backgroundColor: '#fff8df' },
  rankBadge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf1f4' },
  gold: { backgroundColor: '#fff4cf' },
  rank: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 18 },
  person: { flex: 1 },
  name: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 17 },
  note: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 13 },
  points: { color: BrandColors.coral, fontFamily: BrandFonts.number, fontSize: 20 },
  empty: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21 },
});
