import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, Line, useGLTF } from '@react-three/drei';
import {
  useTurntableStore,
  type DiscFinish,
  type KeycapId,
} from '../../store/useTurntableStore';
import { audioEngine } from '../../audio/AudioEngine';
import { foleyEngine } from '../../audio/FoleyEngine';
import { OledDisplayController } from './OledTexture';
import {
  applyChassisPbrMaterial,
  applyTrimPbrMaterial,
  applyUniformBoxUVs,
  createAluminumTextures,
  createCenterLabelTexture,
  createControlSilkscreenTexture,
  createDeckSilkscreenTexture,
  createRadialBrushedMetalTextures,
  createSplatterVinylTexture,
  createVinylGrooveTextures,
} from './proceduralMaps';
import { TP_V1_Model } from './TP_V1_Model';

const DEFAULT_MODEL_URL = '/models/tp-v1.glb';
const DRACO_DECODER_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

const PLATTER_POS: [number, number, number] = [-0.84, 0.545, 0.04];
const TONEARM_PIVOT_XZ: [number, number] = [0.52, -0.96];
const VINYL_SURFACE_Y = PLATTER_POS[1] + 0.027;
const TONEARM_PLANE_Y = 0.685;

// Tonearm 2-stage mechanical kinematics constants (exact parity with TP_V1_Model)
const REST_YAW = -0.068;
const REST_PITCH = -0.028;
const LIFT_PITCH = -0.115;
const PLAY_PITCH = 0.0;
const PAUSE_HOVER_PITCH = -0.075;
const GROOVE_OUTER_YAW = -0.37;
const GROOVE_INNER_YAW = -0.57;

const KEYCAP_PRESS_TRAVEL = -0.013;
const FADER_Z_MIN = 0.58;
const FADER_Z_MAX = 1.28;
const FADER_SPAN = FADER_Z_MAX - FADER_Z_MIN;

// Exact vertical Exploded View separation offsets (in Three.js +Y world units)
const EXPLODE_LAYER_OFFSETS: Record<string, number> = {
  feet_sorbothane: -0.28,
  chassis_bottom: -0.1,
  internal_motor_stator: 0.22,
  internal_pcb_dsp: 0.22,
  chassis_top_deck: 0.46,
  chassis_console: 0.46,
  orange_trim: 0.46,
  oled_screen_mesh: 0.46,
  oled_cover_glass: 0.46,
  switch_rpm: 0.46,
  switch_crackle: 0.46,
  fader_knob: 0.46,
  sub_platter_group: 0.74,
  tonearm_pivot_y: 0.68,
};

const KEYCAP_EXPLODE_OFFSET = 0.46;
const VINYL_EXPLODE_OFFSET = 1.04;

interface CalloutSpec {
  id: string;
  label: string;
  anchor: [number, number, number];
  target: [number, number, number];
}

const EXPLODED_CALLOUTS: CalloutSpec[] = [
  {
    id: 'vinyl',
    label: '01 // VINYL PRESSING',
    anchor: [-2.28, 1.66, 0.04],
    target: [-1.96, 1.61, 0.04],
  },
  {
    id: 'platter',
    label: '02 // CNC SUB-PLATTER',
    anchor: [-2.32, 1.26, 0.44],
    target: [-2.02, 1.26, 0.36],
  },
  {
    id: 'stator',
    label: '03 // 12-COIL STATOR',
    anchor: [-2.06, 0.48, 0.92],
    target: [-1.42, 0.49, 0.38],
  },
  {
    id: 'pcb',
    label: '04 // DSP PCB',
    anchor: [2.56, 0.48, 0.14],
    target: [2.04, 0.44, 0.14],
  },
  {
    id: 'feet',
    label: '05 // SORBOTHANE FEET',
    anchor: [2.36, -0.25, 1.28],
    target: [1.96, -0.24, 1.18],
  },
];

const ALIGNMENT_AXES: [[number, number, number], [number, number, number]][] = [
  [
    [-0.84, -0.24, 0.04],
    [-0.84, 1.78, 0.04],
  ],
  [
    [1.6125, -0.2, 0.0],
    [1.6125, 1.1, 0.0],
  ],
  [
    [0.52, 0.48, -0.96],
    [0.52, 1.44, -0.96],
  ],
  [
    [-1.85, -0.26, 1.18],
    [-1.85, 0.62, 1.18],
  ],
  [
    [1.82, -0.26, 1.18],
    [1.82, 0.62, 1.18],
  ],
];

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

type DragMode = 'none' | 'fader' | 'platter' | 'tonearm';

const FINISH_CYCLE: DiscFinish[] = ['SILVER', 'ORANGE', 'CHARCOAL', 'CLEAR', 'SPLATTER'];

interface FinishVisualSpec {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  anisotropy: number;
  bumpScale: number;
  transmission?: number;
  ior?: number;
  thickness?: number;
  useSplatterMap?: boolean;
}

const FINISH_SPECS: Record<DiscFinish, FinishVisualSpec> = {
  SILVER: {
    color: '#F5F5F3',
    metalness: 0.45,
    roughness: 0.25,
    clearcoat: 0.52,
    clearcoatRoughness: 0.16,
    anisotropy: 0.86,
    bumpScale: 0.008,
  },
  ORANGE: {
    color: '#FF4D1A',
    metalness: 0.14,
    roughness: 0.28,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
    anisotropy: 0.72,
    bumpScale: 0.0095,
  },
  CHARCOAL: {
    color: '#17191D',
    metalness: 0.16,
    roughness: 0.24,
    clearcoat: 0.94,
    clearcoatRoughness: 0.1,
    anisotropy: 0.78,
    bumpScale: 0.01,
  },
  CLEAR: {
    color: '#F4F7FA',
    metalness: 0.02,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    anisotropy: 0.55,
    bumpScale: 0.0065,
    transmission: 0.86,
    ior: 1.49,
    thickness: 0.16,
  },
  SPLATTER: {
    color: '#FFFFFF',
    metalness: 0.08,
    roughness: 0.24,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    anisotropy: 0.74,
    bumpScale: 0.009,
    useSplatterMap: true,
  },
};

const INTERACTIVE_NODES = new Set([
  'btn_record',
  'btn_mode',
  'btn_scan',
  'btn_fm',
  'btn_play',
  'btn_stop',
  'btn_cue',
  'switch_rpm',
  'switch_crackle',
  'fader_knob',
  'vinyl_disc',
  'vinyl_label',
  'record_clamp',
  'tonearm_tube',
  'cartridge_orange',
]);

const PLATTER_NODES = new Set(['vinyl_disc', 'vinyl_label', 'record_clamp']);
const TONEARM_NODES = new Set(['tonearm_tube', 'cartridge_orange']);

function findInteractiveNodeName(obj: THREE.Object3D | null): string | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (INTERACTIVE_NODES.has(curr.name)) {
      return curr.name;
    }
    curr = curr.parent;
  }
  return null;
}

interface ExplodedAnnotationsProps {
  active: boolean;
}

