import { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  ACHIEVEMENTS,
  SKINS,
  getDailyKey,
  getDailySeed,
  pickDailyMissions,
} from '../game/meta';
import { gyroController } from '../input/controls';
import { useGameStore } from '../store/useGameStore';
import { SettingsPanel } from './SettingsPanel';

type Tab = 'play' | 'shop' | 'missions' | 'records' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'play', label: '⛷️ Jugar' },
  { id: 'shop', label: '🛍 Tienda' },
  { id: 'missions', label: '🎯 Misiones' },
  { id: 'records', label: '🏆 Récords' },
  { id: 'settings', label: '⚙ Ajustes' },
];

export function MenuOverlay() {
  const phase = useGameStore((s) => s.phase);
  const bestScore = useGameStore((s) => s.bestScore);
  const dailyBest = useGameStore((s) => s.dailyBest);
  const wallet = useGameStore((s) => s.wallet);
  const ownedSkins = useGameStore((s) => s.ownedSkins);
  const selectedSkin = useGameStore((s) => s.selectedSkin);
  const topScores = useGameStore((s) => s.topScores);
  const completedMissions = useGameStore((s) => s.completedMissions);
  const unlockedAchievements = useGameStore((s) => s.unlockedAchievements);
  const startGame = useGameStore((s) => s.startGame);
  const buySkin = useGameStore((s) => s.buySkin);
  const selectSkin = useGameStore((s) => s.selectSkin);
  const gyroEnabled = useGameStore((s) => s.gyroEnabled);
  const gyroStatus = useGameStore((s) => s.gyroStatus);
  const setGyroEnabled = useGameStore((s) => s.setGyroEnabled);
  const setGyroStatus = useGameStore((s) => s.setGyroStatus);
  const [tab, setTab] = useState<Tab>('play');

  if (phase !== 'menu') return null;

  const gyroSupported = gyroController.isSupported();
  const isTouch = gyroController.isTouchDevice();

  const handleToggleGyro = async () => {
    if (gyroEnabled && gyroStatus === 'active') {
      setGyroEnabled(false);
      return;
    }
    // Must be called directly inside click gesture for iOS Safari
    const result = await gyroController.enableFromUserGesture();
    setGyroStatus(result);
    setGyroEnabled(result === 'active');
  };

  const handlePlay = async (mode: 'normal' | 'daily') => {
    soundEngine.resume();
    if (gyroEnabled && gyroSupported && gyroStatus !== 'active') {
      // Request iOS Motion & Orientation permission synchronously on this tap
      const result = await gyroController.enableFromUserGesture();
      setGyroStatus(result);
      if (result !== 'active') {
        setGyroEnabled(false);
      }
    }
    startGame(mode);
  };

  const dailyMissions = pickDailyMissions(getDailySeed());
  const dailyLabel = getDailyKey().replace(/(\d{4})(\d{2})(\d{2})/, '$3/$2/$1');

  return (
    <div className="overlay-backdrop">
      <div className="modal-card menu-card">
        <span className="game-eyebrow">Endless Slalom 3D</span>
        <h1 className="game-title">ALPINE CARVER 3D</h1>

        <div className="menu-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`menu-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="menu-body">
          {tab === 'play' && (
            <>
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
                  <span>Agacharse (más vel.) / Frenar</span>
                </div>
                <div className="control-item">
                  <span className="kbd">Espacio</span>
                  <span>Saltar y hacer 360° / Backflip (encadena trucos)</span>
                </div>
                <div className="control-item">
                  <span className="kbd">P / Esc</span>
                  <span className="kbd">M</span>
                  <span>Pausa / Silenciar</span>
                </div>
                <div className="control-item">
                  <span className="kbd">Táctil</span>
                  <span className="kbd">📱 Giro</span>
                  <span>Inclina el teléfono o usa botones en pantalla</span>
                </div>
              </div>
              {isTouch && gyroSupported && (
                <button
                  type="button"
                  className={`gyro-pill-btn ${gyroEnabled ? 'active' : ''}`}
                  onClick={() => void handleToggleGyro()}
                >
                  {gyroStatus === 'denied'
                    ? '📱 Giroscopio bloqueado en Safari (usando botones)'
                    : gyroEnabled
                      ? '📱 Giroscopio: ACTIVADO (inclina para girar)'
                      : '📱 Giroscopio: DESACTIVADO (toca para activar)'}
                </button>
              )}
              <div className="powerup-legend">
                <div className="legend-chip" style={{ color: '#7dd3fc' }}>🛡 Escudo</div>
                <div className="legend-chip" style={{ color: '#f0abfc' }}>🧲 Imán</div>
                <div className="legend-chip" style={{ color: '#a5b4fc' }}>⏱ Slow-Mo</div>
                <div className="legend-chip" style={{ color: '#fdba74' }}>🔥 Turbo</div>
              </div>
            </>
          )}

          {tab === 'shop' && (
            <>
              <div className="record-pill">💎 {wallet.toLocaleString()} cristales</div>
              <div className="skin-grid">
                {SKINS.map((skin) => {
                  const owned = ownedSkins.includes(skin.id);
                  const selected = selectedSkin === skin.id;
                  return (
                    <div key={skin.id} className={`skin-card ${selected ? 'selected' : ''}`}>
                      <div className="skin-swatch">
                        <span style={{ background: skin.jacket }} />
                        <span style={{ background: skin.skis }} />
                        <span style={{ background: skin.accent }} />
                      </div>
                      <strong>{skin.name}</strong>
                      {owned ? (
                        <button
                          type="button"
                          className="secondary-btn skin-btn"
                          disabled={selected}
                          onClick={() => selectSkin(skin.id)}
                        >
                          {selected ? 'Equipado' : 'Equipar'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="primary-btn skin-btn"
                          disabled={wallet < skin.price}
                          onClick={() => buySkin(skin.id)}
                        >
                          💎 {skin.price}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="menu-note">Los cristales que recoges en cada bajada se acumulan aquí.</p>
            </>
          )}

          {tab === 'missions' && (
            <>
              <h3 className="menu-h3">Misiones diarias · {dailyLabel}</h3>
              <ul className="mission-list">
                {dailyMissions.map((m) => {
                  const done = completedMissions.includes(m.id);
                  return (
                    <li key={m.id} className={done ? 'done' : ''}>
                      <span>{done ? '✅' : '⬜'} {m.label}</span>
                      <span>💎 {m.reward}</span>
                    </li>
                  );
                })}
              </ul>
              <h3 className="menu-h3">Logros</h3>
              <ul className="mission-list">
                {ACHIEVEMENTS.map((a) => {
                  const done = unlockedAchievements.includes(a.id);
                  return (
                    <li key={a.id} className={done ? 'done' : ''}>
                      <span>{done ? '🏅' : '🔒'} {a.label}</span>
                      <span>💎 {a.reward}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {tab === 'records' && (
            <>
              {topScores.length === 0 ? (
                <p className="game-subtitle">Aún no hay descensos. ¡Sé el primero!</p>
              ) : (
                <ol className="score-list">
                  {topScores.map((e, i) => (
                    <li key={`${e.date}-${e.score}-${i}`}>
                      <span>#{i + 1}</span>
                      <strong>{e.score.toLocaleString()} pts</strong>
                      <span>{e.distance} m</span>
                      <span>{e.mode === 'daily' ? '📅 Diario' : 'Libre'} · {e.date}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}

          {tab === 'settings' && <SettingsPanel />}
        </div>

        <div className="btn-row">
          <button type="button" className="primary-btn" onClick={() => void handlePlay('normal')}>
            ⛷️ Comenzar Descenso
          </button>
          <button type="button" className="secondary-btn" onClick={() => void handlePlay('daily')}>
            📅 Reto Diario{dailyBest > 0 ? ` (${dailyBest.toLocaleString()})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
