import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Dimensions, SafeAreaView, StyleSheet, Text, View, ViewProps } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import CustomButton from '../../components/CustomButton';

// Define fallback types for SVG components
type SvgProps = ViewProps & { style?: any };
type LineProps = ViewProps & {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke?: string;
  strokeWidth?: string | number;
  strokeLinecap?: string;
  strokeDasharray?: string;
};

// Import SVG components with try/catch to prevent crashes
let Svg: React.ComponentType<SvgProps>;
let Line: React.ComponentType<LineProps>;

try {
  // Dynamic import to prevent crash if module is not available
  const SvgModule = require('react-native-svg');
  Svg = SvgModule.default || SvgModule.Svg;
  Line = SvgModule.Line;
} catch (error) {
  console.error('Could not load react-native-svg:', error);
  // Provide fallbacks to prevent crashes
  Svg = (props: SvgProps) => <View {...props} />;
  Line = () => <View />; // Empty component as fallback
}

// Import the game data object
let allGameData: Record<string, string>;
try {
  allGameData = require('./games.json');
} catch (error) {
  console.error("Failed to load games.json:", error);
  // Provide a fallback dataset in case the file can't be loaded
  allGameData = {
    "Question 1": "Answer 1",
    "Question 2": "Answer 2",
    "Question 3": "Answer 3",
    "Question 4": "Answer 4",
    "Question 5": "Answer 5"
  };
}

// --- TypeScript Type Definitions ---
interface KeyItem {
  id: string;
  text: string;
  matchingValue: string; // Store the correct answer with the key
}

interface ValueItem {
  id: string;
  text: string;
}

interface Point {
  x: number;
  y: number;
}

interface LineData {
  start: Point;
  end: Point;
  startId: string;
  endId: string;
  isCorrect: boolean;
}

interface CurrentLineData {
  start: Point;
  end: Point;
  startId: string;
}

interface Layout {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LayoutsMap {
  [id: string]: Layout;
}

// --- Constants ---
const { width } = Dimensions.get('window');
const GAME_PAIRS_COUNT = Math.min(5, Object.keys(allGameData).length); // Ensure we don't exceed available data

// --- Helper Function ---
const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};


import { usePoints } from '../../contexts/PointsContext';

