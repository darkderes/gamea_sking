import { useEffect } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameOverOverlay } from './components/GameOverOverlay';
import { HudOverlay } from './components/HudOverlay';
import { MenuOverlay } from './components/MenuOverlay';
import { CountdownOverlay } from './components/CountdownOverlay';
import { PauseOverlay } from './components/PauseOverlay';
import { TouchControls } from './components/TouchControls';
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
        // Let focused buttons / sliders handle their own activation
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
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

    // Auto-pause when the tab/window loses focus
    const autoPause = () => useGameStore.getState().pauseGame();
    const handleVisibility = () => {
      if (document.hidden) autoPause();
    };

    const syncViewport = () => {
      const vv = window.visualViewport;
      const vw = Math.round(vv?.width ?? window.innerWidth);
      const vh = Math.round(vv?.height ?? window.innerHeight);
      document.documentElement.style.setProperty('--vw', `${vw}px`);
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };
    syncViewport();

    const uninstallAudioUnlock = soundEngine.installAutoUnlock();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    window.addEventListener('keydown', handleGlobalKeys);
    window.addEventListener('blur', autoPause);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      uninstallAudioUnlock();
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      window.removeEventListener('keydown', handleGlobalKeys);
      window.removeEventListener('blur', autoPause);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <main className="app-root">
      <SkiScene />
      <HudOverlay />
      <MenuOverlay />
      <CountdownOverlay />
      <TouchControls />
      <PauseOverlay />
      <GameOverOverlay />
    </main>
  );
}
