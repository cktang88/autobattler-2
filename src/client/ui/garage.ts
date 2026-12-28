// Garage (hangar): design units from chassis + mobility + mount modules, manage the collection and deck.
//
// Layout: roster | blueprint bench (unit on a true-scale 5 m grid, mount sockets on the hull) | parts bay (tabs + inspector).
// Modules are dragged from the bay onto the sockets drawn on the robot (or the loadout strip under it); dragging a mounted
// module onto another socket swaps them, dragging it off the robot removes it.

import { h } from '../app.ts';
import type { ScreenFn } from '../app.ts';
import { sfx } from '../audio.ts';
import { kiteOptions, ordersControl, ordersOf, orderFields, ringsOf } from './match-ui.ts';
import { activeDeck, allDesigns, deleteDesign, isStandard, newDesignId, saveDesign, setDeck, stripStandard } from '../collection.ts';
import { drawUnitPreview, type PreviewGeom } from '../render/field.ts';
import { METERS_PER_CELL, fmtMeters } from '../../shared/grid.ts';
import { randomDesignName } from '../../shared/names.ts';
import { DECK_SIZE } from '../../shared/match.ts';
import { slotError, weaponCount, weaponFitError } from '../../shared/stats.ts';
import { meleeSlots } from '../../shared/mountgeo.ts';
import { CATEGORIES, CHASSIS, CHASSIS_BY_ID, DOMAINS, chassisDomain, mobilityDomain, MOBILITY, MOBILITY_BY_ID, MODULES, MODULE_BY_ID, ROLES, fitsMount, pairingError, MOUNT_RANK, MOUNT_LETTER, MOUNT_NAME, moduleRoles, weaponCap, requiresMatchingWeapons, allowsWeaponPairs } from '../../shared/parts.ts';
import * as kit from './kit.ts';
import { AIR_ROLE_INFO, MAX_LOAD, standoffOrbit, PARTS_WEIGHT, POWER_K, PRICE_DIV, TEAM_VALUE, accuracyRating, airRole, computeStats, defaultOrders, fmtUnitPrice, loadSpeedFactor, loadTurnFactor, validateDesign, weaponDps } from '../../shared/stats.ts';
import type { ChassisDef, Design, Domain, MobilityDef, ModuleDef, MountClass, UnitStats } from '../../shared/types.ts';
import { STARTER_DESIGNS } from '../../shared/starters.ts';
import { TARGETS, THREATS, intelNumbers, percentile, referenceMeans, runMatchups, type IntelNumbers, type Matchup } from '../../shared/intel.ts';
import { addFolder, folderOf, loadFolders, moveToFolder, removeFolder, renameFolder, saveFolders, FOLDER_NAME_MAX, type Folder } from '../folders.ts';
import {
  KIND_LABEL, TRAIT_LABEL, accuracyLabel, firingText, moduleRules, fmt, icon, modal, moduleCategoryColor, moduleEffects, partIcon, sizeLabel,
  apBadge, damageKindBadges, showDamageRules,
  designSizeLabel, footprintLabel, CATEGORY_COLOR, roleTags, traverseDeg, SLOW_TURRET_DEG, SIZE_CLASSES,
} from './garage-parts.ts';
import { firstLegalMobility, refitForClass, reqReason as reqReasonFor, reseat } from './garage-fit.ts';
import { loadSettings } from '../storage.ts';
import { MAX_SYNCED_DESIGNS, syncProblem } from '../sync.ts';
import { webglAvailable } from '../render/viewfactory.ts';
import { stageMode } from '../render3d/stage-math.ts';
import type { HighlightTone, StageRing, UnitStage3D } from '../render3d/UnitStage3D.ts';

/** bench geometry: the 2D blueprint's (render/field.ts PreviewGeom) or the 3D stage's, whose sockets also say whether
 *  the hull hides them from the current camera angle */
type Geom = Omit<PreviewGeom, 'mounts'> & { mounts: { x: number; y: number; r: number; occ?: boolean }[] };

const RANK: Record<MountClass, number> = MOUNT_RANK;
const ML = MOUNT_LETTER;
const sizeTip = (c: MountClass) => `Size ${ML[c]} (${MOUNT_NAME[c].toLowerCase()}). Sockets run S, M, L (giant-class) and XL (titan-class) and take parts of their size or smaller.`;
const NAME_MAX = 24;
/** Weight bar spans 0..BAR_MAX load. */
const BAR_MAX = 1.8;
/** The bench never zooms in tighter than this many cells, so a 5 m scout looks small next to a 25 m titan. */
const MIN_VIEW_CELLS = 3.4;

type Tab = 'hull' | 'drive' | 'weapons' | 'systems' | 'orders' | 'intel';
const TABS: { id: Tab; label: string; key: string; tip: string }[] = [
  { id: 'hull', label: 'Hull', key: 'Q', tip: 'Chassis: size, armor and mount sockets' },
  { id: 'drive', label: 'Drive', key: 'W', tip: 'Mobility: speed, turning and weight capacity' },
  { id: 'weapons', label: 'Weapons', key: 'E', tip: 'Guns, launchers and melee — drag onto a socket' },
  { id: 'systems', label: 'Systems', key: 'R', tip: 'Shields, support, stealth, upgrades and armor plating' },
  { id: 'orders', label: 'Orders', key: 'T', tip: 'Default battle AI for this design' },
  { id: 'intel', label: 'Intel', key: 'Y', tip: 'Full stats and cost breakdown' },
];
const TAB_ICON: Record<Tab, string> = {
  hull: '<path d="M4 9l8-5 8 5v6l-8 5-8-5z"/><path d="M4 9l8 5 8-5M12 14v6"/>',
  drive: '<circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/><path d="M4 12h16M7 12l2-5h6l2 5"/>',
  weapons: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>',
  systems: '<path d="M12 3l8 3v6c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  orders: '<path d="M5 4v16M5 5h11l-2 4 2 4H5"/>',
  intel: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
};
/** Sub-tabs: weapons and systems are split into a handful of single-choice groups, each listing its categories as sections. */
type Group = { id: string; label: string; tip: string; cats: string[] };
const WEAPON_GROUPS: Group[] = [
  { id: 'ballistic', label: 'Guns', tip: 'Machine guns, autocannons, tank cannons and flak', cats: ['machinegun', 'autocannon', 'cannon', 'antiair'] },
  { id: 'rockets', label: 'Rockets', tip: 'Rocket salvos and homing missiles', cats: ['rocket', 'missile'] },
  { id: 'longrange', label: 'Long range', tip: 'Snipers, railguns and artillery', cats: ['precision', 'artillery'] },
  { id: 'bombs', label: 'Bombs', tip: 'Bomb bays and dispensers for flying designs', cats: ['bomb'] },
  { id: 'energy', label: 'Energy', tip: 'Beams, plasma, lightning and stun weapons', cats: ['energy', 'disruption'] },
  { id: 'close', label: 'Close', tip: 'Flamers and melee', cats: ['flame', 'melee'] },
];
const SYSTEM_GROUPS: Group[] = [
  { id: 'defense', label: 'Defense', tip: 'Shields, point defense, smoke and coatings', cats: ['defense'] },
  { id: 'armor', label: 'Armor', tip: 'Plating: more hp and armor for weight', cats: ['armor'] },
  { id: 'support', label: 'Support', tip: 'Repair beams, shield domes and uplinks', cats: ['support'] },
  { id: 'electronics', label: 'Electronics', tip: 'Cloaks, jammers, sensors and system upgrades', cats: ['stealth', 'systems'] },
];
const WEAPON_CAT_SET = new Set(WEAPON_GROUPS.flatMap((g) => g.cats));
const isWeaponTab = (m: ModuleDef) => WEAPON_CAT_SET.has(m.category);
const LS_DETAILS = 'garage.details';

/** Roster order (remembered), applied inside each folder / group (or across everything with no folders): by unit
 *  size by default: light squads x16, then x8, then x4, medium squads x4, x2, then single units medium -> titan. */
type RosterSort = 'edited' | 'name' | 'deck' | 'cost' | 'size';
const ROSTER_SORTS: { value: RosterSort; label: string; hint: string }[] = [
  { value: 'size', label: 'Unit size', hint: 'Light squads ×16, ×8, ×4, medium ×4, ×2, then single units medium to titan' },
  { value: 'edited', label: 'Last edited', hint: 'Newest first, untouched starters last' },
  { value: 'name', label: 'Name A–Z', hint: 'Alphabetical' },
  { value: 'deck', label: 'In deck first', hint: 'Deck designs on top' },
  { value: 'cost', label: 'Cost', hint: 'Cheapest first' },
];
const LS_SORT = 'garage.sort';
const LS_HIDE_STARTERS = 'garage.hideStarters';
const STARTER_IDS = new Set(STARTER_DESIGNS.map((d) => d.id));
/** Intel tab: reference roster (the starters) and its averages, equal-supply budget for the matchup fights, and the
 *  matchup results cached per loadout (they take a second or two to compute). */
const INTEL_BUDGET = 600;
const INTEL_REFS = () => STARTER_DESIGNS;
let INTEL_REF: { means: IntelNumbers; all: IntelNumbers[] } | null = null;
const INTEL_CACHE = new Map<string, Matchup[]>();
const intelKey = (d: Design) => `${d.chassis}|${d.mobility}|${d.mounts.join(',')}|${JSON.stringify(d.behavior ?? {})}`;
let intelStop: (() => void) | null = null;
const loadSort = (): RosterSort => {
  try { const v = localStorage.getItem(LS_SORT); if (v && ROSTER_SORTS.some((x) => x.value === v)) return v as RosterSort; } catch { /* storage unavailable */ }
  return 'size';
};

/** Size rank for the 'Unit size' sort / grouping: light squads by squad count (x16 < x8 < x4), medium likewise
 *  (x4 < x2 < single), then hull size. */
const sizeRank = (s: UnitStats | null): number => !s ? 99 : s.size === 1 ? (s.squad >= 16 ? 0 : s.squad >= 8 ? 1 : 2) : s.size === 2 ? (s.squad >= 4 ? 3 : s.squad >= 2 ? 4 : 5) : s.size + 3;
const SIZE_RANK_LABEL = ['Light ×16', 'Light ×8', 'Light ×4', 'Medium ×4', 'Medium ×2', 'Medium', 'Heavy', 'Giant', 'Titan'];

/** The roster in display order. Ties (and every design without an edit stamp) keep a stable order: your own
 *  designs newest-added first, then the starters in their usual order. */
function sortRoster(list: Design[], sort: RosterSort, deck: string[], stats: (d: Design) => UnitStats | null): Design[] {
  const idx = new Map(list.map((d, i) => [d.id, i] as const));
  const starter = (d: Design) => (STARTER_IDS.has(d.id) && d.editedAt == null ? 1 : 0);
  const recency = (a: Design, b: Design) => (b.editedAt ?? 0) - (a.editedAt ?? 0) || starter(a) - starter(b)
    || (starter(a) ? idx.get(a.id)! - idx.get(b.id)! : idx.get(b.id)! - idx.get(a.id)!);
  const cost = (d: Design) => stats(d)?.cost ?? Infinity;
  const name = (a: Design, b: Design) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  const cmp: Record<RosterSort, (a: Design, b: Design) => number> = {
    edited: recency,
    name: (a, b) => name(a, b) || recency(a, b),
    deck: (a, b) => Number(deck.includes(b.id)) - Number(deck.includes(a.id)) || recency(a, b),
    cost: (a, b) => cost(a) - cost(b) || name(a, b),
    size: (a, b) => sizeRank(stats(a)) - sizeRank(stats(b)) || cost(a) - cost(b) || name(a, b),
  };
  return [...list].sort(cmp[sort]);
}

/** Roster grouping (remembered): the player's own folders, or an automatic split by class / size / role. */
type RosterGroupBy = 'folders' | 'domain' | 'size' | 'role';
const ROSTER_GROUPS: { value: RosterGroupBy; label: string; hint: string }[] = [
  { value: 'folders', label: 'My folders', hint: 'Your own folders: drag designs in, or use a row\'s folder button' },
  { value: 'domain', label: 'Unit class', hint: 'Ground · Jet · Helicopter' },
  { value: 'size', label: 'Size', hint: 'Light ×16 · ×8 · ×4 and Medium ×4 · ×2 squads, then Medium to Titan' },
  { value: 'role', label: 'Role', hint: 'Air role, or the job of the main weapon' },
];
const LS_GROUP = 'garage.groupBy';
const loadGroupBy = (): RosterGroupBy => {
  try { const v = localStorage.getItem(LS_GROUP); if (v && ROSTER_GROUPS.some((x) => x.value === v)) return v as RosterGroupBy; } catch { /* storage unavailable */ }
  return 'folders';
};
const FOLDER_SVG = '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>';
const FOLDER_PLUS_SVG = `${FOLDER_SVG}<path d="M12 11v6M9 14h6"/>`;
const TRAY_SVG = '<path d="M3 13h5l1.5 3h5l1.5-3h5"/><path d="M5.5 5h13L21 13v6H3v-6z"/>';
const PEN_SVG = '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>';
const GROUP_SVG = '<path d="M4 6h16M4 12h10M4 18h6"/>';
/** option value of "New folder…" in a row's folder menu (cannot clash with a folder id) */
const NEW_FOLDER = '+new';

/** One coarse role per design for the "Role" grouping: aircraft by air role, emplacements together, everything else
 *  by the first role of its strongest weapon (unarmed designs by their support / defense modules). */
function designRole(d: Design, s: UnitStats | null): { key: string; label: string; order: number } {
  const ar = s?.flying ? airRole(d) : null;
  if (ar) return { key: `air-${ar}`, label: AIR_ROLE_INFO[ar].label, order: 100 + Object.keys(AIR_ROLE_INFO).indexOf(ar) };
  if (s?.isStatic) return { key: 'static', label: 'Emplacement', order: 200 };
  const mods = d.mounts.map((m) => (m ? MODULE_BY_ID.get(m) : undefined)).filter((m): m is ModuleDef => !!m);
  const weapons = mods.filter((m) => m.kind === 'weapon');
  const main = weapons.sort((a, b) => weaponDps(b) - weaponDps(a) || RANK[b.mount] - RANK[a.mount])[0];
  const roles = main ? moduleRoles(main) : mods.flatMap(moduleRoles);
  const r = main && (main.range ?? 0) >= 10 ? 'artillery' : roles[0];
  const i = r ? ROLES.findIndex((x) => x.id === r) : -1;
  return i >= 0 ? { key: `role-${r}`, label: ROLES[i].name, order: i } : { key: 'other', label: 'Other', order: 300 };
}

const LS_TAB = 'garage.tab';
const loadTab = (): Tab => {
  try { const t = localStorage.getItem(LS_TAB); if (t && TABS.some((x) => x.id === t)) return t as Tab; } catch { /* storage unavailable */ }
  return 'weapons';
};
const saveTab = (t: Tab) => { try { localStorage.setItem(LS_TAB, t); } catch { /* ignore */ } };

const clone = (d: Design): Design => ({ id: d.id, name: d.name, chassis: d.chassis, mobility: d.mobility, mounts: [...d.mounts], ...(d.behavior ? { behavior: { ...d.behavior } } : {}) });
const same = (a: Design, b: Design) =>
  a.name === b.name && a.chassis === b.chassis && a.mobility === b.mobility &&
  JSON.stringify(a.behavior ?? {}) === JSON.stringify(b.behavior ?? {}) &&
  a.mounts.length === b.mounts.length && a.mounts.every((m, i) => (m ?? null) === (b.mounts[i] ?? null));

function statsOf(d: Design): UnitStats | null {
  try { return computeStats(d); } catch { return null; }
}

/** Chassis footprint as "w × l" (square: one edge, or "a × a" when `full`). */
const footDims = (c: ChassisDef, full = false) => {
  const w = c.footprint?.[0] ?? c.size, l = c.footprint?.[1] ?? c.size;
  return w === l && !full ? footprintLabel(w) : `${footprintLabel(w)} × ${footprintLabel(l)}`;
};
/** Class badge shown on roster rows. */
const DOMAIN_BADGE: Record<Domain, string> = { ground: 'GND', jet: 'JET', heli: 'HELI' };
/** Representative hull drawn on each class card, and the default hull of a new design in that class. */
const DOMAIN_ICON: Record<Domain, string> = { ground: 'raider', jet: 'strikejet', heli: 'gunship' };
const DOMAIN_SHORT: Record<Domain, string> = { ground: 'Ground', jet: 'Jet aircraft', heli: 'Helicopter · VTOL' };
const domainChassis = (dom: Domain) => CHASSIS.filter((c) => chassisDomain(c) === dom);
const domainMobility = (dom: Domain) => MOBILITY.filter((m) => !m.retired && mobilityDomain(m) === dom);
const designDomain = (d: Design): Domain => { const c = CHASSIS_BY_ID.get(d.chassis); return c ? chassisDomain(c) : 'ground'; };

function blankDesign(taken: string[], dom: Domain = 'ground'): Design {
  const c = CHASSIS_BY_ID.get(DOMAIN_ICON[dom]) ?? domainChassis(dom)[0] ?? CHASSIS[0];
  const mobility = firstLegalMobility(c.id);
  const flies = MOBILITY_BY_ID.get(mobility)?.kind === 'air';
  const weapon = MODULES.find((m) => m.kind === 'weapon' && fitsMount(c.mounts[0], m.mount) && !(m.requires === 'ground' && flies) && !(m.requires === 'air' && !flies))!;
  return {
    id: newDesignId(), name: randomDesignName(c.id, Math.random, taken), chassis: c.id, mobility,
    mounts: c.mounts.map((_, i) => (i === 0 ? weapon.id : null)),
  };
}

