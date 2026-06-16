import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../components/BackButton';
import { JyooMascot } from '../components/JyooMascot';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { api, PublicJyooUser } from '../lib/api';

export default function LeaderboardScreen() {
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
      <BackButton />
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.kicker}>league</Text>
          <Text style={styles.title}>Courtyard rankings</Text>
          <Text style={styles.copy}>Built from real friends and Jyoo progress.</Text>
        </View>
        <JyooMascot mood="joy" size={78} />
      </View>

      <View style={styles.champion}>
        <Text style={styles.championLabel}>Top learner</Text>
        <Text style={styles.championName}>{loading ? 'Loading...' : champion?.display_name || 'Invite friends'}</Text>
        <Text style={styles.championMeta}>{champion ? `${champion.points} points` : 'Start a league with friends'}</Text>
      </View>

      <View style={styles.board}>
        {loading ? (
          <Text style={styles.empty}>Loading league...</Text>
        ) : rows.length === 0 ? (
          <Text style={styles.empty}>Add friends to start a league.</Text>
        ) : (
          rows.map((row, index) => (
            <View key={row.id} style={[styles.row, index === 0 && styles.first]}>
              <Text style={styles.rank}>{index + 1}</Text>
              <View style={styles.person}>
                <Text style={styles.name}>{row.display_name}</Text>
                <Text style={styles.note}>{row.streak} day streak</Text>
              </View>
              <Text style={styles.points}>{row.points}</Text>
            </View>
          ))
        )}
      </View>

      <Pressable onPress={() => router.push('/friends')} style={styles.friendButton}>
        <Text style={styles.friendButtonText}>Find friends</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { padding: 24, paddingBottom: 38 },
  hero: { minHeight: 128, alignItems: 'center', backgroundColor: BrandColors.yellow, borderRadius: 24, flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, paddingHorizontal: 18 },
  heroCopy: { flex: 1 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 15, textTransform: 'uppercase', marginTop: 20 },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 34, lineHeight: 35, marginTop: 2 },
  copy: { color: 'rgba(43,45,68,0.72)', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 20, marginTop: 2, maxWidth: 240 },
  champion: { marginTop: 16, borderRadius: 20, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e8edf3', paddingHorizontal: 16, paddingVertical: 14 },
  championLabel: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  championName: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 28, lineHeight: 30 },
  championMeta: { color: '#626879', fontFamily: BrandFonts.body, fontSize: 14 },
  board: { marginTop: 18, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  first: { borderRadius: 22, backgroundColor: '#fff4cf', paddingHorizontal: 14 },
  rank: { width: 30, color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 24, textAlign: 'center' },
  person: { flex: 1 },
  name: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 18 },
  note: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 13, marginTop: 1 },
  points: { color: BrandColors.coral, fontFamily: BrandFonts.number, fontSize: 22 },
  empty: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21 },
  friendButton: { alignSelf: 'flex-start', marginTop: 28, borderRadius: 18, backgroundColor: BrandColors.ink, paddingHorizontal: 18, paddingVertical: 12 },
  friendButtonText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 16 },
});
