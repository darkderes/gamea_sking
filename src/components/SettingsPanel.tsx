import { useGameStore } from '../store/useGameStore';

export function SettingsPanel() {
  const muted = useGameStore((s) => s.muted);
  const volume = useGameStore((s) => s.volume);
  const reduceFx = useGameStore((s) => s.reduceFx);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setVolume = useGameStore((s) => s.setVolume);
  const toggleReduceFx = useGameStore((s) => s.toggleReduceFx);

  return (
    <div className="settings-panel">
      <label className="setting-row">
        <span>Volumen</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          aria-label="Volumen"
        />
        <span className="setting-val">{Math.round(volume * 100)}%</span>
      </label>
      <label className="setting-row">
        <span>Silenciar (M)</span>
        <input type="checkbox" checked={muted} onChange={toggleMute} />
      </label>
      <label className="setting-row">
        <span>Reducir efectos (sin sacudida de cámara)</span>
        <input type="checkbox" checked={reduceFx} onChange={toggleReduceFx} />
      </label>
    </div>
  );
}
