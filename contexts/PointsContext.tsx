import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

interface PointsContextType {
  points: number;
  addPoints: (amount: number) => void;
  setPoints: (amount: number) => void;
}

const PointsContext = createContext<PointsContextType | undefined>(undefined);

const POINTS_KEY = '@jyoo_points';

export const PointsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [points, setPointsState] = useState(0);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const value = await AsyncStorage.getItem(POINTS_KEY);
        if (value !== null && isMounted) setPointsState(Number(value));
        const state = await api.progressState();
        if (isMounted) {
          setPointsState(state.points);
          await AsyncStorage.setItem(POINTS_KEY, String(state.points));
        }
      } catch (error) {
        if (__DEV__) console.warn('Using cached points:', error);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const setPoints = (amount: number) => {
    setPointsState(amount);
    AsyncStorage.setItem(POINTS_KEY, String(amount));
  };

  const addPoints = (amount: number) => {
    setPointsState(prev => {
      const newPoints = prev + amount;
      AsyncStorage.setItem(POINTS_KEY, String(newPoints));
      return newPoints;
    });
  };

  return (
    <PointsContext.Provider value={{ points, addPoints, setPoints }}>
      {children}
    </PointsContext.Provider>
  );
};

export const usePoints = () => {
  const ctx = useContext(PointsContext);
  if (!ctx) throw new Error('usePoints must be used within PointsProvider');
  return ctx;
};
