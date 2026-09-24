import React from 'react';
import { generateIdenticonColors } from '../utils/hashUtils';

interface IdenticonProps {
  hash: string;
  size?: number;
}

export const IdenticonView: React.FC<IdenticonProps> = ({ hash, size = 64 }) => {
  const colors = generateIdenticonColors(hash || '0000000000000000');

  return (
    <div
      style={{
        width: size,
        height: size,
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gridTemplateRows: 'repeat(5, 1fr)',
        borderRadius: '8px',
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.15)',
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
      }}
      title={`Visual Fingerprint for Hash: ${hash}`}
    >
      {colors.map((color, idx) => (
        <div
          key={idx}
          style={{
            backgroundColor: color,
            width: '100%',
            height: '100%',
            transition: 'background-color 0.2s ease',
          }}
        />
      ))}
    </div>
  );
};
