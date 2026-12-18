import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import { SLOPE_ANGLE_RAD } from '../game/constants';
import { getDailySeed } from '../game/meta';
import { SkiSimulation } from '../game/simulation';
import { gamepadStartPressed, pollGamepad, resetTouchInput, touchInput } from '../input/inputBus';
import { gyroController, liveControls } from '../input/controls';
import type { GameEvent, InputState } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { SkierMesh } from './SkierMesh';
import { SlopeTerrain } from './SlopeTerrain';
import { SnowEffects } from './SnowEffects';
import { WorldEntities } from './WorldEntities';

const POWERUP_LABELS = {
  shield: 'ESCUDO ALPINO',
  magnet: 'IMÁN DE CRISTALES',
  slowmo: 'CÁMARA LENTA',
  turbo: 'TURBO IMPARABLE',
} as const;

function GameWorldController({ lowQuality }: { lowQuality: boolean }) {
  const phase = useGameStore((s) => s.phase);
  const runId = useGameStore((s) => s.runId);
  const muted = useGameStore((s) => s.muted);
  const volume = useGameStore((s) => s.volume);
  const gyroSensitivity = useGameStore((s) => s.gyroSensitivity);

  const simRef = useRef<SkiSimulation>(new SkiSimulation());
  const hudTimerRef = useRef(0);
  const countdownRef = useRef(0);
  const prevStartRef = useRef(false);
  const mergedInputRef = useRef<InputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    jumpPressed: false,
  });
  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    jumpPressed: false,
  });

  const { camera, size } = useThree();
  const camPos = useRef(new THREE.Vector3(0, 6.2, 11.2));
  const camTarget = useRef(new THREE.Vector3(0, 0.8, -14));

  // Keep audio mute synced
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    soundEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    gyroController.setSensitivity(gyroSensitivity);
  }, [gyroSensitivity]);

  // Reset simulation whenever a new run starts
  useEffect(() => {
    if (runId > 0) {
      const daily = useGameStore.getState().mode === 'daily';
      // Daily mode: same slope for everybody on the same day
      simRef.current.reset(daily ? getDailySeed() : undefined, true);
      hudTimerRef.current = 0;
      countdownRef.current = 0;
      inputRef.current.jumpPressed = false;
      resetTouchInput();
      if (gyroController.isEnabled()) {
        gyroController.recalibrate();
      }
      soundEngine.resume();
    }
  }, [runId]);

  // Keyboard bindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') inputRef.current.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') inputRef.current.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') inputRef.current.up = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') inputRef.current.down = true;
      if (e.code === 'Space') {
        if (!e.repeat && useGameStore.getState().phase === 'playing') {
          inputRef.current.jumpPressed = true;
        }
        inputRef.current.jumpHeld = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') inputRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') inputRef.current.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') inputRef.current.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') inputRef.current.down = false;
      if (e.code === 'Space') {
        inputRef.current.jumpHeld = false;
      }
    };

    const handleBlur = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.up = false;
      inputRef.current.down = false;
      inputRef.current.jumpHeld = false;
      inputRef.current.jumpPressed = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const dispatchEvents = (events: GameEvent[]) => {
    const store = useGameStore.getState();
    for (const ev of events) {
      switch (ev.type) {
        case 'gate_pass':
          soundEngine.playGatePass(ev.combo);
          store.pushToast(`SLALOM x${ev.combo}! +${ev.points}`, 'green');
          break;
        case 'gate_streak':
          soundEngine.playTrickComplete();
          store.pushToast(`RACHA x${ev.streak}! +${ev.points}`, 'gold');
          break;
        case 'gate_miss':
          soundEngine.playGateMiss();
          store.pushToast('COMBO PERDIDO', 'red');
          break;
        case 'coin':
          soundEngine.playCoin();
          break;
        case 'jump':
          soundEngine.playJump(ev.fromRamp);
          if (ev.fromRamp) {
            store.pushToast('¡GRAN SALTO! PULSA ESPACIO', 'cyan');
          }
          break;
        case 'trick_complete':
          soundEngine.playTrickComplete();
          store.pushToast(
            `${ev.trick === 'backflip' ? 'BACKFLIP' : '360° SPIN'} +${ev.points}!`,
            'gold'
          );
          break;
        case 'trick_fail':
          soundEngine.playGateMiss();
          store.pushToast('ATERRIZAJE FORZADO', 'red');
          break;
        case 'landing_clean':
          soundEngine.playLanding(ev.boosted);
          if (ev.boosted) {
            store.pushToast('¡BOOST DE ATERRIZAJE!', 'gold');
          }
          break;
        case 'obstacle_hop':
          soundEngine.playCoin();
          store.pushToast(`¡SALTO LIMPIO! +${ev.points}`, 'cyan');
          break;
        case 'powerup':
          soundEngine.playPowerUp(ev.kind);
          store.pushToast(POWERUP_LABELS[ev.kind], 'gold');
          break;
        case 'shield_break':
          soundEngine.playShieldBreak();
          store.pushToast('¡ESCUDO SALVADOR!', 'cyan');
          break;
        case 'turbo_smash':
          soundEngine.playTurboSmash();
          break;
        case 'zone_change':
          soundEngine.playTrickComplete();
          store.pushToast(`ZONA: ${ev.zoneName.toUpperCase()}`, 'cyan');
          break;
        case 'crash':
          soundEngine.playCrash();
          store.finishRun(simRef.current.getHudSnapshot());
          break;
      }
    }
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const sim = simRef.current;
    const t = state.clock.elapsedTime;

    // Gamepad Start button: play / pause / resume
    const startDown = gamepadStartPressed();
    if (startDown && !prevStartRef.current) {
      const store = useGameStore.getState();
      if (store.phase === 'menu' || store.phase === 'gameover') {
        soundEngine.resume();
        store.startGame();
      } else if (store.phase === 'playing') store.pauseGame();
      else if (store.phase === 'paused') store.resumeGame();
    }
    prevStartRef.current = startDown;

    if (phase === 'menu') {
      // Gentle scenic alpine glide in background
      sim.distance += 14 * dt;
      sim.elapsedTime += dt;
      sim.skier.x = Math.sin(t * 0.65) * 4.5;
      sim.skier.y = 0;
      sim.skier.carveAngle = Math.cos(t * 0.65) * 0.45;
      sim.skier.forwardSpeed = 18;
      soundEngine.updateAmbience(false, 0, 0, 0, false);

      // Adapt FOV & framing cleanly for both portrait phones and ultra-wide landscape phones (e.g. iPhone 13 844x390)
      const aspect = size.width / Math.max(1, size.height);
      const portraitFactor = Math.max(0, Math.min(1, (1 - aspect) / 0.55));
      const wideFactor = Math.max(0, Math.min(1, (aspect - 1.75) / 0.55));
      const persp = camera as THREE.PerspectiveCamera;
      const menuFov = 58 + portraitFactor * 22 - wideFactor * 5;
      if (Math.abs(persp.fov - menuFov) > 0.1) {
        persp.fov += (menuFov - persp.fov) * Math.min(1, dt * 6);
        persp.updateProjectionMatrix();
      }

      // Scenic orbiting camera
      const targetCamX = sim.skier.x * 0.7 + Math.sin(t * 0.35) * 2.5;
      camPos.current.lerp(
        new THREE.Vector3(
          targetCamX,
          5.8 + portraitFactor * 1.4 - wideFactor * 0.35,
          10.4 + portraitFactor * 2.4 + wideFactor * 0.6
        ),
        Math.min(1, dt * 3)
      );
      camera.position.copy(camPos.current);
      camTarget.current.lerp(
        new THREE.Vector3(sim.skier.x * 0.5, -1.3, -18),
        Math.min(1, dt * 3)
      );
      camera.lookAt(camTarget.current);
      return;
    }

    if (phase === 'paused' || phase === 'gameover') {
      countdownRef.current = 0;
      soundEngine.updateAmbience(false, 0, 0, 0, false);
      return;
    }

    // 3-2-1 countdown: world is frozen while it runs
    const store = useGameStore.getState();
    let counting = false;
    if (store.countdown > 0) {
      counting = true;
      if (countdownRef.current <= 0) countdownRef.current = store.countdown;
      countdownRef.current -= dt;
      if (countdownRef.current <= 0) {
        countdownRef.current = 0;
        store.setCountdown(0);
        if (gyroController.isEnabled()) {
          gyroController.recalibrate();
        }
      } else {
        store.setCountdown(Math.ceil(countdownRef.current));
      }
      inputRef.current.jumpPressed = false;
      touchInput.jumpPressed = false;
      soundEngine.updateAmbience(false, 0, 0, 0, false);
    }

    if (!counting) {
      // Merge keyboard + on-screen touch controls + gamepad + gyroscope analog steering
      const kb = inputRef.current;
      const pad = pollGamepad();
      const merged = mergedInputRef.current;
      merged.left = kb.left || touchInput.left || pad.left;
      merged.right = kb.right || touchInput.right || pad.right;
      merged.up = kb.up || touchInput.up || pad.up;
      merged.down = kb.down || touchInput.down || pad.down;
      merged.jumpHeld = kb.jumpHeld || touchInput.jumpHeld || pad.jumpHeld;
      merged.jumpPressed = kb.jumpPressed || touchInput.jumpPressed || pad.jumpPressed;
      merged.steerAxis =
        store.gyroEnabled && store.gyroStatus === 'active'
          ? liveControls.gyroSteer
          : 0;
      kb.jumpPressed = false;
      touchInput.jumpPressed = false;

      // Active gameplay step
      const events = sim.step(dt, merged);

      if (events.length > 0) {
        dispatchEvents(events);
        if (!sim.crashed) {
          useGameStore.getState().syncHud(sim.getHudSnapshot());
        }
      }

      // Update snow/wind procedural ambience
      soundEngine.updateAmbience(
        !sim.crashed,
        sim.skier.forwardSpeed,
        Math.abs(sim.skier.carveAngle),
        sim.skier.brakeFactor,
        sim.skier.isAirborne
      );

      // Throttled HUD updates (~15 Hz)
      hudTimerRef.current += dt;
      if (hudTimerRef.current >= 0.065 && !sim.crashed) {
        hudTimerRef.current = 0;
        useGameStore.getState().syncHud(sim.getHudSnapshot());
      }
    }

    // Dynamic chase camera adapted to portrait & ultra-wide landscape mobile screens
    const aspect = size.width / Math.max(1, size.height);
    const portraitFactor = Math.max(0, Math.min(1, (1 - aspect) / 0.55));
    const wideFactor = Math.max(0, Math.min(1, (aspect - 1.75) / 0.55));
    const persp = camera as THREE.PerspectiveCamera;
    const speedRatio = Math.max(0, Math.min(1.4, (sim.skier.forwardSpeed - 22) / 30));
    const targetFov =
      58 +
      portraitFactor * 22 -
      wideFactor * 5 +
      speedRatio * 12 +
      (sim.activePowerUps.turbo > 0 ? 7 : 0);
    persp.fov += (targetFov - persp.fov) * Math.min(1, dt * 5);
    persp.updateProjectionMatrix();

    const shakeAmp = store.reduceFx ? 0 : sim.cameraShake * 0.38;
    const shakeX = shakeAmp > 0 ? (Math.random() - 0.5) * shakeAmp : 0;
    const shakeY = shakeAmp > 0 ? (Math.random() - 0.5) * shakeAmp : 0;

    const desiredCamPos = new THREE.Vector3(
      sim.skier.x * 0.78 + sim.skier.carveAngle * 1.15 + shakeX,
      5.5 + portraitFactor * 1.45 - wideFactor * 0.35 + sim.skier.y * 0.58 + shakeY,
      10.4 + portraitFactor * 2.5 + wideFactor * 0.7 + speedRatio * 0.8
    );
    camPos.current.lerp(desiredCamPos, Math.min(1, dt * 8));
    camera.position.copy(camPos.current);

    const desiredLook = new THREE.Vector3(
      sim.skier.x * 0.86 + sim.skier.carveAngle * 2.2,
      sim.skier.y * 0.32 - 2.5 - portraitFactor * 0.75 + wideFactor * 0.45,
      -18
    );
    camTarget.current.lerp(desiredLook, Math.min(1, dt * 10));
    camera.lookAt(camTarget.current);
    camera.rotation.z += -sim.skier.carveAngle * 0.045;
  });

  return (
    <>
      {/* Crisp Sunny Alpine Sky & Atmospheric Fog */}
      <color attach="background" args={['#8ac6f5']} />
      <fog attach="fog" args={['#cde6fc', 68, 205]} />

      {/* Warm Sunlight + Cool Sky/Snow Bounce */}
      <hemisphereLight args={['#dff2ff', '#7da8d6', 1.15]} />
      <directionalLight
        position={[32, 46, 22]}
        intensity={1.95}
        color="#fff6e0"
        castShadow={!lowQuality}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={5}
        shadow-camera-far={160}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-bias={-0.0005}
      />

      {/* Tilted Downhill World Container */}
      <group rotation={[-SLOPE_ANGLE_RAD, 0, 0]}>
        <SlopeTerrain simRef={simRef} />
        <SkierMesh simRef={simRef} />
        <WorldEntities simRef={simRef} />
        <SnowEffects simRef={simRef} />
      </group>
    </>
  );
}

export function SkiScene() {
  // Adaptive quality: drop resolution & shadows when FPS stays low
  const [lowQuality, setLowQuality] = useState(false);
  return (
    <div className="canvas-layer">
      <Canvas
        shadows
        dpr={lowQuality ? 1 : [1, 2]}
        resize={{ offsetSize: true }}
        camera={{ fov: 56, near: 0.2, far: 350, position: [0, 6, 11] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <PerformanceMonitor
          onDecline={() => setLowQuality(true)}
          onIncline={() => setLowQuality(false)}
        />
        <GameWorldController lowQuality={lowQuality} />
      </Canvas>
    </div>
  );
}
