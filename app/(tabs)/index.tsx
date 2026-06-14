import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { JyooMascot, JyooMood } from '../../components/JyooMascot';
import { RewardLottie } from '../../components/RewardLottie';
import { BrandColors, BrandFonts } from '../../constants/Brand';
import { useCompletedLessons } from '../../hooks/useCompletedLessons';
import { api, BackendLesson } from '../../lib/api';
import fireAnimation from '../../assets/media/Fire.lottie';

type Lesson = {
  id: string;
  title: string;
  subtitle: string;
  mood: JyooMood;
};

type LessonSection = { title: string; subtitle: string; color: string; lessons: Lesson[] };

function groupLessons(lessons: BackendLesson[]): LessonSection[] {
  const sectionMap = new Map<string, LessonSection>();
  lessons
    .slice()
    .sort((a, b) => a.order - b.order)
    .forEach((lesson) => {
      const key = lesson.section_title || 'Jyoo Lessons';
      const section = sectionMap.get(key) ?? {
        title: key,
        subtitle: lesson.section_subtitle,
        color: lesson.section_color || BrandColors.yellow,
        lessons: [],
      };
      section.lessons.push({
        id: String(lesson.id),
        title: lesson.title,
        subtitle: lesson.description,
        mood: lesson.mood || 'delighted',
      });
      sectionMap.set(key, section);
    });
  return Array.from(sectionMap.values());
}

