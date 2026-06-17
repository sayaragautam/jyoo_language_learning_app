import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { JyooMascot, JyooMood } from '../../components/JyooMascot';
import { RewardLottie } from '../../components/RewardLottie';
import { BrandColors, BrandFonts } from '../../constants/Brand';
import { useCompletedLessons } from '../../hooks/useCompletedLessons';
import { api, BackendLesson, JyooNotification } from '../../lib/api';
import fireAnimation from '../../assets/media/Fire.lottie';

const nodeImages = {
  final: require('../../assets/nodes/final.png'),
  learn: require('../../assets/nodes/learn.png'),
  locked: require('../../assets/nodes/locked.png'),
  start: require('../../assets/nodes/start.png'),
};

type Lesson = {
  id: string;
  title: string;
  subtitle: string;
  mood: JyooMood;
};

type LessonSection = { title: string; subtitle: string; color: string; lessons: Lesson[] };
type PathItem =
  | { type: 'lesson'; lesson: Lesson; lessonIndex: number }
  | { type: 'mascot'; id: string; mood: JyooMood; afterLesson: Lesson; side: 'left' | 'right' };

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
  const [notifications, setNotifications] = useState<JyooNotification[]>([]);
  const [smartNotifications, setSmartNotifications] = useState<JyooNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastNotificationSync, setLastNotificationSync] = useState<Date | null>(null);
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

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const loadNotifications = () => {
        api
          .notifications()
          .then((data) => {
            if (!isMounted) return;
            setNotifications(data.notifications || []);
            setSmartNotifications(data.smart_notifications || []);
            setUnreadCount(data.unread_count || 0);
            setLastNotificationSync(new Date());
          })
          .catch(() => {
            if (!isMounted) return;
            setNotifications([]);
            setSmartNotifications([]);
            setUnreadCount(0);
          });
      };
      loadNotifications();
      const notificationPoll = setInterval(loadNotifications, 12000);
      return () => {
        isMounted = false;
        clearInterval(notificationPoll);
      };
    }, [])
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

  const isLessonUnlocked = useCallback((lessonId: string) => {
    const lessonIndex = allLessons.findIndex((lesson) => lesson.id === lessonId);
    if (lessonIndex === 0) return true;
    if (lessonIndex < 0) return false;
    return isLessonCompleted(allLessons[lessonIndex - 1].id);
  }, [allLessons, isLessonCompleted]);

  const startLesson = (lessonId: string) => {
    if (!isLessonUnlocked(lessonId)) return;
    router.push({ pathname: '/(lessons)/lesson', params: { id: lessonId } });
  };

  const openNotifications = () => {
    if (unreadCount > 0) {
      api.markNotificationsRead().catch(() => {});
      setUnreadCount(0);
    }
  };

  const sectionPathItems = useCallback((section: LessonSection, sectionIndex: number): PathItem[] => {
    return section.lessons.flatMap((lesson, lessonIndex) => {
      const items: PathItem[] = [{ type: 'lesson', lesson, lessonIndex }];
      const isLastSectionLesson = lessonIndex === section.lessons.length - 1;
      const lessonSideIndex = lessonIndex % 5;
      const lessonSide = lessonSideIndex === 1 ? 'right' : lessonSideIndex === 3 ? 'left' : 'center';
      if (!isLastSectionLesson && lessonSide !== 'center') {
        items.push({
          type: 'mascot',
          id: `${section.title}-${lesson.id}-jyoo`,
          mood: lesson.mood,
          afterLesson: lesson,
          side: lessonSide === 'left' ? 'right' : 'left',
        });
      }
      return items;
    });
  }, []);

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

      {isLoadingLessons && <Text style={styles.statusText}>Loading lessons...</Text>}
      {lessonError && <Text style={styles.errorCopy}>{lessonError}</Text>}

      <View style={styles.notificationPanel}>
        <View style={styles.notificationHeader}>
          <View>
            <View style={styles.liveRow}>
              <View style={[styles.liveDot, unreadCount > 0 && styles.liveDotHot]} />
              <Text style={styles.kicker}>{lastNotificationSync ? 'live now' : 'today'}</Text>
            </View>
            <Text style={styles.notificationTitle}>Notifications</Text>
          </View>
          <Pressable
            style={styles.bellButton}
            onPress={() => {
              openNotifications();
              router.push('/notifications' as any);
            }}
          >
            <Ionicons name={unreadCount > 0 ? 'notifications' : 'notifications-outline'} size={20} color={BrandColors.ink} />
            {unreadCount > 0 && <Text style={styles.bellCount}>{unreadCount}</Text>}
          </Pressable>
        </View>
        {[...notifications.slice(0, 2), ...smartNotifications.slice(0, Math.max(0, 2 - notifications.length))].map((item) => (
          <Pressable
            key={String(item.id)}
            style={styles.notificationRow}
            onPress={() => {
              openNotifications();
              router.push((item.metadata?.duel_id ? '/friends' : '/notifications') as any);
            }}
          >
            <View style={[styles.notificationDot, !item.is_read && styles.notificationDotUnread]} />
            <View style={styles.notificationCopy}>
              <Text style={styles.notificationItemTitle}>{item.title}</Text>
              <Text style={styles.notificationBody} numberOfLines={2}>{item.body}</Text>
            </View>
          </Pressable>
        ))}
        <Pressable style={styles.notificationAll} onPress={() => router.push('/notifications' as any)}>
          <Text style={styles.notificationAllText}>View all updates</Text>
          <Ionicons name="chevron-forward" size={15} color={BrandColors.ink} />
        </Pressable>
      </View>

      {sections.map((section, sectionIndex) => {
        const completeInSection = section.lessons.filter((lesson) => isLessonCompleted(lesson.id)).length;
        return (
          <View key={section.title} style={styles.section}>
            <Animated.View style={[styles.sectionHeader, { backgroundColor: section.color, opacity: entryAnim }]}>
              <View>
                <Text style={styles.sectionNumber}>Section {sectionIndex + 1}</Text>
                <Text style={styles.sectionTitle}>{section.title}</Text>
              </View>
              <Text style={styles.sectionProgress}>{completeInSection}/{section.lessons.length}</Text>
            </Animated.View>
            <View style={styles.pathMap}>
              {sectionPathItems(section, sectionIndex).map((item, itemIndex) => {
                const side = itemIndex % 5;
                const alignStyle = side === 0 ? styles.nodeCenter : side === 1 ? styles.nodeRight : side === 2 ? styles.nodeCenter : side === 3 ? styles.nodeLeft : styles.nodeCenter;

                if (item.type === 'mascot') {
                  const visible = isLessonCompleted(item.afterLesson.id);
                  if (!visible) return null;
                  return (
                    <View key={item.id} style={[styles.pathNodeGroup, item.side === 'left' ? styles.nodeLeft : styles.nodeRight, styles.mascotNodeGroup]}>
                      <JyooMascot mood={item.mood} size={72} />
                    </View>
                  );
                }

                const lesson = item.lesson;
                const completed = isLessonCompleted(lesson.id);
                const locked = !isLessonUnlocked(lesson.id);
                const isFirstLesson = allLessons[0]?.id === lesson.id;
                const isFinalLesson = allLessons[allLessons.length - 1]?.id === lesson.id;
                const nodeImage = locked ? nodeImages.locked : isFinalLesson ? nodeImages.final : isFirstLesson ? nodeImages.start : nodeImages.learn;
                const nodeStyle = isFirstLesson ? styles.startNodeImage : isFinalLesson ? styles.finalNodeImage : styles.nodeImage;
                return (
                  <View key={lesson.id} style={[styles.pathNodeGroup, alignStyle]}>
                    <Pressable
                      disabled={locked}
                      onPress={() => startLesson(lesson.id)}
                      style={({ pressed }) => [styles.pathNodeWrap, pressed && !locked && styles.pathNodePressed, locked && styles.pathNodeDisabled]}
                    >
                      <Image source={nodeImage} style={nodeStyle} resizeMode="contain" />
                      {completed && !isFinalLesson && !isFirstLesson && (
                        <View style={styles.completedBadge}>
                          <Ionicons name="checkmark" size={17} color={BrandColors.white} />
                        </View>
                      )}
                    </Pressable>
                    <Text style={[styles.lessonTitle, locked && styles.lessonTitleLocked]} numberOfLines={1}>{lesson.title}</Text>
                  </View>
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
  content: { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 48 },
  toast: { position: 'absolute', top: 12, left: 20, right: 20, zIndex: 10, alignItems: 'center' },
  toastText: { overflow: 'hidden', borderRadius: 999, backgroundColor: '#58cc02', color: BrandColors.white, fontFamily: BrandFonts.nav, fontSize: 14, paddingHorizontal: 14, paddingVertical: 8 },
  darkToast: { top: 52 },
  darkToastText: { overflow: 'hidden', borderRadius: 999, backgroundColor: BrandColors.ink, color: BrandColors.white, fontFamily: BrandFonts.nav, fontSize: 14, paddingHorizontal: 14, paddingVertical: 8 },
  statusText: { color: '#8a8e9d', fontFamily: BrandFonts.nav, fontSize: 13, marginBottom: 14, textAlign: 'center' },
  errorCopy: { color: BrandColors.coral, fontFamily: BrandFonts.body, fontSize: 13, marginBottom: 14, textAlign: 'center' },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  notificationPanel: { marginBottom: 16, borderBottomColor: '#E8ECF1', borderBottomWidth: 1, paddingBottom: 12 },
  notificationHeader: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#58CC02' },
  liveDotHot: { backgroundColor: BrandColors.coral },
  notificationTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 26, lineHeight: 27 },
  bellButton: { minWidth: 42, height: 42, borderRadius: 21, backgroundColor: '#F0F3F5', alignItems: 'center', justifyContent: 'center' },
  bellCount: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, overflow: 'hidden', borderRadius: 9, backgroundColor: BrandColors.coral, color: BrandColors.white, fontFamily: BrandFonts.number, fontSize: 11, lineHeight: 18, textAlign: 'center' },
  notificationRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10 },
  notificationDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#D8DEE6' },
  notificationDotUnread: { backgroundColor: BrandColors.coral },
  notificationCopy: { flex: 1 },
  notificationItemTitle: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 15 },
  notificationBody: { color: '#73788A', fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 18, marginTop: 1 },
  notificationAll: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  notificationAllText: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 14 },
  section: { marginTop: 10 },
  sectionHeader: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    marginBottom: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionNumber: { color: 'rgba(255,255,255,0.88)', fontFamily: BrandFonts.nav, fontSize: 11, textTransform: 'uppercase' },
  sectionTitle: { color: BrandColors.white, fontFamily: BrandFonts.display, fontSize: 22, lineHeight: 23 },
  sectionProgress: {
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.24)',
    color: BrandColors.white,
    fontFamily: BrandFonts.number,
    fontSize: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pathMap: { minHeight: 150, paddingTop: 8 },
  pathNodeGroup: { width: 132, alignItems: 'center', marginBottom: 18 },
  mascotNodeGroup: { minHeight: 92, justifyContent: 'center', marginBottom: 6 },
  pathNodeWrap: { minHeight: 90, alignItems: 'center', justifyContent: 'flex-end' },
  pathNodePressed: { transform: [{ translateY: 3 }] },
  pathNodeDisabled: { opacity: 0.98 },
  nodeImage: { width: 82, height: 82 },
  finalNodeImage: { width: 84, height: 84 },
  startNodeImage: { width: 98, height: 118 },
  nodeLeft: { alignSelf: 'flex-start', marginLeft: 14 },
  nodeCenter: { alignSelf: 'center' },
  nodeRight: { alignSelf: 'flex-end', marginRight: 14 },
  completedBadge: {
    position: 'absolute',
    right: 18,
    top: 16,
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: BrandColors.white,
    borderRadius: 13,
    borderWidth: 2,
    backgroundColor: '#58cc02',
  },
  lessonTitle: { maxWidth: 132, color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 14, lineHeight: 17, marginTop: 5, textAlign: 'center' },
  lessonTitleLocked: { color: '#9ba2af' },
  streakOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 50, backgroundColor: 'rgba(3, 3, 3, 0.66)' },
  streakOverlayPressable: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  streakOverlayContent: { alignItems: 'center', justifyContent: 'center' },
  streakOverlayAnimation: { width: 240, height: 240, marginBottom: -8 },
  streakOverlayTitle: { color: BrandColors.white, fontFamily: BrandFonts.display, fontSize: 48, lineHeight: 50, textAlign: 'center' },
  streakOverlayText: { color: '#ffcf86', fontFamily: BrandFonts.nav, fontSize: 18, lineHeight: 24, marginTop: 6, textAlign: 'center' },
});
