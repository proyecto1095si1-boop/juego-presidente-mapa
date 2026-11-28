import React, { memo, useCallback } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';

interface CountryPolygonProps {
  id: string;
  pathD: string;
  fill: string;
  isDimmed: boolean;
  isFocused: boolean;
  cameraScale: SharedValue<number>;
  onPressCountry: (countryId: string) => void;
}

const CountryPolygonBase: React.FC<CountryPolygonProps> = ({
  id,
  pathD,
  fill,
  isDimmed,
  isFocused,
  onPressCountry,
}) => {
  const handlePress = useCallback(() => {
    onPressCountry(id);
  }, [id, onPressCountry]);

  return (
    <Path
      d={pathD}
      fill={fill}
      fillOpacity={isDimmed ? 0.35 : 0.88}
      stroke={isFocused ? '#fef08a' : '#4a3b26'}
      strokeWidth={isFocused ? 2.0 : 0.8}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
      onPress={handlePress}
    />
  );
};

export const CountryPolygon = memo(
  CountryPolygonBase,
  (prev, next) =>
    prev.fill === next.fill &&
    prev.isDimmed === next.isDimmed &&
    prev.isFocused === next.isFocused &&
    prev.pathD === next.pathD
);
