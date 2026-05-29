import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import CustomButton from '../components/CustomButton';
import { JyooMascot } from '../components/JyooMascot';
import { useToast } from '../components/ToastProvider';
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

export default function SetPasswordScreen() {
  const router = useRouter();
  const toast = useToast();
  const { user, createPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const score = useMemo(() => passwordScore(password), [password]);
  const strongEnough = score >= 4 && password.length >= 8;

  const save = async () => {
    if (!strongEnough) {
      toast.show('Use 8+ characters with a mix of letters, numbers, and symbols.', 'error');
      return;
    }
    if (password !== confirm) {
      toast.show('Passwords do not match.', 'error');
      return;
    }
    setLoading(true);
    try {
      const nextUser = await createPassword(password);
      toast.show('Password created. Courtyard gate secured.', 'success');
      router.replace(nextUser.has_completed_onboarding ? '/(tabs)' : '/onboarding');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Could not create password.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.inner}>
        <JyooMascot mood="dogged" size={132} />
        <Text style={styles.kicker}>secure your account</Text>
        <Text style={styles.title}>Create a password</Text>
        <Text style={styles.copy}>
          {user?.display_name || 'Jyoo learner'}, create your own strong password to replace any temporary login.
        </Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#8b8e9d"
          secureTextEntry
          style={styles.input}
        />
        <View style={styles.strengthTrack}>
          <View style={[styles.strengthFill, { width: `${Math.min(100, score * 20)}%`, backgroundColor: strongEnough ? '#58CC02' : BrandColors.yellow }]} />
        </View>
        <Text style={styles.hint}>Use 8+ chars, uppercase, lowercase, number, and symbol.</Text>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          placeholder="Confirm password"
          placeholderTextColor="#8b8e9d"
          secureTextEntry
          style={styles.input}
        />
        <CustomButton
          text={loading ? 'Saving...' : 'Save password'}
          onPress={save}
          backgroundColor={BrandColors.ink}
          textColor={BrandColors.white}
          borderWidth={0}
          borderColor={BrandColors.ink}
          fontFamily={BrandFonts.button}
          fontSize={18}
          fontWeight="900"
          borderRadius={18}
          paddingVertical={17}
          style={styles.button}
          disabled={loading}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white, paddingHorizontal: 24 },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: 420, alignSelf: 'center' },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.nav, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', marginTop: 10 },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 42, lineHeight: 43, textAlign: 'center' },
  copy: { color: '#606577', fontFamily: BrandFonts.body, fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 8, marginBottom: 22 },
  input: { width: '100%', height: 56, borderRadius: 19, backgroundColor: '#edf3f6', color: BrandColors.ink, fontFamily: BrandFonts.nav, fontSize: 16, paddingHorizontal: 16, marginTop: 12 },
  strengthTrack: { width: '100%', height: 9, borderRadius: 999, backgroundColor: '#E4E9EE', marginTop: 12, overflow: 'hidden' },
  strengthFill: { height: '100%', borderRadius: 999 },
  hint: { width: '100%', color: '#727789', fontFamily: BrandFonts.body, fontSize: 13, marginTop: 8 },
  button: { width: '100%', marginTop: 20 },
});
