import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BrandColors, BrandFonts } from '../../constants/Brand';
import { api, LeaderboardLeague, PublicJyooUser } from '../../lib/api';

const fallbackLeague: LeaderboardLeague = {
  name: 'Diamond League',
  tier: 'diamond',
  color: '#7FE7EA',
  qualifying_rank: 10,
  season_ends_in_days: 3,
  subtitle: 'Top 10 qualify for the weekend tournament',
};

function initials(name: string) {
  return name.trim().slice(0, 1).toUpperCase() || 'J';
}

function rankPalette(rank: number) {
  if (rank === 1) return { bg: '#FFC928', fg: '#FFFFFF', icon: 'ribbon' as const };
  if (rank === 2) return { bg: '#B8D0E2', fg: '#FFFFFF', icon: 'ribbon' as const };
  if (rank === 3) return { bg: '#DDA15E', fg: '#FFFFFF', icon: 'ribbon' as const };
  return { bg: 'transparent', fg: '#58A700', icon: null };
}

export default function LeagueTabScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<PublicJyooUser[]>([]);
  const [league, setLeague] = useState<LeaderboardLeague>(fallbackLeague);
  const [viewerRank, setViewerRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadLeaderboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await api.leaderboard();
      setRows(data.leaderboard || []);
      setLeague(data.league || fallbackLeague);
      setViewerRank(data.viewer_rank);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLeaderboard().catch(() => {});
      const poll = setInterval(() => loadLeaderboard(true).catch(() => {}), 30000);
      return () => clearInterval(poll);
    }, [loadLeaderboard])
  );

  const topRows = rows.slice(0, 20);
  const viewerInTop = rows.find((row) => row.is_viewer);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadLeaderboard(true)} />}
    >
      <View style={styles.leagueCard}>
        <View style={styles.gems}>
          <View style={[styles.gem, styles.gemPink]} />
          <View style={[styles.gem, styles.gemCoal]} />
          <View style={styles.bigGem}>
            <Ionicons name="flash" size={30} color="#109EA2" />
          </View>
        </View>

        <Text style={styles.title}>{league.name}</Text>
        <Text style={styles.subtitle}>{league.subtitle}</Text>
        <Text style={styles.days}>{league.season_ends_in_days} days</Text>

        <View style={styles.divider} />

        {loading ? (
          <Text style={styles.empty}>Loading global rankings...</Text>
        ) : topRows.length === 0 ? (
          <Text style={styles.empty}>Complete a lesson to enter the league.</Text>
        ) : (
          topRows.map((row, index) => {
            const rank = row.rank || index + 1;
            const medal = rankPalette(rank);
            return (
              <View key={row.id} style={[styles.row, row.is_viewer && styles.viewerRow]}>
                <View style={styles.rankWrap}>
                  {medal.icon ? (
                    <View style={[styles.medal, { backgroundColor: medal.bg }]}>
                      <Text style={[styles.medalText, { color: medal.fg }]}>{rank}</Text>
                    </View>
                  ) : (
                    <Text style={styles.rankText}>{rank}</Text>
                  )}
                </View>
                <View style={[styles.avatar, rank <= 3 && styles.avatarPodium]}>
                  <Text style={styles.avatarText}>{initials(row.display_name)}</Text>
                </View>
                <View style={styles.person}>
                  <Text style={[styles.name, row.is_viewer && styles.viewerName]} numberOfLines={1}>
                    {row.display_name}
                  </Text>
                  <Text style={styles.note}>{row.streak} day streak</Text>
                </View>
                <Text style={[styles.points, row.is_viewer && styles.viewerPoints]}>{row.points} XP</Text>
              </View>
            );
          })
        )}
      </View>

      {!viewerInTop && viewerRank && (
        <View style={styles.viewerCard}>
          <Text style={styles.viewerCardTitle}>Your global rank</Text>
          <Text style={styles.viewerCardRank}>#{viewerRank}</Text>
          <Text style={styles.viewerCardText}>Crack the top {league.qualifying_rank} to qualify.</Text>
        </View>
      )}

      <Pressable style={styles.duelButton} onPress={() => router.push('/friends')}>
        <Ionicons name="people" size={18} color={BrandColors.white} />
        <Text style={styles.duelButtonText}>Challenge a friend</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E6E6E6' },
  content: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 36 },
  leagueCard: { overflow: 'hidden', borderRadius: 16, backgroundColor: BrandColors.white, paddingTop: 18, paddingBottom: 12 },
  gems: { minHeight: 82, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  gem: { width: 34, height: 46, borderRadius: 10, transform: [{ rotate: '45deg' }] },
  gemPink: { backgroundColor: '#FFA6DD', borderColor: '#FFCEF0', borderWidth: 5 },
  gemCoal: { backgroundColor: '#454452', borderColor: '#6A6874', borderWidth: 5 },
  bigGem: { width: 66, height: 66, borderRadius: 20, borderWidth: 7, borderColor: '#A4F7F4', backgroundColor: '#70D9DA', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '14deg' }] },
  title: { color: '#4B4B55', fontFamily: BrandFonts.display, fontSize: 24, lineHeight: 26, textAlign: 'center' },
  subtitle: { color: '#777985', fontFamily: BrandFonts.body, fontSize: 15, textAlign: 'center', marginTop: 3 },
  days: { color: '#FF9900', fontFamily: BrandFonts.number, fontSize: 16, textAlign: 'center', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#ECEEF2', marginTop: 14 },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 11 },
  viewerRow: { backgroundColor: '#D4FFB8' },
  rankWrap: { width: 28, alignItems: 'center', justifyContent: 'center' },
  medal: { width: 24, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  medalText: { fontFamily: BrandFonts.number, fontSize: 13 },
  rankText: { color: '#58A700', fontFamily: BrandFonts.number, fontSize: 15 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: BrandColors.yellow, alignItems: 'center', justifyContent: 'center' },
  avatarPodium: { borderWidth: 4, borderColor: '#FF9900' },
  avatarText: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 20 },
  person: { flex: 1 },
  name: { color: '#4B4B55', fontFamily: BrandFonts.nav, fontSize: 16 },
  viewerName: { color: '#58A700' },
  note: { color: '#9AA0AA', fontFamily: BrandFonts.body, fontSize: 11, marginTop: 1 },
  points: { color: '#555865', fontFamily: BrandFonts.nav, fontSize: 15 },
  viewerPoints: { color: '#58A700' },
  empty: { color: '#777985', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21, padding: 18, textAlign: 'center' },
  viewerCard: { marginTop: 14, borderRadius: 16, backgroundColor: BrandColors.white, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  viewerCardTitle: { flex: 1, color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 15 },
  viewerCardRank: { color: BrandColors.coral, fontFamily: BrandFonts.number, fontSize: 24 },
  viewerCardText: { flex: 1, color: '#777985', fontFamily: BrandFonts.body, fontSize: 12 },
  duelButton: { height: 54, borderRadius: 18, backgroundColor: BrandColors.ink, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginTop: 18 },
  duelButtonText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 16 },
});
