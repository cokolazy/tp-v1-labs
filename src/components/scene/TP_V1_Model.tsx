import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import {
  useTurntableStore,
  type DiscFinish,
  type KeycapId,
} from '../../store/useTurntableStore';
import { audioEngine } from '../../audio/AudioEngine';
import { foleyEngine } from '../../audio/FoleyEngine';
import {
  CHASSIS_PBR_PRESETS,
  createAluminumTextures,
  createCenterLabelTexture,
  createControlSilkscreenTexture,
  createDeckSilkscreenTexture,
  createVinylGrooveTextures,
} from './proceduralMaps';
import { OledDisplayController } from './OledTexture';

const MODULE_B_X = 1.6125;
const DECK_TOP_Y = 0.48;
const PLATTER_POS: [number, number, number] = [-0.84, 0.545, 0.04];

// Tonearm 2-stage mechanical kinematics constants
// Note: arm extends along +Z, so NEGATIVE X-rotation lifts the cartridge UPWARD (+Y).
const REST_YAW = -0.068;
const REST_PITCH = -0.028; // Gently seated on U-cradle top (world wand bottom y=0.692)
const LIFT_PITCH = -0.115; // High safe clearance above platter, clamp & cradle
const PLAY_PITCH = 0.0; // Stylus diamond tip flush with vinyl groove surface (y=0.572)
const PAUSE_HOVER_PITCH = -0.075; // Safe hover directly above paused groove
const GROOVE_OUTER_YAW = -0.37;
const GROOVE_INNER_YAW = -0.57;

// Tactile keycap travel clamp (never sinks below recessed well floor)
const KEYCAP_PRESS_TRAVEL = -0.013;

// Linear fader Z bounds (volume 0 -> +1.28, volume 1 -> +0.58)
const FADER_Z_MIN = 0.58;
const FADER_Z_MAX = 1.28;
const FADER_SPAN = FADER_Z_MAX - FADER_Z_MIN;

type ArmMotionState =
  | 'REST'
  | 'LIFTING_IN'
  | 'SWINGING_IN'
  | 'DROPPING'
  | 'TRACKING'
  | 'PAUSED_HOVER'
  | 'LIFTING_OUT'
  | 'SWINGING_OUT'
  | 'SEATING';

type SwapMotionStage =
  | 'IDLE'
  | 'WAIT_ARM_CLEAR'
  | 'EJECT_LIFT'
  | 'EJECT_SLIDE'
  | 'INSERT_SLIDE'
  | 'DROP_FALL'
  | 'SETTLE_BOUNCE';

const FINISH_CYCLE: DiscFinish[] = ['SILVER', 'ORANGE', 'CHARCOAL', 'CLEAR', 'SPLATTER'];

const FINISH_MATERIALS: Record<
  DiscFinish,
  {
    color: string;
    metalness: number;
    roughness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    anisotropy: number;
    bumpScale: number;
    rimColor: string;
    transmission?: number;
    opacity?: number;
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
  CLEAR: {
    color: '#F2F5F8',
    metalness: 0.04,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    anisotropy: 0.55,
    bumpScale: 0.007,
    rimColor: '#DCE2E8',
    transmission: 0.84,
    opacity: 0.9,
  },
  SPLATTER: {
    color: '#EAE9E4',
    metalness: 0.1,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    anisotropy: 0.72,
    bumpScale: 0.009,
    rimColor: '#FF4D1A',
  },
};

interface FastenerSharedResources {
  socketGeo: THREE.CylinderGeometry;
  headGeo: THREE.CylinderGeometry;
  socketMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
}

interface FastenerProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  shared: FastenerSharedResources;
}

function HexFastener({ position, rotation = [0, 0, 0], shared }: FastenerProps) {
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={shared.socketGeo} material={shared.socketMat} />
      <mesh position={[0, 0.004, 0]} geometry={shared.headGeo} material={shared.headMat} />
    </group>
  );
}

