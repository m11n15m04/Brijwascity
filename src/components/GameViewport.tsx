import React from 'react';

interface GameViewportProps {
  mountRef: React.RefObject<HTMLDivElement | null>;
}

export const GameViewport: React.FC<GameViewportProps> = ({ mountRef }) => {
  return (
    <div
      ref={mountRef}
      data-testid="game-canvas-container"
      className="fixed inset-0 z-0 h-full w-full overflow-hidden bg-[#120e0a]"
    />
  );
};
