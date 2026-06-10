import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../../components/BackButton';
import { JyooMascot } from '../../components/JyooMascot';
import { useToast } from '../../components/ToastProvider';
import { BrandColors, BrandFonts } from '../../constants/Brand';
import { api, PublicJyooUser } from '../../lib/api';

export default function FriendProfileScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const [friend, setFriend] = useState<(PublicJyooUser & { is_self: boolean }) | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    api
      .friendProfile(id)
      .then(({ user }) => {
        setFriend(user);
        setError('');
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not load friend.'));
  }, [id]);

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
          <Pressable style={styles.challenge} onPress={() => toast.show('Friend duels are coming after practice battles.', 'info')}>
            <Text style={styles.challengeText}>Challenge soon</Text>
          </Pressable>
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
});
