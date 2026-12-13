import fs from 'node:fs';
import { Config } from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
// ANGLE enables reliable hardware/Direct3D WebGL rendering on Windows headless Chromium
Config.setChromiumOpenGlRenderer('angle');

// Auto-detect local Chrome on Windows when available so headless WebGL renders reliably
const localChromeCandidates = [
  process.env.REMOTION_BROWSER_EXECUTABLE,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].filter((p): p is string => Boolean(p));

const detectedChrome = localChromeCandidates.find((p) => fs.existsSync(p));
if (detectedChrome) {
  Config.setBrowserExecutable(detectedChrome);
}
