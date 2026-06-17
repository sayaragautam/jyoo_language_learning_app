import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
  const [activeDuel, setActiveDuel] = useState<DuelChallenge | null>(null);
  const [duelAnswers, setDuelAnswers] = useState<Record<string, string>>({});
  const [startedAt, setStartedAt] = useState(0);
  const [duelRemainingMs, setDuelRemainingMs] = useState(0);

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
        title: 'Friends Clash',
        prompt: 'Timed race. Same questions. Accuracy wins, speed breaks close calls.',
        reward_points: 40,
        total_rounds: 7,
      });
      setDuels((items) => [response.duel, ...items]);
      toast.show('Duel request sent.', 'success');
    } catch (caught) {
      toast.show(caught instanceof Error ? caught.message : 'Could not start duel.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const respondDuel = async (duel: DuelChallenge, action: 'accept' | 'decline') => {
    setLoading(true);
    try {
      const response = await api.respondDuel(duel.id, action);
      setDuels((items) => items.map((item) => (item.id === duel.id ? response.duel : item)));
      if (action === 'accept') openDuel(response.duel);
      else toast.show('Duel declined.', 'success');
    } catch (caught) {
      toast.show(caught instanceof Error ? caught.message : 'Could not update duel.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openDuel = (duel: DuelChallenge) => {
    if (duel.status !== 'active') {
      toast.show(duel.status === 'pending' ? 'Waiting for acceptance.' : 'This duel is not playable.', 'error');
      return;
    }
    setActiveDuel(duel);
    setDuelAnswers({});
    setStartedAt(Date.now());
    setDuelRemainingMs(duel.duration_limit_ms || 300000);
  };

  const submitDuel = async () => {
    if (!activeDuel) return;
    if (Object.keys(duelAnswers).length < activeDuel.rounds.length) {
      toast.show('Answer every round first.', 'error');
      return;
    }
    setLoading(true);
    try {
      const answers = activeDuel.rounds.map((round) => ({ round_id: round.id, answer: duelAnswers[round.id] }));
      const response = await api.submitDuelAnswers(activeDuel.id, answers, Date.now() - startedAt);
      setDuels((items) => items.map((item) => (item.id === activeDuel.id ? response.duel : item)));
      setActiveDuel(null);
      toast.show(response.duel.status === 'completed' ? `Duel complete. +${response.awarded} points.` : 'Answers locked. Waiting for your friend.', 'success');
    } catch (caught) {
      toast.show(caught instanceof Error ? caught.message : 'Could not submit duel.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeDuel || !startedAt) return;
    const limit = activeDuel.duration_limit_ms || 300000;
    const timer = setInterval(() => {
      const remaining = Math.max(0, limit - (Date.now() - startedAt));
      setDuelRemainingMs(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        const answers = activeDuel.rounds.map((round) => ({ round_id: round.id, answer: duelAnswers[round.id] || '' }));
        api
          .submitDuelAnswers(activeDuel.id, answers, limit)
          .then((response) => {
            setDuels((items) => items.map((item) => (item.id === activeDuel.id ? response.duel : item)));
            toast.show('Time up. Answers locked.', 'success');
          })
          .catch((caught) => toast.show(caught instanceof Error ? caught.message : 'Could not submit duel.', 'error'))
          .finally(() => setActiveDuel(null));
      }
    }, 500);
    return () => clearInterval(timer);
  }, [activeDuel, duelAnswers, startedAt, toast]);

  const duelSeconds = Math.ceil(duelRemainingMs / 1000);
  const duelClock = `${Math.floor(duelSeconds / 60)}:${String(duelSeconds % 60).padStart(2, '0')}`;
  const duelUrgent = duelRemainingMs <= 30000;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <BackButton style={styles.backButton} />
      <View style={styles.hero}>
        <JyooMascot mood="delighted" size={138} />
        <Text style={styles.kicker}>versus screen</Text>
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
          <View style={styles.vsPanel}>
            <View style={styles.vsAvatar}>
              <Text style={styles.vsAvatarText}>You</Text>
            </View>
            <Text style={styles.vsText}>VS</Text>
            <View style={[styles.vsAvatar, styles.vsAvatarFriend]}>
              <Text style={styles.vsAvatarText}>{friend.display_name.slice(0, 1).toUpperCase()}</Text>
            </View>
          </View>
          <Pressable style={styles.challenge} onPress={startDuel} disabled={loading || friend.is_self}>
            <Text style={styles.challengeText}>{friend.is_self ? 'Your own profile' : 'Friends Clash'}</Text>
            {!friend.is_self && <Text style={styles.challengeSubtext}>Timed race. Same questions. Fastest learner wins bonus XP.</Text>}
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
                  {duel.status === 'pending' && duel.opponent.id !== duel.other.id ? (
                    <View style={styles.duelActions}>
                      <Pressable style={styles.acceptTiny} onPress={() => respondDuel(duel, 'accept')} disabled={loading}>
                        <Text style={styles.acceptTinyText}>Accept</Text>
                      </Pressable>
                      <Pressable style={styles.declineTiny} onPress={() => respondDuel(duel, 'decline')} disabled={loading}>
                        <Text style={styles.declineTinyText}>No</Text>
                      </Pressable>
                    </View>
                  ) : duel.viewer_has_played ? (
                    <Text style={styles.duelState}>{duel.status === 'completed' ? (duel.winner_id ? 'done' : 'draw') : 'wait'}</Text>
                  ) : duel.status === 'active' ? (
                    <Pressable style={styles.playButton} onPress={() => openDuel(duel)} disabled={loading}>
                      <Text style={styles.playText}>Play</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.duelState}>sent</Text>
                  )}
                </View>
              ))
            )}
          </View>
        </>
      )}
      <Modal visible={!!activeDuel} animationType="slide" onRequestClose={() => setActiveDuel(null)}>
        <ScrollView style={styles.modalScreen} contentContainerStyle={styles.modalContent}>
          <BackButton onPress={() => setActiveDuel(null)} />
          <View style={styles.duelClockRow}>
            <Text style={[styles.duelClock, duelUrgent && styles.duelClockUrgent]}>{duelClock}</Text>
            <Text style={styles.duelClockLabel}>Friends Clash timer</Text>
          </View>
          <Text style={styles.modalTitle}>{activeDuel?.title}</Text>
          <Text style={styles.modalText}>{activeDuel?.prompt}</Text>
          {activeDuel?.rounds.map((round, index) => (
            <View key={round.id} style={styles.roundCard}>
              <Text style={styles.roundNumber}>Round {index + 1}</Text>
              <Text style={styles.roundPrompt}>{round.prompt}</Text>
              {round.choices.map((choice) => {
                const selected = duelAnswers[round.id] === choice;
                return (
                  <Pressable key={choice} style={[styles.choice, selected && styles.choiceSelected]} onPress={() => setDuelAnswers((current) => ({ ...current, [round.id]: choice }))}>
                    <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{choice}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Pressable style={styles.submit} onPress={submitDuel} disabled={loading}>
            <Text style={styles.submitText}>{loading ? 'Submitting...' : 'Lock answers'}</Text>
          </Pressable>
        </ScrollView>
      </Modal>
    </ScrollView>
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
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { padding: 24, paddingBottom: 42 },
  backButton: { marginTop: 0 },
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
  challengeSubtext: { color: '#6C5D20', fontFamily: BrandFonts.body, fontSize: 12, marginTop: 1 },
  vsPanel: { minHeight: 92, borderRadius: 24, backgroundColor: '#F6F8FA', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 20 },
  vsAvatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: BrandColors.yellow, alignItems: 'center', justifyContent: 'center' },
  vsAvatarFriend: { backgroundColor: '#CFF0FD' },
  vsAvatarText: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 18 },
  vsText: { color: BrandColors.coral, fontFamily: BrandFonts.number, fontSize: 28 },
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
  duelActions: { gap: 6 },
  acceptTiny: { borderRadius: 15, backgroundColor: '#58CC02', paddingHorizontal: 10, paddingVertical: 8 },
  acceptTinyText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 12 },
  declineTiny: { borderRadius: 15, backgroundColor: '#EEF1F3', paddingHorizontal: 10, paddingVertical: 8 },
  declineTinyText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 12 },
  modalScreen: { flex: 1, backgroundColor: BrandColors.white },
  modalContent: { padding: 24, paddingBottom: 34 },
  modalTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 36, lineHeight: 38, marginTop: 24 },
  modalText: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 22, marginTop: 6, marginBottom: 18 },
  duelClockRow: { minHeight: 56, borderRadius: 20, backgroundColor: '#F6F8FA', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 18 },
  duelClock: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 24 },
  duelClockUrgent: { color: BrandColors.coral },
  duelClockLabel: { color: '#73788A', fontFamily: BrandFonts.nav, fontSize: 13 },
  roundCard: { marginBottom: 14, borderRadius: 24, backgroundColor: '#F6F8FA', padding: 16 },
  roundNumber: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  roundPrompt: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 23, lineHeight: 25, marginVertical: 8 },
  choice: { minHeight: 46, borderRadius: 16, backgroundColor: BrandColors.white, justifyContent: 'center', paddingHorizontal: 14, marginTop: 8 },
  choiceSelected: { backgroundColor: BrandColors.ink },
  choiceText: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 15 },
  choiceTextSelected: { color: BrandColors.white },
  submit: { height: 56, borderRadius: 20, backgroundColor: BrandColors.yellow, alignItems: 'center', justifyContent: 'center' },
  submitText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 17 },
});
