import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";

import { api, ProgressState } from "../lib/api";

const STORAGE_KEY = "lives_data";
const DEFAULT_MAX_LIVES = 5;

type LivesCache = {
  lives: number;
  maxLives: number;
  nextRefill: number | null;
  refillSeconds: number;
};

function toCache(state: ProgressState): LivesCache {
  return {
    lives: state.lives,
    maxLives: state.max_lives,
    nextRefill: state.next_life_refill_at ? new Date(state.next_life_refill_at).getTime() : null,
    refillSeconds: state.life_refill_seconds,
  };
}

export function useLives() {
  const [lives, setLives] = useState(DEFAULT_MAX_LIVES);
  const [maxLives, setMaxLives] = useState(DEFAULT_MAX_LIVES);
  const [nextRefill, setNextRefill] = useState<number | null>(null);
  const [refillSeconds, setRefillSeconds] = useState(4 * 60 * 60);
  const recentOptimisticChange = useRef(0);

  const applyCache = useCallback((cache: LivesCache) => {
    setLives(cache.lives);
    setMaxLives(cache.maxLives);
    setNextRefill(cache.nextRefill);
    setRefillSeconds(cache.refillSeconds);
  }, []);

  const refreshLives = useCallback(async () => {
    if (Date.now() - recentOptimisticChange.current < 1200) return;
    try {
      const cached = await AsyncStorage.getItem(STORAGE_KEY);
      if (cached) applyCache(JSON.parse(cached));
      const state = await api.progressState();
      const nextCache = toCache(state);
      applyCache(nextCache);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextCache));
    } catch (error) {
      if (__DEV__) console.warn("Using cached hearts:", error);
    }
  }, [applyCache]);

  useEffect(() => {
    refreshLives();
    const interval = setInterval(refreshLives, 30000);
    return () => clearInterval(interval);
  }, [refreshLives]);

  const spendLifeSync = useCallback(() => {
    recentOptimisticChange.current = Date.now();
    setLives((current) => Math.max(0, current - 1));
    api
      .spendLife()
      .then(async (state) => {
        const nextCache = toCache(state);
        applyCache(nextCache);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextCache));
      })
      .catch((error) => {
        if (__DEV__) console.warn("Could not spend heart on server:", error);
        refreshLives();
      });
  }, [applyCache, refreshLives]);

  return { lives, maxLives, refillSeconds, nextRefill, spendLifeSync, refreshLives };
}
