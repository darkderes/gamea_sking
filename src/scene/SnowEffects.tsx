import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SkiSimulation } from '../game/simulation';

interface SnowEffectsProps {
  simRef: React.MutableRefObject<SkiSimulation>;
}

const SNOWFLAKE_COUNT = 340;
const SPRAY_COUNT = 64;
const TRACK_SEGMENTS = 36;

interface SprayParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export function SnowEffects({ simRef }: SnowEffectsProps) {
  const snowPointsRef = useRef<THREE.Points>(null);
  const sprayMeshRef = useRef<THREE.InstancedMesh>(null);
  const leftTrackRef = useRef<THREE.InstancedMesh>(null);
  const rightTrackRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Falling alpine snowfield positions
  const snowPositions = useMemo(() => {
    const arr = new Float32Array(SNOWFLAKE_COUNT * 3);
    for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 62;
      arr[i * 3 + 1] = Math.random() * 24 + 0.5;
      arr[i * 3 + 2] = -Math.random() * 110 + 18;
    }
    return arr;
  }, []);

  // Ski spray particle pool
  const sprayPool = useRef<SprayParticle[]>(
    Array.from({ length: SPRAY_COUNT }, () => ({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
    }))
  );
  const sprayCursor = useRef(0);
  const wasAirborne = useRef(false);

  // Ski track ribbon history
  const trackHistory = useRef<Array<{ x: number; z: number; active: boolean }>>(
    Array.from({ length: TRACK_SEGMENTS }, () => ({ x: 0, z: 20, active: false }))
  );
  const trackTimer = useRef(0);
  const trackHead = useRef(0);

  const emitSpray = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number
  ) => {
    const p = sprayPool.current[sprayCursor.current];
    sprayCursor.current = (sprayCursor.current + 1) % SPRAY_COUNT;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = maxLife;
    p.maxLife = maxLife;
  };

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const sim = simRef.current;
    const skier = sim.skier;
    const speed = sim.crashed ? 0 : skier.forwardSpeed;

    // 1. Update falling ambient snow
    if (snowPointsRef.current) {
      const posAttr = snowPointsRef.current.geometry.attributes
        .position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
        const idx = i * 3;
        arr[idx] += Math.sin(sim.elapsedTime + i) * 0.4 * dt;
        arr[idx + 1] -= (2.8 + (i % 5) * 0.35) * dt;
        arr[idx + 2] += speed * 0.55 * dt;

        if (arr[idx + 1] < 0.1 || arr[idx + 2] > 20) {
          arr[idx] = skier.x + (Math.random() - 0.5) * 58;
          arr[idx + 1] = 18 + Math.random() * 10;
          arr[idx + 2] = -Math.random() * 105 + 10;
        }
      }
      posAttr.needsUpdate = true;
    }

    // 2. Emit snow spray on carving / braking / landing
    if (!sim.crashed) {
      if (wasAirborne.current && !skier.isAirborne) {
        // Landing burst!
        for (let i = 0; i < 14; i++) {
          const angle = (i / 14) * Math.PI * 2;
          emitSpray(
            skier.x + Math.cos(angle) * 0.45,
            0.15,
            0.3 + Math.sin(angle) * 0.4,
            Math.cos(angle) * (2.5 + Math.random() * 2.5),
            2.2 + Math.random() * 2.2,
            3.5 + Math.random() * 3,
            0.45 + Math.random() * 0.25
          );
        }
      }
      wasAirborne.current = skier.isAirborne;

      if (!skier.isAirborne) {
        const carveMag = Math.abs(skier.carveAngle);
        const emitCount =
          skier.brakeFactor > 0.35 ? 3 : carveMag > 0.25 ? 2 : 1;
        for (let i = 0; i < emitCount; i++) {
          const side = i % 2 === 0 ? -0.26 : 0.26;
          emitSpray(
            skier.x + side + (Math.random() - 0.5) * 0.15,
            0.1,
            0.75,
            -skier.carveAngle * 3.4 + (Math.random() - 0.5) * 1.4,
            0.9 + (carveMag + skier.brakeFactor) * 1.8 + Math.random() * 0.6,
            speed * 0.22 + Math.random() * 2,
            0.34 + Math.random() * 0.2
          );
        }
      }
    }

    // Update spray instances
    if (sprayMeshRef.current) {
      let activeSpray = 0;
      for (const p of sprayPool.current) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.vy -= 7.5 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += (p.vz + speed * 0.35) * dt;

        const ratio = Math.max(0, p.life / p.maxLife);
        const s = 0.14 + ratio * 0.24;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.life * 4, p.life * 3, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        sprayMeshRef.current.setMatrixAt(activeSpray++, dummy.matrix);
      }
      sprayMeshRef.current.count = activeSpray;
      sprayMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Ski tracks on snow
    const dz = speed * dt;
    for (const seg of trackHistory.current) {
      if (seg.active) {
        seg.z += dz;
        if (seg.z > 22) seg.active = false;
      }
    }

    trackTimer.current += dt;
    if (trackTimer.current >= 0.025 && !sim.crashed) {
      trackTimer.current = 0;
      const seg = trackHistory.current[trackHead.current];
      trackHead.current = (trackHead.current + 1) % TRACK_SEGMENTS;
      seg.x = skier.x;
      seg.z = 0.65;
      seg.active = !skier.isAirborne;
    }

    if (leftTrackRef.current && rightTrackRef.current) {
      let count = 0;
      for (const seg of trackHistory.current) {
        if (!seg.active) continue;
        dummy.position.set(seg.x - 0.24, 0.025, seg.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(0.14, 1.15, 1);
        dummy.updateMatrix();
        leftTrackRef.current.setMatrixAt(count, dummy.matrix);

        dummy.position.set(seg.x + 0.24, 0.025, seg.z);
        dummy.updateMatrix();
        rightTrackRef.current.setMatrixAt(count, dummy.matrix);
        count++;
      }
      leftTrackRef.current.count = count;
      rightTrackRef.current.count = count;
      leftTrackRef.current.instanceMatrix.needsUpdate = true;
      rightTrackRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Ambient Snowfall */}
      <points ref={snowPointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[snowPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#ffffff"
          size={0.28}
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Ski Carving Spray */}
      <instancedMesh
        ref={sprayMeshRef}
        args={[undefined, undefined, SPRAY_COUNT]}
        frustumCulled={false}
      >
        <dodecahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial color="#ffffff" flatShading roughness={0.9} />
      </instancedMesh>

      {/* Twin Ski Tracks */}
      <instancedMesh
        ref={leftTrackRef}
        args={[undefined, undefined, TRACK_SEGMENTS]}
        frustumCulled={false}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#b6d4f2" transparent opacity={0.55} />
      </instancedMesh>
      <instancedMesh
        ref={rightTrackRef}
        args={[undefined, undefined, TRACK_SEGMENTS]}
        frustumCulled={false}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#b6d4f2" transparent opacity={0.55} />
      </instancedMesh>
    </group>
  );
}
