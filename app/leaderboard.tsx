import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../components/BackButton';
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

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <BackButton />
      <Text style={styles.kicker}>league</Text>
      <Text style={styles.title}>Courtyard rankings.</Text>
      <Text style={styles.copy}>Your leaderboard is built from real friends and your own Jyoo progress.</Text>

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
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 15, textTransform: 'uppercase', marginTop: 20 },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 40, lineHeight: 41, marginTop: 4 },
  copy: { color: '#666a7b', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21, marginTop: 8, maxWidth: 310 },
  board: { marginTop: 30, gap: 12 },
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
