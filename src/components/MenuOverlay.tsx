import { soundEngine } from '../audio/soundEngine';
import { useGameStore } from '../store/useGameStore';

export function MenuOverlay() {
  const phase = useGameStore((s) => s.phase);
  const bestScore = useGameStore((s) => s.bestScore);
  const muted = useGameStore((s) => s.muted);
  const startGame = useGameStore((s) => s.startGame);
  const toggleMute = useGameStore((s) => s.toggleMute);

  if (phase !== 'menu') return null;

  const handlePlay = () => {
    soundEngine.resume();
    startGame();
  };

  return (
    <div className="overlay-backdrop">
      <div className="modal-card">
        <span className="game-eyebrow">Endless Slalom 3D</span>
        <h1 className="game-title">ALPINE CARVER 3D</h1>
        <p className="game-subtitle">
          Desciende a toda velocidad, encadena puertas de slalom para multiplicar
          tu puntuación, despega en rampas con trucos aéreos y esquiva pinos,
          rocas y cabañas.
        </p>

        {bestScore > 0 && (
          <div className="record-pill">
            🏆 Récord Actual: {bestScore.toLocaleString()} pts
          </div>
        )}

        <div className="controls-grid">
          <div className="control-item">
            <span className="kbd">A / D</span>
            <span className="kbd">← / →</span>
            <span>Girar (Carving)</span>
          </div>
          <div className="control-item">
            <span className="kbd">W / ↑</span>
            <span className="kbd">S / ↓</span>
            <span>Acelerar / Frenar</span>
          </div>
          <div className="control-item">
            <span className="kbd">Espacio</span>
            <span>Saltar troncos y hacer 360° / Backflip</span>
          </div>
          <div className="control-item">
            <span className="kbd">P / Esc</span>
            <span className="kbd">M</span>
            <span>Pausa / Silenciar audio</span>
          </div>
        </div>

        <div className="powerup-legend">
          <div className="legend-chip" style={{ color: '#7dd3fc' }}>
            <span>🛡</span>
            <span>Escudo</span>
          </div>
          <div className="legend-chip" style={{ color: '#f0abfc' }}>
            <span>🧲</span>
            <span>Imán</span>
          </div>
          <div className="legend-chip" style={{ color: '#a5b4fc' }}>
            <span>⏱</span>
            <span>Slow-Mo</span>
          </div>
          <div className="legend-chip" style={{ color: '#fdba74' }}>
            <span>🔥</span>
            <span>Turbo</span>
          </div>
        </div>

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={handlePlay}>
            ⛷️ Comenzar Descenso
          </button>
          <button type="button" className="secondary-btn" onClick={toggleMute}>
            {muted ? '🔇 Audio Off' : '🔊 Audio On'}
          </button>
        </div>
      </div>
    </div>
  );
}