function ExplodedAnnotations({ active }: ExplodedAnnotationsProps) {
  const [mounted, setMounted] = useState(active);
  const [visible, setVisible] = useState(active);

  useEffect(() => {
    if (active) {
      setMounted(true);
      const id = window.setTimeout(() => setVisible(true), 120);
      return () => window.clearTimeout(id);
    }
    setVisible(false);
    const id = window.setTimeout(() => setMounted(false), 260);
    return () => window.clearTimeout(id);
  }, [active]);

  if (!mounted) return null;

  return (
    <group name="exploded-annotations">
      {ALIGNMENT_AXES.map((seg, idx) => (
        <Line
          key={`axis-${idx}`}
          points={seg}
          color="#FF4D1A"
          lineWidth={1.15}
          dashed
          dashSize={0.075}
          gapSize={0.055}
          transparent
          opacity={visible ? 0.78 : 0}
        />
      ))}

      {EXPLODED_CALLOUTS.map((callout) => (
        <group key={callout.id}>
          <Line
            points={[callout.target, callout.anchor]}
            color="#FF4D1A"
            lineWidth={1.1}
            dashed
            dashSize={0.05}
            gapSize={0.035}
            transparent
            opacity={visible ? 0.9 : 0}
          />
          <mesh position={callout.target}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshBasicMaterial color="#FF4D1A" transparent opacity={visible ? 1 : 0} />
          </mesh>
          <Html
            position={callout.anchor}
            center
            zIndexRange={[15, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div
              className={`pointer-events-none select-none whitespace-nowrap bg-obsidian/95 text-on-obsidian border border-primary/80 px-2 py-1 inline-flex items-center gap-1.5 shadow-sm transition-all duration-300 ease-out ${
                visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1.5'
              }`}
            >
              <span className="w-1.5 h-1.5 bg-primary inline-block shrink-0" aria-hidden="true" />
              <span className="font-label text-[10px] leading-[12px] tracking-[0.12em] uppercase tabular-nums">
                {callout.label}
              </span>
            </div>
          </Html>
        </group>
      ))}
    </group>
  );
}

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
 * Production Draco GLB turntable rig with:
 * - Direct platter scrubbing + manual groove needle drop & tonearm drag seek
 * - Auto ID3 cover-art circular center label + 5 pressings (SILVER/ORANGE/CHARCOAL/CLEAR/SPLATTER)
 * - 7-layer Interactive 3D Exploded View + 2-stage tonearm kinematics + live 60 FPS OLED
 */
function GlbModelInstance({ url }: GlbModelInstanceProps) {
  const { camera, gl } = useThree();
  const { scene } = useGLTF(url, DRACO_DECODER_URL);

  const finish = useTurntableStore((s) => s.finish);
  const chassisColor = useTurntableStore((s) => s.chassisColor);
  const exploded = useTurntableStore((s) => s.exploded);
  const rpm = useTurntableStore((s) => s.rpm);
  const tracks = useTurntableStore((s) => s.tracks);
  const activeTrackIdx = useTurntableStore((s) => s.activeTrackIdx);

  const togglePlay = useTurntableStore((s) => s.togglePlay);
  const play = useTurntableStore((s) => s.play);
  const stop = useTurntableStore((s) => s.stop);
  const toggleRpm = useTurntableStore((s) => s.toggleRpm);
  const toggleCrackle = useTurntableStore((s) => s.toggleCrackle);
  const setFinish = useTurntableStore((s) => s.setFinish);
  const prevTrack = useTurntableStore((s) => s.prevTrack);
  const nextTrack = useTurntableStore((s) => s.nextTrack);
  const setVolume = useTurntableStore((s) => s.setVolume);
  const setElapsedSec = useTurntableStore((s) => s.setElapsedSec);
  const seekToProgress = useTurntableStore((s) => s.seekToProgress);
  const setDraggingHardware = useTurntableStore((s) => s.setDraggingHardware);
  const triggerKeyPulse = useTurntableStore((s) => s.triggerKeyPulse);

  const activeTrack = tracks[activeTrackIdx] ?? tracks[0];

  const [hoveredCursor, setHoveredCursor] = useState<'none' | 'pointer' | 'fader' | 'grab' | 'grabbing'>('none');
  const [displayedFinish, setDisplayedFinish] = useState<DiscFinish>(finish);
  const [loadedCoverImg, setLoadedCoverImg] = useState<HTMLImageElement | null>(null);

  // Asynchronously decode embedded ID3 album art into HTMLImageElement for 3D center label
  useEffect(() => {
    const artUrl = activeTrack?.coverArtUrl;
    if (!artUrl) {
      setLoadedCoverImg(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setLoadedCoverImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setLoadedCoverImg(null);
    };
    img.src = artUrl;

    return () => {
      cancelled = true;
    };
  }, [activeTrack?.coverArtUrl]);

  useEffect(() => {
    if (hoveredCursor === 'grabbing') {
      document.body.style.cursor = 'grabbing';
    } else if (hoveredCursor === 'grab') {
      document.body.style.cursor = 'grab';
    } else if (hoveredCursor === 'fader') {
      document.body.style.cursor = 'ns-resize';
    } else if (hoveredCursor === 'pointer') {
      document.body.style.cursor = 'pointer';
    } else {
      document.body.style.cursor = 'auto';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredCursor]);

  const oledController = useMemo(() => {
    const ctrl = new OledDisplayController(512, 360);
    ctrl.texture.flipY = false;
    ctrl.texture.needsUpdate = true;
    return ctrl;
  }, []);

  const aluTextures = useMemo(() => {
    const set = createAluminumTextures();
    set.bumpMap.needsUpdate = true;
    set.roughnessMap.needsUpdate = true;
    return set;
  }, []);

  const vinylTextures = useMemo(() => {
    const set = createVinylGrooveTextures();
    set.bumpMap.flipY = false;
    set.roughnessMap.flipY = false;
    set.anisotropyMap.flipY = false;
    set.bumpMap.needsUpdate = true;
    set.roughnessMap.needsUpdate = true;
    set.anisotropyMap.needsUpdate = true;
    return set;
  }, []);

  const splatterTexture = useMemo(() => {
    const tex = createSplatterVinylTexture();
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const radialBrushedTextures = useMemo(() => createRadialBrushedMetalTextures(false), []);

  const deckSilkscreen = useMemo(
    () => createDeckSilkscreenTexture(chassisColor),
    [chassisColor]
  );

  const controlSilkscreen = useMemo(
    () => createControlSilkscreenTexture(chassisColor),
    [chassisColor]
  );

  useEffect(() => {
    deckSilkscreen.needsUpdate = true;
    controlSilkscreen.needsUpdate = true;
    return () => {
      deckSilkscreen.dispose();
      controlSilkscreen.dispose();
    };
  }, [deckSilkscreen, controlSilkscreen]);

  const centerLabelTexture = useMemo(() => {
    const tex = createCenterLabelTexture(displayedFinish, {
      title: activeTrack?.title,
      artist: activeTrack?.artist,
      bpm: activeTrack?.bpm,
      rpm,
      source: activeTrack?.source,
      coverImage: loadedCoverImg,
      catalogId: activeTrack?.source === 'local' ? 'DUB-01' : 'TP-V1',
    });
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  }, [
    displayedFinish,
    activeTrack?.title,
    activeTrack?.artist,
    activeTrack?.bpm,
    activeTrack?.source,
    rpm,
    loadedCoverImg,
  ]);

  const clonedScene = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        // Clone materials per mesh so chassis colorway updates never mutate cached useGLTF materials
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => m.clone());
        } else if (obj.material) {
          obj.material = obj.material.clone();
        }
        const matName =
          !Array.isArray(obj.material) && obj.material ? obj.material.name : '';
        const isCoverGlass =
          obj.name === 'oled_cover_glass' ||
          obj.parent?.name === 'oled_cover_glass' ||
          matName === 'MAT_Cover_Glass';
        obj.castShadow = !isCoverGlass;
        obj.receiveShadow = !isCoverGlass;
      }
    });
    return root;
  }, [scene]);

  const refs = useMemo(() => {
    const subPlatter =
      clonedScene.getObjectByName('sub_platter_group') ??
      clonedScene.getObjectByName('Platter') ??
      null;
    const vinylGroup = clonedScene.getObjectByName('vinyl_disc_group') ?? null;
    const vinylDisc = clonedScene.getObjectByName('vinyl_disc') ?? null;
    const vinylLabel = clonedScene.getObjectByName('vinyl_label') ?? null;

    const tonearmYaw =
      clonedScene.getObjectByName('tonearm_pivot_y') ??
      clonedScene.getObjectByName('TonearmYaw') ??
      clonedScene.getObjectByName('TonearmPivot') ??
      null;
    const tonearmPitch =
      clonedScene.getObjectByName('tonearm_pivot_z') ??
      clonedScene.getObjectByName('TonearmPitch') ??
      clonedScene.getObjectByName('TonearmArm') ??
      null;

    const oledNode =
      clonedScene.getObjectByName('oled_screen_mesh') ??
      clonedScene.getObjectByName('OledScreen') ??
      null;
    let oledMesh: THREE.Mesh | null = null;
    if (oledNode instanceof THREE.Mesh) {
      oledMesh = oledNode;
    } else if (oledNode) {
      oledNode.traverse((child) => {
        if (!oledMesh && child instanceof THREE.Mesh) oledMesh = child;
      });
    }

    const oledCoverGlassNode = clonedScene.getObjectByName('oled_cover_glass') ?? null;
    let oledCoverGlassMesh: THREE.Mesh | null = null;
    if (oledCoverGlassNode instanceof THREE.Mesh) {
      oledCoverGlassMesh = oledCoverGlassNode;
    } else if (oledCoverGlassNode) {
      oledCoverGlassNode.traverse((child) => {
        if (!oledCoverGlassMesh && child instanceof THREE.Mesh) oledCoverGlassMesh = child;
      });
    }

    const switchRpm = clonedScene.getObjectByName('switch_rpm') ?? null;
    const switchCrackle = clonedScene.getObjectByName('switch_crackle') ?? null;
    const faderKnob =
      clonedScene.getObjectByName('fader_knob') ??
      clonedScene.getObjectByName('FaderCap') ??
      null;

    const keys: Record<KeycapId, THREE.Object3D | null> = {
      PLAY: clonedScene.getObjectByName('btn_play') ?? null,
      STOP: clonedScene.getObjectByName('btn_stop') ?? null,
      RECORD: clonedScene.getObjectByName('btn_record') ?? null,
      MODE: clonedScene.getObjectByName('btn_mode') ?? null,
      SCAN: clonedScene.getObjectByName('btn_scan') ?? null,
      FM: clonedScene.getObjectByName('btn_fm') ?? null,
      CUE: clonedScene.getObjectByName('btn_cue') ?? null,
    };

    const keyBaseY: Record<KeycapId, number> = {
      PLAY: keys.PLAY?.position.y ?? 0.524,
      STOP: keys.STOP?.position.y ?? 0.524,
      RECORD: keys.RECORD?.position.y ?? 0.519,
      MODE: keys.MODE?.position.y ?? 0.519,
      SCAN: keys.SCAN?.position.y ?? 0.519,
      FM: keys.FM?.position.y ?? 0.519,
      CUE: keys.CUE?.position.y ?? 0.544,
    };

    const explodeLayers: { node: THREE.Object3D; restY: number; offset: number }[] = [];
    for (const [name, offset] of Object.entries(EXPLODE_LAYER_OFFSETS)) {
      const node = clonedScene.getObjectByName(name);
      if (node) {
        explodeLayers.push({ node, restY: node.position.y, offset });
      }
    }

    const vinylRestY = vinylGroup?.position.y ?? PLATTER_POS[1];
    const faderRestY = faderKnob?.position.y ?? 0.534;

    // Collect chassis aluminum meshes, dedicated orange_trim meshes, and radial-brushed machined metal targets
    const chassisAluMeshes: THREE.Mesh[] = [];
    const trimMeshes: THREE.Mesh[] = [];
    const radialBrushedAluMeshes: THREE.Mesh[] = [];
    const radialBrushedSteelMeshes: THREE.Mesh[] = [];
    const orangeTrimNode = clonedScene.getObjectByName('orange_trim');
    const CHASSIS_PARENTS = new Set(['chassis_top_deck', 'chassis_console']);
    const BRUSHED_PARENTS = new Set(['sub_platter', 'spindle_pin', 'record_clamp']);

    clonedScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = !Array.isArray(obj.material) ? obj.material : null;
      if (!mat) return;

      // Track MAT_Aluminum_Anodized specifically on chassis deck & console shells
      if (mat.name === 'MAT_Aluminum_Anodized') {
        let p: THREE.Object3D | null = obj;
        while (p) {
          if (CHASSIS_PARENTS.has(p.name)) {
            // Ensure uniform world-density UVs exist so procedural roughness/bump maps match side modules 1:1
            obj.geometry = obj.geometry.clone();
            applyUniformBoxUVs(obj.geometry, 0.35);
            chassisAluMeshes.push(obj);
            break;
          }
          if (BRUSHED_PARENTS.has(p.name)) {
            radialBrushedAluMeshes.push(obj);
            break;
          }
          p = p.parent;
        }
      } else if (mat.name === 'MAT_Stainless_Steel') {
        let p: THREE.Object3D | null = obj;
        while (p) {
          if (BRUSHED_PARENTS.has(p.name)) {
            radialBrushedSteelMeshes.push(obj);
            break;
          }
          p = p.parent;
        }
      }
    });

    if (orangeTrimNode) {
      orangeTrimNode.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          trimMeshes.push(child);
        }
      });
    }

    return {
      subPlatter,
      vinylGroup,
      vinylDisc,
      vinylLabel,
      tonearmYaw,
      tonearmPitch,
      oledMesh,
      oledCoverGlassMesh,
      switchRpm,
      switchCrackle,
      faderKnob,
      keys,
      keyBaseY,
      explodeLayers,
      vinylRestY,
      faderRestY,
      chassisAluMeshes,
      trimMeshes,
      radialBrushedAluMeshes,
      radialBrushedSteelMeshes,
    };
  }, [clonedScene]);

  const oledMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  // Attach live CanvasTexture to `oled_screen_mesh`
  useEffect(() => {
    oledController.forceRefresh();
    const oledMat = new THREE.MeshStandardMaterial({
      color: '#000000',
      emissive: '#FFFFFF',
      emissiveMap: oledController.texture,
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.05,
      toneMapped: false,
    });
    oledMatRef.current = oledMat;
    if (refs.oledMesh) {
      refs.oledMesh.material = oledMat;
    }
    return () => {
      oledMatRef.current = null;
      oledMat.dispose();
      oledController.dispose();
    };
  }, [oledController, refs.oledMesh]);

  // Enhance `vinyl_disc` with physical pressing materials (SILVER, ORANGE, CHARCOAL, CLEAR, SPLATTER)
  useEffect(() => {
    const spec = FINISH_SPECS[displayedFinish];
    const isClear = displayedFinish === 'CLEAR';

    const vinylMat = new THREE.MeshPhysicalMaterial({
      color: spec.color,
      map: spec.useSplatterMap ? splatterTexture : null,
      metalness: spec.metalness,
      roughness: spec.roughness,
      roughnessMap: isClear ? null : vinylTextures.roughnessMap,
      bumpMap: vinylTextures.bumpMap,
      bumpScale: spec.bumpScale,
      clearcoat: spec.clearcoat,
      clearcoatRoughness: spec.clearcoatRoughness,
      anisotropy: spec.anisotropy,
      anisotropyMap: vinylTextures.anisotropyMap,
      transmission: spec.transmission ?? 0,
      ior: spec.ior ?? 1.5,
      thickness: spec.thickness ?? 0,
      attenuationColor: isClear ? new THREE.Color('#DCE5EE') : undefined,
      attenuationDistance: isClear ? 0.65 : undefined,
    });

    if (refs.vinylDisc) {
      refs.vinylDisc.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.material = vinylMat;
          // Clear acrylic lets strobe dots underneath read cleanly without dark shadow occlusion
          child.castShadow = !isClear;
        }
      });
    }

    return () => {
      vinylMat.dispose();
    };
  }, [displayedFinish, refs.vinylDisc, vinylTextures, splatterTexture]);

  // Upgrade `oled_cover_glass` (MAT_Cover_Glass) to glossy studio cover glass catching crisp specular highlights
  useEffect(() => {
    if (!refs.oledCoverGlassMesh) return;
    const coverGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.14,
      roughness: 0.03,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 1.0,
      depthWrite: false,
    });
    refs.oledCoverGlassMesh.material = coverGlassMat;
    refs.oledCoverGlassMesh.castShadow = false;
    refs.oledCoverGlassMesh.receiveShadow = false;
    refs.oledCoverGlassMesh.renderOrder = 5;
    return () => {
      coverGlassMat.dispose();
    };
  }, [refs.oledCoverGlassMesh]);

  // Apply radial brushed anisotropic MeshPhysicalMaterial onto sub_platter, spindle_pin, and record_clamp
  useEffect(() => {
    const brushedAluMat = new THREE.MeshPhysicalMaterial({
      color: '#DFE2E6',
      metalness: 0.86,
      roughness: 0.96,
      roughnessMap: radialBrushedTextures.roughnessMap,
      bumpMap: radialBrushedTextures.bumpMap,
      bumpScale: 0.0038,
      anisotropy: 0.65,
      anisotropyMap: radialBrushedTextures.anisotropyMap,
      clearcoat: 0.12,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.15,
    });

    const brushedSteelMat = new THREE.MeshPhysicalMaterial({
      color: '#D4D8DF',
      metalness: 0.95,
      roughness: 0.82,
      roughnessMap: radialBrushedTextures.roughnessMap,
      bumpMap: radialBrushedTextures.bumpMap,
      bumpScale: 0.003,
      anisotropy: 0.65,
      anisotropyMap: radialBrushedTextures.anisotropyMap,
      clearcoat: 0.18,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.22,
    });

    refs.radialBrushedAluMeshes.forEach((mesh) => {
      mesh.material = brushedAluMat;
    });
    refs.radialBrushedSteelMeshes.forEach((mesh) => {
      mesh.material = brushedSteelMat;
    });

    return () => {
      brushedAluMat.dispose();
      brushedSteelMat.dispose();
    };
  }, [refs.radialBrushedAluMeshes, refs.radialBrushedSteelMeshes, radialBrushedTextures]);

  // Real-time Chassis Colorway Switching using shared CHASSIS_PBR_PRESETS (exact parity with ModularAccessories)
  useEffect(() => {
    refs.chassisAluMeshes.forEach((mesh) => {
      if (!Array.isArray(mesh.material)) {
        applyChassisPbrMaterial(mesh.material, chassisColor, aluTextures);
      }
    });

    refs.trimMeshes.forEach((mesh) => {
      if (!Array.isArray(mesh.material)) {
        applyTrimPbrMaterial(mesh.material, chassisColor);
      }
    });
  }, [chassisColor, refs.chassisAluMeshes, refs.trimMeshes, aluTextures]);

  useEffect(() => {
    return () => {
      aluTextures.dispose();
      vinylTextures.dispose();
      splatterTexture.dispose();
      radialBrushedTextures.dispose();
    };
  }, [aluTextures, vinylTextures, splatterTexture, radialBrushedTextures]);

  // Sync dynamic circular ID3 / TP-V1 center label texture onto `vinyl_label`
  useEffect(() => {
    const labelMat = new THREE.MeshStandardMaterial({
      map: centerLabelTexture,
      roughness: 0.5,
      metalness: 0.06,
    });

    if (refs.vinylLabel) {
      refs.vinylLabel.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const matName =
            !Array.isArray(child.material) && child.material ? child.material.name : '';
          if (matName === 'MAT_Vinyl_Label' || matName === '') {
            child.material = labelMat;
          }
        }
      });
    }

    return () => {
      labelMat.dispose();
      centerLabelTexture.dispose();
    };
  }, [centerLabelTexture, refs.vinylLabel]);

  // Mechanical simulation refs
  const angularVelocityRef = useRef(0);
  const platterAngleRef = useRef(0);
  const armStateRef = useRef<ArmMotionState>('REST');
  const lastStopNonceRef = useRef(0);
  const lastCueNonceRef = useRef(0);
  const explodeFactorRef = useRef(0);
  const deckDecalRef = useRef<THREE.Mesh>(null);
  const consoleDecalRef = useRef<THREE.Mesh>(null);

  const displayedFinishRef = useRef<DiscFinish>(finish);
  const swapTargetFinishRef = useRef<DiscFinish>(finish);
  const swapStageRef = useRef<SwapMotionStage>('IDLE');
  const dropVelYRef = useRef(0);
  const bounceTimeRef = useRef(0);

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
  const lastPulseSeqRef = useRef(0);
  const pulseStrengthRef = useRef(0);
  const pulseLabelRef = useRef('');

  // Reusable zero-allocation raycasting refs for fader, platter scrub & tonearm drag
  const dragModeRef = useRef<DragMode>('none');
  const dragRaycasterRef = useRef(new THREE.Raycaster());
  const dragNdcRef = useRef(new THREE.Vector2());
  const faderPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.534));
  const vinylPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), -VINYL_SURFACE_Y));
  const tonearmPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TONEARM_PLANE_Y));
  const dragHitRef = useRef(new THREE.Vector3());

  // Platter scrub / click-to-seek tracking state
  const platterDragStateRef = useRef({
    startX: 0,
    startY: 0,
    prevAngle: 0,
    prevMs: 0,
    didDrag: false,
    hitRadius: 0,
    lastOmega: 0,
    lastElapsedSyncMs: 0,
  });

  // Tonearm horizontal drag state
  const tonearmDragYawRef = useRef(GROOVE_OUTER_YAW);
  const suppressNextClickRef = useRef(false);

  const raycastToPlane = useCallback(
    (clientX: number, clientY: number, plane: THREE.Plane): THREE.Vector3 | null => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;

      dragNdcRef.current.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      dragRaycasterRef.current.setFromCamera(dragNdcRef.current, camera);
      return dragRaycasterRef.current.ray.intersectPlane(plane, dragHitRef.current)
        ? dragHitRef.current
        : null;
    },
    [camera, gl]
  );

  // Immediately cancel any platter/tonearm drag if Exploded View activates
  useEffect(() => {
    if (exploded && (dragModeRef.current === 'platter' || dragModeRef.current === 'tonearm')) {
      dragModeRef.current = 'none';
      setDraggingHardware(false);
      setHoveredCursor('none');
    }
  }, [exploded, setDraggingHardware]);

  // Window pointermove / pointerup / pointercancel / blur handlers — guarantees OrbitControls always re-enables
  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      const mode = dragModeRef.current;
      if (mode === 'none') return;

      if (mode === 'fader') {
        const hit = raycastToPlane(e.clientX, e.clientY, faderPlaneRef.current);
        if (hit) {
          const clampedZ = Math.max(FADER_Z_MIN, Math.min(FADER_Z_MAX, hit.z));
          setVolume((FADER_Z_MAX - clampedZ) / FADER_SPAN);
        }
        return;
      }

      if (mode === 'platter') {
        const state = useTurntableStore.getState();
        if (state.exploded || swapStageRef.current !== 'IDLE') return;

        const p = platterDragStateRef.current;
        if (!p.didDrag && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) >= 5) {
          p.didDrag = true;
          setHoveredCursor('grabbing');
        }

        const hit = raycastToPlane(e.clientX, e.clientY, vinylPlaneRef.current);
        if (!hit || !p.didDrag) return;

        const nextAngle = Math.atan2(hit.z - PLATTER_POS[2], hit.x - PLATTER_POS[0]);
        let dAngle = nextAngle - p.prevAngle;
        if (dAngle > Math.PI) dAngle -= Math.PI * 2;
        if (dAngle < -Math.PI) dAngle += Math.PI * 2;

        const nowMs = performance.now();
        const dtSec = Math.max(0.004, (nowMs - p.prevMs) / 1000);
        p.prevAngle = nextAngle;
        p.prevMs = nowMs;

        // Clockwise pointer motion (+dAngle) rotates platter clockwise (-rotation.y) & moves forward
        platterAngleRef.current -= dAngle;
        if (refs.subPlatter) refs.subPlatter.rotation.y = platterAngleRef.current;
        if (refs.vinylGroup) refs.vinylGroup.rotation.y = platterAngleRef.current;

        const omega = dAngle / dtSec;
        p.lastOmega = omega;

        // Map radial rotation to tactile scrub timestamp offset (~0.36s per rad)
        const deltaSec = dAngle * 0.36;
        const nextSec = audioEngine.applyScrubVelocity(omega, state.rpm, deltaSec);

        if (Math.abs(omega) > 0.35) {
          const intensity = Math.min(1, Math.abs(omega) / 10.5);
          const pitchFactor = Math.min(2.2, 0.55 + Math.abs(omega) / 7.5);
          foleyEngine.playVinylScratch(intensity, pitchFactor);
        }

        if (nowMs - p.lastElapsedSyncMs > 50) {
          p.lastElapsedSyncMs = nowMs;
          setElapsedSec(nextSec);
        }
        return;
      }

      if (mode === 'tonearm') {
        const state = useTurntableStore.getState();
        if (state.exploded) return;

        const hit = raycastToPlane(e.clientX, e.clientY, tonearmPlaneRef.current);
        if (!hit) return;

        const dx = hit.x - TONEARM_PIVOT_XZ[0];
        const dz = hit.z - TONEARM_PIVOT_XZ[1];
        const rawYaw = Math.atan2(dx, dz);
        const clampedYaw = THREE.MathUtils.clamp(rawYaw, GROOVE_INNER_YAW, GROOVE_OUTER_YAW);
        tonearmDragYawRef.current = clampedYaw;

        const progress = THREE.MathUtils.clamp(
          (GROOVE_OUTER_YAW - clampedYaw) / (GROOVE_OUTER_YAW - GROOVE_INNER_YAW),
          0,
          0.995
        );
        const track = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
        if (track && track.durationSec > 0) {
          setElapsedSec(progress * track.durationSec);
        }
      }
    };

    const finishDrag = () => {
      const mode = dragModeRef.current;
      if (mode === 'none') return;

      dragModeRef.current = 'none';
      setDraggingHardware(false);
      setHoveredCursor('none');

      const state = useTurntableStore.getState();

      if (mode === 'platter') {
        const p = platterDragStateRef.current;
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);

        if (p.didDrag) {
          angularVelocityRef.current = THREE.MathUtils.clamp(p.lastOmega * 0.4, 0, 8.0);
          audioEngine.releaseScrub(state.rpm);
        } else if (!state.exploded && swapStageRef.current === 'IDLE') {
          // Clean click without drag: Manual Needle Drop on groove while playing, else toggle play
          if (state.isPlaying && p.hitRadius >= 0.43 && p.hitRadius <= 1.21) {
            const progress = THREE.MathUtils.clamp((1.17 - p.hitRadius) / (1.17 - 0.46), 0, 0.995);
            seekToProgress(progress, true);
            armStateRef.current = 'LIFTING_IN';
          } else {
            togglePlay();
          }
        }
        return;
      }

      if (mode === 'tonearm') {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);

        if (!state.exploded) {
          const progress = THREE.MathUtils.clamp(
            (GROOVE_OUTER_YAW - tonearmDragYawRef.current) /
              (GROOVE_OUTER_YAW - GROOVE_INNER_YAW),
            0,
            0.995
          );
          seekToProgress(progress, true);
          if (!state.isPlaying) {
            play();
          } else {
            armStateRef.current = 'DROPPING';
          }
        }
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', finishDrag);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('blur', finishDrag);
      setDraggingHardware(false);
    };
  }, [
    play,
    raycastToPlane,
    refs.subPlatter,
    refs.vinylGroup,
    seekToProgress,
    setDraggingHardware,
    setElapsedSec,
    setVolume,
    togglePlay,
  ]);

  useFrame((clockState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const nowSec = clockState.clock.elapsedTime;
    const state = useTurntableStore.getState();

    // 0. Physical Vinyl Swap Interlock
    if (state.finish !== swapTargetFinishRef.current) {
      swapTargetFinishRef.current = state.finish;
    }

    if (
      swapStageRef.current === 'IDLE' &&
      swapTargetFinishRef.current !== displayedFinishRef.current
    ) {
      state.pauseForVinylSwap();
      const currentYaw = refs.tonearmYaw?.rotation.y ?? REST_YAW;
      if (currentYaw < -0.15 || armStateRef.current !== 'REST') {
        armStateRef.current = 'LIFTING_OUT';
        swapStageRef.current = 'WAIT_ARM_CLEAR';
      } else {
        foleyEngine.playVinylSleeveSlide('out');
        swapStageRef.current = 'EJECT_LIFT';
      }
    }

    const isSwapping = swapStageRef.current !== 'IDLE';
    const isScrubbingPlatter =
      dragModeRef.current === 'platter' && platterDragStateRef.current.didDrag;
    const isDraggingTonearm = dragModeRef.current === 'tonearm';

    // 0B. Interactive 3D Exploded View Vertical Separation (with tonearm park safety interlock)
    const armYawNow = refs.tonearmYaw?.rotation.y ?? REST_YAW;
    const tonearmClearForExplode = armYawNow >= -0.15;
    if (state.exploded && !tonearmClearForExplode) {
      if (
        armStateRef.current !== 'LIFTING_OUT' &&
        armStateRef.current !== 'SWINGING_OUT' &&
        armStateRef.current !== 'SEATING'
      ) {
        armStateRef.current = 'LIFTING_OUT';
      }
    }

    const explodeGoal = state.exploded && tonearmClearForExplode ? 1 : 0;
    const explodeRate = explodeGoal === 1 ? 6.2 : 7.4;
    let nextExplode = THREE.MathUtils.lerp(
      explodeFactorRef.current,
      explodeGoal,
      1 - Math.exp(-explodeRate * dt)
    );
    if (explodeGoal === 0 && nextExplode < 0.0005) nextExplode = 0;
    if (explodeGoal === 1 && nextExplode > 0.9995) nextExplode = 1;
    explodeFactorRef.current = nextExplode;

    for (let i = 0; i < refs.explodeLayers.length; i++) {
      const layer = refs.explodeLayers[i];
      layer.node.position.y = layer.restY + nextExplode * layer.offset;
    }

    const decalY = 0.4815 + nextExplode * KEYCAP_EXPLODE_OFFSET;
    if (deckDecalRef.current) deckDecalRef.current.position.y = decalY;
    if (consoleDecalRef.current) consoleDecalRef.current.position.y = decalY;

    faderPlaneRef.current.constant = -(refs.faderRestY + nextExplode * KEYCAP_EXPLODE_OFFSET);

    // 1. Sub-Platter & Vinyl Spin Inertia (yields cleanly to hand scrubbing while dragging)
    if (!isScrubbingPlatter) {
      const shouldSpin = state.isPlaying && !isSwapping && !state.exploded;
      const targetRad = shouldSpin
        ? ((state.rpm === 33 ? 33.33 : 45.0) * Math.PI * 2) / 60
        : 0;
      const inertiaRate = shouldSpin ? 4.4 : isSwapping || state.exploded ? 5.5 : 1.75;
      angularVelocityRef.current = THREE.MathUtils.lerp(
        angularVelocityRef.current,
        targetRad,
        1 - Math.exp(-inertiaRate * dt)
      );
      if (angularVelocityRef.current > 0.0004) {
        platterAngleRef.current -= angularVelocityRef.current * dt;
        if (refs.subPlatter) {
          refs.subPlatter.rotation.y = platterAngleRef.current;
        }
        if (refs.vinylGroup && !isSwapping) {
          refs.vinylGroup.rotation.y = platterAngleRef.current;
        }
      }
    }

    // 1B. Vinyl Swap Translation, Tilt & Damped Bounce
    const vinylBaseY = refs.vinylRestY + nextExplode * VINYL_EXPLODE_OFFSET;
    if (refs.vinylGroup) {
      const vPos = refs.vinylGroup.position;
      const vRot = refs.vinylGroup.rotation;

      if (!isSwapping) {
        vPos.x = PLATTER_POS[0];
        vPos.y = vinylBaseY;
        vPos.z = PLATTER_POS[2];
      } else {
        switch (swapStageRef.current) {
          case 'WAIT_ARM_CLEAR': {
            const armYaw = refs.tonearmYaw?.rotation.y ?? REST_YAW;
            if (armYaw > -0.15) {
              foleyEngine.playVinylSleeveSlide('out');
              swapStageRef.current = 'EJECT_LIFT';
            }
            break;
          }
          case 'EJECT_LIFT': {
            vPos.y = THREE.MathUtils.lerp(vPos.y, vinylBaseY + 0.34, 1 - Math.exp(-14 * dt));
            if (vPos.y >= vinylBaseY + 0.25) {
              swapStageRef.current = 'EJECT_SLIDE';
            }
            break;
          }
          case 'EJECT_SLIDE': {
            vPos.y = THREE.MathUtils.lerp(vPos.y, vinylBaseY + 0.34, 1 - Math.exp(-10 * dt));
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
            vPos.y = THREE.MathUtils.lerp(vPos.y, vinylBaseY + 0.34, 1 - Math.exp(-12 * dt));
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
            if (vPos.y <= vinylBaseY) {
              vPos.y = vinylBaseY;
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
              vPos.y = vinylBaseY + offset;
            } else {
              vPos.set(PLATTER_POS[0], vinylBaseY, PLATTER_POS[2]);
              vRot.z = 0;
              vRot.x = 0;
              swapStageRef.current = 'IDLE';
              state.setSwappingVinyl(false);
            }
            break;
          }
        }
      }
    }

    // 2. 2-Stage Damped Tonearm Kinematics (+ direct horizontal drag override)
    if (state.stopNonce !== lastStopNonceRef.current) {
      lastStopNonceRef.current = state.stopNonce;
      if (armStateRef.current !== 'REST') {
        armStateRef.current = 'LIFTING_OUT';
      }
    }

    if (state.cueNonce !== lastCueNonceRef.current) {
      lastCueNonceRef.current = state.cueNonce;
      if (!isSwapping && !state.exploded) {
        armStateRef.current = 'LIFTING_IN';
      }
    }

    const currTrack = state.tracks[state.activeTrackIdx] ?? state.tracks[0];
    const liveElapsed = audioEngine.getIsPlaying() ? audioEngine.getElapsedSec() : state.elapsedSec;
    const progress =
      currTrack.durationSec > 0
        ? Math.min(1, Math.max(0, liveElapsed / currTrack.durationSec))
        : 0;
    const grooveYaw = THREE.MathUtils.lerp(GROOVE_OUTER_YAW, GROOVE_INNER_YAW, progress);

    if (refs.tonearmYaw && refs.tonearmPitch) {
      let yaw = refs.tonearmYaw.rotation.y;
      let pitch = refs.tonearmPitch.rotation.x;

      if (isDraggingTonearm) {
        // Hover tonearm cleanly above vinyl while user drags across grooves
        yaw = THREE.MathUtils.lerp(yaw, tonearmDragYawRef.current, 1 - Math.exp(-18 * dt));
        pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-16 * dt));
      } else {
        switch (armStateRef.current) {
          case 'REST': {
            yaw = THREE.MathUtils.lerp(yaw, REST_YAW, 1 - Math.exp(-10 * dt));
            pitch = THREE.MathUtils.lerp(pitch, REST_PITCH, 1 - Math.exp(-10 * dt));
            if (state.isPlaying && !isSwapping && !state.exploded && nextExplode < 0.05) {
              armStateRef.current = 'LIFTING_IN';
            }
            break;
          }
          case 'LIFTING_IN': {
            if (!state.isPlaying || isSwapping || state.exploded) {
              armStateRef.current = Math.abs(yaw - REST_YAW) < 0.08 ? 'SEATING' : 'LIFTING_OUT';
              break;
            }
            pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-12 * dt));
            if (pitch <= LIFT_PITCH + 0.014) {
              armStateRef.current = 'SWINGING_IN';
            }
            break;
          }
          case 'SWINGING_IN': {
            if (!state.isPlaying || isSwapping || state.exploded) {
              armStateRef.current = isSwapping || state.exploded ? 'LIFTING_OUT' : 'PAUSED_HOVER';
              break;
            }
            pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-12 * dt));
            yaw = THREE.MathUtils.lerp(yaw, grooveYaw, 1 - Math.exp(-8.5 * dt));
            if (Math.abs(yaw - grooveYaw) < 0.012) {
              armStateRef.current = 'DROPPING';
            }
            break;
          }
          case 'DROPPING': {
            if (!state.isPlaying || isSwapping || state.exploded) {
              armStateRef.current = isSwapping || state.exploded ? 'LIFTING_OUT' : 'PAUSED_HOVER';
              break;
            }
            yaw = THREE.MathUtils.lerp(yaw, grooveYaw, 1 - Math.exp(-10 * dt));
            pitch = THREE.MathUtils.lerp(pitch, PLAY_PITCH, 1 - Math.exp(-8.0 * dt));
            if (pitch >= PLAY_PITCH - 0.007) {
              pitch = PLAY_PITCH;
              armStateRef.current = 'TRACKING';
              state.onStylusLanded();
            }
            break;
          }
          case 'TRACKING': {
            if (!state.isPlaying || isSwapping || state.exploded) {
              armStateRef.current = isSwapping || state.exploded ? 'LIFTING_OUT' : 'PAUSED_HOVER';
              break;
            }
            const grooveMicroBreath = Math.sin(platterAngleRef.current) * 0.0012;
            yaw = THREE.MathUtils.lerp(yaw, grooveYaw + grooveMicroBreath, 1 - Math.exp(-6 * dt));
            pitch = THREE.MathUtils.lerp(pitch, PLAY_PITCH, 1 - Math.exp(-14 * dt));
            break;
          }
          case 'PAUSED_HOVER': {
            if (isSwapping || state.exploded) {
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
            pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-12 * dt));
            if (pitch <= LIFT_PITCH + 0.012) {
              armStateRef.current = 'SWINGING_OUT';
            }
            break;
          }
          case 'SWINGING_OUT': {
            pitch = THREE.MathUtils.lerp(pitch, LIFT_PITCH, 1 - Math.exp(-12 * dt));
            yaw = THREE.MathUtils.lerp(yaw, REST_YAW, 1 - Math.exp(-6.8 * dt));
            if (Math.abs(yaw - REST_YAW) < 0.01) {
              yaw = REST_YAW;
              armStateRef.current = 'SEATING';
            }
            break;
          }
          case 'SEATING': {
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
      }

      const maxDownward = yaw > -0.22 ? REST_PITCH : PLAY_PITCH;
      refs.tonearmYaw.rotation.y = yaw;
      refs.tonearmPitch.rotation.x = Math.min(maxDownward, Math.max(LIFT_PITCH - 0.01, pitch));
    } else if (state.isPlaying && !state.stylusOnVinyl && !state.exploded) {
      state.onStylusLanded();
    }

    // 3. Tactile Keycap Press Travel & Spring Return
    if (state.keyPressPulse && state.keyPressPulse.seq !== lastKeyPulseSeqRef.current) {
      lastKeyPulseSeqRef.current = state.keyPressPulse.seq;
      keyReleaseAtRef.current[state.keyPressPulse.key] = nowSec + 0.095;
    }

    (Object.keys(refs.keys) as KeycapId[]).forEach((key) => {
      const node = refs.keys[key];
      if (!node) return;
      const isDepressed = nowSec < keyReleaseAtRef.current[key];
      const targetDepth = isDepressed ? KEYCAP_PRESS_TRAVEL : 0;
      const speed = isDepressed ? 36 : 22;
      const nextDepth = THREE.MathUtils.lerp(
        keyDepthRef.current[key],
        targetDepth,
        1 - Math.exp(-speed * dt)
      );
      keyDepthRef.current[key] = Math.max(KEYCAP_PRESS_TRAVEL, Math.min(0, nextDepth));
      node.position.y =
        refs.keyBaseY[key] + nextExplode * KEYCAP_EXPLODE_OFFSET + keyDepthRef.current[key];
    });

    // 4. Bat-Handle Toggle Switches (`switch_rpm` & `switch_crackle`)
    if (refs.switchRpm) {
      const targetAngle = state.rpm === 45 ? -0.44 : 0.44;
      refs.switchRpm.rotation.x = THREE.MathUtils.lerp(
        refs.switchRpm.rotation.x,
        targetAngle,
        1 - Math.exp(-20 * dt)
      );
    }
    if (refs.switchCrackle) {
      const targetAngle = state.crackleOn ? -0.44 : 0.44;
      refs.switchCrackle.rotation.x = THREE.MathUtils.lerp(
        refs.switchCrackle.rotation.x,
        targetAngle,
        1 - Math.exp(-20 * dt)
      );
    }

    // 5. Linear Gain Fader (`fader_knob`)
    if (refs.faderKnob) {
      const targetZ = FADER_Z_MAX - state.volume * FADER_SPAN;
      const faderRate = dragModeRef.current === 'fader' ? 42 : 18;
      refs.faderKnob.position.z = THREE.MathUtils.lerp(
        refs.faderKnob.position.z,
        targetZ,
        1 - Math.exp(-faderRate * dt)
      );
    }

    // 6. Live 60 FPS FFT + Queue Pulse -> 3D OLED CanvasTexture
    if (state.oledPulse && state.oledPulse.seq !== lastPulseSeqRef.current) {
      lastPulseSeqRef.current = state.oledPulse.seq;
      pulseStrengthRef.current = 1.0;
      pulseLabelRef.current = state.oledPulse.label;
    } else if (pulseStrengthRef.current > 0) {
      pulseStrengthRef.current = Math.max(0, pulseStrengthRef.current - dt * 0.72);
    }

    if (oledMatRef.current) {
      const baseEmissive = state.theme === 'dark' ? 1.45 : 1.2;
      oledMatRef.current.emissiveIntensity = baseEmissive + pulseStrengthRef.current * 0.55;
    }

    if (state.isStageVisible) {
      oledController.update({
        oledMode: state.oledMode,
        isPlaying: state.isPlaying,
        deckPhase: state.deckPhase,
        rpm: state.rpm,
        trackTitle: currTrack.title,
        elapsedSec: liveElapsed,
        durationSec: currTrack.durationSec,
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
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    const hit = findInteractiveNodeName(e.object);
    if (!hit) return;

    const state = useTurntableStore.getState();

    // Linear Gain Fader drag
    if (hit === 'fader_knob') {
      e.stopPropagation();
      audioEngine.unlock();
      foleyEngine.playKeycapClick('light');
      dragModeRef.current = 'fader';
      setDraggingHardware(true);
      setHoveredCursor('fader');
      const clampedZ = Math.max(FADER_Z_MIN, Math.min(FADER_Z_MAX, e.point.z));
      setVolume((FADER_Z_MAX - clampedZ) / FADER_SPAN);
      return;
    }

    // Direct Platter Scrubbing & Manual Needle Drop (disabled in Exploded View)
    if (PLATTER_NODES.has(hit)) {
      if (state.exploded || swapStageRef.current !== 'IDLE') return;
      e.stopPropagation();
      audioEngine.unlock();

      const planeHit =
        raycastToPlane(e.nativeEvent.clientX, e.nativeEvent.clientY, vinylPlaneRef.current) ??
        e.point;
      const dx = planeHit.x - PLATTER_POS[0];
      const dz = planeHit.z - PLATTER_POS[2];
      platterDragStateRef.current = {
        startX: e.nativeEvent.clientX,
        startY: e.nativeEvent.clientY,
        prevAngle: Math.atan2(dz, dx),
        prevMs: performance.now(),
        didDrag: false,
        hitRadius: Math.hypot(dx, dz),
        lastOmega: 0,
        lastElapsedSyncMs: 0,
      };
      dragModeRef.current = 'platter';
      setDraggingHardware(true);
      setHoveredCursor('grab');
      return;
    }

    // Direct Tonearm Horizontal Drag Seek (disabled in Exploded View)
    if (TONEARM_NODES.has(hit)) {
      if (state.exploded || swapStageRef.current !== 'IDLE') return;
      e.stopPropagation();
      audioEngine.unlock();
      foleyEngine.playStylusLift();
      tonearmDragYawRef.current = THREE.MathUtils.clamp(
        refs.tonearmYaw?.rotation.y ?? GROOVE_OUTER_YAW,
        GROOVE_INNER_YAW,
        GROOVE_OUTER_YAW
      );
      dragModeRef.current = 'tonearm';
      setDraggingHardware(true);
      setHoveredCursor('grabbing');
    }
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (dragModeRef.current !== 'none') return;
    const hit = findInteractiveNodeName(e.object);
    if (!hit) {
      if (hoveredCursor !== 'none') setHoveredCursor('none');
      return;
    }
    e.stopPropagation();

    const state = useTurntableStore.getState();
    let nextCursor: 'none' | 'pointer' | 'fader' | 'grab' = 'pointer';
    if (hit === 'fader_knob') {
      nextCursor = 'fader';
    } else if (PLATTER_NODES.has(hit) || TONEARM_NODES.has(hit)) {
      nextCursor = state.exploded ? 'none' : 'grab';
    }
    if (hoveredCursor !== nextCursor) setHoveredCursor(nextCursor);
  };

  const handlePointerOut = () => {
    if (dragModeRef.current === 'none' && hoveredCursor !== 'none') {
      setHoveredCursor('none');
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (suppressNextClickRef.current) return;
    const hit = findInteractiveNodeName(e.object);
    if (!hit || hit === 'fader_knob' || PLATTER_NODES.has(hit) || TONEARM_NODES.has(hit)) {
      return;
    }
    e.stopPropagation();

    switch (hit) {
      case 'btn_play':
        togglePlay();
        break;
      case 'btn_cue':
        triggerKeyPulse('CUE', 'none');
        togglePlay();
        break;
      case 'btn_stop':
        stop();
        break;
      case 'btn_record':
        triggerKeyPulse('RECORD', 'none');
        toggleCrackle();
        break;
      case 'btn_mode': {
        const current = useTurntableStore.getState().finish;
        const next = FINISH_CYCLE[(FINISH_CYCLE.indexOf(current) + 1) % FINISH_CYCLE.length];
        setFinish(next);
        break;
      }
      case 'btn_scan':
        if (e.shiftKey) {
          prevTrack();
        } else {
          nextTrack();
        }
        break;
      case 'btn_fm': {
        triggerKeyPulse('FM', 'heavy');
        const fileInput = document.getElementById('mp3-file-input') as HTMLInputElement | null;
        fileInput?.click();
        break;
      }
      case 'switch_rpm':
        toggleRpm();
        break;
      case 'switch_crackle':
        toggleCrackle();
        break;
    }
  };

  return (
    <group name="tp-v1-glb-rig">
      <primitive
        object={clonedScene}
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      />

      {/* Flush 2048px Swiss-industrial silkscreen legend over Left Platter Deck */}
      <mesh
        ref={deckDecalRef}
        name="deck-silkscreen-decal"
        position={[-0.69, 0.4815, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
        raycast={() => null}
      >
        <planeGeometry args={[3.22, 3.2]} />
        <meshStandardMaterial
          map={deckSilkscreen}
          transparent
          roughness={0.55}
          metalness={0.05}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>

      {/* Flush 2048px Swiss-industrial silkscreen legend over Right Control Console */}
      <mesh
        ref={consoleDecalRef}
        name="console-silkscreen-decal"
        position={[1.6125, 0.4815, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
        raycast={() => null}
      >
        <planeGeometry args={[1.255, 3.2]} />
        <meshStandardMaterial
          map={controlSilkscreen}
          transparent
          roughness={0.55}
          metalness={0.05}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>

      <ExplodedAnnotations active={exploded} />
    </group>
  );
}

export interface GlbTurntableAdapterProps {
  modelUrl?: string;
  forceGlb?: boolean;
}

/**
 * Draco GLB swap adapter for `public/models/tp-v1.glb`.
 * Supports `?model=procedural` forced fallback, `?model=glb`, `forceGlb`, and build-time
 * `__HAS_CUSTOM_GLB__` detection with zero 404 network noise.
 */
export function GlbTurntableAdapter({
  modelUrl = DEFAULT_MODEL_URL,
  forceGlb = false,
}: GlbTurntableAdapterProps) {
  const modelParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('model')
      : null;

  const shouldLoadGlb =
    modelParam === 'procedural'
      ? false
      : forceGlb || modelParam === 'glb' || __HAS_CUSTOM_GLB__;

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
