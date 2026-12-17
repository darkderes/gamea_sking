import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getSkin } from '../game/meta';
import type { SkiSimulation } from '../game/simulation';
import { useGameStore } from '../store/useGameStore';

interface SkierMeshProps {
  simRef: React.MutableRefObject<SkiSimulation>;
}

export function SkierMesh({ simRef }: SkierMeshProps) {
  const skin = getSkin(useGameStore((s) => s.selectedSkin));
  const rootRef = useRef<THREE.Group>(null);
  const trickPivotRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const scarfRef = useRef<THREE.Mesh>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const magnetRingRef = useRef<THREE.Mesh>(null);
  const turboAuraRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const sim = simRef.current;
    const skier = sim.skier;
    const t = state.clock.elapsedTime;

    if (!rootRef.current || !trickPivotRef.current || !bodyRef.current) return;

    rootRef.current.position.set(skier.x, skier.y, 0);

    // Blink briefly when invulnerable after shield break
    if (skier.invulnerableTimer > 0) {
      rootRef.current.visible = Math.floor(t * 18) % 2 === 0;
    } else {
      rootRef.current.visible = true;
    }

    // Carving yaw & edge roll
    const carve = skier.carveAngle;
    const targetYaw = -carve * 0.36;
    const targetRoll = -carve * 0.42;
    const airPitch = skier.isAirborne ? Math.max(-0.35, Math.min(0.45, skier.vy * 0.028)) : 0;

    let spinY = 0;
    let flipX = 0;
    if (skier.trickType === 'spin360') {
      spinY = skier.trickProgress * Math.PI * 2;
    } else if (skier.trickType === 'backflip') {
      flipX = skier.trickProgress * Math.PI * 2;
    }

    // Stumble wobble
    const stumbleRoll =
      skier.stumbleTimer > 0 ? Math.sin(t * 28) * 0.25 * skier.stumbleTimer : 0;

    trickPivotRef.current.rotation.set(
      airPitch + flipX,
      targetYaw + spinY,
      targetRoll + stumbleRoll
    );

    // Aerodynamic tuck crouch & braking posture
    const crouch = skier.tuckFactor * 0.24 + skier.brakeFactor * 0.14;
    const subtleBob = skier.isAirborne ? 0 : Math.sin(t * 14) * 0.025;
    bodyRef.current.position.y = 0.2 - crouch + subtleBob;
    bodyRef.current.rotation.x = -0.18 - skier.tuckFactor * 0.38 + skier.brakeFactor * 0.22;

    // Flowing alpine scarf
    if (scarfRef.current) {
      scarfRef.current.rotation.y = Math.sin(t * 14) * 0.28 + carve * 0.4;
      scarfRef.current.rotation.x = 0.22 + Math.cos(t * 11) * 0.12;
    }

    // Active power-up auras
    if (shieldRef.current) {
      shieldRef.current.visible = skier.hasShield;
      if (skier.hasShield) {
        shieldRef.current.rotation.y = t * 1.1;
        shieldRef.current.rotation.x = t * 0.5;
        const pulse = 1 + Math.sin(t * 5) * 0.04;
        shieldRef.current.scale.setScalar(pulse);
      }
    }

    if (magnetRingRef.current) {
      const magnetActive = sim.activePowerUps.magnet > 0;
      magnetRingRef.current.visible = magnetActive;
      if (magnetActive) {
        magnetRingRef.current.rotation.z = t * 3.5;
        const pulse = 1 + Math.sin(t * 8) * 0.09;
        magnetRingRef.current.scale.set(pulse, pulse, 1);
      }
    }

    if (turboAuraRef.current) {
      const turboActive = sim.activePowerUps.turbo > 0 || skier.landingBoostTimer > 0;
      turboAuraRef.current.visible = turboActive;
      if (turboActive) {
        const s = 0.92 + Math.sin(t * 24) * 0.14;
        turboAuraRef.current.scale.set(s, s, 1 + Math.sin(t * 18) * 0.25);
      }
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={trickPivotRef}>
        {/* Twin Racing Skis */}
        <group position={[0, 0.04, 0]}>
          {[-0.24, 0.24].map((xPos, i) => (
            <group key={i} position={[xPos, 0, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.14, 0.05, 1.95]} />
                <meshStandardMaterial color={skin.skis} flatShading roughness={0.35} />
              </mesh>
              {/* Curved front tip */}
              <mesh position={[0, 0.06, -1.04]} rotation={[0.48, 0, 0]} castShadow>
                <boxGeometry args={[0.13, 0.045, 0.26]} />
                <meshStandardMaterial color={skin.accent} flatShading roughness={0.35} />
              </mesh>
              {/* Ski boot */}
              <mesh position={[0, 0.14, 0.05]} castShadow>
                <boxGeometry args={[0.16, 0.22, 0.34]} />
                <meshStandardMaterial color="#1e293b" flatShading roughness={0.5} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Articulated Skier Body */}
        <group ref={bodyRef} position={[0, 0.2, 0]}>
          {/* Legs (snow pants) */}
          <mesh position={[-0.19, 0.36, 0.04]} rotation={[-0.18, 0, 0.06]} castShadow>
            <boxGeometry args={[0.2, 0.56, 0.22]} />
            <meshStandardMaterial color="#1e3a5f" flatShading roughness={0.7} />
          </mesh>
          <mesh position={[0.19, 0.36, 0.04]} rotation={[-0.18, 0, -0.06]} castShadow>
            <boxGeometry args={[0.2, 0.56, 0.22]} />
            <meshStandardMaterial color="#1e3a5f" flatShading roughness={0.7} />
          </mesh>

          {/* Torso (Alpine Red Jacket with crisp white chevron stripe) */}
          <mesh position={[0, 0.88, -0.02]} castShadow>
            <boxGeometry args={[0.56, 0.66, 0.34]} />
            <meshStandardMaterial color={skin.jacket} flatShading roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.9, -0.02]}>
            <boxGeometry args={[0.58, 0.14, 0.36]} />
            <meshStandardMaterial color="#f8fafc" flatShading roughness={0.6} />
          </mesh>

          {/* Compact Alpine Backpack */}
          <mesh position={[0, 0.9, 0.22]} castShadow>
            <boxGeometry args={[0.38, 0.46, 0.18]} />
            <meshStandardMaterial color="#0f172a" flatShading roughness={0.65} />
          </mesh>

          {/* Arms + Ski Poles */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.38, 0.96, -0.02]}>
              <mesh rotation={[0.45, 0, side * -0.25]} castShadow>
                <boxGeometry args={[0.16, 0.48, 0.16]} />
                <meshStandardMaterial color={skin.jacket} flatShading roughness={0.55} />
              </mesh>
              {/* Ski pole trailing aerodynamically */}
              <mesh
                position={[side * 0.08, -0.18, 0.44]}
                rotation={[1.15, 0, side * 0.12]}
                castShadow
              >
                <cylinderGeometry args={[0.022, 0.018, 1.35, 5]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
              </mesh>
            </group>
          ))}

          {/* Head + Helmet + Reflective Ski Goggles */}
          <group position={[0, 1.4, -0.05]}>
            <mesh castShadow>
              <dodecahedronGeometry args={[0.25, 0]} />
              <meshStandardMaterial color="#f8fafc" flatShading roughness={0.35} />
            </mesh>
            {/* Goggles */}
            <mesh position={[0, 0.01, -0.21]}>
              <boxGeometry args={[0.32, 0.12, 0.09]} />
              <meshStandardMaterial
                color="#38bdf8"
                metalness={0.85}
                roughness={0.15}
                emissive="#0284c7"
                emissiveIntensity={0.3}
              />
            </mesh>
          </group>

          {/* Animated Scarf */}
          <mesh ref={scarfRef} position={[0, 1.2, 0.34]} castShadow>
            <boxGeometry args={[0.16, 0.07, 0.62]} />
            <meshStandardMaterial color="#fbbf24" flatShading roughness={0.7} />
          </mesh>
        </group>

        {/* Shield Crystal Bubble */}
        <mesh ref={shieldRef} position={[0, 1.0, 0]} visible={false}>
          <icosahedronGeometry args={[1.38, 1]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0ea5e9"
            emissiveIntensity={0.45}
            transparent
            opacity={0.28}
            roughness={0.15}
            flatShading
          />
        </mesh>

        {/* Magnet Halo */}
        <mesh
          ref={magnetRingRef}
          position={[0, 0.25, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          visible={false}
        >
          <torusGeometry args={[1.25, 0.07, 6, 18]} />
          <meshBasicMaterial color="#e879f9" transparent opacity={0.78} />
        </mesh>

        {/* Turbo / Landing Boost Speed Cone */}
        <mesh
          ref={turboAuraRef}
          position={[0, 0.75, 1.1]}
          rotation={[Math.PI / 2, 0, 0]}
          visible={false}
        >
          <coneGeometry args={[0.72, 2.2, 7, 1, true]} />
          <meshBasicMaterial
            color="#fb923c"
            transparent
            opacity={0.42}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
