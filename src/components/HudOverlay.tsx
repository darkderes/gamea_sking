import { POWERUP_DURATIONS } from '../game/constants';
import { gyroController } from '../input/controls';
import { useGameStore } from '../store/useGameStore';

/** Staged first-run tutorial; veterans get a short reminder. */
function tutorialHint(
  distance: number,
  tutorialDone: boolean,
  isTouch: boolean,
  gyroActive: boolean
): string {
  if (isTouch) {
    if (tutorialDone) {
      return gyroActive
        ? 'Inclina el iPhone para girar · SALTO para saltar o hacer trucos'
        : '◀ ▶ Girar · ▲ Acelerar · ▼ Frenar · SALTO para saltar/trucos';
    }
    if (distance < 90) {
      return gyroActive
        ? '1/3 · Inclina el teléfono para pasar las puertas rojas y azules'
        : '1/3 · Usa ◀ ▶ para pasar las puertas rojas y azules y subir el combo';
    }
    if (distance < 180) return '2/3 · ▲ acelera · ▼ frena · recoge cristales y power-ups';
    return '3/3 · Pulsa SALTO en rampas y otra vez en el aire para hacer 360°';
  }
  if (tutorialDone) {
    return '← → Girar · ↑ Agacharse · ↓ Frenar · Espacio Saltar / Truco en el aire';
  }
  if (distance < 90) return '1/3 · Gira con ← → (o A D) y pasa por las puertas rojas y azules para subir el combo';
  if (distance < 180) return '2/3 · ↑ te agacha y acelera · ↓ frena · recoge los cristales';
  return '3/3 · Espacio salta troncos y rocas bajas · en una rampa, pulsa Espacio otra vez para un truco';
}

export function HudOverlay() {
  const phase = useGameStore((s) => s.phase);
  const score = useGameStore((s) => s.score);
  const bestScore = useGameStore((s) => s.bestScore);
  const distance = useGameStore((s) => s.distance);
  const speedKmh = useGameStore((s) => s.speedKmh);
  const combo = useGameStore((s) => s.combo);
  const coins = useGameStore((s) => s.coins);
  const zoneName = useGameStore((s) => s.zoneName);
  const hasShield = useGameStore((s) => s.hasShield);
  const activePowerUps = useGameStore((s) => s.activePowerUps);
  const toasts = useGameStore((s) => s.toasts);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const pauseGame = useGameStore((s) => s.pauseGame);
  const tutorialDone = useGameStore((s) => s.tutorialDone);
  const mode = useGameStore((s) => s.mode);
  const gyroEnabled = useGameStore((s) => s.gyroEnabled);
  const gyroStatus = useGameStore((s) => s.gyroStatus);

  if (phase !== 'playing' && phase !== 'paused') return null;

  const isTouch = gyroController.isTouchDevice();
  const gyroActive = gyroEnabled && gyroStatus === 'active';

  const powerUpEntries = [
    {
      key: 'turbo',
      label: 'Turbo',
      time: activePowerUps.turbo,
      max: POWERUP_DURATIONS.turbo,
      color: '#fb923c',
    },
    {
      key: 'magnet',
      label: 'Imán',
      time: activePowerUps.magnet,
      max: POWERUP_DURATIONS.magnet,
      color: '#e879f9',
    },
    {
      key: 'slowmo',
      label: 'Cámara Lenta',
      time: activePowerUps.slowmo,
      max: POWERUP_DURATIONS.slowmo,
      color: '#818cf8',
    },
  ].filter((p) => p.time > 0.05);

  return (
    <div className="hud-layer">
      <div className="hud-top">
        {/* Left: Score, distance, speed & zone */}
        <div className="glass-panel hud-stats">
          <div className="hud-score-row">
            <span className="hud-label">Puntos</span>
            <span className="hud-label">
              {mode === 'daily' ? '📅 Diario · ' : ''}Récord {Math.max(bestScore, score).toLocaleString()}
            </span>
          </div>
          <div className="hud-score-value">{score.toLocaleString()}</div>

          <div className="hud-substats">
            <div className="hud-metric">
              <span className="hud-label">Distancia</span>
              <span className="hud-metric-val">{distance} m</span>
            </div>
            <div className="hud-metric">
              <span className="hud-label">Velocidad</span>
              <span className="hud-metric-val">{speedKmh} km/h</span>
            </div>
            <div className="hud-metric">
              <span className="hud-label">Cristales</span>
              <span className="hud-metric-val" style={{ color: '#fde68a' }}>
                {coins}
              </span>
            </div>
          </div>

          <div className="zone-pill">⛰️ {zoneName}</div>
        </div>

        {/* Center: Combo badge + transient event toasts */}
        <div className="hud-center">
          {combo > 1 && (
            <div className="combo-badge" key={combo}>
              SLALOM x{combo}
            </div>
          )}
          <div className="toast-stack">
            {toasts.map((toast) => (
              <div key={toast.id} className={`toast-item toast-${toast.tone}`}>
                {toast.text}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Quick controls & active power-ups */}
        <div className="hud-right">
          <div className="hud-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleMute}
              title="Silenciar / activar audio (M)"
            >
              {muted ? '🔇 Silencio' : '🔊 Sonido'}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={pauseGame}
              title="Pausar (P / Esc)"
            >
              ⏸ Pausa
            </button>
          </div>

          <div className="powerups-list">
            {hasShield && (
              <div
                className="powerup-chip"
                style={{ borderColor: 'rgba(56, 189, 248, 0.65)' }}
              >
                <div className="powerup-chip-header" style={{ color: '#7dd3fc' }}>
                  <span>🛡 Escudo Alpino</span>
                  <span>LISTO</span>
                </div>
              </div>
            )}

            {powerUpEntries.map((p) => {
              const pct = Math.max(0, Math.min(100, (p.time / p.max) * 100));
              return (
                <div
                  key={p.key}
                  className="powerup-chip"
                  style={{ borderColor: `${p.color}88` }}
                >
                  <div className="powerup-chip-header" style={{ color: p.color }}>
                    <span>{p.label}</span>
                    <span>{p.time.toFixed(1)}s</span>
                  </div>
                  <div className="powerup-bar-track">
                    <div
                      className="powerup-bar-fill"
                      style={{ width: `${pct}%`, background: p.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle bottom control hint during initial 250m */}
      <div
        className="hud-bottom-hint"
        style={{ opacity: distance < 300 ? 0.92 : 0 }}
      >
        {tutorialHint(distance, tutorialDone, isTouch, gyroActive)}
      </div>
    </div>
  );
}
