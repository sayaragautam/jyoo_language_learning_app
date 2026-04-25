import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import CustomButton from '../components/CustomButton';
import { useOnboarding } from '../hooks/useOnboarding';

export default function LoginScreen() {
  const router = useRouter();
  const { completeOnboarding } = useOnboarding();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Enable Android back button to go back
  useEffect(() => {
    const onBackPress = () => {
      // Always go to onboarding page on back from login
      router.replace('/onboarding');
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [router]);

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    // Simple email validation regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    setTimeout(async () => {
      setLoading(false);
      if (!email || !password) {
        setError('Please enter both email and password.');
      } else if (!emailRegex.test(email)) {
        setError('Login failed: Invalid email address.');
      } else {
        // Mark onboarding as completed so TopBarWithLives shows
        await completeOnboarding();
        // Show welcome message and animate
        (globalThis as any).showWelcomeBack = true;
        router.replace('/(tabs)');
      }
    }, 800);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.inner}>
        <View style={styles.fieldsTop}>
          <TextInput
            style={styles.inputCustom}
            placeholder="Email"
            placeholderTextColor="#888"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.inputCustom}
            placeholder="Password"
            placeholderTextColor="#888"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <CustomButton
          text={loading ? 'Logging in...' : 'Login'}
          onPress={handleLogin}
          backgroundColor="#F6F9FE"
          textColor="black"
          borderWidth={0}
          borderColor="#F6F9FE"
          enableLayeredShadow={true}
          shadowLayerColor="#C3D9FF"
          shadowLayerOpacity={0.8}
          shadowLayerOffset={9}
          fontSize={21}
          fontWeight="900"
          borderRadius={12}
          paddingVertical={20}
          style={{ ...styles.button, marginTop: 16 }}
          disabled={loading}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  inner: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 130,
    paddingBottom: 32,
  },
  fieldsTop: {
    width: '100%',
    marginBottom: 8,
  },
  inputCustom: {
    width: '100%',
    height: 56,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#C3D9FF',
    backgroundColor: '#F8FAFF',
    paddingHorizontal: 18,
    fontSize: 19,
    marginBottom: 18,
    color: '#222',
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  button: {
    width: '100%',
  },
  error: {
    color: '#F44336',
    fontSize: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
});
