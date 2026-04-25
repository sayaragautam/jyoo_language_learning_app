import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';
import { useOnboarding } from '../hooks/useOnboarding';

export default function OnboardingStep2Screen() {
  const router = useRouter();
  const { completeOnboarding } = useOnboarding();
  const insets = useSafeAreaInsets();

  // Handle Android back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/onboarding-step-1');
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, [router]);

  const handleGetStarted = async () => {
    // Add a small delay to let the user feel the press animation
    setTimeout(async () => {
      await completeOnboarding();
      router.replace({ pathname: '/(lessons)/lesson', params: { id: '0' } });
    }, 150);
  };

  const handleProficiencySelect = async (proficiency: string) => {
    // Navigate to lesson 0 after any selection
    setTimeout(async () => {
      await completeOnboarding();
      router.replace({ pathname: '/(lessons)/lesson', params: { id: '0' } });
    }, 150);
  };

  const proficiencyLevels = [
    'I dont know Newari at all',
    'I know a little bit',
    'I can understand well',
    'I am an expert, test me'
  ];

  const wifiIcons = [
    require('../assets/images/wifi-0.png'),
    require('../assets/images/wifi-1.png'),
    require('../assets/images/wifi-2.png'),
    require('../assets/images/wifi-3.png'),
  ];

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
          source={require('../assets/images/chituwa-sit-wave.png')}
          style={styles.waveImage}
          resizeMode="contain"
        />
        <View style={styles.blueButtonContainer}>
          <View style={styles.blueButtonBackground} />
          <Text style={styles.hindiText}>How much Newari do you know?</Text>
        </View>
      </View>

      {/* Proficiency level buttons */}
      <View style={styles.proficiencyButtonsContainer}>
        {proficiencyLevels.map((level, index) => (
          <CustomButton
            key={level}
            text={level}
            onPress={() => handleProficiencySelect(level)}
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
            icon={wifiIcons[index]}
            iconSize={24}
            style={styles.proficiencyButton}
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
    height: 70,
    marginRight: 20,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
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
    fontSize: 22,
    fontWeight: '900',
    color: '#000000',
    textAlign: 'left',
    zIndex: 1,
    paddingHorizontal: 8,
  },
  proficiencyButtonsContainer: {
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 20,
    gap: 35,
  },
  proficiencyButton: {
    width: '100%',
  },
});