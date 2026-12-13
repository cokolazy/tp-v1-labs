---
name: "TP-V1 LABS Design System"
description: "Swiss-industrial hardware laboratory design system with Dieter Rams precision, exposed 1px structural grids, matte obsidian OLED telemetry, and safety orange accents."
---

## Overview

TP-V1 LABS embodies a technical industrial laboratory aesthetic inspired by Dieter Rams hardware precision and modern modular audio engineering. The interface treats the browser viewport as an architectural drafting board: exposed 1px hairline grid lines, precision "+" crosshair intersection markers, sharp 0px grid frames, and 45-degree chamfered primary actions. Every surface is flat and tactile, eliminating soft drop shadows in favor of crisp structural borders, high-contrast matte obsidian OLED modules, and vibrant safety orange telemetry.

## Colors

The palette anchors on architectural light concrete (`#ECECE9`) and elevated surface panels (`#F5F5F3`), framed by crisp `#D2D4D7` hairline borders. Matte obsidian (`#121315`) provides high-contrast dark OLED instrumentation and active states, while safety orange (`#FF4D1A`) signals live audio, primary CTAs, and active hardware indicators. Brushed aluminum (`#C7C9CC`) serves as the secondary metallic accent.

```yaml
colors:
  primary: "#FF4D1A"
  on-primary: "#121315"
  secondary: "#C7C9CC"
  on-secondary: "#121315"
  obsidian: "#121315"
  on-obsidian: "#F5F5F3"
  safety-orange: "#FF4D1A"
  brushed-aluminum: "#C7C9CC"
  metadata: "#666A70"
  light:
    surface: "#ECECE9"
    on-surface: "#121315"
    surface-card: "#F5F5F3"
    on-surface-card: "#121315"
    surface-muted: "#E2E3E0"
    on-surface-muted: "#454745"
    border: "#D2D4D7"
  dark:
    surface: "#121315"
    on-surface: "#ECECE9"
    surface-card: "#1A1C1E"
    on-surface-card: "#F5F5F3"
    surface-muted: "#242629"
    on-surface-muted: "#A9ABAE"
    border: "#2E3133"
```

## Typography

Three specialized Google Fonts establish clear separation between architectural display, functional UI copy, and hardware telemetry:
- **Space Grotesk**: Bold uppercase display headings with tight `-0.03em` tracking.
- **Inter**: Clean, neutral body and table UI (`14px`–`16px`).
- **JetBrains Mono**: Uppercase telemetry, indices, coordinates, and timers (`11px`–`12px` with wide tracking), plus large tabular engineering metrics.

```yaml
typography:
  display-xl:
    fontFamily: "Space Grotesk"
    fontSize: 64px
    fontWeight: 700
    lineHeight: 64px
    letterSpacing: -0.03em
  display-xl-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.03em
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.03em
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.03em
  title-sm:
    fontFamily: "Space Grotesk"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: -0.02em
  metric-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.02em
  metric-lg-mobile:
    fontFamily: "JetBrains Mono"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.02em
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  label-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.08em
  label-md:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1em
  label-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.12em
```

## Layout & Spacing

The desktop interface is engineered for a `1440px` wide structural grid with exposed `1px` hairline dividers (`#D2D4D7` in light mode, `#2E3133` in dark mode) and `+` crosshair markers at grid intersections. All interactive controls enforce a minimum `44px` touch target height. An `8px` base spacing unit governs internal padding and section rhythm, leaving generous studio breathing room around the central 3D turntable stage.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Zero blurry drop shadows. Hierarchy is established strictly through 1px structural hairline borders, tonal contrast between the `#ECECE9` studio canvas and `#F5F5F3` hardware panels, and high-contrast `#121315` obsidian OLED modules.

## Shapes

Grid frames, cards, navigation cells, and tables use sharp `0px` corners to preserve Swiss architectural rigidity. Primary CTA buttons use a 45-degree chamfered corner clip-path (`polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)` or symmetric chamfer) for unmistakable hardware precision.

```yaml
rounded:
  none: 0px
  DEFAULT: 0px
  sm: 0px
  md: 0px
  lg: 0px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, mechanical, and damped like precision switchgear. Button presses, toggle switches, and camera preset transitions snap within `120ms–220ms` using a sharp deceleration curve. Audio spectrum bars and turntable platter rotation run smoothly only while playback is active.

```yaml
motion:
  switch-snap:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  camera-orbit:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
```

## Voice & Content Strategy

- **Tone**: Clinical, precise, engineering-first. Labels read like hardware silkscreen markings (`01 // DIRECT DRIVE`, `CAM 42° / 18°`, `33 / 45 RPM`).
- **Capitalization**: Uppercase monospace for all indices, telemetry, buttons, and table headers; sentence case Inter for descriptive technical specs and track titles.
- **Formatting**: All timers, RPMs, BPMs, and camera angles use `tabular-nums` so live updates never jitter horizontally.

