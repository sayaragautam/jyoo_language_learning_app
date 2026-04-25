import { Audio } from 'expo-av';
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Easing, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CustomButton from "../../components/CustomButton";
import { useDisplayLives } from "../../contexts/LivesContext";
import { usePoints } from "../../contexts/PointsContext";
import { useStreak } from "../../contexts/StreakContext";
import { useCompletedLessons } from "../../hooks/useCompletedLessons";
import { useLives } from "../../hooks/useLives";
import lessonsData from "./lessons.json";

import "../globals.css";

// Helper to play sound using expo-av
async function playSound(type: 'correct' | 'incorrect') {
  try {
    const sound = new Audio.Sound();
    const file = type === 'correct'
      ? require('../../assets/media/correct.mp3')
      : require('../../assets/media/incorrect.mp3');
    await sound.loadAsync(file);
    await sound.playAsync();
    sound.setOnPlaybackStatusUpdate((status: any) => {
      if (status.isLoaded && status.didJustFinish) {
        sound.unloadAsync();
      }
    });
  } catch (e) {
    console.error('Error playing sound:', e);
    // Ignore sound errors in production
  }
}

// Helper to check if a question is "at risk" (not safe)
function isQuestionAtRisk(answerData: any, appearance: number) {
  if (answerData && answerData.looseHeart && Array.isArray(answerData.looseHeart)) {
    if (appearance < answerData.looseHeart.length) {
      return !!answerData.looseHeart[appearance];
    }
    // If beyond array, default to at risk
    return true;
  }
  // If no looseHeart, default to at risk
  return true;
}

