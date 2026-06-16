import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../components/BackButton';
import { RewardLottie } from '../components/RewardLottie';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { useLives } from '../hooks/useLives';
import heartAnimation from '../assets/media/heart.lottie';

function formatTime(target: number | null) {
  if (!target) return 'Full hearts';
  const remaining = Math.max(0, target - Date.now());
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function LivesScreen() {
  const { lives, maxLives, nextRefill, refillSeconds } = useLives();
  const [clock, setClock] = useState(formatTime(nextRefill));

  useEffect(() => {
    const timer = setInterval(() => setClock(formatTime(nextRefill)), 1000);
    return () => clearInterval(timer);
  }, [nextRefill]);

  return (
    <View style={styles.screen}>
      <BackButton />
      <View style={styles.center}>
        <RewardLottie
          source={heartAnimation}
          style={styles.heartAnimation}
          fallbackIcon="heart"
          fallbackColor={BrandColors.coral}
          fallbackBackgroundColor="#ffe9ec"
          fallbackSize={62}
        />
        <Text style={styles.title}>{lives}/{maxLives} hearts</Text>
        <Text style={styles.copy}>
          Hearts refill from the backend every {Math.round(refillSeconds / 3600)} hours. Jyoo gets dramatic, but the rules stay fair across devices.
        </Text>
        <Text style={styles.timer}>{clock}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white, padding: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 70 },
  heartAnimation: { width: 380, height: 380, marginBottom: -42 },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 48, marginTop: 8 },
  copy: { maxWidth: 310, color: '#636779', fontFamily: BrandFonts.body, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  timer: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 36, marginTop: 24 },
});
