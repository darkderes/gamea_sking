import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SkiSimulation } from '../game/simulation';
import type { PowerUpKind } from '../game/types';

interface WorldEntitiesProps {
  simRef: React.MutableRefObject<SkiSimulation>;
}

const MAX_PINES = 220;
const MAX_ROCKS = 80;
const MAX_LOGS = 40;
const MAX_CABINS = 10;
const MAX_GATES = 12;
const MAX_RAMPS = 10;
const MAX_COINS = 100;
const MAX_POWERUPS = 8;

const POWERUP_COLORS: Record<PowerUpKind, string> = {
  shield: '#38bdf8',
  magnet: '#e879f9',
  slowmo: '#818cf8',
  turbo: '#fb923c',
};

function createRampGeometry(): THREE.BufferGeometry {
  // Wedge geometry: flat entry at +Z (z = +0.5), rising up to lip at -Z (z = -0.5, y = 1)
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(-0.5, 1);
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 1,
    bevelEnabled: false,
  };
  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  // Rotate so X is width, Y is height, Z goes from -0.5 (tall lip) to +0.5 (low entry)
  geom.translate(0, 0, -0.5);
  geom.rotateY(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

export function WorldEntities({ simRef }: WorldEntitiesProps) {
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const rampGeometry = useMemo(() => createRampGeometry(), []);

  // Instanced meshes for high-count alpine assets
  const pineTrunkRef = useRef<THREE.InstancedMesh>(null);
  const pineLowerRef = useRef<THREE.InstancedMesh>(null);
  const pineMidRef = useRef<THREE.InstancedMesh>(null);
  const pineCapRef = useRef<THREE.InstancedMesh>(null);

  const rockBaseRef = useRef<THREE.InstancedMesh>(null);
  const rockSnowRef = useRef<THREE.InstancedMesh>(null);

  const logWoodRef = useRef<THREE.InstancedMesh>(null);
  const logSnowRef = useRef<THREE.InstancedMesh>(null);

  const coinRef = useRef<THREE.InstancedMesh>(null);

  // Pooled React groups for complex/colored structures
  const cabinRefs = useRef<(THREE.Group | null)[]>([]);
  const gateRefs = useRef<(THREE.Group | null)[]>([]);
  const gateFlagLeftMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const gateFlagRightMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const gatePoleLeftMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const gatePoleRightMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const rampRefs = useRef<(THREE.Group | null)[]>([]);
  const powerUpRefs = useRef<(THREE.Group | null)[]>([]);
  const powerUpCoreMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const powerUpRingMatRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  useFrame((state) => {
    const sim = simRef.current;
    const t = state.clock.elapsedTime;

    // 1. Update Instanced Pines (both border forest + piste pine obstacles)
    let pineCount = 0;
    const pushPine = (x: number, z: number, scale: number, tall: boolean) => {
      if (pineCount >= MAX_PINES) return;
      const heightMult = tall ? 1.38 : 1.0;

      // Trunk
      dummy.position.set(x, 0.55 * scale * heightMult, z);
      dummy.rotation.set(0, (x * 1.7 + z) % Math.PI, 0);
      dummy.scale.set(scale, scale * heightMult, scale);
      dummy.updateMatrix();
      pineTrunkRef.current?.setMatrixAt(pineCount, dummy.matrix);

      // Lower foliage
      dummy.position.set(x, 1.55 * scale * heightMult, z);
      dummy.scale.set(scale * 1.12, scale * heightMult, scale * 1.12);
      dummy.updateMatrix();
      pineLowerRef.current?.setMatrixAt(pineCount, dummy.matrix);

      // Mid foliage
      dummy.position.set(x, 2.45 * scale * heightMult, z);
      dummy.scale.set(scale * 0.86, scale * heightMult * 0.9, scale * 0.86);
      dummy.updateMatrix();
      pineMidRef.current?.setMatrixAt(pineCount, dummy.matrix);

      // Snow-covered apex
      dummy.position.set(x, 3.2 * scale * heightMult, z);
      dummy.scale.set(scale * 0.58, scale * heightMult * 0.72, scale * 0.58);
      dummy.updateMatrix();
      pineCapRef.current?.setMatrixAt(pineCount, dummy.matrix);

      pineCount++;
    };

    let rockCount = 0;
    let logCount = 0;
    let cabinCount = 0;

    for (const obs of sim.obstacles) {
      if (obs.smashed) continue;
      if (obs.kind === 'pine_small' || obs.kind === 'pine_tall') {
        pushPine(obs.x, obs.z, obs.scale, obs.kind === 'pine_tall');
      } else if (obs.kind === 'rock_low' || obs.kind === 'rock_large') {
        if (rockCount < MAX_ROCKS) {
          const isLarge = obs.kind === 'rock_large';
          const sx = isLarge ? 1.65 * obs.scale : 1.15 * obs.scale;
          const sy = isLarge ? 1.55 * obs.scale : 0.62 * obs.scale;
          const sz = isLarge ? 1.45 * obs.scale : 0.95 * obs.scale;

          dummy.position.set(obs.x, sy * 0.55, obs.z);
          dummy.rotation.set(0.15, obs.rotationY, 0.1);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          rockBaseRef.current?.setMatrixAt(rockCount, dummy.matrix);

          dummy.position.set(obs.x, sy * 0.92, obs.z);
          dummy.scale.set(sx * 0.76, sy * 0.36, sz * 0.76);
          dummy.updateMatrix();
          rockSnowRef.current?.setMatrixAt(rockCount, dummy.matrix);
          rockCount++;
        }
      } else if (obs.kind === 'log') {
        if (logCount < MAX_LOGS) {
          dummy.position.set(obs.x, 0.38 * obs.scale, obs.z);
          dummy.rotation.set(0, 0, Math.PI / 2);
          dummy.scale.set(obs.scale, obs.scale, obs.scale);
          dummy.updateMatrix();
          logWoodRef.current?.setMatrixAt(logCount, dummy.matrix);

          dummy.position.set(obs.x, 0.72 * obs.scale, obs.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(obs.scale, obs.scale, obs.scale);
          dummy.updateMatrix();
          logSnowRef.current?.setMatrixAt(logCount, dummy.matrix);
          logCount++;
        }
      } else if (obs.kind === 'cabin') {
        if (cabinCount < MAX_CABINS) {
          const grp = cabinRefs.current[cabinCount];
          if (grp) {
            grp.visible = true;
            grp.position.set(obs.x, 0, obs.z);
            grp.rotation.set(0, obs.rotationY, 0);
          }
          cabinCount++;
        }
      }
    }

    for (const bt of sim.borderTrees) {
      pushPine(bt.x, bt.z, bt.scale, bt.variant === 2);
    }

    if (pineTrunkRef.current && pineLowerRef.current && pineMidRef.current && pineCapRef.current) {
      pineTrunkRef.current.count = pineCount;
      pineLowerRef.current.count = pineCount;
      pineMidRef.current.count = pineCount;
      pineCapRef.current.count = pineCount;
      pineTrunkRef.current.instanceMatrix.needsUpdate = true;
      pineLowerRef.current.instanceMatrix.needsUpdate = true;
      pineMidRef.current.instanceMatrix.needsUpdate = true;
      pineCapRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rockBaseRef.current && rockSnowRef.current) {
      rockBaseRef.current.count = rockCount;
      rockSnowRef.current.count = rockCount;
      rockBaseRef.current.instanceMatrix.needsUpdate = true;
      rockSnowRef.current.instanceMatrix.needsUpdate = true;
    }

    if (logWoodRef.current && logSnowRef.current) {
      logWoodRef.current.count = logCount;
      logSnowRef.current.count = logCount;
      logWoodRef.current.instanceMatrix.needsUpdate = true;
      logSnowRef.current.instanceMatrix.needsUpdate = true;
    }

    for (let i = cabinCount; i < MAX_CABINS; i++) {
      const grp = cabinRefs.current[i];
      if (grp) grp.visible = false;
    }

    // 2. Update Slalom Gates
    let gateIdx = 0;
    for (const gate of sim.gates) {
      if (gateIdx >= MAX_GATES) break;
      const grp = gateRefs.current[gateIdx];
      if (grp) {
        grp.visible = true;
        grp.position.set(gate.x, 0, gate.z);
        // Position left/right sub-poles cleanly via scale-independent children
        const leftPole = grp.children[0];
        const rightPole = grp.children[1];
        const snowLine = grp.children[2];
        if (leftPole) leftPole.position.x = -gate.halfWidth;
        if (rightPole) rightPole.position.x = gate.halfWidth;
        if (snowLine) snowLine.scale.x = gate.halfWidth * 2;

        const baseColor =
          gate.status === 'passed'
            ? '#22c55e'
            : gate.status === 'missed'
              ? '#94a3b8'
              : gate.color === 'red'
                ? '#ef4444'
                : '#2563eb';

        const emissive = gate.status === 'passed' ? '#16a34a' : '#000000';
        const lFlag = gateFlagLeftMatRefs.current[gateIdx];
        const rFlag = gateFlagRightMatRefs.current[gateIdx];
        const lPole = gatePoleLeftMatRefs.current[gateIdx];
        const rPole = gatePoleRightMatRefs.current[gateIdx];
        if (lFlag) {
          lFlag.color.set(baseColor);
          lFlag.emissive.set(emissive);
        }
        if (rFlag) {
          rFlag.color.set(baseColor);
          rFlag.emissive.set(emissive);
        }
        if (lPole) lPole.color.set(baseColor);
        if (rPole) rPole.color.set(baseColor);
      }
      gateIdx++;
    }
    for (let i = gateIdx; i < MAX_GATES; i++) {
      const grp = gateRefs.current[i];
      if (grp) grp.visible = false;
    }

    // 3. Update Jump Ramps
    let rampIdx = 0;
    for (const ramp of sim.ramps) {
      if (rampIdx >= MAX_RAMPS) break;
      const grp = rampRefs.current[rampIdx];
      if (grp) {
        grp.visible = true;
        grp.position.set(ramp.x, 0, ramp.z);
        grp.scale.set(ramp.halfWidth * 2, ramp.height, ramp.length);
      }
      rampIdx++;
    }
    for (let i = rampIdx; i < MAX_RAMPS; i++) {
      const grp = rampRefs.current[i];
      if (grp) grp.visible = false;
    }

    // 4. Update Spinning Golden Snow Crystals / Coins
    let coinCount = 0;
    for (const coin of sim.coins) {
      if (coin.collected || coinCount >= MAX_COINS) continue;
      dummy.position.set(coin.x, coin.y + Math.sin(t * 4.5 + coin.id) * 0.16, coin.z);
      dummy.rotation.set(0.3, t * 3.2 + coin.id * 0.7, 0);
      dummy.scale.set(0.55, 0.72, 0.55);
      dummy.updateMatrix();
      coinRef.current?.setMatrixAt(coinCount, dummy.matrix);
      coinCount++;
    }
    if (coinRef.current) {
      coinRef.current.count = coinCount;
      coinRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. Update Power-Ups
    let puIdx = 0;
    for (const pu of sim.powerUps) {
      if (pu.collected || puIdx >= MAX_POWERUPS) continue;
      const grp = powerUpRefs.current[puIdx];
      if (grp) {
        grp.visible = true;
        grp.position.set(pu.x, pu.y + Math.sin(t * 3.8 + pu.id) * 0.22, pu.z);
        const core = grp.children[0];
        const ring = grp.children[1];
        if (core) {
          core.rotation.set(t * 1.4, t * 2.4, 0);
        }
        if (ring) {
          ring.rotation.set(Math.PI / 2, 0, t * 2.1);
        }
        const hex = POWERUP_COLORS[pu.kind];
        const coreMat = powerUpCoreMatRefs.current[puIdx];
        const ringMat = powerUpRingMatRefs.current[puIdx];
        if (coreMat) {
          coreMat.color.set(hex);
          coreMat.emissive.set(hex);
        }
        if (ringMat) {
          ringMat.color.set(hex);
        }
      }
      puIdx++;
    }
    for (let i = puIdx; i < MAX_POWERUPS; i++) {
      const grp = powerUpRefs.current[i];
      if (grp) grp.visible = false;
    }
  });

  return (
    <group>
      {/* Instanced Low-Poly Pine Trees */}
      <instancedMesh
        ref={pineTrunkRef}
        args={[undefined, undefined, MAX_PINES]}
        frustumCulled={false}
        castShadow
      >
        <cylinderGeometry args={[0.18, 0.28, 1.2, 6]} />
        <meshStandardMaterial color="#6b4226" flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={pineLowerRef}
        args={[undefined, undefined, MAX_PINES]}
        frustumCulled={false}
        castShadow
        receiveShadow
      >
        <coneGeometry args={[1.3, 1.75, 6]} />
        <meshStandardMaterial color="#1d5b3a" flatShading roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        ref={pineMidRef}
        args={[undefined, undefined, MAX_PINES]}
        frustumCulled={false}
        castShadow
      >
        <coneGeometry args={[1.05, 1.55, 6]} />
        <meshStandardMaterial color="#277349" flatShading roughness={0.82} />
      </instancedMesh>
      <instancedMesh
        ref={pineCapRef}
        args={[undefined, undefined, MAX_PINES]}
        frustumCulled={false}
        castShadow
      >
        <coneGeometry args={[0.78, 1.15, 6]} />
        <meshStandardMaterial color="#f1f7fd" flatShading roughness={0.8} />
      </instancedMesh>

      {/* Instanced Faceted Alpine Rocks */}
      <instancedMesh
        ref={rockBaseRef}
        args={[undefined, undefined, MAX_ROCKS]}
        frustumCulled={false}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[1.0, 0]} />
        <meshStandardMaterial color="#64748b" flatShading roughness={0.92} />
      </instancedMesh>
      <instancedMesh
        ref={rockSnowRef}
        args={[undefined, undefined, MAX_ROCKS]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[0.92, 0]} />
        <meshStandardMaterial color="#eef6ff" flatShading roughness={0.85} />
      </instancedMesh>

      {/* Instanced Fallen Logs */}
      <instancedMesh
        ref={logWoodRef}
        args={[undefined, undefined, MAX_LOGS]}
        frustumCulled={false}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.4, 0.44, 4.1, 7]} />
        <meshStandardMaterial color="#7c4a2d" flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={logSnowRef}
        args={[undefined, undefined, MAX_LOGS]}
        frustumCulled={false}
      >
        <boxGeometry args={[3.7, 0.14, 0.44]} />
        <meshStandardMaterial color="#f2f8ff" flatShading roughness={0.85} />
      </instancedMesh>

      {/* Pooled Cozy Alpine Cabins */}
      {Array.from({ length: MAX_CABINS }).map((_, idx) => (
        <group
          key={idx}
          ref={(el) => {
            cabinRefs.current[idx] = el;
          }}
          visible={false}
        >
          {/* Timber walls */}
          <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.6, 2.9, 4.2]} />
            <meshStandardMaterial color="#8c5532" flatShading roughness={0.86} />
          </mesh>
          {/* Gabled snow roof */}
          <mesh position={[0, 3.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[4.1, 2.0, 4]} />
            <meshStandardMaterial color="#f4f9ff" flatShading roughness={0.82} />
          </mesh>
          {/* Chimney */}
          <mesh position={[1.3, 4.0, -0.7]} castShadow>
            <boxGeometry args={[0.55, 1.4, 0.55]} />
            <meshStandardMaterial color="#475569" flatShading roughness={0.9} />
          </mesh>
          {/* Warm glowing cabin windows */}
          <mesh position={[-1.0, 1.55, 2.13]}>
            <boxGeometry args={[0.95, 0.85, 0.08]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.1}
            />
          </mesh>
          <mesh position={[1.0, 1.55, 2.13]}>
            <boxGeometry args={[0.95, 0.85, 0.08]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.1}
            />
          </mesh>
        </group>
      ))}

      {/* Pooled Slalom Gates */}
      {Array.from({ length: MAX_GATES }).map((_, idx) => (
        <group
          key={idx}
          ref={(el) => {
            gateRefs.current[idx] = el;
          }}
          visible={false}
        >
          {/* Left pole + flag */}
          <group position={[-3.2, 0, 0]}>
            <mesh position={[0, 1.45, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.1, 2.9, 6]} />
              <meshStandardMaterial
                ref={(el) => {
                  gatePoleLeftMatRefs.current[idx] = el;
                }}
                color="#ef4444"
                flatShading
              />
            </mesh>
            <mesh position={[0.42, 2.35, 0]} castShadow>
              <boxGeometry args={[0.85, 0.65, 0.06]} />
              <meshStandardMaterial
                ref={(el) => {
                  gateFlagLeftMatRefs.current[idx] = el;
                }}
                color="#ef4444"
                flatShading
              />
            </mesh>
          </group>

          {/* Right pole + flag */}
          <group position={[3.2, 0, 0]}>
            <mesh position={[0, 1.45, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.1, 2.9, 6]} />
              <meshStandardMaterial
                ref={(el) => {
                  gatePoleRightMatRefs.current[idx] = el;
                }}
                color="#ef4444"
                flatShading
              />
            </mesh>
            <mesh position={[-0.42, 2.35, 0]} castShadow>
              <boxGeometry args={[0.85, 0.65, 0.06]} />
              <meshStandardMaterial
                ref={(el) => {
                  gateFlagRightMatRefs.current[idx] = el;
                }}
                color="#ef4444"
                flatShading
              />
            </mesh>
          </group>

          {/* Painted snow guide line between poles */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
            <planeGeometry args={[1, 0.35]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.42} />
          </mesh>
        </group>
      ))}

      {/* Pooled Jump Ramps */}
      {Array.from({ length: MAX_RAMPS }).map((_, idx) => (
        <group
          key={idx}
          ref={(el) => {
            rampRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh geometry={rampGeometry} castShadow receiveShadow>
            <meshStandardMaterial color="#dbeafe" flatShading roughness={0.65} />
          </mesh>
          {/* Bright orange lip strip for clear jump visibility */}
          <mesh position={[0, 0.98, -0.47]}>
            <boxGeometry args={[1.01, 0.08, 0.09]} />
            <meshStandardMaterial
              color="#f97316"
              emissive="#ea580c"
              emissiveIntensity={0.4}
              flatShading
            />
          </mesh>
          {/* Side wooden rails */}
          <mesh position={[-0.51, 0.25, 0]}>
            <boxGeometry args={[0.05, 0.5, 1.0]} />
            <meshStandardMaterial color="#9a5b32" flatShading />
          </mesh>
          <mesh position={[0.51, 0.25, 0]}>
            <boxGeometry args={[0.05, 0.5, 1.0]} />
            <meshStandardMaterial color="#9a5b32" flatShading />
          </mesh>
        </group>
      ))}

      {/* Instanced Spinning Snow Crystals / Coins */}
      <instancedMesh
        ref={coinRef}
        args={[undefined, undefined, MAX_COINS]}
        frustumCulled={false}
        castShadow
      >
        <octahedronGeometry args={[0.68, 0]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={0.55}
          metalness={0.35}
          roughness={0.22}
          flatShading
        />
      </instancedMesh>

      {/* Pooled Glowing Power-Ups */}
      {Array.from({ length: MAX_POWERUPS }).map((_, idx) => (
        <group
          key={idx}
          ref={(el) => {
            powerUpRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh castShadow>
            <icosahedronGeometry args={[0.68, 0]} />
            <meshStandardMaterial
              ref={(el) => {
                powerUpCoreMatRefs.current[idx] = el;
              }}
              color="#38bdf8"
              emissive="#38bdf8"
              emissiveIntensity={0.75}
              roughness={0.2}
              metalness={0.25}
              flatShading
            />
          </mesh>
          <mesh>
            <torusGeometry args={[1.02, 0.07, 6, 16]} />
            <meshBasicMaterial
              ref={(el) => {
                powerUpRingMatRefs.current[idx] = el;
              }}
              color="#38bdf8"
              transparent
              opacity={0.78}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
