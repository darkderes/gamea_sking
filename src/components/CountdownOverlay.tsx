import { useGameStore } from '../store/useGameStore';

export function CountdownOverlay() {
  const phase = useGameStore((s) => s.phase);
  const countdown = useGameStore((s) => s.countdown);

  if (phase !== 'playing' || countdown <= 0) return null;

  return (
    <div className="countdown-layer" aria-live="assertive">
      <div className="countdown-number" key={countdown}>
        {countdown}
      </div>
    </div>
  );
}
