import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PISTE_HALF_WIDTH } from '../game/constants';
import type { SkiSimulation } from '../game/simulation';

interface SlopeTerrainProps {
  simRef: React.MutableRefObject<SkiSimulation>;
}

const POLE_COUNT = 20;
const POLE_SPACING = 14;

function createSnowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base crisp sunlit snow
  ctx.fillStyle = '#eef6ff';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle groomed ski corduroy vertical stripes
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? 'rgba(186, 214, 244, 0.22)' : 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(x, 0, 8, 512);
  }

  // Soft snow grain & sparkles
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 2.5;
    ctx.fillStyle =
      Math.random() > 0.45
        ? 'rgba(255, 255, 255, 0.72)'
        : 'rgba(165, 200, 236, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 18);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function SlopeTerrain({ simRef }: SlopeTerrainProps) {
  const snowTexture = useMemo(() => createSnowTexture(), []);
  const leftPolesRef = useRef<THREE.InstancedMesh>(null);
  const rightPolesRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const dist = simRef.current.distance;
    // Scroll corduroy texture seamlessly with distance (plane length = 260, repeatY = 18 => 14.44m per tile)
    snowTexture.offset.y = -(dist / (260 / 18));

    const zOffset = dist % POLE_SPACING;
    if (leftPolesRef.current && rightPolesRef.current) {
      for (let i = 0; i < POLE_COUNT; i++) {
        const z = 20 - i * POLE_SPACING + zOffset;
        dummy.position.set(-(PISTE_HALF_WIDTH + 0.8), 1.0, z);
        dummy.rotation.set(0, 0, 0.08);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        leftPolesRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(PISTE_HALF_WIDTH + 0.8, 1.0, z);
        dummy.rotation.set(0, 0, -0.08);
        dummy.updateMatrix();
        rightPolesRef.current.setMatrixAt(i, dummy.matrix);
      }
      leftPolesRef.current.instanceMatrix.needsUpdate = true;
      rightPolesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  // Distant decorative alpine mountain peaks along horizon
  const mountains = useMemo(
    () => [
      { pos: [-88, -8, -230] as [number, number, number], radius: 48, height: 82, color: '#6b8eb8' },
      { pos: [-38, -10, -248] as [number, number, number], radius: 54, height: 96, color: '#5c7fa8' },
      { pos: [18, -12, -255] as [number, number, number], radius: 58, height: 105, color: '#678cb5' },
      { pos: [76, -8, -235] as [number, number, number], radius: 50, height: 88, color: '#5b7ea6' },
      { pos: [128, -10, -210] as [number, number, number], radius: 44, height: 74, color: '#6b8eb8' },
      { pos: [-130, -10, -205] as [number, number, number], radius: 46, height: 76, color: '#5f83ad' },
    ],
    []
  );

  return (
    <group>
      {/* Main groomed piste snow surface */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, -95]}
        receiveShadow
      >
        <planeGeometry args={[PISTE_HALF_WIDTH * 2 + 2.4, 260, 1, 1]} />
        <meshStandardMaterial
          map={snowTexture}
          roughness={0.86}
          metalness={0.04}
        />
      </mesh>

      {/* Outer off-piste powder banks */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-(PISTE_HALF_WIDTH + 46), -0.06, -95]}
        receiveShadow
      >
        <planeGeometry args={[90, 260]} />
        <meshStandardMaterial color="#d8e9fa" roughness={0.95} flatShading />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[PISTE_HALF_WIDTH + 46, -0.06, -95]}
        receiveShadow
      >
        <planeGeometry args={[90, 260]} />
        <meshStandardMaterial color="#d8e9fa" roughness={0.95} flatShading />
      </mesh>

      {/* Subtle edge boundary ribbons */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-(PISTE_HALF_WIDTH + 0.5), 0.02, -95]}>
        <planeGeometry args={[0.55, 260]} />
        <meshBasicMaterial color="#93c5fd" transparent opacity={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PISTE_HALF_WIDTH + 0.5, 0.02, -95]}>
        <planeGeometry args={[0.55, 260]} />
        <meshBasicMaterial color="#93c5fd" transparent opacity={0.45} />
      </mesh>

      {/* Scrolling piste side safety poles */}
      <instancedMesh
        ref={leftPolesRef}
        args={[undefined, undefined, POLE_COUNT]}
        frustumCulled={false}
        castShadow
      >
        <cylinderGeometry args={[0.08, 0.09, 2.0, 6]} />
        <meshStandardMaterial color="#f97316" flatShading roughness={0.45} />
      </instancedMesh>
      <instancedMesh
        ref={rightPolesRef}
        args={[undefined, undefined, POLE_COUNT]}
        frustumCulled={false}
        castShadow
      >
        <cylinderGeometry args={[0.08, 0.09, 2.0, 6]} />
        <meshStandardMaterial color="#f97316" flatShading roughness={0.45} />
      </instancedMesh>

      {/* Distant Low-Poly Alpine Mountain Peaks */}
      <group>
        {mountains.map((m, idx) => (
          <group key={idx} position={m.pos}>
            <mesh position={[0, m.height * 0.5, 0]}>
              <coneGeometry args={[m.radius, m.height, 6]} />
              <meshStandardMaterial
                color={m.color}
                flatShading
                roughness={0.92}
                fog={false}
              />
            </mesh>
            {/* Snow-capped summit */}
            <mesh position={[0, m.height * 0.82, 0]}>
              <coneGeometry args={[m.radius * 0.39, m.height * 0.37, 6]} />
              <meshStandardMaterial
                color="#f4f9ff"
                flatShading
                roughness={0.85}
                fog={false}
              />
            </mesh>
          </group>
        ))}

        {/* Warm alpine sun in the upper horizon */}
        <mesh position={[55, 68, -240]}>
          <sphereGeometry args={[12, 16, 16]} />
          <meshBasicMaterial color="#fff6cc" fog={false} />
        </mesh>
      </group>
    </group>
  );
}
