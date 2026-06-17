import Ionicons from '@expo/vector-icons/Ionicons';
import { createAudioPlayer } from 'expo-audio';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JyooMascot } from '../components/JyooMascot';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { api } from '../lib/api';

const soundIcon = require('../assets/icons/soundicon.png');

type Message = {
  role: 'learner' | 'jyoo';
  text: string;
  practice?: string;
  nextPrompt?: string;
};

const STARTERS = [
  { label: 'Translate', prompt: 'How do I say thank you?' },
  { label: 'Correct me', prompt: 'Correct this: ji Nepalbhasa sikay' },
  { label: 'Roleplay', prompt: 'Roleplay ordering tea with me.' },
  { label: 'Quiz', prompt: 'Quiz me on market phrases.' },
];
const KNOWN_PHRASES = [
  { phrase: 'ase', devanagari: 'असे' },
  { phrase: 'baa', devanagari: 'बा' },
  { phrase: 'binti', devanagari: 'बिन्ती' },
  { phrase: 'biu', devanagari: 'बिउ' },
  { phrase: 'chaa', devanagari: 'चा' },
  { phrase: 'chha', devanagari: 'छ' },
  { phrase: 'chhen', devanagari: 'छें' },
  { phrase: 'chhota', devanagari: 'छोटा' },
  { phrase: 'chya ma', devanagari: 'छ्य मा' },
  { phrase: 'dabu', devanagari: 'दाबु' },
  { phrase: 'dega', devanagari: 'देग' },
  { phrase: 'dega neta', devanagari: 'देग नेता' },
  { phrase: 'dha', devanagari: 'धा' },
  { phrase: 'gana', devanagari: 'गन' },
  { phrase: 'guli', devanagari: 'गुलि' },
  { phrase: 'ja', devanagari: 'जा' },
  { phrase: 'ji', devanagari: 'जि' },
  { phrase: 'ji Nepalbhasa sikay', devanagari: 'जि नेपालभाषा सिकय' },
  { phrase: 'jwa', devanagari: 'ज्व' },
  { phrase: 'jyu', devanagari: 'ज्यु' },
  { phrase: 'kha', devanagari: 'ख' },
  { phrase: 'lapte', devanagari: 'लप्ते' },
  { phrase: 'lasakusa', devanagari: 'लसकुसा' },
  { phrase: 'maa', devanagari: 'मा' },
  { phrase: 'maha', devanagari: 'मह' },
  { phrase: 'makhu', devanagari: 'मखु' },
  { phrase: 'mim', devanagari: 'मिम' },
  { phrase: 'mitho', devanagari: 'मिठो' },
  { phrase: 'na', devanagari: 'न' },
  { phrase: 'Nepalbhasa', devanagari: 'नेपालभाषा' },
  { phrase: 'neta', devanagari: 'नेता' },
  { phrase: 'nya', devanagari: 'न्य' },
  { phrase: 'puna', devanagari: 'पुना' },
  { phrase: 'ramro', devanagari: 'राम्रो' },
  { phrase: 'samjhay', devanagari: 'सम्झय' },
  { phrase: 'sasto', devanagari: 'सस्तो' },
  { phrase: 'sikay', devanagari: 'सिकय' },
  { phrase: 'subhay', devanagari: 'सुभाय' },
  { phrase: 'subhay yana', devanagari: 'सुभाय याना' },
  { phrase: 'thulo', devanagari: 'थुलो' },
  { phrase: 'thwo', devanagari: 'थ्वो' },
  { phrase: 'wa', devanagari: 'वा' },
  { phrase: 'ya', devanagari: 'या' },
  { phrase: 'yana', devanagari: 'याना' },
];
const KNOWN_WORDS = KNOWN_PHRASES.map((item) => item.phrase);