function svgIcon(paths: string): HTMLSpanElement {
  const s = h('span.g-ico', { 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  return s;
}

/** frame traits that only describe the hull (no bonus): not highlighted in gold */
const PLAIN_TRAITS = new Set(['airOnly', 'compact']);

type Inspect = { kind: 'chassis' | 'mobility' | 'module'; id: string };
/** Where a drag started: the parts bay, or a mounted socket. */
type DragSrc = { mod: string; from: number | null };

export const garageScreen: ScreenFn<{ name: 'garage' }> = (app) => {
  // ---------------- state ----------------
  let designs = allDesigns();
  let deck = activeDeck().map((d) => d.id);
  let rosterSort: RosterSort = loadSort();
  let hideStarters = (() => { try { return localStorage.getItem(LS_HIDE_STARTERS) === '1'; } catch { return false; } })();
  /** the roster as listed (sorted, starters hidden if asked); `keep` stays listed even when it would be hidden */
  const roster = (keep: string | null = selectedId) => sortRoster(designs, rosterSort, deck, statsOf)
    .filter((d) => !hideStarters || !isStandard(d) || d.id === keep);
  const first = sortRoster(designs, rosterSort, deck, statsOf).find((d) => !hideStarters || !isStandard(d)) ?? designs[0];
  /** roster folders (client-side only) and how the roster is grouped */
  const folders = loadFolders();
  let groupBy: RosterGroupBy = loadGroupBy();
  /** folder whose name is being edited inline */
  let renaming: string | null = null;
  /** design being dragged onto a folder (HTML drag and drop) */
  let dragDesign: string | null = null;
  /** folder a new / duplicated design is filed into when it is first saved */
  let pendingFolder: string | null = null;
  let selectedId: string | null = first?.id ?? null;
  let saved: Design | null = first ? clone(first) : null;
  let draft: Design = saved ? clone(saved) : blankDesign(designs.map((d) => d.name));
  /** true while the name is an auto-generated one the player has not typed over */
  let autoName = !saved;
  let tab: Tab = loadTab();
  /** socket the player is fitting (null = none picked; equips go to the best free socket) */
  let activeSlot: number | null = null;
  /** pinned inspector subject per tab; hover temporarily overrides it */
  const pinned: Partial<Record<Tab, Inspect>> = {};
  let hoverInspect: Inspect | null = null;
  const groupSel: Record<'weapons' | 'systems', string> = { weapons: WEAPON_GROUPS[0].id, systems: SYSTEM_GROUPS[0].id };
  /** weapons tab: only weapons that can hit aircraft (across every group) */
  let airOnly = false;
  let sizeSel = 0;
  let driveSel = '*';
  const openMore = new Set<string>();
  let showDetails = (() => { try { return localStorage.getItem(LS_DETAILS) === '1'; } catch { return false; } })();
  let modQuery = '';
  /** range overlay: zooms the bench out to fit every weapon's reach */
  let rangesOn = false;
  /** Touch / narrow screens: parts are chosen in a full-screen picker (tap a socket, or Change hull / mobility) instead of
   *  dragged from the bay, which sits a long scroll away from the sockets there. */
  type Picker = { kind: 'hull' } | { kind: 'drive' } | { kind: 'slot'; slot: number; which: 'weapons' | 'systems' };
  let picker: Picker | null = null;
  const pickerUi = () => window.matchMedia('(max-width: 760px), (hover: none)').matches;
  let viewExt = MIN_VIEW_CELLS;
  /** blueprint zoom (1 = fit) and pan offset of the view centre (cells); wheel / buttons / drag empty space */
  let zoom = 1, zoomT = 1;
  /** zoom the hull sprites are baked at: follows zoomT only once a zoom gesture and its ease have settled, so wheeling
   *  in on a titan re-bakes its sprites once instead of every frame (see drawUnitPreview's detailZoom) */
  let detailZoom = 1, lastZoomAt = 0;
  /** last user input touching the bench (zoom, pan, edits): the preview runs at full rate around it, throttled when idle */
  let lastPoke = 0;
  const poke = () => { lastPoke = performance.now(); };
  const pan = { x: 0, y: 0 };
  const ZOOM_MIN = 0.5, ZOOM_MAX = 5;
  /** target zoom of whichever view is showing */
  const curZoom = () => stage3d ? stage3d.zoom : zoomT;
  let destroyed = false;
  let geom: Geom | null = null;
  /** 3D designer stage (render3d/UnitStage3D, lazily loaded); null = the 2D blueprint */
  let stage3d: UnitStage3D | null = null;
  /** socket under the pointer (on the hull or in the loadout strip): its turret lights up in 3D */
  let hoverSock: number | null = null;

  const dirty = () => !saved || !same(saved, draft);
  const chassis = () => CHASSIS_BY_ID.get(draft.chassis)!;

  // ---------------- static skeleton ----------------
  const deckChip = h('span.g-deckchip', { role: 'status', 'aria-live': 'polite' });
  /** shown while the account sync has a problem the player can act on (sync.ts) */
  const syncWarn = h('span.g-syncwarn', { role: 'status' });
  const listEl = h('div.g-items', { role: 'list' });
  const toolsEl = h('div.g-list-tools');
  const gridCv = h('canvas.g-grid', { 'aria-hidden': 'true' });
  const preview = h('canvas.g-preview', { 'aria-label': 'Unit blueprint', role: 'img' });
  const preview3d = h('canvas.g-preview3d', { 'aria-label': 'Unit model: drag to turn, wheel to zoom', role: 'img' });
  const socketsEl = h('div.g-sockets');
  const ringLbls = h('div.g-ringlbls', { 'aria-hidden': 'true' });
  const stageTags = h('div.g-prev-tags');
  const stageCost = h('div.g-prev-cost');
  const stageHint = h('div.g-stage-hint');
  const nameInput = h('input.g-name', { type: 'text', maxlength: NAME_MAX, 'aria-label': 'Design name', spellcheck: 'false', autocomplete: 'off' });
  const rerollBtn = h('button.g-iconbtn', { type: 'button', title: 'Random name', 'aria-label': 'Pick a random name', onclick: () => reroll() }, svgIcon('<rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>'));
  const saveBtn = h('button.g-btn.primary', { type: 'button', onclick: () => doSave() }, icon('save'), 'Save');
  const delBtn = h('button.g-btn.small.g-lbtn.g-ldel', { type: 'button', title: 'Delete the selected design (asks first)', onclick: () => remove() }, icon('trash'), 'Delete');
  const revertBtn = h('button.g-btn', { type: 'button', title: 'Revert to saved', onclick: () => revert() }, icon('undo'), 'Revert');
  const errorsEl = h('ul.g-errors', { 'aria-live': 'polite' });
  const loadoutEl = h('div.g-loadout', { role: 'list', 'aria-label': 'Mount sockets' });
  const readoutEl = h('div.g-readout');
  const loadEl = h('div.g-load');
  const tabsEl = h('nav.g-tabs', { role: 'tablist', 'aria-label': 'Parts' });
  const bayBody = h('div.g-baybody', { role: 'tabpanel' });
  /** touch: Change hull / Change mobility (opens the picker) */
  const mkitEl = h('div.g-mkit');
  const pickerEl = h('div.g-picker', { role: 'dialog', 'aria-modal': 'true', hidden: true });
  const inspector = h('div.g-inspector', { 'aria-live': 'polite' });

  nameInput.addEventListener('input', () => {
    draft.name = nameInput.value.slice(0, NAME_MAX);
    autoName = false;
    update();
  });

  const cycleBtn = h('button.g-stagebtn.g-cycle', {
    type: 'button', title: 'Cycle the selected weapon or all fitted weapons', 'aria-label': 'Cycle weapons',
    onclick: () => stage3d?.cycleWeapons(activeSlot),
  }, svgIcon('<path d="M20 8a9 9 0 1 0 0 8M20 3v6h-6M10 8l6 4-6 4z"/>'), 'Cycle');
  const rangeBtn = h('button.g-stagebtn', {
    type: 'button', title: 'Show weapon ranges (V)', 'aria-pressed': 'false',
    onclick: () => toggleRanges(),
  }, svgIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'), 'Ranges');
  const classEl = h('div.g-classes', { role: 'radiogroup', 'aria-label': 'Unit class' });
  const zoomLbl = h('span.g-zoomlbl', { 'aria-live': 'polite' }, '1×');
  const zbtn = (label: string, title: string, fn: () => void) => h('button.g-zoombtn', { type: 'button', title, 'aria-label': title, onclick: fn }, label);
  const zoomCtl = h('div.g-zoom', { role: 'group', 'aria-label': 'Blueprint zoom' },
    zbtn('−', 'Zoom out (-)', () => setZoom(curZoom() / 1.4)),
    zbtn('Fit', 'Fit the unit (0 / double-click)', () => resetView()),
    zbtn('+', 'Zoom in (+)', () => setZoom(curZoom() * 1.4)),
    zoomLbl);
  const stage = h('div.g-stage', null,
    gridCv, preview, preview3d, ringLbls, socketsEl,
    h('div.g-stage-hud', null, stageTags, h('span.spacer'), zoomCtl, cycleBtn, rangeBtn),
    stageCost,
    stageHint,
  );

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (stage3d) {
      // the battle camera's wheel step (render/camera.ts CameraControls.wheel)
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      stage3d.zoomBy(Math.max(0.6, Math.min(1.7, Math.exp(-dy * (e.ctrlKey ? 0.011 : 0.0016)))));
      zoomLbl.textContent = `${Math.round(stage3d.zoom * 10) / 10}×`;
      return;
    }
    const r = stage.getBoundingClientRect();
    setZoom(zoomT * Math.exp(-e.deltaY * 0.0015), { x: e.clientX - r.left, y: e.clientY - r.top });
  }, { passive: false });
  // drag empty blueprint to pan (sockets and buttons keep their own handling). 3D: left drag orbits (turn + tilt), right /
  // middle / shift drag pans, two fingers pinch-zoom and twist-turn.
  let panDrag: { x: number; y: number; px: number; py: number; id: number } | null = null;
  const ptrs = new Map<number, { x: number; y: number; pan: boolean }>();
  let pinch: { d: number; a: number } | null = null;
  const pinchOf = () => {
    const [a, b] = [...ptrs.values()];
    return { d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x) };
  };
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button, .g-sock')) return;
    if (stage3d) {
      if (e.button > 2) return;
      stage3d.touched();
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey });
      try { stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      stage.classList.add('panning');
      pinch = ptrs.size === 2 ? pinchOf() : null;
      return;
    }
    if (e.button !== 0) return;
    panDrag = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, id: e.pointerId };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('panning');
  });
  stage.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (stage3d && p) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size >= 2) {
        if (!pinch) { pinch = pinchOf(); return; }
        const q = pinchOf();
        stage3d.cam.zoomBy(q.d / pinch.d);
        let da = q.a - pinch.a;
        if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
        stage3d.orbit(-da / 0.004, 0);
        pinch = q;
        zoomLbl.textContent = `${Math.round(stage3d.zoom * 10) / 10}×`;
      } else if (p.pan) stage3d.pan(dx, dy);
      else stage3d.orbit(dx, dy);
      return;
    }
    if (!panDrag || e.pointerId !== panDrag.id || !geom) return;
    pan.x = panDrag.px - (e.clientX - panDrag.x) / geom.px;
    pan.y = panDrag.py - (e.clientY - panDrag.y) / geom.px;
    poke();
  });
  const endPan = (e: PointerEvent) => {
    ptrs.delete(e.pointerId);
    pinch = null;
    if (ptrs.size) return;
    panDrag = null; stage.classList.remove('panning');
  };
  stage.addEventListener('pointerup', endPan);
  stage.addEventListener('pointercancel', endPan);
  stage.addEventListener('contextmenu', (e) => { if (stage3d) e.preventDefault(); });
  // the idle auto-turn pauses while the pointer is over the model (sockets must hold still under it)
  let stageHover = false;
  stage.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') stageHover = true; });
  stage.addEventListener('pointerleave', () => { stageHover = false; });
  stage.addEventListener('dblclick', (e) => { if (!(e.target as HTMLElement).closest('button, .g-sock')) resetView(); });
  // hovering a socket (on the hull or in the loadout strip) lights up its turret in the 3D view
  const sockOver = (e: PointerEvent) => {
    const n = (e.target as HTMLElement).closest<HTMLElement>('[data-sock]');
    hoverSock = n ? Number(n.dataset.sock) : null;
  };
  for (const n of [socketsEl, loadoutEl]) {
    n.addEventListener('pointerover', sockOver);
    n.addEventListener('pointerout', (e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest?.('[data-sock]')) hoverSock = null; });
  }

  const el = h('div.garage', null,
    h('header.g-top', null,
      h('button.g-btn.g-back', { type: 'button', onclick: () => leave() }, icon('back'), 'Menu'),
      h('h1.g-title', null, h('span.g-title-k', null, 'Unit Designer'), h('span.g-title-s', null, 'Hangar · design bureau')),
      h('span.g-hazard', { 'aria-hidden': 'true' }),
      syncWarn,
      deckChip,
    ),
    h('div.g-body', null,
      h('aside.g-list', { 'aria-label': 'Your designs' },
        h('div.g-plate-h', null,
          h('h2', null, 'Roster'),
          h('div.g-list-btns', null,
            h('button.g-btn.small.g-lbtn', { type: 'button', title: 'New design: start a blank design of the current unit class', onclick: () => newDesign() }, icon('plus'), 'New'),
            h('button.g-btn.small.g-lbtn', { type: 'button', title: 'Duplicate: copy the selected design into a new one you can edit (the original stays as it is)', onclick: () => duplicate() }, icon('copy'), 'Duplicate'),
            delBtn,
          ),
          toolsEl,
        ),
        listEl,
      ),
      h('section.g-bench', { 'aria-label': 'Blueprint' },
        h('div.g-namebar', null, nameInput, rerollBtn, revertBtn, saveBtn),
        classEl,
        mkitEl,
        stage,
        loadoutEl,
        errorsEl,
        readoutEl,
        loadEl,
      ),
      h('section.g-bay', { 'aria-label': 'Parts bay' },
        tabsEl,
        bayBody,
        inspector,
      ),
    ),
    pickerEl,
  );

  // ---------------- actions ----------------
  async function guard(): Promise<boolean> {
    if (!dirty()) return true;
    const valid = validateDesign(draft).length === 0;
    const btns = [
      ...(valid ? [{ id: 'save', label: 'Save', kind: 'primary' as const }] : []),
      { id: 'discard', label: 'Discard', kind: 'danger' as const },
      { id: 'cancel', label: 'Keep editing', kind: 'ghost' as const },
    ];
    const r = await modal(el, 'Unsaved changes', `"${draft.name || 'Untitled'}" has unsaved changes${valid ? '' : ' (and is not legal yet, so it cannot be saved)'}.`, btns);
    if (r === 'save') return doSave();
    return r === 'discard';
  }

  function load(d: Design | null, dom: Domain = 'ground') {
    selectedId = d?.id ?? null;
    saved = d ? clone(d) : null;
    draft = d ? clone(d) : blankDesign(designs.map((x) => x.name), dom);
    autoName = !d;
    pendingFolder = null;
    activeSlot = null;
    // a part picked for the previous design would grey out every socket of this one that it doesn't fit
    delete pinned.weapons; delete pinned.systems;
    prunePins();
    pan.x = pan.y = 0; // new design: recentre (zoom level is kept)
    stage3d?.cam.recentre();
    nameInput.value = draft.name;
    update();
    revealSelected();
    listEl.querySelector('.g-row.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  async function select(id: string) {
    if (id === selectedId) return;
    if (!(await guard())) return;
    sfx('click');
    load(designs.find((d) => d.id === id) ?? null);
  }

  /** folder of the selected saved design (a new / duplicated design is filed next to it) */
  const currentFolder = () => (selectedId ? folderOf(folders, selectedId) : pendingFolder);

  async function newDesign() {
    if (!(await guard())) return;
    sfx('click');
    const into = currentFolder();
    load(null, designDomain(draft));
    pendingFolder = into;
    nameInput.focus();
    nameInput.select();
  }

  async function duplicate() {
    if (!(await guard())) return;
    // copy what the player kept: after "Save" that's the new edits, after "Discard" the last saved version
    // (an unsaved new design has no saved copy, so its draft is duplicated)
    const src = clone(saved ?? draft);
    sfx('click');
    // room for " Mk99": a long name used to come out as "<name> Mk" (the number cut off) or skip Mk2
    const base = stripStandard(src.name).replace(/\s+Mk\s*\d+$/i, '').slice(0, NAME_MAX - 5).trim() || 'Design';
    let n = 2;
    const names = new Set(designs.map((d) => d.name));
    let name = `${base} Mk${n}`;
    while (names.has(name) && n < 99) name = `${base} Mk${++n}`;
    const into = currentFolder();
    load(null, designDomain(src));
    pendingFolder = into;
    draft = { ...src, id: newDesignId(), name, mounts: [...src.mounts], ...(src.behavior ? { behavior: { ...src.behavior } } : {}) };
    nameInput.value = draft.name;
    update();
    app.toast(`Duplicated as "${name}" — save to keep it`);
  }

  async function remove() {
    if (!saved || selectedId === null) {
      // unsaved draft: just drop it
      sfx('click');
      load(roster(null)[0] ?? designs[0] ?? null);
      return;
    }
    if (isStandard(saved)) {
      // standards are read-only templates: deleting one lost it for good (nothing restores it)
      sfx('error'); app.toast('Standard designs can\'t be deleted: use "Hide starters" to tuck them away', 'error'); return;
    }
    if (designs.length <= 1) { sfx('error'); app.toast('Keep at least one design', 'error'); return; }
    const r = await modal(el, 'Delete design?', `"${saved.name}" will be scrapped for good.`, [
      { id: 'del', label: 'Delete', kind: 'danger' },
      { id: 'cancel', label: 'Cancel', kind: 'ghost' },
    ]);
    if (r !== 'del') return;
    const before = roster();
    const idx = before.findIndex((d) => d.id === selectedId);
    deleteDesign(selectedId);
    moveToFolder(folders, selectedId, null);
    saveFolders(folders);
    designs = allDesigns();
    deck = activeDeck().map((d) => d.id);
    sfx('click');
    // select the neighbour in the list as shown
    const after = roster(null);
    load(after[Math.min(Math.max(idx, 0), after.length - 1)] ?? designs[0] ?? null);
  }

  function doSave(): boolean {
    const errs = validateDesign(draft);
    if (errs.length) { sfx('error'); app.toast(errs[0], 'error'); return false; }
    draft.name = draft.name.trim();
    const wasStandard = isStandard(draft), standardId = draft.id;
    if ((wasStandard || !designs.some((d) => d.id === draft.id)) && designs.length >= MAX_SYNCED_DESIGNS) {
      // the account keeps at most this many: one more would leave it on this device only (and used to stop syncing)
      sfx('error');
      app.toast(`Your collection is full (${MAX_SYNCED_DESIGNS} designs): delete one to save a new design`, 'error');
      return false;
    }
    const newId = saveDesign(draft);
    if (!newId) { sfx('error'); app.toast('Could not save design', 'error'); return false; }
    // a standard design is saved as your own copy: carry on editing the copy (same folder as the standard)
    if (newId !== draft.id) {
      draft = { ...draft, id: newId, name: stripStandard(draft.name) };
      nameInput.value = draft.name;
      const f = folders.assign[standardId];
      if (f) pendingFolder = f;
    }
    const isNew = wasStandard || !designs.some((d) => d.id === draft.id);
    designs = allDesigns();
    let msg = wasStandard ? `Saved your own copy "${draft.name}" (the standard stays as it was)` : `Saved "${draft.name}"`;
    if (isNew && pendingFolder) {
      moveToFolder(folders, draft.id, pendingFolder);
      saveFolders(folders);
      const f = folders.folders.find((x) => x.id === pendingFolder);
      if (f) msg += ` · in ${f.name}`;
    }
    if (isNew) pendingFolder = null;
    if (wasStandard && deck.includes(standardId)) {
      deck = deck.map((x) => (x === standardId ? draft.id : x)); // your copy takes the standard's deck slot
      setDeck(deck);
    } else if (isNew && deck.length < DECK_SIZE && !deck.includes(draft.id)) {
      deck = [...deck, draft.id];
      setDeck(deck);
      msg += ' · added to deck';
    }
    deck = activeDeck().map((d) => d.id);
    selectedId = draft.id;
    saved = clone(draft);
    nameInput.value = draft.name;
    activeSlot = null;
    sfx('upgrade');
    app.toast(msg, 'good');
    update();
    return true;
  }

  function revert() {
    if (!saved) return;
    sfx('click');
    draft = clone(saved);
    nameInput.value = draft.name;
    activeSlot = null;
    prunePins();
    update();
  }

  function toggleDeck(id: string) {
    if (deck.includes(id)) {
      if (deck.length <= 1) { sfx('error'); app.toast('Your deck needs at least one design', 'error'); return; }
      deck = deck.filter((x) => x !== id);
    } else {
      if (deck.length >= DECK_SIZE) { sfx('error'); app.toast(`Deck is full (${DECK_SIZE} max)`, 'error'); return; }
      deck = [...deck, id];
    }
    setDeck(deck);
    deck = activeDeck().map((d) => d.id);
    sfx('click');
    update();
  }

  async function leave() {
    if (!(await guard())) return;
    sfx('click');
    app.go({ name: 'menu' });
  }

  function reroll() {
    draft.name = randomDesignName(draft.chassis, Math.random, designs.filter((d) => d.id !== draft.id).map((d) => d.name)).slice(0, NAME_MAX);
    autoName = true;
    nameInput.value = draft.name;
    sfx('click');
    update();
  }

  function pickChassis(id: string) {
    pinned.hull = { kind: 'chassis', id };
    if (id === draft.chassis) { update(); return; }
    const c = CHASSIS_BY_ID.get(id)!;
    const mobility = pairingError(id, draft.mobility) ? firstLegalMobility(id) : draft.mobility;
    const before = draft.mounts.filter(Boolean).length;
    draft = { ...draft, chassis: id, mobility, mounts: reseat(draft.mounts, c, mobility) };
    const lost = before - draft.mounts.filter(Boolean).length;
    if (autoName) { draft.name = randomDesignName(id, Math.random, designs.filter((d) => d.id !== draft.id).map((d) => d.name)).slice(0, NAME_MAX); nameInput.value = draft.name; }
    activeSlot = null;
    prunePins();
    if (lost > 0) app.toast(`${lost} module${lost > 1 ? 's' : ''} did not fit the ${c.name} and went back to stores`);
    sfx('click');
    update();
  }

  /** Switch unit class: the class's hull that keeps most of the loadout (garage-fit.ts refitForClass) + its first legal
   *  drive; modules that still fit stay mounted. */
  function pickDomain(dom: Domain) {
    if (dom === designDomain(draft)) return;
    const next = refitForClass(draft, dom);
    if (!next) return;
    const c = CHASSIS_BY_ID.get(next.chassis)!;
    const before = draft.mounts.filter(Boolean).length;
    draft = next;
    const lost = before - draft.mounts.filter(Boolean).length;
    if (autoName) { draft.name = randomDesignName(c.id, Math.random, designs.filter((d) => d.id !== draft.id).map((d) => d.name)).slice(0, NAME_MAX); nameInput.value = draft.name; }
    activeSlot = null;
    prunePins();
    pinned.hull = { kind: 'chassis', id: c.id };
    pinned.drive = { kind: 'mobility', id: draft.mobility };
    sizeSel = 0; driveSel = '*';
    if (lost > 0) app.toast(`${lost} module${lost > 1 ? 's' : ''} did not fit the ${c.name} and went back to stores`);
    sfx('click');
    update();
  }

  function pickMobility(id: string) {
    pinned.drive = { kind: 'mobility', id };
    const err = pairingError(draft.chassis, id);
    if (err) { sfx('error'); app.toast(err, 'error'); update(); return; }
    if (id !== draft.mobility) { draft = { ...draft, mobility: id }; prunePins(); sfx('click'); }
    update();
  }

  /** Drop bay picks a hull / drive / class change (or loading another design) made stale: a hull or drive of another
   *  class, a part that fits no socket any more. A stale part pick kept every socket lit red and turned each click on
   *  an empty socket into an error toast. */
  function prunePins() {
    const dom = designDomain(draft);
    const ch = pinned.hull && CHASSIS_BY_ID.get(pinned.hull.id);
    if (pinned.hull && (!ch || chassisDomain(ch) !== dom)) delete pinned.hull;
    const mob = pinned.drive && MOBILITY_BY_ID.get(pinned.drive.id);
    if (pinned.drive && (!mob || mobilityDomain(mob) !== dom)) delete pinned.drive;
    for (const t of ['weapons', 'systems'] as const) {
      const id = pinned[t]?.id;
      const mod = id ? MODULE_BY_ID.get(id) : undefined;
      if (id && (!mod || noFitReason(mod))) delete pinned[t];
    }
    hoverInspect = null;
  }

  /** why a module can't be mounted with the current mobility (null = fine) */
  const reqReason = (mod: { requires?: 'air' | 'ground' }, mobility = draft.mobility) => reqReasonFor(mod, mobility);

  /** Moving an installed part preserves the loadout. Only new parts can change the weapon count or break a pair. */
  function slotBlock(mod: ModuleDef, i: number, moving = false): string | null {
    const cls = chassis().mounts[i];
    if (!cls) return 'No such socket';
    if (!fitsMount(cls, mod.mount)) return `Needs a size ${ML[mod.mount]} socket (this is ${ML[cls]})`;
    return slotError(chassis(), draft.mobility, i, mod) ?? (moving ? null : weaponFitError(draft, i, mod));
  }

  const mountedWeapon = (i: number) => {
    const m = MODULE_BY_ID.get(draft.mounts[i] ?? '');
    return m?.kind === 'weapon' ? m : undefined;
  };

  /** When only a matching copy can be added, check the size and edge of this particular socket too. */
  function utilityOnly(i: number): boolean {
    if (mountedWeapon(i)) return false;
    const c = chassis(), count = weaponCount(draft);
    if (count >= weaponCap(c)) return true;
    if (!(count === 1 && requiresMatchingWeapons(c)) && !(count === 3 && allowsWeaponPairs(c))) return false;
    return !draft.mounts.some((_, j) => {
      const mod = mountedWeapon(j);
      return mod && !slotBlock(mod, i);
    });
  }

  function weaponRule(c: ChassisDef): string {
    const cap = weaponCap(c);
    if (cap === 1) return 'One weapon';
    if (requiresMatchingWeapons(c)) return 'One weapon or two identical weapons';
    if (allowsWeaponPairs(c)) return 'Up to three weapons of any type. Four require two matched pairs or four identical weapons.';
    return `Up to ${cap} weapons of any type`;
  }

  function weaponSummary(c: ChassisDef): string {
    if (allowsWeaponPairs(c)) return '3 or 2 pairs';
    if (weaponCap(c) > 1 && requiresMatchingWeapons(c)) return '1 or a pair';
    return `${weaponCap(c)} max`;
  }

  /** why `mod` fits no socket of the current chassis + mobility (null = it fits somewhere) */
  function noFitReason(mod: ModuleDef): string | null {
    const c = chassis();
    const errs = c.mounts.map((_, i) => slotBlock(mod, i));
    if (errs.some((e) => !e)) return null;
    const sized = errs.filter((e) => e && !e.startsWith('Needs a size'));
    if (!sized.length) return `Needs a size ${ML[mod.mount]} socket or bigger — the ${c.name} has none`;
    return sized[0]!;
  }

  const isEdge = (i: number) => !!meleeSlots(chassis())[i];

  /** Best socket for a module: the active one if it fits, else the smallest empty one, else the smallest occupied one. */
  function autoSlot(mod: ModuleDef): number | null {
    if (activeSlot !== null && !slotBlock(mod, activeSlot)) return activeSlot;
    const order = chassis().mounts.map((cls, i) => ({ cls, i })).filter((s) => !slotBlock(mod, s.i)).sort((a, b) => RANK[a.cls] - RANK[b.cls]);
    return (order.find((s) => !draft.mounts[s.i]) ?? order[0])?.i ?? null;
  }

  function setMounts(mounts: (string | null)[]) {
    draft = { ...draft, mounts };
  }

  function equip(slot: number, id: string | null, focus = slot) {
    const mounts = [...draft.mounts];
    mounts[slot] = id;
    setMounts(mounts);
    activeSlot = focus;
    sfx(id ? 'place' : 'click');
    update();
  }

  function quickEquip(id: string) {
    const mod = MODULE_BY_ID.get(id);
    if (!mod) return;
    const slot = autoSlot(mod);
    if (slot === null) {
      sfx('invalid');
      app.toast(noFitReason(mod) ?? `No size ${ML[mod.mount]} socket on the ${chassis().name}`, 'error');
      return;
    }
    equip(slot, id);
  }

  /** Move/swap a mounted module between sockets. */
  function moveSlot(from: number, to: number) {
    if (from === to) return;
    const a = draft.mounts[from] ?? null, b = draft.mounts[to] ?? null;
    const ma = a ? MODULE_BY_ID.get(a) : undefined, mb = b ? MODULE_BY_ID.get(b) : undefined;
    const why = ma && slotBlock(ma, to, true);
    if (why) { sfx('invalid'); app.toast(why, 'error'); return; }
    const mounts = [...draft.mounts];
    mounts[to] = a;
    mounts[from] = null;
    if (mb) {
      // the displaced module swaps back if it fits, else moves to another free socket that takes it
      const home = !slotBlock(mb, from, true) ? from : chassis().mounts.findIndex((_, k) => k !== to && !mounts[k] && !slotBlock(mb, k, true));
      if (home < 0) { sfx('invalid'); app.toast(`No free socket left for ${mb.name} — unmount it first`, 'error'); return; }
      mounts[home] = b;
      if (home !== from) app.toast(`${mb.name} moved to socket ${home + 1}`);
    }
    setMounts(mounts);
    activeSlot = to;
    sfx('place');
    update();
  }

  function setTab(t: Tab, focus = false) {
    if (t === tab) return;
    tab = t;
    hoverInspect = null;
    saveTab(t);
    sfx('click');
    update();
    bayBody.scrollTop = 0;
    if (focus) (el.querySelector(`[data-fk="tab-${t}"]`) as HTMLElement | null)?.focus();
  }

  function setZoom(z: number, about?: { x: number; y: number }) {
    if (stage3d) {
      stage3d.touched();
      stage3d.cam.setZoom(z);
      zoomLbl.textContent = `${Math.round(stage3d.zoom * 10) / 10}×`;
      return;
    }
    const nz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
    // keep the point under the cursor fixed while zooming
    if (about && geom) {
      const wx = (about.x - geom.cx) / geom.px, wy = (about.y - geom.cy) / geom.px;
      const f = 1 - zoomT / nz;
      pan.x += wx * f; pan.y += wy * f;
    }
    zoomT = nz;
    lastZoomAt = performance.now();
    poke();
    if (zoomT <= 1.001) { pan.x = 0; pan.y = 0; }
    zoomLbl.textContent = `${Math.round(zoomT * 10) / 10}×`;
  }
  function resetView() {
    if (stage3d) { stage3d.reset(); zoomLbl.textContent = '1×'; return; }
    zoomT = 1; pan.x = pan.y = 0; zoomLbl.textContent = '1×'; lastZoomAt = performance.now(); poke(); }

  function toggleRanges() {
    rangesOn = !rangesOn;
    sfx('click');
    update();
  }

  /** Click on a socket: select it and open the matching bay tab. */
  function focusSlot(i: number) {
    if (pickerUi()) { openSlotPicker(i); return; }
    const why = el.classList.contains('picking') ? el.querySelector<HTMLElement>(`.g-sock[data-sock="${i}"]`)?.dataset.why : '';
    if (why && !draft.mounts[i]) { sfx('invalid'); app.toast(why, 'error'); }
    if (activeSlot === i) { activeSlot = null; sfx('click'); update(); return; }
    activeSlot = i;
    const cur = draft.mounts[i] ? MODULE_BY_ID.get(draft.mounts[i]!) : undefined;
    const want: Tab = cur ? (isWeaponTab(cur) ? 'weapons' : 'systems') : (tab === 'systems' || utilityOnly(i) ? 'systems' : 'weapons');
    if (cur) pinned[want] = { kind: 'module', id: cur.id };
    if (tab !== want) { tab = want; saveTab(want); hoverInspect = null; }
    sfx('click');
    update();
  }

  // ---------------- drag & drop ----------------
  let drag: null | {
    src: DragSrc; pid: number; x0: number; y0: number; started: boolean; ghost: HTMLElement | null; hot: number | null; origin: HTMLElement;
    timer: number;
  } = null;
  /** swallow the click that follows a drag */
  let suppressClick = false;

  /** Make `node` a drag source. Mouse drags start on movement; touch drags start on a short press-and-hold
   *  (so lists still scroll), except on `immediate` nodes that sit outside scrolling lists. */
  function armDrag(node: HTMLElement, src: () => DragSrc | null, immediate = false) {
    node.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      const s = src();
      if (!s) return;
      const touch = e.pointerType !== 'mouse';
      const d = { src: s, pid: e.pointerId, x0: e.clientX, y0: e.clientY, started: false, ghost: null, hot: null, origin: node, timer: 0 };
      drag = d;
      track(immediate);
      // capture only once a drag begins, so a plain click still reaches inner buttons (row select / unmount ✕)
      if (touch && !immediate) {
        d.timer = window.setTimeout(() => {
          if (drag !== d || d.started) return;
          try { node.setPointerCapture(d.pid); } catch { /* ignore */ }
          navigator.vibrate?.(12);
          beginDrag(d.x0, d.y0);
        }, 300);
      }
    });
    node.addEventListener('dragstart', (e) => e.preventDefault());
    node.addEventListener('contextmenu', (e) => { if (drag) e.preventDefault(); });
  }

  /** Follow the pointer at window level until the gesture ends: a fast flick leaves the source node before the first
   *  move (no capture yet), and a press that never reaches the node again must not leave a pending drag behind. */
  let untrack: (() => void) | null = null;
  function track(immediate: boolean) {
    untrack?.();
    const mv = (e: PointerEvent) => onDragMove(e, immediate);
    const up = (e: PointerEvent) => onDragEnd(e);
    const cc = (e: PointerEvent) => { if (drag && e.pointerId === drag.pid) cancelDrag(); };
    window.addEventListener('pointermove', mv, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cc);
    untrack = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cc);
      untrack = null;
    };
  }

  function sockets(): { i: number; el: HTMLElement }[] {
    return [...el.querySelectorAll<HTMLElement>('[data-sock]')].map((n) => ({ i: Number(n.dataset.sock), el: n }));
  }

  function hitSocket(x: number, y: number): number | null {
    let best: number | null = null, bd = Infinity;
    for (const s of sockets()) {
      const r = s.el.getBoundingClientRect();
      if (rangesOn && !drag?.started && s.el.classList.contains('g-sock')) continue; // hidden in the range view (shown again while dragging)
      const pad = s.el.classList.contains('g-sock') ? 14 : 2;
      if (x < r.left - pad || x > r.right + pad || y < r.top - pad || y > r.bottom + pad) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bd) { bd = d; best = s.i; }
    }
    return best;
  }

  function beginDrag(x: number, y: number) {
    if (!drag || drag.started) return;
    drag.started = true;
    try { if (!drag.origin.hasPointerCapture(drag.pid)) drag.origin.setPointerCapture(drag.pid); } catch { /* ignore */ }
    const mod = MODULE_BY_ID.get(drag.src.mod)!;
    drag.ghost = h('div.g-ghost', { style: { '--cat': moduleCategoryColor(mod.id) } },
      partIcon('module', mod.id, 52, true), h('span', null, mod.name), h('span.g-chip', { class: `c${mod.mount}` }, ML[mod.mount]));
    document.body.append(drag.ghost);
    el.classList.add('dragging');
    if (drag.src.from !== null) el.classList.add('drag-out');
    for (const s of sockets()) {
      const why = s.i === drag.src.from ? null : slotBlock(mod, s.i, drag.src.from !== null);
      s.el.classList.toggle('can', !why);
      s.el.classList.toggle('cant', !!why);
    }
    moveGhost(x, y);
  }

  function moveGhost(x: number, y: number) {
    if (!drag?.ghost) return;
    drag.ghost.style.transform = `translate(${x + 14}px, ${y + 10}px)`;
    const hot = hitSocket(x, y);
    if (hot === drag.hot) return;
    drag.hot = hot;
    for (const s of sockets()) s.el.classList.toggle('hot', s.i === hot);
    drag.ghost.classList.toggle('bad', hot !== null && hot !== drag.src.from && !!slotBlock(MODULE_BY_ID.get(drag.src.mod)!, hot, drag.src.from !== null));
    drag.ghost.classList.toggle('del', hot === null && drag.src.from !== null);
    if (hot !== null) sfx('hover');
  }

  function onDragMove(e: PointerEvent, immediate: boolean) {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.started) {
      const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
      if (e.pointerType !== 'mouse' && !immediate) {
        // finger moved before the hold timer: it's a scroll, not a drag
        if (far > 8) { clearTimeout(drag.timer); drag = null; untrack?.(); }
        return;
      }
      if (far < 6) return;
      beginDrag(e.clientX, e.clientY);
    }
    e.preventDefault();
    moveGhost(e.clientX, e.clientY);
  }

  function clearDragUi(ghost = drag?.ghost) {
    ghost?.remove();
    el.classList.remove('dragging', 'drag-out');
    for (const s of sockets()) s.el.classList.remove('can', 'cant', 'hot');
    applyPick();
  }

  /** While a module is selected in the bay (not dragging), light up the sockets it can legally go in. */
  function applyPick() {
    if (drag?.started) return;
    // the part under the pointer previews where it fits; otherwise the part picked in the bay
    const hov = hoverInspect?.kind === 'module' ? hoverInspect : null;
    const sel = hov ?? (tab === 'weapons' || tab === 'systems' ? pinned[tab] : null);
    const mod = sel?.kind === 'module' ? MODULE_BY_ID.get(sel.id) : undefined;
    el.classList.toggle('picking', !!mod);
    for (const s of sockets()) {
      const why = mod ? slotBlock(mod, s.i) : null;
      s.el.classList.toggle('can', !!mod && !why);
      s.el.classList.toggle('cant', !!mod && !!why);
      if (mod) s.el.dataset.why = why ?? ''; else delete s.el.dataset.why;
    }
  }

  function cancelDrag() {
    untrack?.();
    if (drag) clearTimeout(drag.timer);
    clearDragUi();
    drag = null;
  }

  function onDragEnd(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag;
    // hit-test while the drag is still live: in the range view the sockets only count as targets during a drag
    // (hitSocket checks `drag`), so testing after clearing it dropped everything "off the hull"
    const to = d.started ? hitSocket(e.clientX, e.clientY) : null;
    drag = null;
    untrack?.();
    clearTimeout(d.timer);
    if (!d.started) return;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    clearDragUi(d.ghost);
    const mod = MODULE_BY_ID.get(d.src.mod)!;
    if (to === null) {
      if (d.src.from !== null) { equip(d.src.from, null); app.toast(`${mod.name} unmounted`); }
      return;
    }
    if (d.src.from !== null) { moveSlot(d.src.from, to); return; }
    const why = slotBlock(mod, to);
    if (why) { sfx('invalid'); app.toast(why, 'error'); return; }
    pinned[isWeaponTab(mod) ? 'weapons' : 'systems'] = { kind: 'module', id: mod.id };
    equip(to, mod.id);
  }

  // ---------------- rendering ----------------
  function update() {
    poke();
    cycleBtn.disabled = !draft.mounts.some(id => MODULE_BY_ID.get(id ?? '')?.kind === 'weapon');
    const fk = (document.activeElement as HTMLElement | null)?.dataset?.fk;
    if (activeSlot !== null && activeSlot >= chassis().mounts.length) activeSlot = null;
    renderHeader();
    renderList();
    renderClasses();
    renderBench();
    renderSockets();
    renderBay();
    renderMkit();
    renderPicker();
    applyPick();
    if (fk) (el.querySelector(`[data-fk="${fk}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  }

  function renderHeader() {
    const sp = syncProblem();
    syncWarn.hidden = !sp;
    syncWarn.title = sp ?? '';
    syncWarn.textContent = sp ? '⚠ Not all synced' : '';
    deckChip.replaceChildren(icon('deck'), 'Deck ', h('b', null, String(deck.length)), `/${DECK_SIZE}`);
    deckChip.classList.toggle('full', deck.length >= DECK_SIZE);
  }

  function renderClasses() {
    const cur = designDomain(draft);
    classEl.replaceChildren(h('span.g-classes-k', null, h('b', null, '1'), 'Unit class'), ...DOMAINS.map((dm) => h('button.g-class', {
      type: 'button', role: 'radio', 'aria-checked': String(dm.id === cur), class: dm.id === cur ? `on d-${dm.id}` : `d-${dm.id}`,
      'data-fk': `class-${dm.id}`, title: dm.desc, onclick: () => pickDomain(dm.id),
    },
    h('span.g-class-well', null, partIcon('chassis', DOMAIN_ICON[dm.id], 44, true)),
    h('span.g-class-txt', null, h('b', null, DOMAIN_SHORT[dm.id]), h('small', null, dm.desc)))));
  }

  // ---------------- roster: compact rows in folders / groups ----------------
  type RosterGroup = { key: string; label: string; folder?: Folder; tip?: string; items: Design[] };

  /** The listed designs split by the chosen grouping (each group keeps the sort order). Key '' = no header. */
  function rosterGroups(shown: Design[]): RosterGroup[] {
    if (groupBy === 'folders') {
      if (!folders.folders.length) return [{ key: '', label: '', items: shown }];
      const byId = new Map(folders.folders.map((f) => [f.id, { key: `folder:${f.id}`, label: f.name, folder: f, items: [] as Design[] }] as const));
      const unfiled: RosterGroup = { key: 'unfiled', label: 'Unfiled', tip: 'designs in no folder', items: [] };
      for (const d of shown) (byId.get(folderOf(folders, d.id) ?? '') ?? unfiled).items.push(d);
      return [...byId.values(), unfiled];
    }
    const groups = new Map<string, RosterGroup & { order: number }>();
    const add = (key: string, label: string, order: number, d: Design, tip?: string) => {
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { key, label, order, tip, items: [] }));
      g.items.push(d);
    };
    for (const d of shown) {
      const s = statsOf(d);
      if (groupBy === 'domain') {
        const dom = designDomain(d);
        const i = DOMAINS.findIndex((x) => x.id === dom);
        add(`domain:${dom}`, DOMAIN_SHORT[dom], i, d, DOMAINS[i]?.desc);
      } else if (groupBy === 'size') {
        const r = sizeRank(s);
        add(`size:${r}`, SIZE_RANK_LABEL[r] ?? 'Unknown', r, d, s ? (s.squad > 1 ? `${SIZE_CLASSES[s.size - 1]} units, ${s.squad} per block` : `${footprintLabel(s.size)} hulls`) : undefined);
      } else {
        const r = designRole(d, s);
        add(`role:${r.key}`, r.label, r.order, d);
      }
    }
    return [...groups.values()].sort((a, b) => a.order - b.order);
  }

  const isCollapsed = (g: RosterGroup) => (g.folder ? g.folder.collapsed : folders.collapsed.includes(g.key));
  function setCollapsed(g: RosterGroup, on: boolean) {
    if (g.folder) g.folder.collapsed = on;
    else folders.collapsed = on ? [...new Set([...folders.collapsed, g.key])] : folders.collapsed.filter((k) => k !== g.key);
    saveFolders(folders);
  }
  /** Open the group holding the selected design (after a programmatic selection change). */
  function revealSelected() {
    if (!selectedId) return;
    const g = rosterGroups(roster()).find((x) => x.items.some((d) => d.id === selectedId));
    if (g?.key && isCollapsed(g)) { setCollapsed(g, false); renderList(); }
  }

  function newFolder(fileId?: string) {
    const f = addFolder(folders);
    if (!f) { sfx('error'); app.toast('Folder limit reached', 'error'); return; }
    if (fileId) moveToFolder(folders, fileId, f.id);
    saveFolders(folders);
    sfx('click');
    renaming = f.id;
    renderList();
    listEl.querySelector('.g-frename')?.scrollIntoView({ block: 'nearest' });
  }

  function fileDesign(id: string, folderId: string | null) {
    if (folderOf(folders, id) === folderId) return;
    moveToFolder(folders, id, folderId);
    const f = folders.folders.find((x) => x.id === folderId);
    // keep the design being edited in view
    if (f?.collapsed && id === selectedId) f.collapsed = false;
    saveFolders(folders);
    sfx('click');
    const name = (id === selectedId ? draft.name : designs.find((x) => x.id === id)?.name) || 'Design';
    app.toast(`Moved "${name}" to ${f ? f.name : 'Unfiled'}`);
    renderList();
  }

  async function deleteFolder(f: Folder) {
    const n = designs.filter((d) => folderOf(folders, d.id) === f.id).length;
    if (n) {
      const r = await modal(el, 'Delete folder?', `"${f.name}" holds ${n} design${n === 1 ? '' : 's'}. The designs are kept: they move to Unfiled.`, [
        { id: 'del', label: 'Delete folder', kind: 'danger' },
        { id: 'cancel', label: 'Cancel', kind: 'ghost' },
      ]);
      if (r !== 'del') return;
    }
    removeFolder(folders, f.id);
    if (pendingFolder === f.id) pendingFolder = null;
    saveFolders(folders);
    sfx('click');
    renderList();
  }

  function renameField(f: Folder): HTMLInputElement {
    const input = h('input.g-frename', { type: 'text', maxlength: FOLDER_NAME_MAX, 'aria-label': 'Folder name', spellcheck: 'false', autocomplete: 'off' });
    input.value = f.name;
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      renaming = null;
      if (ok && renameFolder(folders, f.id, input.value)) saveFolders(folders);
      renderList();
      (listEl.querySelector(`[data-fk="grp-folder:${f.id}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    requestAnimationFrame(() => { if (input.isConnected) { input.focus(); input.select(); } });
    return input;
  }

  function endRosterDrag() {
    dragDesign = null;
    listEl.classList.remove('dragging');
    for (const x of listEl.querySelectorAll('.drop, .dragsrc')) x.classList.remove('drop', 'dragsrc');
  }

  function groupEl(g: RosterGroup, rows: HTMLElement[]): HTMLElement {
    const collapsed = isCollapsed(g);
    const f = g.folder;
    // folder mode: every group is a drop target (a folder, or Unfiled = null)
    const target = groupBy === 'folders' ? (f?.id ?? null) : undefined;
    const head = f && renaming === f.id ? renameField(f) : h('button.g-fhead-main', {
      type: 'button', 'aria-expanded': String(!collapsed), 'data-fk': `grp-${g.key}`,
      title: `${collapsed ? 'Expand' : 'Collapse'} ${g.label}${g.tip ? ` (${g.tip})` : ''}`,
      onclick: () => { setCollapsed(g, !collapsed); sfx('click'); renderList(); },
    },
    h('span.g-fchev', null, icon('chevron')),
    svgIcon(f ? FOLDER_SVG : g.key === 'unfiled' ? TRAY_SVG : GROUP_SVG),
    h('span.g-fname', null, g.label),
    h('span.g-fcount', { title: `${g.items.length} design${g.items.length === 1 ? '' : 's'}` }, String(g.items.length)));
    const tools = f && renaming !== f.id ? h('span.g-ftools', null,
      h('button.g-fbtn', { type: 'button', title: `Rename folder "${f.name}"`, 'aria-label': `Rename folder ${f.name}`, 'data-fk': `fren-${f.id}`, onclick: () => { renaming = f.id; renderList(); } }, svgIcon(PEN_SVG)),
      h('button.g-fbtn.danger', { type: 'button', title: `Delete folder "${f.name}" (its designs move to Unfiled)`, 'aria-label': `Delete folder ${f.name}`, onclick: () => deleteFolder(f) }, icon('trash')),
    ) : null;
    const empty = target === undefined ? 'Empty' : f ? 'Empty: drag designs here' : 'Nothing unfiled';
    const wrap = h('div.g-folder', { class: [collapsed ? 'collapsed' : '', f ? 'user' : ''].join(' ') },
      h('div.g-fhead', null, head, tools),
      collapsed ? null : h('div.g-fbody', { role: 'list', 'aria-label': g.label }, ...(rows.length ? rows : [h('p.g-fempty', null, empty)])));
    if (target !== undefined) {
      wrap.addEventListener('dragover', (e) => {
        if (!dragDesign) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        wrap.classList.add('drop');
      });
      wrap.addEventListener('dragleave', (e) => { if (!wrap.contains(e.relatedTarget as Node | null)) wrap.classList.remove('drop'); });
      wrap.addEventListener('drop', (e) => {
        e.preventDefault();
        const id = dragDesign;
        endRosterDrag();
        if (id) fileDesign(id, target);
      });
    }
    return wrap;
  }

  /** One compact roster row: name, class tag, size, price, folder menu, deck toggle. */
  function rowEl(d: Design, opts: { selected: boolean; unsaved: boolean; isDraft: boolean }) {
    const s = statsOf(d);
    const inDeck = deck.includes(d.id);
    const dom = designDomain(d);
    const name = d.name || 'Untitled';
    const canDrag = !opts.isDraft && groupBy === 'folders' && folders.folders.length > 0;
    const costTip = s && s.squad > 1 ? `${s.cost} supply per block of ${s.squad} (≈${fmtUnitPrice(s.unitCost)} per unit)` : s ? `${s.cost} supply` : 'not legal yet';
    const main: HTMLButtonElement = h('button.g-row-main', {
      type: 'button', 'data-fk': `item-${d.id}`, 'aria-current': opts.selected ? 'true' : null, draggable: canDrag ? 'true' : null,
      title: `${name}\n${DOMAIN_SHORT[dom]} · ${s ? designSizeLabel(s) : '?'} · ${costTip}${canDrag ? '\nDrag onto a folder to file it' : ''}`,
      onclick: () => (opts.isDraft ? undefined : select(d.id)),
      ondragstart: (e: DragEvent) => {
        dragDesign = d.id;
        e.dataTransfer?.setData('text/plain', name);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        listEl.classList.add('dragging');
        main.closest('.g-row')?.classList.add('dragsrc');
      },
      ondragend: () => endRosterDrag(),
    },
    h('span.g-row-nm', null, name),
    opts.unsaved ? h('i.g-dot', { title: 'Unsaved changes' }) : null,
    h('span.g-row-tags', null,
      // only aircraft get a class tag (everything else is ground) and only squads a count tag: no footprint sizes
      dom !== 'ground' ? h('span.g-tag.dom', { class: `d-${dom}` }, DOMAIN_BADGE[dom]) : null,
      s && s.squad > 1 ? h('span.g-tag.squad', null, `×${s.squad}`) : null,
      h('span.g-item-cost', null, icon('cost'), s ? String(s.cost) : '–')));
    const move = opts.isDraft ? null : kit.select<string>({
      value: folderOf(folders, d.id) ?? '', label: `Move ${name} to folder`, title: 'Move to folder', className: 'g-rmove', fk: `move-${d.id}`,
      options: [
        { value: '', label: 'Unfiled', hint: 'In no folder', icon: svgIcon(TRAY_SVG) },
        ...folders.folders.map((f) => ({ value: f.id, label: f.name, icon: svgIcon(FOLDER_SVG) })),
        { value: NEW_FOLDER, label: 'New folder…', hint: 'Create one and file this design in it', icon: svgIcon(FOLDER_PLUS_SVG) },
      ],
      onChange: (v) => (v === NEW_FOLDER ? newFolder(d.id) : fileDesign(d.id, v || null)),
    });
    const deckBtn = opts.isDraft
      ? h('span.g-rdeck.na', { title: 'New design: save it to add it to the deck' }, 'new')
      : h('button.g-rdeck', {
        type: 'button', class: inDeck ? 'in' : null, 'aria-pressed': String(inDeck), 'data-fk': `deck-${d.id}`,
        title: inDeck ? 'In deck: click to remove' : 'Not in deck: click to add', 'aria-label': `${inDeck ? 'Remove' : 'Add'} ${name} ${inDeck ? 'from' : 'to'} deck`,
        onclick: (e: Event) => { e.stopPropagation(); toggleDeck(d.id); },
      }, icon(inDeck ? 'check' : 'plus'));
    return h('div.g-row', { role: 'listitem', class: [opts.selected ? 'sel' : '', inDeck ? 'indeck' : '', opts.isDraft ? 'draft' : ''].join(' ') },
      main, move, deckBtn);
  }

  /** Group / sort / folder / hide-starters controls above the roster (rebuilt only when they change, so an open list survives updates). */
  function renderTools(focus?: 'sort' | 'hide' | 'group' | 'folder') {
    const starters = designs.filter((d) => STARTER_IDS.has(d.id)).length;
    toolsEl.replaceChildren(
      h('div.g-tools-row', null,
        kit.select({
          value: groupBy, label: 'Group designs', prefix: 'Group', options: ROSTER_GROUPS, className: 'g-sort', fk: 'roster-group',
          title: 'Group the roster: your own folders, or automatically by class, size or role',
          onChange: (v) => {
            groupBy = v;
            try { localStorage.setItem(LS_GROUP, v); } catch { /* ignore */ }
            sfx('click');
            renderTools('group');
            renderList();
            revealSelected();
            listEl.querySelector('.g-row.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          },
        }),
        kit.select({
          value: rosterSort, label: 'Sort designs', prefix: 'Sort', options: ROSTER_SORTS, className: 'g-sort', fk: 'roster-sort',
          title: 'Order of the designs inside each group',
          onChange: (v) => {
            rosterSort = v;
            try { localStorage.setItem(LS_SORT, v); } catch { /* ignore */ }
            sfx('click');
            renderTools('sort');
            renderList();
            listEl.querySelector('.g-row.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          },
        }),
      ),
      h('div.g-tools-row', null,
        groupBy === 'folders' ? h('button.g-btn.small.g-lbtn', {
          type: 'button', 'data-fk': 'roster-folder', title: 'New folder: then drag designs onto it, or file a design with the folder button on its row',
          onclick: () => newFolder(),
        }, svgIcon(FOLDER_PLUS_SVG), 'New folder') : null,
        starters ? kit.toggle({
          label: 'Hide starters', on: hideStarters, className: 'g-hidestart', fk: 'roster-hide',
          title: `Hide the ${starters} built-in starter designs (the one you're editing stays listed)`,
          onChange: (v) => {
            hideStarters = v;
            try { localStorage.setItem(LS_HIDE_STARTERS, v ? '1' : '0'); } catch { /* ignore */ }
            sfx('click');
            renderTools('hide');
            renderList();
          },
        }) : null,
      ),
    );
    if (focus) (toolsEl.querySelector(`[data-fk="roster-${focus}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  }

  function renderList() {
    const items: HTMLElement[] = [];
    // an unsaved new design sits on top, then the roster in the chosen grouping and order (by saved content, so it doesn't jump while editing)
    if (selectedId === null) items.push(rowEl(draft, { selected: true, unsaved: true, isDraft: true }));
    const shown = roster();
    const row = (d: Design) => {
      const sel = d.id === selectedId;
      return rowEl(sel ? draft : d, { selected: sel, unsaved: sel && dirty(), isDraft: false });
    };
    for (const g of rosterGroups(shown)) {
      if (!g.key) items.push(...g.items.map(row));
      else items.push(groupEl(g, isCollapsed(g) ? [] : g.items.map(row)));
    }
    const hidden = designs.length - shown.length;
    if (hidden > 0) {
      items.push(h('button.g-hidden-note', {
        type: 'button', 'data-fk': 'roster-showall', title: 'Show the starter designs again',
        onclick: () => { hideStarters = false; try { localStorage.setItem(LS_HIDE_STARTERS, '0'); } catch { /* ignore */ } sfx('click'); renderTools('hide'); renderList(); },
      }, `${hidden} starter${hidden === 1 ? '' : 's'} hidden · show`));
    }
    if (!items.length) items.push(h('p.g-empty', null, 'No designs yet.'));
    listEl.replaceChildren(...items);
  }

  const deg = (rad: number) => Math.round(rad * 180 / Math.PI);

  function delta(v: number | null, opts: { invert?: boolean; digits?: number } = {}): HTMLElement | null {
    if (v === null || Math.abs(v) < 1e-6) return null;
    const r = Math.round(v * 10 ** (opts.digits ?? 0)) / 10 ** (opts.digits ?? 0);
    if (r === 0) return null;
    const good = opts.invert ? v < 0 : v > 0;
    return h('span.g-delta', { class: good ? 'up' : 'down' }, `${v > 0 ? '+' : ''}${fmt(v, opts.digits ?? 0)}`);
  }

  function gauge(label: string, value: string, d: HTMLElement | null, opts: { unit?: string; cls?: string; tip?: string; sub?: string } = {}) {
    return h('div.g-gauge', { class: opts.cls ?? null, title: opts.tip ?? null },
      h('span.g-gauge-l', null, label),
      h('span.g-gauge-v', null, value, opts.unit ? h('small', null, opts.unit) : null),
      opts.sub ? h('span.g-gauge-s', null, opts.sub) : null,
      d);
  }

  function renderBench() {
    const s = statsOf(draft);
    const ss = saved && dirty() ? statsOf(saved) : null;
    const errs = validateDesign(draft);
    const isDirty = dirty();
    const std = !!saved && selectedId !== null && isStandard(saved);
    delBtn.setAttribute('aria-disabled', String(std));
    delBtn.classList.toggle('na', std);
    delBtn.title = std ? 'Standard designs are read-only templates and can\'t be deleted (use "Hide starters")' : 'Delete the selected design (asks first)';
    saveBtn.disabled = errs.length > 0 || !isDirty;
    saveBtn.title = errs.length ? errs[0] : isDirty ? 'Save design (Ctrl+S)' : 'No changes';
    revertBtn.hidden = !(saved && isDirty);
    nameInput.classList.toggle('bad', !draft.name.trim());
    errorsEl.replaceChildren(...errs.map((e) => h('li', null, e)));

    const c = chassis();
    stageTags.replaceChildren(...[
      h('span.g-plate.big', { title: `${c.name}: ${footDims(c)} footprint` }, h('b', null, sizeLabel(c.size, c.footprint?.[0], c.footprint?.[1])), ` ${footDims(c)}`),
      s && s.squad > 1 ? h('span.g-plate.squad', { title: `One purchase deploys a block of ${s.squad} units with adjustable spacing` }, `Squad ×${s.squad}`) : null,
      s?.flying ? h('span.g-plate.air', null, icon('air'), 'Flying') : null,
      (() => { const r = s?.flying ? airRole(draft) : null; return r ? h('span.g-plate.air', { title: AIR_ROLE_INFO[r].desc }, AIR_ROLE_INFO[r].label) : null; })(),
      (() => { const r = s?.flying ? standoffOrbit(draft) : 0; return r > 0 ? h('span.g-plate.air', { title: `Keeps standoff range: its guns are mostly artillery or long-range, so instead of strafing passes it circles its ground target at ~${fmtMeters(r)} and keeps firing` }, 'Standoff') : null; })(),
      s?.isStatic ? h('span.g-plate.static', null, icon('static'), 'Static') : null,
      isDirty ? h('span.g-plate.warn', null, selectedId ? 'Modified' : 'Unsaved') : null,
    ].filter((x): x is HTMLSpanElement => !!x));
    stageCost.replaceChildren(h('span.g-prev-cost-l', { title: s && s.squad > 1 ? `Price of one block of ${s.squad} units (about ${fmtUnitPrice(s.unitCost)} per unit)` : 'Supply price' }, s && s.squad > 1 ? `Supply · block of ${s.squad} · ≈${fmtUnitPrice(s.unitCost)} each` : 'Supply'), h('span.g-prev-cost-v', null, icon('cost'), h('b', null, s ? String(s.cost) : '–'), delta(ss && s ? s.cost - ss.cost : null, { invert: true })));
    const empty = draft.mounts.filter((m, i) => !m && i < c.mounts.length).length + Math.max(0, c.mounts.length - draft.mounts.length);
    stageHint.replaceChildren(empty ? `Drag parts onto the ${empty} empty socket${empty > 1 ? 's' : ''}` : 'Drag a part onto a socket to swap it');
    rangeBtn.classList.toggle('on', rangesOn);
    rangeBtn.setAttribute('aria-pressed', String(rangesOn));
    stage.classList.toggle('ranges', rangesOn);

    renderLoadout();

    if (!s) { readoutEl.replaceChildren(); loadEl.replaceChildren(); return; }
    const sub = (...xs: (string | null | false)[]) => xs.filter(Boolean).join(' · ');
    // every number here is one unit's; a squad design adds "each" and the block total (labelled) underneath
    const sq = s.squad > 1;
    const each = (u: string) => (sq ? (u ? `${u} each` : 'each') : u);
    const block = (v: number, u = '') => (sq ? `×${s.squad} = ${fmt(Math.round(v * s.squad))}${u} per block` : null);
    const sqTip = sq ? ` Shown per unit: one purchase deploys a block of ${s.squad}.` : '';
    readoutEl.replaceChildren(
      gauge('Health', String(s.hp), delta(ss ? s.hp - ss.hp : null), {
        unit: each(''), sub: sub(block(s.hp), s.armor ? `${s.armor} armor` : 'no armor', s.shield ? `${s.shield} shield` : null),
        tip: `Hull hit points. Armor subtracts from every hit; shields soak damage and recharge.${sqTip}`,
      }),
      gauge('Firepower', String(s.dps), delta(ss ? s.dps - ss.dps : null), {
        unit: each('dps'), cls: 'hl', sub: sub(block(s.dps, ' dps'), s.range ? `reach ${fmtMeters(s.range)}` : 'unarmed'),
        tip: `Damage per second of all weapons combined; reach is the longest weapon range.${sqTip}`,
      }),
      gauge('Speed', s.isStatic ? '—' : String(Math.round(s.speed * METERS_PER_CELL)), delta(ss ? (s.speed - ss.speed) * METERS_PER_CELL : null), {
        unit: s.isStatic ? '' : 'm/s', sub: s.isStatic ? 'static emplacement' : `turns ${deg(s.turn)}°/s`,
      }),
      ...(s.heal ? [gauge('Repair', String(s.heal), delta(ss ? s.heal - ss.heal : null), { unit: each('hp/s'), sub: sub(block(s.heal, ' hp/s'), 'to nearby allies') })] : []),
    );

    const pct = s.load * 100;
    const zone = s.load > MAX_LOAD ? 'red' : s.load > 1 ? 'amber' : 'green';
    const f = loadSpeedFactor(s.load);
    const spd = Math.round((f - 1) * 100);
    const trn = Math.round((loadTurnFactor(s.load) - 1) * 100);
    const mob = MOBILITY_BY_ID.get(draft.mobility);
    const sg = (v: number) => (v >= 0 ? `+${v}` : `${v}`);
    const speedNote = s.isStatic ? 'Immobile emplacement'
      : s.load > MAX_LOAD ? 'Overloaded — illegal'
      : `${sg(spd)}% speed · ${sg(trn)}% turn`;
    loadEl.className = `g-load ${zone}`;
    loadEl.style.setProperty('--z1', `${(100 / BAR_MAX).toFixed(2)}%`);
    loadEl.style.setProperty('--z2', `${(MAX_LOAD * 100 / BAR_MAX).toFixed(2)}%`);
    loadEl.replaceChildren(
      h('span.g-load-k', null, icon('weight'), 'Load'),
      h('div.g-bar', {
        role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(MAX_LOAD * 100)), 'aria-valuenow': String(Math.round(pct)),
        'aria-label': `Load ${Math.round(pct)} percent`, title: `${mob?.name ?? ''} carries ${s.capacity} at full speed`,
      },
      h('div.g-bar-fill', { style: { width: `${Math.min(100, (s.load / BAR_MAX) * 100).toFixed(2)}%` } }),
      h('span.g-bar-mark.m1'), h('span.g-bar-mark.m2'),
      ),
      h('span.g-load-num', { title: s.squad > 1 ? `Weight / capacity of each unit in the block of ${s.squad}` : 'Weight / capacity' }, h('b', null, fmt(s.weight)), `/${s.capacity}`),
      h('span.g-speednote', { class: spd < 0 || s.load > MAX_LOAD ? 'neg' : 'pos' }, speedNote),
    );
  }

  /** Socket strip under the stage: a big, list-shaped twin of the on-hull sockets (also a drop target). */
  function renderLoadout() {
    const c = chassis();
    const nw = weaponCount(draft), cap = weaponCap(c), full = nw >= cap;
    const match = cap > 1 && requiresMatchingWeapons(c);
    const hint = allowsWeaponPairs(c) ? (full ? 'two pairs' : '4th needs pairs')
      : match ? (full ? 'matched pair' : 'pair must match') : full ? 'full' : '';
    const counter = h('div.g-wcount', {
      role: 'status', class: full ? 'full' : null, 'data-fk': 'wcount',
      title: `${weaponRule(c)} · Other sockets take utilities, armour and shields.`,
    }, icon('target'), h('span', null, 'Weapons '), h('b', null, `${nw}/${cap}`), hint ? h('span.g-wcount-note', null, hint) : null);
    loadoutEl.replaceChildren(counter, ...c.mounts.map((cls, i) => {
      const cur = draft.mounts[i] ? MODULE_BY_ID.get(draft.mounts[i]!) : undefined;
      const utilOnly = !cur && utilityOnly(i);
      const card = h('div.g-lslot', {
        role: 'listitem', 'data-sock': String(i),
        class: [cur ? `k-${cur.kind}` : 'empty', utilOnly ? 'utilonly' : '', activeSlot === i ? 'active' : '', isEdge(i) ? 'edge' : ''].join(' '),
        style: cur ? { '--cat': moduleCategoryColor(cur.id) } : null,
      },
      h('button.g-lslot-main', {
        type: 'button', 'data-fk': `slot-${i}`, 'aria-pressed': String(activeSlot === i),
        title: cur ? `${cur.name} — drag to another socket to swap, or off the robot to remove` : `Empty size ${ML[cls]} socket — drag a part here or click to choose`,
        // the 2nd click of a double-click must not toggle the socket straight back off
        onclick: (e: MouseEvent) => { if (!suppressClick && e.detail < 2) focusSlot(i); },
      },
      h('span.g-sockno', null, String(i + 1)),
      h('span.g-chip', { class: `c${cls}`, title: sizeTip(cls) }, ML[cls]),
      cur ? partIcon('module', cur.id, 30, true) : h('span.g-lslot-empty', null, icon('plus')),
      h('span.g-lslot-name', null, cur ? cur.name : utilOnly ? 'Utility only' : 'Empty'),
      isEdge(i) ? h('span.g-lslot-edge', { title: 'Edge mount: fits melee weapons' }, '\u2694 edge') : null,
      ),
      cur ? h('button.g-lslot-x', { type: 'button', title: `Unmount ${cur.name}`, 'aria-label': `Unmount ${cur.name} from socket ${i + 1}`, 'data-fk': `unmount-${i}`, onclick: () => equip(i, null) }, icon('x')) : null,
      );
      if (cur) armDrag(card, () => (draft.mounts[i] ? { mod: draft.mounts[i]!, from: i } : null), true);
      return card;
    }));
  }

  /** On-hull sockets (positions are synced to the renderer every frame). */
  function renderSockets() {
    const c = chassis();
    socketsEl.replaceChildren(...c.mounts.map((cls, i) => {
      const cur = draft.mounts[i] ? MODULE_BY_ID.get(draft.mounts[i]!) : undefined;
      const b = h('button.g-sock', {
        type: 'button', 'data-sock': String(i), tabindex: '-1',
        class: [cur ? 'full' : 'empty', !cur && utilityOnly(i) ? 'utilonly' : '', `c${cls}`, activeSlot === i ? 'active' : '', isEdge(i) ? 'edge' : ''].join(' '),
        style: cur ? { '--cat': moduleCategoryColor(cur.id) } : null,
        title: (cur ? `Socket ${i + 1} (size ${ML[cls]}): ${cur.name}` : `Socket ${i + 1}: empty size ${ML[cls]} socket${utilityOnly(i) ? ' — utility only with this loadout' : ''}`) + (isEdge(i) ? ' — Edge mount: fits melee weapons' : ''),
        'aria-label': cur ? `Socket ${i + 1}, ${cur.name}` : `Socket ${i + 1}, empty size ${ML[cls]}`,
        // the 2nd click of a double-click must not toggle the socket straight back off
        onclick: (e: MouseEvent) => { if (!suppressClick && e.detail < 2) focusSlot(i); },
      },
      h('span.g-sock-ring'),
      h('span.g-sock-tag', null, h('b', null, String(i + 1)), ML[cls]),
      cur ? null : h('span.g-sock-plus', null, '+'),
      isEdge(i) ? h('span.g-sock-edge', { 'aria-hidden': 'true' }, '\u2694') : null,
      );
      if (cur) armDrag(b, () => (draft.mounts[i] ? { mod: draft.mounts[i]!, from: i } : null), true);
      return b;
    }));
    lastSockKey = '';
    // new socket nodes start unplaced: position them now rather than on the next preview frame (which can be
    // a while off when the bench is throttled or scrolled out of view), so they never flash or sit at the corner
    if (draft !== drawnDesign() || !geom) {
      const g = previewGeomNow();
      if (g) geom = g;
    }
    placeSockets();
  }

  let showAllMods = false;
  let lastSockKey = '';
  /** Sync the on-hull socket buttons to the renderer's mount points. Sockets that the zoom/pan pushed out of view are
   *  pinned to the stage edge (class `off`) so they can still be seen, clicked and dropped on; crowded sockets shrink so
   *  neighbours don't cover each other. Unplaced sockets stay hidden (no stack in the corner before the first frame). */
  function placeSockets() {
    const kids = socketsEl.children;
    if (!geom || geom.mounts.length !== kids.length) {
      for (const n of kids) (n as HTMLElement).style.visibility = 'hidden';
      lastSockKey = '';
      return;
    }
    const W = socketsEl.clientWidth, H = socketsEl.clientHeight;
    const key = `${W}x${H}|` + geom.mounts.map((m) => `${m.x.toFixed(1)},${m.y.toFixed(1)},${m.r.toFixed(1)}${m.occ ? 'o' : ''}`).join('|');
    if (key === lastSockKey) return;
    lastSockKey = key;
    const ms = geom.mounts;
    ms.forEach((m, i) => {
      const n = kids[i] as HTMLElement;
      let r = Math.max(15, Math.min(48, m.r * 1.1));
      // crowded hulls (small stage, many sockets): never let a ring cover its neighbour's centre. A socket the hull
      // hides from this angle (drawn dimmer) never shrinks a visible one: a deck module that merely lines up behind
      // the main gun used to squeeze the gun's ring to the minimum
      let nn = Infinity;
      for (let j = 0; j < ms.length; j++) if (j !== i && (m.occ || !ms[j].occ)) nn = Math.min(nn, Math.hypot(ms[j].x - m.x, ms[j].y - m.y));
      r = Math.max(9, Math.min(r, nn * 0.55));
      const pad = Math.min(r + 6, W / 2, H / 2);
      const x = Math.max(pad, Math.min(W - pad, m.x)), y = Math.max(pad, Math.min(H - pad, m.y));
      const off = W > 0 && H > 0 && (x !== m.x || y !== m.y);
      n.style.left = `${(W > 0 ? x : m.x).toFixed(1)}px`;
      n.style.top = `${(H > 0 ? y : m.y).toFixed(1)}px`;
      n.style.setProperty('--r', `${r.toFixed(1)}px`);
      n.style.visibility = '';
      n.classList.toggle('off', off);
      // 3D: the hull hides this socket from the current angle (still clickable and a drop target, drawn dimmer)
      n.classList.toggle('occ', !!m.occ);
      if (off) n.style.setProperty('--off', `${(Math.atan2(m.y - y, m.x - x) * 180 / Math.PI).toFixed(0)}deg`);
    });
  }

  // ---------------- parts bay ----------------
  // ---------------- touch: part picker ----------------
  /** Tap a socket: pick what goes in it (the tab its current part belongs to; systems once the weapon limit is hit). */
  function openSlotPicker(i: number) {
    const cur = draft.mounts[i] ? MODULE_BY_ID.get(draft.mounts[i]!) : undefined;
    const which = cur ? (isWeaponTab(cur) ? 'weapons' : 'systems') : utilityOnly(i) ? 'systems' : 'weapons';
    activeSlot = i;
    openPicker({ kind: 'slot', slot: i, which });
  }
  function openPicker(p: Picker) {
    picker = p;
    hoverInspect = null;
    sfx('click');
    update();
    pickerEl.querySelector<HTMLElement>('.g-picker-body')?.scrollTo(0, 0);
  }
  function closePicker() {
    if (!picker) return;
    picker = null;
    update();
  }
  /** mount `m` in the picker's socket and close; a part that can't go there says why */
  function mountFromPicker(m: ModuleDef) {
    if (picker?.kind !== 'slot') return;
    const why = slotBlock(m, picker.slot);
    if (why) { sfx('invalid'); app.toast(why, 'error'); return; }
    pinned[isWeaponTab(m) ? 'weapons' : 'systems'] = { kind: 'module', id: m.id };
    const slot = picker.slot;
    picker = null;
    equip(slot, m.id);
  }

  function renderMkit() {
    const c = chassis(), mob = MOBILITY_BY_ID.get(draft.mobility);
    const btn = (label: string, value: string, fk: string, onclick: () => void) =>
      h('button.g-mkit-btn', { type: 'button', 'data-fk': fk, onclick }, h('span.g-mkit-k', null, label), h('span.g-mkit-v', null, value), h('span.g-mkit-go', { 'aria-hidden': 'true' }, '›'));
    mkitEl.replaceChildren(
      btn('Hull', c.name, 'mk-hull', () => openPicker({ kind: 'hull' })),
      btn('Mobility', mob?.name ?? draft.mobility, 'mk-drive', () => openPicker({ kind: 'drive' })),
      h('p.g-mkit-hint', null, 'Tap a socket on the unit (or in the list below it) to fit a part'),
    );
  }

  function renderPicker() {
    pickerEl.hidden = !picker;
    if (!picker) { pickerEl.replaceChildren(); return; }
    if (picker.kind === 'slot' && picker.slot >= chassis().mounts.length) { picker = null; pickerEl.hidden = true; pickerEl.replaceChildren(); return; }
    const oldBody = pickerEl.querySelector<HTMLElement>('.g-picker-body');
    const keep = oldBody?.scrollTop ?? 0;
    const close = h('button.g-btn.small.g-picker-x', { type: 'button', 'aria-label': 'Close', onclick: () => { sfx('click'); closePicker(); } }, icon('x'));
    let title: (Node | string)[], extra: HTMLElement[] = [], body: HTMLElement[];
    if (picker.kind === 'hull') { title = ['Choose a hull']; body = renderHullTab(true); }
    else if (picker.kind === 'drive') { title = ['Choose mobility']; body = renderDriveTab(true); }
    else {
      const p = picker, cls = chassis().mounts[p.slot];
      const cur = draft.mounts[p.slot] ? MODULE_BY_ID.get(draft.mounts[p.slot]!) : undefined;
      title = ['Socket ', String(p.slot + 1), ' ', h('span.g-chip', { class: `c${cls}`, title: sizeTip(cls) }, ML[cls])];
      extra = [
        h('div.g-picker-cur', null,
          cur ? partIcon('module', cur.id, 30, true) : null,
          h('span', null, cur ? h('b', null, cur.name) : 'Empty socket'),
          cur ? h('button.g-btn.small.danger', { type: 'button', onclick: () => { const slot = p.slot; picker = null; equip(slot, null); } }, icon('x'), 'Remove') : null),
        kit.segmented<'weapons' | 'systems'>({
          value: p.which, label: 'Part type', fk: 'pk-which', className: 'g-subtabs full',
          options: [{ value: 'weapons', label: 'Weapons' }, { value: 'systems', label: 'Systems' }],
          onChange: (v) => { picker = { ...p, which: v }; sfx('click'); update(); pickerEl.querySelector<HTMLElement>('.g-picker-body')?.scrollTo(0, 0); },
        }),
      ];
      body = renderModuleTab(p.which, p.slot);
    }
    const bodyEl = h('div.g-picker-body', { class: picker.kind === 'slot' ? `t-${picker.which}` : `t-${picker.kind}` }, ...body);
    pickerEl.replaceChildren(h('div.g-picker-head', null, h('h2', null, ...title), close), ...extra, bodyEl);
    bodyEl.scrollTop = keep;
  }

  function renderBay() {
    const counts: Partial<Record<Tab, string>> = {
      weapons: String(draft.mounts.filter((m) => m && isWeaponTab(MODULE_BY_ID.get(m)!)).length),
      systems: String(draft.mounts.filter((m) => m && !isWeaponTab(MODULE_BY_ID.get(m)!)).length),
    };
    tabsEl.replaceChildren(...TABS.map((t) => h('button.g-tab', {
      type: 'button', role: 'tab', 'aria-selected': String(t.id === tab), class: t.id === tab ? 'on' : null,
      'data-fk': `tab-${t.id}`, title: `${t.tip} (${t.key})`,
      onclick: () => setTab(t.id),
      onkeydown: (e: KeyboardEvent) => {
        const k = TABS.findIndex((x) => x.id === tab);
        if (e.key === 'ArrowRight') { e.preventDefault(); setTab(TABS[(k + 1) % TABS.length].id, true); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); setTab(TABS[(k + TABS.length - 1) % TABS.length].id, true); }
      },
    }, svgIcon(TAB_ICON[t.id]), h('span.g-tab-l', null, t.label), counts[t.id] && counts[t.id] !== '0' ? h('small', null, counts[t.id]!) : null)));

    bayBody.className = `g-baybody t-${tab}`;
    inspector.hidden = tab === 'orders' || tab === 'intel';
    if (tab === 'hull') bayBody.replaceChildren(...renderHullTab());
    else if (tab === 'drive') bayBody.replaceChildren(...renderDriveTab());
    else if (tab === 'weapons' || tab === 'systems') bayBody.replaceChildren(...renderModuleTab(tab));
    else if (tab === 'orders') bayBody.replaceChildren(renderOrders());
    else bayBody.replaceChildren(...renderIntel());
    renderInspector();
  }

  function hoverable(node: HTMLElement, it: Inspect) {
    node.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !drag?.started) { hoverInspect = it; renderInspector(); applyPick(); } });
    node.addEventListener('pointerleave', () => { if (hoverInspect && hoverInspect.id === it.id) { hoverInspect = null; renderInspector(); applyPick(); } });
    node.addEventListener('focus', () => { hoverInspect = it; renderInspector(); applyPick(); });
    node.addEventListener('blur', () => { if (hoverInspect && hoverInspect.id === it.id) { hoverInspect = null; renderInspector(); applyPick(); } });
  }

  /** Collapsed tail of a list ("4 need bigger sockets ▸"). */
  function overflow(key: string, label: string, tiles: HTMLElement[]): HTMLElement[] {
    if (!tiles.length) return [];
    const open = openMore.has(key);
    return [
      h('button.g-more', {
        type: 'button', 'aria-expanded': String(open), 'data-fk': `more-${key}`,
        onclick: () => { if (open) openMore.delete(key); else openMore.add(key); sfx('click'); update(); },
      }, h('span.g-more-c', null, open ? '▾' : '▸'), `${tiles.length} ${label}`),
      ...(open ? [h('div.g-ptiles.g-dimmed', null, ...tiles)] : []),
    ];
  }

  function partTile(o: {
    kind: 'chassis' | 'mobility' | 'module'; id: string; name: string; sub: string; chip?: MountClass; cat?: string;
    /** a special trait line (frames with a bonus: +20% range, repair aura...), shown in gold with the name */
    trait?: string;
    cls: string; fk: string; title?: string; count?: number; onclick: () => void; ondblclick?: () => void; onkeydown?: (e: KeyboardEvent) => void;
  }): HTMLButtonElement {
    const t = h('button.g-ptile', {
      type: 'button', class: [o.cls, o.trait ? 'trait' : ''].join(' ').trim() || null, 'data-fk': o.fk, title: o.title ?? null, style: o.cat ? { '--cat': o.cat } : null,
      onclick: () => { if (!suppressClick) o.onclick(); }, ondblclick: o.ondblclick ?? null, onkeydown: o.onkeydown ?? null,
    },
    h('span.g-ptile-well', null, partIcon(o.kind, o.id, 50, o.kind === 'module'), o.chip ? h('span.g-chip.mini', { class: `c${o.chip}`, title: sizeTip(o.chip) }, ML[o.chip]) : null),
    h('span.g-ptile-name', null, o.name),
    o.trait ? h('span.g-ptile-trait', null, o.trait) : null,
    h('span.g-ptile-sub', null, o.sub),
    o.count ? h('span.g-tile-n', { title: `Mounted ${o.count}×` }, `×${o.count}`) : null,
    );
    hoverable(t, { kind: o.kind, id: o.id });
    return t;
  }

  /** the bonus traits a frame brings (not plain descriptors like "airframe" / "compact"), for the gold tile line */
  function traitLine(traits: readonly string[]): string | undefined {
    const bonus = traits.filter((t) => !PLAIN_TRAITS.has(t)).map((t) => TRAIT_LABEL[t] ?? t);
    return bonus.length ? bonus.join(' · ') : undefined;
  }

  /** `pick`: in the touch picker (a tap picks the hull and closes it) */
  function renderHullTab(pick = false): HTMLElement[] {
    const pool = domainChassis(designDomain(draft));
    const sizes = [...new Set(pool.map((c) => c.size))].sort((a, b) => a - b);
    if (sizeSel !== 0 && !sizes.includes(sizeSel as ChassisDef['size'])) sizeSel = 0;
    const shown = pool.filter((c) => c.id === draft.chassis || (sizeSel === 0 || c.size === sizeSel))
      .sort((a, b) => a.size - b.size || a.weight - b.weight);
    const tiles = shown.map((c) => partTile({
      kind: 'chassis', id: c.id, name: c.name, sub: `${footDims(c)} · socket${c.mounts.length > 1 ? 's' : ''} ${[...c.mounts].sort((x, y) => RANK[y] - RANK[x]).map((m) => ML[m]).join(' ')} · ${weaponSummary(c)}`,
      trait: traitLine(c.traits),
      cls: [c.id === draft.chassis ? 'sel' : '', pinned.hull?.id === c.id ? 'pin' : ''].join(' '), fk: `${pick ? 'pk-' : ''}ch-${c.id}`,
      onclick: () => { if (pick) picker = null; pickChassis(c.id); },
    }));
    return [
      h('div.g-baytools', null,
        kit.segmented({
          value: sizeSel, label: 'Hull size', fk: `${pick ? 'pk-' : ''}hsize`, className: 'g-subtabs',
          options: [{ value: 0, label: 'All' }, ...sizes.map((z) => ({ value: z as number, label: footprintLabel(z), title: `${SIZE_CLASSES[z - 1]} hulls, ${footprintLabel(z)} across` }))],
          onChange: (v) => { sizeSel = v; sfx('click'); update(); },
        })),
      h('div.g-ptiles', { role: 'group', 'aria-label': 'Chassis' }, ...tiles),
      shown.length <= 1 ? h('p.g-nomatch', null, 'No other hulls match.') : null,
    ].filter(Boolean) as HTMLElement[];
  }

  /** `pick`: in the touch picker (a tap picks the drive and closes it, if it fits the hull) */
  function renderDriveTab(pick = false): HTMLElement[] {
    const c = chassis();
    const dpool = domainMobility(designDomain(draft));
    const kinds = (['ground', 'air', 'static'] as const).filter((k) => dpool.some((m) => m.kind === k));
    if (driveSel !== '*' && !kinds.includes(driveSel as 'ground')) driveSel = '*';
    const pool = dpool.filter((m) => m.id === draft.mobility || (driveSel === '*' || m.kind === driveSel))
      .sort((a, b) => a.weight - b.weight);
    const tile = (m: MobilityDef) => {
      const err = pairingError(draft.chassis, m.id);
      const res = err ? null : statsOf({ ...draft, mobility: m.id });
      return partTile({
        kind: 'mobility', id: m.id, name: m.name, trait: traitLine(m.traits),
        sub: err ? 'Not for this hull' : m.kind === 'static' ? 'Static' : `${Math.round(res!.speed * METERS_PER_CELL)} m/s`,
        cls: [m.id === draft.mobility ? 'sel' : '', pinned.drive?.id === m.id ? 'pin' : '', err ? 'nofit' : ''].join(' '), fk: `${pick ? 'pk-' : ''}mob-${m.id}`,
        title: err ?? undefined, onclick: () => { if (pick && !err) picker = null; pickMobility(m.id); },
      });
    };
    const fits = pool.filter((m) => !pairingError(draft.chassis, m.id));
    const nofit = pool.filter((m) => pairingError(draft.chassis, m.id));
    return [
      h('div.g-baytools', null,
        kit.segmented({
          value: driveSel, label: 'Drive type', fk: `${pick ? 'pk-' : ''}dkind`, className: 'g-subtabs',
          options: [{ value: '*', label: 'All' }, ...kinds.map((k) => ({ value: k as string, label: KIND_LABEL[k] }))],
          onChange: (v) => { driveSel = v; sfx('click'); update(); },
        })),
      h('p.g-secnote', null, `Lightest first · speeds shown for the ${c.name}`),
      h('div.g-ptiles', { role: 'group', 'aria-label': 'Mobility' }, ...fits.map(tile)),
      ...overflow('drive-nofit', `don't fit the ${c.name}`, nofit.map(tile)),
    ];
  }

  /** A duplicate goes only into an empty socket. Never discard an installed utility to make a pair. */
  function weaponOptions(pickSlot: number | null, pk: string) {
    const c = chassis(), rule = weaponRule(c);
    const slots = c.mounts.map((_, i) => i).filter(mountedWeapon);
    const note = (text: string, action?: HTMLElement) => h('div.g-slotnote', null, h('span', null, text), action ?? null);
    if (pickSlot !== null && utilityOnly(pickSlot)) return note(`Only systems fit this socket with your current weapons. ${rule}`);
    const selected = pickSlot ?? activeSlot;
    if (requiresMatchingWeapons(c) && slots.length === 2) {
      const keep = selected === slots[1] ? slots[1] : slots[0];
      const remove = keep === slots[1] ? slots[0] : slots[1];
      return note('Remove one copy to change weapon type.', h('button.g-btn.small', {
        type: 'button', 'data-fk': `${pk}split-pair`, onclick: () => equip(remove, null, keep),
      }, `Remove #${remove + 1}`));
    }
    if (slots.length >= weaponCap(c)) {
      return note(allowsWeaponPairs(c) ? 'Remove a weapon to change the pairs.' : 'Weapon limit reached. Replace a weapon or add systems.');
    }
    if (slots.length === 1 || (slots.length === 3 && allowsWeaponPairs(c))) {
      for (const i of slots) {
        const mod = mountedWeapon(i)!;
        const empty = c.mounts.map((_, j) => j).filter((j) => !draft.mounts[j] && !slotBlock(mod, j));
        const dest = selected !== null && empty.includes(selected) ? selected : empty[0];
        if (dest === undefined || (pickSlot !== null && pickSlot !== dest)) continue;
        return note(rule, h('button.g-btn.small', {
          type: 'button', 'data-fk': `${pk}pair-weapon`, title: `Fit another ${mod.name} in socket ${dest + 1}`,
          onclick: () => { picker = null; equip(dest, mod.id); },
        }, icon('plus'), `Pair ${mod.name}`));
      }
      if (requiresMatchingWeapons(c)) return note(`Only a second ${mountedWeapon(slots[0])!.name} can pair with this weapon. Replace #${slots[0] + 1} to change type.`);
    }
    return note(rule);
  }

  /** `pickSlot`: in the touch picker for that socket: only parts that fit it, a tap mounts one and closes the picker */
  function renderModuleTab(which: 'weapons' | 'systems', pickSlot: number | null = null): HTMLElement[] {
    const pk = pickSlot !== null ? 'pk-' : '';
    /** back to the top of the list a filter just changed (the picker's, else the bay's) */
    const listTop = () => { if (pickSlot !== null) pickerEl.querySelector<HTMLElement>('.g-picker-body')?.scrollTo(0, 0); else bayBody.scrollTop = 0; };
    const c = chassis();
    const groups = (which === 'weapons' ? WEAPON_GROUPS : SYSTEM_GROUPS).filter((g) => MODULES.some((m) => g.cats.includes(m.category)));
    let gid = groupSel[which];
    if (!groups.some((g) => g.id === gid)) gid = groupSel[which] = groups[0].id;
    const q = modQuery.trim().toLowerCase();
    const counts = new Map<string, number>();
    for (const id of draft.mounts) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    const fitsHull = (m: ModuleDef) => (pickSlot !== null ? !slotBlock(m, pickSlot) : !noFitReason(m));
    const mountedIn = (g: Group) => draft.mounts.some((id) => id && g.cats.includes(MODULE_BY_ID.get(id)!.category));
    const air = which === 'weapons' && airOnly;
    // search (and the hits-air filter) looks across the whole tab; otherwise the selected group
    const cats = q || air ? groups.flatMap((g) => g.cats) : groups.find((g) => g.id === gid)!.cats;
    const pin = pinned[which];
    const tile = (m: ModuleDef) => {
      const fitsActive = pickSlot === null && activeSlot !== null && !slotBlock(m, activeSlot);
      const fh = fitsHull(m);
      const dest = fh && m.kind === 'weapon' ? pickSlot ?? autoSlot(m) : null;
      const replaces = dest !== null && draft.mounts[dest] && draft.mounts[dest] !== m.id ? MODULE_BY_ID.get(draft.mounts[dest]!) : undefined;
      const t = partTile({
        kind: 'module', id: m.id, name: m.name, sub: `${fmt(m.weight)} wt`, chip: m.mount, cat: moduleCategoryColor(m.id), count: counts.get(m.id),
        cls: [pin?.id === m.id ? 'pin' : '', fh ? '' : 'nofit', fitsActive ? 'fitsel' : '', counts.has(m.id) ? 'mounted' : ''].join(' '),
        fk: `${pk}mod-${m.id}`, title: !fh ? (pickSlot !== null ? slotBlock(m, pickSlot) : noFitReason(m)) ?? undefined : replaces ? `Replaces ${replaces.name} in socket ${dest! + 1}` : m.category === 'melee' ? 'Melee: fits edge mounts only' : undefined,
        onclick: () => { if (pickSlot !== null) { mountFromPicker(m); return; } pinned[which] = { kind: 'module', id: m.id }; hoverInspect = null; sfx('click'); update(); },
        ondblclick: pickSlot !== null ? undefined : () => quickEquip(m.id),
        onkeydown: pickSlot !== null ? undefined : (e) => { if (e.key === 'Enter' && (e.shiftKey || pinned[which]?.id === m.id)) { e.preventDefault(); quickEquip(m.id); } },
      });
      // penetration + damage type at a glance on weapon tiles
      if (m.kind === 'weapon') t.querySelector('.g-ptile-sub')?.append(' ', apBadge(m), ' ', damageKindBadges(m));
      if (replaces) t.append(h('span.g-ptile-cap', null, `Replaces #${dest! + 1}`));
      if (fh && pickSlot === null) armDrag(t, () => ({ mod: m.id, from: null }));
      return t;
    };
    const sections: HTMLElement[] = [];
    let hiddenN = 0;
    for (const catId of cats) {
      const def = CATEGORIES.find((k) => k.id === catId);
      const mods = MODULES.filter((m) => m.category === catId && (!m.retired || counts.has(m.id)) && ((!q && !air && counts.has(m.id)) || ((!air || !!m.targetsAir) && (!q || `${m.name} ${m.family} ${def?.name ?? ''}`.toLowerCase().includes(q)))))
        .sort((a, b) => a.weight - b.weight || a.cost - b.cost);
      if (!mods.length) continue;
      const ok = mods.filter(fitsHull), no = mods.filter((m) => !fitsHull(m));
      hiddenN += no.length;
      if (!ok.length && !showAllMods) continue;
      sections.push(
        h('div.g-sec', { style: { '--cat': CATEGORY_COLOR[catId] ?? '#b0b8c0' } },
          h('span.g-sec-name', null, def?.name ?? catId),
          h('span.g-sec-desc', null, def?.desc ?? '')),
        ...(ok.length ? [h('div.g-ptiles', { role: 'group', 'aria-label': def?.name ?? catId }, ...ok.map(tile))] : []),
        ...(showAllMods && no.length ? [h('div.g-ptiles.g-dimmed', null, ...no.map(tile))] : []),
      );
    }
    const search = kit.textField({
      value: modQuery, placeholder: `Search ${which}`, label: `Search ${which}`, fk: `${pk}msearch-${which}`, className: 'g-search',
      icon: svgIcon('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
      onInput: (v) => {
        modQuery = v;
        const pos = search.input.selectionStart;
        update();
        const again = el.querySelector<HTMLInputElement>(`[data-fk="${pk}msearch-${which}"]`);
        again?.focus();
        if (pos != null) again?.setSelectionRange(pos, pos);
      },
      onClear: () => { modQuery = ''; update(); el.querySelector<HTMLInputElement>(`[data-fk="${pk}msearch-${which}"]`)?.focus(); },
    });
    const slotCls = activeSlot !== null ? c.mounts[activeSlot] : null;
    return [
      h('div.g-baytools', null, search.el, which === 'weapons' ? kit.toggle({
        label: 'Hits air', on: airOnly, fk: `${pk}aironly`, className: 'g-aironly', title: 'Show only weapons that can shoot at aircraft, from every group',
        onChange: (v) => { airOnly = v; sfx('click'); update(); listTop(); },
      }) : null),
      q || air ? h('p.g-secnote', null, q ? `Searching all ${which}${air ? ' that hit air' : ''}` : 'All weapons that can hit aircraft') : kit.segmented({
        value: gid, label: `${which} group`, fk: `${pk}grp-${which}`, className: 'g-subtabs full',
        options: groups.map((g) => ({ value: g.id, label: h('span', null, g.label, mountedIn(g) ? h('i.g-gdot', { title: 'Something from this group is mounted' }) : null), title: g.tip })),
        onChange: (v) => { groupSel[which] = v; sfx('click'); update(); listTop(); },
      }),
      which === 'weapons' ? weaponOptions(pickSlot, pk) : null,
      activeSlot !== null && pickSlot === null ? h('div.g-slotnote', null,
        h('span', null, 'Fitting socket ', h('b', null, String(activeSlot + 1)), ' ', h('span.g-chip', { class: `c${slotCls}` }, ML[slotCls!]), ' · double-click a part to mount it'),
        h('button.g-rclear', { type: 'button', onclick: () => { activeSlot = null; sfx('click'); update(); } }, icon('x'), 'Done')) : null,
      hiddenN || showAllMods ? h('button.g-showall', {
        type: 'button', 'aria-pressed': String(showAllMods), 'data-fk': `${pk}showall`,
        title: pickSlot !== null ? "Parts that can't go in this socket are hidden; show them greyed out" : 'Parts that fit no socket on this chassis + drive are hidden; show them greyed out',
        onclick: () => { showAllMods = !showAllMods; sfx('click'); update(); },
      }, showAllMods ? 'Hide unusable parts' : `Show all (${hiddenN} hidden)`) : null,
      ...(sections.length ? sections : [h('p.g-nomatch', null, hiddenN ? `No compatible ${which} in this group.` : `No ${which} match.`)]),
    ].filter(Boolean) as HTMLElement[];
  }

  // ---------------- inspector ----------------
  function currentInspect(): Inspect | null {
    if (hoverInspect) return hoverInspect;
    if (tab === 'hull') return pinned.hull ?? { kind: 'chassis', id: draft.chassis };
    if (tab === 'drive') return pinned.drive ?? { kind: 'mobility', id: draft.mobility };
    if (tab === 'weapons' || tab === 'systems') {
      if (pinned[tab]) return pinned[tab]!;
      const id = activeSlot !== null ? draft.mounts[activeSlot] : null;
      if (id) return { kind: 'module', id };
      const first = draft.mounts.find((m) => m && isWeaponTab(MODULE_BY_ID.get(m)!) === (tab === 'weapons'));
      return first ? { kind: 'module', id: first } : null;
    }
    return null;
  }

  function renderInspector() {
    if (tab === 'orders' || tab === 'intel') return;
    const it = currentInspect();
    if (!it) {
      inspector.replaceChildren(h('div.g-insp-empty', null,
        h('b', null, 'Pick a part'),
        h('span', null, 'Hover or click a part for its spec sheet. Drag it onto a socket on the robot to mount it.')));
      return;
    }
    if (it.kind === 'chassis') inspector.replaceChildren(...inspectChassis(CHASSIS_BY_ID.get(it.id)!));
    else if (it.kind === 'mobility') inspector.replaceChildren(...inspectMobility(MOBILITY_BY_ID.get(it.id)!));
    else inspector.replaceChildren(...inspectModule(MODULE_BY_ID.get(it.id)!));
  }

  const row = (k: string, v: Node | string, extra?: Node | null) => h('div.g-spec', null, h('span.g-spec-k', null, k), h('span.g-spec-v', null, v, extra ?? null));
  /** a part's complexity points: NOT supply (they feed the price x PARTS_WEIGHT, scaled by hull class, ÷ PRICE_DIV); the
   *  supply effect of a part is the Cost/buy line of its "If you switch" comparison and the Intel cost breakdown */
  const complexityRow = (pts: number) => h('div.g-spec', { title: `Complexity points, not supply: ${PARTS_WEIGHT} × the design's total complexity goes into its unit value. See Intel for the supply breakdown.` },
    h('span.g-spec-k', null, 'Complexity'), h('span.g-spec-v', null, String(pts), h('small', null, ' pts')));
  /** Headline number: label on top, big value. */
  const kstat = (label: string, value: Node | string, unit = '', cls = '') =>
    h('div.g-kstat', { class: cls || null }, h('span.g-kstat-l', null, label), h('span.g-kstat-v', null, value, unit ? h('small', null, unit) : null));

  /** What changes on this design — only the numbers that actually move. */
  function compare(next: Design, title: string): HTMLElement | null {
    const a = statsOf(draft), b = statsOf(next);
    if (!a || !b) return null;
    const cells: HTMLElement[] = [];
    const cell = (k: string, va: number, vb: number, opts: { invert?: boolean; unit?: string; digits?: number } = {}) => {
      const d = vb - va;
      if (Math.abs(d) < 0.5 * 10 ** -(opts.digits ?? 0)) return;
      cells.push(h('div.g-cmp-c', null, h('span', null, k), h('b', null, `${fmt(vb, opts.digits ?? 0)}${opts.unit ?? ''}`), delta(d, opts)));
    };
    // cost is per purchase (a block for squads); hp/dps are one unit's
    const sq = a.squad > 1 || b.squad > 1;
    if (a.squad !== b.squad) cells.push(h('div.g-cmp-c', null, h('span', null, 'Units/buy'), h('b', null, `×${b.squad}`), h('span.g-delta', { class: b.squad > a.squad ? 'up' : 'down' }, `was ×${a.squad}`)));
    cell(sq ? 'Cost/buy' : 'Cost', a.cost, b.cost, { invert: true });
    cell(sq ? 'DPS each' : 'DPS', a.dps, b.dps);
    cell(sq ? 'HP each' : 'HP', a.hp, b.hp);
    cell('Range', a.range * METERS_PER_CELL, b.range * METERS_PER_CELL, { unit: 'm' });
    cell('Speed', a.speed * METERS_PER_CELL, b.speed * METERS_PER_CELL);
    cell('Load', a.load * 100, b.load * 100, { invert: true, unit: '%' });
    if (!cells.length) return null;
    return h('div.g-insp-sec', null, h('span.g-sec-l', null, title), h('div.g-cmp', null, ...cells.slice(0, sq ? 6 : 5)));
  }

  function inspHead(kind: 'chassis' | 'mobility' | 'module', id: string, name: string, sub: (Node | string | null)[], color?: string) {
    return h('div.g-insp-h', { style: color ? { '--cat': color } : null },
      h('span.g-insp-well', null, partIcon(kind, id, 60, kind === 'module')),
      h('div.g-insp-t', null, h('h3', null, name), h('div.g-insp-sub', null, ...sub)),
    );
  }

  /** "Full specs" disclosure, open state remembered. */
  function details(rows: (HTMLElement | null)[], extra: (HTMLElement | null)[] = []): HTMLElement[] {
    const btn = h('button.g-more.g-details', {
      type: 'button', 'aria-expanded': String(showDetails), 'data-fk': 'details',
      onclick: () => { showDetails = !showDetails; try { localStorage.setItem(LS_DETAILS, showDetails ? '1' : '0'); } catch { /* ignore */ } sfx('click'); renderInspector(); (inspector.querySelector('[data-fk="details"]') as HTMLElement | null)?.focus(); },
    }, h('span.g-more-c', null, showDetails ? '▾' : '▸'), 'Full specs');
    return showDetails ? [btn, h('div.g-specs', null, ...rows.filter(Boolean) as HTMLElement[]), ...extra.filter(Boolean) as HTMLElement[]] : [btn];
  }

  function inspectChassis(c: ChassisDef): HTMLElement[] {
    const cur = c.id === draft.chassis;
    const next = cur ? null : (() => {
      const mobility = pairingError(c.id, draft.mobility) ? firstLegalMobility(c.id) : draft.mobility;
      return { ...draft, chassis: c.id, mobility, mounts: reseat(draft.mounts, c, mobility) };
    })();
    // the squad count comes from the design's per-unit price (stats.ts squadFor): what this hull would be with the
    // current loadout, not a fixed number per hull size
    const sq = statsOf(next ?? draft)?.squad ?? 1;
    return [
      ((hd) => { if (traitLine(c.traits)) hd.classList.add('trait'); return hd; })(inspHead('chassis', c.id, c.name, [h('span.g-plate', null, footDims(c, true)), sq > 1 ? h('span.g-plate.squad', { title: `With this loadout one purchase deploys a block of ${sq} of these (cheaper units come in bigger squads: light ×16, ×8 or ×4, medium ×4 or ×2)` }, `Squad ×${sq}`) : null, roleTags(c.roles, 2)])),
      h('div.g-kstats', null,
        kstat(sq > 1 ? 'Hull each' : 'Hull', String(c.hp), 'hp'),
        kstat('Armor', String(c.armor)),
        kstat('Sockets', h('span.g-chips', null, ...c.mounts.map((m) => h('span.g-chip', { class: `c${m}`, title: sizeTip(m) }, ML[m])))),
        kstat('Weapons', weaponSummary(c), '', 'txt')),
      h('p.g-insp-desc', null, c.desc),
      next ? compare(next, 'If you switch') : null,
      h('div.g-insp-act', null, cur
        ? h('span.g-current', null, icon('check'), 'Current hull')
        : h('button.g-btn.primary', { type: 'button', onclick: () => pickChassis(c.id) }, 'Use this hull')),
      ...details([
        row('Weight', String(c.weight)),
        row('Agility', `×${c.agility.toFixed(2)}`),
        complexityRow(c.cost),
        row('Drives', MOBILITY.filter((m) => !pairingError(c.id, m.id)).map((m) => m.name).join(', ')),
      ], [c.traits.length ? h('div.g-fxs', null, ...c.traits.map((t) => h('span.g-fx', null, TRAIT_LABEL[t] ?? t))) : null]),
    ].filter(Boolean) as HTMLElement[];
  }

  function inspectMobility(m: MobilityDef): HTMLElement[] {
    const c = chassis();
    const err = pairingError(draft.chassis, m.id);
    const cur = m.id === draft.mobility;
    const next = err || cur ? null : { ...draft, mobility: m.id };
    const res = err ? null : statsOf({ ...draft, mobility: m.id });
    return [
      ((hd) => { if (traitLine(m.traits)) hd.classList.add('trait'); return hd; })(inspHead('mobility', m.id, m.name, [h('span.g-plate', null, KIND_LABEL[m.kind]), roleTags(m.roles, 2)])),
      h('div.g-kstats', null,
        kstat('Speed', m.kind === 'static' ? '—' : String(Math.round((res?.speed ?? m.speed) * METERS_PER_CELL)), m.kind === 'static' ? '' : 'm/s'),
        kstat('Carries', m.capacity[c.size - 1] ? String(m.capacity[c.size - 1]) : 'n/a', 'wt'),
        kstat('Turn', m.kind === 'static' ? '—' : String(deg(m.turn)), m.kind === 'static' ? '' : '°/s')),
      h('p.g-insp-desc', null, m.desc),
      err ? h('p.g-insp-err', null, err) : null,
      next ? compare(next, 'If you switch') : null,
      h('div.g-insp-act', null, cur
        ? h('span.g-current', null, icon('check'), 'Current drive')
        : h('button.g-btn.primary', { type: 'button', disabled: !!err, onclick: () => pickMobility(m.id) }, 'Use this drive')),
      ...details([
        row('Weight', String(m.weight * c.size)),
        ...(m.kind === 'ground' ? [
          row('Reverse', m.traits.includes('omni') || (m.reverse ?? 1) >= 1 ? 'full speed' : `${Math.round((m.reverse ?? 1) * 100)}% speed`),
          row('Turning', m.traits.includes('omni') ? 'walks any way, no need to turn' : m.traits.includes('pivot') ? 'stops and pivots on the spot' : m.arc ? 'turns while rolling (slow standing still)' : m.traits.includes('hover') ? 'slow, drifts through turns' : 'turns on the spot'),
        ] : []),
        row('Hull bonus', `+${m.hp * c.size} hp${m.armor ? ` · +${m.armor} arm` : ''}`),
        complexityRow(m.cost * c.size),
      ], [m.traits.length ? h('div.g-fxs', null, ...m.traits.map((t) => h('span.g-fx', null, TRAIT_LABEL[t] ?? t))) : null]),
    ].filter(Boolean) as HTMLElement[];
  }

  function inspectModule(m: ModuleDef): HTMLElement[] {
    const c = chassis();
    const catName = CATEGORIES.find((k) => k.id === m.category)?.name ?? m.category;
    const keys: HTMLElement[] = [];
    const specs: (HTMLElement | null)[] = [];
    if (m.kind === 'weapon') {
      keys.push(
        kstat('DPS', fmt(weaponDps(m), 0), '', 'hl'),
        kstat('Range', m.minRange ? `${Math.round(m.minRange * METERS_PER_CELL)}–${Math.round((m.range ?? 0) * METERS_PER_CELL)}` : String(Math.round((m.range ?? 0) * METERS_PER_CELL)), 'm'),
        kstat('Hits', h('span.g-tgts', null,
          h('span', { class: m.targetsGround ? 'on' : 'off', title: m.targetsGround ? 'Hits ground units' : "Can't hit ground units" }, icon('ground'), 'Gnd'),
          h('span', { class: m.targetsAir ? 'on' : 'off', title: m.targetsAir ? 'Hits aircraft' : "Can't hit aircraft" }, icon('air'), 'Air'))),
      );
      const per = `${m.damage ?? 0}${m.pellets && m.pellets > 1 ? ` ×${m.pellets}` : ''}${m.burst && m.burst > 1 ? ` ×${m.burst} burst` : ''}`;
      specs.push(row('Damage', per), row('Firing', firingText(m)), row('Accuracy', accMeter(m)));
      if (m.splash) specs.push(row('AoE radius', fmtMeters(m.splash)));
      specs.push(row('Penetration', apBadge(m)), row('Damage type', damageKindBadges(m, true)));
    } else {
      if (m.heal) keys.push(kstat('Repair', fmt(m.heal, 0), 'hp/s', 'hl'), kstat('Range', String(Math.round((m.range ?? 0) * METERS_PER_CELL)), 'm'));
      if (m.shield) keys.push(kstat('Shield', String(m.shield), '', 'hl'));
      if (m.armor) keys.push(kstat('Armor', `+${m.armor}`, '', keys.length ? '' : 'hl'));
      if (m.hp) keys.push(kstat('Hull', `+${m.hp}`, 'hp'));
      if (!keys.length) { const fx0 = moduleEffects(m)[0]; if (fx0) keys.push(kstat('Effect', fx0, '', 'hl txt')); }
    }
    keys.push(kstat('Weight', fmt(m.weight)));
    const trav = traverseDeg(m);
    if (trav !== null) specs.push(row('Turret turn', `${trav}°/s`, trav < SLOW_TURRET_DEG ? h('span.g-warnlbl', null, ' slow') : null));
    specs.push(complexityRow(m.cost));
    const fx = moduleEffects(m);
    const target = autoSlot(m);
    const lock = reqReason(m);
    const next = target !== null && draft.mounts[target] !== m.id ? (() => { const mounts = [...draft.mounts]; mounts[target] = m.id; return { ...draft, mounts }; })() : null;
    return [
      inspHead('module', m.id, m.name, [h('span.g-plate.cat', null, catName), h('span.g-chip', { class: `c${m.mount}`, title: sizeTip(m.mount) }, ML[m.mount]), m.requires ? h('span.g-plate.warn', null, m.requires === 'air' ? 'Air only' : 'Ground only') : null,
        ...(m.kind === 'weapon' ? [apBadge(m), damageKindBadges(m, true)] : [])], moduleCategoryColor(m.id)),
      h('div.g-kstats', null, ...keys.slice(0, 4)),
      h('p.g-insp-desc', null, m.desc),
      // full specs always shown for modules (the rules text lives in the part tooltip); mounting is by drag / double-click
      h('div.g-specs', null, ...specs.filter(Boolean) as HTMLElement[]),
      fx.length ? h('div.g-fxs', null, ...fx.map((t) => h('span.g-fx', null, t))) : null,
      m.kind === 'weapon' || m.shield || m.armor || m.reactive || m.energyResist
        ? h('button.g-more.g-dr-link', { type: 'button', onclick: () => { sfx('click'); showDamageRules(el); } }, icon('help'), 'How damage works: shields, armour, penetration')
        : null,
      lock ?? noFitReason(m) ? h('p.g-warnlbl', null, lock ?? noFitReason(m)) : null,
      next ? compare(next, `If mounted in socket ${target! + 1}`) : null,
    ].filter(Boolean) as HTMLElement[];
  }

  function accMeter(m: ModuleDef): HTMLElement {
    const a = accuracyRating(m);
    const lbl = accuracyLabel(m);
    return h('span.g-accm', { class: a >= 80 ? 'hi' : a >= 55 ? 'mid' : 'lo' },
      h('span.g-accm-t', null, h('span', { style: { width: `${a}%` } })), h('b', null, lbl ?? `${a}`));
  }

  // ---------------- orders / intel ----------------
  function renderOrders(): HTMLElement {
    const sq = (statsOf(draft)?.squad ?? 1) > 1;
    const ko = kiteOptions(draft);
    const defs = defaultOrders(draft);
    const o0 = ordersOf(draft.behavior, defs);
    // drop a kite weapon that no longer exists in the loadout
    const o = ko.some((k) => k.mount === o0.kiteMount) ? o0 : { ...o0, kiteMount: -1 };
    if (o.kiteMount !== o0.kiteMount) {
      const b = orderFields({ ...o, hold: sq && o.hold }, defs);
      const { behavior: _b, ...rest } = draft;
      draft = Object.keys(b).length ? { ...rest, behavior: b } : rest;
    }
    return h('div.g-orders', null,
      h('p.g-note', null, 'New blocks of this design start with these orders. You can still change them per block on the field.'),
      ordersControl({ ...o, hold: sq && o.hold }, sq, (patch) => {
        const next = { ...o, ...patch };
        const b = orderFields({ ...next, hold: sq && next.hold }, defs);
        const { behavior: _b, ...rest } = draft;
        draft = Object.keys(b).length ? { ...rest, behavior: b } : rest;
        sfx('click');
        update();
      }, { custom: false, kiteOptions: ko, defaults: defs, design: draft }));
  }

  /** Intel: what the design beats, what it's good at killing, how long it lasts and how it reaches, all at equal
   *  supply against the starter designs (shared/intel.ts). The price breakdown sits collapsed at the bottom. */
  function renderIntel(): HTMLElement[] {
    const s = statsOf(draft);
    if (!s) return [h('p.g-note', null, 'This design has no valid stats yet.')];
    const n = intelNumbers(draft);
    if (!n) return [h('p.g-note', null, 'This design has no valid stats yet.')];
    INTEL_REF ??= { means: referenceMeans(STARTER_DESIGNS), all: STARTER_DESIGNS.map(intelNumbers).filter((x): x is IntelNumbers => !!x) };
    const ref = INTEL_REF;
    const rate = (r: number) => (r <= 0 ? ['Can\'t hit', 'r-none'] : r >= 1.4 ? ['Strong', 'r-hi'] : r >= 0.85 ? ['Good', 'r-ok'] : r >= 0.5 ? ['Weak', 'r-lo'] : ['Poor', 'r-bad']);
    const bar = (r: number, cls: string) => h('span.g-ibar', { class: cls }, h('span', { style: { width: `${Math.min(100, (r / 2.5) * 100)}%` } }), h('i', { style: { left: `${100 / 2.5}%` } }));
    const ratioRow = (label: string, tip: string, r: number, val: string) => {
      const [word, cls] = rate(r);
      return h('div.g-irow', { title: tip }, h('span.g-irow-k', null, label), bar(r, cls), h('span.g-irow-v', { class: cls }, word), h('span.g-irow-n', null, val));
    };
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const sp = (v: number) => `${Math.round(v * METERS_PER_CELL)} m/s`;
    const reachP = percentile(n.range, ref.all.map((x) => x.range)), speedP = percentile(n.speed, ref.all.map((x) => x.speed));
    return [
      h('div.g-insp-sec', null,
        h('span.g-sec-l', { title: `Quick fights at about ${INTEL_BUDGET} supply each side, from both ends of the field, against every starter design` }, `Matchups · equal supply (${INTEL_BUDGET})`),
        matchupsEl(),
      ),
      h('div.g-insp-sec', null,
        h('span.g-sec-l', { title: 'Damage per second for every 100 supply spent, after armour, penetration, shields and accuracy, compared with the average starter (the tick marks 1×)' }, 'Damage per 100 supply vs'),
        h('div.g-irows', null, ...TARGETS.map((t, i) => ratioRow(t.label, t.tip, n.dmg[i] / (ref.means.dmg[i] || 1), n.dmg[i] > 0 ? `${Math.round(n.dmg[i])} dps · ${(n.dmg[i] / (ref.means.dmg[i] || 1)).toFixed(1)}×` : '—'))),
      ),
      h('div.g-insp-sec', null,
        h('span.g-sec-l', { title: 'How long 100 supply of this design survives 100 dps of each kind of fire (armour counts hugely against small arms, not against anti-tank), compared with the average starter' }, 'Toughness per 100 supply vs'),
        h('div.g-irows', null, ...THREATS.map((t, i) => ratioRow(t.label, t.tip, n.tough[i] / (ref.means.tough[i] || 1), `${Math.round(n.tough[i])} s · ${(n.tough[i] / (ref.means.tough[i] || 1)).toFixed(1)}×`))),
      ),
      h('div.g-insp-sec', null,
        h('span.g-sec-l', null, 'Reach & speed'),
        h('div.g-specs', null,
          row('Range', `${fmtMeters(n.range)} · outranges ${pct(reachP)} of starters`),
          row('Speed', s.isStatic ? 'static emplacement' : `${sp(n.speed)} · faster than ${pct(speedP)} of starters`),
        ),
      ),
      h('details.g-insp-sec.g-idetails', null, h('summary.g-sec-l', null, 'Price breakdown & raw stats'), ...renderPriceDetails(s)),
    ];
  }

  /** equal-supply matchups, computed in small chunks after the tab renders and cached per loadout */
  function matchupsEl(): HTMLElement {
    const key = intelKey(draft);
    const host = h('div.g-match');
    const paint = (list: Matchup[], done: boolean) => {
      const chip = (m: Matchup) => h('span.g-mchip', { title: `${m.opp.name}: ${m.score === 1 ? 'won both fights' : m.score === 0 ? 'lost both fights' : 'split / close'} at ~${INTEL_BUDGET} supply each` }, m.opp.name);
      const beats = list.filter((m) => m.score > 0.6), close = list.filter((m) => m.score >= 0.4 && m.score <= 0.6), loses = list.filter((m) => m.score < 0.4);
      host.replaceChildren(
        done ? h('p.g-mverdict', null, h('b', null, `Wins ${beats.length} of ${list.length}`), ` equal-supply fights${close.length ? `, ${close.length} close` : ''}. The bars below explain why: damage and toughness per supply, and reach.`) : h('span'),
        h('div.g-mrow.win', null, h('span.g-mrow-k', null, 'Beats'), h('span.g-mchips', null, ...(beats.length ? beats.map(chip) : [h('span.muted', null, '—')]))),
        h('div.g-mrow.even', null, h('span.g-mrow-k', null, 'Close'), h('span.g-mchips', null, ...(close.length ? close.map(chip) : [h('span.muted', null, '—')]))),
        h('div.g-mrow.lose', null, h('span.g-mrow-k', null, 'Loses to'), h('span.g-mchips', null, ...(loses.length ? loses.map(chip) : [h('span.muted', null, '—')]))),
        ...(done ? [] : [h('p.g-note', null, `Testing… ${list.length} / ${INTEL_REFS().length}`)]),
      );
    };
    const cached = INTEL_CACHE.get(key);
    if (cached) { paint(cached, true); return host; }
    intelStop?.();
    paint([], false);
    const refs = INTEL_REFS().filter((d) => d.id !== draft.id);
    const target = { ...draft };
    intelStop = runMatchups(target, refs, INTEL_BUDGET, (part) => { if (host.isConnected) paint(part, false); }, (all) => {
      INTEL_CACHE.set(key, all);
      if (INTEL_CACHE.size > 40) INTEL_CACHE.delete(INTEL_CACHE.keys().next().value!);
      if (host.isConnected) paint(all, true);
    });
    return host;
  }

  function renderPriceDetails(s: UnitStats): HTMLElement[] {
    const ss = saved && dirty() ? statsOf(saved) : null;
    // every row is supply for one purchase (the whole block for a squad), from the same numbers the price is built from
    const q = s.squad;
    const parts = s.priceParts * q, pow = s.pricePower * q, sup = s.priceSupport * q;
    const tot = parts + pow + sup || 1;
    const rounding = s.cost - (parts + pow + sup);
    const d = (k: 'offense' | 'ehp' | 'power') => (ss ? delta(s[k] - ss[k]) : null);
    const c = chassis();
    const weapons = c.mounts.map((cls, i) => ({ cls, i, m: draft.mounts[i] ? MODULE_BY_ID.get(draft.mounts[i]!) : undefined }));
    const sv = (v: number) => (Math.abs(v) < 10 ? (Math.round(v * 10) / 10).toString() : String(Math.round(v)));
    return [
      h('div.g-insp-sec', null,
        h('span.g-sec-l', null, 'Cost breakdown'),
        h('div.g-costhead', null, icon('cost'), h('b', null, String(s.cost)), h('span', null, q > 1 ? `supply / block of ${q}` : 'supply')),
        h('div.g-cost-bar', { 'aria-hidden': 'true' },
          h('span.parts', { style: { width: `${(parts / tot) * 100}%` } }),
          h('span.power', { style: { width: `${((pow + sup) / tot) * 100}%` } })),
        h('div.g-specs', null,
          q > 1 ? row('Per unit', `≈${fmtUnitPrice(s.unitCost)} × ${q} units`) : null,
          row('Parts complexity', `${sv(parts)} supply`),
          row('Combat power', `${sv(pow)} supply`),
          sup >= 0.05 ? row('Support (auras, point defense)', `${sv(sup)} supply`) : null,
          s.toughTax >= 0.05 ? row('Toughness floor (in combat power)', `+${sv(s.toughTax * q)} supply`) : null,
          TEAM_VALUE.on && Math.abs(s.teamMult - 1) >= 0.005 ? row('Team value (in parts + power)', `×${s.teamMult.toFixed(2)}`) : null,
          Math.abs(rounding) >= 0.05 ? row('Rounding', `${rounding > 0 ? '+' : '−'}${sv(Math.abs(rounding))}`) : null,
          row(q > 1 ? 'Combat power rating (each)' : 'Combat power rating', String(s.power), d('power')),
          row(q > 1 ? 'Offense rating (each)' : 'Offense rating', String(s.offense), d('offense')),
          row(q > 1 ? 'Effective HP (each)' : 'Effective HP', String(s.ehp), d('ehp')),
        ),
        h('p.g-note', null, `Unit value = ${PARTS_WEIGHT} × parts complexity (${Math.round(s.partsCost)}) + ${POWER_K} × power, scaled by hull size class and drive, plus support auras, ÷ ${PRICE_DIV}${q > 1 ? `; × ${q} units per block` : ''}; the price is rounded (to 10, or 50 above 1000). Power = √(offense × effective hp) × mobility, so equal-supply armies are balanced.`),
      ),
      h('div.g-insp-sec', null,
        h('span.g-sec-l', null, 'Hardpoints'),
        h('div.g-hp-table', null, ...weapons.map(({ cls, i, m }) => h('div.g-hp-row', { style: m ? { '--cat': moduleCategoryColor(m.id) } : null },
          h('span.g-sockno', null, String(i + 1)), h('span.g-chip', { class: `c${cls}`, title: sizeTip(cls) }, ML[cls]),
          h('span.g-hp-n', null, m?.name ?? '—'),
          h('span.g-hp-s', null, m?.kind === 'weapon' ? `${fmt(weaponDps(m), 0)} dps · ${fmtMeters(m.range ?? 0)}` : m ? (moduleEffects(m)[0] ?? m.family) : 'empty')))),
      ),
      h('div.g-insp-sec', null,
        h('span.g-sec-l', null, 'Profile'),
        h('div.g-specs', null,
          row('Footprint', `${footprintLabel(s.fw)} × ${footprintLabel(s.fh)}`),
          s.squad > 1 ? row('Block', `${s.squad} units · ${fmt(s.hp * s.squad)} hp · ${fmt(s.dps * s.squad)} dps in all`) : null,
          row(s.squad > 1 ? 'Weight (each)' : 'Weight', `${fmt(s.weight)} / ${s.capacity}`),
          row('Turn', s.isStatic ? '—' : `${deg(s.turn)}°/s`),
        ),
        s.traits.length ? h('div.g-fxs', null, ...[...new Set(s.traits)].map((t) => h('span.g-fx', null, TRAIT_LABEL[t] ?? t))) : null,
      ),
    ];
  }

  // ---------------- blueprint grid ----------------
  /** Reach rings for the range overlay (cells): weapons (with the design's range bonus), repair beams and auras. */
  /** Reach rings for the range overlay (cells) — the same rings the battlefield draws (ringsOf), so the sim's rules
   *  apply: range bonus scales guns and repair beams, not melee reach or dead zones. */
  function rangeRings(): { r: number; min: number; color: string; label: string; mounts: number[]; melee: boolean }[] {
    const st = statsOf(draft);
    if (!st) return [];
    return ringsOf(draft, st).map((o) => ({ r: o.range, min: o.minRange, color: o.color, label: o.label, mounts: o.mounts, melee: !!o.melee })).sort((a, b) => b.r - a.r);
  }
  const rangeExtent = () => Math.max(MIN_VIEW_CELLS, ...rangeRings().map((o) => o.r * 2.18 + 1));

  let gridKey = '';
  function drawGrid(g: PreviewGeom) {
    const r = gridCv.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rings = rangesOn ? rangeRings() : [];
    const key = `${r.width}x${r.height}@${dpr}|${g.half.toFixed(1)}|${g.px.toFixed(2)}|${g.cx.toFixed(1)}|${g.cy.toFixed(1)}|${g.S}|${g.fw}x${g.fl}|${rings.map((o) => o.r + o.label + o.mounts.join(":")).join(",")}|${g.mounts.map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(";")}`;
    if (key === gridKey) return;
    gridKey = key;
    // resizing the backing store reallocates it: only when the stage size changes, not on every zoom/pan frame
    const bw = Math.round(r.width * dpr), bh = Math.round(r.height * dpr);
    if (gridCv.width !== bw) gridCv.width = bw;
    if (gridCv.height !== bh) gridCv.height = bh;
    const x = gridCv.getContext('2d');
    if (!x) return;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, bw, bh);
    // the context keeps its state across redraws now: restore the defaults the drawing below relies on
    x.globalAlpha = 1; x.lineWidth = 1; x.setLineDash([]); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = r.width, H = r.height, P = g.px, FW = g.fw, FL = g.fl;
    // footprint is centred on the hull's ground point
    const fx0 = g.cx - (FW / 2) * P, fy0 = g.cy - (FL / 2) * P;
    x.clearRect(0, 0, W, H);
    // 1 m minor lines, 5 m (one cell) major lines, aligned to the footprint
    const sub = P / METERS_PER_CELL;
    if (sub >= 5) {
      x.strokeStyle = 'rgba(120, 190, 230, 0.07)';
      x.lineWidth = 1;
      x.beginPath();
      for (let k = Math.floor(-fx0 / sub); fx0 + k * sub < W; k++) { const X = Math.round(fx0 + k * sub) + 0.5; x.moveTo(X, 0); x.lineTo(X, H); }
      for (let k = Math.floor(-fy0 / sub); fy0 + k * sub < H; k++) { const Y = Math.round(fy0 + k * sub) + 0.5; x.moveTo(0, Y); x.lineTo(W, Y); }
      x.stroke();
    }
    x.strokeStyle = 'rgba(120, 200, 240, 0.2)';
    x.beginPath();
    for (let k = Math.floor(-fx0 / P); fx0 + k * P < W; k++) { const X = Math.round(fx0 + k * P) + 0.5; x.moveTo(X, 0); x.lineTo(X, H); }
    for (let k = Math.floor(-fy0 / P); fy0 + k * P < H; k++) { const Y = Math.round(fy0 + k * P) + 0.5; x.moveTo(0, Y); x.lineTo(W, Y); }
    x.stroke();
    // cell-corner crosses
    x.strokeStyle = 'rgba(160, 220, 255, 0.35)';
    x.beginPath();
    for (let i = Math.floor(-fx0 / P); fx0 + i * P < W; i++) for (let j = Math.floor(-fy0 / P); fy0 + j * P < H; j++) {
      const X = Math.round(fx0 + i * P) + 0.5, Y = Math.round(fy0 + j * P) + 0.5;
      x.moveTo(X - 3, Y); x.lineTo(X + 4, Y); x.moveTo(X, Y - 3); x.lineTo(X, Y + 4);
    }
    x.stroke();
    // footprint
    const fw = FW * P, fl = FL * P;
    x.fillStyle = 'rgba(255, 176, 0, 0.06)';
    x.fillRect(fx0, fy0, fw, fl);
    x.setLineDash([6, 5]);
    x.strokeStyle = 'rgba(255, 176, 0, 0.55)';
    x.lineWidth = 1.5;
    x.strokeRect(Math.round(fx0) + 0.5, Math.round(fy0) + 0.5, Math.round(fw), Math.round(fl));
    x.setLineDash([]);
    // dimension lines (top + left)
    const label = (n: number) => `${n * METERS_PER_CELL} m`;
    x.font = '600 14px "Barlow Condensed", system-ui, sans-serif';
    x.fillStyle = 'rgba(255, 196, 64, 0.95)';
    x.strokeStyle = 'rgba(255, 196, 64, 0.7)';
    x.lineWidth = 1;
    // keep the dimension lines clear of the sprite (giants overhang their footprint)
    const dy = Math.max(14, fy0 - Math.max(16, g.half - (FL / 2) * P + 12));
    dimLine(x, fx0, dy, fx0 + fw, dy, label(FW), false);
    const dx = Math.max(14, fx0 - Math.max(16, g.half - (FW / 2) * P + 12));
    dimLine(x, dx, fy0, dx, fy0 + fl, label(FL), true);
    // FRONT: the hull faces up the bench; a chevron + label at the end of the top dimension line
    {
      const ax = fx0 + fw + 22, ay = dy;
      x.fillStyle = 'rgba(255, 176, 0, 0.85)';
      x.beginPath(); x.moveTo(ax, ay - 9); x.lineTo(ax + 8, ay + 3); x.lineTo(ax + 3, ay + 3); x.lineTo(ax + 3, ay + 9); x.lineTo(ax - 3, ay + 9); x.lineTo(ax - 3, ay + 3); x.lineTo(ax - 8, ay + 3); x.closePath(); x.fill();
      x.textBaseline = 'middle';
      x.fillText('FRONT', ax + 12, ay);
      x.textBaseline = 'alphabetic';
    }
    // range rings
    rings.forEach((o, i) => {
      const R = o.r * P;
      // measured from each weapon's own mount (melee: from the hull centre); several mounts -> rounded outline of all
      const pts = o.melee ? [] : o.mounts.map((m) => g.mounts[m]).filter(Boolean);
      const mx0 = pts.length ? Math.min(...pts.map((q) => q.x)) : g.cx, mx1 = pts.length ? Math.max(...pts.map((q) => q.x)) : g.cx;
      const my0 = pts.length ? Math.min(...pts.map((q) => q.y)) : g.cy, my1 = pts.length ? Math.max(...pts.map((q) => q.y)) : g.cy;
      const ring = (rad: number) => { x.roundRect(mx0 - rad, my0 - rad, mx1 - mx0 + 2 * rad, my1 - my0 + 2 * rad, rad); };
      const ccx = (mx0 + mx1) / 2, ccy = (my0 + my1) / 2;
      x.save();
      x.globalAlpha = 0.12;
      x.fillStyle = o.color;
      x.beginPath(); ring(R);
      if (o.min) ring(o.min * P);
      x.fill('evenodd');
      x.globalAlpha = 0.95;
      x.strokeStyle = o.color;
      x.lineWidth = 2;
      x.beginPath(); ring(R); x.stroke();
      if (o.min) { x.setLineDash([5, 5]); x.beginPath(); ring(o.min * P); x.stroke(); x.setLineDash([]); }
      // a dot on each mount the ring is measured from
      x.fillStyle = o.color;
      for (const q of pts) { x.beginPath(); x.arc(q.x, q.y, 3, 0, Math.PI * 2); x.fill(); }
      // label on the ring, staggered so stacked rings don't collide
      const a = -Math.PI / 2 + (i % 2 ? 0.42 : -0.42) * Math.ceil(i / 2);
      const lx = ccx + Math.cos(a) * (R + (mx1 - mx0) / 2), ly = ccy + Math.sin(a) * (R + (my1 - my0) / 2);
      const txt = o.label;
      x.font = '700 14px "Barlow Condensed", system-ui, sans-serif';
      const tw = Math.min(260, x.measureText(txt).width) + 12;
      const bx = Math.max(6, Math.min(W - tw - 6, lx - tw / 2)), by = Math.max(6, Math.min(H - 28, ly - 11));
      x.fillStyle = 'rgba(5, 7, 9, 0.9)';
      x.fillRect(bx, by, tw, 22);
      x.fillStyle = o.color;
      x.fillRect(bx, by, 4, 22);
      x.fillStyle = '#f1ece0';
      x.textBaseline = 'middle';
      x.fillText(txt, bx + 9, by + 11.5, tw - 12);
      x.restore();
    });
    if (rangesOn && !rings.length) {
      x.font = '700 16px "Barlow Condensed", system-ui, sans-serif';
      x.fillStyle = 'rgba(241, 236, 224, 0.8)';
      x.textAlign = 'center';
      x.fillText('No ranged parts mounted', W / 2, 60);
      x.textAlign = 'left';
    }
    // scale bar (bottom-left): one cell
    const bx = 18, by = H - 20;
    x.fillStyle = 'rgba(8, 14, 20, 0.75)';
    x.fillRect(bx - 8, by - 20, P + 60, 30);
    x.strokeStyle = '#e8e2d0';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(bx, by - 6); x.lineTo(bx, by); x.lineTo(bx + P, by); x.lineTo(bx + P, by - 6);
    x.stroke();
    x.fillStyle = '#e8e2d0';
    x.font = '700 13px "Barlow Condensed", system-ui, sans-serif';
    x.textBaseline = 'alphabetic';
    x.fillText(`${METERS_PER_CELL} m`, bx + P + 8, by + 1);
    x.font = '600 13px "Barlow Condensed", system-ui, sans-serif';
    x.fillStyle = 'rgba(232, 226, 208, 0.6)';
    x.fillText('1 CELL', bx, by - 9);
  }

  function dimLine(x: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, label: string, vertical: boolean) {
    x.beginPath();
    x.moveTo(x0, y0); x.lineTo(x1, y1);
    const t = 5;
    if (vertical) { x.moveTo(x0 - t, y0); x.lineTo(x0 + t, y0); x.moveTo(x1 - t, y1); x.lineTo(x1 + t, y1); }
    else { x.moveTo(x0, y0 - t); x.lineTo(x0, y0 + t); x.moveTo(x1, y1 - t); x.lineTo(x1, y1 + t); }
    x.stroke();
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const tw = x.measureText(label).width + 8;
    x.save();
    x.translate(mx, my);
    if (vertical) x.rotate(-Math.PI / 2);
    x.fillStyle = '#0a141c';
    x.fillRect(-tw / 2, -8, tw, 16);
    x.fillStyle = 'rgba(255, 196, 64, 0.95)';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(label, 0, 1);
    x.restore();
    x.textAlign = 'left';
  }

  // ---------------- animation ----------------
  function fit(c: HTMLCanvasElement): boolean {
    const r = c.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return false;
    return true; // drawUnitPreview sizes the backing store itself (one formula, no per-frame reallocation)
  }
  /** The bench geometry for the current draft/zoom/pan without drawing (null while the stage has no size). */
  function previewGeomNow(): Geom | null {
    if (stage3d) { stage3d.setDesign(draft); return stage3d.geom(); }
    if (preview.clientWidth < 2 || preview.clientHeight < 2) return null;
    try {
      return drawUnitPreview(preview, draft, { side: 0, angle: -Math.PI / 2, minExtent: viewExt, still: true, zoom, pan, measureOnly: true });
    } catch { return null; }
  }
  const drawnDesign = () => drawn?.d ?? null;
  let frame = 0;
  let raf = 0;
  /** the preview canvas's last real render: its geometry, design and size (a gesture CSS-scales it from there) */
  let drawn: { g: PreviewGeom; d: Design; w: number; h: number } | null = null;
  let lastPreview = 0, lastNow = 0, drewLast = false;
  /** frame time (ms) of frames that follow a full preview render: the real cost incl. raster, which JS timing misses */
  let drawCost = 16;
  const tick = (now: number) => {
    if (destroyed) return;
    const t = now / 1000;
    const dt = lastNow ? Math.min(250, now - lastNow) : 16;
    lastNow = now;
    if (drewLast) drawCost = drawCost * 0.7 + dt * 0.3;
    drewLast = false;
    try {
      if (stage3d) tick3d(now);
      else if (fit(preview)) {
        const want = rangesOn ? rangeExtent() : MIN_VIEW_CELLS;
        const extMoving = Math.abs(want - viewExt) > 1e-6;
        viewExt += (want - viewExt) * (Math.abs(want - viewExt) < 0.01 ? 1 : 0.18);
        const zooming = zoom !== zoomT;
        zoom += (zoomT - zoom) * (Math.abs(zoomT - zoom) < 0.002 ? 1 : 0.22);
        if (zoom === zoomT && now - lastZoomAt > 160) detailZoom = zoomT;
        const gesture = zooming || extMoving || !!panDrag || now - lastZoomAt < 160;
        // a big hull zoomed in costs ~10 full-canvas blits per render: where that can't keep up (CPU-rastered canvas,
        // hi-dpi), pan/zoom gestures CSS-scale the last render and only re-render every few frames' worth of time, and an
        // idle bench redraws at <= 10 fps (only rotors / glows animate); a fast machine redraws every frame
        const slow = drawCost > 24;
        const same = !!drawn && drawn.d === draft && drawn.w === preview.clientWidth && drawn.h === preview.clientHeight;
        const opts = { side: 0 as const, time: t, angle: -Math.PI / 2, minExtent: viewExt, still: true, zoom, pan, detailZoom };
        if (slow && gesture && same && now - lastPreview < Math.max(250, drawCost * 4)) {
          const g2 = drawUnitPreview(preview, draft, { ...opts, measureOnly: true });
          if (g2 && drawn) {
            const k = g2.px / drawn.g.px;
            preview.style.transform = `translate(${(g2.cx - k * drawn.g.cx).toFixed(2)}px, ${(g2.cy - k * drawn.g.cy).toFixed(2)}px) scale(${k.toFixed(4)})`;
            geom = g2;
            drawGrid(g2); placeSockets();
          }
        } else if (!same || (!slow && (gesture || now - lastPoke < 500)) || (slow && !gesture && preview.style.transform !== '')
          || now - lastPreview >= (slow ? Math.max(100, drawCost * 4) : 30)) {
          geom = drawUnitPreview(preview, draft, opts);
          preview.style.transform = '';
          lastPreview = now;
          drewLast = true;
          drawn = geom ? { g: geom, d: draft, w: preview.clientWidth, h: preview.clientHeight } : null;
          if (geom) { drawGrid(geom); placeSockets(); }
        }
      }
      frame++;
    } catch (err) {
      // a renderer hiccup must never kill the garage
      if (frame < 3) console.warn('preview render failed', err);
    }
    raf = requestAnimationFrame(tick);
  };

  /** range rings of the draft (recomputed only when the design changes) */
  let ringsOf3d: { d: Design; rings: StageRing[] } | null = null;
  function tick3d(now: number) {
    const s3 = stage3d!;
    s3.setDesign(draft);
    let rings: StageRing[] | null = null;
    if (rangesOn) {
      if (ringsOf3d?.d !== draft) ringsOf3d = { d: draft, rings: rangeRings() };
      rings = ringsOf3d.rings;
    }
    // the model stands at battle scale (bodyScale): a slightly tighter minimum keeps a light unit as big as the 2D art
    s3.minExtent = rings ? Math.max(MIN_VIEW_CELLS, ...rings.map((o) => o.r * 2.18 + 1)) : 1.55;
    s3.setRings(rings);
    s3.hold = stageHover || !!drag?.started;
    // light up the socket being dropped on, else the one under the pointer, else the one being fitted
    let hl: number | null = null, tone: HighlightTone = 'hover';
    if (drag?.started) {
      if (drag.hot !== null) { hl = drag.hot; tone = drag.hot !== drag.src.from && slotBlock(MODULE_BY_ID.get(drag.src.mod)!, drag.hot) ? 'bad' : 'hot'; }
    } else if (hoverSock !== null) hl = hoverSock;
    else if (activeSlot !== null) { hl = activeSlot; tone = 'active'; }
    s3.setHighlight(hl !== null && hl < chassis().mounts.length ? hl : null, tone);
    if (s3.frame(now)) {
      geom = s3.geom();
      placeSockets();
      placeRingLabels(s3);
    }
  }
  let ringLblKey = '';
  function placeRingLabels(s3: UnitStage3D) {
    const ls = rangesOn ? s3.ringLabels() : [];
    const key = ls.map((o) => o.label).join('|');
    if (key !== ringLblKey) {
      ringLblKey = key;
      ringLbls.replaceChildren(...ls.map((o) => h('span.g-ringlbl', { style: { '--rc': o.color } }, o.label)));
    }
    const W = ringLbls.clientWidth, H = ringLbls.clientHeight;
    // keep the labels on screen and off each other (stacked rings share a side)
    const boxes: { x0: number; x1: number; y: number }[] = [];
    ls.forEach((o, i) => {
      const n = ringLbls.children[i] as HTMLElement | undefined;
      if (!n) return;
      const hw = Math.min(W / 2, n.offsetWidth / 2 + 2);
      const x = Math.max(hw, Math.min(W - hw, o.x));
      let y = Math.max(14, Math.min(H - 14, o.y));
      for (let k = 0; k < 8 && boxes.some((b) => b.x0 < x + hw && b.x1 > x - hw && Math.abs(b.y - y) < 24); k++) y += 24;
      boxes.push({ x0: x - hw, x1: x + hw, y });
      n.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }

  /** Switch to the 3D stage when the renderer setting asks for it and WebGL works (else, or on failure, stay 2D). */
  function start3d() {
    const st = loadSettings();
    if (stageMode(st.renderer, webglAvailable()) !== '3d') return;
    import('../render3d/UnitStage3D.ts').then((m) => {
      if (destroyed || stage3d) return;
      try {
        const s3 = new m.UnitStage3D(preview3d, { shadows: st.shadows !== false, textures: st.unitTextures !== false });
        stage3d = s3;
        s3.onLost = () => fallback2d('WebGL context lost');
        stage.classList.add('is3d');
        s3.setDesign(draft);
        geom = s3.geom();
        lastSockKey = '';
        zoomLbl.textContent = '1×';
        placeSockets();
      } catch (e) { fallback2d(e); }
    }).catch((e) => fallback2d(e));
  }
  function fallback2d(why: unknown) {
    console.warn('3D unit stage unavailable, using the 2D blueprint', why);
    const s3 = stage3d;
    stage3d = null;
    try { s3?.dispose(); } catch { /* ignore */ }
    stage.classList.remove('is3d');
    ringLbls.replaceChildren(); ringLblKey = '';
    geom = null; drawn = null; lastSockKey = '';
    zoomLbl.textContent = `${Math.round(zoomT * 10) / 10}×`;
  }

  const typing = () => {
    const a = document.activeElement as HTMLElement | null;
    if (document.querySelector('.k-pop')) return true; // a kit dropdown is open: its type-ahead owns the keys
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.tagName === 'TEXTAREA' || a.getAttribute('role') === 'combobox');
  };
  const onKey = (e: KeyboardEvent) => {
    if (el.querySelector('.g-modal-back')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (dirty()) doSave();
      return;
    }
    if (e.key === 'Escape') {
      if (picker) { closePicker(); return; }
      if (drag?.started) { cancelDrag(); return; }
      if (activeSlot !== null) { activeSlot = null; update(); }
      return;
    }
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'v') { toggleRanges(); return; }
    if (e.key === '+' || e.key === '=') { setZoom(curZoom() * 1.4); return; }
    if (e.key === '-' || e.key === '_') { setZoom(curZoom() / 1.4); return; }
    if (e.key === '0') { resetView(); return; }
    const tk = TABS.find((x) => x.key.toLowerCase() === e.key.toLowerCase());
    if (tk) { setTab(tk.id); return; }
    const n = Number(e.key);
    if (n >= 1 && n <= chassis().mounts.length) { focusSlot(n - 1); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && activeSlot !== null && draft.mounts[activeSlot]) { e.preventDefault(); equip(activeSlot, null); }
  };
  const onUnload = (e: BeforeUnloadEvent) => { if (dirty()) e.preventDefault(); };
  // once a touch drag is live, stop the page from panning under the finger
  const onTouchMove = (e: TouchEvent) => { if (drag?.started) e.preventDefault(); };
  document.addEventListener('touchmove', onTouchMove, { passive: false });
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', onUnload);

  nameInput.value = draft.name;
  renderTools();
  update();
  raf = requestAnimationFrame(tick);
  start3d();

  return {
    el,
    destroy() {
      destroyed = true;
      cancelDrag();
      cancelAnimationFrame(raf);
      try { stage3d?.dispose(); } catch { /* ignore */ }
      stage3d = null;
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('beforeunload', onUnload);
    },
  };
};
