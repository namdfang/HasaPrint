export const MOTION = {
  duration: {
    fast: 0.15,
    base: 0.2,
    slow: 0.3,
  },
  ease: {
    standard: [0.4, 0, 0.2, 1] as const,
    overshoot: [0.34, 1.56, 0.64, 1] as const,
    emphasized: [0.2, 0, 0, 1] as const,
  },
  spring: {
    soft: { type: 'spring', stiffness: 200, damping: 30 },
    stiff: { type: 'spring', stiffness: 400, damping: 35 },
    bouncy: { type: 'spring', stiffness: 300, damping: 20 },
  },
} as const;

export const Z = {
  base: 0,
  navRail: 40,
  topBar: 30,
  navPanel: 45,
  dropdown: 50,
  popover: 55,
  tooltip: 60,
  sidePanel: 70,
  modal: 80,
  commandPalette: 90,
  toast: 100,
} as const;

export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

export const SHELL = {
  navRailWidth: 56,
  navPanelWidth: 240,
  topBarHeight: 56,
  sidePanelWidth: 480,
} as const;
