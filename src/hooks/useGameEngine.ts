import { useEffect, useRef } from 'react';
import { DesiFrontierEngine } from '../game/engine/DesiFrontierEngine';

export function useGameEngine() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DesiFrontierEngine | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new DesiFrontierEngine(el);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return { mountRef, engineRef };
}
