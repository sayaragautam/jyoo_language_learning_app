import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Redirect, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import TopBarWithLives from '../components/TopBarWithLives';
import { ToastProvider } from '../components/ToastProvider';
import { BrandColors } from '../constants/Brand';
import { LivesProvider } from '../contexts/LivesContext';
import { PointsProvider } from '../contexts/PointsContext';

import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { OnboardingProvider } from '../contexts/OnboardingContext';
import { StreakProvider } from '../contexts/StreakContext';
import { useOnboarding } from '../hooks/useOnboarding';

export default function RootLayout() {
  const [loaded] = useFonts({
    Baloo2_700Bold: require('@expo-google-fonts/baloo-2/700Bold/Baloo2_700Bold.ttf'),
    Baloo2_800ExtraBold: require('@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf'),
    Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
    Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
    Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
  });

  // Wrap everything in OnboardingProvider
  return (
    <ThemeProvider value={DefaultTheme}>
      <AuthProvider>
        <OnboardingProvider>
          <PointsProvider>
            <LivesProvider>
              <StreakProvider>
                <ToastProvider>
                  <RootLayoutContent loaded={loaded} />
                </ToastProvider>
              </StreakProvider>
            </LivesProvider>
          </PointsProvider>
        </OnboardingProvider>
      </AuthProvider>
      <StatusBar style="dark" />
    </ThemeProvider>
  );
}

function RootLayoutContent({ loaded }: { loaded: boolean }) {
  const { isOnboardingCompleted, isLoading } = useOnboarding();
  const { user, isLoading: isAuthLoading } = useAuth();
  const pathname = usePathname();
  const hasCompletedOnboarding = user ? user.has_completed_onboarding : isOnboardingCompleted;
  const needsPassword = !!user && (!user.has_password || user.must_change_password);

  if (!loaded || isLoading || isAuthLoading) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: BrandColors.white }}>
        {user && hasCompletedOnboarding && <TopBarWithLives />}
        <View style={{ flex: 1 }}>
          {!user && !pathname.startsWith('/login') && !pathname.startsWith('/verify-otp') && <Redirect href="/login" />}
          {needsPassword && !pathname.startsWith('/set-password') && <Redirect href="/set-password" />}
          {user && !needsPassword && !hasCompletedOnboarding && !pathname.startsWith('/onboarding') && <Redirect href="/onboarding" />}
          {user && !needsPassword && hasCompletedOnboarding && (pathname.startsWith('/login') || pathname.startsWith('/verify-otp') || pathname.startsWith('/onboarding') || pathname.startsWith('/set-password')) && <Redirect href="/(tabs)" />}
          <Stack screenOptions={{ contentStyle: { backgroundColor: BrandColors.white } }}>
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding-step-1" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding-step-2" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="verify-otp" options={{ headerShown: false }} />
            <Stack.Screen name="set-password" options={{ headerShown: false }} />
            <Stack.Screen name="points" options={{ headerShown: false }} />
            <Stack.Screen name="lives" options={{ headerShown: false }} />
            <Stack.Screen name="streaks" options={{ headerShown: false }} />
            <Stack.Screen name="leaderboard" options={{ headerShown: false }} />
            <Stack.Screen name="friends" options={{ headerShown: false }} />
            <Stack.Screen name="friend/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="notifications" options={{ headerShown: false }} />
            <Stack.Screen name="chat" options={{ headerShown: false }} />
            <Stack.Screen name="progress-report" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(lessons)" options={{ headerShown: false }} />
            <Stack.Screen name="+not-found" options={{ title: "Not Found" }} />
          </Stack>
        </View>
      </View>
    </GestureHandlerRootView>
  );
}
