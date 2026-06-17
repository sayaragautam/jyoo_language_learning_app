import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JyooMascot } from '../components/JyooMascot';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { usePoints } from '../contexts/PointsContext';
import { useStreak } from '../contexts/StreakContext';
import { useCompletedLessons } from '../hooks/useCompletedLessons';
import { useLives } from '../hooks/useLives';
import { AiProgressReportResponse, api } from '../lib/api';

export default function ProgressReportScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { points } = usePoints();
  const { streak } = useStreak();
  const { lives } = useLives();
  const { completedLessons } = useCompletedLessons();
  const realLessonCount = completedLessons.filter((lessonId) => lessonId !== '0').length;
  const [report, setReport] = useState<AiProgressReportResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const level = useMemo(() => {
    if (realLessonCount >= 12) return 'Pathfinder';
    if (realLessonCount >= 6) return 'Phrase builder';
    if (realLessonCount >= 2) return 'Word collector';
    return 'Fresh starter';
  }, [realLessonCount]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    api
      .aiProgressReport({
        points,
        streak,
        lives,
        completed_lessons: realLessonCount,
      })
      .then((data) => {
        if (isMounted) setReport(data);
      })
      .catch(() => {
        if (isMounted) {
          setReport({
            source: 'local',
            headline: 'Steady climb',
            summary: `${realLessonCount} lessons complete and ${points} points earned.`,
            focus: 'Hear words first, then choose faster.',
            daily_plan: ['Listen to five phrases', 'Clear one lesson', 'Review one missed word'],
          });
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [lives, points, realLessonCount, streak]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <Pressable style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={BrandColors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Progress card</Text>
        <Pressable style={styles.iconButton} onPress={() => router.push('/chat')}>
          <Ionicons name="chatbubble-ellipses" size={21} color={BrandColors.ink} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.mascotPlate}>
            <JyooMascot mood={streak > 0 ? 'excited' : 'delighted'} size={104} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.kicker}>{level}</Text>
            <Text style={styles.title}>{isLoading ? 'Reading your trail' : report?.headline || 'Steady climb'}</Text>
            <Text style={styles.summary}>{isLoading ? 'Jyoo is turning your progress into a tiny plan.' : report?.summary}</Text>
          </View>
        </View>

        <View style={styles.metrics}>
          {[
            { label: 'Points', value: points, icon: 'star' as const },
            { label: 'Streak', value: streak, icon: 'flame' as const },
            { label: 'Lessons', value: realLessonCount, icon: 'school' as const },
            { label: 'Hearts', value: lives, icon: 'heart' as const },
          ].map((item) => (
            <View key={item.label} style={styles.metric}>
              <Ionicons name={item.icon} size={18} color={BrandColors.coral} />
              <Text style={styles.metricValue}>{item.value}</Text>
              <Text style={styles.metricLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.focusCard}>
          <Text style={styles.sectionLabel}>Focus</Text>
          <Text style={styles.focusText}>{report?.focus || 'Clear one small lesson, then review once.'}</Text>
        </View>

        <View style={styles.planCard}>
          <Text style={styles.sectionLabel}>Today</Text>
          {(report?.daily_plan?.length ? report.daily_plan : ['Hear five words', 'Clear one lesson', 'Review mistakes']).slice(0, 3).map((item, index) => (
            <View key={`${item}-${index}`} style={styles.planRow}>
              <View style={styles.planNumber}>
                <Text style={styles.planNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles.planText}>{item}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Pressable style={styles.primary} onPress={() => router.push('/(tabs)')}>
            <Text style={styles.primaryText}>Continue lessons</Text>
            <Ionicons name="arrow-forward" size={20} color={BrandColors.white} />
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => router.push('/chat')}>
            <Ionicons name="chatbubble-ellipses" size={19} color={BrandColors.ink} />
            <Text style={styles.secondaryText}>Practice with Jyoo</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f7fbff' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginBottom: 10 },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 25 },
  content: { paddingHorizontal: 20 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12 },
  mascotPlate: { width: 122, height: 122, borderRadius: 28, backgroundColor: '#fff3bf', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#eadcae' },
  heroCopy: { flex: 1 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 34, lineHeight: 36 },
  summary: { color: '#667085', fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 21, marginTop: 6 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  metric: { width: '48%', minHeight: 104, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce8f3', padding: 14, justifyContent: 'center' },
  metricValue: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 30, marginTop: 4 },
  metricLabel: { color: '#6f7689', fontFamily: BrandFonts.nav, fontSize: 13 },
  focusCard: { marginTop: 16, borderRadius: 22, backgroundColor: BrandColors.ink, padding: 18 },
  sectionLabel: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase', marginBottom: 8 },
  focusText: { color: BrandColors.white, fontFamily: BrandFonts.display, fontSize: 26, lineHeight: 29 },
  planCard: { marginTop: 14, borderRadius: 22, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce8f3', padding: 16 },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  planNumber: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#e4f4fd', alignItems: 'center', justifyContent: 'center' },
  planNumberText: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 15 },
  planText: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 16, flex: 1 },
  actions: { marginTop: 18, gap: 10 },
  primary: { minHeight: 56, borderRadius: 19, backgroundColor: BrandColors.coral, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryText: { color: BrandColors.white, fontFamily: BrandFonts.display, fontSize: 19 },
  secondary: { minHeight: 54, borderRadius: 19, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce8f3', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  secondaryText: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 18 },
});
