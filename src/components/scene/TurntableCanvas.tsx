import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useTurntableStore, type CameraPreset } from '../../store/useTurntableStore';
import { StudioLighting } from './StudioLighting';
import { PostEffects } from './PostEffects';
import { GlbTurntableAdapter } from './GlbTurntableAdapter';

interface CameraPresetPose {
  azimuthDeg: number;
  elevationDeg: number;
  distance: number;
  target: [number, number, number];
}

const PRESET_POSES: Record<CameraPreset, CameraPresetPose> = {
  HERO: {
    azimuthDeg: 42,
    elevationDeg: 18,
    distance: 8.15,
    target: [0.04, 0.22, 0.05],
  },
  TOP: {
    azimuthDeg: 0,
    elevationDeg: 78,
    distance: 8.2,
    target: [0.0, 0.3, 0.0],
  },
  STYLUS: {
    azimuthDeg: 64,
    elevationDeg: 12,
    distance: 3.55,
    target: [-0.08, 0.56, 0.42],
  },
};

function computeSphericalPosition(
  pose: CameraPresetPose,
  distanceScale: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(pose.azimuthDeg);
  const el = THREE.MathUtils.degToRad(pose.elevationDeg);
  const r = pose.distance * distanceScale;
  const cosEl = Math.cos(el);

  return out.set(
    pose.target[0] + r * cosEl * Math.sin(az),
    pose.target[1] + r * Math.sin(el),
    pose.target[2] + r * cosEl * Math.cos(az)
  );
}

