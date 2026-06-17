import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, BackHandler, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CustomButton from '../components/CustomButton';
import { JyooLogo } from '../components/JyooLogo';
import { JyooMascot } from '../components/JyooMascot';
import { useToast } from '../components/ToastProvider';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { useAuth } from '../contexts/AuthContext';
import { useOnboarding } from '../hooks/useOnboarding';
import { api, JyooMood } from '../lib/api';

type Choice = { id: string; title: string; subtitle: string; icon?: keyof typeof Ionicons.glyphMap; disabled?: boolean };

const motivations: Choice[] = [
  { id: 'family', title: 'Talk with family', subtitle: 'Catch kitchen, courtyard, and festival words.', icon: 'people' },
  { id: 'roots', title: 'Reconnect with roots', subtitle: 'Learn the language behind places and stories.', icon: 'leaf' },
  { id: 'travel', title: 'Move around better', subtitle: 'Useful phrases for streets, shops, and bahals.', icon: 'map' },
  { id: 'curious', title: 'I am just curious', subtitle: 'Tiny lessons. No pressure. Jyoo approves.', icon: 'sparkles' },
];

const languages: Choice[] = [
  { id: 'Nepalbhasa', title: 'Nepalbhasa', subtitle: 'Start with Patan courtyard basics.', icon: 'chatbubbles' },
  { id: 'Maithili', title: 'Maithili', subtitle: 'Coming next. Jyoo is collecting stories.', icon: 'time', disabled: true },
  { id: 'Sunuwar', title: 'Sunuwar', subtitle: 'Coming next. Jyoo is collecting stories.', icon: 'time', disabled: true },
];

const levels: Choice[] = [
  { id: 'I know zero. Be gentle.', title: 'New-new learner', subtitle: 'Start from greetings and survival words.', icon: 'flower' },
  { id: 'I know a few words.', title: 'I know a few words', subtitle: 'Move a little faster through basics.', icon: 'walk' },
  { id: 'I understand family talk.', title: 'I understand some talk', subtitle: 'Practice phrases and recall.', icon: 'ear' },
  { id: 'Test me, Jyoo.', title: 'Test me, Jyoo', subtitle: 'Begin with a sharper challenge.', icon: 'flash' },
];

