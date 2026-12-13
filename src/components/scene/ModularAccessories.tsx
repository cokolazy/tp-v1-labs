import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox, useGLTF } from '@react-three/drei';
import { useTurntableStore, type ChassisColor } from '../../store/useTurntableStore';
import { audioEngine } from '../../audio/AudioEngine';
import {
  applyChassisPbrMaterial,
  applyTrimPbrMaterial,
  applyUniformBoxUVs,
  createAluminumTextures,
  createModuleP1SilkscreenTexture,
  createModuleS1SilkscreenTexture,
  createRadialBrushedMetalTextures,
  type AluminumTextureSet,
  type RadialBrushedTextureSet,
} from './proceduralMaps';

const DRACO_DECODER_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
const TP_P1_MODEL_URL = '/models/tp-p1-tube.glb';
const TP_S1_MODEL_URL = '/models/tp-s1-monitor.glb';

// Exact horizontal dock center aligned with tp-v1.glb right bumper (x=2.300 + 0.065 seam + 0.6275 half-width)
const MODULE_DOCK_X = 2.9925;

// Exact hinge angle constants: 0 deg closed <-> 58 deg open (negative X lifts front edge +Y)
const DUST_COVER_CLOSED_RAD = 0;
const DUST_COVER_OPEN_RAD = -THREE.MathUtils.degToRad(58);

/**
 * Beveled clear acrylic hinged dust cover (0° <-> 58° damped hydraulic hinge).
 * Dimensions (4.54 x 0.52 x 3.16) clear lifted tonearm (y=0.855) and counterweight (y=0.78) cleanly.
 */
