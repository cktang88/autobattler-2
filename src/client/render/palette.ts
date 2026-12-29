// Shared colours and small canvas helpers for the renderer.

/** Render team: 0 = the viewer's units, 1 = enemy. */
export type Team = 0 | 1;

/**
 * Per-team paint scheme ("stylized realistic", Phantom Brigade / Iron Harvest / BattleTech style). Both armies are built
 * from the same hardware, colour-blocked in three values (see proto3d/materials.ts PAINT_PLAN): the big armour plates
 * carry a MUTED military team tint (body/light/dark/deep: slate blue-grey vs oxide red-brown, low chroma, mid value),
 * shells are mid grey and mechanics near-black. Full-chroma team colour is reserved for small things (<= ~15% of a
 * unit): stripes / chevrons / roundels (accent), markers (mark, rim) and lights (glow), which is what keeps the two sides
 * instantly readable at battle zoom without painting every plate in a toy primary.
 */
export interface TeamPal {
  /** hull paint, mid tone */
  body: string;
  /** hull paint, lit tone (upper faces, raised plates) */
  light: string;
  /** hull paint, shaded tone (lower faces, recesses) */
  dark: string;
  /** deep recess / underside tone */
  deep: string;
  /** team stripe / chevron / trim paint: small details only (full chroma) */
  accent: string;
  /** full-chroma team identity colour (markings, minimap dots, UI); the hull paint above is the muted military tint */
  mark: string;
  /** emissive team light (running lights, visors, sensors) */
  glow: string;
  /** rgb triple of glow for rgba() strings */
  glowRgb: string;
  bar: string;
  /** team colour for markers and ground rings (never a silhouette halo) */
  rim: string;
  /** secondary camo tone (subtle disruptive pattern over the base paint) */
  camo: string;
}

// Viewer = slate blue-grey armour with bright blue markings and cyan lights; enemy = oxide red-brown armour with
// signal-red markings and amber/orange lights. Blue vs red is the most separable hue pair (red-green colour-blind viewers
// still see blue vs yellow-brown); the armour tints differ in hue AND temperature, the markings and lights carry the
// full chroma, and the far-zoom marker adds a shape cue (circle vs diamond).
export const TEAM_PAL: [TeamPal, TeamPal] = [
  { body: '#34486f', light: '#506690', dark: '#253352', deep: '#141c2e', accent: '#3d9bff', mark: '#2f6ae0', glow: '#8cf4ff', glowRgb: '140,244,255', bar: '#4fe3d0', rim: '#46dcff', camo: '#344670' },
  { body: '#7d3324', light: '#a04c3a', dark: '#56231a', deep: '#2c120d', accent: '#ff4a26', mark: '#d8402a', glow: '#ffa266', glowRgb: '255,162,102', bar: '#ff5a3a', rim: '#ff4a22', camo: '#662c22' },
];

export type Ctx = CanvasRenderingContext2D;

const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgba = (h: string, a: number) => {
  const [r, g, b] = hexRgb(h);
  return `rgba(${r},${g},${b},${a})`;
};
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
