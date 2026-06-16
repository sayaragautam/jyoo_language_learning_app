import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../components/BackButton';
import { RewardLottie } from '../components/RewardLottie';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { usePoints } from '../contexts/PointsContext';
import coinsAnimation from '../assets/media/Coins.lottie';

export default function PointsScreen() {
  const { points } = usePoints();
  const nextReward = points < 150 ? 150 : points < 500 ? 500 : 1000;
  const progress = Math.min(100, (points / nextReward) * 100);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <BackButton />
      <View style={styles.hero}>
        <View>
          <Text style={styles.kicker}>Jyoo points</Text>
          <Text style={styles.title}>{points}</Text>
          <Text style={styles.copy}>Earn points by finishing lessons, saving lives, and playing matching games.</Text>
        </View>
        <RewardLottie
          source={coinsAnimation}
          style={styles.coinsAnimation}
          fallbackIcon="server"
          fallbackColor="#9A5A00"
          fallbackBackgroundColor="#fff2bd"
          fallbackSize={62}
        />
      </View>

      <View style={styles.reward}>
        <Text style={styles.rewardTitle}>Next courtyard badge</Text>
        <Text style={styles.rewardCopy}>{nextReward - points > 0 ? `${nextReward - points} points to unlock` : 'Badge ready to claim'}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress}%` }]} />
        </View>
      </View>

      <View style={styles.rules}>
        {[
          ['+5', 'Answer a practice question'],
          ['+50', 'Finish a lesson with strong effort'],
          ['+25', 'Win a matching game round'],
        ].map(([score, label]) => (
          <View key={label} style={styles.ruleRow}>
            <Text style={styles.score}>{score}</Text>
            <Text style={styles.ruleText}>{label}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white },
  content: { padding: 24, paddingBottom: 40 },
  hero: { minHeight: 230, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coinsAnimation: { width: 150, height: 150 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 16, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 82, lineHeight: 84 },
  copy: { maxWidth: 210, color: '#62667b', fontFamily: BrandFonts.body, fontSize: 16, lineHeight: 21 },
  reward: { marginTop: 12, paddingVertical: 18 },
  rewardTitle: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 28 },
  rewardCopy: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 15 },
  track: { height: 10, borderRadius: 999, backgroundColor: '#e9edf2', overflow: 'hidden', marginTop: 14 },
  fill: { height: '100%', borderRadius: 999, backgroundColor: BrandColors.yellow },
  rules: { marginTop: 22, gap: 18 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  score: { width: 58, color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 26 },
  ruleText: { flex: 1, color: '#4f5368', fontFamily: BrandFonts.body, fontSize: 17 },
});
