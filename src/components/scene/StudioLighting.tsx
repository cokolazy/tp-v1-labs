import { useEffect, useState } from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useTurntableStore } from '../../store/useTurntableStore';

const SHADOW_SETTLE_DELAY_MS = 650;

export function StudioLighting() {
  const theme = useTurntableStore((s) => s.theme);
  const activeModule = useTurntableStore((s) => s.activeModule);
  const dustCoverInstalled = useTurntableStore((s) => s.dustCoverInstalled);
  const dustCoverOpen = useTurntableStore((s) => s.dustCoverOpen);
  const exploded = useTurntableStore((s) => s.exploded);
  const sceneReady = useTurntableStore((s) => s.sceneReady);
  const shadowSyncNonce = useTurntableStore((s) => s.shadowSyncNonce);
  const isDark = theme === 'dark';

  const [shadowsSettled, setShadowsSettled] = useState(false);
  const [shadowBakeKey, setShadowBakeKey] = useState(0);

  // Hide ContactShadows during motion (module slide, hinge swing, explode) and re-bake once settled
  useEffect(() => {
    setShadowsSettled(false);
    if (exploded || !sceneReady) return;

    const timerId = window.setTimeout(() => {
      setShadowBakeKey((prev) => prev + 1);
      setShadowsSettled(true);
    }, SHADOW_SETTLE_DELAY_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    theme,
    activeModule,
    dustCoverInstalled,
    dustCoverOpen,
    exploded,
    sceneReady,
    shadowSyncNonce,
  ]);

  return (
    <>
      {/* High-Contrast Architectural Studio Softbox & Negative-Fill Environment Rig */}
      <Environment
        key={theme}
        resolution={512}
        frames={1}
        environmentIntensity={isDark ? 0.68 : 1.08}
      >
        {/* Architectural Overhead Key Softbox Strip (traces OLED cover glass & brushed platter) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 2.4 : 3.2}
          color={isDark ? '#E9EFFA' : '#FFFFFF'}
          scale={[13, 3.2, 1]}
          position={[0.4, 7.6, 0.35]}
          rotation={[Math.PI / 2, 0, 0]}
        />

        {/* Crisp Left-Front Bevel Rim Strip (sculpts CNC chamfers, knurling & vinyl bowtie sheen) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 3.1 : 3.0}
          color={isDark ? '#DCE7F8' : '#FCFBF7'}
          scale={[7.5, 1.35, 1]}
          position={[-6.8, 3.4, 4.4]}
          target={[0, 0.45, 0]}
        />

        {/* Razor Right-Rear Rim Highlight Strip (catches #FF4D1A trim, tonearm wand & docked modules) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 3.8 : 2.8}
          color={isDark ? '#FFF2E8' : '#FFF9F4'}
          scale={[7.2, 1.25, 1]}
          position={[7.6, 3.1, -3.5]}
          target={[1.2, 0.45, 0]}
        />

        {/* Narrow Rear Hairline Rim Strip (traces rear chassis bevel & gimbal cap screws) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 2.2 : 1.65}
          color={isDark ? '#D2DFF2' : '#F4F4F0'}
          scale={[11.5, 0.9, 1]}
          position={[0.5, 4.0, -7.0]}
          target={[0.5, 0.45, 0]}
        />

        {/* Controlled Low Front Fill Strip (reveals front M3 counterbore bolts & lower perimeter trim) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 0.65 : 1.15}
          color="#F5F5F3"
          scale={[9.5, 1.1, 1]}
          position={[0.6, 1.15, 7.4]}
          target={[0.5, 0.25, 0]}
        />

        {/* Dark Negative-Fill Side Cards — carves Leica/Braun photographic metallic falloff & contrast */}
        <Lightformer
          form="rect"
          intensity={0.02}
          color="#040507"
          scale={[8, 7, 1]}
          position={[-7.8, 1.8, -1.6]}
          target={[0, 0.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.02}
          color="#040507"
          scale={[8, 7, 1]}
          position={[8.4, 1.8, 2.2]}
          target={[0.8, 0.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.03}
          color="#050608"
          scale={[12, 3.2, 1]}
          position={[0.4, 5.2, 5.8]}
          target={[0.4, 0.4, 0]}
        />

        {/* Subtle Neutral Cyclorama Floor Bounce */}
        {!isDark && (
          <Lightformer
            form="rect"
            intensity={0.42}
            color="#E8E8E4"
            scale={[14, 14, 1]}
            position={[0.4, -3.5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        )}
      </Environment>

      {/* Calibrated Studio Hemisphere Fill (restrained for strong negative-fill depth) */}
      <hemisphereLight
        args={[
          isDark ? '#9BA8BC' : '#F6F6F2',
          isDark ? '#0E1014' : '#CFD1CD',
          isDark ? 0.24 : 0.54,
        ]}
      />

      {/* Primary Key Directional Light — 2048x2048 Tight-Bounded Soft Studio Shadows */}
      <directionalLight
        position={[-4.6, 7.8, 4.4]}
        intensity={isDark ? 1.45 : 1.88}
        color={isDark ? '#ECF2FC' : '#FFFDF8'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={2}
        shadow-camera-far={18}
        shadow-camera-left={-3.6}
        shadow-camera-right={4.8}
        shadow-camera-top={3.2}
        shadow-camera-bottom={-3.2}
        shadow-bias={-0.00025}
        shadow-normalBias={0.015}
      />

      {/* Secondary Rim Accent Directional Light (sculpts tonearm, counterbore lips & docked modules) */}
      <directionalLight
        position={[6.2, 3.6, -4.4]}
        intensity={isDark ? 1.05 : 0.72}
        color={isDark ? '#FFD8C4' : '#EBF1FA'}
      />

      {/* Soft Grounded Contact Shadows beneath Sorbothane Feet — strictly hidden while exploded or mid-slide */}
      {shadowsSettled && !exploded && (
        <ContactShadows
          key={shadowBakeKey}
          frames={1}
          position={[0.45, 0.002, 0]}
          opacity={isDark ? 0.82 : 0.48}
          scale={11.5}
          blur={1.85}
          far={0.62}
          resolution={512}
          color={isDark ? '#030406' : '#191B1F'}
        />
      )}
    </>
  );
}
