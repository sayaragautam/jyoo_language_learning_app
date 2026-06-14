import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JyooMascot } from '../../components/JyooMascot';
import { useToast } from '../../components/ToastProvider';
import { BrandColors, BrandFonts } from '../../constants/Brand';
import { useAuth } from '../../contexts/AuthContext';
import { usePoints } from '../../contexts/PointsContext';
import { useStreak } from '../../contexts/StreakContext';
import { useCompletedLessons } from '../../hooks/useCompletedLessons';
import { useLives } from '../../hooks/useLives';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { signOut, user } = useAuth();
  const { points } = usePoints();
  const { streak } = useStreak();
  const { lives } = useLives();
  const { completedLessons } = useCompletedLessons();
  const realLessonCount = completedLessons.filter((lessonId) => lessonId !== '0').length;

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.show('Logged out. Jyoo saved your seat.', 'success');
      router.replace('/login');
    } catch {
      toast.show('Logged out locally.', 'info');
      router.replace('/login');
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <JyooMascot mood={user?.avatar_mood || 'delighted'} size={118} />
          </View>
          <Text style={styles.name}>{user?.display_name || 'Jyoo learner'}</Text>
          <Text style={styles.phone}>{user?.phone_number || 'Phone learner'}</Text>
        </View>

        <View style={styles.stats}>
          {[
            ['Points', points],
            ['Hearts', lives],
            ['Lessons', realLessonCount],
            ['Streak', streak],
          ].map(([label, value]) => (
            <View key={label} style={styles.stat}>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Pressable style={[styles.action, styles.featureAction]} onPress={() => router.push('/chat')}>
            <Text style={styles.actionTitle}>Talk with Jyoo</Text>
            <Text style={styles.actionCopy}>Practice phrases, ask for drills, and hear words aloud.</Text>
          </Pressable>
          <Pressable style={[styles.action, styles.featureAction]} onPress={() => router.push('/progress-report')}>
            <Text style={styles.actionTitle}>Progress card</Text>
            <Text style={styles.actionCopy}>See your level, focus, and today’s tiny plan.</Text>
          </Pressable>
          <Pressable style={styles.action} onPress={() => router.push('/leaderboard')}>
            <Text style={styles.actionTitle}>Leaderboard</Text>
            <Text style={styles.actionCopy}>See who owns the courtyard this week.</Text>
          </Pressable>
          <Pressable style={styles.action} onPress={() => router.push('/friends')}>
            <Text style={styles.actionTitle}>Friends</Text>
            <Text style={styles.actionCopy}>Practice with your small Jyoo circle.</Text>
          </Pressable>
        </View>

        <Pressable style={styles.logout} onPress={handleSignOut}>
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>

        <Text style={styles.credit}>Made by team dalbhatpower</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BrandColors.white,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 42,
  },
  hero: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 22,
  },
  avatar: {
    height: 150,
    justifyContent: 'center',
    marginBottom: 4,
  },
  name: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 34,
    lineHeight: 36,
    textAlign: 'center',
  },
  phone: {
    color: '#777b8e',
    fontFamily: BrandFonts.body,
    fontSize: 15,
    marginTop: 2,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e9edf2',
  },
  stat: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 26,
  },
  statLabel: {
    color: '#777b8e',
    fontFamily: BrandFonts.body,
    fontSize: 13,
    marginTop: -3,
  },
  actions: {
    marginTop: 28,
    gap: 18,
  },
  action: {
    paddingVertical: 12,
  },
  featureAction: {
    borderRadius: 22,
    backgroundColor: '#fff7df',
    borderWidth: 1,
    borderColor: '#eedb98',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  actionTitle: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 26,
  },
  actionCopy: {
    color: '#65697b',
    fontFamily: BrandFonts.body,
    fontSize: 16,
    lineHeight: 21,
    marginTop: -2,
  },
  logout: {
    alignSelf: 'center',
    marginTop: 34,
    borderRadius: 18,
    backgroundColor: BrandColors.ink,
    paddingHorizontal: 26,
    paddingVertical: 12,
  },
  logoutText: {
    color: BrandColors.white,
    fontFamily: BrandFonts.display,
    fontSize: 17,
  },
  credit: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 14,
    opacity: 0.5,
    textAlign: 'center',
    marginTop: 28,
  },
});
