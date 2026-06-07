import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

const STORAGE_KEY = "completed_lessons";

export function useCompletedLessons() {
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);

  const loadCompletedLessons = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        if (Array.isArray(data)) setCompletedLessons(data.map(String));
      }
      const state = await api.progressState();
      const remoteLessons = state.completed_lessons.map(String);
      setCompletedLessons(remoteLessons);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(remoteLessons));
    } catch (error) {
      if (__DEV__) console.warn("Using cached completed lessons:", error);
    }
  }, []);

  // Save a lesson as completed
  const markLessonCompleted = useCallback(async (lessonId: string) => {
    try {
      if (!completedLessons.includes(lessonId)) {
        const updatedLessons = [...completedLessons, lessonId];
        setCompletedLessons(updatedLessons);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedLessons));
      }
    } catch (error) {
      if (__DEV__) console.warn("Failed to cache completed lesson:", error);
    }
  }, [completedLessons]);

  // Check if a lesson is completed
  const isLessonCompleted = useCallback((lessonId: string) => {
    return completedLessons.includes(lessonId);
  }, [completedLessons]);

  // Load data on mount
  useEffect(() => {
    loadCompletedLessons();
  }, [loadCompletedLessons]);

  return {
    completedLessons,
    markLessonCompleted,
    isLessonCompleted
  };
}
