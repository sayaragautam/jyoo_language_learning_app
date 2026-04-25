import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Pressable, ScrollView, Text, View } from 'react-native';
import { useCompletedLessons } from '../../hooks/useCompletedLessons';


// Add lesson 0 for onboarding/first lesson
const lessons = [
  { id: '1', label: 'Lesson 1' },
  { id: '2', label: 'Lesson 2' },
  { id: '3', label: 'Lesson 3' },
  { id: '4', label: 'Lesson 4' },
  { id: '5', label: 'Lesson 5' },
  { id: '6', label: 'Lesson 6' },
  { id: '7', label: 'Lesson 7' },
  { id: '8', label: 'Lesson 8' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { width, height } = Dimensions.get('window');
  const { isLessonCompleted } = useCompletedLessons();
  const [selectedLesson, setSelectedLesson] = useState<string | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [showWelcome, setShowWelcome] = useState(false);
  const welcomeAnim = useRef(new Animated.Value(0)).current;
  // Points animation state
  const [showPoints, setShowPoints] = useState(false);
  const [pointsValue, setPointsValue] = useState(0);
  const pointsAnim = useRef(new Animated.Value(0)).current;
  // Show points animation if set by lesson completion
  useEffect(() => {
    if ((globalThis as any).showPointsAwarded) {
      setPointsValue((globalThis as any).showPointsAwarded);
      setShowPoints(true);
      pointsAnim.setValue(1);
      Animated.timing(pointsAnim, {
        toValue: 0,
        duration: 1200,
        useNativeDriver: true,
      }).start(() => setShowPoints(false));
      (globalThis as any).showPointsAwarded = 0;
    }
  }, []);

  const circlesPerScreen = 4;
  const circleSize = Math.min(width, height) * 0.28;
  const verticalSpacing = (height - circleSize * circlesPerScreen) / (circlesPerScreen + 1);
  const centerX = width / 2 - circleSize / 2;
  const xOffsets = [
    centerX - width * 0.08,
    centerX + width * 0.08,
    centerX,
    centerX + width * 0.04,
  ];

  // Calculate total height needed for all circles
  const totalHeight = verticalSpacing * (lessons.length + 1) + circleSize * lessons.length;

  // Animate the "Start lesson" prompt when a lesson is selected
  useEffect(() => {
    if (selectedLesson) {
      // Animate in
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    } else {
      // Reset animation when no lesson is selected
      fadeAnim.setValue(0);
    }
  }, [selectedLesson, fadeAnim]);

  // Show welcome message if set by login
  useEffect(() => {
    if ((globalThis as any).showWelcomeBack) {
      setShowWelcome(true);
      Animated.timing(welcomeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start(() => {
        setTimeout(() => {
          Animated.timing(welcomeAnim, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }).start(() => setShowWelcome(false));
        }, 1400);
      });
      (globalThis as any).showWelcomeBack = false;
    }
  }, []);

  // Handle lesson selection or navigation
  const handleLessonPress = (lessonId: string) => {
    if (selectedLesson === lessonId) {
      // If already selected, navigate to lesson
      router.push({ pathname: '/(lessons)/lesson', params: { id: lessonId } });
      setSelectedLesson(null); // Reset selection after navigation
    } else {
      // First click - just select the lesson
      setSelectedLesson(lessonId);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }} contentContainerStyle={{ minHeight: totalHeight, paddingTop: 20 }}>
      <View style={{ minHeight: totalHeight, position: 'relative' }}>
        {/* Points Animation Popup */}
        {showPoints && (
          <Animated.View
            style={{
              position: 'absolute',
              top: 30,
              left: 0,
              right: 0,
              alignItems: 'center',
              opacity: pointsAnim,
              zIndex: 2000,
              transform: [{ translateY: pointsAnim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
            }}
            pointerEvents="none"
          >
            <View style={{ backgroundColor: '#2563eb', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 8, shadowColor: '#2563eb', shadowOpacity: 0.15, shadowRadius: 8 }}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>{`+${pointsValue} pts!`}</Text>
            </View>
          </Animated.View>
        )}
        {showWelcome && (
          <Animated.View
            style={{
              position: 'absolute',
              top: 18,
              left: 0,
              right: 0,
              alignItems: 'center',
              opacity: welcomeAnim,
              transform: [{ translateY: welcomeAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
              zIndex: 1000,
            }}
            pointerEvents="none"
          >
            <View style={{ backgroundColor: '#2563eb', borderRadius: 16, paddingHorizontal: 22, paddingVertical: 10, shadowColor: '#2563eb', shadowOpacity: 0.18, shadowRadius: 8 }}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 20, letterSpacing: 0.5 }}>Welcome back!</Text>
            </View>
          </Animated.View>
        )}
        {lessons.map((lesson, idx) => {
          const completed = isLessonCompleted(lesson.id);
          const isSelected = selectedLesson === lesson.id;
          
          // Determine background color based on state
          let backgroundColor;
          if (completed) {
            backgroundColor = isSelected ? '#16a34a' : '#22c55e'; // Darker green when selected
          } else {
            backgroundColor = isSelected ? '#1d4ed8' : '#2563eb'; // Darker blue when selected
          }
          
          return (
            <View key={lesson.id} style={{ position: 'absolute', top: verticalSpacing * (idx + 1) + circleSize * idx, left: xOffsets[idx % xOffsets.length] }}>
              <Pressable
                onPress={() => handleLessonPress(lesson.id)}
                style={{
                  width: circleSize,
                  height: circleSize,
                  borderRadius: circleSize / 2,
                  backgroundColor,
                  justifyContent: 'center',
                  alignItems: 'center',
                  shadowColor: completed ? '#22c55e' : '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: completed ? 0.4 : 0.2,
                  shadowRadius: completed ? 8 : 4,
                  elevation: completed ? 7 : 5,
                  borderWidth: completed ? 2 : 0,
                  borderColor: '#000000',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 22 }}>{lesson.label}</Text>
              </Pressable>
              
              {/* Start Lesson Confirmation */}
              {isSelected && (
                <Animated.View 
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: -35,
                    alignItems: 'center',
                    opacity: fadeAnim,
                    transform: [{ 
                      translateY: fadeAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [10, 0]
                      })
                    }]
                  }}
                >
                  <Text style={{ 
                    color: '#000000', 
                    fontWeight: '600', 
                    fontSize: 18,
                    textShadowColor: 'rgba(255, 255, 255, 0.75)',
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 3
                  }}>Start lesson</Text>
                </Animated.View>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
