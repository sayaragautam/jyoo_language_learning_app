import Ionicons from '@expo/vector-icons/Ionicons';
import { DotLottie } from '@lottiefiles/dotlottie-react-native';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, UIManager, View, type ViewStyle } from 'react-native';

import { BrandColors } from '../constants/Brand';

type RewardLottieSource = string | number | { uri: string };

type RewardLottieProps = {
  source: RewardLottieSource;
  style?: ViewStyle;
  autoplay?: boolean;
  loop?: boolean;
  speed?: number;
  fallbackIcon: keyof typeof Ionicons.glyphMap;
  fallbackColor?: string;
  fallbackBackgroundColor?: string;
  fallbackSize?: number;
};

function canRenderDotLottie() {
  return Platform.OS === 'web' || UIManager.getViewManagerConfig?.('DotlottieReactNativeView') != null;
}

export function RewardLottie({
  source,
  style,
  autoplay = true,
  loop = true,
  speed = 1,
  fallbackIcon,
  fallbackColor = BrandColors.ink,
  fallbackBackgroundColor = BrandColors.yellow,
  fallbackSize = 48,
}: RewardLottieProps) {
  const [hasLoadError, setHasLoadError] = useState(false);
  const isPlayerAvailable = useMemo(canRenderDotLottie, []);

  return (
    <View style={[styles.frame, style]} pointerEvents="none">
      {isPlayerAvailable && !hasLoadError ? (
        <DotLottie
          source={source}
          autoplay={autoplay}
          loop={loop}
          speed={speed}
          style={styles.animation}
          onLoadError={() => setHasLoadError(true)}
        />
      ) : (
        <View style={[styles.fallback, { backgroundColor: fallbackBackgroundColor }]}>
          <Ionicons name={fallbackIcon} size={fallbackSize} color={fallbackColor} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  animation: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    width: '70%',
    height: '70%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