export function TP_V1_Model() {
  const { camera, gl } = useThree();

  const isPlaying = useTurntableStore((s) => s.isPlaying);
  const deckPhase = useTurntableStore((s) => s.deckPhase);
  const stylusOnVinyl = useTurntableStore((s) => s.stylusOnVinyl);
  const rpm = useTurntableStore((s) => s.rpm);
  const crackleOn = useTurntableStore((s) => s.crackleOn);
  const volume = useTurntableStore((s) => s.volume);
  const finish = useTurntableStore((s) => s.finish);
  const chassisColor = useTurntableStore((s) => s.chassisColor);
  const theme = useTurntableStore((s) => s.theme);

  const togglePlay = useTurntableStore((s) => s.togglePlay);
  const stop = useTurntableStore((s) => s.stop);
  const toggleRpm = useTurntableStore((s) => s.toggleRpm);
  const toggleCrackle = useTurntableStore((s) => s.toggleCrackle);
  const setFinish = useTurntableStore((s) => s.setFinish);
  const prevTrack = useTurntableStore((s) => s.prevTrack);
  const nextTrack = useTurntableStore((s) => s.nextTrack);
  const setVolume = useTurntableStore((s) => s.setVolume);
  const setDraggingHardware = useTurntableStore((s) => s.setDraggingHardware);
  const triggerKeyPulse = useTurntableStore((s) => s.triggerKeyPulse);

  const [hoveredControl, setHoveredControl] = useState<'none' | 'pointer' | 'fader'>('none');
  const [displayedFinish, setDisplayedFinish] = useState<DiscFinish>(finish);

  useEffect(() => {
    if (hoveredControl === 'fader') {
      document.body.style.cursor = 'ns-resize';
    } else if (hoveredControl === 'pointer') {
      document.body.style.cursor = 'pointer';
    } else {
      document.body.style.cursor = 'auto';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredControl]);

  // Procedural PBR texture sets & shared fastener resources (StrictMode-safe cleanup)
  const aluTextures = useMemo(() => createAluminumTextures(), []);
  const vinylTextures = useMemo(() => createVinylGrooveTextures(), []);
  const deckSilkscreen = useMemo(() => createDeckSilkscreenTexture(chassisColor), [chassisColor]);
  const controlSilkscreen = useMemo(
    () => createControlSilkscreenTexture(chassisColor),
    [chassisColor]
  );
  const oledController = useMemo(() => new OledDisplayController(512, 360), []);
  const centerLabelTexture = useMemo(
    () => createCenterLabelTexture(displayedFinish),
    [displayedFinish]
  );

  const fastenerShared = useMemo<FastenerSharedResources>(
    () => ({
      socketGeo: new THREE.CylinderGeometry(0.032, 0.032, 0.008, 16),
      headGeo: new THREE.CylinderGeometry(0.022, 0.022, 0.006, 6),
      socketMat: new THREE.MeshStandardMaterial({
        color: '#181A1D',
        metalness: 0.6,
        roughness: 0.5,
      }),
      headMat: new THREE.MeshStandardMaterial({
        color: '#AEB2B7',
        metalness: 0.92,
        roughness: 0.25,
      }),
    }),
    []
  );

  useEffect(() => {
    aluTextures.bumpMap.needsUpdate = true;
    aluTextures.roughnessMap.needsUpdate = true;
    vinylTextures.bumpMap.needsUpdate = true;
    vinylTextures.roughnessMap.needsUpdate = true;
    vinylTextures.anisotropyMap.needsUpdate = true;
    oledController.forceRefresh();

    return () => {
      aluTextures.dispose();
      vinylTextures.dispose();
      oledController.dispose();
      fastenerShared.socketGeo.dispose();
      fastenerShared.headGeo.dispose();
      fastenerShared.socketMat.dispose();
      fastenerShared.headMat.dispose();
    };
  }, [aluTextures, vinylTextures, oledController, fastenerShared]);

  useEffect(() => {
    deckSilkscreen.needsUpdate = true;
    controlSilkscreen.needsUpdate = true;
    return () => {
      deckSilkscreen.dispose();
      controlSilkscreen.dispose();
    };
  }, [deckSilkscreen, controlSilkscreen]);

  useEffect(() => {
    centerLabelTexture.needsUpdate = true;
    return () => {
      centerLabelTexture.dispose();
    };
  }, [centerLabelTexture]);

  // Animated mechanical refs
  const platterSkirtRef = useRef<THREE.Group>(null);
  const vinylSwapRef = useRef<THREE.Group>(null);
  const vinylSpinRef = useRef<THREE.Group>(null);
  const tonearmYawRef = useRef<THREE.Group>(null);
  const tonearmPitchRef = useRef<THREE.Group>(null);
  const rpmToggleRef = useRef<THREE.Group>(null);
  const crackleToggleRef = useRef<THREE.Group>(null);
  const faderCapRef = useRef<THREE.Group>(null);
  const oledMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lastOledPulseSeqRef = useRef(0);
  const oledPulseStrengthRef = useRef(0);
  const oledPulseLabelRef = useRef('');

  // Physical vinyl swap animation refs
  const displayedFinishRef = useRef<DiscFinish>(finish);
  const swapTargetFinishRef = useRef<DiscFinish>(finish);
  const swapStageRef = useRef<SwapMotionStage>('IDLE');
  const platterAngleRef = useRef(0);
  const dropVelYRef = useRef(0);
  const bounceTimeRef = useRef(0);

  // Keycap travel refs
  const keyRefs = useRef<Record<KeycapId, THREE.Group | null>>({
    PLAY: null,
    STOP: null,
    RECORD: null,
    MODE: null,
    SCAN: null,
    FM: null,
    CUE: null,
  });
  const keyBaseY: Record<KeycapId, number> = {
    PLAY: 0.044,
    STOP: 0.044,
    RECORD: 0.039,
    MODE: 0.039,
    SCAN: 0.039,
    FM: 0.039,
    CUE: 0.036,
  };
  const keyDepthRef = useRef<Record<KeycapId, number>>({
    PLAY: 0,
    STOP: 0,
    RECORD: 0,
    MODE: 0,
    SCAN: 0,
    FM: 0,
    CUE: 0,
  });
  const keyReleaseAtRef = useRef<Record<KeycapId, number>>({
    PLAY: 0,
    STOP: 0,
    RECORD: 0,
    MODE: 0,
    SCAN: 0,
    FM: 0,
    CUE: 0,
  });
  const lastKeyPulseSeqRef = useRef(0);

  // Platter & 2-stage tonearm physics refs
  const angularVelocityRef = useRef(0);
  const armStateRef = useRef<ArmMotionState>('REST');
  const lastStopNonceRef = useRef(0);
  const lastCueNonceRef = useRef(0);

  // Reusable raycasting objects for 3D linear GAIN fader dragging (zero per-event allocations)
  const dragActiveRef = useRef(false);
  const dragRaycasterRef = useRef(new THREE.Raycaster());
  const dragNdcRef = useRef(new THREE.Vector2());
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(DECK_TOP_Y + 0.052)));
  const dragHitRef = useRef(new THREE.Vector3());

  const updateVolumeFromClientPointer = useCallback(
    (clientX: number, clientY: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      dragNdcRef.current.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      dragRaycasterRef.current.setFromCamera(dragNdcRef.current, camera);

      if (dragRaycasterRef.current.ray.intersectPlane(dragPlaneRef.current, dragHitRef.current)) {
        const clampedZ = Math.max(FADER_Z_MIN, Math.min(FADER_Z_MAX, dragHitRef.current.z));
        const nextVol = (FADER_Z_MAX - clampedZ) / FADER_SPAN;
        setVolume(nextVol);
      }
    },
    [camera, gl, setVolume]
  );

  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      if (!dragActiveRef.current) return;
      updateVolumeFromClientPointer(e.clientX, e.clientY);
    };

    const onWindowPointerUp = () => {
      if (!dragActiveRef.current) return;
      dragActiveRef.current = false;
      setDraggingHardware(false);
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
    };
  }, [setDraggingHardware, updateVolumeFromClientPointer]);

  const handleFaderPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    audioEngine.unlock();
    foleyEngine.playKeycapClick('light');
    dragActiveRef.current = true;
    setDraggingHardware(true);
    const clampedZ = Math.max(FADER_Z_MIN, Math.min(FADER_Z_MAX, e.point.z));
    setVolume((FADER_Z_MAX - clampedZ) / FADER_SPAN);
  };

  // Per-frame physical simulation: inertia, 2-stage tonearm, key travel, toggles, fader, OLED
  useFrame((clockState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const nowSec = clockState.clock.elapsedTime;
    const state = useTurntableStore.getState();

    // ------------------------------------------------------------------
    // 0. Physical Vinyl Swap Interlock (Safe Arm Lift -> Slide Out -> Drop Bounce)
    // ------------------------------------------------------------------
    if (state.finish !== swapTargetFinishRef.current) {
      swapTargetFinishRef.current = state.finish;
    }

    if (
      swapStageRef.current === 'IDLE' &&
      swapTargetFinishRef.current !== displayedFinishRef.current
    ) {
      // Begin swap safely: pause audio/crackle & swing tonearm off platter if needed
      state.pauseForVinylSwap();
      const currentYaw = tonearmYawRef.current?.rotation.y ?? REST_YAW;
      if (currentYaw < -0.15 || armStateRef.current !== 'REST') {
        armStateRef.current = 'LIFTING_OUT';
        swapStageRef.current = 'WAIT_ARM_CLEAR';
      } else {
        foleyEngine.playVinylSleeveSlide('out');
        swapStageRef.current = 'EJECT_LIFT';
      }
    }

    const isSwapping = swapStageRef.current !== 'IDLE';

    // ------------------------------------------------------------------
    // 1. Platter Spin-Up / Coast-Down Inertia (33.33 vs 45.0 RPM)
    // ------------------------------------------------------------------
    const shouldSpinPlatter = state.isPlaying && !isSwapping;
    const targetRadPerSec = shouldSpinPlatter
      ? ((state.rpm === 33 ? 33.33 : 45.0) * Math.PI * 2) / 60
      : 0;
    const inertiaRate = shouldSpinPlatter ? 4.4 : isSwapping ? 5.5 : 1.75;
    angularVelocityRef.current = THREE.MathUtils.lerp(
      angularVelocityRef.current,
      targetRadPerSec,
      1 - Math.exp(-inertiaRate * dt)
    );
    if (angularVelocityRef.current > 0.0004) {
      platterAngleRef.current -= angularVelocityRef.current * dt;
      if (platterSkirtRef.current) {
        platterSkirtRef.current.rotation.y = platterAngleRef.current;
      }
      if (vinylSpinRef.current && !isSwapping) {
        vinylSpinRef.current.rotation.y = platterAngleRef.current;
      }
    }

    // ------------------------------------------------------------------
    // 1B. Vinyl Swap Translation, Tilt & Damped Settle Bounce
    // ------------------------------------------------------------------
    if (vinylSwapRef.current && isSwapping) {
      const vPos = vinylSwapRef.current.position;
      const vRot = vinylSwapRef.current.rotation;

      switch (swapStageRef.current) {
        case 'WAIT_ARM_CLEAR': {
          const armYaw = tonearmYawRef.current?.rotation.y ?? REST_YAW;
          if (armYaw > -0.15) {
            foleyEngine.playVinylSleeveSlide('out');
            swapStageRef.current = 'EJECT_LIFT';
          }
          break;
        }
        case 'EJECT_LIFT': {
          vPos.y = THREE.MathUtils.lerp(vPos.y, PLATTER_POS[1] + 0.34, 1 - Math.exp(-14 * dt));
          if (vPos.y >= PLATTER_POS[1] + 0.25) {
            swapStageRef.current = 'EJECT_SLIDE';
          }
          break;
        }
        case 'EJECT_SLIDE': {
          vPos.y = THREE.MathUtils.lerp(vPos.y, PLATTER_POS[1] + 0.34, 1 - Math.exp(-10 * dt));
          vPos.x = THREE.MathUtils.lerp(vPos.x, PLATTER_POS[0] - 3.3, 1 - Math.exp(-9.5 * dt));
          vRot.z = THREE.MathUtils.lerp(vRot.z, 0.14, 1 - Math.exp(-10 * dt));
          if (vPos.x <= PLATTER_POS[0] - 2.95) {
            displayedFinishRef.current = swapTargetFinishRef.current;
            setDisplayedFinish(swapTargetFinishRef.current);
            foleyEngine.playVinylSleeveSlide('in');
            swapStageRef.current = 'INSERT_SLIDE';
          }
          break;
        }
        case 'INSERT_SLIDE': {
          vPos.y = THREE.MathUtils.lerp(vPos.y, PLATTER_POS[1] + 0.34, 1 - Math.exp(-12 * dt));
          vPos.x = THREE.MathUtils.lerp(vPos.x, PLATTER_POS[0], 1 - Math.exp(-10.5 * dt));
          vRot.z = THREE.MathUtils.lerp(vRot.z, 0, 1 - Math.exp(-11 * dt));
          if (Math.abs(vPos.x - PLATTER_POS[0]) <= 0.025) {
            vPos.x = PLATTER_POS[0];
            vRot.z = 0;
            dropVelYRef.current = 0;
            swapStageRef.current = 'DROP_FALL';
          }
          break;
        }
        case 'DROP_FALL': {
          dropVelYRef.current -= 12.0 * dt;
          vPos.y += dropVelYRef.current * dt;
          if (vPos.y <= PLATTER_POS[1]) {
            vPos.y = PLATTER_POS[1];
            bounceTimeRef.current = 0;
            foleyEngine.playPlatterThud();
            swapStageRef.current = 'SETTLE_BOUNCE';
          }
          break;
        }
        case 'SETTLE_BOUNCE': {
          bounceTimeRef.current += dt;
          const t = bounceTimeRef.current;
          if (t < 0.16) {
            const offset = Math.abs(Math.sin(t * Math.PI * 12.5)) * 0.015 * Math.exp(-14 * t);
            vPos.y = PLATTER_POS[1] + offset;
          } else {
            vPos.set(PLATTER_POS[0], PLATTER_POS[1], PLATTER_POS[2]);
            vRot.set(0, 0, 0);
            swapStageRef.current = 'IDLE';
            state.setSwappingVinyl(false);
          }
          break;
        }
      }
    }

    // ------------------------------------------------------------------
    // 2. 2-Stage Damped Tonearm Kinematics (Lift -> Swing -> Drop)
    // ------------------------------------------------------------------
    if (state.stopNonce !== lastStopNonceRef.current) {
      lastStopNonceRef.current = state.stopNonce;
      if (armStateRef.current !== 'REST') {
        armStateRef.current = 'LIFTING_OUT';
      }
    }

    if (state.cueNonce !== lastCueNonceRef.current) {
      lastCueNonceRef.current = state.cueNonce;
      if (!isSwapping) {
        armStateRef.current = 'LIFTING_IN';
      }
    }

    const activeTrack = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
    const liveElapsed = audioEngine.getIsPlaying() ? audioEngine.getElapsedSec() : state.elapsedSec;
    const trackProgress =
      activeTrack.durationSec > 0
        ? Math.min(1, Math.max(0, liveElapsed / activeTrack.durationSec))
        : 0;
    const targetGrooveYaw = THREE.MathUtils.lerp(GROOVE_OUTER_YAW, GROOVE_INNER_YAW, trackProgress);

    if (tonearmYawRef.current && tonearmPitchRef.current) {
      let yaw = tonearmYawRef.current.rotation.y;
      let pitch = tonearmPitchRef.current.rotation.x;

      switch (armStateRef.current) {
        case 'REST': {
          yaw = THREE.MathUtils.lerp(yaw, REST_YAW, 1 - Math.exp(-10 * dt));
          pitch = THREE.MathUtils.lerp(pitch, REST_PITCH, 1 - Math.exp(-10 * dt));
          if (state.isPlaying && !isSwapping) {
            armStateRef.current = 'LIFTING_IN';
          }
          break;
        }
        case 'LIFTING_IN': {
          if (!state.isPlaying || isSwapping) {
            armStateRef.current = Math.abs(yaw - REST_YAW) < 0.08 ? 'SEATING' : 'LIFTING_OUT';
            break;
          }
          // Step 1: Lift strictly upward (more negative pitch) BEFORE swinging inward
          pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-11 * dt));
          if (pitch <= LIFT_PITCH + 0.012) {
            armStateRef.current = 'SWINGING_IN';
          }
          break;
        }
        case 'SWINGING_IN': {
          if (!state.isPlaying || isSwapping) {
            armStateRef.current = isSwapping ? 'LIFTING_OUT' : 'PAUSED_HOVER';
            break;
          }
          pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-12 * dt));
          yaw = THREE.MathUtils.lerp(yaw, targetGrooveYaw, 1 - Math.exp(-6.8 * dt));
          if (Math.abs(yaw - targetGrooveYaw) < 0.012) {
            armStateRef.current = 'DROPPING';
          }
          break;
        }
        case 'DROPPING': {
          if (!state.isPlaying || isSwapping) {
            armStateRef.current = isSwapping ? 'LIFTING_OUT' : 'PAUSED_HOVER';
            break;
          }
          yaw = THREE.MathUtils.lerp(yaw, targetGrooveYaw, 1 - Math.exp(-10 * dt));
          pitch = THREE.MathUtils.lerp(pitch, PLAY_PITCH, 1 - Math.exp(-7.5 * dt));
          if (pitch >= PLAY_PITCH - 0.007) {
            pitch = PLAY_PITCH;
            armStateRef.current = 'TRACKING';
            state.onStylusLanded();
          }
          break;
        }
        case 'TRACKING': {
          if (!state.isPlaying || isSwapping) {
            armStateRef.current = isSwapping ? 'LIFTING_OUT' : 'PAUSED_HOVER';
            break;
          }
          const grooveMicroBreath = Math.sin(platterAngleRef.current) * 0.0012;
          yaw = THREE.MathUtils.lerp(yaw, targetGrooveYaw + grooveMicroBreath, 1 - Math.exp(-5 * dt));
          pitch = THREE.MathUtils.lerp(pitch, PLAY_PITCH, 1 - Math.exp(-14 * dt));
          break;
        }
        case 'PAUSED_HOVER': {
          if (isSwapping) {
            armStateRef.current = 'LIFTING_OUT';
            break;
          }
          pitch = THREE.MathUtils.lerp(pitch, PAUSE_HOVER_PITCH, 1 - Math.exp(-10 * dt));
          if (state.isPlaying) {
            armStateRef.current = 'DROPPING';
          }
          break;
        }
        case 'LIFTING_OUT': {
          // Strict Stop Step 1: Lift vertically UPWARD FIRST to clear vinyl & platter completely
          pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-12 * dt));
          if (pitch <= LIFT_PITCH + 0.012) {
            armStateRef.current = 'SWINGING_OUT';
          }
          break;
        }
        case 'SWINGING_OUT': {
          // Strict Stop Step 2: Hold lifted high while swinging outward to exact REST azimuth
          pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-12 * dt));
          yaw = THREE.MathUtils.lerp(yaw, REST_YAW, 1 - Math.exp(-6.8 * dt));
          if (Math.abs(yaw - REST_YAW) < 0.01) {
            yaw = REST_YAW;
            armStateRef.current = 'SEATING';
          }
          break;
        }
        case 'SEATING': {
          // Strict Stop Step 3: Lower gently onto armrest cradle top (never below REST_PITCH)
          yaw = THREE.MathUtils.lerp(yaw, REST_YAW, 1 - Math.exp(-14 * dt));
          pitch = THREE.MathUtils.lerp(pitch, REST_PITCH, 1 - Math.exp(-10 * dt));
          if (Math.abs(pitch - REST_PITCH) < 0.004) {
            pitch = REST_PITCH;
            armStateRef.current = 'REST';
            state.onTonearmSeated();
          }
          break;
        }
      }

      // Hard physical clamp: never clip into armrest cradle (off platter) or vinyl (on platter)
      const maxDownwardPitch = yaw > -0.22 ? REST_PITCH : PLAY_PITCH;
      pitch = Math.min(maxDownwardPitch, Math.max(LIFT_PITCH - 0.01, pitch));

      tonearmYawRef.current.rotation.y = yaw;
      tonearmPitchRef.current.rotation.x = pitch;
    }

    // ------------------------------------------------------------------
    // 3. Tactile Keycap Press Travel & Spring Return (Clamped 2-Way Sync)
    // ------------------------------------------------------------------
    if (state.keyPressPulse && state.keyPressPulse.seq !== lastKeyPulseSeqRef.current) {
      lastKeyPulseSeqRef.current = state.keyPressPulse.seq;
      keyReleaseAtRef.current[state.keyPressPulse.key] = nowSec + 0.095;
    }

    (Object.keys(keyRefs.current) as KeycapId[]).forEach((key) => {
      const grp = keyRefs.current[key];
      if (!grp) return;
      const isDepressed = nowSec < keyReleaseAtRef.current[key];
      const targetDepth = isDepressed ? KEYCAP_PRESS_TRAVEL : 0;
      const speed = isDepressed ? 36 : 22;
      const nextDepth = THREE.MathUtils.lerp(
        keyDepthRef.current[key],
        targetDepth,
        1 - Math.exp(-speed * dt)
      );
      keyDepthRef.current[key] = Math.max(KEYCAP_PRESS_TRAVEL, Math.min(0, nextDepth));
      grp.position.y = keyBaseY[key] + keyDepthRef.current[key];
    });

    // ------------------------------------------------------------------
    // 4. Mini Bat-Handle Toggle Switch Flips (33/45 & CRACKLE)
    // ------------------------------------------------------------------
    if (rpmToggleRef.current) {
      const targetAngle = state.rpm === 45 ? -0.44 : 0.44;
      rpmToggleRef.current.rotation.x = THREE.MathUtils.lerp(
        rpmToggleRef.current.rotation.x,
        targetAngle,
        1 - Math.exp(-20 * dt)
      );
    }
    if (crackleToggleRef.current) {
      const targetAngle = state.crackleOn ? -0.44 : 0.44;
      crackleToggleRef.current.rotation.x = THREE.MathUtils.lerp(
        crackleToggleRef.current.rotation.x,
        targetAngle,
        1 - Math.exp(-20 * dt)
      );
    }

    // ------------------------------------------------------------------
    // 5. Linear Gain Fader Cap Position Sync
    // ------------------------------------------------------------------
    if (faderCapRef.current) {
      const targetZ = FADER_Z_MAX - state.volume * FADER_SPAN;
      const faderRate = dragActiveRef.current ? 42 : 18;
      faderCapRef.current.position.z = THREE.MathUtils.lerp(
        faderCapRef.current.position.z,
        targetZ,
        1 - Math.exp(-faderRate * dt)
      );
    }

    // ------------------------------------------------------------------
    // 6. Live 60 FPS FFT + Queue Pulse -> 3D OLED CanvasTexture Update
    // ------------------------------------------------------------------
    if (state.oledPulse && state.oledPulse.seq !== lastOledPulseSeqRef.current) {
      lastOledPulseSeqRef.current = state.oledPulse.seq;
      oledPulseStrengthRef.current = 1.0;
      oledPulseLabelRef.current = state.oledPulse.label;
    } else if (oledPulseStrengthRef.current > 0) {
      oledPulseStrengthRef.current = Math.max(0, oledPulseStrengthRef.current - dt * 0.72);
    }

    if (oledMatRef.current) {
      const baseEmissive = state.theme === 'dark' ? 1.45 : 1.2;
      oledMatRef.current.emissiveIntensity = baseEmissive + oledPulseStrengthRef.current * 0.55;
    }

    if (state.isStageVisible) {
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
        pulseIntensity: oledPulseStrengthRef.current,
        pulseLabel: oledPulseLabelRef.current,
      });
    }
  });

  const handleControlClick = (action: () => void) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    action();
  };

  const handleCycleFinish = () => {
    const current = useTurntableStore.getState().finish;
    const next = FINISH_CYCLE[(FINISH_CYCLE.indexOf(current) + 1) % FINISH_CYCLE.length];
    setFinish(next);
  };

  const handleScanKey = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.shiftKey) {
      prevTrack();
    } else {
      nextTrack();
    }
  };

  const handleRecordKey = () => {
    triggerKeyPulse('RECORD', 'none');
    toggleCrackle();
  };

  const handleFmUploadKey = () => {
    triggerKeyPulse('FM', 'heavy');
    const fileInput = document.getElementById('mp3-file-input') as HTMLInputElement | null;
    fileInput?.click();
  };

  const handleCueCapClick = () => {
    triggerKeyPulse('CUE', 'none');
    togglePlay();
  };

  const pointerHoverHandlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredControl('pointer');
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredControl('none');
    },
  };

  const faderHoverHandlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredControl('fader');
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHoveredControl('none');
    },
  };

  const finishSpec = FINISH_MATERIALS[displayedFinish];
  const chassisPbr = CHASSIS_PBR_PRESETS[chassisColor];
  const aluBaseColor = chassisPbr.chassisColor;
  const aluMetalness = chassisPbr.chassisMetalness;
  const aluRoughness = chassisPbr.chassisRoughness;
  const trimAccentColor = chassisPbr.trimColor;

  const frontFasteners: [number, number, number][] = [
    [-2.14, 0.38, 1.602],
    [-2.14, 0.21, 1.602],
    [0.78, 0.38, 1.602],
    [0.78, 0.21, 1.602],
    [1.12, 0.38, 1.602],
    [1.12, 0.21, 1.602],
    [2.1, 0.38, 1.602],
    [2.1, 0.21, 1.602],
  ];

  const leftFasteners: [number, number, number][] = [
    [-2.302, 0.38, -1.42],
    [-2.302, 0.21, -1.42],
    [-2.302, 0.38, 1.42],
    [-2.302, 0.21, 1.42],
  ];

  const topCornerFasteners: [number, number, number][] = [
    [-2.16, DECK_TOP_Y + 0.001, -1.46],
    [0.8, DECK_TOP_Y + 0.001, -1.46],
    [-2.16, DECK_TOP_Y + 0.001, 1.46],
    [0.8, DECK_TOP_Y + 0.001, 1.46],
    [1.1, DECK_TOP_Y + 0.001, -1.46],
    [2.12, DECK_TOP_Y + 0.001, -1.46],
    [1.1, DECK_TOP_Y + 0.001, 1.46],
    [2.12, DECK_TOP_Y + 0.001, 1.46],
  ];

  const stroboscopeDots = useMemo(() => {
    const count = 48;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return {
        x: Math.cos(a) * 1.242,
        z: Math.sin(a) * 1.242,
        rotY: -a,
      };
    });
  }, []);

  return (
    <group name="tp-v1-root" position={[0, 0, 0]}>
      {/* ==================================================================== */}
      {/* 1. SORBOTHANE ISOLATION FEET (y = 0.00 .. 0.06)                      */}
      {/* ==================================================================== */}
      {[
        [-1.85, 0.03, -1.18],
        [1.82, 0.03, -1.18],
        [-1.85, 0.03, 1.18],
        [1.82, 0.03, 1.18],
      ].map(([x, y, z], i) => (
        <group key={`foot-${i}`} position={[x, y, z]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.21, 0.23, 0.06, 32]} />
            <meshStandardMaterial color="#15171A" roughness={0.85} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.235, 0.235, 0.012, 32]} />
            <meshStandardMaterial color="#9EA2A8" metalness={0.88} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* ==================================================================== */}
      {/* 2. SAFETY ORANGE (#FF4D1A) BOTTOM TRIM SUB-CHASSIS (y = 0.06..0.125) */}
      {/* ==================================================================== */}
      <RoundedBox
        args={[3.18, 0.066, 3.14]}
        radius={0.025}
        smoothness={4}
        position={[-0.69, 0.092, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={trimAccentColor}
          roughness={chassisPbr.trimRoughness}
          metalness={chassisPbr.trimMetalness}
          envMapIntensity={chassisPbr.trimEnvMapIntensity}
        />
      </RoundedBox>
      <RoundedBox
        args={[1.24, 0.066, 3.14]}
        radius={0.025}
        smoothness={4}
        position={[1.62, 0.092, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={trimAccentColor}
          roughness={chassisPbr.trimRoughness}
          metalness={chassisPbr.trimMetalness}
          envMapIntensity={chassisPbr.trimEnvMapIntensity}
        />
      </RoundedBox>

      {/* ==================================================================== */}
      {/* 3. TWO-PART MODULAR ANODIZED 6061 ALUMINUM CHASSIS                   */}
      {/* ==================================================================== */}
      <RoundedBox
        args={[3.22, 0.365, 3.2]}
        radius={0.055}
        smoothness={6}
        position={[-0.69, 0.2975, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={aluBaseColor}
          metalness={aluMetalness}
          roughness={aluRoughness}
          envMapIntensity={chassisPbr.chassisEnvMapIntensity}
          roughnessMap={aluTextures.roughnessMap}
          bumpMap={aluTextures.bumpMap}
          bumpScale={chassisPbr.bumpScale}
        />
      </RoundedBox>

      {/* Precision Dark Modular Seam Channel + Coupling Pins */}
      <mesh position={[0.9525, 0.282, 0]} receiveShadow>
        <boxGeometry args={[0.11, 0.315, 3.06]} />
        <meshStandardMaterial color="#0D0E10" roughness={0.7} metalness={0.2} />
      </mesh>
      {[-0.95, 0.95].map((z, idx) => (
        <mesh key={`pin-${idx}`} position={[0.9525, 0.31, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.028, 0.028, 0.14, 16]} />
          <meshStandardMaterial color="#8A8E94" metalness={0.9} roughness={0.28} />
        </mesh>
      ))}

      <RoundedBox
        args={[1.255, 0.365, 3.2]}
        radius={0.055}
        smoothness={6}
        position={[MODULE_B_X, 0.2975, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={aluBaseColor}
          metalness={aluMetalness}
          roughness={aluRoughness}
          envMapIntensity={chassisPbr.chassisEnvMapIntensity}
          roughnessMap={aluTextures.roughnessMap}
          bumpMap={aluTextures.bumpMap}
          bumpScale={chassisPbr.bumpScale}
        />
      </RoundedBox>

      {/* Safety Orange (#FF4D1A) / Obsidian Right Edge Trim Bumper Rail */}
      <RoundedBox
        args={[0.088, 0.325, 3.04]}
        radius={0.032}
        smoothness={5}
        position={[2.255, 0.295, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={trimAccentColor}
          roughness={chassisPbr.trimRoughness}
          metalness={chassisPbr.trimMetalness}
          envMapIntensity={chassisPbr.trimEnvMapIntensity}
        />
      </RoundedBox>

      {/* Right Side Recessed I/O Bay & Cooling Louvers */}
      <group position={[2.295, 0.295, -0.45]}>
        <mesh>
          <boxGeometry args={[0.015, 0.19, 1.05]} />
          <meshStandardMaterial color="#121315" roughness={0.7} metalness={0.2} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={`vent-${i}`} position={[0.005, 0.045, -0.36 + i * 0.095]}>
            <boxGeometry args={[0.012, 0.06, 0.032]} />
            <meshStandardMaterial color="#090A0C" roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[0.006, -0.04, 0.34]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.038, 0.038, 0.014, 20]} />
          <meshStandardMaterial color="#C7C9CC" metalness={0.92} roughness={0.22} />
        </mesh>
        <mesh position={[0.01, -0.04, 0.34]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 0.014, 16]} />
          <meshStandardMaterial color="#08090B" roughness={0.9} />
        </mesh>
        <mesh position={[0.006, -0.04, -0.18]}>
          <boxGeometry args={[0.014, 0.024, 0.095]} />
          <meshStandardMaterial color="#08090B" roughness={0.85} />
        </mesh>
      </group>

      {/* Rear Acoustic Vent Strip */}
      <group position={[-0.84, DECK_TOP_Y + 0.001, -1.43]}>
        <mesh>
          <boxGeometry args={[1.65, 0.008, 0.12]} />
          <meshStandardMaterial color="#1B1D20" roughness={0.75} metalness={0.3} />
        </mesh>
        {Array.from({ length: 24 }, (_, i) => (
          <mesh key={`rvent-${i}`} position={[-0.75 + i * 0.065, 0.004, 0]}>
            <boxGeometry args={[0.024, 0.005, 0.075]} />
            <meshStandardMaterial color="#0A0B0D" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* CNC Machined Corner Hex Fasteners */}
      {frontFasteners.map((pos, idx) => (
        <HexFastener key={`ff-${idx}`} position={pos} rotation={[Math.PI / 2, 0, 0]} shared={fastenerShared} />
      ))}
      {leftFasteners.map((pos, idx) => (
        <HexFastener key={`lf-${idx}`} position={pos} rotation={[0, 0, Math.PI / 2]} shared={fastenerShared} />
      ))}
      {topCornerFasteners.map((pos, idx) => (
        <HexFastener key={`tf-${idx}`} position={pos} shared={fastenerShared} />
      ))}

      {/* ==================================================================== */}
      {/* 4. CRISP SILKSCREEN DECAL OVERLAYS                                   */}
      {/* ==================================================================== */}
      <mesh
        position={[-0.69, DECK_TOP_Y + 0.0025, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <planeGeometry args={[3.14, 3.12]} />
        <meshBasicMaterial
          map={deckSilkscreen}
          transparent
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      <mesh
        position={[MODULE_B_X, DECK_TOP_Y + 0.0025, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <planeGeometry args={[1.255, 3.2]} />
        <meshBasicMaterial
          map={controlSilkscreen}
          transparent
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* ==================================================================== */}
      {/* 5. VINYL PLATTER ASSEMBLY (Fixed Sub-Platter + Swappable Vinyl Disc) */}
      {/* ==================================================================== */}
      <mesh position={[-0.84, DECK_TOP_Y + 0.004, 0.04]} receiveShadow>
        <cylinderGeometry args={[1.29, 1.31, 0.012, 80]} />
        <meshStandardMaterial color="#141619" roughness={0.62} metalness={0.35} />
      </mesh>

      {/* Anchored Rotating Sub-Platter Skirt, Stroboscope Dots & Motor Spindle */}
      <group ref={platterSkirtRef} position={PLATTER_POS}>
        <mesh position={[0, -0.025, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.235, 1.255, 0.052, 96]} />
          <meshStandardMaterial color="#23262B" metalness={0.82} roughness={0.34} />
        </mesh>

        {/* Matte Felt Slipmat revealed cleanly during physical vinyl swaps */}
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.2, 72]} />
          <meshStandardMaterial color="#15171A" roughness={0.94} metalness={0.04} />
        </mesh>

        {stroboscopeDots.map((dot, idx) => (
          <mesh key={`dot-${idx}`} position={[dot.x, -0.025, dot.z]} rotation={[0, dot.rotY, 0]}>
            <boxGeometry args={[0.006, 0.014, 0.024]} />
            <meshStandardMaterial color="#D2D4D7" metalness={0.95} roughness={0.2} />
          </mesh>
        ))}

        {/* Precision Stainless Steel Center Spindle */}
        <mesh position={[0, 0.088, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.028, 0.145, 24]} />
          <meshStandardMaterial color="#E6E8EB" metalness={0.98} roughness={0.12} />
        </mesh>
      </group>

      {/* Swappable Vinyl Disc, Center Label & Machined Record Clamp */}
      <group
        ref={vinylSwapRef}
        position={PLATTER_POS}
        onClick={handleControlClick(togglePlay)}
        {...pointerHoverHandlers}
      >
        <group ref={vinylSpinRef}>
          <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.215, 1.225, 0.028, 96]} />
            <meshStandardMaterial
              color={finishSpec.rimColor}
              metalness={finishSpec.metalness * 0.8}
              roughness={finishSpec.roughness}
            />
          </mesh>

          <mesh position={[0, 0.0268, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[1.214, 96]} />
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
            <circleGeometry args={[0.41, 64]} />
            <meshStandardMaterial map={centerLabelTexture} roughness={0.55} metalness={0.08} />
          </mesh>

          <mesh position={[0, 0.056, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.135, 0.15, 0.056, 48]} />
            <meshStandardMaterial
              color="#C8CBD0"
              metalness={0.92}
              roughness={0.24}
              bumpMap={aluTextures.bumpMap}
              bumpScale={0.0015}
            />
          </mesh>
          <mesh position={[0, 0.0845, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.095, 0.118, 48]} />
            <meshStandardMaterial color="#FF4D1A" roughness={0.35} metalness={0.18} />
          </mesh>
        </group>
      </group>

      {/* Front-Left Safety Orange Rotary Cue/Power Cap */}
      <group
        position={[-1.98, DECK_TOP_Y + 0.028, 1.18]}
        onClick={handleControlClick(handleCueCapClick)}
        {...pointerHoverHandlers}
      >
        <mesh receiveShadow>
          <cylinderGeometry args={[0.155, 0.165, 0.022, 36]} />
          <meshStandardMaterial color="#181A1E" roughness={0.55} metalness={0.45} />
        </mesh>
        <group
          ref={(el) => {
            keyRefs.current.CUE = el;
          }}
          position={[0, 0.036, 0]}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.13, 0.135, 0.058, 36]} />
            <meshStandardMaterial color="#FF4D1A" roughness={0.34} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.03, -0.075]}>
            <cylinderGeometry args={[0.014, 0.014, 0.006, 16]} />
            <meshStandardMaterial
              color="#FF4D1A"
              emissive="#FF4D1A"
              emissiveIntensity={isPlaying ? 2.6 : 0.3}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>

      {/* ==================================================================== */}
      {/* 6. MACHINED STRAIGHT TONEARM ASSEMBLY (2-Stage Articulated)          */}
      {/* ==================================================================== */}
      <group name="tonearm-station" position={[0.52, DECK_TOP_Y, -0.96]}>
        <mesh position={[0, 0.022, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.29, 0.31, 0.044, 48]} />
          <meshStandardMaterial color="#16181C" metalness={0.45} roughness={0.42} />
        </mesh>
        {[0, 2.094, 4.188].map((a, idx) => (
          <HexFastener
            key={`tbolt-${idx}`}
            position={[Math.cos(a) * 0.23, 0.045, Math.sin(a) * 0.23]}
            shared={fastenerShared}
          />
        ))}

        <mesh position={[-0.22, 0.065, 0.18]} castShadow>
          <cylinderGeometry args={[0.06, 0.065, 0.05, 24]} />
          <meshStandardMaterial color="#AEB2B8" metalness={0.9} roughness={0.28} />
        </mesh>

        <mesh position={[0, 0.115, 0]} castShadow>
          <cylinderGeometry args={[0.095, 0.115, 0.16, 32]} />
          <meshStandardMaterial color="#1B1D21" metalness={0.65} roughness={0.35} />
        </mesh>

        <group ref={tonearmYawRef} position={[0, 0.205, 0]} rotation={[0, REST_YAW, 0]}>
          <RoundedBox args={[0.19, 0.11, 0.16]} radius={0.025} smoothness={4} castShadow>
            <meshStandardMaterial color="#25282D" metalness={0.72} roughness={0.32} />
          </RoundedBox>
          <mesh position={[-0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.036, 0.036, 0.02, 20]} />
            <meshStandardMaterial color="#D2D4D7" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.036, 0.036, 0.02, 20]} />
            <meshStandardMaterial color="#D2D4D7" metalness={0.94} roughness={0.2} />
          </mesh>

          <group ref={tonearmPitchRef} rotation={[REST_PITCH, 0, 0]}>
            <mesh position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.02, 0.02, 0.36, 20]} />
              <meshStandardMaterial color="#181A1D" metalness={0.85} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0, -0.3]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.088, 0.088, 0.18, 32]} />
              <meshStandardMaterial color="#22252A" metalness={0.8} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0, -0.205]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.024, 32]} />
              <meshStandardMaterial color="#D4D6DA" metalness={0.95} roughness={0.2} />
            </mesh>

            <mesh position={[0, 0, 0.72]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.026, 1.42, 24]} />
              <meshStandardMaterial color="#1D2024" metalness={0.88} roughness={0.24} />
            </mesh>

            <mesh position={[0, 0, 1.41]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.034, 0.034, 0.055, 20]} />
              <meshStandardMaterial color="#C8CBD0" metalness={0.94} roughness={0.22} />
            </mesh>

            <group position={[0, -0.015, 1.48]} rotation={[0, -0.34, 0]}>
              <RoundedBox
                args={[0.125, 0.072, 0.24]}
                radius={0.016}
                smoothness={4}
                position={[0, 0, 0.06]}
                castShadow
              >
                <meshStandardMaterial color="#FF4D1A" roughness={0.32} metalness={0.2} />
              </RoundedBox>
              <HexFastener position={[-0.032, 0.037, 0.08]} shared={fastenerShared} />
              <HexFastener position={[0.032, 0.037, 0.08]} shared={fastenerShared} />
              <mesh position={[0.085, 0.01, 0.04]} rotation={[0, 0, -0.4]}>
                <cylinderGeometry args={[0.008, 0.008, 0.095, 12]} />
                <meshStandardMaterial color="#D5D7DA" metalness={0.95} roughness={0.18} />
              </mesh>
              <mesh position={[0, -0.052, 0.065]} castShadow>
                <boxGeometry args={[0.095, 0.044, 0.16]} />
                <meshStandardMaterial color="#141619" roughness={0.45} metalness={0.35} />
              </mesh>
              <mesh position={[0, -0.082, 0.125]} rotation={[0.45, 0, 0]}>
                <cylinderGeometry args={[0.004, 0.003, 0.05, 8]} />
                <meshStandardMaterial color="#E5E7EB" metalness={0.96} roughness={0.14} />
              </mesh>
              <mesh position={[0, -0.098, 0.142]}>
                <coneGeometry args={[0.008, 0.018, 6]} />
                <meshStandardMaterial
                  color="#FFFFFF"
                  emissive="#FF4D1A"
                  emissiveIntensity={stylusOnVinyl ? 2.2 : 0.2}
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Tonearm Rest Cradle Post (Precision-aligned U-saddle under REST_YAW=-0.068, REST_PITCH=-0.028) */}
      <group position={[0.445, DECK_TOP_Y, 0.147]}>
        {/* Base Collar */}
        <mesh position={[0, 0.01, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.044, 0.048, 0.02, 20]} />
          <meshStandardMaterial color="#181A1E" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* Vertical Machined Post */}
        <mesh position={[0, 0.105, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.024, 0.19, 16]} />
          <meshStandardMaterial color="#1C1E22" metalness={0.75} roughness={0.35} />
        </mesh>
        {/* Upward-opening U-shaped Armrest Cradle Saddle */}
        <mesh position={[0, 0.236, 0]} rotation={[0, REST_YAW, Math.PI]} castShadow>
          <torusGeometry args={[0.036, 0.011, 12, 24, Math.PI]} />
          <meshStandardMaterial color="#1C1E22" metalness={0.65} roughness={0.38} />
        </mesh>
      </group>

      {/* ==================================================================== */}
      {/* 7. MODULE B: 3D OLED DISPLAY + PHYSICAL CONTROLS                     */}
      {/* ==================================================================== */}
      <group name="control-module" position={[MODULE_B_X, DECK_TOP_Y, 0]}>
        {/* --- 7A. Recessed Matte Obsidian 3D OLED Screen --- */}
        <group position={[0, 0.004, -0.9]}>
          <RoundedBox args={[1.04, 0.024, 0.74]} radius={0.012} smoothness={4} receiveShadow>
            <meshStandardMaterial color="#101215" roughness={0.5} metalness={0.35} />
          </RoundedBox>
          <mesh position={[0, 0.013, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.96, 0.66]} />
            <meshStandardMaterial
              ref={oledMatRef}
              color="#000000"
              emissive="#FFFFFF"
              emissiveMap={oledController.texture}
              emissiveIntensity={theme === 'dark' ? 1.45 : 1.2}
              roughness={0.2}
              metalness={0.05}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.98, 0.68]} />
            <meshPhysicalMaterial
              color="#FFFFFF"
              transparent
              opacity={0.08}
              roughness={0.06}
              metalness={0.1}
              clearcoat={1}
              clearcoatRoughness={0.05}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* OLED Live Pilot LED */}
        <mesh position={[0.28, 0.008, -1.42]}>
          <cylinderGeometry args={[0.022, 0.022, 0.012, 16]} />
          <meshStandardMaterial
            color="#FF4D1A"
            emissive="#FF4D1A"
            emissiveIntensity={deckPhase === 'PLAYING' || deckPhase === 'CUEING' ? 2.8 : 1.0}
            toneMapped={false}
          />
        </mesh>

        {/* --- 7B. 4-Key Recessed Mechanical Matrix (RECORD, MODE, SCAN, FM) --- */}
        <group position={[0, 0.004, -0.04]}>
          <RoundedBox args={[1.04, 0.016, 0.44]} radius={0.01} smoothness={4} receiveShadow>
            <meshStandardMaterial color="#141619" roughness={0.72} metalness={0.22} />
          </RoundedBox>

          {/* Key 1: RECORD (Toggles vinyl crackle) */}
          <group
            ref={(el) => {
              keyRefs.current.RECORD = el;
            }}
            position={[-0.37, 0.039, 0]}
            onClick={handleControlClick(handleRecordKey)}
            {...pointerHoverHandlers}
          >
            <RoundedBox args={[0.21, 0.062, 0.34]} radius={0.014} smoothness={4} castShadow>
              <meshStandardMaterial color="#181A1E" roughness={0.44} metalness={0.25} />
            </RoundedBox>
            <mesh position={[0, 0.032, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.005, 20]} />
              <meshStandardMaterial
                color="#FF4D1A"
                emissive="#FF4D1A"
                emissiveIntensity={crackleOn ? 1.85 : 0.35}
                toneMapped={false}
              />
            </mesh>
          </group>

          {/* Key 2: MODE (Cycles disc finish: SILVER / ORANGE / CHARCOAL) */}
          <group
            ref={(el) => {
              keyRefs.current.MODE = el;
            }}
            position={[-0.12, 0.039, 0]}
            onClick={handleControlClick(handleCycleFinish)}
            {...pointerHoverHandlers}
          >
            <RoundedBox args={[0.21, 0.062, 0.34]} radius={0.014} smoothness={4} castShadow>
              <meshStandardMaterial color="#DCDEDB" roughness={0.42} metalness={0.18} />
            </RoundedBox>
            <mesh position={[0, 0.032, -0.09]}>
              <boxGeometry args={[0.075, 0.005, 0.016]} />
              <meshStandardMaterial
                color="#FF4D1A"
                emissive="#FF4D1A"
                emissiveIntensity={finish === 'ORANGE' ? 2.0 : 0.55}
                toneMapped={false}
              />
            </mesh>
          </group>

          {/* Key 3: SCAN (Cues next track; Shift+Click cues previous track) */}
          <group
            ref={(el) => {
              keyRefs.current.SCAN = el;
            }}
            position={[0.13, 0.039, 0]}
            onClick={handleScanKey}
            {...pointerHoverHandlers}
          >
            <RoundedBox args={[0.21, 0.062, 0.34]} radius={0.014} smoothness={4} castShadow>
              <meshStandardMaterial color="#DCDEDB" roughness={0.42} metalness={0.18} />
            </RoundedBox>
            <mesh position={[0, 0.032, -0.09]}>
              <boxGeometry args={[0.075, 0.005, 0.016]} />
              <meshStandardMaterial color="#181A1E" roughness={0.5} />
            </mesh>
          </group>

          {/* Key 4: FM (Triggers local MP3/WAV upload picker) */}
          <group
            ref={(el) => {
              keyRefs.current.FM = el;
            }}
            position={[0.38, 0.039, 0]}
            onClick={handleControlClick(handleFmUploadKey)}
            {...pointerHoverHandlers}
          >
            <RoundedBox args={[0.21, 0.062, 0.34]} radius={0.014} smoothness={4} castShadow>
              <meshStandardMaterial color="#DCDEDB" roughness={0.42} metalness={0.18} />
            </RoundedBox>
            <mesh position={[0, 0.032, -0.09]}>
              <boxGeometry args={[0.075, 0.005, 0.016]} />
              <meshStandardMaterial
                color="#FF4D1A"
                emissive="#FF4D1A"
                emissiveIntensity={0.75}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>

        {/* --- 7C. Mini Metallic Bat-Handle Toggle Switches (33/45 RPM & CRACKLE) --- */}
        <group
          position={[-0.34, 0.006, 0.68]}
          onClick={handleControlClick(toggleRpm)}
          {...pointerHoverHandlers}
        >
          <RoundedBox args={[0.18, 0.018, 0.22]} radius={0.008} smoothness={3}>
            <meshStandardMaterial color="#15171A" roughness={0.62} metalness={0.35} />
          </RoundedBox>
          <mesh position={[0.068, 0.011, -0.078]}>
            <cylinderGeometry args={[0.012, 0.012, 0.006, 12]} />
            <meshStandardMaterial
              color="#FF4D1A"
              emissive="#FF4D1A"
              emissiveIntensity={rpm === 45 ? 2.2 : 0.2}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0.018, 0]}>
            <cylinderGeometry args={[0.048, 0.056, 0.028, 6]} />
            <meshStandardMaterial color="#C8CBD0" metalness={0.94} roughness={0.2} />
          </mesh>
          <group ref={rpmToggleRef} position={[0, 0.025, 0]} rotation={[0.44, 0, 0]}>
            <mesh position={[0, 0.07, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.014, 0.14, 16]} />
              <meshStandardMaterial color="#E6E8EB" metalness={0.96} roughness={0.14} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.024, 16, 16]} />
              <meshStandardMaterial color="#E6E8EB" metalness={0.96} roughness={0.14} />
            </mesh>
          </group>
        </group>

        <group
          position={[0.02, 0.006, 0.68]}
          onClick={handleControlClick(toggleCrackle)}
          {...pointerHoverHandlers}
        >
          <RoundedBox args={[0.18, 0.018, 0.22]} radius={0.008} smoothness={3}>
            <meshStandardMaterial color="#15171A" roughness={0.62} metalness={0.35} />
          </RoundedBox>
          <mesh position={[0.068, 0.011, -0.078]}>
            <cylinderGeometry args={[0.012, 0.012, 0.006, 12]} />
            <meshStandardMaterial
              color="#FF4D1A"
              emissive="#FF4D1A"
              emissiveIntensity={crackleOn ? 2.0 : 0.2}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0.018, 0]}>
            <cylinderGeometry args={[0.048, 0.056, 0.028, 6]} />
            <meshStandardMaterial color="#C8CBD0" metalness={0.94} roughness={0.2} />
          </mesh>
          <group ref={crackleToggleRef} position={[0, 0.025, 0]} rotation={[-0.44, 0, 0]}>
            <mesh position={[0, 0.07, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.014, 0.14, 16]} />
              <meshStandardMaterial color="#E6E8EB" metalness={0.96} roughness={0.14} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.024, 16, 16]} />
              <meshStandardMaterial color="#E6E8EB" metalness={0.96} roughness={0.14} />
            </mesh>
          </group>
        </group>

        {/* --- 7D. Transport Recessed Keycaps (PLAY & STOP) --- */}
        <group position={[-0.16, 0.004, 1.12]}>
          <RoundedBox args={[0.68, 0.016, 0.34]} radius={0.01} smoothness={4} receiveShadow>
            <meshStandardMaterial color="#121417" roughness={0.72} metalness={0.22} />
          </RoundedBox>

          {/* PLAY Keycap */}
          <group
            ref={(el) => {
              keyRefs.current.PLAY = el;
            }}
            position={[-0.18, 0.044, 0]}
            onClick={handleControlClick(togglePlay)}
            {...pointerHoverHandlers}
          >
            <RoundedBox args={[0.28, 0.068, 0.26]} radius={0.016} smoothness={4} castShadow>
              <meshStandardMaterial color="#17191D" roughness={0.4} metalness={0.26} />
            </RoundedBox>
            <mesh position={[0, 0.036, -0.065]}>
              <boxGeometry args={[0.13, 0.006, 0.02]} />
              <meshStandardMaterial
                color="#FF4D1A"
                emissive="#FF4D1A"
                emissiveIntensity={isPlaying ? 2.6 : 0.45}
                toneMapped={false}
              />
            </mesh>
          </group>

          {/* STOP Keycap */}
          <group
            ref={(el) => {
              keyRefs.current.STOP = el;
            }}
            position={[0.18, 0.044, 0]}
            onClick={handleControlClick(stop)}
            {...pointerHoverHandlers}
          >
            <RoundedBox args={[0.28, 0.068, 0.26]} radius={0.016} smoothness={4} castShadow>
              <meshStandardMaterial color="#D6D8DB" roughness={0.38} metalness={0.28} />
            </RoundedBox>
            <mesh position={[0, 0.036, 0]}>
              <boxGeometry args={[0.068, 0.005, 0.068]} />
              <meshStandardMaterial color="#181A1E" roughness={0.5} />
            </mesh>
          </group>
        </group>

        {/* --- 7E. Precision Interactive Linear Gain Fader (Drag + Click) --- */}
        <group position={[0.35, 0.004, 0.93]}>
          <mesh receiveShadow>
            <boxGeometry args={[0.072, 0.016, 0.82]} />
            <meshStandardMaterial color="#0D0E10" roughness={0.82} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.004, 0]}>
            <boxGeometry args={[0.014, 0.01, 0.78]} />
            <meshStandardMaterial color="#6D7178" metalness={0.9} roughness={0.25} />
          </mesh>
          {/* Generous invisible hit rail so users can click or drag anywhere along the fader slot */}
          <mesh
            position={[0, 0.038, 0]}
            onPointerDown={handleFaderPointerDown}
            {...faderHoverHandlers}
          >
            <boxGeometry args={[0.24, 0.08, 0.88]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>

        {/* Sliding Safety-Orange (#FF4D1A) Fader Cap */}
        <group
          ref={faderCapRef}
          position={[0.35, 0.052, FADER_Z_MAX - volume * FADER_SPAN]}
          onPointerDown={handleFaderPointerDown}
          {...faderHoverHandlers}
        >
          <RoundedBox args={[0.2, 0.095, 0.14]} radius={0.016} smoothness={4} castShadow>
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
}