export default function GameScreen() {
  // --- State Definitions ---
  const [gameKeys, setGameKeys] = useState<KeyItem[]>([]);
  const [shuffledValues, setShuffledValues] = useState<ValueItem[]>([]);
  
  const [keyLayouts, setKeyLayouts] = useState<LayoutsMap>({});
  const [valueLayouts, setValueLayouts] = useState<LayoutsMap>({});
  // Track how many layouts have been measured
  const [keyLayoutsCount, setKeyLayoutsCount] = useState(0);
  const [valueLayoutsCount, setValueLayoutsCount] = useState(0);

  const [currentLine, setCurrentLine] = useState<CurrentLineData | null>(null);
  const [completedLines, setCompletedLines] = useState<LineData[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Remove loading state for instant game load
  const [gesturesEnabled, setGesturesEnabled] = useState(false);
  // Track the layout of the right column for absolute positioning
  const [rightColumnLayout, setRightColumnLayout] = useState<{x: number, y: number} | null>(null);
  // Animation for refresh
  const [refreshAnim] = useState(new Animated.Value(1));
  // Points animation popup
  const [justAwardedPoints, setJustAwardedPoints] = useState(false);
  const pointsAnim = React.useRef(new Animated.Value(0)).current;
  const { addPoints } = usePoints();

  // --- Game Setup Logic ---
  const setupGame = useCallback(() => {
    // 1. Reset state
    setCompletedLines([]);
    setCurrentLine(null);
    setKeyLayouts({});
    setValueLayouts({});
    setKeyLayoutsCount(0);
    setValueLayoutsCount(0);
    setGesturesEnabled(false);
    setError(null);

    // Validate game data
    if (!allGameData) {
      console.error("Game data is undefined");
      setError("Game data is missing");
      return;
    }

    // 2. Convert the imported JSON object to an array of [key, value] pairs
    const allPairs = Object.entries(allGameData);

    if (allPairs.length === 0) {
      console.error("No game data available");
      setError("No game data available");
      return;
    }

    // 3. Shuffle and pick the desired number of pairs
    const pairsToUse = Math.min(GAME_PAIRS_COUNT, allPairs.length);
    const selectedPairs = shuffleArray(allPairs).slice(0, pairsToUse);

    // 4. Create separate, structured arrays for keys and values with unique IDs
    const keys = selectedPairs.map(([key, value], index) => ({
      id: `key_${index}`,
      text: key,
      matchingValue: String(value), // Ensure value is a string for comparison
    }));

    const values = selectedPairs.map(([key, value], index) => ({
      id: `value_${index}`,
      text: String(value), // Ensure value is a string
    }));

    // Delay state update to next tick to allow React to flush layout resets
    setTimeout(() => {
      setGameKeys(keys);
      setShuffledValues(shuffleArray(values));
      // Gestures will be enabled after layouts are measured
    }, 0);
  }, []);

  // Initialize game on first load
  useEffect(() => {
    setupGame();
    // No cleanup needed
  }, [setupGame]);

  // --- Layout Handling ---
  const handleItemLayout = (type: 'key' | 'value', id: string, event: any) => {
    if (!event || !event.nativeEvent || !event.nativeEvent.layout) {
      console.warn(`Invalid layout event for ${type} ${id}`);
      return;
    }

    const { layout } = event.nativeEvent;

    // Verify layout values are numerical
    if (typeof layout.x !== 'number' ||
      typeof layout.y !== 'number' ||
      typeof layout.width !== 'number' ||
      typeof layout.height !== 'number') {
      console.warn(`Invalid layout values for ${type} ${id}:`, layout);
      return;
    }

    if (type === 'key') {
      setKeyLayouts(prev => {
        if (!prev[id]) setKeyLayoutsCount(count => count + 1);
        return { ...prev, [id]: layout };
      });
    } else {
      setValueLayouts(prev => {
        if (!prev[id]) setValueLayoutsCount(count => count + 1);
        return { ...prev, [id]: layout };
      });
    }
  };

  // --- Gesture Handling for Drawing Lines ---
  // Create refs to safely access state setters from gesture callbacks
  const setCurrentLineRef = React.useRef<React.Dispatch<React.SetStateAction<CurrentLineData | null>>>(null!);
  const completedLinesRef = React.useRef<LineData[]>([]);
  const setCompletedLinesRef = React.useRef<React.Dispatch<React.SetStateAction<LineData[]>>>(null!);
  const currentLineRef = React.useRef<CurrentLineData | null>(null);
  
  // Keep refs in sync with state
  useEffect(() => {
    setCurrentLineRef.current = setCurrentLine;
    completedLinesRef.current = completedLines;
    setCompletedLinesRef.current = setCompletedLines;
    currentLineRef.current = currentLine;
  }, [setCurrentLine, completedLines, setCompletedLines, currentLine]);

  // Enable gestures only after all layouts are measured
  useEffect(() => {
    if (
      keyLayoutsCount === gameKeys.length &&
      valueLayoutsCount === shuffledValues.length &&
      gameKeys.length > 0 &&
      shuffledValues.length > 0
    ) {
      setGesturesEnabled(true);
    }
  }, [keyLayoutsCount, valueLayoutsCount, gameKeys.length, shuffledValues.length]);
  
  const panGesture = Gesture.Pan()
    .runOnJS(true) // Ensure the callbacks run on the JS thread
    .onBegin((event) => {
      try {
        // Log coordinates for debugging
        
        // Safety check for undefined event coordinates
        if (typeof event.x !== 'number' || typeof event.y !== 'number') {
          console.warn("Invalid event coordinates", event);
          return;
        }
        
        // Validate we have layout data
        if (Object.keys(keyLayouts).length === 0) {
          console.warn("No key layouts available yet");
          return;
        }
        
        // Check if we have access to the setter function
        if (!setCurrentLineRef.current) {
          console.error("setCurrentLine function is not available");
          return;
        }
        
        // Find which key the user is touching
        for (const id in keyLayouts) {
          const layout = keyLayouts[id];
          if (!layout) {
            console.warn(`Layout for ${id} is undefined`);
            continue;
          }
          
          // Check if touch point is within this key's layout
          const isWithinBounds = 
            event.x >= layout.x && 
            event.x <= layout.x + layout.width && 
            event.y >= layout.y && 
            event.y <= layout.y + layout.height;
            
          if (isWithinBounds) {
            // Check if this key is already connected
            if (completedLinesRef.current.some(line => line.startId === id)) {
              return;
            }

            // Calculate starting point for the line (right edge of the key item)
            const startPoint = { 
              x: layout.x + layout.width, 
              y: layout.y + layout.height / 2 
            };
            
            // Start drawing a line - use the ref to safely call setState
            setCurrentLineRef.current({ 
              start: startPoint, 
              end: {x: event.x, y: event.y}, 
              startId: id 
            });
            
            // Provide haptic feedback when starting a line
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
                .catch(hapticErr => console.warn("Haptics failed:", hapticErr));
            } catch (hapticErr) {
              console.warn("Haptics not available:", hapticErr);
            }
            
            // Once we've found a match, we can exit the loop
            break;
          }
        }
      } catch (err: any) {
        console.error("Error in gesture begin:", 
          typeof err === 'object' ? (err?.message || JSON.stringify(err)) : "Unknown error");
      }
    })
    .runOnJS(true) // Ensure the callbacks run on the JS thread
    .onUpdate((event) => {
      try {
        // Check if we have a current line and setter function
        if (!setCurrentLineRef.current) {
          console.warn("setCurrentLine function is not available in update");
          return;
        }
        
        // Use the ref to check for current line
        const currentLineValue = currentLineRef.current;
        
        if (currentLineValue && typeof event.x === 'number' && typeof event.y === 'number') {
          // Use the ref to safely call setState
          setCurrentLineRef.current({ 
            ...currentLineValue, 
            end: { x: event.x, y: event.y } 
          });
        }
      } catch (err: any) {
        console.error("Error in gesture update:", 
          typeof err === 'object' ? (err?.message || JSON.stringify(err)) : "Unknown error");
      }
    })
    .runOnJS(true) // Ensure the callbacks run on the JS thread
    .onEnd((event) => {
      try {
        // Check if we have the setter functions
        if (!setCurrentLineRef.current || !setCompletedLinesRef.current) {
          console.error("State setter functions are not available in end handler");
          return;
        }

        // Use the ref to check for current line
        const currentLineValue = currentLineRef.current;

        // If no line is being drawn, nothing to do
        if (!currentLineValue) {
          return;
        }

        // Safety check for event coordinates
        if (typeof event.x !== 'number' || typeof event.y !== 'number') {
          console.warn("Invalid end event coordinates", event);
          setCurrentLineRef.current(null);
          return;
        }

        // If we have no value layouts yet, we can't match anything
        if (Object.keys(valueLayouts).length === 0) {
          console.warn("No value layouts available yet");
          setCurrentLineRef.current(null);
          return;
        }

        let matchType: 'none' | 'correct' | 'wrong' = 'none';

        // Check each value item to see if the line ended on it
        for (const id in valueLayouts) {
          const layout = valueLayouts[id];
          if (!layout) continue;
          // Adjust layout.x/y by rightColumnLayout if available
          const absX = rightColumnLayout ? layout.x + rightColumnLayout.x : layout.x;
          const absY = rightColumnLayout ? layout.y + rightColumnLayout.y : layout.y;
          const isWithinBounds =
            event.x >= absX &&
            event.x <= absX + layout.width &&
            event.y >= absY &&
            event.y <= absY + layout.height;
          if (isWithinBounds && !completedLinesRef.current.some(line => line.endId === id)) {
            const startItem = gameKeys.find(k => k.id === currentLineValue.startId);
            const endItem = shuffledValues.find(v => v.id === id);
            if (startItem && endItem) {
              const isCorrect = startItem.matchingValue === endItem.text;
              const endPoint = { x: absX, y: absY + layout.height / 2 };
              setCompletedLinesRef.current(prev => [...prev, {
                ...currentLineValue,
                end: endPoint,
                endId: id,
                isCorrect: isCorrect,
              }]);
              try {
                Haptics.notificationAsync(
                  isCorrect ?
                  Haptics.NotificationFeedbackType.Success :
                  Haptics.NotificationFeedbackType.Error
                ).catch(hapticErr => console.warn("Haptics notification failed:", hapticErr));
              } catch (hapticErr) {
                console.warn("Haptics notification not available:", hapticErr);
              }
              matchType = isCorrect ? 'correct' : 'wrong';
              break;
            }
          }
        }
        // Always clean up the temporary line - safely using the ref
        setCurrentLineRef.current(null);
      } catch (err: any) {
        console.error("Error in gesture end:",
          typeof err === 'object' ? (err?.message || JSON.stringify(err)) : "Unknown error");

        // Safely clean up the line if there's an error
        if (setCurrentLineRef.current) {
          setCurrentLineRef.current(null);
        }
      }
    });

  const score = useMemo(() => 
    completedLines.filter(line => line.isCorrect).length, 
    [completedLines]
  );


  // --- Track last points awarded for animation popup ---
  const lastPointsAwardedRef = React.useRef(0);
  // --- Track if points have been awarded for this game (fix double points bug) ---
  const pointsAwardedRef = React.useRef(false);

  // Auto-refresh game when all 5 matches are made (regardless of correctness)
  useEffect(() => {
    if (completedLines.length === GAME_PAIRS_COUNT) {
      // Only award points once per game (fix double points bug)
      if (!pointsAwardedRef.current) {
        const correctCount = completedLines.filter(line => line.isCorrect).length;
        lastPointsAwardedRef.current = correctCount;
        if (correctCount > 0) {
          addPoints(correctCount);
          setJustAwardedPoints(true);
          pointsAnim.setValue(1);
          Animated.timing(pointsAnim, {
            toValue: 0,
            duration: 900,
            useNativeDriver: true,
          }).start(() => setJustAwardedPoints(false));
        } else {
          // Still show 0 pts if no correct, for clarity
          setJustAwardedPoints(true);
          lastPointsAwardedRef.current = 0;
          pointsAnim.setValue(1);
          Animated.timing(pointsAnim, {
            toValue: 0,
            duration: 900,
            useNativeDriver: true,
          }).start(() => setJustAwardedPoints(false));
        }
        pointsAwardedRef.current = true;
      }
      // Animate out, then refresh
      Animated.sequence([
        Animated.timing(refreshAnim, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.delay(200),
      ]).start(() => {
        pointsAwardedRef.current = false;
        setupGame();
        Animated.timing(refreshAnim, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }).start();
      });
    }
  }, [completedLines, setupGame, refreshAnim, addPoints, pointsAnim]);

  // If there was an error setting up the game, display error message
  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
            <CustomButton
              text="Try Again"
              onPress={setupGame}
              backgroundColor="#3498DB"
              textColor="#FFFFFF"
              style={{ width: '60%', alignSelf: 'center', marginTop: 16 }}
          />
        </View>
      </SafeAreaView>
    );
  }


  
  // Main game screen
  return (
    <SafeAreaView style={styles.container}>
      {/* Points Animation Popup */}
      {justAwardedPoints && (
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
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>+{lastPointsAwardedRef.current} pts!</Text>
          </View>
        </Animated.View>
      )}
      <Animated.View style={{ flex: 1, opacity: refreshAnim, transform: [{ scale: refreshAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }] }}>
        <View style={styles.header}>
          <Text style={styles.title}>Match the Following</Text>
          <Text style={styles.score}>Score: {score} / {Math.min(GAME_PAIRS_COUNT, gameKeys.length)}</Text>
        </View>

        {/* Only enable gestures when layout measurements are complete */}
        <GestureDetector gesture={gesturesEnabled ? panGesture : Gesture.Tap()}>
          <View style={styles.gameArea} accessible={true} accessibilityLabel="Matching game area">
            {/* Status message when gestures aren't enabled yet */}
            {!gesturesEnabled && (
              <View style={styles.gestureOverlay}>
                <Text style={styles.gestureOverlayText}>Preparing game...</Text>
              </View>
            )}
            
            {/* SVG Canvas for lines MUST be rendered before items */}
            {Svg && Line ? (
              <Svg style={StyleSheet.absoluteFill}>
                {completedLines.map((line, index) => (
                  <Line
                    key={`line-${index}`}
                    x1={line.start.x} y1={line.start.y}
                    x2={line.end.x} y2={line.end.y}
                    stroke={line.isCorrect ? '#4CAF50' : '#F44336'} // Green or Red
                    strokeWidth="4" strokeLinecap="round"
                  />
                ))}
                {currentLine && (
                  <Line
                    x1={currentLine.start.x} y1={currentLine.start.y}
                    x2={currentLine.end.x} y2={currentLine.end.y}
                    stroke="#666" strokeWidth="4" strokeDasharray="8 4" strokeLinecap="round"
                  />
                )}
              </Svg>
            ) : (
              <View style={StyleSheet.absoluteFill}>
                <Text style={styles.fallbackText}>SVG rendering unavailable</Text>
              </View>
            )}

            {/* Left Column (Keys) */}
            <View style={[styles.column, styles.leftColumn]} pointerEvents={gesturesEnabled ? "auto" : "none"}>
              {gameKeys.map(item => {
                const line = completedLines.find(line => line.startId === item.id);
                let status: 'default' | 'correct' | 'wrong' = 'default';
                if (line) status = line.isCorrect ? 'correct' : 'wrong';
                let backgroundColor = '#FFFFFF';
                let borderColor = '#E5E4E0';
                let shadowLayerColor = '#E5E4E0';
                if (status === 'correct') {
                  backgroundColor = '#4CAF50';
                  borderColor = '#4CAF50';
                  shadowLayerColor = '#4CAF50';
                } else if (status === 'wrong') {
                  backgroundColor = '#F44336';
                  borderColor = '#F44336';
                  shadowLayerColor = '#F44336';
                }
                return (
                  <View
                    key={item.id}
                    style={styles.leftItemContainer}
                    onLayout={(e) => handleItemLayout('key', item.id, e)}
                  >
                    <CustomButton
                      text={item.text}
                      onPress={() => {}}
                      backgroundColor="#FFFFFF"
                      textColor="#000000"
                      fontWeight="bold"
                      borderColor={borderColor}
                      borderWidth={2}
                      enableLayeredShadow={true}
                      shadowLayerColor={shadowLayerColor}
                      shadowLayerOpacity={0.4}
                      shadowLayerOffset={9}
                      style={{
                        marginVertical: 3,
                        maxWidth: 390,
                        // alignSelf: 'flex-start',
                        opacity: 1, // Ensure fully opaque
                        minHeight: 64,
                        paddingVertical: 2,
                        paddingHorizontal: 6,
                      }}
                      textStyle={styles.itemText}
                      disabled
                    />
                  </View>
                );
              })}
            </View>

            {/* Right Column (Values) */}
            <View
              style={[styles.column, styles.rightColumn]}
              pointerEvents={gesturesEnabled ? "auto" : "none"}
              onLayout={e => {
                const { x, y } = e.nativeEvent.layout;
                setRightColumnLayout({ x, y });
              }}
            >
              {shuffledValues.map(item => {
                const line = completedLines.find(line => line.endId === item.id);
                let status: 'default' | 'correct' | 'wrong' = 'default';
                if (line) status = line.isCorrect ? 'correct' : 'wrong';
                let backgroundColor = '#FFFFFF';
                let borderColor = '#E5E4E0';
                let shadowLayerColor = '#E5E4E0';
                if (status === 'correct') {
                  backgroundColor = '#4CAF50';
                  borderColor = '#4CAF50';
                  shadowLayerColor = '#4CAF50';
                } else if (status === 'wrong') {
                  backgroundColor = '#F44336';
                  borderColor = '#F44336';
                  shadowLayerColor = '#F44336';
                }
                return (
                  <View
                    key={item.id}
                    style={styles.rightItemContainer}
                    onLayout={(e) => handleItemLayout('value', item.id, e)}
                  >
                    <CustomButton
                      text={item.text}
                      onPress={() => {}}
                      backgroundColor="#FFFFFF"
                      textColor="#000000"
                      fontWeight="bold"
                      borderColor={borderColor}
                      borderWidth={2}
                      enableLayeredShadow={true}
                      shadowLayerColor={shadowLayerColor}
                      shadowLayerOpacity={1}
                      shadowLayerOffset={9}
                      style={{
                        width: '100%',
                        maxWidth: 500,
                        alignSelf: 'flex-end',
                        opacity: 1, // Ensure fully opaque
                        minHeight: 64,
                        paddingVertical: 2,
                        paddingHorizontal: 2,
                      }}
                      textStyle={styles.itemText}
                      disabled
                    />
                  </View>
                );
              })}
            </View>
          </View>
        </GestureDetector>

        <CustomButton
          text="New Game"
          onPress={setupGame}
          backgroundColor="#3498DB"
          textColor="#FFFFFF"
          style={{ width: '40%', alignSelf: 'center', margin: 20, opacity: gesturesEnabled ? 1 : 0.7 }}
          disabled={!gesturesEnabled}
        />
      </Animated.View>
    </SafeAreaView>
  );
}

