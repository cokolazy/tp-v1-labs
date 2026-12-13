import React from 'react';
import { Composition } from 'remotion';
import { TPV1Video } from './TPV1Video';
import { FPS, TOTAL_FRAMES } from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TPV1-ProductIntro-16x9"
        component={TPV1Video}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{
          includeSoundtrack: true,
        }}
      />
      <Composition
        id="TPV1-ProductIntro-9x16"
        component={TPV1Video}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{
          includeSoundtrack: true,
        }}
      />
    </>
  );
};
