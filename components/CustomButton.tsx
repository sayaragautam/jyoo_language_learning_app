import React from 'react';
import { Animated, Image, ImageSourcePropType, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

interface CustomButtonProps {
  text: string;
  onPress: () => void;
  backgroundColor?: string;
  textColor?: string;
  shadowColor?: string;
  shadowOpacity?: number;
  shadowOffset?: { width: number; height: number };
  shadowRadius?: number;
  elevation?: number;
  borderWidth?: number;
  borderColor?: string;
  enableLayeredShadow?: boolean;
  shadowLayerColor?: string;
  shadowLayerOpacity?: number;
  shadowLayerOffset?: number;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
  fontFamily?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  borderRadius?: number;
  paddingHorizontal?: number;
  paddingVertical?: number;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: ImageSourcePropType;
  iconSize?: number;
}

export default function CustomButton({
  text,
  onPress,
  backgroundColor = '#007AFF',
  textColor = 'white',
  shadowColor = '#000',
  shadowOpacity = 0.25,
  shadowOffset = { width: 0, height: 3 },
  shadowRadius = 4,
  elevation = 5,
  borderWidth = 0,
  borderColor = 'transparent',
  enableLayeredShadow = false,
  shadowLayerColor,
  shadowLayerOpacity = 0.6,
  shadowLayerOffset = 3,
  fontSize = 18,
  fontWeight = '600',
  fontFamily,
  textAlign = 'center',
  borderRadius = 8,
  paddingHorizontal = 32,
  paddingVertical = 16,
  disabled = false,
  style,
  textStyle,
  icon,
  iconSize = 24,
}: CustomButtonProps) {
  const animatedValue = React.useRef(new Animated.Value(1)).current;

  // Set default shadow layer color to button background if not provided
  const effectiveShadowLayerColor = shadowLayerColor || backgroundColor;

  const buttonStyle = {
    backgroundColor,
    shadowColor,
    shadowOpacity: disabled ? 0.1 : shadowOpacity,
    shadowOffset,
    shadowRadius,
    elevation: disabled ? 2 : elevation,
    borderWidth,
    borderColor,
    borderRadius,
    paddingHorizontal,
    paddingVertical,
    alignItems: (textAlign === 'right' ? 'flex-end' : textAlign === 'left' ? 'flex-start' : 'center') as 'flex-start' | 'flex-end' | 'center',
    justifyContent: 'center' as 'center',
    opacity: 1, // Always fully opaque
  };

  const textStyleProps = {
    color: textColor,
    fontSize,
    fontWeight,
    fontFamily,
    textAlign,
    opacity: 1, // Always fully opaque
  };

  const handlePressIn = () => {
    Animated.spring(animatedValue, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(animatedValue, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const animatedStyle = {
    transform: [{ scale: animatedValue }],
  };

  if (enableLayeredShadow && !disabled) {
    return (
      <Animated.View style={[{ position: 'relative' }, style, animatedStyle]}>
        {/* Shadow layer */}
        <View
          style={[
            styles.shadowLayer,
            {
              backgroundColor: effectiveShadowLayerColor,
              borderRadius,
              paddingHorizontal,
              paddingVertical,
              position: 'absolute',
              top: shadowLayerOffset,
              left: 0,
              right: 0,
              opacity: shadowLayerOpacity,
              zIndex: 0,
              alignItems: (textAlign === 'right' ? 'flex-end' : textAlign === 'left' ? 'flex-start' : 'center') as 'flex-start' | 'flex-end' | 'center',
              justifyContent: 'center' as 'center',
            },
          ]}
        >
          <View style={styles.buttonContent}>
            {icon && (
              <Image 
                source={icon} 
                style={[styles.buttonIcon, { width: iconSize, height: iconSize }]} 
                resizeMode="contain"
              />
            )}
            <Text style={[styles.buttonText, textStyleProps, textStyle]}>
              {text}
            </Text>
          </View>
        </View>
        
        {/* Main button layer */}
        <Pressable
          style={[styles.button, buttonStyle, { position: 'relative', zIndex: 1 }]}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
        >
          <View style={styles.buttonContent}>
            {icon && (
              <Image 
                source={icon} 
                style={[styles.buttonIcon, { width: iconSize, height: iconSize }]} 
                resizeMode="contain"
              />
            )}
            <Text style={[styles.buttonText, textStyleProps, textStyle]}>
              {text}
            </Text>
          </View>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        style={[styles.button, buttonStyle]}
        onPress={disabled ? undefined : onPress}
        onPressIn={!disabled ? handlePressIn : undefined}
        onPressOut={!disabled ? handlePressOut : undefined}
        disabled={disabled}
      >
        <View style={styles.buttonContent}>
          {icon && (
            <Image 
              source={icon} 
              style={[styles.buttonIcon, { width: iconSize, height: iconSize }]} 
              resizeMode="contain"
            />
          )}
          <Text style={[styles.buttonText, textStyleProps, textStyle]}
            numberOfLines={0}
            ellipsizeMode="tail"
            // textBreakStrategy is Android only, but can help with word boundaries
            textBreakStrategy="highQuality"
          >
            {text}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    // alignItems and justifyContent are now handled dynamically
  },
  shadowLayer: {
    // alignItems and justifyContent are now handled dynamically
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonIcon: {
    // Icon size is set dynamically via props
  },
  buttonText: {
    // textAlign is now handled dynamically via props
  },
});
