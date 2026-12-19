import React from 'react';
import { getBallClass, getBallColorClass, getBallColorLabel } from '../engine/settlement';

interface Ball3DProps {
  num: number;
  size?: 'hero' | 'modal' | 'hist';
  matched?: boolean;
  showColorLabel?: boolean;
}

export const Ball3D: React.FC<Ball3DProps> = ({
  num,
  size = 'hero',
  matched = false,
  showColorLabel = false,
}) => {
  const safeNum = Number.isInteger(num) && num >= 0 && num <= 9 ? num : 0;
  const sizeClass =
    size === 'hero' ? 'ball-hero' : size === 'modal' ? 'ball-modal' : 'ball-hist';
  const colorClass = getBallClass(safeNum);
  const labelText = getBallColorLabel(safeNum);
  const labelColorClass = getBallColorClass(safeNum);

  const ballNode = (
    <div className="ball-match-wrap">
      <div
        className={`${sizeClass} ball-3d ${colorClass} ${matched ? 'ball-match-ring' : ''}`}
        aria-label={`Ball ${safeNum} (${labelText})`}
      >
        <span>{safeNum}</span>
      </div>
      {matched && (
        <span className="ball-match-star" title="Exact number hit">
          ★
        </span>
      )}
    </div>
  );

  if (!showColorLabel) {
    return ballNode;
  }

  return (
    <div className="ball-num-col">
      {ballNode}
      <span className={`ball-num-clr ${labelColorClass}`}>{labelText}</span>
    </div>
  );
};
