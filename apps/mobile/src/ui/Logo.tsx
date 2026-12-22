import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/** The OnPlot icon: a pin standing on a plot. Same drawing as the launcher icon. */
export function Logo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect width={64} height={64} rx={15} fill="#123C40" />
      <Path d="M32 33L53 44L32 55L11 44Z" fill="#C9480C" stroke="#C9480C" strokeWidth={6} strokeLinejoin="round" />
      <Path d="M32 29L53 40L32 51L11 40Z" fill="#FF6A1F" stroke="#FF6A1F" strokeWidth={6} strokeLinejoin="round" />
      <Path d="M25 41a7 3.5 0 1 0 14 0a7 3.5 0 1 0-14 0Z" fill="#C9480C" />
      <Path d="M32 41C26 33 20 28 20 20a12 12 0 0 1 24 0C44 28 38 33 32 41Z" fill="#FFFFFF" />
      <Path d="M27.2 20a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0-9.6 0Z" fill="#123C40" />
    </Svg>
  );
}
