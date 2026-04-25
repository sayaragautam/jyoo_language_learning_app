import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';

interface OnboardingContextType {
  completed: boolean;
  setCompleted: (completed: boolean) => void;
  loading: boolean;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export const OnboardingProvider = ({ children }: { children: ReactNode }) => {
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);


  useEffect(() => {
    // Use AsyncStorage for React Native
    const fetchCompleted = async () => {
      try {
        const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
        const value = await AsyncStorage.getItem('@jyoo_onboarding_completed');
        setCompleted(value === 'true');
      } catch (e) {
        setCompleted(false);
      }
      setLoading(false);
    };
    fetchCompleted();
  }, []);

  const setAndPersistCompleted = async (value: boolean) => {
    setCompleted(value);
    try {
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      if (value) {
        await AsyncStorage.setItem('@jyoo_onboarding_completed', 'true');
      } else {
        await AsyncStorage.removeItem('@jyoo_onboarding_completed');
      }
    } catch (e) {
      // ignore
    }
  };

  return (
    <OnboardingContext.Provider value={{ completed, setCompleted: setAndPersistCompleted, loading }}>
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboardingContext = () => {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboardingContext must be used within an OnboardingProvider');
  }
  return context;
};
