import { useGameStore } from '../store/useGameStore';
import { SettingsPanel } from './SettingsPanel';

export function PauseOverlay() {
  const phase = useGameStore((s) => s.phase);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const startGame = useGameStore((s) => s.startGame);
  const returnToMenu = useGameStore((s) => s.returnToMenu);

  if (phase !== 'paused') return null;

  return (
    <div className="overlay-backdrop">
      <div className="modal-card" style={{ width: 'min(420px, 92vw)' }}>
        <span className="game-eyebrow">Pausa</span>
        <h2 className="game-title" style={{ fontSize: '34px' }}>
          DESCENSO PAUSADO
        </h2>
        <p className="game-subtitle">
          Toma aire en la montaña y vuelve a la pista cuando estés listo.
        </p>

        <SettingsPanel />

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={resumeGame}>
            ▶ Reanudar
          </button>
          <button type="button" className="secondary-btn" onClick={() => startGame()}>
            ↻ Reiniciar
          </button>
          <button type="button" className="secondary-btn" onClick={returnToMenu}>
            Menú
          </button>
        </div>
      </div>
    </div>
  );
}
