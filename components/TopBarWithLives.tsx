import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { JyooLogo } from './JyooLogo';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { useDisplayLives } from '../contexts/LivesContext';
import { usePoints } from '../contexts/PointsContext';
import { useStreak } from '../contexts/StreakContext';

export default function TopBarWithLives() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { displayLives } = useDisplayLives();
  const { points } = usePoints();
  const { streak } = useStreak();
  const pulse = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.08, duration: 780, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 780, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
      <Pressable style={styles.brandBlock} onPress={() => router.push('/(tabs)')}>
        <JyooLogo width={104} height={26} />
      </Pressable>

      <View style={styles.stats}>
        <Pressable style={styles.pill} onPress={() => router.push('/points')}>
          <Ionicons name="star" size={16} color={BrandColors.coral} />
          <Text style={styles.value}>{points}</Text>
        </Pressable>
        <Pressable style={[styles.pill, styles.streak]} onPress={() => router.push('/streaks')}>
          <MaterialCommunityIcons name="fire" size={17} color={BrandColors.coral} />
          <Text style={styles.value}>{streak}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/lives')} style={[styles.pill, styles.lives]}>
          <Animated.View style={{ transform: [{ scale: pulse }] }}>
            <Ionicons name="heart" size={16} color={BrandColors.coral} />
          </Animated.View>
          <Text style={styles.value}>{displayLives}/5</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 74,
    backgroundColor: BrandColors.white,
    borderBottomWidth: 0,
    paddingHorizontal: 14,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandBlock: {
    minWidth: 106,
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 28,
    lineHeight: 29,
  },
  language: {
    color: '#686c80',
    fontFamily: BrandFonts.body,
    fontSize: 12,
    marginTop: -3,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  pill: {
    minHeight: 34,
    minWidth: 54,
    borderRadius: 999,
    borderWidth: 0,
    backgroundColor: '#f0f4f7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 4,
  },
  streak: {
    backgroundColor: '#fff4cf',
  },
  lives: {
    backgroundColor: '#fff3f3',
  },
  value: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 18,
  },
});
