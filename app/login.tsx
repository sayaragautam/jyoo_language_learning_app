import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import CustomButton from '../components/CustomButton';
import { JyooLogo } from '../components/JyooLogo';
import { JyooMascot } from '../components/JyooMascot';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { useAuth } from '../contexts/AuthContext';

function passwordScore(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export default function LoginScreen() {
  const router = useRouter();
  const { signInWithPassword, registerWithPassword } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const score = useMemo(() => passwordScore(password), [password]);
  const strongEnough = score >= 4;

  const submit = async () => {
    setError('');
    if (phoneNumber.trim().length < 8) {
      setError('Enter your phone number.');
      return;
    }
    if (password.length < 8) {
      setError('Password needs at least 8 characters.');
      return;
    }
    if (mode === 'register' && !strongEnough) {
      setError('Use a stronger password: uppercase, lowercase, number, and symbol.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const user = mode === 'login'
        ? await signInWithPassword(phoneNumber, password)
        : await registerWithPassword(phoneNumber, password);
      if (user.must_change_password) {
        router.replace('/set-password');
      } else {
        router.replace(user.has_completed_onboarding ? '/(tabs)' : '/onboarding');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not enter Jyoo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <JyooLogo width={138} height={34} />
          <JyooMascot mood="excited" size={118} style={styles.mascot} />
          <Text style={styles.tagline}>Everyone can #jyoo</Text>
        </View>

        <View style={styles.panel}>
          <View style={styles.modeSwitch}>
            <Pressable onPress={() => setMode('login')} style={[styles.modePill, mode === 'login' && styles.modePillActive]}>
              <Text style={[styles.modeText, mode === 'login' && styles.modeTextActive]}>Log in</Text>
            </Pressable>
            <Pressable onPress={() => setMode('register')} style={[styles.modePill, mode === 'register' && styles.modePillActive]}>
              <Text style={[styles.modeText, mode === 'register' && styles.modeTextActive]}>Create</Text>
            </Pressable>
          </View>

          <Text style={styles.title}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
          <Text style={styles.copy}>
            {mode === 'login'
              ? 'Use your phone number and password.'
              : 'Password accounts keep Jyoo cheaper and easier to run.'}
          </Text>

          <TextInput
            style={styles.input}
            placeholder="98XXXXXXXX"
            placeholderTextColor="#8b8e9d"
            keyboardType="phone-pad"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            textContentType="telephoneNumber"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#8b8e9d"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            textContentType={mode === 'login' ? 'password' : 'newPassword'}
          />
          {mode === 'register' && (
            <>
              <View style={styles.strengthTrack}>
                <View style={[styles.strengthFill, { width: `${Math.min(100, score * 20)}%`, backgroundColor: strongEnough ? '#58CC02' : BrandColors.yellow }]} />
              </View>
              <Text style={styles.hint}>8+ chars with uppercase, lowercase, number, and symbol.</Text>
              <TextInput
                style={styles.input}
                placeholder="Confirm password"
                placeholderTextColor="#8b8e9d"
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                textContentType="newPassword"
              />
            </>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <CustomButton
            text={loading ? 'Working...' : mode === 'login' ? 'Log in' : 'Create account'}
            onPress={submit}
            backgroundColor={BrandColors.ink}
            textColor={BrandColors.white}
            borderWidth={0}
            borderColor={BrandColors.ink}
            enableLayeredShadow={false}
            fontFamily={BrandFonts.button}
            fontSize={18}
            fontWeight="900"
            borderRadius={18}
            paddingVertical={17}
            style={styles.button}
            disabled={loading}
          />

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 42, paddingBottom: 28, justifyContent: 'space-between' },
  hero: { alignItems: 'center', minHeight: 230, justifyContent: 'center' },
  mascot: { marginTop: 16, marginBottom: -6 },
  tagline: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 18 },
  panel: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  modeSwitch: { height: 46, borderRadius: 23, backgroundColor: '#edf3f6', flexDirection: 'row', padding: 4, marginBottom: 18 },
  modePill: { flex: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  modePillActive: { backgroundColor: BrandColors.white },
  modeText: { color: '#6f7485', fontFamily: BrandFonts.nav, fontSize: 14 },
  modeTextActive: { color: BrandColors.ink },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 31, lineHeight: 32 },
  copy: { color: '#666A7B', fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 14 },
  input: { width: '100%', height: 56, borderRadius: 18, borderWidth: 0, backgroundColor: '#edf3f6', paddingHorizontal: 18, fontSize: 17, marginBottom: 12, color: BrandColors.ink, fontFamily: BrandFonts.nav },
  strengthTrack: { width: '100%', height: 8, borderRadius: 999, backgroundColor: '#E4E9EE', overflow: 'hidden', marginBottom: 7 },
  strengthFill: { height: '100%', borderRadius: 999 },
  hint: { color: '#727789', fontFamily: BrandFonts.body, fontSize: 12, marginBottom: 10 },
  error: { color: BrandColors.coral, fontSize: 14, fontFamily: BrandFonts.nav, marginBottom: 10, textAlign: 'center' },
  button: { width: '100%', marginTop: 4 },
});
