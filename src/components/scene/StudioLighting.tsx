import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useTurntableStore } from '../../store/useTurntableStore';

export function StudioLighting() {
  const theme = useTurntableStore((s) => s.theme);
  const isDark = theme === 'dark';

  return (
    <>
      {/* Studio Environment with Rectangular Softboxes (re-bakes cleanly on theme toggle) */}
      <Environment
        key={theme}
        resolution={256}
        frames={1}
        environmentIntensity={isDark ? 0.62 : 1.05}
      >
        {/* Main Overhead Studio Diffuser Softbox */}
        <Lightformer
          form="rect"
          intensity={isDark ? 1.8 : 2.8}
          color={isDark ? '#E4E9F2' : '#FFFFFF'}
          scale={[12, 6, 1]}
          position={[0, 7.5, 0.5]}
          rotation={[Math.PI / 2, 0, 0]}
        />

        {/* Left-Front Architectural Key Softbox Strip (sculpts aluminum bevels & vinyl sheen) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 2.4 : 2.6}
          color={isDark ? '#D9E4F5' : '#FAF9F5'}
          scale={[6, 2.6, 1]}
          position={[-6.5, 3.6, 4.2]}
          target={[0, 0.3, 0]}
        />

        {/* Right-Rear Rim Softbox (catches #FF4D1A edge trim & straight tonearm wand) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 3.2 : 2.2}
          color={isDark ? '#FFF0E6' : '#FFF8F2'}
          scale={[5.5, 2.2, 1]}
          position={[6.8, 3.0, -3.6]}
          target={[0.6, 0.4, 0]}
        />

        {/* Low Front Fill Softbox (reveals front bevel seam & Torx fasteners) */}
        <Lightformer
          form="rect"
          intensity={isDark ? 0.75 : 1.35}
          color="#F5F5F3"
          scale={[9, 1.5, 1]}
          position={[0.4, 1.2, 7.2]}
          target={[0, 0.25, 0]}
        />

        {/* Rear Top Accent Hairline Strip */}
        <Lightformer
          form="rect"
          intensity={isDark ? 1.5 : 1.1}
          color={isDark ? '#C9D6EA' : '#ECECE9'}
          scale={[10, 1.2, 1]}
          position={[0, 4.2, -6.8]}
          target={[0, 0.4, 0]}
        />

        {/* Subtle Studio Floor Bounce */}
        {!isDark && (
          <Lightformer
            form="rect"
            intensity={0.55}
            color="#ECECE9"
            scale={[14, 14, 1]}
            position={[0, -3.5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        )}
      </Environment>

      {/* Soft Hemisphere Base Fill */}
      <hemisphereLight
        args={[
          isDark ? '#9BA8BC' : '#F8F8F5',
          isDark ? '#14161A' : '#D9DAD6',
          isDark ? 0.28 : 0.65,
        ]}
      />

      {/* Primary Key Directional Light with Soft Crisp Shadows */}
      <directionalLight
        position={[-4.8, 7.8, 4.6]}
        intensity={isDark ? 1.35 : 1.75}
        color={isDark ? '#EAF0FA' : '#FFFDF9'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-camera-left={-4.2}
        shadow-camera-right={4.2}
        shadow-camera-top={4.2}
        shadow-camera-bottom={-4.2}
        shadow-bias={-0.00035}
        shadow-normalBias={0.02}
      />

      {/* Secondary Cool/Warm Rim Accent Directional Light */}
      <directionalLight
        position={[5.6, 3.8, -4.2]}
        intensity={isDark ? 0.95 : 0.62}
        color={isDark ? '#FFD8C4' : '#EBF0F7'}
      />

      {/* Grounded Studio Contact Shadows baked once per theme (zero per-frame shadow FBO cost) */}
      <ContactShadows
        key={`shadows-${theme}`}
        frames={1}
        position={[0, 0.002, 0]}
        opacity={isDark ? 0.78 : 0.45}
        scale={9.2}
        blur={2.1}
        far={2.2}
        resolution={256}
        color={isDark ? '#040507' : '#1E2024'}
      />
    </>
  );
}
