import React, { memo, useCallback } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';

interface ProvincePolygonProps {
  id: string;
  pathD: string;
  fill: string;
  isSelected: boolean;
  isHovered?: boolean;
  cameraScale: SharedValue<number>;
  onSelect: (provinceId: string) => void;
}

const ProvincePolygonBase: React.FC<ProvincePolygonProps> = ({
  id,
  pathD,
  fill,
  isSelected,
  isHovered = false,
  onSelect,
}) => {
  const handlePress = useCallback(() => {
    onSelect(id);
  }, [id, onSelect]);

  return (
    <Path
      d={pathD}
      fill={isSelected ? '#fde047' : fill}
      fillOpacity={isSelected ? 0.92 : isHovered ? 0.88 : 0.82}
      stroke={isSelected ? '#ffffff' : '#1e293b'}
      strokeWidth={isSelected ? 2.4 : isHovered ? 1.8 : 1.0}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
      onPress={handlePress}
    />
  );
};

export const ProvincePolygon = memo(
  ProvincePolygonBase,
  (prev, next) =>
    prev.fill === next.fill &&
    prev.isSelected === next.isSelected &&
    prev.isHovered === next.isHovered &&
    prev.pathD === next.pathD
);
