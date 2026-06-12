import React, { createContext, ReactNode, useContext, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandColors, BrandFonts } from '../constants/Brand';

type ToastType = 'success' | 'error' | 'info';

type ToastContextValue = {
  show: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');
  const [type, setType] = useState<ToastType>('info');
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = (nextMessage: string, nextType: ToastType = 'info') => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(nextMessage);
    setType(nextType);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    }, 2600);
  };

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.toast,
          styles[type],
          {
            top: insets.top + 12,
            opacity,
            transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }],
          },
        ]}
      >
        <Text style={styles.text}>{message}</Text>
      </Animated.View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 9999,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  info: {
    backgroundColor: BrandColors.ink,
  },
  success: {
    backgroundColor: '#2f9e44',
  },
  error: {
    backgroundColor: BrandColors.coral,
  },
  text: {
    color: BrandColors.white,
    fontFamily: BrandFonts.nav,
    fontSize: 14,
    textAlign: 'center',
  },
});