function HingedDustCover() {
  const dustCoverInstalled = useTurntableStore((s) => s.dustCoverInstalled);
  const dustCoverOpen = useTurntableStore((s) => s.dustCoverOpen);
  const toggleDustCoverOpen = useTurntableStore((s) => s.toggleDustCoverOpen);

  const rootRef = useRef<THREE.Group>(null);
  const lidPivotRef = useRef<THREE.Group>(null);
  const angleRef = useRef(dustCoverOpen ? DUST_COVER_OPEN_RAD : DUST_COVER_CLOSED_RAD);
  const velRef = useRef(0);
  const explodeYRef = useRef(0);

  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const acrylicMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#F6FAFF',
        transmission: 0.92,
        opacity: 1,
        transparent: false,
        roughness: 0.06,
        metalness: 0.02,
        ior: 1.49,
        thickness: 0.06,
        reflectivity: 0.9,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        attenuationColor: new THREE.Color('#DCE6F0'),
        attenuationDistance: 4.0,
      }),
    []
  );

  const edgeRimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D8E0E8',
        transparent: true,
        opacity: 0.42,
        roughness: 0.14,
        metalness: 0.18,
      }),
    []
  );

  useEffect(() => {
    return () => {
      acrylicMat.dispose();
      edgeRimMat.dispose();
    };
  }, [acrylicMat, edgeRimMat]);

  useFrame((_, rawDelta) => {
    if (!dustCoverInstalled) return;
    const dt = Math.min(rawDelta, 0.05);
    const state = useTurntableStore.getState();

    const targetRad =
      state.dustCoverOpen || state.exploded ? DUST_COVER_OPEN_RAD : DUST_COVER_CLOSED_RAD;
    const stiffness = 68;
    const damping = 13.5;
    velRef.current += (targetRad - angleRef.current) * stiffness * dt;
    velRef.current *= Math.exp(-damping * dt);
    angleRef.current += velRef.current * dt;

    if (angleRef.current > 0) {
      angleRef.current = 0;
      velRef.current = 0;
    }

    if (lidPivotRef.current) {
      lidPivotRef.current.rotation.x = angleRef.current;
    }

    const targetY = state.exploded ? 0.62 : 0;
    explodeYRef.current = THREE.MathUtils.lerp(
      explodeYRef.current,
      targetY,
      1 - Math.exp(-6.5 * dt)
    );
    if (rootRef.current) {
      rootRef.current.position.y = explodeYRef.current;
    }
  });

  if (!dustCoverInstalled) return null;

  const handleLidClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    toggleDustCoverOpen();
  };

  const W = 4.54;
  const H = 0.52;
  const D = 3.16;
  const T = 0.022;

  return (
    <group ref={rootRef} name="dust-cover-assembly">
      {[-1.55, 1.45].map((hx, idx) => (
        <group key={`hinge-${idx}`} position={[hx, 0.455, -1.615]}>
          <RoundedBox args={[0.26, 0.095, 0.055]} radius={0.01} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#16181C" metalness={0.72} roughness={0.34} />
          </RoundedBox>
          <mesh position={[0, 0.028, 0.015]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.28, 16]} />
            <meshStandardMaterial color="#AEB2B8" metalness={0.94} roughness={0.2} />
          </mesh>
        </group>
      ))}

      <group
        ref={lidPivotRef}
        position={[0, 0.482, -1.595]}
        onClick={handleLidClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <RoundedBox
          args={[W, T, D]}
          radius={0.008}
          smoothness={3}
          position={[0, H - T * 0.5, D * 0.5]}
          material={acrylicMat}
          castShadow={false}
          receiveShadow={false}
        />
        <mesh
          position={[0, (H - T) * 0.5, D - T * 0.5]}
          material={acrylicMat}
          castShadow={false}
          receiveShadow={false}
        >
          <boxGeometry args={[W - T * 2, H - T, T]} />
        </mesh>
        <mesh
          position={[0, (H - T) * 0.5, T * 0.5]}
          material={acrylicMat}
          castShadow={false}
          receiveShadow={false}
        >
          <boxGeometry args={[W - T * 2, H - T, T]} />
        </mesh>
        <mesh
          position={[-W * 0.5 + T * 0.5, (H - T) * 0.5, D * 0.5]}
          material={acrylicMat}
          castShadow={false}
          receiveShadow={false}
        >
          <boxGeometry args={[T, H - T, D]} />
        </mesh>
        <mesh
          position={[W * 0.5 - T * 0.5, (H - T) * 0.5, D * 0.5]}
          material={acrylicMat}
          castShadow={false}
          receiveShadow={false}
        >
          <boxGeometry args={[T, H - T, D]} />
        </mesh>

        <mesh position={[0, H, D]} material={edgeRimMat} castShadow={false} receiveShadow={false}>
          <boxGeometry args={[W, 0.01, 0.01]} />
        </mesh>
        <mesh position={[0, H, 0.01]} material={edgeRimMat} castShadow={false} receiveShadow={false}>
          <boxGeometry args={[W, 0.01, 0.01]} />
        </mesh>
        <mesh
          position={[-W * 0.5, H, D * 0.5]}
          material={edgeRimMat}
          castShadow={false}
          receiveShadow={false}
        >
          <boxGeometry args={[0.01, 0.01, D]} />
        </mesh>
        <mesh
          position={[W * 0.5, H, D * 0.5]}
          material={edgeRimMat}
          castShadow={false}
          receiveShadow={false}
        >
          <boxGeometry args={[0.01, 0.01, D]} />
        </mesh>

        {[-1.55, 1.45].map((hx, idx) => (
          <RoundedBox
            key={`hinge-leaf-${idx}`}
            args={[0.24, 0.14, 0.042]}
            radius={0.008}
            smoothness={3}
            position={[hx, 0.08, 0.018]}
          >
            <meshStandardMaterial color="#181A1E" metalness={0.76} roughness={0.32} />
          </RoundedBox>
        ))}

        {[-2.1, 2.1].map((bx, idx) => (
          <mesh key={`bump-${idx}`} position={[bx, 0.006, D - 0.025]}>
            <cylinderGeometry args={[0.026, 0.028, 0.012, 16]} />
            <meshStandardMaterial color="#141619" roughness={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

const NO_SHADOW_MODULE_NODES = new Set([
  'tube_glass_l',
  'tube_glass_r',
  'tube_filament_l',
  'tube_filament_r',
]);

function isTransparentModuleMesh(obj: THREE.Mesh, matName: string): boolean {
  if (matName === 'MAT_Tube_Glass' || matName === 'MAT_Cover_Glass') return true;
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (NO_SHADOW_MODULE_NODES.has(curr.name)) return true;
    curr = curr.parent;
  }
  return false;
}

/**
 * Clones a loaded module GLB scene, clones per-mesh materials, applies uniform 0.35 box UVs
 * on `MAT_Aluminum_Anodized` meshes, and collects chassis & trim targets for 1:1 colorway parity.
 */
function prepareModuleGlbScene(sourceScene: THREE.Group, trimNodeName: string) {
  const root = sourceScene.clone(true);
  const chassisMeshes: THREE.Mesh[] = [];
  const trimMeshes: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => m.clone());
    } else if (obj.material) {
      obj.material = obj.material.clone();
    }

    const mat = !Array.isArray(obj.material) ? obj.material : null;
    const isGlassOrFilament = isTransparentModuleMesh(obj, mat?.name ?? '');
    obj.castShadow = !isGlassOrFilament;
    obj.receiveShadow = !isGlassOrFilament;

    if (mat && mat.name === 'MAT_Aluminum_Anodized') {
      obj.geometry = obj.geometry.clone();
      applyUniformBoxUVs(obj.geometry, 0.35);
      chassisMeshes.push(obj);
    }
  });

  const trimNode = root.getObjectByName(trimNodeName);
  if (trimNode) {
    trimNode.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        trimMeshes.push(child);
      }
    });
  }

  return { root, chassisMeshes, trimMeshes };
}

