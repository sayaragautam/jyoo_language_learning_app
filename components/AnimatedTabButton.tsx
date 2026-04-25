import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

interface AnimatedTabButtonProps {
  label: string;
  isFocused: boolean;
  onPress: () => void;
}

export function AnimatedTabButton({ label, isFocused, onPress }: AnimatedTabButtonProps) {
  // Animation values
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(isFocused ? 1 : 0.6)).current;
  
  // Update opacity when focus changes
  useEffect(() => {
    Animated.timing(opacityAnim, {
      toValue: isFocused ? 1 : 0.6,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [isFocused, opacityAnim]);

  const handlePressIn = () => {
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    // Scale down animation
    Animated.spring(scaleAnim, {
      toValue: 0.9,
      friction: 5,
      tension: 200,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    // Scale back up animation
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      tension: 200,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.tabButton}
    >
      <Animated.View
        style={[
          styles.tabContent,
          {
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        <Text
          style={[
            styles.tabText,
            { 
              color: isFocused ? '#1f2937' : '#6b7280', // Dark gray for active, lighter gray for inactive
              fontWeight: isFocused ? 'bold' : 'normal',
            }
          ]}
        >
          {label}
        </Text>
      </Animated.View>
      {isFocused && <View style={styles.activeIndicator} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabButton: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  tabContent: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  tabText: {
    fontSize: 14,
    textAlign: 'center',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 6,
    width: 20,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#374151', // Dark gray indicator for white theme
  },
});
