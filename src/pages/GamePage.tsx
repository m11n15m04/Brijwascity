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
import { MissionJournal } from '../ui/missions/MissionJournal';
import { ActivityOverlay } from '../ui/activities/ActivityOverlay';
import { VehicleShowroomModal } from '../ui/inventory/VehicleShowroomModal';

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
    (window as unknown as Record<string, unknown>).__DESI_GAME__ = {
      getEngine: () => engineRef.current,
      getStore: () => useGameStore.getState(),
    };
    return () => {
      delete (window as unknown as Record<string, unknown>).__DESI_GAME__;
    };
  }, [checkSavedGame, startNewGame, engineRef]);

  return (
    <main className="relative h-full w-full overflow-hidden">
      <GameViewport mountRef={mountRef} />
      <MainMenu />
      <GameplayHud engineRef={engineRef} />
      <DialogueOverlay />
      <ShopModal />
      <VehicleShowroomModal />
      <FullMapModal />
      <MissionJournal />
      <ActivityOverlay />
      <PauseMenu />
      <SettingsModal />
      <CreditsModal />
    </main>
  );
};
