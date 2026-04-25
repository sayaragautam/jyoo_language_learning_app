import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useLives } from '../hooks/useLives';

interface LivesContextType {
  displayLives: number;
  updateDisplayLives: (newValue: number) => void;
  resetDisplayLives: () => void;
}

const LivesContext = createContext<LivesContextType | undefined>(undefined);

export function LivesProvider({ children }: { children: ReactNode }) {
  const { lives } = useLives();
  const [displayLives, setDisplayLives] = useState<number>(lives);

  // Keep display lives in sync with actual lives
  useEffect(() => {
    setDisplayLives(lives);
  }, [lives]);

  const updateDisplayLives = (newValue: number) => {
    // Immediately update the display value
    setDisplayLives(newValue);
  };

  const resetDisplayLives = () => {
    setDisplayLives(lives);
  };

  return (
    <LivesContext.Provider value={{ displayLives, updateDisplayLives, resetDisplayLives }}>
      {children}
    </LivesContext.Provider>
  );
}

export function useDisplayLives() {
  const context = useContext(LivesContext);
  if (context === undefined) {
    throw new Error('useDisplayLives must be used within a LivesProvider');
  }
  return context;
}
