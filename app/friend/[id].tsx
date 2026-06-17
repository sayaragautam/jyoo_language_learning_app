import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../../components/BackButton';
import { JyooMascot } from '../../components/JyooMascot';
import { useToast } from '../../components/ToastProvider';
import { BrandColors, BrandFonts } from '../../constants/Brand';
import { api, DuelChallenge, PublicJyooUser } from '../../lib/api';

export default function FriendProfileScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const [friend, setFriend] = useState<(PublicJyooUser & { is_self: boolean }) | null>(null);
  const [duels, setDuels] = useState<DuelChallenge[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadProfile = useCallback(() => {
    if (!id) return;
    api
      .friendProfile(id)
      .then(({ user, duels: nextDuels }) => {
        setFriend(user);
        setDuels(nextDuels || []);
        setError('');
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not load friend.'));
  }, [id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const startDuel = async () => {
    if (!friend) return;
    setLoading(true);
    try {
      const response = await api.createDuel(friend.id, {
        title: 'Rooftop Rush',
        prompt: 'A quick score duel for today’s sharpest phrase memory.',
        reward_points: 35,
      });
      setDuels((items) => [response.duel, ...items]);
      toast.show('Duel started.', 'success');
    } catch (caught) {
      toast.show(caught instanceof Error ? caught.message : 'Could not start duel.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const playDuel = async (duel: DuelChallenge) => {
    setLoading(true);
    try {
      const score = Math.floor(65 + Math.random() * 36);
      const response = await api.submitDuelScore(duel.id, score);
      setDuels((items) => items.map((item) => (item.id === duel.id ? response.duel : item)));
      toast.show(response.awarded ? `Win confirmed. +${response.awarded} points.` : `Score submitted: ${score}.`, 'success');
    } catch (caught) {
      toast.show(caught instanceof Error ? caught.message : 'Could not submit score.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <BackButton />
      <View style={styles.hero}>
        <JyooMascot mood="delighted" size={138} />
        <Text style={styles.kicker}>courtyard friend</Text>
        <Text style={styles.title}>{friend?.display_name || 'Loading...'}</Text>
        <Text style={styles.phone}>{friend?.phone_number}</Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {friend && (
        <>
          <View style={styles.stats}>
            <Stat label="Points" value={friend.points} />
            <Stat label="Streak" value={`${friend.streak}d`} />
            <Stat label="League" value={friend.points >= 500 ? 'Gold' : friend.points >= 150 ? 'Silver' : 'Bahal'} />
          </View>
          <Pressable style={styles.challenge} onPress={startDuel} disabled={loading || friend.is_self}>
            <Text style={styles.challengeText}>{friend.is_self ? 'Your own profile' : 'Start rooftop duel'}</Text>
          </Pressable>
          <View style={styles.duelList}>
            <Text style={styles.sectionTitle}>Duel history</Text>
            {duels.length === 0 ? (
              <Text style={styles.empty}>No duels yet. Start one and make this rivalry official.</Text>
            ) : (
              duels.map((duel) => (
                <View key={duel.id} style={styles.duel}>
                  <View style={styles.duelCopy}>
                    <Text style={styles.duelTitle}>{duel.title}</Text>
                    <Text style={styles.duelMeta}>+{duel.reward_points} · {duel.status}</Text>
                    <Text style={styles.duelScore}>{duel.challenger_score ?? '-'} / {duel.opponent_score ?? '-'}</Text>
                  </View>
                  {duel.viewer_has_played ? (
                    <Text style={styles.duelState}>{duel.status === 'completed' ? (duel.winner_id ? 'done' : 'draw') : 'wait'}</Text>
                  ) : (
                    <Pressable style={styles.playButton} onPress={() => playDuel(duel)} disabled={loading}>
                      <Text style={styles.playText}>Play</Text>
                    </Pressable>
                  )}
                </View>
              ))
            )}
          </View>
        </>
      )}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white, padding: 24 },
  hero: { alignItems: 'center', paddingTop: 40 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 42, lineHeight: 43, textAlign: 'center' },
  phone: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 14, marginTop: 2 },
  error: { color: BrandColors.coral, fontFamily: BrandFonts.nav, textAlign: 'center', marginTop: 24 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 34 },
  stat: { flex: 1, minHeight: 92, borderRadius: 26, backgroundColor: '#EEF3F6', alignItems: 'center', justifyContent: 'center' },
  statValue: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 28 },
  statLabel: { color: '#6C7182', fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  challenge: { marginTop: 24, height: 56, borderRadius: 20, backgroundColor: BrandColors.yellow, alignItems: 'center', justifyContent: 'center' },
  challengeText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 17 },
  duelList: { marginTop: 28 },
  sectionTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 25, marginBottom: 10 },
  empty: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 22 },
  duel: { minHeight: 86, borderRadius: 22, backgroundColor: '#F6F8FA', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8 },
  duelCopy: { flex: 1 },
  duelTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 22, lineHeight: 23 },
  duelMeta: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 13 },
  duelScore: { color: BrandColors.coral, fontFamily: BrandFonts.number, fontSize: 19, marginTop: 2 },
  duelState: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 13, textTransform: 'uppercase' },
  playButton: { borderRadius: 17, backgroundColor: BrandColors.ink, paddingHorizontal: 14, paddingVertical: 10 },
  playText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 14 },
});
