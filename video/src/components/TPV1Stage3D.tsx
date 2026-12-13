import React, { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import {
  createAluminumTextures,
  createCenterLabelTexture,
  createControlSilkscreenTexture,
  createDeckSilkscreenTexture,
  createVinylGrooveTextures,
  drawOledFrame,
  type DiscFinish3D,
  type OledMode3D,
} from './proceduralMaps3D';

export type { DiscFinish3D, OledMode3D };

const MODULE_B_X = 1.6125;
const DECK_TOP_Y = 0.48;
const PLATTER_POS: [number, number, number] = [-0.84, 0.545, 0.04];

// Exact right-handed +X pitch kinematics matching the flagship TP-V1 web app
const REST_YAW = -0.068;
const REST_PITCH = -0.028;
const LIFT_PITCH = -0.115;
const PLAY_PITCH = 0.0;
const GROOVE_YAW = -0.44;

const FINISH_MATERIALS: Record<
  DiscFinish3D,
  {
    color: string;
    metalness: number;
    roughness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    anisotropy: number;
    bumpScale: number;
    rimColor: string;
  }
> = {
  SILVER: {
    color: '#D2D5D9',
    metalness: 0.85,
    roughness: 0.34,
    clearcoat: 0.48,
    clearcoatRoughness: 0.18,
    anisotropy: 0.86,
    bumpScale: 0.0085,
    rimColor: '#B8BCC2',
  },
  ORANGE: {
    color: '#FF4D1A',
    metalness: 0.14,
    roughness: 0.3,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
    anisotropy: 0.72,
    bumpScale: 0.01,
    rimColor: '#E03F12',
  },
  CHARCOAL: {
    color: '#17191D',
    metalness: 0.16,
    roughness: 0.25,
    clearcoat: 0.94,
    clearcoatRoughness: 0.1,
    anisotropy: 0.78,
    bumpScale: 0.011,
    rimColor: '#0E1012',
  },
};

export interface TPV1Stage3DProps {
  width: number;
  height: number;
  frame: number;
  darkMode?: boolean;
  backgroundColor?: string;
  platterAngle: number;
  tonearmProgress: number; // 0 = parked on U-cradle, 1 = seated in groove
  finish: DiscFinish3D;
  swapLift?: number; // 0 = seated, 1 = lifted off spindle & slid out left
  rpm?: 33 | 45;
  crackleOn?: boolean;
  volume?: number;
  oledMode?: OledMode3D;
  focusCountdown?: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  fov?: number;
  style?: React.CSSProperties;
}

/**
 * Purely deterministic camera synchronization for Remotion frame-accurate renders.
 */
const DeterministicCamera: React.FC<{
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}> = ({ position, target, fov }) => {
  const { camera } = useThree();

  useLayoutEffect(() => {
    camera.position.set(position[0], position[1], position[2]);
    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateMatrixWorld();
  }, [camera, position, target, fov]);

  return null;
};

/**
 * Computes deterministic 3-stage tonearm angles from normalized progress (0..1).
 */
function computeTonearmAngles(progress: number, swapLift: number): { yaw: number; pitch: number } {
  // Always keep arm safely clear when vinyl is mid-swap
  const p = swapLift > 0.02 ? 0 : Math.max(0, Math.min(1, progress));

  if (p <= 0.001) {
    return { yaw: REST_YAW, pitch: REST_PITCH };
  }
  if (p <= 0.3) {
    const t = p / 0.3;
    return {
      yaw: REST_YAW,
      pitch: THREE.MathUtils.lerp(REST_PITCH, LIFT_PITCH, t),
    };
  }
  if (p <= 0.72) {
    const t = (p - 0.3) / 0.42;
    return {
      yaw: THREE.MathUtils.lerp(REST_YAW, GROOVE_YAW, t),
      pitch: LIFT_PITCH,
    };
  }
  const t = (p - 0.72) / 0.28;
  return {
    yaw: GROOVE_YAW,
    pitch: THREE.MathUtils.lerp(LIFT_PITCH, PLAY_PITCH, t),
  };
}

interface TurntableMeshProps {
  frame: number;
  darkMode: boolean;
  platterAngle: number;
  tonearmProgress: number;
  finish: DiscFinish3D;
  swapLift: number;
  rpm: 33 | 45;
  crackleOn: boolean;
  volume: number;
  oledMode: OledMode3D;
  focusCountdown: string;
}

const DeterministicTPV1Model: React.FC<TurntableMeshProps> = ({
  frame,
  darkMode,
  platterAngle,
  tonearmProgress,
  finish,
  swapLift,
  rpm,
  crackleOn,
  volume,
  oledMode,
  focusCountdown,
}) => {
  // Per-canvas isolated PBR maps (prevents multi-context WebGL disposal conflicts)
  const aluTextures = useMemo(() => createAluminumTextures(), []);
  const vinylTextures = useMemo(() => createVinylGrooveTextures(), []);
  const deckSilkscreen = useMemo(() => createDeckSilkscreenTexture(), []);
  const controlSilkscreen = useMemo(() => createControlSilkscreenTexture(), []);
  const centerLabelTex = useMemo(() => createCenterLabelTexture(finish), [finish]);

  const oledCanvasRef = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return { canvas, ctx, texture };
  }, []);

  const fastenerShared = useMemo(
    () => ({
      socketGeo: new THREE.CylinderGeometry(0.032, 0.032, 0.008, 12),
      headGeo: new THREE.CylinderGeometry(0.022, 0.022, 0.006, 6),
      socketMat: new THREE.MeshStandardMaterial({ color: '#181A1D', metalness: 0.6, roughness: 0.5 }),
      headMat: new THREE.MeshStandardMaterial({ color: '#AEB2B7', metalness: 0.92, roughness: 0.25 }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      aluTextures.dispose();
      vinylTextures.dispose();
      deckSilkscreen.dispose();
      controlSilkscreen.dispose();
      oledCanvasRef.texture.dispose();
      fastenerShared.socketGeo.dispose();
      fastenerShared.headGeo.dispose();
      fastenerShared.socketMat.dispose();
      fastenerShared.headMat.dispose();
    };
  }, [aluTextures, vinylTextures, deckSilkscreen, controlSilkscreen, oledCanvasRef, fastenerShared]);

  useEffect(() => {
    return () => centerLabelTex.dispose();
  }, [centerLabelTex]);

  // Deterministically redraw OLED CanvasTexture synchronously for the current Remotion frame
  const isPlaying = tonearmProgress >= 0.95 && swapLift < 0.02;
  useLayoutEffect(() => {
    drawOledFrame(oledCanvasRef.ctx, oledCanvasRef.canvas.width, oledCanvasRef.canvas.height, {
      frame,
      oledMode,
      rpm,
      volume,
      crackleOn,
      focusCountdown,
      isPlaying,
    });
    oledCanvasRef.texture.needsUpdate = true;
  }, [oledCanvasRef, frame, oledMode, rpm, volume, crackleOn, focusCountdown, isPlaying]);

  const { yaw: tonearmYaw, pitch: tonearmPitch } = computeTonearmAngles(tonearmProgress, swapLift);

  // Physical vinyl swap transform derived purely from swapLift (0..1)
  const liftY = Math.min(1, swapLift * 2.2) * 0.34;
  const slideX = Math.max(0, (swapLift - 0.35) / 0.65) * -3.0;
  const swapTiltZ = Math.max(0, (swapLift - 0.35) / 0.65) * 0.15;

  const finishSpec = FINISH_MATERIALS[finish];
  const aluColor = darkMode ? '#C4C8CE' : '#D5D7DA';

  const stroboscopeDots = useMemo(() => {
    const count = 40;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return { x: Math.cos(a) * 1.242, z: Math.sin(a) * 1.242, rotY: -a };
    });
  }, []);

  const topFasteners: [number, number, number][] = [
    [-2.16, DECK_TOP_Y + 0.001, -1.46],
    [0.8, DECK_TOP_Y + 0.001, -1.46],
    [-2.16, DECK_TOP_Y + 0.001, 1.46],
    [0.8, DECK_TOP_Y + 0.001, 1.46],
    [1.1, DECK_TOP_Y + 0.001, -1.46],
    [2.12, DECK_TOP_Y + 0.001, -1.46],
    [1.1, DECK_TOP_Y + 0.001, 1.46],
    [2.12, DECK_TOP_Y + 0.001, 1.46],
  ];

  const faderZ = 1.28 - Math.max(0, Math.min(1, volume)) * 0.7;

  return (
    <group name="tp-v1-remotion-root">
      {/* 1. Sorbothane Isolation Feet */}
      {[
        [-1.85, 0.03, -1.18],
        [1.82, 0.03, -1.18],
        [-1.85, 0.03, 1.18],
        [1.82, 0.03, 1.18],
      ].map(([x, y, z], i) => (
        <group key={`foot-${i}`} position={[x, y, z]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.21, 0.23, 0.06, 28]} />
            <meshStandardMaterial color="#15171A" roughness={0.85} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.235, 0.235, 0.012, 28]} />
            <meshStandardMaterial color="#9EA2A8" metalness={0.88} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* 2. Safety Orange (#FF4D1A) Bottom Trim Sub-Chassis */}
      <RoundedBox args={[3.18, 0.066, 3.14]} radius={0.025} smoothness={4} position={[-0.69, 0.092, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#FF4D1A" roughness={0.34} metalness={0.22} />
      </RoundedBox>
      <RoundedBox args={[1.24, 0.066, 3.14]} radius={0.025} smoothness={4} position={[1.62, 0.092, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#FF4D1A" roughness={0.34} metalness={0.22} />
      </RoundedBox>

      {/* 3. Two-Part Modular Anodized 6061 Aluminum Chassis */}
      <RoundedBox args={[3.22, 0.365, 3.2]} radius={0.055} smoothness={5} position={[-0.69, 0.2975, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color={aluColor}
          metalness={0.86}
          roughness={1.0}
          roughnessMap={aluTextures.roughnessMap}
          bumpMap={aluTextures.bumpMap}
          bumpScale={0.0025}
        />
      </RoundedBox>

      {/* Dark Modular Seam Channel + Coupling Pins */}
      <mesh position={[0.9525, 0.282, 0]} receiveShadow>
        <boxGeometry args={[0.11, 0.315, 3.06]} />
        <meshStandardMaterial color="#0D0E10" roughness={0.7} metalness={0.2} />
      </mesh>
      {[-0.95, 0.95].map((z, idx) => (
        <mesh key={`pin-${idx}`} position={[0.9525, 0.31, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.028, 0.028, 0.14, 14]} />
          <meshStandardMaterial color="#8A8E94" metalness={0.9} roughness={0.28} />
        </mesh>
      ))}

      <RoundedBox args={[1.255, 0.365, 3.2]} radius={0.055} smoothness={5} position={[MODULE_B_X, 0.2975, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color={aluColor}
          metalness={0.86}
          roughness={1.0}
          roughnessMap={aluTextures.roughnessMap}
          bumpMap={aluTextures.bumpMap}
          bumpScale={0.0025}
        />
      </RoundedBox>

      {/* Safety Orange Right Edge Trim Rail */}
      <RoundedBox args={[0.088, 0.325, 3.04]} radius={0.032} smoothness={4} position={[2.255, 0.295, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#FF4D1A" roughness={0.32} metalness={0.24} />
      </RoundedBox>

      {/* Shared Top Corner Fasteners */}
      {topFasteners.map((pos, idx) => (
        <group key={`tf-${idx}`} position={pos}>
          <mesh geometry={fastenerShared.socketGeo} material={fastenerShared.socketMat} />
          <mesh position={[0, 0.004, 0]} geometry={fastenerShared.headGeo} material={fastenerShared.headMat} />
        </group>
      ))}

      {/* 4. Silkscreen Decal Overlays */}
      <mesh position={[-0.69, DECK_TOP_Y + 0.0025, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[3.14, 3.12]} />
        <meshBasicMaterial map={deckSilkscreen} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh position={[MODULE_B_X, DECK_TOP_Y + 0.0025, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[1.255, 3.2]} />
        <meshBasicMaterial map={controlSilkscreen} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
      </mesh>

      {/* 5. Anchored Rotating Sub-Platter Skirt + Felt Slipmat + Center Spindle */}
      <mesh position={[-0.84, DECK_TOP_Y + 0.004, 0.04]} receiveShadow>
        <cylinderGeometry args={[1.29, 1.31, 0.012, 64]} />
        <meshStandardMaterial color="#141619" roughness={0.62} metalness={0.35} />
      </mesh>

      <group position={PLATTER_POS} rotation={[0, -platterAngle, 0]}>
        <mesh position={[0, -0.025, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.235, 1.255, 0.052, 72]} />
          <meshStandardMaterial color="#23262B" metalness={0.82} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.2, 64]} />
          <meshStandardMaterial color="#15171A" roughness={0.94} metalness={0.04} />
        </mesh>
        {stroboscopeDots.map((dot, idx) => (
          <mesh key={`dot-${idx}`} position={[dot.x, -0.025, dot.z]} rotation={[0, dot.rotY, 0]}>
            <boxGeometry args={[0.006, 0.014, 0.024]} />
            <meshStandardMaterial color="#D2D4D7" metalness={0.95} roughness={0.2} />
          </mesh>
        ))}
        <mesh position={[0, 0.088, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.028, 0.145, 20]} />
          <meshStandardMaterial color="#E6E8EB" metalness={0.98} roughness={0.12} />
        </mesh>
      </group>

      {/* Swappable Anisotropic Micro-Grooved Vinyl Disc + Clamp */}
      <group
        position={[PLATTER_POS[0] + slideX, PLATTER_POS[1] + liftY, PLATTER_POS[2]]}
        rotation={[0, 0, swapTiltZ]}
      >
        <group rotation={[0, -platterAngle, 0]}>
          <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.215, 1.225, 0.028, 72]} />
            <meshStandardMaterial
              color={finishSpec.rimColor}
              metalness={finishSpec.metalness * 0.8}
              roughness={finishSpec.roughness}
            />
          </mesh>
          <mesh position={[0, 0.0268, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[1.214, 72]} />
            <meshPhysicalMaterial
              color={finishSpec.color}
              metalness={finishSpec.metalness}
              roughness={finishSpec.roughness}
              roughnessMap={vinylTextures.roughnessMap}
              bumpMap={vinylTextures.bumpMap}
              bumpScale={finishSpec.bumpScale}
              clearcoat={finishSpec.clearcoat}
              clearcoatRoughness={finishSpec.clearcoatRoughness}
              anisotropy={finishSpec.anisotropy}
              anisotropyMap={vinylTextures.anisotropyMap}
            />
          </mesh>
          <mesh position={[0, 0.0286, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.41, 48]} />
            <meshStandardMaterial map={centerLabelTex} roughness={0.55} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.056, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.135, 0.15, 0.056, 36]} />
            <meshStandardMaterial color="#C8CBD0" metalness={0.92} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.0845, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.095, 0.118, 36]} />
            <meshStandardMaterial color="#FF4D1A" roughness={0.35} metalness={0.18} />
          </mesh>
        </group>
      </group>

      {/* Front-Left Safety Orange Rotary Cue Cap */}
      <group position={[-1.98, DECK_TOP_Y + 0.028, 1.18]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[0.155, 0.165, 0.022, 32]} />
          <meshStandardMaterial color="#181A1E" roughness={0.55} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.036, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.135, 0.058, 32]} />
          <meshStandardMaterial color="#FF4D1A" roughness={0.34} metalness={0.18} />
        </mesh>
      </group>

      {/* 6. Articulated Machined Straight Tonearm (Frame-Driven) */}
      <group position={[0.52, DECK_TOP_Y, -0.96]}>
        <mesh position={[0, 0.022, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.29, 0.31, 0.044, 36]} />
          <meshStandardMaterial color="#16181C" metalness={0.45} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.115, 0]} castShadow>
          <cylinderGeometry args={[0.095, 0.115, 0.16, 28]} />
          <meshStandardMaterial color="#1B1D21" metalness={0.65} roughness={0.35} />
        </mesh>

        <group position={[0, 0.205, 0]} rotation={[0, tonearmYaw, 0]}>
          <RoundedBox args={[0.19, 0.11, 0.16]} radius={0.025} smoothness={3} castShadow>
            <meshStandardMaterial color="#25282D" metalness={0.72} roughness={0.32} />
          </RoundedBox>
          <group rotation={[tonearmPitch, 0, 0]}>
            <mesh position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.02, 0.02, 0.36, 16]} />
              <meshStandardMaterial color="#181A1D" metalness={0.85} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0, -0.3]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.088, 0.088, 0.18, 24]} />
              <meshStandardMaterial color="#22252A" metalness={0.8} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0, -0.205]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.024, 24]} />
              <meshStandardMaterial color="#D4D6DA" metalness={0.95} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.72]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.026, 1.42, 20]} />
              <meshStandardMaterial color="#1D2024" metalness={0.88} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0, 1.41]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.034, 0.034, 0.055, 16]} />
              <meshStandardMaterial color="#C8CBD0" metalness={0.94} roughness={0.22} />
            </mesh>
            {/* Angled Safety-Orange Cartridge */}
            <group position={[0, -0.015, 1.48]} rotation={[0, -0.34, 0]}>
              <RoundedBox args={[0.125, 0.072, 0.24]} radius={0.016} smoothness={3} position={[0, 0, 0.06]} castShadow>
                <meshStandardMaterial color="#FF4D1A" roughness={0.32} metalness={0.2} />
              </RoundedBox>
              <mesh position={[0, -0.052, 0.065]} castShadow>
                <boxGeometry args={[0.095, 0.044, 0.16]} />
                <meshStandardMaterial color="#141619" roughness={0.45} metalness={0.35} />
              </mesh>
              <mesh position={[0, -0.082, 0.125]} rotation={[0.45, 0, 0]}>
                <cylinderGeometry args={[0.004, 0.003, 0.05, 8]} />
                <meshStandardMaterial color="#E5E7EB" metalness={0.96} roughness={0.14} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Upward-Opening Tonearm Rest Cradle Post */}
      <group position={[0.445, DECK_TOP_Y, 0.147]}>
        <mesh position={[0, 0.105, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.024, 0.19, 14]} />
          <meshStandardMaterial color="#1C1E22" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.236, 0]} rotation={[0, REST_YAW, Math.PI]} castShadow>
          <torusGeometry args={[0.036, 0.011, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#1C1E22" metalness={0.65} roughness={0.38} />
        </mesh>
      </group>

      {/* 7. Module B: Glowing 3D OLED + Recessed Keycaps + Toggles + Orange Linear Fader */}
      <group position={[MODULE_B_X, DECK_TOP_Y, 0]}>
        <group position={[0, 0.004, -0.9]}>
          <RoundedBox args={[1.04, 0.024, 0.74]} radius={0.012} smoothness={3} receiveShadow>
            <meshStandardMaterial color="#101215" roughness={0.5} metalness={0.35} />
          </RoundedBox>
          <mesh position={[0, 0.0135, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.96, 0.66]} />
            <meshStandardMaterial
              color="#000000"
              emissive="#FFFFFF"
              emissiveMap={oledCanvasRef.texture}
              emissiveIntensity={darkMode ? 1.35 : 1.15}
              roughness={0.2}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Pilot LED */}
        <mesh position={[0.28, 0.008, -1.42]}>
          <cylinderGeometry args={[0.022, 0.022, 0.012, 14]} />
          <meshStandardMaterial color="#FF4D1A" emissive="#FF4D1A" emissiveIntensity={2.0} toneMapped={false} />
        </mesh>

        {/* 4-Key Recessed Function Matrix */}
        <group position={[0, 0.004, -0.04]}>
          <RoundedBox args={[1.04, 0.016, 0.44]} radius={0.01} smoothness={3} receiveShadow>
            <meshStandardMaterial color="#141619" roughness={0.72} metalness={0.22} />
          </RoundedBox>
          {[-0.37, -0.12, 0.13, 0.38].map((kx, idx) => (
            <group key={`key-${idx}`} position={[kx, 0.039, 0]}>
              <RoundedBox args={[0.21, 0.062, 0.34]} radius={0.014} smoothness={3} castShadow>
                <meshStandardMaterial color={idx === 0 ? '#181A1E' : '#DCDEDB'} roughness={0.42} metalness={0.2} />
              </RoundedBox>
              {idx === 0 && (
                <mesh position={[0, 0.032, 0]}>
                  <cylinderGeometry args={[0.04, 0.04, 0.005, 16]} />
                  <meshStandardMaterial color="#FF4D1A" emissive="#FF4D1A" emissiveIntensity={1.6} toneMapped={false} />
                </mesh>
              )}
            </group>
          ))}
        </group>

        {/* 2 Chrome Bat-Handle Toggle Switches */}
        {[
          { x: -0.34, angle: rpm === 45 ? -0.44 : 0.44 },
          { x: 0.02, angle: crackleOn ? -0.44 : 0.44 },
        ].map((t, idx) => (
          <group key={`tog-${idx}`} position={[t.x, 0.006, 0.68]}>
            <RoundedBox args={[0.18, 0.018, 0.22]} radius={0.008} smoothness={2}>
              <meshStandardMaterial color="#15171A" roughness={0.62} metalness={0.35} />
            </RoundedBox>
            <mesh position={[0, 0.018, 0]}>
              <cylinderGeometry args={[0.048, 0.056, 0.028, 6]} />
              <meshStandardMaterial color="#C8CBD0" metalness={0.94} roughness={0.2} />
            </mesh>
            <group position={[0, 0.025, 0]} rotation={[t.angle, 0, 0]}>
              <mesh position={[0, 0.07, 0]} castShadow>
                <cylinderGeometry args={[0.022, 0.014, 0.14, 14]} />
                <meshStandardMaterial color="#E6E8EB" metalness={0.96} roughness={0.14} />
              </mesh>
              <mesh position={[0, 0.14, 0]}>
                <sphereGeometry args={[0.024, 12, 12]} />
                <meshStandardMaterial color="#E6E8EB" metalness={0.96} roughness={0.14} />
              </mesh>
            </group>
          </group>
        ))}

        {/* PLAY & STOP Transport Keycaps */}
        <group position={[-0.16, 0.004, 1.12]}>
          <RoundedBox args={[0.68, 0.016, 0.34]} radius={0.01} smoothness={3} receiveShadow>
            <meshStandardMaterial color="#121417" roughness={0.72} metalness={0.22} />
          </RoundedBox>
          <group position={[-0.18, 0.044, 0]}>
            <RoundedBox args={[0.28, 0.068, 0.26]} radius={0.016} smoothness={3} castShadow>
              <meshStandardMaterial color="#17191D" roughness={0.4} metalness={0.26} />
            </RoundedBox>
            <mesh position={[0, 0.036, -0.065]}>
              <boxGeometry args={[0.13, 0.006, 0.02]} />
              <meshStandardMaterial color="#FF4D1A" emissive="#FF4D1A" emissiveIntensity={isPlaying ? 2.2 : 0.45} toneMapped={false} />
            </mesh>
          </group>
          <group position={[0.18, 0.044, 0]}>
            <RoundedBox args={[0.28, 0.068, 0.26]} radius={0.016} smoothness={3} castShadow>
              <meshStandardMaterial color="#D6D8DB" roughness={0.38} metalness={0.28} />
            </RoundedBox>
            <mesh position={[0, 0.036, 0]}>
              <boxGeometry args={[0.068, 0.005, 0.068]} />
              <meshStandardMaterial color="#181A1E" roughness={0.5} />
            </mesh>
          </group>
        </group>

        {/* Linear Orange Gain Fader */}
        <mesh position={[0.35, 0.004, 0.93]} receiveShadow>
          <boxGeometry args={[0.072, 0.016, 0.82]} />
          <meshStandardMaterial color="#0D0E10" roughness={0.82} />
        </mesh>
        <group position={[0.35, 0.052, faderZ]}>
          <RoundedBox args={[0.2, 0.095, 0.14]} radius={0.016} smoothness={3} castShadow>
            <meshStandardMaterial color="#FF4D1A" roughness={0.32} metalness={0.18} />
          </RoundedBox>
          <mesh position={[0, 0.049, 0]}>
            <boxGeometry args={[0.196, 0.005, 0.018]} />
            <meshStandardMaterial color="#121315" roughness={0.45} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/**
 * Deterministic Remotion <ThreeCanvas> stage for rendering the real 3D TP-V1 Turntable.
 */
export const TPV1Stage3D: React.FC<TPV1Stage3DProps> = ({
  width,
  height,
  frame,
  darkMode = false,
  backgroundColor,
  platterAngle,
  tonearmProgress,
  finish,
  swapLift = 0,
  rpm = 33,
  crackleOn = true,
  volume = 0.78,
  oledMode = 'AUDIO',
  focusCountdown = '25:00',
  cameraPos,
  cameraTarget,
  fov = 34,
  style,
}) => {
  const bg = backgroundColor ?? (darkMode ? '#121315' : '#ECECE9');

  return (
    <ThreeCanvas
      width={Math.max(1, Math.round(width))}
      height={Math.max(1, Math.round(height))}
      shadows
      dpr={1}
      camera={{ fov, near: 0.1, far: 80, position: cameraPos }}
      gl={{
        antialias: true,
        preserveDrawingBuffer: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: darkMode ? 1.08 : 1.02,
      }}
      style={style}
    >
      <color attach="background" args={[bg]} />

      <DeterministicCamera position={cameraPos} target={cameraTarget} fov={fov} />

      {/* Studio Softbox Environment (baked once per mount) */}
      <Environment resolution={128} frames={1} environmentIntensity={darkMode ? 0.72 : 1.15}>
        {/* Soft studio cyclorama fill in light mode so brushed 6061 aluminum gleams bright silver */}
        {!darkMode && (
          <Lightformer
            form="ring"
            intensity={1.15}
            color="#F0F0ED"
            scale={[24, 24, 1]}
            position={[0, 4, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        )}
        <Lightformer
          form="rect"
          intensity={darkMode ? 2.0 : 3.2}
          color={darkMode ? '#E4E9F2' : '#FFFFFF'}
          scale={[14, 8, 1]}
          position={[0, 7.5, 0.5]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={darkMode ? 2.6 : 2.9}
          color={darkMode ? '#D9E4F5' : '#FAF9F5'}
          scale={[7, 3.2, 1]}
          position={[-6.5, 3.8, 4.4]}
          target={[0, 0.3, 0]}
        />
        <Lightformer
          form="rect"
          intensity={darkMode ? 3.6 : 2.4}
          color={darkMode ? '#FFE6D6' : '#FFF8F2'}
          scale={[6, 2.6, 1]}
          position={[6.8, 3.2, -3.6]}
          target={[0.6, 0.4, 0]}
        />
        <Lightformer
          form="rect"
          intensity={darkMode ? 0.9 : 1.75}
          color="#F5F5F3"
          scale={[10, 2.0, 1]}
          position={[0.4, 1.4, 7.2]}
          target={[0, 0.25, 0]}
        />
      </Environment>

      <hemisphereLight
        args={[
          darkMode ? '#9BA8BC' : '#F8F8F5',
          darkMode ? '#14161A' : '#D9DAD6',
          darkMode ? 0.35 : 0.68,
        ]}
      />

      <directionalLight
        position={[-4.8, 7.8, 4.6]}
        intensity={darkMode ? 1.45 : 1.8}
        color={darkMode ? '#EAF0FA' : '#FFFDF9'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      <directionalLight
        position={[5.8, 3.8, -4.2]}
        intensity={darkMode ? 1.2 : 0.65}
        color={darkMode ? '#FFC9AD' : '#EBF0F7'}
      />

      {/* Lightweight Zero-FBO Ground Shadow Catcher */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 18]} />
        <shadowMaterial transparent opacity={darkMode ? 0.48 : 0.22} />
      </mesh>

      <DeterministicTPV1Model
        frame={frame}
        darkMode={darkMode}
        platterAngle={platterAngle}
        tonearmProgress={tonearmProgress}
        finish={finish}
        swapLift={swapLift}
        rpm={rpm}
        crackleOn={crackleOn}
        volume={volume}
        oledMode={oledMode}
        focusCountdown={focusCountdown}
      />
    </ThreeCanvas>
  );
};
