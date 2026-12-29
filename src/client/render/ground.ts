import { STANDARD_FIELD, fieldKey, fieldKeyOf, type FieldSize } from '../../shared/grid.ts';

export type MapId = 'basin' | 'plains' | 'steppe' | 'bastion';

type RGB = [number, number, number];

/** the light a baked map was painted under; `at` as view3d.SUN (viewer at side 0: x left, y up, z toward the camera) */
export interface BakedSun { at: [number, number, number]; color: string; intensity: number }

export interface MapTheme {
  id: MapId;
  name: string;
  blurb: string;
  /** broad colour ramp: low -> mid -> high noise */
  ramp: [RGB, RGB, RGB];
  /** colour used for the far surround beyond the field edge */
  void: string;
  seed: number;
  /** authored in Blender: the 3D view loads public/assets/maps/<dir>/ when playing on `field` */
  baked?: { dir: string; field: Readonly<FieldSize>; sun: BakedSun };
}

export const MAPS: MapTheme[] = [
  {
    id: 'bastion', name: 'Sea Bastion', blurb: 'A paved arena between two island fortresses', seed: 53,
    ramp: [[104, 100, 94], [128, 120, 106], [150, 138, 118]],
    void: '#0b2a3d', baked: { dir: 'bastion', field: STANDARD_FIELD, sun: { at: [34, 22, -24], color: '#ffe6c8', intensity: 3.1 } },
  },
  {
    id: 'basin', name: 'Dust Basin', blurb: 'Sun-baked sand and cracked hardpan', seed: 11,
    ramp: [[96, 74, 52], [128, 100, 68], [150, 121, 84]],
    void: '#1d1712',
  },
  {
    id: 'plains', name: 'Verdant Plains', blurb: 'Rolling grassland and dirt tracks', seed: 23,
    ramp: [[52, 72, 44], [70, 94, 54], [92, 112, 64]],
    void: '#121810',
  },
  {
    id: 'steppe', name: 'Frost Steppe', blurb: 'Wind-scoured snow over dark rock', seed: 37,
    ramp: [[72, 82, 94], [96, 108, 120], [118, 130, 142]],
    void: '#10141a',
  },
];

export const MAP_BY_ID = new Map(MAPS.map((m) => [m.id, m] as const));
/** The map a view opens on: the first that can play on the current field (a baked map fits only its own field size). */
export const defaultMap = (): MapTheme => MAPS.find((m) => !m.baked || fieldKeyOf(m.baked.field) === fieldKey())!;
/** Maps rotate every round. */
export const mapForRound = (round: number): MapTheme => MAPS[((Math.max(1, round) - 1) % MAPS.length + MAPS.length) % MAPS.length];
