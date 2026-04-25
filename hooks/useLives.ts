import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";

const MAX_LIVES = 5;
const REFILL_INTERVAL = 2 * 60 * 1000; // 2 minutes in ms
const STORAGE_KEY = "lives_data";

type LivesData = {
  lives: number;
  lastRefill: number; // timestamp in ms
};

export function useLives() {
  const [lives, setLives] = useState<number>(MAX_LIVES);
  const [nextRefill, setNextRefill] = useState<number | null>(null);
  const [lastRefill, setLastRefill] = useState<number>(Date.now());
  const lastRefillRef = useRef(lastRefill);
  const lastChangeRef = useRef(0); // Track when we last made a change
  useEffect(() => { lastRefillRef.current = lastRefill; }, [lastRefill]);
  // Load lives from storage and handle refills
  const loadLives = useCallback(async () => {
    // Don't override recent changes (within 2 seconds)
    if (Date.now() - lastChangeRef.current < 2000) {
      return;
    }
    
    const now = Date.now();
    let data: LivesData = { lives: MAX_LIVES, lastRefill: now };
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (stored) {
      data = JSON.parse(stored);
      if (data.lives < MAX_LIVES) {
        const elapsed = now - data.lastRefill;
        const refills = Math.floor(elapsed / REFILL_INTERVAL);
        if (refills > 0) {
          data.lives = Math.min(MAX_LIVES, data.lives + refills);
          data.lastRefill =
            data.lives === MAX_LIVES
              ? now
              : data.lastRefill + refills * REFILL_INTERVAL;
        }
      }
    }
    setLives(data.lives);
    setLastRefill(data.lastRefill);
    setNextRefill(data.lives < MAX_LIVES ? data.lastRefill + REFILL_INTERVAL : null);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, []);

  // Only run loadLives on mount and every 10s
  useEffect(() => {
    loadLives();
    const interval = setInterval(loadLives, 10000);
    return () => clearInterval(interval);
  }, [loadLives]);  // Expose a sync update for immediate UI feedback
  const spendLifeSync = () => {
    lastChangeRef.current = Date.now(); // Mark that we made a change
    
    let newLives = 0;
    setLives((prev) => {
      if (prev <= 0) return prev;
      newLives = prev - 1;
      return newLives;
    });
    
    // Handle AsyncStorage in a separate effect-like manner
    setTimeout(() => {
      const now = Date.now();
      const data: LivesData = { 
        lives: newLives, 
        lastRefill: newLives === MAX_LIVES ? now : lastRefillRef.current 
      };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      
      if (newLives < MAX_LIVES) {
        setNextRefill(lastRefillRef.current + REFILL_INTERVAL);
      } else {
        setNextRefill(null);
      }
    }, 0);
  };

  const giveMaxLives = async () => {
    const now = Date.now();
    const data: LivesData = { lives: MAX_LIVES, lastRefill: now };
    setLives(MAX_LIVES);
    setLastRefill(now);
    setNextRefill(null);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  };

  const spendLife = async () => {
    if (lives > 0) {
      const now = Date.now();
      const data: LivesData = {
        lives: lives - 1,
        lastRefill: lives === MAX_LIVES ? now : lastRefill,
      };
      setLives(data.lives);
      setNextRefill(data.lastRefill + REFILL_INTERVAL);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  };

  return { lives, spendLife, spendLifeSync, nextRefill, giveMaxLives };
}

// This file only exports hooks and does not need a default export.
// If you see this warning, ensure you are not treating this file as a route/page in your router config.
// No default export is needed here.
