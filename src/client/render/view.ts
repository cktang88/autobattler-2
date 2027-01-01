// BattleView: the minimal surface that match.ts / menu.ts use of a battlefield renderer.

import type { Battle } from '../../shared/sim/battle.ts';
import type { Playback } from '../battleClock.ts';
import type { BattleEvent } from '../../shared/sim/types.ts';
import type { Side } from '../../shared/types.ts';
import type { BoardOverlay, BoardUnit } from './field.ts';
import type { MapTheme } from './ground.ts';

export interface BattleView {
  viewerSide: Side;
  /** no sound for battle events (menu background) */
  muted: boolean;
  /** accessibility multipliers / toggles (see applyViewSettings) */
  shakeScale: number;
  flashScale: number;
  alwaysShowHealth: boolean;
  /** seconds of battle time a wreck stays on the field before it fades / sinks away (default: for the whole battle).
   *  Tug of war's endless battle sets it: there is no end of round to clear the field. */
  wreckLife: number;
  /** camera state: k = CSS px per cell (1 cell = 5 m) */
  readonly cam: { readonly k: number; userAt: number };
  readonly controls: { enabled: boolean; doubleClickZoom: boolean; rotate?: boolean; readonly wasDrag: boolean };
  /** the view can draw a turned field (right-drag orbit, Q / E); only the 3D view */
  readonly canRotate?: boolean;
  /** Opt-in tracking shots, interrupted by any manual camera input. */
  setDirector?(on: boolean, showcase?: boolean): void;
  onDirectorChange?: (enabled: boolean) => void;
  /** true if the pointer gesture that just ended was a pan/pinch */
  readonly wasDrag: boolean;
  /** ground foreshortening (cos of tilt; 1 = top-down) and whether the tilt is on */
  readonly ay: number;
  readonly tilted: boolean;
  setTilt(on: boolean): void;
  setMap(map: MapTheme): void;
  resize(): void;
  fit(instant?: boolean): void;
  frameDeploy(instant?: boolean): void;
  zoomBy(f: number, screenX?: number, screenY?: number): void;
  /** world cells <-> canvas CSS px (ground plane) */
  worldToScreen(x: number, y: number, clipNear?: boolean): { x: number; y: number };
  /** Intersect the ground by default, or a horizontal plane at the supplied height in cells. */
  screenToWorld(px: number, py: number, height?: number): { x: number; y: number };
  /** A visible aircraft, weapon or hull can project well outside its footprint. */
  pickBoard?(px:number,py:number): BoardUnit | undefined;
  /** Box selection in CSS pixels. Use the footprint for undefined, skip a hidden block for null. */
  boardCenter?(side: Side, uid: number, pending: boolean): { x: number; y: number } | null | undefined;
  /** local ground scale at a world point: CSS px per cell across (k) and the vertical foreshortening (ay), varying with camera depth */
  scaleAt(x: number, y: number): { k: number; ay: number };
  /** auto camera: ease toward framing a world-space box (cells) */
  frameWorldBox(x0: number, y0: number, x1: number, y1: number): void;
  /** glide the camera to centre on a world point (cells), keeping zoom and turn */
  centerOn(x: number, y: number): void;
  /** queue a sim step's events (call after EVERY battle.step()) */
  pushEvents(events: BattleEvent[], battle?: Battle): void;
  drawBoard(units: BoardUnit[], overlay: BoardOverlay, time: number): void;
  drawBattle(battle: Battle, frameDt: number, playback?: Playback): void;
  destroy(): void;
}