// --- Stylesheet ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F4F8', // A slightly off-white background
  },
  header: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#DDE3E9',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1C2A3A',
  },
  score: {
    fontSize: 18,
    marginTop: 4,
    color: '#5A677D',
  },
  gameArea: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 20,
  },
  column: {
    width: '38%', // Make columns wider to allow more space for text
    justifyContent: 'space-around',
    alignItems: 'center', // Center items horizontally
  },
  itemContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 2, // Much less vertical padding
    paddingHorizontal: 6, // Much less horizontal padding
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#3498DB',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 64,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    marginVertical: 3,
  },
  itemText: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    color: '#34495E',
    flexWrap: 'wrap',
    flexShrink: 1,
    minWidth: 0,
    maxWidth: '100%',
    // No web-only properties
  },
  button: {
    backgroundColor: '#3498DB',
    padding: 14,
    borderRadius: 10,
    margin: 20,
    alignItems: 'center',
    elevation: 3,
    width: '40%',
    alignSelf: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: '#E74C3C',
    marginBottom: 20,
    textAlign: 'center',
  },
  fallbackText: {
    fontSize: 16,
    color: '#7F8C8D',
    textAlign: 'center',
    padding: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F0F4F8',
  },
  loadingText: {
    fontSize: 20,
    color: '#3498DB',
    fontWeight: 'bold',
  },
  gestureOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(240, 244, 248, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  gestureOverlayText: {
    fontSize: 18,
    color: '#3498DB',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    padding: 12,
    borderRadius: 8,
  },
  connectedItem: {
    borderColor: '#4CAF50',
    backgroundColor: '#F1F8E9',
  },
  disabledButton: {
    backgroundColor: '#B3BDC7',
    opacity: 0.7,
  },
  leftColumn: {
    alignItems: 'flex-start',
    paddingLeft: 5,
    marginLeft: 5,
  },
  rightColumn: {
    alignItems: 'flex-end',
    paddingRight: 5,
    marginRight: 5,
  },
  leftItemContainer: {
    width: '100%', // Use full width of column
    alignSelf: 'center',
    minHeight: 64,
  },
  rightItemContainer: {
    width: '100%', // Use full width of column
    alignSelf: 'center',
    minHeight: 64,
  },
});