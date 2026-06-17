import { Link, Stack } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { JyooMascot } from '@/components/JyooMascot';
import { BrandColors, BrandFonts } from '@/constants/Brand';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={styles.container}>
        <JyooMascot mood="weirded" size={116} />
        <Text style={styles.kicker}>lost path</Text>
        <Text style={styles.title}>This page wandered off.</Text>
        <Text style={styles.copy}>Jyoo could not find that screen, but the lesson path is still warm.</Text>
        <Link href="/" asChild>
          <Pressable style={styles.button}>
            <Text style={styles.buttonText}>Go home</Text>
          </Pressable>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
    padding: 24,
  },
  kicker: {
    color: BrandColors.coral,
    fontFamily: BrandFonts.nav,
    fontSize: 12,
    marginTop: 16,
    textTransform: 'uppercase',
  },
  title: {
    color: BrandColors.ink,
    fontFamily: BrandFonts.display,
    fontSize: 36,
    lineHeight: 38,
    marginTop: 4,
    textAlign: 'center',
  },
  copy: {
    color: '#656b7d',
    fontFamily: BrandFonts.body,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 8,
    maxWidth: 320,
    textAlign: 'center',
  },
  button: {
    alignItems: 'center',
    backgroundColor: BrandColors.ink,
    borderRadius: 18,
    justifyContent: 'center',
    marginTop: 22,
    minHeight: 54,
    minWidth: 150,
    paddingHorizontal: 22,
  },
  buttonText: {
    color: BrandColors.white,
    fontFamily: BrandFonts.button,
    fontSize: 16,
  },
});
