import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';

export default function OnboardingStep1Screen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Handle Android back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/onboarding');
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, [router]);

  const handleNext = () => {
    // Add a small delay to let the user feel the press animation
    setTimeout(() => {
      router.replace('/onboarding-step-2');
    }, 150);
  };

  const handleLanguageSelect = (language: string) => {
    // Only proceed if Newari is selected
    if (language === 'Newari') {
      // Add a small delay to let the user feel the press animation
      setTimeout(() => {
        router.replace('/onboarding-step-2');
      }, 150);
    }
    // For other languages, do nothing (no navigation)
  };

  const languages = ['Newari', 'Maithali', 'Sunuwar'];

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      {/* Top wave section */}
      <View style={styles.topWaveSection}>
        <Image
          source={require('../assets/images/chituwa-wave.png')}
          style={styles.waveImage}
          resizeMode="contain"
        />
        <View style={styles.blueButtonContainer}>
          <View style={styles.blueButtonBackground} />
          <Text style={styles.hindiText}>आज के सिक्ने ?</Text>
        </View>
      </View>

      {/* Language selection buttons */}
      <View style={styles.languageButtonsContainer}>
        {languages.map((language) => (
          <CustomButton
            key={language}
            text={language}
            onPress={() => handleLanguageSelect(language)}
            backgroundColor="white"
            textColor="black"
            borderWidth={2}
            borderColor="#E5E4E0"
            enableLayeredShadow={true}
            shadowLayerColor="#E5E4E0"
            shadowLayerOpacity={1}
            shadowLayerOffset={10}
            fontSize={22}
            fontWeight="bold"
            textAlign="left"
            borderRadius={12}
            paddingVertical={16}
            style={styles.languageButton}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
    paddingHorizontal: 20,
  },
  topWaveSection: {
    paddingTop: 40,
    paddingBottom: 40,
    paddingLeft: 40,
    paddingRight: 20,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 2,
  },
  waveImage: {
    width: 90,
    height: 90,
  },
  blueButtonContainer: {
    flex: 1,
    height: 50,
    marginRight: 20,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  blueButtonBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#5589F4',
    opacity: 0.05,
    borderRadius: 12,
  },
  hindiText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#000000',
    textAlign: 'left',
    zIndex: 1,
  },
  languageButtonsContainer: {
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 20,
    gap: 35,
  },
  languageButton: {
    width: '100%',
  },
});
