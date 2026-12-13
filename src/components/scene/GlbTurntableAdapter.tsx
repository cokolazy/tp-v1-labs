import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useTurntableStore } from '../../store/useTurntableStore';
import { audioEngine } from '../../audio/AudioEngine';
import { OledDisplayController } from './OledTexture';
import { TP_V1_Model } from './TP_V1_Model';

const DEFAULT_MODEL_URL = '/models/tp-v1.glb';
const DRACO_DECODER_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

const REST_YAW = -0.068;
const REST_PITCH = -0.028;
const LIFT_PITCH = -0.115;
const PLAY_PITCH = 0.0;
const GROOVE_OUTER_YAW = -0.37;
const GROOVE_INNER_YAW = -0.57;

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class GlbErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface GlbModelInstanceProps {
  url: string;
}

/**
 * Draco-enabled GLB turntable rig.
 * Binds standard named Blender scene nodes (`Platter`, `TonearmYaw`, `TonearmPitch`,
 * `OledScreen`, `FaderCap`) to Zustand playback inertia, tonearm kinematics, and live OLED texture.
 */
function GlbModelInstance({ url }: GlbModelInstanceProps) {
  const { scene } = useGLTF(url, DRACO_DECODER_URL);
  const togglePlay = useTurntableStore((s) => s.togglePlay);
  const oledController = useMemo(() => new OledDisplayController(512, 360), []);

  const clonedScene = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return root;
  }, [scene]);

  const refs = useMemo(() => {
    const platter = clonedScene.getObjectByName('Platter') ?? null;
    const tonearmYaw =
      clonedScene.getObjectByName('TonearmYaw') ??
      clonedScene.getObjectByName('TonearmPivot') ??
      null;
    const tonearmPitch =
      clonedScene.getObjectByName('TonearmPitch') ??
      clonedScene.getObjectByName('TonearmArm') ??
      null;
    const oledMesh = clonedScene.getObjectByName('OledScreen');
    return {
      platter,
      tonearmYaw,
      tonearmPitch,
      oledMesh: oledMesh instanceof THREE.Mesh ? oledMesh : null,
    };
  }, [clonedScene]);

  // Attach live CanvasTexture to `OledScreen` mesh if present in the Blender GLB
  useEffect(() => {
    oledController.forceRefresh();
    const oledMat = new THREE.MeshStandardMaterial({
      color: '#000000',
      emissive: '#FFFFFF',
      emissiveMap: oledController.texture,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.05,
      toneMapped: false,
    });
    if (refs.oledMesh) {
      refs.oledMesh.material = oledMat;
    }
    return () => {
      oledMat.dispose();
      oledController.dispose();
    };
  }, [oledController, refs.oledMesh]);

  const angularVelocityRef = useRef(0);
  const armPhaseRef = useRef<'REST' | 'LIFTING' | 'SWINGING' | 'DROPPING' | 'TRACKING'>('REST');
  const lastPulseSeqRef = useRef(0);
  const pulseStrengthRef = useRef(0);
  const pulseLabelRef = useRef('');

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useTurntableStore.getState();

    // Platter spin inertia
    const targetRad = state.isPlaying
      ? ((state.rpm === 33 ? 33.33 : 45.0) * Math.PI * 2) / 60
      : 0;
    angularVelocityRef.current = THREE.MathUtils.lerp(
      angularVelocityRef.current,
      targetRad,
      1 - Math.exp(-(state.isPlaying ? 4.4 : 1.75) * dt)
    );
    if (refs.platter && angularVelocityRef.current > 0.0004) {
      refs.platter.rotation.y -= angularVelocityRef.current * dt;
    }

    // Tonearm sync + stylus landing handshake
    const activeTrack = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
    const liveElapsed = audioEngine.getIsPlaying() ? audioEngine.getElapsedSec() : state.elapsedSec;
    const progress =
      activeTrack.durationSec > 0 ? Math.min(1, Math.max(0, liveElapsed / activeTrack.durationSec)) : 0;
    const grooveYaw = THREE.MathUtils.lerp(GROOVE_OUTER_YAW, GROOVE_INNER_YAW, progress);

    if (refs.tonearmYaw && refs.tonearmPitch) {
      let yaw = refs.tonearmYaw.rotation.y;
      let pitch = refs.tonearmPitch.rotation.x;

      if (state.isPlaying) {
        if (armPhaseRef.current === 'REST') armPhaseRef.current = 'LIFTING';
        if (armPhaseRef.current === 'LIFTING') {
          pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-11 * dt));
          if (pitch <= LIFT_PITCH + 0.012) armPhaseRef.current = 'SWINGING';
        } else if (armPhaseRef.current === 'SWINGING') {
          yaw = THREE.MathUtils.lerp(yaw, grooveYaw, 1 - Math.exp(-7 * dt));
          if (Math.abs(yaw - grooveYaw) < 0.014) armPhaseRef.current = 'DROPPING';
        } else if (armPhaseRef.current === 'DROPPING') {
          pitch = THREE.MathUtils.lerp(pitch, PLAY_PITCH, 1 - Math.exp(-8 * dt));
          if (pitch >= PLAY_PITCH - 0.008) {
            pitch = PLAY_PITCH;
            armPhaseRef.current = 'TRACKING';
            state.onStylusLanded();
          }
        } else {
          yaw = THREE.MathUtils.lerp(yaw, grooveYaw, 1 - Math.exp(-5 * dt));
          pitch = PLAY_PITCH;
        }
      } else {
        pitch = THREE.MathUtils.lerp(pitch, REST_PITCH, 1 - Math.exp(-9 * dt));
        yaw = THREE.MathUtils.lerp(yaw, REST_YAW, 1 - Math.exp(-7 * dt));
        if (Math.abs(yaw - REST_YAW) < 0.015) {
          armPhaseRef.current = 'REST';
          state.onTonearmSeated();
        }
      }

      const maxDownward = yaw > -0.22 ? REST_PITCH : PLAY_PITCH;
      refs.tonearmYaw.rotation.y = yaw;
      refs.tonearmPitch.rotation.x = Math.min(maxDownward, Math.max(LIFT_PITCH - 0.01, pitch));
    } else if (state.isPlaying && !state.stylusOnVinyl) {
      // Fallback if custom GLB omits named tonearm nodes
      state.onStylusLanded();
    }

    // OLED pulse + 60 FPS FFT update
    if (state.oledPulse && state.oledPulse.seq !== lastPulseSeqRef.current) {
      lastPulseSeqRef.current = state.oledPulse.seq;
      pulseStrengthRef.current = 1.0;
      pulseLabelRef.current = state.oledPulse.label;
    } else if (pulseStrengthRef.current > 0) {
      pulseStrengthRef.current = Math.max(0, pulseStrengthRef.current - dt * 0.72);
    }

    oledController.update({
      oledMode: state.oledMode,
      isPlaying: state.isPlaying,
      deckPhase: state.deckPhase,
      rpm: state.rpm,
      trackTitle: activeTrack.title,
      elapsedSec: liveElapsed,
      durationSec: activeTrack.durationSec,
      volume: state.volume,
      crackleOn: state.crackleOn,
      spectrumBins: audioEngine.latestBins,
      focusPhase: state.focusPhase,
      focusSessionCount: state.focusSessionCount,
      focusRemainingSec: state.focusRemainingSec,
      focusTotalSec: state.focusTotalSec,
      focusRunning: state.focusRunning,
      autoStopOnFocusEnd: state.autoStopOnFocusEnd,
      pulseIntensity: pulseStrengthRef.current,
      pulseLabel: pulseLabelRef.current,
    });
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    togglePlay();
  };

  return <primitive object={clonedScene} onClick={handleClick} />;
}

export interface GlbTurntableAdapterProps {
  modelUrl?: string;
  forceGlb?: boolean;
}

/**
 * Optional Draco GLB swap adapter for `public/models/tp-v1.glb`.
 * Detects at build/dev time via `__HAS_CUSTOM_GLB__` (or `?model=glb` / `forceGlb`)
 * and falls back cleanly to the procedural `<TP_V1_Model />` with zero 404 network noise.
 */
export function GlbTurntableAdapter({
  modelUrl = DEFAULT_MODEL_URL,
  forceGlb = false,
}: GlbTurntableAdapterProps) {
  const queryRequested =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('model') === 'glb';

  const shouldLoadGlb = forceGlb || queryRequested || __HAS_CUSTOM_GLB__;

  if (!shouldLoadGlb) {
    return <TP_V1_Model />;
  }

  return (
    <GlbErrorBoundary fallback={<TP_V1_Model />}>
      <Suspense fallback={<TP_V1_Model />}>
        <GlbModelInstance url={modelUrl} />
      </Suspense>
    </GlbErrorBoundary>
  );
}
