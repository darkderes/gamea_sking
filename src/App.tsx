import { useEffect } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameOverOverlay } from './components/GameOverOverlay';
import { HudOverlay } from './components/HudOverlay';
import { MenuOverlay } from './components/MenuOverlay';
import { PauseOverlay } from './components/PauseOverlay';
import { SkiScene } from './scene/SkiScene';
import { useGameStore } from './store/useGameStore';

export default function App() {
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const store = useGameStore.getState();

      if (e.code === 'KeyM') {
        store.toggleMute();
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (store.phase === 'playing') {
          store.pauseGame();
        } else if (store.phase === 'paused') {
          store.resumeGame();
        }
        return;
      }

      if (e.code === 'Enter' || e.code === 'Space') {
        if (store.phase === 'menu' || store.phase === 'gameover') {
          e.preventDefault();
          soundEngine.resume();
          store.startGame();
        }
        return;
      }

      if (e.code === 'KeyR' && store.phase === 'gameover') {
        soundEngine.resume();
        store.startGame();
      }
    };

    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, []);

  return (
    <main className="app-root">
      <SkiScene />
      <HudOverlay />
      <MenuOverlay />
      <PauseOverlay />
      <GameOverOverlay />
    </main>
  );
}
