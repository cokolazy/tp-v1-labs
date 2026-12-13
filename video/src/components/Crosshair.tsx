import React from 'react';
import { COLORS } from '../theme';

interface CrosshairProps {
  size?: number;
  color?: string;
  rotationDeg?: number;
  style?: React.CSSProperties;
}

/**
 * Precision Swiss "+" intersection marker matching TP-V1 LABS design system.
 */
export const Crosshair: React.FC<CrosshairProps> = ({
  size = 15,
  color = COLORS.metadata,
  rotationDeg = 0,
  style,
}) => {
  const half = Math.floor(size / 2);
  return (
    <div
      style={{
        position: 'absolute',
        width: size,
        height: size,
        pointerEvents: 'none',
        transform: `rotate(${rotationDeg}deg)`,
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: half,
          top: 0,
          width: 1,
          height: size,
          backgroundColor: color,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: half,
          left: 0,
          width: size,
          height: 1,
          backgroundColor: color,
        }}
      />
    </div>
  );
};
