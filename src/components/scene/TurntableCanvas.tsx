import { Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useTurntableStore, type CameraPreset } from '../../store/useTurntableStore';
import { StudioLighting } from './StudioLighting';
import { PostEffects } from './PostEffects';
import { GlbTurntableAdapter } from './GlbTurntableAdapter';
import { ModularAccessories } from './ModularAccessories';
import { registerStageSnapshotCapture } from '../../utils/PressingCardExporter';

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
  const activeModule = useTurntableStore((s) => s.activeModule);
  const isDraggingHardware = useTurntableStore((s) => s.isDraggingHardware);
  const setCameraAngles = useTurntableStore((s) => s.setCameraAngles);

  const isLerpingRef = useRef(false);
  const prevTriggerRef = useRef(cameraPresetTrigger);
  const prevExplodedRef = useRef(exploded);
  const prevModuleRef = useRef(activeModule);
  const goalPosRef = useRef(new THREE.Vector3());
  const goalTargetRef = useRef(new THREE.Vector3(0.05, 0.26, 0.04));
  const offsetVecRef = useRef(new THREE.Vector3());
  const lastTelemetryRef = useRef({ az: 42, el: 18 });

  const isPortraitMobile = size.width < 640;
  const distanceScale = isPortraitMobile ? 1.52 : size.width < 1024 ? 1.16 : 1.0;

  const computeEffectivePose = (
    preset: CameraPreset,
    isExploded: boolean,
    hasSideModule: boolean
  ): CameraPresetPose => {
    const base = PRESET_POSES[preset];
    // Center combined turntable + docked module (x: -2.30..+3.68, center=+0.69) with +17% pull-back
    const modOffsetX = hasSideModule ? (preset === 'STYLUS' ? 0.16 : 0.72) : 0;
    const modDistMult = hasSideModule ? (preset === 'STYLUS' ? 1.06 : 1.17) : 1.0;

    if (!isExploded) {
      return {
        azimuthDeg: base.azimuthDeg,
        elevationDeg: base.elevationDeg,
        distance: base.distance * modDistMult,
        target: [base.target[0] + modOffsetX, base.target[1], base.target[2]],
      };
    }

    // Pull back and elevate target cleanly so the full 7-layer exploded stack fits inside 100vh
    if (preset === 'TOP') {
      return {
        azimuthDeg: 28,
        elevationDeg: 38,
        distance: base.distance * 1.24 * modDistMult,
        target: [modOffsetX, 0.56, 0.04],
      };
    }
    return {
      azimuthDeg: preset === 'STYLUS' ? 48 : base.azimuthDeg,
      elevationDeg: Math.min(28, base.elevationDeg + 4),
      distance: (preset === 'STYLUS' ? 6.6 : base.distance * 1.26) * modDistMult,
      target: [base.target[0] + modOffsetX, base.target[1] + 0.34, base.target[2]],
    };
  };

  // Set initial pose immediately on mount and cleanly adapt if viewport crosses mobile/desktop breakpoint
  useEffect(() => {
    const state = useTurntableStore.getState();
    const pose = computeEffectivePose(
      state.cameraPreset,
      state.exploded,
      state.activeModule !== 'NONE'
    );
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

  // Smoothly lerp camera whenever preset changes, Exploded View toggles, or a side module docks
  useEffect(() => {
    const triggerChanged = cameraPresetTrigger !== prevTriggerRef.current;
    const explodedChanged = exploded !== prevExplodedRef.current;
    const moduleChanged = activeModule !== prevModuleRef.current;
    prevTriggerRef.current = cameraPresetTrigger;
    prevExplodedRef.current = exploded;
    prevModuleRef.current = activeModule;

    if (!triggerChanged && !explodedChanged && !moduleChanged) return;

    const pose = computeEffectivePose(cameraPreset, exploded, activeModule !== 'NONE');
    computeSphericalPosition(pose, distanceScale, goalPosRef.current);
    goalTargetRef.current.set(
      pose.target[0],
      pose.target[1] - (isPortraitMobile ? 0.12 : 0),
      pose.target[2]
    );
    isLerpingRef.current = true;
  }, [cameraPreset, cameraPresetTrigger, exploded, activeModule, distanceScale, isPortraitMobile]);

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

function StageSnapshotBridge() {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    registerStageSnapshotCapture(() => {
      gl.setRenderTarget(null);
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/png');
    });
    return () => {
      registerStageSnapshotCapture(null);
    };
  }, [gl, scene, camera]);

  return null;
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
  const setStageVisible = useTurntableStore((s) => s.setStageVisible);
  const isDark = theme === 'dark';

  const containerRef = useRef<HTMLDivElement>(null);
  const [isStageVisible, setLocalStageVisible] = useState(true);

  // Pause 3D WebGL render loop, N8AO, Bloom & OLED redraws completely when #stage scrolls off-screen
  useEffect(() => {
    const targetEl = document.getElementById('stage') ?? containerRef.current;
    if (!targetEl || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting;
        setLocalStageVisible(visible);
        setStageVisible(visible);
      },
      {
        threshold: 0.01,
        rootMargin: '120px 0px',
      }
    );

    observer.observe(targetEl);
    return () => {
      observer.disconnect();
    };
  }, [setStageVisible]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        frameloop={isStageVisible ? 'always' : 'demand'}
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
          <ModularAccessories />
          <CameraRig />
          <PostEffects />
          <StageSnapshotBridge />
          <SceneReadySignal />
        </Suspense>
      </Canvas>
    </div>
  );
}
