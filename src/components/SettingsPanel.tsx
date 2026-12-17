import { gyroController } from '../input/controls';
import { useGameStore } from '../store/useGameStore';

export function SettingsPanel() {
  const muted = useGameStore((s) => s.muted);
  const volume = useGameStore((s) => s.volume);
  const reduceFx = useGameStore((s) => s.reduceFx);
  const gyroEnabled = useGameStore((s) => s.gyroEnabled);
  const gyroStatus = useGameStore((s) => s.gyroStatus);
  const gyroSensitivity = useGameStore((s) => s.gyroSensitivity);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setVolume = useGameStore((s) => s.setVolume);
  const toggleReduceFx = useGameStore((s) => s.toggleReduceFx);
  const setGyroEnabled = useGameStore((s) => s.setGyroEnabled);
  const setGyroStatus = useGameStore((s) => s.setGyroStatus);
  const setGyroSensitivity = useGameStore((s) => s.setGyroSensitivity);

  const gyroSupported = gyroController.isSupported();

  const handleGyroCheckbox = async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      return;
    }
    const status = await gyroController.enableFromUserGesture();
    setGyroStatus(status);
    setGyroEnabled(status === 'active');
  };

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
      {gyroSupported && (
        <>
          <label className="setting-row">
            <span>
              Control por giroscopio (móvil)
              {gyroStatus === 'denied' && (
                <small style={{ display: 'block', color: '#fca5a5' }}>
                  Permiso denegado en iOS (reinicia la pestaña para volver a permitirlo)
                </small>
              )}
            </span>
            <input
              type="checkbox"
              checked={gyroEnabled}
              onChange={() => void handleGyroCheckbox()}
            />
          </label>
          <label className="setting-row">
            <span>Sensibilidad giroscopio</span>
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.1}
              value={gyroSensitivity}
              onChange={(e) => setGyroSensitivity(Number(e.target.value))}
              aria-label="Sensibilidad giroscopio"
            />
            <span className="setting-val">{Math.round(gyroSensitivity * 100)}%</span>
          </label>
        </>
      )}
    </div>
  );
}