interface ModuleGlbProps {
  chassisColor: ChassisColor;
  aluTextures: AluminumTextureSet;
  radialBrushedTextures: RadialBrushedTextureSet;
}

/**
 * Blender-authored Draco GLB TP-P1 Vacuum Tube Preamp:
 * - 1:1 CNC billet chassis & trim PBR parity with TP-V1
 * - Crystal-clear vacuum tube glass (`tube_glass_l`, `tube_glass_r`)
 * - Audio-reactive glowing #FF6A1A filaments (`tube_filament_l`, `tube_filament_r`)
 * - Live volume-synced CNC knurled gain dial (`p1_gain_dial`) with radial brushed anisotropy
 * - Flush 2048px auto-inverting Swiss silkscreen legend & radial gain scale
 */
function TubePreampGlb({ chassisColor, aluTextures, radialBrushedTextures }: ModuleGlbProps) {
  const { scene } = useGLTF(TP_P1_MODEL_URL, DRACO_DECODER_URL);
  const volume = useTurntableStore((s) => s.volume);

  const tubeLightRef = useRef<THREE.PointLight>(null);
  const smoothEnergyRef = useRef(0);

  const prepared = useMemo(() => prepareModuleGlbScene(scene, 'p1_trim'), [scene]);

  const silkscreenTexture = useMemo(
    () => createModuleP1SilkscreenTexture(chassisColor),
    [chassisColor]
  );

  useEffect(() => {
    silkscreenTexture.needsUpdate = true;
    return () => {
      silkscreenTexture.dispose();
    };
  }, [silkscreenTexture]);

  const tubeGlassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.2,
        roughness: 0.04,
        metalness: 0.06,
        ior: 1.5,
        reflectivity: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        depthWrite: false,
      }),
    []
  );

  const filamentMatL = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFA45B',
        emissive: '#FF6A1A',
        emissiveIntensity: 2.4,
        roughness: 0.2,
        metalness: 0.05,
        toneMapped: false,
      }),
    []
  );

  const filamentMatR = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFA45B',
        emissive: '#FF6A1A',
        emissiveIntensity: 2.35,
        roughness: 0.2,
        metalness: 0.05,
        toneMapped: false,
      }),
    []
  );

  const gainDialNode = useMemo(
    () => prepared.root.getObjectByName('p1_gain_dial') ?? null,
    [prepared.root]
  );

  useEffect(() => {
    useTurntableStore.getState().bumpShadowSync();
  }, [prepared.root]);

  // Bind crystal-clear glass & emissive filament materials onto named Blender nodes
  useEffect(() => {
    const applyMatToNode = (
      name: string,
      mat: THREE.Material,
      opts?: { castShadow?: boolean; renderOrder?: number }
    ) => {
      const node = prepared.root.getObjectByName(name);
      if (!node) return;
      node.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.material = mat;
          if (opts?.castShadow !== undefined) child.castShadow = opts.castShadow;
          if (opts?.renderOrder !== undefined) child.renderOrder = opts.renderOrder;
        }
      });
    };

    applyMatToNode('tube_glass_l', tubeGlassMat, { castShadow: false, renderOrder: 4 });
    applyMatToNode('tube_glass_r', tubeGlassMat, { castShadow: false, renderOrder: 4 });
    applyMatToNode('tube_filament_l', filamentMatL, { castShadow: false });
    applyMatToNode('tube_filament_r', filamentMatR, { castShadow: false });

    return () => {
      tubeGlassMat.dispose();
      filamentMatL.dispose();
      filamentMatR.dispose();
    };
  }, [prepared.root, tubeGlassMat, filamentMatL, filamentMatR]);

  // Apply radial brushed anisotropic metal to machined crown of `p1_gain_dial`
  useEffect(() => {
    if (!gainDialNode) return;
    const brushedDialMat = new THREE.MeshPhysicalMaterial({
      color: '#D6DAE0',
      metalness: 0.94,
      roughness: 0.84,
      roughnessMap: radialBrushedTextures.roughnessMap,
      bumpMap: radialBrushedTextures.bumpMap,
      bumpScale: 0.0032,
      anisotropy: 0.65,
      anisotropyMap: radialBrushedTextures.anisotropyMap,
      clearcoat: 0.16,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.2,
    });

    gainDialNode.traverse((child) => {
      if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
        if (child.material.name === 'MAT_Stainless_Steel') {
          child.material = brushedDialMat;
        }
      }
    });

    return () => {
      brushedDialMat.dispose();
    };
  }, [gainDialNode, radialBrushedTextures]);

  // Apply live 1:1 chassis colorway & trim PBR parity
  useEffect(() => {
    prepared.chassisMeshes.forEach((mesh) => {
      if (!Array.isArray(mesh.material)) {
        applyChassisPbrMaterial(mesh.material, chassisColor, aluTextures);
      }
    });
    prepared.trimMeshes.forEach((mesh) => {
      if (!Array.isArray(mesh.material)) {
        applyTrimPbrMaterial(mesh.material, chassisColor);
      }
    });
  }, [chassisColor, prepared, aluTextures]);

  useFrame((clockState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const liveEnergy = audioEngine.getLevelEnergy();
    smoothEnergyRef.current = THREE.MathUtils.lerp(
      smoothEnergyRef.current,
      liveEnergy,
      1 - Math.exp(-10 * dt)
    );

    const idleBreath = Math.sin(clockState.clock.elapsedTime * 2.1) * 0.16;
    const glow = Math.min(3.5, Math.max(2.2, 2.35 + idleBreath + smoothEnergyRef.current * 1.35));
    filamentMatL.emissiveIntensity = glow;
    filamentMatR.emissiveIntensity = glow * 0.96;

    if (tubeLightRef.current) {
      tubeLightRef.current.intensity = 0.72 + smoothEnergyRef.current * 0.85;
    }

    if (gainDialNode) {
      const targetAngle = THREE.MathUtils.lerp(2.1, -2.1, volume);
      gainDialNode.rotation.y = THREE.MathUtils.lerp(
        gainDialNode.rotation.y,
        targetAngle,
        1 - Math.exp(-14 * dt)
      );
    }
  });

  return (
    <group name="tp-p1-glb-wrapper">
      <primitive object={prepared.root} />
      <mesh
        name="tp-p1-silkscreen-decal"
        position={[0, 0.4815, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
        raycast={() => null}
      >
        <planeGeometry args={[1.255, 3.2]} />
        <meshStandardMaterial
          map={silkscreenTexture}
          transparent
          roughness={0.55}
          metalness={0.05}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      <pointLight
        ref={tubeLightRef}
        position={[0, 0.76, -0.56]}
        color="#FF6A1A"
        intensity={0.85}
        distance={1.35}
        decay={2}
      />
    </group>
  );
}

/**
 * Blender-authored Draco GLB TP-S1 Minimalist Low-Profile Mini Monitor:
 * - Identical CNC slab profile, bevels, front M3 hex bolts & lower trim to TP-V1
 * - Live bass-reactive axial excursion on `s1_woofer_cone` driven by AudioEngine FFT
 * - Flush 2048px auto-inverting Swiss silkscreen legend & level scale
 */
function StudioMonitorGlb({ chassisColor, aluTextures, radialBrushedTextures }: ModuleGlbProps) {
  const { scene } = useGLTF(TP_S1_MODEL_URL, DRACO_DECODER_URL);
  const bassSmoothRef = useRef(0);

  const prepared = useMemo(() => prepareModuleGlbScene(scene, 's1_trim'), [scene]);

  const silkscreenTexture = useMemo(
    () => createModuleS1SilkscreenTexture(chassisColor),
    [chassisColor]
  );

  useEffect(() => {
    silkscreenTexture.needsUpdate = true;
    return () => {
      silkscreenTexture.dispose();
    };
  }, [silkscreenTexture]);

  useEffect(() => {
    useTurntableStore.getState().bumpShadowSync();
  }, [prepared.root]);

  const wooferRef = useMemo(() => {
    const node = prepared.root.getObjectByName('s1_woofer_cone') ?? null;
    return { node, restY: node?.position.y ?? 0.458 };
  }, [prepared.root]);

  // Apply radial brushed anisotropic metal onto machined steel micro-knob & fasteners
  useEffect(() => {
    const brushedMetalMat = new THREE.MeshPhysicalMaterial({
      color: '#D6DAE0',
      metalness: 0.94,
      roughness: 0.84,
      roughnessMap: radialBrushedTextures.roughnessMap,
      bumpMap: radialBrushedTextures.bumpMap,
      bumpScale: 0.0028,
      anisotropy: 0.65,
      anisotropyMap: radialBrushedTextures.anisotropyMap,
      envMapIntensity: 1.18,
    });

    prepared.root.traverse((child) => {
      if (child instanceof THREE.Mesh && !Array.isArray(child.material)) {
        if (child.material.name === 'MAT_Stainless_Steel') {
          if (!child.geometry.attributes.uv) {
            child.geometry = child.geometry.clone();
            applyUniformBoxUVs(child.geometry, 2.2);
          }
          child.material = brushedMetalMat;
        }
      }
    });

    return () => {
      brushedMetalMat.dispose();
    };
  }, [prepared.root, radialBrushedTextures]);

  // Apply live 1:1 chassis colorway & trim PBR parity
  useEffect(() => {
    prepared.chassisMeshes.forEach((mesh) => {
      if (!Array.isArray(mesh.material)) {
        applyChassisPbrMaterial(mesh.material, chassisColor, aluTextures);
      }
    });
    prepared.trimMeshes.forEach((mesh) => {
      if (!Array.isArray(mesh.material)) {
        applyTrimPbrMaterial(mesh.material, chassisColor);
      }
    });
  }, [chassisColor, prepared, aluTextures]);

  useFrame((_, rawDelta) => {
    if (!wooferRef.node) return;
    const dt = Math.min(rawDelta, 0.05);
    const bass = audioEngine.getBassEnergy();
    const speed = bass > bassSmoothRef.current ? 32 : 14;
    bassSmoothRef.current = THREE.MathUtils.lerp(
      bassSmoothRef.current,
      bass,
      1 - Math.exp(-speed * dt)
    );
    // Crisp axial excursion inside the recessed circular CNC acoustic bay
    wooferRef.node.position.y = wooferRef.restY + bassSmoothRef.current * 0.044;
  });

  return (
    <group name="tp-s1-glb-wrapper">
      <primitive object={prepared.root} />
      <mesh
        name="tp-s1-silkscreen-decal"
        position={[0, 0.4815, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
        raycast={() => null}
      >
        <planeGeometry args={[1.255, 3.2]} />
        <meshStandardMaterial
          map={silkscreenTexture}
          transparent
          roughness={0.55}
          metalness={0.05}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
    </group>
  );
}

/**
 * Magnetic right-docked side extension container with damped magnetic slide-in snap animation
 * and clean Exploded View separation revealing the gold pogo-pin coupler.
 */
function MagneticSideModule() {
  const activeModule = useTurntableStore((s) => s.activeModule);
  const chassisColor = useTurntableStore((s) => s.chassisColor);

  const aluTextures = useMemo(() => createAluminumTextures(), []);
  const radialBrushedTextures = useMemo(() => createRadialBrushedMetalTextures(false), []);
  useEffect(() => {
    return () => {
      aluTextures.dispose();
      radialBrushedTextures.dispose();
    };
  }, [aluTextures, radialBrushedTextures]);

  const dockGroupRef = useRef<THREE.Group>(null);
  const slideOffsetRef = useRef(1.35);
  const slideVelRef = useRef(0);
  const prevModRef = useRef(activeModule);

  useLayoutEffect(() => {
    if (activeModule === 'NONE') {
      prevModRef.current = activeModule;
      return;
    }
    if (activeModule !== prevModRef.current) {
      slideOffsetRef.current = 1.35;
      slideVelRef.current = 0;
    }
    prevModRef.current = activeModule;
    if (dockGroupRef.current) {
      dockGroupRef.current.position.set(MODULE_DOCK_X + slideOffsetRef.current, 0, 0);
    }
  }, [activeModule]);

  useFrame((_, rawDelta) => {
    if (activeModule === 'NONE' || !dockGroupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const state = useTurntableStore.getState();

    const targetOffset = state.exploded ? 0.46 : 0;
    const stiffness = 185;
    const damping = 18;
    slideVelRef.current += (targetOffset - slideOffsetRef.current) * stiffness * dt;
    slideVelRef.current *= Math.exp(-damping * dt);
    slideOffsetRef.current += slideVelRef.current * dt;

    if (slideOffsetRef.current < 0) {
      slideOffsetRef.current = 0;
      slideVelRef.current = 0;
    } else if (
      Math.abs(slideOffsetRef.current - targetOffset) < 0.0005 &&
      Math.abs(slideVelRef.current) < 0.002
    ) {
      slideOffsetRef.current = targetOffset;
      slideVelRef.current = 0;
    }

    dockGroupRef.current.position.x = MODULE_DOCK_X + slideOffsetRef.current;
  });

  if (activeModule === 'NONE') return null;

  return (
    <group ref={dockGroupRef} name="magnetic-side-module">
      <Suspense fallback={null}>
        {activeModule === 'TP_P1_TUBE' ? (
          <TubePreampGlb
            key="tp-p1-tube"
            chassisColor={chassisColor}
            aluTextures={aluTextures}
            radialBrushedTextures={radialBrushedTextures}
          />
        ) : (
          <StudioMonitorGlb
            key="tp-s1-monitor"
            chassisColor={chassisColor}
            aluTextures={aluTextures}
            radialBrushedTextures={radialBrushedTextures}
          />
        )}
      </Suspense>
    </group>
  );
}

/**
 * Modular hardware accessories aligned 1:1 with `tp-v1.glb`:
 * - Hinged Clear Acrylic Dust Cover (0° <-> 58°)
 * - Blender-authored Draco GLB Magnetic Side Extensions (`tp-p1-tube.glb` / `tp-s1-monitor.glb`)
 */
export function ModularAccessories() {
  return (
    <group name="tp-v1-modular-accessories">
      <HingedDustCover />
      <MagneticSideModule />
    </group>
  );
}
