import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BackButton } from '../components/BackButton';
import { RewardLottie } from '../components/RewardLottie';
import { BrandColors, BrandFonts } from '../constants/Brand';
import { useStreak } from '../contexts/StreakContext';
import { api } from '../lib/api';
import fireAnimation from '../assets/media/Fire.lottie';

const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function StreaksScreen() {
  const { streak } = useStreak();
  const [serverWeekday, setServerWeekday] = useState(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1);
  const [serverDate, setServerDate] = useState('');

  useEffect(() => {
    api.progressState()
      .then((state) => {
        setServerWeekday(state.server_weekday);
        setServerDate(state.server_local_date);
      })
      .catch(() => {});
  }, []);

  const activeDays = useMemo(() => {
    return days.map((_day, index) => {
      const daysBack = (serverWeekday - index + 7) % 7;
      return daysBack < Math.min(streak, 7);
    });
  }, [serverWeekday, streak]);

  return (
    <View style={styles.screen}>
      <BackButton />
      <View style={styles.hero}>
        <Text style={styles.kicker}>daily streak</Text>
        <Text style={styles.title}>{streak} days</Text>
        <Text style={styles.copy}>
          Today is {dayNames[serverWeekday]}{serverDate ? `, ${serverDate}` : ''}. One tiny practice keeps Jyoo from fake-crying in the alley.
        </Text>
        <RewardLottie
          source={fireAnimation}
          style={styles.fireAnimation}
          fallbackIcon="flame"
          fallbackColor={BrandColors.coral}
          fallbackBackgroundColor="#fff0d7"
          fallbackSize={54}
        />
      </View>
      <View style={styles.week}>
        {days.map((day, index) => (
          <View key={`${day}-${index}`} style={[styles.day, activeDays[index] && styles.dayActive, index === serverWeekday && styles.dayToday]}>
            <Text style={[styles.dayText, activeDays[index] && styles.dayTextActive]}>{day}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>Finish any lesson today to extend the chain.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.white, padding: 24 },
  hero: { alignItems: 'center', paddingTop: 44 },
  kicker: { color: BrandColors.coral, fontFamily: BrandFonts.display, fontSize: 16, textTransform: 'uppercase' },
  title: { color: BrandColors.ink, fontFamily: BrandFonts.display, fontSize: 62, lineHeight: 64 },
  copy: { maxWidth: 310, color: '#636779', fontFamily: BrandFonts.body, fontSize: 17, lineHeight: 23, textAlign: 'center', marginBottom: 12 },
  fireAnimation: { width: 160, height: 160, marginTop: -4 },
  week: { flexDirection: 'row', justifyContent: 'center', gap: 9, marginTop: 38 },
  day: { width: 38, height: 50, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf1f5' },
  dayActive: { backgroundColor: BrandColors.yellow },
  dayToday: { borderWidth: 2, borderColor: BrandColors.ink },
  dayText: { color: '#8a8e9d', fontFamily: BrandFonts.display, fontSize: 18 },
  dayTextActive: { color: BrandColors.ink },
  note: { color: '#777b8e', fontFamily: BrandFonts.body, fontSize: 16, textAlign: 'center', marginTop: 24 },
});