function normalizePractice(text?: string) {
  return String(text || '')
    .trim()
    .replace(/^['"`]+|['"`.,!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function getPlayablePractice(text?: string) {
  const normalized = normalizePractice(text);
  return KNOWN_PHRASES.find((item) => normalizePractice(item.phrase) === normalized);
}

async function playPhrase(text: string) {
  const practice = getPlayablePractice(text);
  if (!practice) return;
  try {
    const response = await api.tts({ text: practice.devanagari });
    const player = createAudioPlayer(`data:${response.mime_type};base64,${response.audio_base64}`);
    player.volume = 0.9;
    player.play();
    setTimeout(() => player.remove(), 6000);
  } catch {}
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'jyoo',
      text: 'I am Jyoo Sika. Ask naturally, try a sentence, or request a phrase. I will keep the Nepal Bhasa precise.',
      nextPrompt: 'Ask for one phrase you would actually use today.',
    },
  ]);
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const send = async (value = text) => {
    const message = value.trim();
    if (!message || isLoading) return;
    setText('');
    const nextMessages: Message[] = [...messages, { role: 'learner', text: message }];
    setMessages(nextMessages);
    setIsLoading(true);
    try {
      const response = await api.aiChat({
        message,
        known_words: KNOWN_WORDS,
        recent_messages: nextMessages.slice(-6).map((item) => ({ role: item.role, text: item.text })),
      });
      setMessages((items) => [
        ...items,
        {
          role: 'jyoo',
          text: response.reply,
          practice: getPlayablePractice(response.practice)?.phrase,
          nextPrompt: response.next_prompt,
        },
      ]);
    } catch {
      setMessages((items) => [
        ...items,
        {
          role: 'jyoo',
          text: 'I lost the thread for a second. Ask again, or tell me what you want to practice.',
          nextPrompt: 'Try asking for one useful phrase.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingTop: insets.top + 8 }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Pressable style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={BrandColors.ink} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={styles.kicker}>nepal bhasa tutor</Text>
          <Text style={styles.title}>Jyoo Sika</Text>
          <Text style={styles.subtitle}>truthful phrases, gentle correction</Text>
        </View>
        <JyooMascot mood="delighted" size={54} />
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.thread}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((item, index) => {
          const practice = getPlayablePractice(item.practice);
          const isLearner = item.role === 'learner';
          return (
            <View key={`${item.role}-${index}`} style={[styles.messageRow, isLearner && styles.learnerRow]}>
              {!isLearner && (
                <View style={styles.teacherMark}>
                  <Text style={styles.teacherInitial}>सि</Text>
                </View>
              )}
              <View style={[styles.bubble, isLearner ? styles.learnerBubble : styles.jyooBubble]}>
                {!isLearner && <Text style={styles.bubbleLabel}>Jyoo Sika</Text>}
                <Text style={[styles.bubbleText, isLearner && styles.learnerText]}>{item.text}</Text>
                {!!item.nextPrompt && !isLearner && (
                  <View style={styles.microTask}>
                    <Text style={styles.microTaskLabel}>next</Text>
                    <Text style={styles.microTaskText}>{item.nextPrompt}</Text>
                  </View>
                )}
              {!!practice && (
                <Pressable style={styles.practice} onPress={() => playPhrase(practice.phrase)}>
                  <Image source={soundIcon} style={styles.practiceSoundIcon} resizeMode="contain" />
                  <View>
                    <Text style={styles.practiceText}>{practice.devanagari}</Text>
                    <Text style={styles.devanagari}>{practice.phrase}</Text>
                  </View>
                </Pressable>
              )}
              </View>
            </View>
          );
        })}
        {isLoading && (
          <View style={styles.messageRow}>
            <View style={styles.teacherMark}>
              <Text style={styles.teacherInitial}>सि</Text>
            </View>
            <View style={[styles.bubble, styles.jyooBubble]}>
              <Text style={styles.bubbleLabel}>Jyoo Sika</Text>
              <Text style={styles.bubbleText}>Reading carefully...</Text>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.starters}>
        {STARTERS.map((item) => (
          <Pressable key={item.label} style={styles.starter} onPress={() => send(item.prompt)}>
            <Text style={styles.starterText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Ask, try a sentence, or request a phrase"
          placeholderTextColor="#8a8fa3"
          style={styles.input}
          returnKeyType="send"
          onSubmitEditing={() => send()}
        />
        <Pressable style={[styles.send, (!text.trim() || isLoading) && styles.sendDisabled]} onPress={() => send()} disabled={!text.trim() || isLoading}>
          <Ionicons name="send" size={19} color={BrandColors.white} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  header: { minHeight: 88, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 12 },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#f3f5f7', alignItems: 'center', justifyContent: 'center' },
  titleWrap: { flex: 1 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 30, lineHeight: 32 },
  subtitle: { color: '#6C7182', fontFamily: BrandFonts.body, fontSize: 12, marginTop: 1 },
  thread: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16, gap: 10 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 9 },
  learnerRow: { justifyContent: 'flex-end' },
  teacherMark: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF4CF' },
  teacherInitial: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 15 },
  bubble: { maxWidth: '86%', borderRadius: 20, padding: 14, borderWidth: 1 },
  jyooBubble: { flex: 1, alignSelf: 'flex-start', backgroundColor: '#f8fafc', borderColor: '#e8edf3' },
  learnerBubble: { alignSelf: 'flex-end', backgroundColor: BrandColors.ink, borderColor: BrandColors.ink },
  bubbleLabel: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 11, marginBottom: 5, textTransform: 'uppercase' },
  bubbleText: { color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 22 },
  learnerText: { color: BrandColors.white },
  microTask: { marginTop: 11, borderLeftWidth: 3, borderLeftColor: BrandColors.yellow, paddingLeft: 10 },
  microTaskLabel: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 10, textTransform: 'uppercase' },
  microTaskText: { color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 18, marginTop: 1 },
  practice: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: '#fff4c7', borderRadius: 18, paddingVertical: 7, paddingHorizontal: 9 },
  practiceSoundIcon: { width: 26, height: 26 },
  practiceText: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 17 },
  devanagari: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 14 },
  starters: { paddingHorizontal: 18, paddingBottom: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  starter: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e8edf3', borderRadius: 18, paddingVertical: 9, paddingHorizontal: 12 },
  starterText: { color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 13 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#eef1f5', paddingHorizontal: 18, paddingTop: 10, backgroundColor: BrandColors.white },
  input: { flex: 1, minHeight: 52, borderRadius: 18, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e8edf3', paddingHorizontal: 16, color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 15 },
  send: { width: 52, height: 52, borderRadius: 18, backgroundColor: BrandColors.coral, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.45 },
});
