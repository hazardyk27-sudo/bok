export const EUROPEAN_WHEEL_SEQUENCE = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

export const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export const WHEEL_GEOMETRY = {
  outerRadius: 1,
  outerWoodInnerRadius: 0.755,
  numberOuterRadius: 0.742,
  numberInnerRadius: 0.592,
  pocketOuterRadius: 0.592,
  pocketInnerRadius: 0.37,
  centerDiscRadius: 0.352,
  centerGuideRadius: 0.132,
  markerRadius: 0.94,
  markerCount: 8,
} as const;

export const OUTER_RIM_STYLE = {
  panelCount: 8,
  grainCount: 26,
  grainInnerRadius: 0.778,
  grainOuterRadius: 0.968,
  grainOpacity: 0.24,
  outerBevelRadius: 0.988,
  outerHighlightRadius: 0.975,
  innerBevelRadius: 0.760,
  innerShadowRadius: 0.773,
  varnishRadius: 0.900,
  varnishWidth: 0.130,
  markerWidth: 0.045,
  markerHeight: 0.021,
} as const;

export const BALL_TRACK_STYLE = {
  innerRadius: 0.79,
  outerRadius: 0.90,
  pathRadius: 0.852,
  troughWidth: 0.062,
  innerLipWidth: 0.009,
  outerLipWidth: 0.011,
  shadowInset: 0.012,
  sheenRadius: 0.867,
  sheenWidth: 0.010,
} as const;

export const DEFLECTOR_STYLE = {
  count: 4,
  startAngle: -2.6,
  radius: 0.77,
  radialLength: 0.029,
  tangentialWidth: 0.015,
  collisionRadius: 0.036,
} as const;

export function getDeflectorAngle(index: number) {
  return (
    DEFLECTOR_STYLE.startAngle +
    index * ((Math.PI * 2) / DEFLECTOR_STYLE.count)
  );
}

export const BALL_STYLE = {
  radius: 0.0234,
  renderScale: 1.1,
  shadowRadius: 0.0312,
  shadowOffsetX: 0.0091,
  shadowOffsetY: 0.013,
  highlightRadius: 0.00845,
  highlightOffsetX: -0.00715,
  highlightOffsetY: -0.00845,
  rimWidth: 0.00364,
} as const;

export const NUMBER_RING_STYLE = {
  textRadius: 0.667,
  fontSize: 0.059,
  textScaleX: 0.84,
  separatorWidth: 0.0058,
  railWidth: 0.0105,
  innerHighlightOffset: 0.010,
} as const;

export const POCKET_RING_STYLE = {
  separatorWidth: 0.0064,
  railWidth: 0.010,
  outerShadowInset: 0.012,
  innerHighlightInset: 0.013,
  troughInset: 0.028,
  centerSheenRadius: 0.487,
} as const;

export const CENTER_MECHANISM_STYLE = {
  baseOuterRadius: 0.142,
  baseMiddleRadius: 0.112,
  baseInnerRadius: 0.083,
  hubRadius: 0.057,
  hubHighlightRadius: 0.027,
  armCount: 4,
  armStartAngle: -1.7453292519943295,
  armLength: 0.245,
  armStartRadius: 0.046,
  armWidth: 0.026,
  knobRadius: 0.036,
  knobHighlightOffset: 0.010,
} as const;

export const WHEEL_COLORS = {
  woodDeep: "#0a1421",
  woodDark: "#101e30",
  woodMid: "#1b2d43",
  woodLight: "#2a4058",
  woodGlow: "#3b536e",
  woodLine: "rgba(4, 5, 6, 0.58)",
  trackDeep: "#0c1828",
  trackDark: "#15283c",
  trackMid: "#294058",
  trackLight: "#4d6883",
  goldShadow: "#3b4e63",
  goldDark: "#657e97",
  gold: "#a8bbcf",
  goldLight: "#d7e4f0",
  goldSpecular: "#ffffff",
  redDark: "#592b40",
  red: "#964c5b",
  redLight: "#bd6a76",
  blackDark: "#101e30",
  black: "#233950",
  blackLight: "#39536d",
  greenDeep: "#163b36",
  greenDark: "#24534b",
  green: "#387c69",
  greenLight: "#67ad91",
  greenAlt: "#40856e",
  greenSheen: "#79bca0",
  ivory: "#d4e2f1",
  ivoryLight: "#f1f6ff",
  ballShadow: "rgba(16, 7, 3, 0.48)",
  ballEdge: "#b9b3a4",
  ballMid: "#e7e3d8",
  ballLight: "#ffffff",
} as const;

export const SEGMENT_COUNT = EUROPEAN_WHEEL_SEQUENCE.length;
export const SEGMENT_ANGLE = (Math.PI * 2) / SEGMENT_COUNT;
export const TOP_SEGMENT_CENTER = -Math.PI / 2;

export function getNumberColor(value: number) {
  if (value === 0) return WHEEL_COLORS.green;
  return RED_NUMBERS.has(value) ? WHEEL_COLORS.red : WHEEL_COLORS.black;
}
