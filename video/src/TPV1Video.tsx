import React from 'react';
import { AbsoluteFill, Audio, Sequence, Series, staticFile } from 'remotion';
import { SCENE_RANGES } from './theme';
import { SwissHudChrome } from './components/SwissHudChrome';
import { Scene01Boot } from './scenes/Scene01Boot';
import { Scene02Architecture } from './scenes/Scene02Architecture';
import { Scene03Anatomy } from './scenes/Scene03Anatomy';
import { Scene04SignalPath } from './scenes/Scene04SignalPath';
import { Scene05OledDualMode } from './scenes/Scene05OledDualMode';
import { Scene06Outro } from './scenes/Scene06Outro';

export interface TPV1VideoProps {
  /**
   * Plays frame-synced procedural ambient + mechanical foley soundtrack (`video/public/soundtrack.wav`).
   * Enabled by default; toggle off in Remotion Studio props to preview silent.
   */
  includeSoundtrack?: boolean;
}

/**
 * Main 35-second (1050 frames @ 30fps) TP-V1 Product Knowledge Introduction composition.
 * Adapts cleanly to both 1920x1080 (16:9) and 1080x1920 (9:16) via useVideoConfig().
 */
export const TPV1Video: React.FC<TPV1VideoProps> = ({ includeSoundtrack = true }) => {
  return (
    <AbsoluteFill>
      {/* Frame-synced 44.1kHz stereo ambient + mechanical foley track */}
      {includeSoundtrack && <Audio src={staticFile('soundtrack.wav')} volume={0.95} />}

      {/* 6-Scene Frame-Accurate Modular Storyboard (120 + 210 + 210 + 210 + 150 + 150 = 1050) */}
      <Series>
        <Series.Sequence durationInFrames={SCENE_RANGES.boot.duration} name="01 // Boot">
          <Scene01Boot />
        </Series.Sequence>
        <Series.Sequence
          durationInFrames={SCENE_RANGES.architecture.duration}
          name="02 // Architecture"
        >
          <Scene02Architecture />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_RANGES.anatomy.duration} name="03 // Anatomy">
          <Scene03Anatomy />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_RANGES.signal.duration} name="04 // Signal Path">
          <Scene04SignalPath />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_RANGES.oled.duration} name="05 // Dual-Mode OLED">
          <Scene05OledDualMode />
        </Series.Sequence>
        <Series.Sequence durationInFrames={SCENE_RANGES.outro.duration} name="06 // Outro">
          <Scene06Outro />
        </Series.Sequence>
      </Series>

      {/* Persistent 1px Swiss HUD Frame + Live Timecode + Bottom Progress Bar across Scenes 2–5 */}
      <Sequence
        from={SCENE_RANGES.architecture.from}
        durationInFrames={
          SCENE_RANGES.architecture.duration +
          SCENE_RANGES.anatomy.duration +
          SCENE_RANGES.signal.duration +
          SCENE_RANGES.oled.duration
        }
        name="Swiss HUD Chrome (Scenes 2–5)"
      >
        <SwissHudChrome />
      </Sequence>
    </AbsoluteFill>
  );
};
