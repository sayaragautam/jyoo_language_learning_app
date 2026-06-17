import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { JyooMascot } from '../../components/JyooMascot';
import { BrandColors, BrandFonts } from '../../constants/Brand';
import { usePoints } from '../../contexts/PointsContext';
import { api, PracticeGame, PracticePair } from '../../lib/api';

type RoundPair = PracticePair & { roundId: string };
type AnswerTile = { id: string; text: string; pairId: string };

const shuffle = <T,>(items: T[]) => {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
};

export default function GameScreen() {
  const [games, setGames] = useState<PracticeGame[]>([]);
  const [activeGame, setActiveGame] = useState<PracticeGame | null>(null);
  const [roundPairs, setRoundPairs] = useState<RoundPair[]>([]);
  const [answers, setAnswers] = useState<AnswerTile[]>([]);
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongAnswerId, setWrongAnswerId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAward, setShowAward] = useState(false);
  const awardAnim = useRef(new Animated.Value(0)).current;
  const entryAnim = useRef(new Animated.Value(0)).current;
  const awardedRoundKey = useRef<string | null>(null);
  const { addPoints, setPoints } = usePoints();

  useEffect(() => {
    Animated.timing(entryAnim, { toValue: 1, duration: 420, useNativeDriver: true }).start();
  }, [entryAnim]);

  useEffect(() => {
    let isMounted = true;
    api
      .practiceGames()
      .then(({ practice_games }) => {
        if (!isMounted) return;
        setGames(Array.isArray(practice_games) ? practice_games : []);
        setError(null);
      })
      .catch((caught) => {
        if (!isMounted) return;
        setGames([]);
        setError(caught instanceof Error ? caught.message : 'Could not load practice games.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const completedRound = activeGame && roundPairs.length > 0 && matchedIds.length === roundPairs.length;
  const scoreText = activeGame ? `${matchedIds.length}/${roundPairs.length}` : `${games.length} modes`;

  const startRound = (game: PracticeGame) => {
    const availablePairs = Array.isArray(game.pairs) ? game.pairs : [];
    if (availablePairs.length === 0) {
      setError(`${game.title} has no practice pairs yet. Add pairs in Django admin.`);
      return;
    }
    const selectedPairs = shuffle(availablePairs).slice(0, Math.min(5, availablePairs.length));
    const nextRoundPairs = selectedPairs.map((pair, index) => ({ ...pair, roundId: `pair-${pair.id}-${index}` }));
    setActiveGame(game);
    setRoundPairs(nextRoundPairs);
    setAnswers(shuffle(nextRoundPairs.map((pair) => ({ id: `answer-${pair.roundId}`, text: pair.answer, pairId: pair.roundId }))));
    setSelectedPromptId(null);
    setMatchedIds([]);
    setWrongAnswerId(null);
    awardedRoundKey.current = null;
  };

  const resetRound = () => {
    if (activeGame) startRound(activeGame);
  };

  const leaveRound = () => {
    setActiveGame(null);
    setRoundPairs([]);
    setAnswers([]);
    setMatchedIds([]);
    setSelectedPromptId(null);
  };

  const handleAnswer = (answer: AnswerTile) => {
    if (!selectedPromptId || matchedIds.includes(answer.pairId)) return;
    const isCorrect = selectedPromptId === answer.pairId;
    if (isCorrect) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMatchedIds((current) => [...current, answer.pairId]);
      setSelectedPromptId(null);
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    setWrongAnswerId(answer.id);
    setTimeout(() => setWrongAnswerId(null), 420);
  };

  useEffect(() => {
    if (!completedRound || !activeGame) return;
    const roundKey = `${activeGame.id}:${roundPairs.map((pair) => pair.roundId).join('|')}`;
    if (awardedRoundKey.current === roundKey) return;
    awardedRoundKey.current = roundKey;
    addPoints(activeGame.reward_points);
    api
      .awardPoints(activeGame.reward_points, `practice:${activeGame.slug}`)
      .then(({ points }) => setPoints(points))
      .catch((caught) => {
        if (__DEV__) console.warn('Practice reward will sync later:', caught);
      });
    setShowAward(true);
    awardAnim.setValue(0);
    Animated.sequence([
      Animated.spring(awardAnim, { toValue: 1, friction: 6, useNativeDriver: true }),
      Animated.delay(900),
      Animated.timing(awardAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => setShowAward(false));
  }, [activeGame, addPoints, awardAnim, completedRound, roundPairs, setPoints]);

  const mascotMood = useMemo(() => {
    if (completedRound) return 'joy';
    if (activeGame) return 'dogged';
    return 'excited';
  }, [activeGame, completedRound]);

  if (!activeGame) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.menuContent} showsVerticalScrollIndicator={false}>
          <Animated.View style={[styles.menuHero, { opacity: entryAnim }]}>
            <JyooMascot mood={mascotMood} size={86} />
            <View style={styles.heroCopy}>
              <Text style={styles.kicker}>practice</Text>
              <Text style={styles.heroTitle}>Pick a quick round.</Text>
              <Text style={styles.heroText}>Short backend-powered games. No fake courtyard cards. Jyoo is watching, respectfully.</Text>
            </View>
          </Animated.View>

          {isLoading && <Text style={styles.stateText}>Loading practice games from Django...</Text>}
          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.modeList}>
            {games.length === 0 && !isLoading && !error && (
              <View style={styles.emptyCard}>
                <JyooMascot mood="cute" size={58} />
                <Text style={styles.emptyTitle}>No practice games yet.</Text>
                <Text style={styles.emptyText}>Run the backend bootstrap or add active practice games in Django admin.</Text>
              </View>
            )}
            {games.map((game, index) => (
              <Pressable key={game.id} style={[styles.modeRow, { backgroundColor: game.color }]} onPress={() => startRound(game)}>
                <View style={styles.modeIndex}>
                  <Text style={styles.modeIndexText}>{index + 1}</Text>
                </View>
                <View style={styles.modeCopy}>
                  <Text style={styles.modeTitle}>{game.title}</Text>
                  <Text style={styles.modeSubtitle}>{game.subtitle}</Text>
                </View>
                <View style={styles.rewardPill}>
                  <Text style={styles.rewardText}>+{game.reward_points}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {showAward && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.awardToast,
            {
              opacity: awardAnim,
              transform: [{ translateY: awardAnim.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
            },
          ]}
        >
          <Text style={styles.awardText}>+{activeGame.reward_points} points</Text>
        </Animated.View>
      )}

      <View style={styles.roundHeader}>
        <Pressable style={styles.backButton} onPress={leaveRound}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.ink} />
        </Pressable>
        <View style={styles.roundTitleWrap}>
          <Text style={styles.kicker}>practice round</Text>
          <Text style={styles.roundTitle}>{activeGame.title}</Text>
        </View>
        <Text style={styles.score}>{scoreText}</Text>
      </View>

      <View style={styles.roundBody}>
        <View style={styles.promptPanel}>
          <JyooMascot mood={mascotMood} size={68} />
          <Text style={styles.instruction}>
            {completedRound ? 'Round cleared. Jyoo did a tiny rooftop dance.' : 'Tap a word, then tap its match.'}
          </Text>
        </View>

        <View style={styles.columns}>
          <View style={styles.column}>
            <Text style={styles.columnLabel}>English</Text>
            {roundPairs.map((pair) => {
              const matched = matchedIds.includes(pair.roundId);
              const selected = selectedPromptId === pair.roundId;
              return (
                <Pressable
                  key={pair.roundId}
                  disabled={matched}
                  onPress={() => setSelectedPromptId(pair.roundId)}
                  style={[styles.tile, selected && styles.tileSelected, matched && styles.tileMatched]}
                >
                  <Text style={[styles.tileText, matched && styles.tileTextMatched]}>{pair.prompt}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.column}>
            <Text style={styles.columnLabel}>Nepalbhasa</Text>
            {answers.map((answer) => {
              const matched = matchedIds.includes(answer.pairId);
              const wrong = wrongAnswerId === answer.id;
              return (
                <Pressable
                  key={answer.id}
                  disabled={matched}
                  onPress={() => handleAnswer(answer)}
                  style={[styles.tile, matched && styles.tileMatched, wrong && styles.tileWrong]}
                >
                  <Text style={[styles.tileText, matched && styles.tileTextMatched]}>{answer.text}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <Pressable style={styles.secondaryButton} onPress={resetRound}>
          <Text style={styles.secondaryText}>New round</Text>
        </Pressable>
        <Pressable style={styles.primaryButton} onPress={completedRound ? leaveRound : resetRound}>
          <Text style={styles.primaryText}>{completedRound ? 'Practice menu' : 'Shuffle'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BrandColors.white },
  menuContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 36 },
  menuHero: { minHeight: 128, flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroCopy: { flex: 1 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase' },
  heroTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 32, lineHeight: 33, marginTop: 2 },
  heroText: { color: '#676c7f', fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 20, marginTop: 6 },
  stateText: { color: '#676c7f', fontFamily: BrandFonts.body, fontSize: 14, marginTop: 20 },
  errorText: { color: BrandColors.coral, fontFamily: BrandFonts.body, fontSize: 14, marginTop: 20 },
  modeList: { gap: 10, marginTop: 22 },
  emptyCard: { alignItems: 'center', borderColor: '#E6EAF0', borderRadius: 24, borderWidth: 1, gap: 8, paddingHorizontal: 18, paddingVertical: 24 },
  emptyTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 22, lineHeight: 24, textAlign: 'center' },
  emptyText: { color: '#676c7f', fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  modeRow: { minHeight: 82, borderRadius: 26, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  modeIndex: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.72)', alignItems: 'center', justifyContent: 'center' },
  modeIndexText: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 16 },
  modeCopy: { flex: 1 },
  modeTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 22, lineHeight: 23 },
  modeSubtitle: { color: '#62667b', fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 18 },
  rewardPill: { minWidth: 48, height: 34, borderRadius: 17, backgroundColor: BrandColors.white, alignItems: 'center', justifyContent: 'center' },
  rewardText: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 16 },
  awardToast: { position: 'absolute', top: 18, left: 0, right: 0, zIndex: 20, alignItems: 'center' },
  awardText: { overflow: 'hidden', borderRadius: 999, backgroundColor: '#58CC02', color: BrandColors.white, fontFamily: BrandFonts.display, fontSize: 18, paddingHorizontal: 18, paddingVertical: 8 },
  roundHeader: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10 },
  backButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F0F3F5', alignItems: 'center', justifyContent: 'center' },
  roundTitleWrap: { flex: 1 },
  roundTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 28, lineHeight: 29 },
  score: { color: BrandColors.ink, fontFamily: BrandFonts.number, fontSize: 18 },
  roundBody: { flex: 1, paddingHorizontal: 18 },
  promptPanel: { minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 28, backgroundColor: '#F6F7F7', paddingHorizontal: 14, marginTop: 6 },
  instruction: { flex: 1, color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 16, lineHeight: 22 },
  columns: { flex: 1, flexDirection: 'row', gap: 12, marginTop: 18 },
  column: { flex: 1, gap: 9 },
  columnLabel: { color: '#8A8E9D', fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase', marginLeft: 4 },
  tile: { minHeight: 58, borderRadius: 20, backgroundColor: '#F7F8F8', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  tileSelected: { backgroundColor: '#FFF2C6' },
  tileMatched: { backgroundColor: '#58CC02' },
  tileWrong: { backgroundColor: '#FFE0DA' },
  tileText: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 15, textAlign: 'center' },
  tileTextMatched: { color: BrandColors.white },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 18 },
  secondaryButton: { flex: 1, height: 54, borderRadius: 20, backgroundColor: '#EEF1F3', alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: BrandColors.ink, fontFamily: BrandFonts.button, fontSize: 15 },
  primaryButton: { flex: 1, height: 54, borderRadius: 20, backgroundColor: BrandColors.ink, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: BrandColors.white, fontFamily: BrandFonts.button, fontSize: 15 },
});