const moods: { id: JyooMood; label: string; subtitle: string }[] = [
  { id: 'delighted', label: 'Bright', subtitle: 'Big cheer energy' },
  { id: 'dogged', label: 'Brave', subtitle: 'Focused little fighter' },
  { id: 'joy', label: 'Playful', subtitle: 'Chaos, but kind' },
  { id: 'cute', label: 'Soft', subtitle: 'Gentle paw taps' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { completeOnboarding } = useOnboarding();
  const { completeRemoteOnboarding } = useAuth();
  const [step, setStep] = useState(0);
  const [motivation, setMotivation] = useState('family');
  const [language, setLanguage] = useState('Nepalbhasa');
  const [level, setLevel] = useState(levels[0].id);
  const [displayName, setDisplayName] = useState('');
  const [mood, setMood] = useState<JyooMood>('delighted');
  const [loading, setLoading] = useState(false);
  const appear = useMemo(() => new Animated.Value(1), []);

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step > 0) {
        setStep((value) => value - 1);
        return true;
      }
      return true;
    });
    return () => backHandler.remove();
  }, [step]);

  useEffect(() => {
    appear.setValue(0);
    Animated.timing(appear, { toValue: 1, duration: 280, useNativeDriver: true }).start();
  }, [appear, step]);

  const next = () => setStep((value) => Math.min(value + 1, 4));
  const back = () => setStep((value) => Math.max(value - 1, 0));

  const finish = async () => {
    const name = displayName.trim();
    if (name.length < 2) {
      toast.show('Tell Jyoo your name first.', 'error');
      return;
    }
    setLoading(true);
    try {
      await completeOnboarding();
      await completeRemoteOnboarding({
        display_name: name,
        avatar_mood: mood,
        learning_language: language,
        starting_level: `${level} Motivation: ${motivation}`,
      });
      const { lessons } = await api.lessons();
      const firstLesson = lessons.sort((a, b) => a.order - b.order)[0];
      toast.show(`Welcome, ${name}. First lesson unlocked.`, 'success');
      if (firstLesson) {
        router.replace({ pathname: '/(lessons)/lesson', params: { id: String(firstLesson.id) } });
      } else {
        router.replace('/(tabs)');
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not finish onboarding.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const progress = (step + 1) / 5;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 18 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.topBar}>
        <Pressable onPress={back} disabled={step === 0} style={[styles.backButton, step === 0 && styles.backDisabled]}>
          <Ionicons name="chevron-back" size={23} color={BrandColors.ink} />
        </Pressable>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.stepText}>{step + 1}/5</Text>
      </View>

      <Animated.View style={[styles.stage, { opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>
        {step === 0 && (
          <>
            <JyooLogo width={132} height={34} />
            <JyooMascot mood="joy" size={160} style={styles.heroMascot} />
            <Text style={styles.title}>Let’s bring a voice back.</Text>
            <Text style={styles.copy}>
              Jyoo teaches in tiny game-like steps: hear it, choose it, build it, remember it tomorrow.
            </Text>
            <View style={styles.promiseRow}>
              <Text style={styles.promise}>3 min lessons</Text>
              <Text style={styles.promise}>daily streaks</Text>
              <Text style={styles.promise}>real phrases</Text>
            </View>
          </>
        )}

        {step === 1 && (
          <>
            <Text style={styles.kicker}>your reason</Text>
            <Text style={styles.title}>Why are you learning?</Text>
            <Text style={styles.copy}>We’ll tune your first path around what matters to you.</Text>
            <ChoiceList choices={motivations} selected={motivation} onSelect={setMotivation} />
          </>
        )}

        {step === 2 && (
          <>
            <Text style={styles.kicker}>language</Text>
            <Text style={styles.title}>Pick your first voice.</Text>
            <Text style={styles.copy}>Start focused. More community languages can join the journey later.</Text>
          <ChoiceList choices={languages} selected={language} onSelect={setLanguage} />
          </>
        )}

        {step === 3 && (
          <>
            <Text style={styles.kicker}>starting point</Text>
            <Text style={styles.title}>How much do you know?</Text>
            <Text style={styles.copy}>No shame, no exam face. Jyoo just needs the right ramp.</Text>
            <ChoiceList choices={levels} selected={level} onSelect={setLevel} />
          </>
        )}

        {step === 4 && (
          <>
            <View style={styles.identityHero}>
              <View style={styles.identityCopy}>
                <Text style={styles.kicker}>identity</Text>
                <Text style={styles.title}>Make Jyoo yours.</Text>
              </View>
              <JyooMascot mood={mood} size={108} />
            </View>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="What should Jyoo call you?"
              placeholderTextColor="#85899A"
              style={styles.input}
              maxLength={40}
            />
            <View style={styles.moodGrid}>
              {moods.map((item) => {
                const active = mood === item.id;
                return (
                  <Pressable key={item.id} onPress={() => setMood(item.id)} style={[styles.moodCard, active && styles.moodActive]}>
                    <JyooMascot mood={item.id} size={48} />
                    <Text style={styles.moodTitle}>{item.label}</Text>
                    <Text style={styles.moodSubtitle}>{item.subtitle}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </Animated.View>

      <CustomButton
        text={loading ? 'Preparing...' : step === 4 ? 'Start first lesson' : 'Continue'}
        onPress={step === 4 ? finish : next}
        backgroundColor={BrandColors.ink}
        textColor={BrandColors.white}
        borderWidth={0}
        borderColor={BrandColors.ink}
        fontFamily={BrandFonts.button}
        fontSize={18}
        fontWeight="900"
        borderRadius={18}
        paddingVertical={17}
        style={styles.cta}
        disabled={loading}
      />
    </KeyboardAvoidingView>
  );
}

function ChoiceList({
  choices,
  selected,
  onSelect,
}: {
  choices: Choice[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <View style={styles.choiceList}>
      {choices.map((choice) => {
        const active = selected === choice.id;
        return (
          <Pressable
            key={choice.id}
            onPress={() => !choice.disabled && onSelect(choice.id)}
            disabled={choice.disabled}
            style={[styles.choice, active && styles.choiceActive, choice.disabled && styles.choiceDisabled]}
          >
            <View style={[styles.choiceIcon, active && styles.choiceIconActive]}>
              {choice.icon && <Ionicons name={choice.icon} size={18} color={active ? BrandColors.ink : '#7A7F90'} />}
            </View>
            <View style={styles.choiceCopy}>
              <Text style={styles.choiceTitle}>{choice.title}</Text>
              <Text style={styles.choiceSubtitle}>{choice.subtitle}</Text>
            </View>
            {choice.disabled ? (
              <Text style={styles.soonText}>soon</Text>
            ) : (
              active && <Ionicons name="checkmark-circle" size={24} color={BrandColors.ink} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.white,
    paddingHorizontal: 22,
  },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EEF2F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backDisabled: {
    opacity: 0,
  },
  progressTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    backgroundColor: '#E7EBEF',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: BrandColors.yellow,
  },
  stepText: {
    color: '#767B8C',
    fontFamily: BrandFonts.number,
    fontSize: 14,
    width: 34,
    textAlign: 'right',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },
  heroMascot: {
    marginTop: 26,
    marginBottom: 12,
  },
  kicker: {
    alignSelf: 'flex-start',
    color: BrandColors.coral,
    fontFamily: BrandFonts.nav,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 38,
    lineHeight: 39,
    textAlign: 'center',
  },
  copy: {
    color: '#5F6474',
    fontFamily: BrandFonts.body,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    maxWidth: 342,
    marginTop: 10,
  },
  promiseRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 26,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  promise: {
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: '#EFF3F6',
    color: BrandColors.ink,
    fontFamily: BrandFonts.nav,
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  choiceList: {
    width: '100%',
    gap: 10,
    marginTop: 24,
  },
  choice: {
    minHeight: 78,
    borderRadius: 25,
    backgroundColor: '#F1F4F6',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  choiceActive: {
    backgroundColor: BrandColors.yellow,
  },
  choiceDisabled: {
    opacity: 0.62,
  },
  choiceIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceIconActive: {
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  choiceCopy: {
    flex: 1,
  },
  choiceTitle: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 21,
    lineHeight: 22,
  },
  choiceSubtitle: {
    color: '#626779',
    fontFamily: BrandFonts.body,
    fontSize: 13,
    lineHeight: 18,
  },
  soonText: {
    color: '#767B8C',
    fontFamily: BrandFonts.nav,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  identityHero: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  identityCopy: {
    flex: 1,
  },
  input: {
    width: '100%',
    height: 58,
    borderRadius: 20,
    backgroundColor: '#EEF3F6',
    color: BrandColors.ink,
    fontFamily: BrandFonts.nav,
    fontSize: 17,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  moodGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  moodCard: {
    width: '48%',
    minHeight: 122,
    borderRadius: 24,
    backgroundColor: '#F1F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  moodActive: {
    backgroundColor: BrandColors.yellow,
  },
  moodTitle: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 19,
    marginTop: -4,
  },
  moodSubtitle: {
    color: '#626779',
    fontFamily: BrandFonts.body,
    fontSize: 12,
    textAlign: 'center',
  },
  cta: {
    width: '100%',
  },
});
