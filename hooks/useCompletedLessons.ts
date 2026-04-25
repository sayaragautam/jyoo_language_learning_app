import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "completed_lessons";

export function useCompletedLessons() {
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);

  // Load completed lessons from storage
  const loadCompletedLessons = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        setCompletedLessons(data);
      }
    } catch (error) {
      console.error("Failed to load completed lessons:", error);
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
      console.error("Failed to mark lesson as completed:", error);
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