function CameraRig() {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  const cameraPreset = useTurntableStore((s) => s.cameraPreset);
  const cameraPresetTrigger = useTurntableStore((s) => s.cameraPresetTrigger);
  const exploded = useTurntableStore((s) => s.exploded);
  const isDraggingHardware = useTurntableStore((s) => s.isDraggingHardware);
  const setCameraAngles = useTurntableStore((s) => s.setCameraAngles);

  const isLerpingRef = useRef(false);
  const prevTriggerRef = useRef(cameraPresetTrigger);
  const prevExplodedRef = useRef(exploded);
  const goalPosRef = useRef(new THREE.Vector3());
  const goalTargetRef = useRef(new THREE.Vector3(0.05, 0.26, 0.04));
  const offsetVecRef = useRef(new THREE.Vector3());
  const lastTelemetryRef = useRef({ az: 42, el: 18 });

  const isPortraitMobile = size.width < 640;
  const distanceScale = isPortraitMobile ? 1.52 : size.width < 1024 ? 1.16 : 1.0;

  const computeEffectivePose = (preset: CameraPreset, isExploded: boolean): CameraPresetPose => {
    const base = PRESET_POSES[preset];
    if (!isExploded) return base;
    // Pull back and elevate target cleanly so the full 7-layer exploded stack fits inside 100vh
    if (preset === 'TOP') {
      return {
        azimuthDeg: 28,
        elevationDeg: 38,
        distance: base.distance * 1.24,
        target: [0.0, 0.56, 0.04],
      };
    }
    return {
      azimuthDeg: preset === 'STYLUS' ? 48 : base.azimuthDeg,
      elevationDeg: Math.min(28, base.elevationDeg + 4),
      distance: preset === 'STYLUS' ? 6.6 : base.distance * 1.26,
      target: [base.target[0], base.target[1] + 0.34, base.target[2]],
    };
  };

  // Set initial pose immediately on mount and cleanly adapt if viewport crosses mobile/desktop breakpoint
  useEffect(() => {
    const state = useTurntableStore.getState();
    const pose = computeEffectivePose(state.cameraPreset, state.exploded);
    computeSphericalPosition(pose, distanceScale, goalPosRef.current);
    goalTargetRef.current.set(
      pose.target[0],
      pose.target[1] - (isPortraitMobile ? 0.12 : 0),
      pose.target[2]
    );
    camera.position.copy(goalPosRef.current);
    if (controlsRef.current) {
      controlsRef.current.target.copy(goalTargetRef.current);
      controlsRef.current.update();
    }
  }, [camera, distanceScale, isPortraitMobile]);

  // Smoothly lerp camera whenever preset changes OR Exploded View is toggled
  useEffect(() => {
    const triggerChanged = cameraPresetTrigger !== prevTriggerRef.current;
    const explodedChanged = exploded !== prevExplodedRef.current;
    prevTriggerRef.current = cameraPresetTrigger;
    prevExplodedRef.current = exploded;

    if (!triggerChanged && !explodedChanged) return;

    const pose = computeEffectivePose(cameraPreset, exploded);
    computeSphericalPosition(pose, distanceScale, goalPosRef.current);
    goalTargetRef.current.set(
      pose.target[0],
      pose.target[1] - (isPortraitMobile ? 0.12 : 0),
      pose.target[2]
    );
    isLerpingRef.current = true;
  }, [cameraPreset, cameraPresetTrigger, exploded, distanceScale, isPortraitMobile]);

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(rawDelta, 0.05);

    if (isLerpingRef.current) {
      const alpha = 1 - Math.exp(-7.5 * dt);
      camera.position.lerp(goalPosRef.current, alpha);
      controls.target.lerp(goalTargetRef.current, alpha);
      controls.update();

      if (
        camera.position.distanceToSquared(goalPosRef.current) < 0.0004 &&
        controls.target.distanceToSquared(goalTargetRef.current) < 0.0004
      ) {
        camera.position.copy(goalPosRef.current);
        controls.target.copy(goalTargetRef.current);
        controls.update();
        isLerpingRef.current = false;
      }
    }

    // Stream live spherical camera angles (CAM XX° / YY°) only when angle delta >= 1° (zero idle re-renders)
    const offset = offsetVecRef.current.copy(camera.position).sub(controls.target);
    const horizDist = Math.hypot(offset.x, offset.z);
    const rawAz = THREE.MathUtils.radToDeg(Math.atan2(offset.x, offset.z));
    const rawEl = THREE.MathUtils.radToDeg(Math.atan2(offset.y, horizDist));

    if (
      Math.abs(rawAz - lastTelemetryRef.current.az) >= 1.0 ||
      Math.abs(rawEl - lastTelemetryRef.current.el) >= 1.0
    ) {
      const nextAz = Math.round(rawAz);
      const nextEl = Math.round(rawEl);
      lastTelemetryRef.current.az = nextAz;
      lastTelemetryRef.current.el = nextEl;
      setCameraAngles(nextAz, nextEl);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isDraggingHardware}
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={2.8}
      maxDistance={18.5}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI / 2 - 0.06}
      onStart={() => {
        isLerpingRef.current = false;
      }}
    />
  );
}

function SceneReadySignal() {
  const markSceneReady = useTurntableStore((s) => s.markSceneReady);
  const frameCountRef = useRef(0);
  const signaledRef = useRef(false);

  useFrame(() => {
    if (signaledRef.current) return;
    frameCountRef.current += 1;
    if (frameCountRef.current >= 2) {
      signaledRef.current = true;
      markSceneReady();
    }
  });

  return null;
}

export function TurntableCanvas() {
  const theme = useTurntableStore((s) => s.theme);
  const isDark = theme === 'dark';

  return (
    <div className="w-full h-full cursor-grab active:cursor-grabbing touch-none">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 34, near: 0.1, far: 80, position: [5.22, 2.74, 5.81] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          const handleContextLost = (e: Event) => {
            e.preventDefault();
          };
          canvas.addEventListener('webglcontextlost', handleContextLost, false);
        }}
      >
        <color attach="background" args={[isDark ? '#131417' : '#F1F1EE']} />
        <Suspense fallback={null}>
          <StudioLighting />
          <GlbTurntableAdapter />
          <CameraRig />
          <PostEffects />
          <SceneReadySignal />
        </Suspense>
      </Canvas>
    </div>
  );
}
