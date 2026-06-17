import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { BrandColors, BrandFonts } from '../constants/Brand';

export function BackButton({ label = 'Back', onPress, style }: { label?: string; onPress?: () => void; style?: ViewStyle }) {
  const router = useRouter();

  return (
    <Pressable onPress={onPress || (() => router.back())} style={[styles.button, style]}>
      <Ionicons name="chevron-back" size={18} color={BrandColors.ink} />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    minHeight: 38,
    borderRadius: 19,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingRight: 12,
    paddingLeft: 6,
    backgroundColor: '#edf1f4',
  },
  text: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.nav,
    fontSize: 14,
  },
});
