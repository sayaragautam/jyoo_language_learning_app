import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';

import { api, CompleteOnboardingPayload, JyooUser, getStoredToken, setStoredToken } from '../lib/api';

type AuthContextType = {
  user: JyooUser | null;
  isLoading: boolean;
  signInWithOtp: (phoneNumber: string, otp: string) => Promise<JyooUser>;
  signInWithPassword: (phoneNumber: string, password: string) => Promise<JyooUser>;
  registerWithPassword: (phoneNumber: string, password: string) => Promise<JyooUser>;
  createPassword: (password: string) => Promise<JyooUser>;
  completeRemoteOnboarding: (payload: CompleteOnboardingPayload) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<JyooUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getStoredToken();
        if (token) {
          const response = await api.me();
          setUser(response.user);
        }
      } catch {
        await setStoredToken(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const signInWithOtp = async (phoneNumber: string, otp: string) => {
    const response = await api.verifyOtp(phoneNumber, otp);
    await setStoredToken(response.token);
    setUser(response.user);
    return response.user;
  };

  const signInWithPassword = async (phoneNumber: string, password: string) => {
    const response = await api.loginWithPassword(phoneNumber, password);
    await setStoredToken(response.token);
    setUser(response.user);
    return response.user;
  };

  const registerWithPassword = async (phoneNumber: string, password: string) => {
    const response = await api.registerWithPassword(phoneNumber, password);
    await setStoredToken(response.token);
    setUser(response.user);
    return response.user;
  };

  const createPassword = async (password: string) => {
    const response = await api.setPassword(password);
    await setStoredToken(response.token);
    setUser(response.user);
    return response.user;
  };

  const completeRemoteOnboarding = async (payload: CompleteOnboardingPayload) => {
    const response = await api.completeOnboarding(payload);
    setUser(response.user);
  };

  const signOut = async () => {
    try {
      await api.logout();
    } finally {
      await setStoredToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signInWithOtp, signInWithPassword, registerWithPassword, createPassword, completeRemoteOnboarding, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
