import React from 'react';
import { Image, ImageSourcePropType, View, ViewStyle } from 'react-native';
import { SvgProps } from 'react-native-svg';

import Crying from '../assets/images/crying.svg';
import Cute from '../assets/images/cute.svg';
import Delighted from '../assets/images/delighted.svg';
import Dogged from '../assets/images/dogged.svg';
import Excited from '../assets/images/excited.svg';
import Joy from '../assets/images/joy.svg';
import Neutral from '../assets/images/neutral.svg';
import WeirdedOut from '../assets/images/weirdedout.svg';

export type JyooMood = 'crying' | 'cute' | 'delighted' | 'dogged' | 'excited' | 'joy' | 'neutral' | 'weirded';

type SvgImport = React.FC<SvgProps> | ImageSourcePropType | { default?: React.FC<SvgProps> | ImageSourcePropType };

const moodMap: Record<JyooMood, SvgImport> = {
  crying: Crying,
  cute: Cute,
  delighted: Delighted,
  dogged: Dogged,
  excited: Excited,
  joy: Joy,
  neutral: Neutral,
  weirded: WeirdedOut,
};

export function JyooMascot({
  mood = 'cute',
  size = 132,
  style,
}: {
  mood?: JyooMood;
  size?: number;
  style?: ViewStyle;
}) {
  const mascotImport = moodMap[mood];
  const resolvedMascot =
    typeof mascotImport === 'object' && mascotImport && 'default' in mascotImport
      ? mascotImport.default
      : mascotImport;

  return (
    <View style={[{ width: size, height: size * 1.26, alignItems: 'center', justifyContent: 'center' }, style]}>
      {typeof resolvedMascot === 'function' ? (
        React.createElement(resolvedMascot, { width: size, height: size * 1.26 })
      ) : (
        <Image source={resolvedMascot as ImageSourcePropType} style={{ width: size, height: size * 1.26 }} resizeMode="contain" />
      )}
    </View>
  );
}
