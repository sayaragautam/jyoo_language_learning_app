import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';

interface StreakContextType {
  streak: number;
  lastCompleted: number | null;
  incrementStreak: () => void;
  resetStreak: () => void;
  setStreak: (value: number) => void;
}

const StreakContext = createContext<StreakContextType | undefined>(undefined);

const STREAK_KEY = '@jyoo_streak';
const LAST_COMPLETED_KEY = '@jyoo_streak_last_completed';

export const StreakProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [streak, setStreakState] = useState(1); // Default streak is 1
  const [lastCompleted, setLastCompleted] = useState<number | null>(null);

  // Load streak and last completed from storage
  useEffect(() => {
    (async () => {
      try {
        const streakValue = await AsyncStorage.getItem(STREAK_KEY);
        const lastCompletedValue = await AsyncStorage.getItem(LAST_COMPLETED_KEY);
        if (streakValue !== null) setStreakState(Number(streakValue));
        if (lastCompletedValue !== null) setLastCompleted(Number(lastCompletedValue));
      } catch {}
    })();
  }, []);

  // Check if streak should be reset on mount
  useEffect(() => {
    if (lastCompleted !== null) {
      const now = Date.now();
      if (now - lastCompleted > 24 * 60 * 60 * 1000) {
        setStreak(1); // Reset to 1 (not 0) if more than 24 hours have passed
      }
    }
  }, [lastCompleted]);

  const setStreak = (value: number) => {
    setStreakState(value);
    AsyncStorage.setItem(STREAK_KEY, String(value));
  };

  const incrementStreak = () => {
    const now = Date.now();

    // If this is the first completion ever
    if (lastCompleted === null) {
      setStreakState(1); // Default streak is 1
      AsyncStorage.setItem(STREAK_KEY, "1");
      AsyncStorage.setItem(LAST_COMPLETED_KEY, String(now));
      setLastCompleted(now);
      return;
    }

    // Check if more than 24 hours have passed since last completion
    if (now - lastCompleted > 24 * 60 * 60 * 1000) {
      // If too much time has passed, reset streak to 1
      setStreakState(1);
      AsyncStorage.setItem(STREAK_KEY, "1");
    } 
    // Check if at least 24 hours have passed since last completion
    else if (now - lastCompleted >= 24 * 60 * 60 * 1000) {
      // If enough time has passed, increment the streak
      setStreakState(prev => {
        const newStreak = prev + 1;
        AsyncStorage.setItem(STREAK_KEY, String(newStreak));
        return newStreak;
      });
    }
    // If less than 24 hours have passed, don't change the streak
    
    // Update the last completion time regardless
    AsyncStorage.setItem(LAST_COMPLETED_KEY, String(now));
    setLastCompleted(now);
  };

  const resetStreak = () => {
    setStreak(1); // Reset to 1 instead of 0
    setLastCompleted(null);
    AsyncStorage.setItem(LAST_COMPLETED_KEY, '');
  };

  return (
    <StreakContext.Provider value={{ streak, lastCompleted, incrementStreak, resetStreak, setStreak }}>
      {children}
    </StreakContext.Provider>
  );
};

export function useStreak() {
  const context = useContext(StreakContext);
  if (context === undefined) {
    throw new Error('useStreak must be used within a StreakProvider');
  }
  return context;
}