export default function LessonScreen() {
  const { id } = useLocalSearchParams()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [lesson, setLesson] = useState<any>(null)
  const [currentQ, setCurrentQ] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [options, setOptions] = useState<string[]>([])
  // New state variables for FITB
  const [answerType, setAnswerType] = useState<"mcq" | "fitb">("mcq")
  const [selectedOptions, setSelectedOptions] = useState<string[]>([])
  const [availableOptions, setAvailableOptions] = useState<string[]>([])
  // Question repetition tracking
  const [questionOrder, setQuestionOrder] = useState<string[]>([])
  const [questionAppearances, setQuestionAppearances] = useState<Record<string, number>>({})
  // UI display state - used for showing appearance count in UI only after animations
  const [displayAppearances, setDisplayAppearances] = useState<Record<string, number>>({})
  // Points tracking
  const [justAwardedPoints, setJustAwardedPoints] = useState(false);
  const [pointsAmount, setPointsAmount] = useState(5); // Track whether showing 5 or 50 points
  // Animation refs
  const anim = useRef(new Animated.Value(1)).current
  const transitionAnim = useRef(new Animated.Value(0)).current
  const shakeAnim = useRef(new Animated.Value(0)).current
  const slideOutAnim = useRef(new Animated.Value(0)).current
  const slideInAnim = useRef(new Animated.Value(100)).current
  const { lives, spendLife, spendLifeSync, nextRefill } = useLives()
  const { displayLives, updateDisplayLives } = useDisplayLives() // Use context for immediate UI updates
  const [localLives, setLocalLives] = useState(lives) // Local lives state for component-level logic
  const [showOutOfLives, setShowOutOfLives] = useState(false)
  const [showBackConfirm, setShowBackConfirm] = useState(false)
  const backConfirmAnim = useRef(new Animated.Value(0)).current
  const { markLessonCompleted } = useCompletedLessons() // Track completed lessons
  const { addPoints } = usePoints();
  const { incrementStreak } = useStreak(); // Add streak functionality
  const pointsAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let lessonId = Array.isArray(id) ? id[0] : id

    if (lessonId && lessonsData[lessonId as keyof typeof lessonsData]) {
      const loadedLesson = lessonsData[lessonId as keyof typeof lessonsData]

      // Generate question order based on repetition
      const generateQuestionOrder = () => {
        const answers = loadedLesson.answer || {}
        const keys = Object.keys(answers)
        const appearances: Record<string, number> = {}
        
        // If lesson ID is "0", don't shuffle questions (maintain original order)
        if (lessonId === "0") {
          // Just initialize appearances and return keys in original order
          keys.forEach(qKey => {
            appearances[qKey] = 0
          })
          return { order: keys, appearances }
        }
        
        // For other lesson IDs, use the normal shuffling logic
        // Create expanded array with questions repeated based on their "repeat" property
        const expandedKeys: string[] = []
        
        // First add all questions that need to be repeated at least once
        keys.forEach(qKey => {
          // Use type assertion to handle TypeScript indexing concerns
          const answer = (answers as any)[qKey]
          const repeatTimes = answer?.repeat || 1
          
          // Initialize the appearances counter for this question
          appearances[qKey] = 0
          
          if (repeatTimes > 1) {
            // Add this question once to ensure it appears early
            expandedKeys.push(qKey)
          }
        })
        
        // Now add all questions (including the ones added above)
        keys.forEach(qKey => {
          // Use type assertion to handle TypeScript indexing concerns
          const answer = (answers as any)[qKey]
          const repeatTimes = answer?.repeat || 1
          
          // Add this question for the total number of repetitions needed
          for (let i = 0; i < repeatTimes; i++) {
            // For questions with repeat > 1, skip the first occurrence if already added
            if (!(i === 0 && repeatTimes > 1 && expandedKeys.includes(qKey))) {
              expandedKeys.push(qKey)
            }
          }
        })
        
        // Shuffle the expanded keys, but keep questions with repeat > 1 near the beginning
        const priorityKeys = expandedKeys.filter(k => {
          // Use type assertion to handle TypeScript indexing concerns
          const answer = (answers as any)[k]
          return (answer?.repeat || 1) > 1 && appearances[k] === 0
        })
        
        const remainingKeys = expandedKeys.filter(k => !priorityKeys.includes(k))
        
        // Fisher-Yates shuffle for remaining keys
        for (let i = remainingKeys.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          const temp = remainingKeys[i]
          remainingKeys[i] = remainingKeys[j]
          remainingKeys[j] = temp
        }
        
        // Combine priority keys with shuffled remaining keys
        const result = [...priorityKeys, ...remainingKeys]
        return { order: result, appearances }
      }
      
      const { order, appearances } = generateQuestionOrder()

      // Get the first question and its answer type
      const firstKey = order[0] || Object.keys(loadedLesson.answer || {})[0] || "1"
      const firstAnswer = loadedLesson.answer ? (loadedLesson.answer as any)[firstKey] : null
      const initialType = firstAnswer?.types === "fitb" ? "fitb" : "mcq"

      // Set all initial states in one render cycle
      setLesson(loadedLesson)
      setCurrentQ(0)
      setQuestionOrder(order)
      setQuestionAppearances(appearances)
      setDisplayAppearances(appearances) // Initialize display appearances to match logical appearances
      setSelected(null)
      setIsCorrect(null)
      setSelectedOptions([])
      setAnswerType(initialType)
      setPointsAmount(5) // Reset points amount to default
    } else {
      setLesson(null)
    }
  }, [id])

  // Detect if this lesson has questions/answers
  const questions = lesson?.question || { 1: lesson?.title }
  const answers = lesson?.answer || {
    1: { correct: lesson?.content, incorrect: [] },
  }
  
  // Use the generated question order instead of simple index
  const qKey = questionOrder[currentQ] || Object.keys(questions)[0] || "1"
  const qText = questions[qKey as keyof typeof questions]
  const answerData = (answers as any)[qKey]
  
  // Get current appearance count for this question
  const currentAppearance = questionAppearances[qKey] || 0

  // Set answer type based on the question - use answerData directly
  const correct = answerData?.correct
  const incorrect = answerData?.incorrect || []
  const extra = answerData?.extra || []

  // Set answer type when question changes
  useEffect(() => {
    if (!answerData) return

    const newType = answerData.types === "fitb" ? "fitb" : "mcq"
    setAnswerType(newType)
    setSelectedOptions([])
  }, [qKey, answerData])
  // Shuffle options only when question changes
  useEffect(() => {    
    // Skip if no answer data is available
    if (!answerData) return
    
    // Create a more stable shuffle function
    const shuffleArray = (array: string[]): string[] => {
      if (!Array.isArray(array) || array.length === 0) return []
      
      // Create a copy with deterministic shuffle
      const shuffled = [...array]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const temp = shuffled[i]
        shuffled[i] = shuffled[j]
        shuffled[j] = temp
      }
      return shuffled
    }

    // Prepare options based on answer type from data
    const isTypeFilb = answerData.types === "fitb"
    
    if (!isTypeFilb) { // MCQ questions
      // For MCQ, single correct answer with incorrect options
      let optsToShuffle: string[] = []
      
      if (typeof correct === 'string') {
        if (Array.isArray(incorrect) && incorrect.length > 0) {
          optsToShuffle = [correct, ...incorrect]
        } else {
          optsToShuffle = [correct] // At least include the correct answer
        }
      } else if (Array.isArray(correct) && correct.length > 0) {
        optsToShuffle = [correct[0], ...(Array.isArray(incorrect) ? incorrect : [])]
      }
      
      // Ensure we have options to display and set them immediately
      if (optsToShuffle.length > 0) {
        setOptions(shuffleArray(optsToShuffle))
      }
      
      // Reset states
      setSelected(null)
      setIsCorrect(null)
      setSelectedOptions([])
      setAvailableOptions([]) // Clear FITB options
    } 
    else { // FITB questions
      // For FITB, combine correct answers and extra options
      const correctOptions = Array.isArray(correct) ? correct : [String(correct)]
      const extraOptions = Array.isArray(extra) ? extra : []
      const allOptions = [...correctOptions, ...extraOptions]
      // Do NOT shuffle for FITB
      setAvailableOptions(allOptions)
      setOptions([])
      
      // Reset states
      setSelected(null)
      setIsCorrect(null)
      setSelectedOptions([])
    }
  }, [qKey, answerData])

  // Animate transition between questions
  useEffect(() => {
    // Reset slide animations for new question
    slideOutAnim.setValue(0)
    slideInAnim.setValue(0)
    
    Animated.timing(transitionAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
      easing: Easing.out(Easing.exp),
    }).start()
  }, [qKey])

  // Handle back button press
  const handleBackPress = () => {
    setShowBackConfirm(true)
    Animated.spring(backConfirmAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start()
    return true // Prevent default back action
  }

  // Handle hardware back button on Android
  useEffect(() => {
    const backHandler = BackHandler.addEventListener("hardwareBackPress", handleBackPress)
    return () => backHandler.remove()
  }, [])

  // Handle back confirmation
  const confirmBack = () => {
    Animated.timing(backConfirmAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowBackConfirm(false)
      router.replace("/(tabs)")
    })
  }

  const cancelBack = () => {
    Animated.timing(backConfirmAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowBackConfirm(false)
    })
  }
  const handleSelect = (opt: string) => {
    if (localLives === 0) return // Use localLives for UI logic

    // Handle MCQ type questions
    if (answerType === "mcq") {
      setSelected(opt)
      const correctChoice = opt === correct
      setIsCorrect(correctChoice)
      
      // Play the appropriate sound based on whether the answer is correct
      playSound(correctChoice ? 'correct' : 'incorrect')
      
      // Only update appearance count on correct answers - this happens in the animation callback
      
      // Handle wrong answers and heart deduction
      if (!correctChoice) {
        // Get the current appearance count (0-based) for this question
        const currentAppearanceCount = questionAppearances[qKey] || 0
        
        // Check the looseHeart setting from lessons.json
        if (answerData && answerData.looseHeart && Array.isArray(answerData.looseHeart)) {
          // If appearance count is within the looseHeart array bounds
          if (currentAppearanceCount < answerData.looseHeart.length) {
            // Get the specific looseHeart value for this appearance
            const shouldLooseHeart = answerData.looseHeart[currentAppearanceCount]
            
            // Deduct heart only if the looseHeart setting is true for this appearance
            if (shouldLooseHeart) {
              const newLivesCount = Math.max(0, localLives - 1);
              setLocalLives(newLivesCount);
              updateDisplayLives(newLivesCount); // Update display immediately
              spendLifeSync()
            }                } else {
                  // If we're beyond the looseHeart array length, default to true (lose heart)
                  const newLivesCount = Math.max(0, localLives - 1);
                  setLocalLives(newLivesCount);
                  updateDisplayLives(newLivesCount); // Update display immediately
                  spendLifeSync()
                }              } else {
                // If no looseHeart setting is found, default to always deduct heart
                const newLivesCount = Math.max(0, localLives - 1);
                setLocalLives(newLivesCount);
                updateDisplayLives(newLivesCount); // Update display immediately
                spendLifeSync()
              }
      }            // Award 5 points ONLY if this question is at risk (not safe) AND the answer is correct
            if (correctChoice && isQuestionAtRisk(answerData, questionAppearances[qKey] || 0)) {
              addPoints(5);
              setPointsAmount(5);
              setJustAwardedPoints(true);
              pointsAnim.setValue(1);
              Animated.timing(pointsAnim, {
                toValue: 0,
                duration: 800,
                useNativeDriver: true,
              }).start(() => setJustAwardedPoints(false));
            }

      Animated.sequence([
        Animated.timing(anim, {
          toValue: 0.95,
          duration: 80,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.spring(anim, {
          toValue: 1,
          friction: 3,
          useNativeDriver: true,
        }),
      ]).start(() => {
        if (correctChoice) {
          // Update the appearance count only on correct answer
          // This counts as a completed review of the question
          const newAppearances = { ...questionAppearances }
          newAppearances[qKey] = (newAppearances[qKey] || 0) + 1
          setQuestionAppearances(newAppearances)
          // We don't update displayAppearances here, we'll do it after the transition
          // This ensures the UI doesn't update until we move to the next question
          
          // Smooth page transition: slide current out while next slides in
          Animated.parallel([
            Animated.timing(slideOutAnim, {
              toValue: -100, // Current page slides left
              duration: 400,
              useNativeDriver: true,
              easing: Easing.out(Easing.ease),
            }),
            Animated.timing(slideInAnim, {
              toValue: 0, // Next page slides in from right
              duration: 400,
              useNativeDriver: true,
              easing: Easing.out(Easing.ease),
            }),
            Animated.timing(transitionAnim, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
              easing: Easing.in(Easing.exp),
            }),
          ]).start(() => {
            // Reset slide positions for next question
            slideOutAnim.setValue(0)
            slideInAnim.setValue(100)
            
            if (currentQ < questionOrder.length - 1) {
              // Before changing to next question, update the display appearances to match logical appearances
              // This ensures the UI is updated at the right time - after animations and transition
              setDisplayAppearances({...questionAppearances})
              setCurrentQ(currentQ + 1)
            } else {
              // Lesson completed - award 50 points if any question was at risk, but only after navigating
              const lessonId = Array.isArray(id) ? id[0] : id;
              if (lessonId) {
                markLessonCompleted(lessonId);
                // Increment the streak when lesson is completed
                incrementStreak();
              }
              let anyAtRisk = false;
              for (const q of questionOrder) {
                const ad = (answers as any)[q];
                if (isQuestionAtRisk(ad, questionAppearances[q] || 0)) {
                  anyAtRisk = true;
                  break;
                }
              }
              // Show points animation before navigating away
              if (anyAtRisk) {
                // Set 50 points animation
                setPointsAmount(50);
                setJustAwardedPoints(true);
                pointsAnim.setValue(1);
                
                // Start points animation and when it's halfway done, navigate away
                Animated.timing(pointsAnim, {
                  toValue: 0,
                  duration: 1500,
                  useNativeDriver: true,
                }).start();
                
                // Add the points
                addPoints(50);
                
                // Wait a moment for animation to be visible before navigating
                setTimeout(() => {
                  router.replace("/(tabs)");
                }, 700);
              } else {
                // No points earned, just navigate away
                router.replace("/(tabs)");
              }
            }
          })
        } else {
          // Shake animation for wrong (no state updates here)
          Animated.sequence([
            Animated.timing(shakeAnim, {
              toValue: 1,
              duration: 60,
              useNativeDriver: true,
            }),
            Animated.timing(shakeAnim, {
              toValue: -1,
              duration: 60,
              useNativeDriver: true,
            }),
            Animated.timing(shakeAnim, {
              toValue: 0,
              duration: 60,
              useNativeDriver: true,
            }),
          ]).start()
        }
      })
    }
    // Handle FITB type questions
    else if (answerType === "fitb") {
      // First, prepare the new state but don't update yet
      const newSelectedOptions = [...selectedOptions, opt]
      const newAvailableOptions = availableOptions.filter((item) => item !== opt)
      
      // Update state in a batch to avoid React phase conflicts
      // This prevents the "useInsertionEffect must not schedule updates" error
      setSelectedOptions(newSelectedOptions)
      setAvailableOptions(newAvailableOptions)

      // Animate selection - but don't update state inside animation callbacks
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 0.95,
          duration: 80,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.spring(anim, {
          toValue: 1,
          friction: 3,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Check if all blanks are filled (number of selections equals number of correct answers)
        if (Array.isArray(correct) && newSelectedOptions.length === correct.length) {
          // Compare selected sequence with correct sequence
          const isAllCorrect = correct.every(
            (correctAns, index) => correctAns === newSelectedOptions[index],
          )

          // Play sound for FITB only after answer is validated
          playSound(isAllCorrect ? 'correct' : 'incorrect');

          if (isAllCorrect) {
            // Award 5 points ONLY if this question is at risk (not safe) AND the answer is correct
            if (isQuestionAtRisk(answerData, questionAppearances[qKey] || 0)) {
              addPoints(5);
              setPointsAmount(5);
              setJustAwardedPoints(true);
              pointsAnim.setValue(1);
              Animated.timing(pointsAnim, {
                toValue: 0,
                duration: 800,
                useNativeDriver: true,
              }).start(() => setJustAwardedPoints(false));
            }
            // For correct answers, use smooth page transition
            // with requestAnimationFrame to ensure we're in the right phase
            setTimeout(() => {
              Animated.parallel([
                Animated.timing(slideOutAnim, {
                  toValue: -100, // Current page slides left
                  duration: 400,
                  useNativeDriver: true,
                  easing: Easing.out(Easing.ease),
                }),
                Animated.timing(slideInAnim, {
                  toValue: 0, // Next page slides in from right
                  duration: 400,
                  useNativeDriver: true,
                  easing: Easing.out(Easing.ease),
                }),
              ]).start(() => {
                // Use requestAnimationFrame to ensure we're in the right React phase
                requestAnimationFrame(() => {
                  // Set isCorrect first
                  setIsCorrect(true)

                  // Update the appearance count for correct answer
                  const newAppearances = { ...questionAppearances }
                  newAppearances[qKey] = (newAppearances[qKey] || 0) + 1
                  setQuestionAppearances(newAppearances)
                  // We don't update displayAppearances yet - we'll do it after the transition

                  // Add a slight delay, then handle transition
                  setTimeout(() => {
                    // Transition animation
                    Animated.timing(transitionAnim, {
                      toValue: 0,
                      duration: 300,
                      useNativeDriver: true,
                      easing: Easing.in(Easing.exp),
                    }).start(() => {
                      // Reset slide positions for next question
                      slideOutAnim.setValue(0)
                      slideInAnim.setValue(100)

                      if (currentQ < questionOrder.length - 1) {
                        // Before changing to next question, update display appearances
                        setDisplayAppearances({...questionAppearances})
                        setCurrentQ(currentQ + 1)
                      } else {
                        // Lesson completed! Mark it as completed
                        const lessonId = Array.isArray(id) ? id[0] : id
                        if (lessonId) {
                          markLessonCompleted(lessonId)
                          // Increment the streak when lesson is completed
                          incrementStreak()
                        }

                        // Check if any question was at risk to award 50 points
                        let anyAtRisk = false
                        for (const q of questionOrder) {
                          const ad = (answers as any)[q]
                          if (isQuestionAtRisk(ad, questionAppearances[q] || 0)) {
                            anyAtRisk = true
                            break
                          }
                        }

                        // Show points animation before navigating away
                        if (anyAtRisk) {
                          // Set 50 points animation
                          setPointsAmount(50)
                          setJustAwardedPoints(true)
                          pointsAnim.setValue(1)

                          // Start points animation and navigate away after a delay
                          Animated.timing(pointsAnim, {
                            toValue: 0,
                            duration: 1500,
                            useNativeDriver: true,
                          }).start()

                          // Add the points
                          addPoints(50)

                          // Wait a moment for animation to be visible before navigating
                          setTimeout(() => {
                            router.replace("/(tabs)")
                          }, 700)
                        } else {
                          // No points earned, just navigate away
                          router.replace("/(tabs)")
                        }
                      }
                    })
                  }, 100)
                })
              })
            }, 0)
          } else {
            // For incorrect answers, use a single animation sequence
            Animated.sequence([
              Animated.timing(shakeAnim, {
                toValue: 1,
                duration: 60,
                useNativeDriver: true,
              }),
              Animated.timing(shakeAnim, {
                toValue: -1,
                duration: 60,
                useNativeDriver: true,
              }),
              Animated.timing(shakeAnim, {
                toValue: 0,
                duration: 60,
                useNativeDriver: true,
              })
            ]).start(() => {
              // Use requestAnimationFrame to ensure we're in the right React phase
              requestAnimationFrame(() => {
                // Set isCorrect first
                setIsCorrect(false)

                // Then after a short delay, reset everything
                setTimeout(() => {
                  // Reset all options back to available options tray
                  const allOptions = [...newSelectedOptions, ...newAvailableOptions]
                  const shuffledOptions = allOptions.sort(() => Math.random() - 0.5)

                  // Update all states at once to avoid cascading updates
                  setAvailableOptions(shuffledOptions)
                  setSelectedOptions([])
                  setIsCorrect(null)

                  // Do NOT update appearance count for wrong answers
                  // Check the looseHeart setting for heart deduction
                  const currentAppearanceCount = questionAppearances[qKey] || 0

                  // Check the looseHeart setting from lessons.json
                  if (answerData && answerData.looseHeart && Array.isArray(answerData.looseHeart)) {
                    // If appearance count is within the looseHeart array bounds
                    if (currentAppearanceCount < answerData.looseHeart.length) {
                      // Get the specific looseHeart value for this appearance
                      const shouldLooseHeart = answerData.looseHeart[currentAppearanceCount]

                      // Deduct heart only if the looseHeart setting is true for this appearance
                      if (shouldLooseHeart) {
                        const newLivesCount = Math.max(0, localLives - 1);
                        setLocalLives(newLivesCount);
                        updateDisplayLives(newLivesCount); // Update display immediately
                        spendLifeSync()
                      }
                    } else {                  // If we're beyond the looseHeart array length, default to true (lose heart)
                  const newLivesCount = Math.max(0, localLives - 1);
                  setLocalLives(newLivesCount);
                  updateDisplayLives(newLivesCount); // Update display immediately
                  spendLifeSync()
                    }
                  } else {                // If no looseHeart setting is found, default to always deduct heart
                const newLivesCount = Math.max(0, localLives - 1);
                setLocalLives(newLivesCount);
                updateDisplayLives(newLivesCount); // Update display immediately
                spendLifeSync()
                  }
                }, 600)
              })
            })
          }
        }
      })
    }
  }

  // Function to handle removing a selected option and putting it back in the option tray
  const handleRemoveOption = (opt: string, index: number) => {
    // Don't allow changes if the answer has been evaluated
    if (isCorrect !== null) return
    
    // First prepare the new state without updating yet
    const newSelectedOptions = [...selectedOptions]
    newSelectedOptions.splice(index, 1) // Remove at specific index
    const newAvailableOptions = [...availableOptions, opt] // Add back to available options
    
    // Batch state updates to avoid React phase conflicts
    setSelectedOptions(newSelectedOptions)
    setAvailableOptions(newAvailableOptions)
    
    // Animate the removal
    Animated.sequence([
      Animated.timing(anim, {
        toValue: 0.9,
        duration: 50,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
      Animated.spring(anim, {
        toValue: 1,
        friction: 3,
        useNativeDriver: true,
      }),
    ]).start()
  }

  // Show calming message and redirect if lives are 0
  useEffect(() => {
    if (localLives === 0 || displayLives === 0) {
      setShowOutOfLives(true)
    }
  }, [localLives, displayLives])

  // Keep localLives in sync with global lives
  useEffect(() => {
    setLocalLives(lives);
    updateDisplayLives(lives); // Also update display lives when global lives change
  }, [lives])

  // Handle cleanup when question changes or component unmounts
  useEffect(() => {
    // This will be called when currentQ changes or component unmounts
    let isActive = true
    
    // Return a cleanup function
    return () => {
      isActive = false
      // Clear any timeouts that might be pending to avoid state updates after unmount
    }
  }, [currentQ])

  // Allow retry if wrong answer for MCQ only
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>
    if (isCorrect === false && answerType === "mcq") {
      timeout = setTimeout(() => {
        setSelected(null)
        setIsCorrect(null)
      }, 700)
    }
    return () => {
      if (timeout) clearTimeout(timeout)
    }
  }, [isCorrect, answerType])
  if (!lesson) {
    return (
      <View
        style={{
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          flex: 1,
          backgroundColor: "white",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text style={{ color: "black", fontSize: 24, marginBottom: 30 }}>{"Lesson not found"}</Text>
        <Pressable
          onPress={() => router.replace("/(tabs)")}
          style={{
            backgroundColor: "#2563eb",
            paddingVertical: 12,
            paddingHorizontal: 24,
            borderRadius: 8,
            shadowColor: "#0ea5e9",
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.22,
            shadowRadius: 8,
            elevation: 6,
          }}
        >
          <Text style={{ color: "white", fontSize: 16, fontWeight: "600" }}>
            Go back to lessons
          </Text>
        </Pressable>
      </View>
    )
  }

  return (
    <Animated.View
      style={{
        flex: 1,
        paddingTop: insets.top, // Add safe area padding back since no header
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
        backgroundColor: "#fff",
        opacity: transitionAnim,
        justifyContent: "flex-start",
        alignItems: "center",
        transform: [
            {
              translateY: transitionAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [40, 0],
              }),
            },
            {
              translateX: Animated.add(
                shakeAnim.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [-18, 0, 18],
                }),
                slideOutAnim
              ),
            },
          ],
        }}
      >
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
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 18 }}>{pointsAmount === 5 ? '+5 pts!' : '+50 pts!'}</Text>
            </View>
          </Animated.View>
        )}
        {/* Back Confirmation Popup */}
        {showBackConfirm && (
          <Animated.View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.7)",
              justifyContent: "center",
              alignItems: "center",
              zIndex: 1000,
              opacity: backConfirmAnim,
              transform: [
                {
                  scale: backConfirmAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.8, 1],
                  }),
                },
              ],
            }}
          >
            <View
              style={{
                backgroundColor: "#f8fafc",
                borderRadius: 24,
                padding: 32,
                alignItems: "center",
                width: 320,
                maxWidth: "90%",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.3,
                shadowRadius: 16,
                elevation: 12,
              }}
            >
              <Text
                style={{
                  color: "black",
                  fontSize: 24,
                  fontWeight: "bold",
                  marginBottom: 16,
                  textAlign: "center",
                }}
              >
                {"Are you sure?"}
              </Text>
              <Text
                style={{
                  color: "black",
                  fontSize: 18,
                  textAlign: "center",
                  marginBottom: 32,
                }}
              >
                {"If you go back now, you'll lose a life and your progress in this lesson."}
              </Text>
              <View style={{ flexDirection: "row", gap: 16 }}>
                <Pressable
                  onPress={cancelBack}
                  style={{
                    backgroundColor: "#64748b",
                    borderRadius: 16,
                    paddingVertical: 12,
                    paddingHorizontal: 24,
                    flex: 1,
                  }}
                >
                  <Text
                    style={{
                      color: "white",
                      fontSize: 18,
                      fontWeight: "bold",
                      textAlign: "center",
                    }}
                  >
                    {"Stay"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={confirmBack}
                  style={{
                    backgroundColor: "#ef4444",
                    borderRadius: 16,
                    paddingVertical: 12,
                    paddingHorizontal: 24,
                    flex: 1,
                  }}
                >
                  <Text
                    style={{
                      color: "white",
                      fontSize: 18,
                      fontWeight: "bold",
                      textAlign: "center",
                    }}
                  >
                    {"Leave"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Animated.View>
        )}

        {showOutOfLives && (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.8)",
              justifyContent: "center",
              alignItems: "center",
              zIndex: 1000,
            }}
          >
            <View
              style={{
                backgroundColor: "#f8fafc",
                borderRadius: 24,
                padding: 32,
                alignItems: "center",
                width: 320,
                maxWidth: "90%",
              }}
            >
              <Text
                style={{
                  color: "black",
                  fontSize: 24,
                  fontWeight: "bold",
                  marginBottom: 16,
                  textAlign: "center",
                }}
              >
                {"All lives are over"}
              </Text>
              <Text
                style={{
                  color: "black",
                  fontSize: 18,
                  textAlign: "center",
                  marginBottom: 32,
                }}
              >
                {
                  "Take a deep breath, relax, and come back soon! New lives will be available shortly."
                }
              </Text>
              <Pressable
                onPress={() => {
                  setShowOutOfLives(false)
                  router.replace("/(tabs)")
                }}
                style={{
                  backgroundColor: "#2563eb",
                  borderRadius: 16,
                  paddingVertical: 12,
                  paddingHorizontal: 36,
                }}
              >
                <Text style={{ color: "white", fontSize: 18, fontWeight: "bold" }}>{"OK"}</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View
          style={{
            width: "100%",
            alignItems: "center",
            marginTop: 40, // Increased to give more space from the header
            marginBottom: 30, // Slightly reduced to give more space to content
            paddingHorizontal: 20,
          }}
        >
          <View style={{ alignItems: "center" }}>
            {answerData?.repeat > 0 && (
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
                <Text
                  style={{
                    color: "#64748b",
                    fontSize: 14,
                    fontWeight: "500",
                    marginRight: 6,
                  }}
                >
                  {(() => {
                    // Use displayAppearances instead of questionAppearances for UI rendering
                    const currentAppearance = displayAppearances[qKey] || 0;
                    const totalRepeats = answerData.repeat || 1;
                    
                    if (currentAppearance === 0) {
                      return "First Attempt";
                    } else {
                      return `Review ${currentAppearance + 1}/${totalRepeats}`;
                    }
                  })()}
                </Text>
                {(() => {
                  // Determine heart risk status based on looseHeart setting
                  // Use displayAppearances instead of questionAppearances for UI rendering
                  const currentAppearanceIndex = displayAppearances[qKey] || 0;
                  let heartAtRisk = true; // Default to at risk
                  
                  if (answerData && 
                      answerData.looseHeart && 
                      Array.isArray(answerData.looseHeart) && 
                      currentAppearanceIndex < answerData.looseHeart.length) {
                    heartAtRisk = answerData.looseHeart[currentAppearanceIndex];
                  }
                  
                  return heartAtRisk ? (
                    <Text
                      style={{
                        color: "#ef4444",
                        fontSize: 12,
                        fontWeight: "bold",
                        backgroundColor: "rgba(239, 68, 68, 0.1)",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 4,
                      }}
                    >
                      ❤️ at risk
                    </Text>
                  ) : (
                    <Text
                      style={{
                        color: "#22c55e",
                        fontSize: 12,
                        fontWeight: "bold",
                        backgroundColor: "rgba(34, 197, 94, 0.1)",
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 4,
                      }}
                    >
                      ❤️ safe
                    </Text>
                  );
                })()}
              </View>
            )}
            <Text
              style={{
                color: "black",
                fontSize: 32,
                fontWeight: "bold",
                textAlign: "center",
                lineHeight: 40,
              }}
            >
              {typeof qText === "string" ? qText : ""}
            </Text>
          </View>
        </View>

        <View
          style={{
            flex: 1,
            width: "100%",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* For FITB: Display the blanks area where selected options will be placed */}
          {answerType === "fitb" && (
            <View
              style={{
                width: "90%",
                minHeight: 120,
                backgroundColor: "#f1f5f9",
                marginBottom: 30,
                borderRadius: 16,
                padding: 16,
                borderWidth: 2,
                borderColor:
                  isCorrect === true ? "#22c55e" : isCorrect === false ? "#ef4444" : "#000000",
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 12,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {selectedOptions.length > 0 ? (
                selectedOptions.map((opt, i) => (
                  <Animated.View
                    key={`selected-${i}-${opt}`}
                    style={{ marginVertical: 6 }}
                  >
                    <CustomButton
                      text={opt}
                      onPress={() => handleRemoveOption(opt, i)}
                      backgroundColor="#FFFFFF"
                      textColor="#000000"
                      borderColor="#E5E4E0"
                      borderWidth={2}
                      shadowColor="#E5E4E0"
                      shadowOpacity={1}
                      shadowOffset={{ width: 0, height: 12 }}
                      shadowRadius={3}
                      elevation={2}
                      borderRadius={12}
                      paddingVertical={12}
                      paddingHorizontal={18}
                      fontSize={20}
                      fontWeight="600"
                      disabled={isCorrect !== null}
                    />
                  </Animated.View>
                ))
              ) : (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "center",
                    alignItems: "center",
                    width: "100%",
                    gap: 16,
                  }}
                >
                  {Array(Array.isArray(correct) ? correct.length : 3).fill(0).map((_, i) => (
                    <View
                      key={`blank-${i}`}
                      style={{
                        width: 80,
                        height: 44,
                        backgroundColor: "rgba(255,255,255,0.1)",
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.3)",
                        borderStyle: "dashed",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ color: "rgba(255,255,255,0.3)", fontSize: 20 }}>
                        {i + 1}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Options area - display differently based on answer type */}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "flex-start",
              gap: 20,
              width: "100%",
              paddingHorizontal: 20,
              paddingBottom: 30,
            }}
          >
            {answerType === "mcq" ? (
              // Render MCQ options using CustomButton with free flow layout
              <>
                {options.length > 0 ? (
                  options.map((opt, i) => (
                    <Animated.View
                      key={`mcq-${i}-${opt}`}
                      style={{
                        transform: [{ scale: selected === opt ? anim : 1 }],
                      }}
                    >
                      <CustomButton
                        text={typeof opt === "string" ? opt : ""}
                        onPress={() => selected == null && handleSelect(opt)}
                        backgroundColor={
                          selected === opt
                            ? isCorrect == null
                              ? "#E5E4E0" // Selected but not evaluated
                              : isCorrect
                                ? "#22c55e" // Correct - green
                                : "#ef4444" // Incorrect - red
                            : "#FFFFFF" // Default white
                        }
                        textColor={
                          selected === opt && isCorrect !== null
                            ? "#FFFFFF" // White text on colored background
                            : "#000000" // Black text on white background
                        }
                        borderColor="#E5E4E0"
                        borderWidth={2}
                        shadowColor="#E5E4E0"
                        shadowOpacity={0.3}
                        shadowOffset={{ width: 0, height: 2 }}
                        shadowRadius={4}
                        elevation={3}
                        borderRadius={16}
                        paddingVertical={20}
                        paddingHorizontal={28}
                        fontSize={20}
                        fontWeight="600"
                        disabled={selected !== null && selected !== opt}
                      />
                    </Animated.View>
                  ))
                ) : (
                  <Text
                    style={{
                      color: "#64748b",
                      fontSize: 16,
                      fontStyle: "italic",
                    }}
                  >
                    Loading options...
                  </Text>
                )}
              </>
            ) : (
              // Render FITB options tray using CustomButton
              availableOptions.map((opt, i) => (
                <Animated.View
                  key={`available-${i}-${opt}`}
                  style={{ marginVertical: 6, transform: [{ scale: anim }] }}
                >
                  <CustomButton
                    text={opt}
                    onPress={() => handleSelect(opt)}
                    backgroundColor="#FFFFFF"
                    textColor="#000000"
                    borderColor="#E5E4E0"
                    borderWidth={2}
                    shadowColor="#E5E4E0"
                    shadowOpacity={0.3}
                    shadowOffset={{ width: 0, height: 2 }}
                    shadowRadius={3}
                    elevation={2}
                    borderRadius={12}
                    paddingVertical={12}
                    paddingHorizontal={18}
                    fontSize={20}
                    fontWeight="500"
                    disabled={isCorrect !== null}
                  />
                </Animated.View>
              ))
            )}
          </View>
        </View>
      </Animated.View>
  )
}
