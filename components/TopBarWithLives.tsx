import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDisplayLives } from '../contexts/LivesContext';
import { usePoints } from '../contexts/PointsContext';
import { useStreak } from '../contexts/StreakContext';
import { useLives } from '../hooks/useLives';

interface TopBarWithLivesProps {
  nextRefill?: number | null;
}

export default function TopBarWithLives({ nextRefill: propNextRefill }: TopBarWithLivesProps) {
  const insets = useSafeAreaInsets();
  const { lives: hookLives, nextRefill: hookNextRefill, giveMaxLives } = useLives();
  const { displayLives } = useDisplayLives();
  const lives = displayLives; // Using our new context-based display value
  const nextRefill = propNextRefill !== undefined ? propNextRefill : hookNextRefill;
  const { points } = usePoints();
  const { streak } = useStreak();

  // Animation for hearts pulsing effect
  const pulseAnim = React.useRef(new Animated.Value(1)).current;
  // Animation for points increasing
  const [pointsAnim] = React.useState(new Animated.Value(0));
  const [displayPoints, setDisplayPoints] = React.useState(points);
  const prevPoints = React.useRef(points);

  React.useEffect(() => {
    // Create a gentle pulsing effect for the hearts
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  React.useEffect(() => {
    if (points !== prevPoints.current) {
      setDisplayPoints(prevPoints.current);
      Animated.timing(pointsAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: false,
      }).start(() => {
        setDisplayPoints(points);
        pointsAnim.setValue(0);
        prevPoints.current = points;
      });
    }
  }, [points]);

  // Calculate header height based on safe area
  const headerHeight = 56; // Base height without safe area insets
  const totalHeight = insets.top + headerHeight;
  // Animate the points value
  const animatedPoints = pointsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [displayPoints, points],
  });

  return (
    <View style={[styles.container, { height: totalHeight }]}> 
      <View style={[styles.content, { paddingTop: insets.top }]}> 
        {/* Nepalbhasa Logo/Text on the left */}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Logo on the left */}
          <View style={[styles.logoContainer, { flex: 1 }]}> 
            <Text style={styles.logoText}>नेपालभाषा</Text>
            <Text style={styles.logoTextLatin}>Nepalbhasa</Text>
          </View>
          {/* Points and streak in the center, shifted left for better centering */}
          <View style={{ flex: 1.6, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 24 }}>
            <View style={[styles.pointsGemBlock, { minWidth: 54, minHeight: 28, paddingHorizontal: 7 }]}> 
              <Text style={[styles.gemIcon, { fontSize: 22, marginRight: 4 }]}>💎</Text>
              <Animated.Text style={[styles.pointsText, { fontSize: 20 }]}>{points}</Animated.Text>
            </View>
            <View style={[styles.streakContainer, { minWidth: 38, minHeight: 28, paddingHorizontal: 8, marginLeft: 8 }]}> 
              <Text style={[styles.streakIcon, { fontSize: 22, marginRight: 3 }]}>🔥</Text>
              <Text style={[styles.streakText, { fontSize: 18 }]}>{streak}</Text>
            </View>
          </View>
          {/* Heart/lives on the right */}
          <View style={[styles.heartsContainer, { minWidth: 54, minHeight: 28, paddingHorizontal: 7, marginLeft: 8 }]}> 
            <Animated.Text style={[styles.bigHeartIcon, { fontSize: 22, marginRight: 4, transform: [{ scale: pulseAnim }] }]}>❤️</Animated.Text>
            <Text style={[styles.heartCount, { fontSize: 16, minWidth: 24 }]}>{lives}/5</Text>
            <Pressable onPress={giveMaxLives} style={[styles.devButton, { width: 18, height: 18, borderRadius: 8, marginLeft: 4 }]}> 
              <Text style={[styles.devButtonText, { fontSize: 10 }]}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pointsContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  pointsGemBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(37,99,235,0.07)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 2,
    marginRight: 14,
    minWidth: 70,
    minHeight: 32,
    justifyContent: 'center',
  },
  gemIcon: {
    fontSize: 30,
    marginRight: 6,
    textShadowColor: 'rgba(37,99,235,0.18)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  pointsText: {
    color: '#2563eb',
    fontWeight: 'bold',
    fontSize: 28,
    textShadowColor: 'rgba(37,99,235,0.12)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
    letterSpacing: 1,
    marginLeft: 2,
  },
  container: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.95)', // Light background
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 10,
  },
  content: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    height: '100%',
  },
  logoContainer: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    flex: 1,
  },
  logoText: {
    color: 'black',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 2,
    textShadowColor: 'rgba(78, 116, 255, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  logoTextLatin: {
    color: 'rgba(0,0,0,0.6)',
    fontSize: 12,
    textShadowColor: 'rgba(0,0,0,0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  heartsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(248,250,252,0.85)',
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    minWidth: 70,
    minHeight: 44,
    alignSelf: 'flex-end',
  },
  bigHeartIcon: {
    fontSize: 30,
    marginRight: 8,
    textShadowColor: 'rgba(255,0,0,0.25)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  heartCount: {
    color: 'black',
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 4,
    textShadowColor: 'rgba(0,0,0,0.13)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
    minWidth: 38,
    textAlign: 'center',
  },
  devButton: {
    marginLeft: 8,
    backgroundColor: '#22c55e',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  devButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 18,
    backgroundColor: 'rgba(255, 186, 73, 0.18)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    minWidth: 54,
    minHeight: 38,
    justifyContent: 'center',
    shadowColor: '#ff9800',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.13,
    shadowRadius: 6,
  },
  streakIcon: {
    fontSize: 30,
    marginRight: 6,
    textShadowColor: 'rgba(255, 140, 0, 0.22)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  streakText: {
    color: '#ff9800',
    fontWeight: 'bold',
    fontSize: 26,
    textShadowColor: 'rgba(255, 140, 0, 0.13)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
    letterSpacing: 1,
    marginLeft: 2,
  },
});
