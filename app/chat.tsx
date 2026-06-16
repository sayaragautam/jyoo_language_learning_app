import { Ionicons } from '@expo/vector-icons';
import { createAudioPlayer } from 'expo-audio';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JyooMascot } from '../components/JyooMascot';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { api } from '../lib/api';

const soundIcon = require('../assets/icons/soundicon.png');

type Message = {
  role: 'learner' | 'jyoo';
  text: string;
  practice?: string;
};

const STARTERS = ['Teach me a greeting', 'Quiz me on thank you', 'How do I say sorry?', 'Give me a 30 sec drill'];
const KNOWN_PHRASES = [
  { phrase: 'lasakusa', devanagari: 'लसकुसा' },
  { phrase: 'chya ma', devanagari: 'छ्य मा' },
  { phrase: 'ase', devanagari: 'असे' },
  { phrase: 'subhay', devanagari: 'सुभाय' },
  { phrase: 'subhay yana', devanagari: 'सुभाय याना' },
  { phrase: 'ji', devanagari: 'जि' },
  { phrase: 'Nepalbhasa', devanagari: 'नेपालभाषा' },
  { phrase: 'binti', devanagari: 'बिन्ती' },
  { phrase: 'kha', devanagari: 'ख' },
  { phrase: 'makhu', devanagari: 'मखु' },
  { phrase: 'jyu', devanagari: 'ज्यु' },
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
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'jyoo',
      text: 'I can practice Newari with you in tiny rounds. Ask for phrases, drills, or a quick quiz.',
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
        },
      ]);
    } catch {
      setMessages((items) => [
        ...items,
        {
          role: 'jyoo',
          text: 'Let us keep it tiny. Ask for one approved phrase, like sorry or thank you.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <Pressable style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={BrandColors.ink} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={styles.kicker}>practice room</Text>
          <Text style={styles.title}>Talk with Jyoo</Text>
        </View>
        <JyooMascot mood="delighted" size={54} />
      </View>

      <ScrollView contentContainerStyle={styles.thread} showsVerticalScrollIndicator={false}>
        {messages.map((item, index) => {
          const practice = getPlayablePractice(item.practice);
          return (
            <View key={`${item.role}-${index}`} style={[styles.bubble, item.role === 'learner' ? styles.learnerBubble : styles.jyooBubble]}>
              <Text style={[styles.bubbleText, item.role === 'learner' && styles.learnerText]}>{item.text}</Text>
              {!!practice && (
                <Pressable style={styles.practice} onPress={() => playPhrase(practice.phrase)}>
                  <Image source={soundIcon} style={styles.practiceSoundIcon} resizeMode="contain" />
                  <Text style={styles.practiceText}>{practice.phrase}</Text>
                  <Text style={styles.devanagari}>{practice.devanagari}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
        {isLoading && (
          <View style={[styles.bubble, styles.jyooBubble]}>
            <Text style={styles.bubbleText}>Jyoo is making a tiny drill...</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.starters}>
        {STARTERS.map((item) => (
          <Pressable key={item} style={styles.starter} onPress={() => send(item)}>
            <Text style={styles.starterText}>{item}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Ask Jyoo for a phrase or drill"
          placeholderTextColor="#8a8fa3"
          style={styles.input}
          returnKeyType="send"
          onSubmitEditing={() => send()}
        />
        <Pressable style={[styles.send, (!text.trim() || isLoading) && styles.sendDisabled]} onPress={() => send()} disabled={!text.trim() || isLoading}>
          <Ionicons name="send" size={19} color={BrandColors.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  header: { minHeight: 88, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 12 },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#f3f5f7', alignItems: 'center', justifyContent: 'center' },
  titleWrap: { flex: 1 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 30, lineHeight: 32 },
  thread: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16, gap: 10 },
  bubble: { maxWidth: '88%', borderRadius: 20, padding: 14, borderWidth: 1 },
  jyooBubble: { alignSelf: 'flex-start', backgroundColor: '#f8fafc', borderColor: '#e8edf3' },
  learnerBubble: { alignSelf: 'flex-end', backgroundColor: BrandColors.ink, borderColor: BrandColors.ink },
  bubbleText: { color: BrandColors.ink, fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 22 },
  learnerText: { color: BrandColors.white },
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
