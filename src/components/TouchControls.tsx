import { useEffect, useState } from 'react';
import { touchInput } from '../input/inputBus';
import { useGameStore } from '../store/useGameStore';

type Key = 'left' | 'right' | 'up' | 'down' | 'jump';

function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    const check = () =>
      setIsTouch(
        window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window
      );
    check();
    // A touch on a hybrid laptop should also reveal the controls
    const onTouch = () => setIsTouch(true);
    window.addEventListener('touchstart', onTouch, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', onTouch);
  }, []);
  return isTouch;
}

function press(key: Key) {
  if (key === 'jump') {
    touchInput.jumpHeld = true;
    touchInput.jumpPressed = true;
  } else {
    touchInput[key] = true;
  }
}

function release(key: Key) {
  if (key === 'jump') touchInput.jumpHeld = false;
  else touchInput[key] = false;
}

function PadButton({ k, label, className }: { k: Key; label: string; className?: string }) {
  return (
    <button
      type="button"
      className={`touch-btn ${className ?? ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
        press(k);
      }}
      onPointerUp={() => release(k)}
      onPointerCancel={() => release(k)}
      onLostPointerCapture={() => release(k)}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={label}
    >
      {label}
    </button>
  );
}

export function TouchControls() {
  const phase = useGameStore((s) => s.phase);
  const isTouch = useIsTouchDevice();

  if (!isTouch || phase !== 'playing') return null;

  return (
    <div className="touch-layer">
      <div className="touch-cluster touch-left">
        <PadButton k="left" label="◀" />
        <PadButton k="right" label="▶" />
      </div>
      <div className="touch-cluster touch-right">
        <PadButton k="down" label="Freno" className="touch-small" />
        <PadButton k="up" label="Tuck ▲" className="touch-small" />
        <PadButton k="jump" label="SALTO" className="touch-jump" />
      </div>
    </div>
  );
}
