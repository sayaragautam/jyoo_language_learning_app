import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import CustomButton from '../components/CustomButton';
import { JyooMascot } from '../components/JyooMascot';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';

export default function VerifyOtpScreen() {
  const router = useRouter();
  const { phoneNumber } = useLocalSearchParams<{ phoneNumber?: string }>();
  const { signInWithOtp } = useAuth();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(30);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    if (!phoneNumber) {
      setError('Phone number is missing. Head back and try again.');
      return;
    }
    if (otp.trim().length < 4) {
      setError('Jyoo needs the full code.');
      return;
    }
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const user = await signInWithOtp(phoneNumber, otp);
      (globalThis as any).showWelcomeBack = true;
      if (!user.has_password || user.must_change_password) {
        router.replace('/set-password');
      } else {
        router.replace(user.has_completed_onboarding ? '/(tabs)' : '/onboarding');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That code did not work.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!phoneNumber || cooldown > 0 || resending) return;
    setResending(true);
    setError('');
    setNotice('');
    try {
      const response = await api.sendOtp(phoneNumber);
      setCooldown(30);
      setNotice(response.message || 'New OTP sent. Check your messages.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.inner}>
        <View style={styles.badge}>
          <JyooMascot mood={error ? 'weirded' : 'dogged'} size={136} />
        </View>
        <Text style={styles.title}>Recovery code</Text>
        <Text style={styles.subtitle}>Enter the OTP sent to {phoneNumber}. After this, create your password.</Text>
        <TextInput
          style={styles.input}
          placeholder="000000"
          placeholderTextColor="#7b7d8f"
          keyboardType="number-pad"
          value={otp}
          onChangeText={setOtp}
          maxLength={8}
        />
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <CustomButton
          text={loading ? 'Checking...' : 'Verify OTP'}
          onPress={handleVerify}
          backgroundColor="#2B2D44"
          textColor="#F8F9FA"
          borderWidth={0}
          borderColor="#2B2D44"
          enableLayeredShadow={true}
          shadowLayerColor="#17192b"
          shadowLayerOpacity={1}
          shadowLayerOffset={5}
          fontSize={21}
          fontWeight="900"
          borderRadius={12}
          paddingVertical={20}
          style={styles.button}
          disabled={loading}
        />
        <Pressable onPress={handleResend} disabled={cooldown > 0 || resending} style={styles.resendButton}>
          <Text style={[styles.resendText, (cooldown > 0 || resending) && styles.resendDisabled]}>
            {resending ? 'Sending again...' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend OTP'}
          </Text>
        </Pressable>
        <Pressable onPress={() => router.replace('/login')} style={styles.changeNumber}>
          <Text style={styles.changeNumberText}>Use a different phone number</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: BrandColors.sky,
    paddingHorizontal: 24,
  },
  inner: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    paddingTop: 96,
  },
  badge: {
    backgroundColor: BrandColors.yellow,
    borderRadius: 999,
    borderWidth: 0,
    paddingHorizontal: 28,
    paddingTop: 18,
    shadowColor: '#e3ad00',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 4,
  },
  title: {
    color: BrandColors.ink,
    fontSize: 38,
    fontFamily: BrandFonts.display,
    textAlign: 'center',
    marginTop: 18,
  },
  subtitle: {
    color: '#4e5268',
    fontSize: 16,
    lineHeight: 22,
    fontFamily: BrandFonts.body,
    marginTop: 12,
    marginBottom: 28,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    height: 64,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#dce2ea',
    backgroundColor: BrandColors.white,
    color: BrandColors.ink,
    fontSize: 28,
    fontFamily: BrandFonts.display,
    letterSpacing: 0,
    textAlign: 'center',
    marginBottom: 16,
  },
  error: {
    color: BrandColors.coral,
    fontSize: 15,
    fontFamily: BrandFonts.display,
    marginBottom: 12,
    textAlign: 'center',
  },
  notice: {
    color: '#2C7A4B',
    fontSize: 14,
    fontFamily: BrandFonts.nav,
    marginBottom: 10,
    textAlign: 'center',
  },
  button: {
    width: '100%',
  },
  resendButton: {
    marginTop: 20,
    paddingVertical: 8,
  },
  resendText: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.button,
    fontSize: 16,
    textAlign: 'center',
  },
  resendDisabled: {
    color: '#85899A',
  },
  changeNumber: {
    marginTop: 6,
    paddingVertical: 8,
  },
  changeNumberText: {
    color: '#5B6172',
    fontFamily: BrandFonts.body,
    fontSize: 14,
    textAlign: 'center',
  },
});
