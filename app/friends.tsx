import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { BackButton } from '../components/BackButton';
import { JyooMascot } from '../components/JyooMascot';
import { useToast } from '../components/ToastProvider';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { api, DuelChallenge, FriendRequestItem, PublicJyooUser } from '../lib/api';

type SearchResult =
  | { exists: false; phone_number: string; invite_message: string }
  | {
      exists: true;
      user: PublicJyooUser;
      is_friend: boolean;
      pending_request_id: number | null;
      pending_direction: 'incoming' | 'outgoing' | null;
    };

export default function FriendsScreen() {
  const router = useRouter();
  const toast = useToast();
  const [phone, setPhone] = useState('');
  const [friends, setFriends] = useState<PublicJyooUser[]>([]);
  const [duels, setDuels] = useState<DuelChallenge[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestItem[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestItem[]>([]);
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeDuel, setActiveDuel] = useState<DuelChallenge | null>(null);
  const [duelAnswers, setDuelAnswers] = useState<Record<string, string>>({});
  const [duelStartedAt, setDuelStartedAt] = useState(0);
  const [duelRemainingMs, setDuelRemainingMs] = useState(0);

  const loadFriends = async () => {
    const data = await api.friends();
    setFriends(data.friends);
    setDuels(data.duels || []);
    setIncoming(data.incoming_requests);
    setOutgoing(data.outgoing_requests);
  };

  useEffect(() => {
    loadFriends().catch(() => {});
  }, []);

  const search = async () => {
    if (phone.trim().length < 8) {
      toast.show('Enter a real phone number first.', 'error');
      return;
    }
    setLoading(true);
    try {
      const result = await api.searchFriend(phone);
      setSearchResult(result);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not search Jyoo.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const inviteBySms = async (targetPhone: string, message: string) => {
    const url = `sms:${targetPhone}?body=${encodeURIComponent(message)}`;
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      toast.show('This device cannot open the message app right now.', 'error');
      return;
    }
    await Linking.openURL(url);
  };

  const sendRequest = async (receiverId: number) => {
    setLoading(true);
    try {
      await api.sendFriendRequest(receiverId);
      await loadFriends();
      const result = await api.searchFriend(phone);
      setSearchResult(result);
      toast.show('Friend request sent.', 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not send request.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const respond = async (requestId: number, action: 'accept' | 'reject') => {
    setLoading(true);
    try {
      await api.respondFriendRequest(requestId, action);
      await loadFriends();
      setSearchResult(null);
      toast.show(action === 'accept' ? 'Friend request accepted.' : 'Friend request rejected.', 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const startDuel = async (friend: PublicJyooUser) => {
    setLoading(true);
    try {
      await api.createDuel(friend.id, {
        title: 'Friends Clash',
        prompt: 'Timed race. Same questions. Accuracy wins, speed breaks close calls.',
        reward_points: 35,
        total_rounds: 7,
      });
      await loadFriends();
      toast.show(`Duel sent to ${friend.display_name}.`, 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not start duel.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const respondDuel = async (duel: DuelChallenge, action: 'accept' | 'decline') => {
    setLoading(true);
    try {
      const response = await api.respondDuel(duel.id, action);
      await loadFriends();
      if (action === 'accept') {
        openDuel(response.duel);
      } else {
        toast.show('Duel declined.', 'success');
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not update duel.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openDuel = (duel: DuelChallenge) => {
    if (duel.status !== 'active') {
      toast.show(duel.status === 'pending' ? 'Waiting for the challenge to be accepted.' : 'This duel is not playable.', 'error');
      return;
    }
    setActiveDuel(duel);
    setDuelAnswers({});
    setDuelStartedAt(Date.now());
    setDuelRemainingMs(duel.duration_limit_ms || 300000);
  };

  const submitDuel = async () => {
    if (!activeDuel) return;
    if (Object.keys(duelAnswers).length < activeDuel.rounds.length) {
      toast.show('Answer every round before submitting.', 'error');
      return;
    }
    setLoading(true);
    try {
      const answers = activeDuel.rounds.map((round) => ({ round_id: round.id, answer: duelAnswers[round.id] }));
      const response = await api.submitDuelAnswers(activeDuel.id, answers, Date.now() - duelStartedAt);
      await loadFriends();
      setActiveDuel(null);
      const completed = response.duel.status === 'completed';
      toast.show(completed ? `Duel resolved. You earned +${response.awarded} points.` : `Submitted ${response.duel.viewer_accuracy}%. Waiting for your friend.`, 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not submit duel.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeDuel || !duelStartedAt) return;
    const limit = activeDuel.duration_limit_ms || 300000;
    const timer = setInterval(() => {
      const remaining = Math.max(0, limit - (Date.now() - duelStartedAt));
      setDuelRemainingMs(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        const answers = activeDuel.rounds.map((round) => ({ round_id: round.id, answer: duelAnswers[round.id] || '' }));
        api
          .submitDuelAnswers(activeDuel.id, answers, limit)
          .then(async (response) => {
            await loadFriends();
            toast.show(response.duel.status === 'completed' ? `Time up. You earned +${response.awarded}.` : 'Time up. Waiting for your friend.', 'success');
          })
          .catch((error) => toast.show(error instanceof Error ? error.message : 'Could not submit duel.', 'error'))
          .finally(() => setActiveDuel(null));
      }
    }, 500);
    return () => clearInterval(timer);
  }, [activeDuel, duelAnswers, duelStartedAt, toast]);

  const duelSeconds = Math.ceil(duelRemainingMs / 1000);
  const duelClock = `${Math.floor(duelSeconds / 60)}:${String(duelSeconds % 60).padStart(2, '0')}`;
  const duelUrgent = duelRemainingMs <= 30000;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <BackButton />
      <View style={styles.hero}>
        <View style={styles.copy}>
          <Text style={styles.kicker}>friends</Text>
          <Text style={styles.title}>Add friends.</Text>
          <Text style={styles.text}>Search by phone. If they are not on Jyoo yet, invite them by SMS.</Text>
        </View>
        <JyooMascot mood="cute" size={108} />
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="98XXXXXXXX"
          placeholderTextColor="#8b8e9d"
          keyboardType="phone-pad"
          style={styles.input}
        />
        <Pressable onPress={search} style={styles.searchButton} disabled={loading}>
          <Text style={styles.searchButtonText}>{loading ? '...' : 'Search'}</Text>
        </Pressable>
      </View>

      {searchResult && (
        <View style={styles.result}>
          {searchResult.exists ? (
            <>
              <Text style={styles.resultName}>{searchResult.user.display_name}</Text>
              <Text style={styles.resultMeta}>{searchResult.user.phone_number}</Text>
              {searchResult.is_friend ? (
                <Text style={styles.statusText}>Already in your courtyard circle.</Text>
              ) : searchResult.pending_direction === 'outgoing' ? (
                <Text style={styles.statusText}>Request sent. Waiting for reply.</Text>
              ) : searchResult.pending_direction === 'incoming' && searchResult.pending_request_id ? (
                <View style={styles.inlineActions}>
                  <Pressable onPress={() => respond(searchResult.pending_request_id!, 'accept')} style={styles.accept}>
                    <Text style={styles.acceptText}>Accept</Text>
                  </Pressable>
                  <Pressable onPress={() => respond(searchResult.pending_request_id!, 'reject')} style={styles.reject}>
                    <Text style={styles.rejectText}>Reject</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => sendRequest(searchResult.user.id)} style={styles.primary}>
                  <Text style={styles.primaryText}>Send friend request</Text>
                </Pressable>
              )}
            </>
          ) : (
            <>
              <Text style={styles.resultName}>Not on Jyoo yet</Text>
              <Text style={styles.resultMeta}>{searchResult.phone_number}</Text>
              <Pressable onPress={() => inviteBySms(searchResult.phone_number, searchResult.invite_message)} style={styles.primary}>
                <Text style={styles.primaryText}>Open SMS invite</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {incoming.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Requests</Text>
          {incoming.map((request) => (
            <View key={request.id} style={styles.friend}>
              <Avatar name={request.user.display_name} />
              <View style={styles.friendCopy}>
                <Text style={styles.friendName}>{request.user.display_name}</Text>
                <Text style={styles.friendStatus}>wants to learn with you</Text>
              </View>
              <Pressable onPress={() => respond(request.id, 'accept')} style={styles.smallAccept}>
                <Text style={styles.smallAcceptText}>Accept</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {duels.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Courtyard duels</Text>
          {duels.slice(0, 5).map((duel) => (
            <View key={duel.id} style={styles.duelRow}>
              <View style={styles.duelCopy}>
                <Text style={styles.duelTitle}>{duel.title}</Text>
                <Text style={styles.friendStatus}>vs {duel.other.display_name} · +{duel.reward_points} · {duel.status}</Text>
                <Text style={styles.duelScore}>
                  {duel.challenger_score ?? '-'} / {duel.opponent_score ?? '-'} score
                </Text>
              </View>
              {duel.status === 'pending' && duel.opponent.id !== duel.other.id ? (
                <View style={styles.inlineActions}>
                  <Pressable onPress={() => respondDuel(duel, 'accept')} style={styles.smallAccept} disabled={loading}>
                    <Text style={styles.smallAcceptText}>Accept</Text>
                  </Pressable>
                  <Pressable onPress={() => respondDuel(duel, 'decline')} style={styles.rejectTiny} disabled={loading}>
                    <Text style={styles.rejectTinyText}>No</Text>
                  </Pressable>
                </View>
              ) : duel.viewer_has_played ? (
                <Text style={styles.statusText}>{duel.status === 'completed' ? (duel.winner_id ? 'Resolved' : 'Draw') : 'Waiting'}</Text>
              ) : duel.status === 'active' ? (
                <Pressable onPress={() => openDuel(duel)} style={styles.duelButton} disabled={loading}>
                  <Text style={styles.duelButtonText}>Play</Text>
                </Pressable>
              ) : (
                <Text style={styles.statusText}>Sent</Text>
              )}
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your friends</Text>
        {friends.length === 0 ? (
          <Text style={styles.empty}>No friends yet. Search by phone to start a practice circle.</Text>
        ) : (
          friends.map((friend) => (
            <Pressable key={friend.id} style={styles.friend} onPress={() => router.push({ pathname: '/friend/[id]', params: { id: String(friend.id) } })}>
              <Avatar name={friend.display_name} />
              <View style={styles.friendCopy}>
                <Text style={styles.friendName}>{friend.display_name}</Text>
                <Text style={styles.friendStatus}>{friend.points} points</Text>
              </View>
              <Text style={styles.streak}>{friend.streak}d</Text>
              <Pressable onPress={() => startDuel(friend)} style={styles.quickDuel} disabled={loading}>
                <Text style={styles.quickDuelText}>Duel</Text>
              </Pressable>
            </Pressable>
          ))
        )}
      </View>

      {outgoing.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sent</Text>
          {outgoing.map((request) => (
            <Text key={request.id} style={styles.empty}>Waiting on {request.user.display_name}</Text>
          ))}
        </View>
      )}

      <Modal visible={!!activeDuel} animationType="slide" onRequestClose={() => setActiveDuel(null)}>
        <ScrollView style={styles.duelScreen} contentContainerStyle={styles.duelContent} showsVerticalScrollIndicator={false}>
          <BackButton onPress={() => setActiveDuel(null)} />
          <View style={styles.duelHero}>
            <JyooMascot mood="dogged" size={86} />
            <View style={styles.duelHeroCopy}>
              <Text style={styles.kicker}>live duel</Text>
              <Text style={styles.title}>{activeDuel?.title}</Text>
              <Text style={styles.text}>{activeDuel?.prompt}</Text>
            </View>
          </View>
          <View style={styles.duelClockRow}>
            <Text style={[styles.duelClock, duelUrgent && styles.duelClockUrgent]}>{duelClock}</Text>
            <Text style={styles.duelClockLabel}>Friends Clash timer</Text>
          </View>
          {activeDuel?.rounds.map((round, index) => (
            <View key={round.id} style={styles.roundCard}>
              <Text style={styles.roundNumber}>Round {index + 1}</Text>
              <Text style={styles.roundPrompt}>{round.prompt}</Text>
              <View style={styles.choiceGrid}>
                {round.choices.map((choice) => {
                  const selected = duelAnswers[round.id] === choice;
                  return (
                    <Pressable
                      key={choice}
                      onPress={() => setDuelAnswers((current) => ({ ...current, [round.id]: choice }))}
                      style={[styles.choiceButton, selected && styles.choiceButtonSelected]}
                    >
                      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{choice}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          <Pressable style={styles.submitDuel} onPress={submitDuel} disabled={loading}>
            <Text style={styles.submitDuelText}>{loading ? 'Submitting...' : 'Lock answers'}</Text>
          </Pressable>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { padding: 24, paddingBottom: 38 },
  hero: { minHeight: 210, flexDirection: 'row', alignItems: 'center' },
  copy: { flex: 1 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 15, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 38, lineHeight: 39 },
  text: { color: '#666a7b', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21, marginTop: 8 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: { flex: 1, height: 52, borderRadius: 18, backgroundColor: '#edf3f6', paddingHorizontal: 16, color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 16 },
  searchButton: { borderRadius: 18, backgroundColor: BrandColors.ink, paddingHorizontal: 16, height: 52, justifyContent: 'center' },
  searchButtonText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 16 },
  result: { marginTop: 20, paddingVertical: 14 },
  resultName: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 25 },
  resultMeta: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 14, marginTop: -2 },
  statusText: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 15, marginTop: 10 },
  primary: { alignSelf: 'flex-start', marginTop: 14, borderRadius: 18, backgroundColor: BrandColors.yellow, paddingHorizontal: 18, paddingVertical: 11 },
  primaryText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 16 },
  inlineActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  accept: { borderRadius: 18, backgroundColor: '#58cc02', paddingHorizontal: 18, paddingVertical: 11 },
  acceptText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 16 },
  reject: { borderRadius: 18, backgroundColor: '#edf1f4', paddingHorizontal: 18, paddingVertical: 11 },
  rejectText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 16 },
  section: { marginTop: 28 },
  sectionTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 25, marginBottom: 10 },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  duelRow: { minHeight: 86, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, backgroundColor: '#F6F8FA', paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8 },
  duelCopy: { flex: 1 },
  duelTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 22, lineHeight: 23 },
  duelScore: { color: BrandColors.coral, fontFamily: BrandFonts.number, fontSize: 18, marginTop: 2 },
  duelButton: { borderRadius: 17, backgroundColor: BrandColors.ink, paddingHorizontal: 14, paddingVertical: 10 },
  duelButtonText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 14 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: BrandColors.yellow },
  avatarText: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 20 },
  friendCopy: { flex: 1 },
  friendName: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 17 },
  friendStatus: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 13 },
  streak: { color: BrandColors.coral, fontFamily: BrandFonts.number, fontSize: 18 },
  quickDuel: { borderRadius: 14, backgroundColor: '#fff4cf', paddingHorizontal: 10, paddingVertical: 7 },
  quickDuelText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 12 },
  smallAccept: { borderRadius: 15, backgroundColor: '#58cc02', paddingHorizontal: 12, paddingVertical: 8 },
  smallAcceptText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 14 },
  rejectTiny: { borderRadius: 15, backgroundColor: '#edf1f4', paddingHorizontal: 12, paddingVertical: 8 },
  rejectTinyText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 14 },
  empty: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21 },
  duelScreen: { flex: 1, backgroundColor: BrandColors.white },
  duelContent: { padding: 24, paddingBottom: 34 },
  duelHero: { minHeight: 150, flexDirection: 'row', alignItems: 'center', gap: 14 },
  duelHeroCopy: { flex: 1 },
  duelClockRow: { minHeight: 54, borderRadius: 20, backgroundColor: '#F6F8FA', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 14 },
  duelClock: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 24 },
  duelClockUrgent: { color: BrandColors.coral },
  duelClockLabel: { color: '#777b8e', fontFamily: BrandFonts.nav, fontSize: 13 },
  roundCard: { marginBottom: 14, borderRadius: 24, backgroundColor: '#F6F8FA', padding: 16 },
  roundNumber: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  roundPrompt: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 24, lineHeight: 26, marginTop: 4 },
  choiceGrid: { gap: 8, marginTop: 12 },
  choiceButton: { minHeight: 48, borderRadius: 17, backgroundColor: BrandColors.white, justifyContent: 'center', paddingHorizontal: 14 },
  choiceButtonSelected: { backgroundColor: BrandColors.ink },
  choiceText: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 16 },
  choiceTextSelected: { color: BrandColors.white },
  submitDuel: { height: 56, borderRadius: 20, backgroundColor: BrandColors.yellow, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  submitDuelText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 17 },
});
