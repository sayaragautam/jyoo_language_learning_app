import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/useColorScheme';
import TopBarWithLives from '../components/TopBarWithLives';
import { LivesProvider } from '../contexts/LivesContext';
import { PointsProvider } from '../contexts/PointsContext';
import { useLives } from '../hooks/useLives';

import { OnboardingProvider } from '../contexts/OnboardingContext';
import { StreakProvider } from '../contexts/StreakContext';
import { useOnboarding } from '../hooks/useOnboarding';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  // Wrap everything in OnboardingProvider
  return (
    <ThemeProvider value={DefaultTheme}>
      <OnboardingProvider>
        <PointsProvider>
          <LivesProvider>
            <StreakProvider>
              <RootLayoutContent loaded={loaded} />
            </StreakProvider>
          </LivesProvider>
        </PointsProvider>
      </OnboardingProvider>
      <StatusBar style="dark" />
    </ThemeProvider>
  );
}

function RootLayoutContent({ loaded }: { loaded: boolean }) {
  const { lives, nextRefill } = useLives();
  const { isOnboardingCompleted, isLoading } = useOnboarding();

  if (!loaded || isLoading) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: 'white' }}>
        {isOnboardingCompleted && <TopBarWithLives nextRefill={nextRefill} />}
        <View style={{ flex: 1 }}>
          <Stack initialRouteName={isOnboardingCompleted ? "(tabs)" : "onboarding"}>
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding-step-1" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding-step-2" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(lessons)" options={{ headerShown: false }} />
            <Stack.Screen name="+not-found" options={{ title: "Not Found" }} />
          </Stack>
        </View>
      </View>
    </GestureHandlerRootView>
  );
}
