import React from 'react';
import { Image, ImageSourcePropType, View, ViewStyle } from 'react-native';
import { SvgProps } from 'react-native-svg';

import JyooPlusLogoImport from '../assets/images/jyooplus.svg';

type SvgImport = React.FC<SvgProps> | ImageSourcePropType | { default?: React.FC<SvgProps> | ImageSourcePropType };

function resolveLogo(logoImport: SvgImport) {
  return typeof logoImport === 'object' && logoImport && 'default' in logoImport ? logoImport.default : logoImport;
}

export function JyooLogo({
  width = 120,
  height = 30,
  style,
}: {
  width?: number;
  height?: number;
  style?: ViewStyle;
}) {
  const resolvedLogo = resolveLogo(JyooPlusLogoImport as SvgImport);

  return (
    <View style={[{ width, height, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      {typeof resolvedLogo === 'function' ? (
        React.createElement(resolvedLogo, { width, height })
      ) : (
        <Image source={resolvedLogo as ImageSourcePropType} style={{ width, height }} resizeMode="contain" />
      )}
    </View>
  );
}
