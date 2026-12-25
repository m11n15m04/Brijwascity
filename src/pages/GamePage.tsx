import React, { useEffect } from 'react';
import { GameViewport } from '../components/GameViewport';
import { useGameEngine } from '../hooks/useGameEngine';
import { useGameStore } from '../store/gameStore';
import { DialogueOverlay } from '../ui/hud/DialogueOverlay';
import { GameplayHud } from '../ui/hud/GameplayHud';
import { ShopModal } from '../ui/inventory/ShopModal';
import { CreditsModal } from '../ui/menus/CreditsModal';
import { MainMenu } from '../ui/menus/MainMenu';
import { PauseMenu } from '../ui/menus/PauseMenu';
import { SettingsModal } from '../ui/menus/SettingsModal';
import { FullMapModal } from '../ui/minimap/FullMapModal';

export const GamePage: React.FC = () => {
  const { mountRef, engineRef } = useGameEngine();
  const checkSavedGame = useGameStore((s) => s.checkSavedGame);
  const startNewGame = useGameStore((s) => s.startNewGame);

  useEffect(() => {
    void checkSavedGame();
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startNewGame();
    } else {
      document.body.dataset.state = 'title';
    }
  }, [checkSavedGame, startNewGame]);

  return (
    <main className="relative h-full w-full overflow-hidden">
      <GameViewport mountRef={mountRef} />
      <MainMenu />
      <GameplayHud engineRef={engineRef} />
      <DialogueOverlay />
      <ShopModal />
      <FullMapModal />
      <PauseMenu />
      <SettingsModal />
      <CreditsModal />
    </main>
  );
};
