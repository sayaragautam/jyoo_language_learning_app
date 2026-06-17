import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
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
          <View style={styles.identity}>
            <Text style={styles.kicker}>profile</Text>
            <Text style={styles.name}>{user?.display_name || 'Jyoo learner'}</Text>
            <Text style={styles.phone}>{user?.phone_number || 'Phone learner'}</Text>
          </View>
          <JyooMascot mood={user?.avatar_mood || 'delighted'} size={84} />
        </View>

        <View style={styles.stats}>
          {[
            { label: 'Points', value: points, icon: 'star' as const },
            { label: 'Hearts', value: lives, icon: 'heart' as const },
            { label: 'Lessons', value: realLessonCount, icon: 'book' as const },
            { label: 'Streak', value: streak, icon: 'flame' as const },
          ].map((item) => (
            <View key={item.label} style={styles.stat}>
              <Ionicons name={item.icon} size={17} color={BrandColors.coral} />
              <Text style={styles.statValue}>{item.value}</Text>
              <Text style={styles.statLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          {[
            { title: 'Talk with Jyoo', copy: 'Practice phrases and hear words aloud.', route: '/chat' as const, icon: 'chatbubble-ellipses' as const },
            { title: 'Progress card', copy: 'Your focus, level, and next tiny plan.', route: '/progress-report' as const, icon: 'analytics' as const },
            { title: 'Leaderboard', copy: 'See who owns the courtyard this week.', route: '/leaderboard' as const, icon: 'trophy' as const },
            { title: 'Friends', copy: 'Practice with your small Jyoo circle.', route: '/friends' as const, icon: 'people' as const },
          ].map((item) => (
            <Pressable key={item.title} style={styles.action} onPress={() => router.push(item.route)}>
              <View style={styles.actionIcon}>
                <Ionicons name={item.icon} size={19} color={BrandColors.ink} />
              </View>
              <View style={styles.actionCopyWrap}>
                <Text style={styles.actionTitle}>{item.title}</Text>
                <Text style={styles.actionCopy}>{item.copy}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#a4a9b6" />
            </Pressable>
          ))}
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
    minHeight: 132,
    alignItems: 'center',
    backgroundColor: BrandColors.yellow,
    borderRadius: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  identity: {
    flex: 1,
  },
  kicker: {
    color: BrandColors.coral,
    fontFamily: BrandFonts.nav,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  name: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 34,
    lineHeight: 35,
  },
  phone: {
    color: 'rgba(43,45,68,0.72)',
    fontFamily: BrandFonts.body,
    fontSize: 15,
    marginTop: 2,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 14,
  },
  stat: {
    alignItems: 'center',
    backgroundColor: '#f3f5f7',
    borderRadius: 18,
    flex: 1,
    minHeight: 82,
    justifyContent: 'center',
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
    marginTop: 18,
    gap: 9,
  },
  action: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#eceff4',
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 76,
    paddingHorizontal: 14,
  },
  actionIcon: {
    alignItems: 'center',
    backgroundColor: '#fff4cf',
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  actionCopyWrap: {
    flex: 1,
  },
  actionTitle: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 22,
    lineHeight: 24,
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
