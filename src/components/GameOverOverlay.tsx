import { soundEngine } from '../audio/soundEngine';
import { useGameStore } from '../store/useGameStore';

export function GameOverOverlay() {
  const phase = useGameStore((s) => s.phase);
  const score = useGameStore((s) => s.score);
  const bestScore = useGameStore((s) => s.bestScore);
  const isNewRecord = useGameStore((s) => s.isNewRecord);
  const distance = useGameStore((s) => s.distance);
  const gatesPassed = useGameStore((s) => s.gatesPassed);
  const maxCombo = useGameStore((s) => s.maxCombo);
  const tricksLanded = useGameStore((s) => s.tricksLanded);
  const coins = useGameStore((s) => s.coins);
  const topSpeedKmh = useGameStore((s) => s.topSpeedKmh);
  const startGame = useGameStore((s) => s.startGame);
  const mode = useGameStore((s) => s.mode);
  const dailyBest = useGameStore((s) => s.dailyBest);
  const wallet = useGameStore((s) => s.wallet);
  const rewards = useGameStore((s) => s.lastRewards);
  const returnToMenu = useGameStore((s) => s.returnToMenu);

  if (phase !== 'gameover') return null;

  const handleRestart = () => {
    soundEngine.resume();
    startGame();
  };


  return (
    <div className="overlay-backdrop">
      <div className="modal-card">
        {isNewRecord ? (
          <span className="new-record-banner">🏆 ¡Nuevo Récord Personal!</span>
        ) : (
          <span className="game-eyebrow">Fin del Descenso</span>
        )}

        <h2 className="game-title" style={{ fontSize: '38px' }}>
          {score.toLocaleString()} PTS
        </h2>

        <div className="record-pill">
          {mode === 'daily'
            ? `📅 Mejor del día: ${dailyBest.toLocaleString()} pts`
            : `Mejor marca: ${bestScore.toLocaleString()} pts`}
        </div>

        {rewards && (
          <div className="rewards-box">
            <div>💎 +{rewards.crystals} cristales (total {wallet.toLocaleString()})</div>
            {rewards.missions.map((m) => (
              <div key={m.id}>✅ Misión: {m.label} (+{m.reward})</div>
            ))}
            {rewards.achievements.map((a) => (
              <div key={a.id}>🏅 Logro: {a.label} (+{a.reward})</div>
            ))}
          </div>
        )}

        <div className="summary-grid">
          <div className="summary-box">
            <span className="hud-label">Distancia</span>
            <span className="summary-box-val">{distance} m</span>
          </div>
          <div className="summary-box">
            <span className="hud-label">Puertas Slalom</span>
            <span className="summary-box-val" style={{ color: '#86efac' }}>
              {gatesPassed}
            </span>
          </div>
          <div className="summary-box">
            <span className="hud-label">Combo Máx.</span>
            <span className="summary-box-val" style={{ color: '#fda4af' }}>
              x{maxCombo}
            </span>
          </div>
          <div className="summary-box">
            <span className="hud-label">Trucos</span>
            <span className="summary-box-val" style={{ color: '#7dd3fc' }}>
              {tricksLanded}
            </span>
          </div>
          <div className="summary-box">
            <span className="hud-label">Cristales</span>
            <span className="summary-box-val" style={{ color: '#fde68a' }}>
              {coins}
            </span>
          </div>
          <div className="summary-box">
            <span className="hud-label">Vel. Máxima</span>
            <span className="summary-box-val">{topSpeedKmh} km/h</span>
          </div>
        </div>

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={handleRestart}>
            ↻ Reintentar (Espacio)
          </button>
          <button type="button" className="secondary-btn" onClick={returnToMenu}>
            Menú Principal
          </button>
        </div>
      </div>
    </div>
  );
}
