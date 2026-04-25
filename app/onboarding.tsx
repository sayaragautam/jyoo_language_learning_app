import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomButton from '../components/CustomButton';

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Handle Android back button - allow default behavior (close app)
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      return false; // Allow default back behavior (close app)
    });

    return () => backHandler.remove();
  }, []);

  const handleCompleteOnboarding = () => {
    // Add a small delay to let the user feel the press animation
    setTimeout(() => {
      // Navigate to the first onboarding step
      router.replace('/onboarding-step-1');
    }, 150); // 150ms delay for better user feedback
  };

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
      {/* Content area */}
      <View style={styles.content}>
        {/* Blue button section */}
        <View style={styles.blueButtonSection}>
          <View style={styles.blueButtonContainer}>
            <View style={styles.blueButtonBackground} />
            <Text style={styles.planText}>Let's create your custom practice plan for you!</Text>
          </View>
        </View>
        
        <Image
          source={require('../assets/images/chituwa-sitting.png')}
          style={styles.onboardingImage}
          resizeMode="contain"
        />
      </View>

      {/* Custom button at the bottom */}
      <View style={styles.buttonContainer}>
        <CustomButton
          text="Let's go"
          onPress={handleCompleteOnboarding}
          backgroundColor="#FDD900"
          textColor="black"
          borderWidth={0}
          borderColor="#FDD900"
          enableLayeredShadow={true}
          shadowLayerColor="#FDD900"
          shadowLayerOpacity={0.6}
          shadowLayerOffset={9}
          fontSize={21}
          fontWeight="900"
          borderRadius={12}
          paddingVertical={20}
          style={styles.button}
        />
        <CustomButton
          text="Already a User? Login"
          onPress={() => router.replace('/login')}
          backgroundColor="#F6F9FE"
          textColor="black"
          borderWidth={0}
          borderColor="#F6F9FE"
          enableLayeredShadow={true}
          shadowLayerColor="#C3D9FF"
          shadowLayerOpacity={0.8}
          shadowLayerOffset={9}
          fontSize={21}
          fontWeight="900"
          borderRadius={12}
          paddingVertical={20}
          style={{ ...styles.button, marginTop: 16 }}
        />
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
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 20,
  },
  onboardingImage: {
    width: '80%',
    height: '60%',
    maxWidth: 300,
    maxHeight: 300,
  },
  blueButtonSection: {
    width: '100%',
    paddingHorizontal: 70,
    paddingBottom: 20,
  },
  blueButtonContainer: {
    width: '100%',
    height: 130,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 8,
    transform: [{ rotate: '3deg' }],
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
  planText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#000000',
    textAlign: 'center',
    zIndex: 1,
    paddingHorizontal: 8,
  },
  buttonContainer: {
    width: '100%',
    paddingBottom: 40,
    paddingTop: 15,
    paddingHorizontal: 24,
  },
  button: {
    width: '100%',
  },
});