export default function HomeScreen() {
  const router = useRouter();
  const { isLessonCompleted } = useCompletedLessons();
  const [sections, setSections] = useState<LessonSection[]>([]);
  const [isLoadingLessons, setIsLoadingLessons] = useState(true);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showPoints, setShowPoints] = useState(false);
  const [pointsValue, setPointsValue] = useState(0);
  const [showStreakMet, setShowStreakMet] = useState(false);
  const [streakValue, setStreakValue] = useState(0);
  const welcomeAnim = useRef(new Animated.Value(0)).current;
  const pointsAnim = useRef(new Animated.Value(0)).current;
  const entryAnim = useRef(new Animated.Value(0)).current;
  const streakAnim = useRef(new Animated.Value(0)).current;
  const streakScaleAnim = useRef(new Animated.Value(0.9)).current;
  const streakHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Animated.timing(entryAnim, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, [entryAnim]);

  const hideStreakOverlay = useCallback(() => {
    if (streakHideTimer.current) {
      clearTimeout(streakHideTimer.current);
      streakHideTimer.current = null;
    }

    Animated.timing(streakAnim, { toValue: 0, duration: 240, useNativeDriver: true }).start(() => {
      setShowStreakMet(false);
    });
  }, [streakAnim]);

  const showStreakOverlay = useCallback((value: number) => {
    if (streakHideTimer.current) {
      clearTimeout(streakHideTimer.current);
    }

    setStreakValue(value);
    setShowStreakMet(true);
    streakAnim.setValue(0);
    streakScaleAnim.setValue(0.9);
    Animated.parallel([
      Animated.timing(streakAnim, { toValue: 1, duration: 280, useNativeDriver: true }),
      Animated.spring(streakScaleAnim, { toValue: 1, useNativeDriver: true, tension: 90, friction: 8 }),
    ]).start();
    streakHideTimer.current = setTimeout(hideStreakOverlay, 2800);
  }, [hideStreakOverlay, streakAnim, streakScaleAnim]);

  useFocusEffect(
    useCallback(() => {
      let pollTimer: ReturnType<typeof setInterval> | null = null;
      let pollAttempts = 0;

      const consumePendingStreak = () => {
        const pendingStreak = Number((globalThis as any).showStreakMet || 0);
        if (pendingStreak > 0) {
          (globalThis as any).showStreakMet = 0;
          showStreakOverlay(pendingStreak);
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
          return true;
        }
        return false;
      };

      if (!consumePendingStreak()) {
        pollTimer = setInterval(() => {
          pollAttempts += 1;
          if (consumePendingStreak() || pollAttempts >= 20) {
            if (pollTimer) {
              clearInterval(pollTimer);
              pollTimer = null;
            }
          }
        }, 300);
      }

      return () => {
        if (pollTimer) {
          clearInterval(pollTimer);
        }
      };
    }, [showStreakOverlay])
  );

  useEffect(() => {
    return () => {
      if (streakHideTimer.current) {
        clearTimeout(streakHideTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    api
      .lessons()
      .then(({ lessons }) => {
        if (!isMounted) return;
        setSections(groupLessons(lessons));
        setLessonError(null);
      })
      .catch((error) => {
        if (!isMounted) return;
        setSections([]);
        setLessonError(error instanceof Error ? error.message : 'Could not load lessons.');
      })
      .finally(() => {
        if (isMounted) setIsLoadingLessons(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if ((globalThis as any).showPointsAwarded) {
      setPointsValue((globalThis as any).showPointsAwarded);
      setShowPoints(true);
      pointsAnim.setValue(1);
      Animated.timing(pointsAnim, { toValue: 0, duration: 1200, useNativeDriver: true }).start(() => setShowPoints(false));
      (globalThis as any).showPointsAwarded = 0;
    }
  }, [pointsAnim]);

  useEffect(() => {
    if ((globalThis as any).showWelcomeBack) {
      setShowWelcome(true);
      Animated.timing(welcomeAnim, { toValue: 1, duration: 360, useNativeDriver: true }).start(() => {
        setTimeout(() => {
          Animated.timing(welcomeAnim, { toValue: 0, duration: 360, useNativeDriver: true }).start(() => setShowWelcome(false));
        }, 1200);
      });
      (globalThis as any).showWelcomeBack = false;
    }
  }, [welcomeAnim]);

  const allLessons = useMemo(() => sections.flatMap((section) => section.lessons), [sections]);
  const completedCount = allLessons.filter((lesson) => isLessonCompleted(lesson.id)).length;
  const nextLesson = allLessons.find((lesson) => !isLessonCompleted(lesson.id)) ?? allLessons[0];

  const startLesson = (lessonId: string) => {
    router.push({ pathname: '/(lessons)/lesson', params: { id: lessonId } });
  };

  return (
    <View style={styles.root}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {showPoints && (
        <Animated.View style={[styles.toast, { opacity: pointsAnim }]} pointerEvents="none">
          <Text style={styles.toastText}>{`+${pointsValue} points`}</Text>
        </Animated.View>
      )}
      {showWelcome && (
        <Animated.View style={[styles.toast, styles.darkToast, { opacity: welcomeAnim }]} pointerEvents="none">
          <Text style={styles.darkToastText}>Hi, Jyoo saved your seat.</Text>
        </Animated.View>
      )}

      <Animated.View style={[styles.header, { opacity: entryAnim }]}>
        <View style={styles.headerText}>
          <Text style={styles.kicker}>learn</Text>
          <Text style={styles.title}>Today’s next step</Text>
          <Text style={styles.subtitle}>{completedCount}/{allLessons.length} lessons complete</Text>
        </View>
        <Pressable style={[styles.continueButton, !nextLesson && styles.continueDisabled]} disabled={!nextLesson} onPress={() => nextLesson && startLesson(nextLesson.id)}>
          <Text style={styles.continueText}>Continue</Text>
          <Ionicons name="arrow-forward" size={17} color={BrandColors.white} />
        </Pressable>
      </Animated.View>

      <View style={styles.nextStrip}>
        <JyooMascot mood={nextLesson?.mood ?? 'dogged'} size={54} />
        <View style={styles.nextCopy}>
          <Text style={styles.nextLabel}>{isLoadingLessons ? 'Loading' : lessonError ? 'Backend' : 'Next lesson'}</Text>
          <Text style={styles.nextTitle}>{isLoadingLessons ? 'Finding Jyoo’s path...' : lessonError ? 'Lessons unavailable' : nextLesson?.title ?? 'No lessons yet'}</Text>
          {lessonError && <Text style={styles.errorCopy}>{lessonError}</Text>}
        </View>
      </View>

      {sections.map((section, sectionIndex) => {
        const completeInSection = section.lessons.filter((lesson) => isLessonCompleted(lesson.id)).length;
        return (
          <View key={section.title} style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionNumber}>Section {sectionIndex + 1}</Text>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                <Text style={styles.sectionSubtitle}>{section.subtitle}</Text>
              </View>
              <Text style={styles.sectionProgress}>{completeInSection}/{section.lessons.length}</Text>
            </View>
            <View style={styles.lessonGrid}>
              {section.lessons.map((lesson) => {
                const completed = isLessonCompleted(lesson.id);
                const current = lesson.id === nextLesson.id;
                return (
                  <Pressable
                    key={lesson.id}
                    onPress={() => startLesson(lesson.id)}
                    style={[styles.lessonTile, current && styles.lessonCurrent]}
                  >
                    <View style={[styles.lessonIcon, { backgroundColor: current ? section.color : completed ? '#58cc02' : '#edf1f4' }]}>
                      {completed ? (
                        <Ionicons name="checkmark" size={22} color={BrandColors.white} />
                      ) : (
                        <Text style={[styles.lessonIndex, current && styles.lessonIndexCurrent]}>{lesson.id}</Text>
                      )}
                    </View>
                    <View style={styles.lessonText}>
                      <Text style={styles.lessonTitle} numberOfLines={1}>{lesson.title}</Text>
                      <Text style={styles.lessonSubtitle} numberOfLines={2}>{lesson.subtitle}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      </ScrollView>

      {showStreakMet && (
        <Animated.View style={[styles.streakOverlay, { opacity: streakAnim }]} pointerEvents="auto">
          <Pressable style={styles.streakOverlayPressable} onPress={hideStreakOverlay}>
            <Animated.View style={[styles.streakOverlayContent, { transform: [{ scale: streakScaleAnim }] }]}>
              <RewardLottie
                source={fireAnimation}
                style={styles.streakOverlayAnimation}
                fallbackIcon="flame"
                fallbackColor={BrandColors.coral}
                fallbackBackgroundColor="#231414"
                fallbackSize={74}
              />
              <Text style={styles.streakOverlayTitle}>Streak met</Text>
              <Text style={styles.streakOverlayText}>
                {streakValue} day{streakValue === 1 ? '' : 's'} strong
              </Text>
            </Animated.View>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BrandColors.white },
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 34 },
  toast: { position: 'absolute', top: 12, left: 20, right: 20, zIndex: 10, alignItems: 'center' },
  toastText: { overflow: 'hidden', borderRadius: 999, backgroundColor: '#58cc02', color: BrandColors.white, fontFamily: BrandFonts.nav, fontSize: 14, paddingHorizontal: 14, paddingVertical: 8 },
  darkToast: { top: 52 },
  darkToastText: { overflow: 'hidden', borderRadius: 999, backgroundColor: BrandColors.ink, color: BrandColors.white, fontFamily: BrandFonts.nav, fontSize: 14, paddingHorizontal: 14, paddingVertical: 8 },
  header: { minHeight: 82, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerText: { flex: 1 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.8 },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 30, lineHeight: 31 },
  subtitle: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 13, marginTop: 1 },
  continueButton: { height: 42, borderRadius: 21, backgroundColor: BrandColors.ink, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 15 },
  continueDisabled: { opacity: 0.45 },
  continueText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 15 },
  nextStrip: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, backgroundColor: '#f1f5f8', paddingHorizontal: 14, marginBottom: 18 },
  nextCopy: { flex: 1 },
  nextLabel: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  nextTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 22, lineHeight: 23 },
  errorCopy: { color: BrandColors.coral, fontFamily: BrandFonts.body, fontSize: 12, marginTop: 2 },
  section: { marginTop: 22 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 },
  sectionNumber: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  sectionTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 27, lineHeight: 28 },
  sectionSubtitle: { color: '#6b6f80', fontFamily: BrandFonts.body, fontSize: 13, maxWidth: 250 },
  sectionProgress: { color: '#8a8e9d', fontFamily: BrandFonts.number, fontSize: 18 },
  lessonGrid: { gap: 9 },
  lessonTile: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, paddingHorizontal: 10, paddingVertical: 8 },
  lessonCurrent: { backgroundColor: '#fff7dc' },
  lessonIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  lessonIndex: { color: '#8a8e9d', fontFamily: BrandFonts.number, fontSize: 17 },
  lessonIndexCurrent: { color: BrandColors.white },
  lessonText: { flex: 1 },
  lessonTitle: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 16 },
  lessonSubtitle: { color: '#747889', fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 18 },
  streakOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 50, backgroundColor: '#030303' },
  streakOverlayPressable: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  streakOverlayContent: { alignItems: 'center', justifyContent: 'center' },
  streakOverlayAnimation: { width: 240, height: 240, marginBottom: -8 },
  streakOverlayTitle: { color: BrandColors.white, fontFamily: BrandFonts.display, fontSize: 48, lineHeight: 50, textAlign: 'center' },
  streakOverlayText: { color: '#ffcf86', fontFamily: BrandFonts.nav, fontSize: 18, lineHeight: 24, marginTop: 6, textAlign: 'center' },
});
