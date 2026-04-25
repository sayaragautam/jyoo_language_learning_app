import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';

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
    (async () => {
      try {
        const value = await AsyncStorage.getItem(POINTS_KEY);
        if (value !== null) setPointsState(Number(value));
      } catch {}
    })();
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
