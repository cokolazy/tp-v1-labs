import { EffectComposer, Bloom, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useTurntableStore } from '../../store/useTurntableStore';

export function PostEffects() {
  const theme = useTurntableStore((s) => s.theme);
  const isDark = theme === 'dark';

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO
        halfRes
        aoSamples={12}
        denoiseSamples={4}
        aoRadius={0.32}
        distanceFalloff={0.8}
        intensity={isDark ? 2.1 : 1.6}
        color={isDark ? '#040507' : '#181A1E'}
      />
      <Bloom
        mipmapBlur
        luminanceThreshold={1.08}
        luminanceSmoothing={0.22}
        intensity={isDark ? 0.52 : 0.34}
        radius={0.55}
      />
      <SMAA />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
