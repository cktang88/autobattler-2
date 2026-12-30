// Tug of war screens (shared/tug.ts): the setup page (pick a roster, then play the AI or another person online)
// and the live game (buy blocks from the roster and drop them on your half while the fight runs).
//
// Online games are lockstep: commands go to the server, which stamps each with a tick a little ahead; this screen
// long-polls the order log and simulates the same TugGame as the opponent up to the server's frontier.

import { h, type App, type Screen, type ScreenFn } from '../app.ts';
import { playMusic, sfx } from '../audio.ts';
import { allDesigns, activeDeck, stripStandard, isStandard } from '../collection.ts';
import {
  NetError, flushTugReports, reportTugGame, tugCommand, tugCreate, tugJoin, tugLeave, tugList, tugPoll, tugQuick, tugResult, type TugRoom,
} from '../net.ts';
import { makeView } from '../render/viewfactory.ts';
import type { BattleView } from '../render/view.ts';
import { applyViewSettings, loadSettings } from '../storage.ts';
import { openModal, paintWhenLaidOut, ringsOf, sizeLabel } from './match-ui.ts';
import { designInfo } from './deckstats.ts';
import { capBadges, renderDeckAnalysis } from './deckpanel.ts';
import * as kit from './kit.ts';
import { actionCamButton, liveLine, liveUnitAt, placeTipAt, tipFor, zoomButtons } from './fieldtools.ts';
import { createFpsMeter } from './fps.ts';
import { drawDropFrame, drawPartIcon } from '../render/field.ts';
import { TUG_STARTER_IDS } from '../../shared/starters.ts';
import { MODULE_BY_ID } from '../../shared/parts.ts';
import { weaponDps } from '../../shared/stats.ts';
import { aiDeck, type AiDifficulty } from '../../shared/ai.ts';
import { FIELD_H, FIELD_W, MAX_SPACING, STANDARD_FIELD, blockDims, fmtMeters, hasSpacing, normSpacing, setField } from '../../shared/grid.ts';
import { TICK_RATE } from '../../shared/sim/types.ts';
import { computeStats } from '../../shared/stats.ts';
import {
  TIER_COST, TIER_NAMES, TUG, advance, castleGunPrice, castleGuns, castlePos, blockCenters, dropError, dropZone, incomeCost, incomeRate,
  validateRoster, TugGame, type TugCommand, type TugOrder,
} from '../../shared/tug.ts';
import { TugAi } from '../../shared/tugai.ts';
import type { SimUnit } from '../../shared/sim/types.ts';
import type { Design, ModuleDef, Side, Size } from '../../shared/types.ts';

/** what the game screen plays: the AI locally, or an online room */
export type TugLaunch =
  | { kind: 'ai'; difficulty: AiDifficulty; roster: Design[] }
  | { kind: 'net'; room: TugRoom };

const KEY_ROSTER = 'ab2.tugRoster';
function loadRosterIds(): string[] | null {
  try { const v = JSON.parse(localStorage.getItem(KEY_ROSTER) ?? 'null'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : null; } catch { return null; }
}
function saveRosterIds(ids: string[]): void {
  try { localStorage.setItem(KEY_ROSTER, JSON.stringify(ids)); } catch { /* storage unavailable */ }
}
const shortName = (d: Design) => isStandard(d) ? stripStandard(d.name) : d.name;
const costOf = (d: Design) => { try { return computeStats(d).cost; } catch { return Infinity; } };
const sizeOf = (d: Design): Size => { try { return computeStats(d).size; } catch { return 5; } };

/** cheapest first: rosters and the in-game cards read left to right by price */
const byCost = (r: Design[]): Design[] => [...r].sort((a, b) => costOf(a) - costOf(b));

/** the saved tug roster, else the default one (topped up from the active deck if a starter is missing), both kept to
 *  legal designs that still exist, cheapest first */
export function tugRoster(): Design[] {
  const all = allDesigns();
  const byId = new Map(all.map((d) => [d.id, d] as const));
  const ids = loadRosterIds();
  const pick = (list: readonly string[]) => list.map((id) => byId.get(id)).filter((d): d is Design => !!d);
  const r = pick(ids ?? []).slice(0, TUG.rosterSize);
  if (r.length) return byCost(r);
  const def = pick(TUG_STARTER_IDS);
  for (const d of activeDeck()) if (def.length < TUG.rosterSize && !def.includes(d)) def.push(d);
  return byCost(def.slice(0, TUG.rosterSize));
}

// ---------------------------------------------------------------------------------------------------- setup

export const tugSetupScreen: ScreenFn<{ name: 'tug' }> = (app) => {
  playMusic('menu');
  void flushTugReports(); // vs-AI games that could not be reported earlier (offline)
  let roster = tugRoster();
  let busy = false;
  let waitingRoom: TugRoom | null = null;
  let abort: AbortController | null = null;
  let destroyed = false;

  const tally = h('span.tug-tally');
  const rosterHost = h('div.tug-roster');
  const statsHost = h('div.db-stats');
  const poolHost = h('div.tug-pool');
  const openHost = h('div.tug-open');
  const status = h('div.tug-status');
  const codeIn = h('input.tug-code', { placeholder: 'Join code', maxlength: '8', autocapitalize: 'characters', spellcheck: 'false' }) as HTMLInputElement;

  const fail = (e: unknown) => { sfx('error'); app.toast(e instanceof Error ? e.message : String(e), 'error'); };
  const rosterOk = (): boolean => {
    const errs = validateRoster(roster);
    if (errs.length) { app.toast(errs[0], 'error'); return false; }
    return true;
  };

  const card = (d: Design, inRoster: boolean): HTMLElement => {
    const cv = h('canvas.tug-thumb');
    paintWhenLaidOut([{ canvas: cv, design: d }]);
    const size = sizeOf(d);
    const info = designInfo(d);
    return h('button.tug-card', {
      class: inRoster ? 'on' : '',
      title: inRoster ? 'Remove from roster' : roster.length >= TUG.rosterSize ? `The roster is full (${TUG.rosterSize})` : 'Add to roster',
      onclick: () => {
        sfx('click');
        if (inRoster) roster = roster.filter((x) => x.id !== d.id);
        else if (roster.length < TUG.rosterSize) roster = byCost([...roster, d]);
        else { app.toast(`A roster holds at most ${TUG.rosterSize} designs`, 'error'); return; }
        saveRosterIds(roster.map((x) => x.id));
        renderRoster();
      },
    }, h('span.tug-card-badge', { 'aria-hidden': 'true' }, inRoster ? '✕' : '+'), cv,
      h('div.tug-card-name', null, shortName(d)),
      h('div.tug-card-meta', null, h('span.gold', null, `${costOf(d)}g`), ' · ', h('span', { class: size > TUG.startTier ? 'warn' : 'muted' }, sizeLabel(size))),
      info ? h('div.tug-card-caps', null,
        info.gnd > 0 ? h('span.db-chip.gnd', { title: 'Hits ground units' }, 'GND') : null,
        info.air > 0 ? h('span.db-chip.air', { title: 'Hits aircraft' }, 'AIR') : null,
        capBadges(info)) : null,
    );
  };

  const renderRoster = () => {
    tally.textContent = `${roster.length} / ${TUG.rosterSize}`;
    rosterHost.replaceChildren(
      ...roster.map((d) => card(d, true)),
      ...Array.from({ length: TUG.rosterSize - roster.length }, () => h('div.tug-card.empty', null, 'empty')),
    );
    const inR = new Set(roster.map((d) => d.id));
    poolHost.replaceChildren(...allDesigns().filter((d) => !inR.has(d.id)).map((d) => card(d, false)));
    renderDeckAnalysis(statsHost, roster, { slots: TUG.rosterSize, mode: 'tug', title: 'Roster analysis' });
  };

  const go = (launch: TugLaunch) => { if (!destroyed) app.go({ name: 'tugmatch', launch }); };

  /** hold a waiting room open until the opponent joins */
  const waitFor = async (room: TugRoom) => {
    waitingRoom = room;
    renderStatus();
    abort = new AbortController();
    while (!destroyed && waitingRoom === room) {
      try {
        const r = await tugPoll(room.id, -1, 500, abort.signal);
        if (r.status === 'countdown' || r.status === 'live') { waitingRoom = null; sfx('ready'); go({ kind: 'net', room: r }); return; }
        if (r.status === 'done') { waitingRoom = null; renderStatus(); return; }
      } catch (e) {
        if (destroyed || waitingRoom !== room) return;
        if (e instanceof NetError && e.status === 404) { waitingRoom = null; renderStatus(); app.toast('The game was closed', 'error'); return; }
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  };
  const cancelWait = () => {
    const r = waitingRoom;
    waitingRoom = null;
    abort?.abort();
    if (r) void tugLeave(r.id).catch(() => {});
    renderStatus();
  };

  const online = async (fn: () => Promise<TugRoom>) => {
    if (busy || waitingRoom || !rosterOk()) return;
    busy = true;
    renderStatus();
    try {
      const r = await fn();
      busy = false;
      // left the screen while the request was out: close the room we just opened so nobody joins a ghost
      if (destroyed) { if (r.status === 'waiting') void tugLeave(r.id).catch(() => {}); return; }
      if (r.status === 'waiting') void waitFor(r);
      else go({ kind: 'net', room: r });
    } catch (e) { busy = false; renderStatus(); fail(e); }
  };

  const renderStatus = () => {
    if (waitingRoom) {
      status.replaceChildren(h('div.tug-wait', null,
        h('div.spinner'),
        h('div.grow', null,
          h('b', null, 'Waiting for an opponent…'),
          waitingRoom.code ? h('div', null, 'Join code: ', h('b.tug-codeshow', null, waitingRoom.code), h('span.muted', null, ' — share it with a friend')) : null,
        ),
        h('button', { onclick: () => { sfx('click'); cancelWait(); } }, 'Cancel'),
      ));
    } else status.replaceChildren(busy ? h('div.muted', null, 'Connecting…') : '');
  };

  const refreshOpen = async () => {
    try {
      const { open } = await tugList();
      if (destroyed) return;
      openHost.replaceChildren(...(open.length ? open.map((o) => h('div.tug-openrow', null,
        h('span.grow', null, o.name),
        h('button', { onclick: () => { sfx('click'); void online(() => tugJoin(o.id, roster)); } }, 'Join'),
      )) : [h('div.muted', null, 'No open games right now. Find a match and wait for the next player to join.')]));
    } catch (e) {
      openHost.replaceChildren(h('div.muted', null, e instanceof Error ? e.message : 'Offline'));
    }
  };

  const vsAi = (difficulty: AiDifficulty) => () => {
    if (!rosterOk()) return;
    sfx('click');
    go({ kind: 'ai', difficulty, roster });
  };

  // ---- the play panel: TABS pick the opponent kind, CHOICES pick a difficulty, one ACTION starts the game ----
  const KEY_TAB = 'ab2.tugTab', KEY_DIFF = 'ab2.tugDiff';
  const recall = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
  const remember = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };
  let tab: 'ai' | 'online' = recall(KEY_TAB) === 'online' ? 'online' : 'ai';
  let diff: AiDifficulty = (['easy', 'normal', 'hard'] as const).find((d) => d === recall(KEY_DIFF)) ?? 'normal';
  const DIFFS: { v: AiDifficulty; name: string; desc: string }[] = [
    { v: 'easy', name: 'Easy', desc: 'Slow attacks and limited investment.' },
    { v: 'normal', name: 'Normal', desc: 'Upgrades hulls and counters attacks.' },
    { v: 'hard', name: 'Hard', desc: 'Rapid growth and fast counterattacks.' },
  ];
  const playPanel = h('section.panel.tug-play');
  const renderPlay = () => {
    const tabBtn = (t: typeof tab, label: string) => h('button.tab', {
      class: tab === t ? 'on' : null, role: 'tab', 'aria-selected': String(tab === t),
      onclick: () => { if (tab !== t) { sfx('click'); tab = t; remember(KEY_TAB, t); renderPlay(); } },
    }, label);
    const body = tab === 'ai'
      ? h('div', { role: 'tabpanel' },
        h('div.choice-label', null, 'Difficulty'),
        h('div.choices', { role: 'radiogroup', 'aria-label': 'Difficulty' }, ...DIFFS.map((d) => h('button.choice', {
          class: diff === d.v ? 'on' : null, role: 'radio', 'aria-checked': String(diff === d.v),
          onclick: () => { sfx('click'); diff = d.v; remember(KEY_DIFF, d.v); renderPlay(); },
        }, h('span.col', { style: { gap: '0' } }, h('span.ch-name', null, d.name), h('span.ch-desc', null, d.desc))))),
        h('button.big.primary.go', { onclick: vsAi(diff) }, `Start vs AI · ${DIFFS.find((d) => d.v === diff)!.name}`),
      )
      : h('div', { role: 'tabpanel' },
        h('button.big.primary.go', { onclick: () => { sfx('click'); void online(() => tugQuick(roster)); }, title: 'Join the oldest open game, or open one and wait for an opponent' }, 'Find a match'),
        h('button.go', { style: { marginTop: '8px' }, onclick: () => { sfx('click'); void online(() => tugCreate(roster, true)); }, title: 'Get a code to share with a friend' }, 'Create private game'),
        h('div.choice-label', { style: { marginTop: '16px' } }, 'Have a code from a friend?'),
        h('div.row', null, codeIn,
          h('button', { onclick: () => { sfx('click'); const c = codeIn.value.trim(); if (c) void online(() => tugJoin(c, roster)); } }, 'Join'),
        ),
        status,
        h('div.choice-label', { style: { marginTop: '16px' } }, 'Open games'),
        openHost,
      );
    playPanel.replaceChildren(h('div.tabbar', { role: 'tablist' }, tabBtn('ai', 'vs AI'), tabBtn('online', 'Multiplayer')), body);
  };
  renderPlay();

  const back = () => { sfx('click'); cancelWait(); app.go({ name: 'menu' }); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || document.querySelector('.modal-back,.k-pop')) return;
    e.preventDefault();
    back();
  };
  window.addEventListener('keydown', onKey);
  const el = h('div.screen.lobby.tug-setup', null,
    h('div.topbar', null,
      h('button.icon', { onclick: back, title: 'Back (Esc)' }, '‹ Back'),
      h('h2', null, 'Tug of War'),
      h('div.spacer'),
    ),
    h('div.screen-scroll.grow', null, h('div.page', null,
      h('header.tug-brief', null,
        h('h1', null, 'Destroy the enemy castle'),
        h('p', null, 'Spend gold on units, income or heavier hulls. Units fire immediately and advance after ', String(TUG.spawnFreeze), ' seconds.')),
      h('div.tug-cols', null,
        playPanel,
        h('section.panel.tug-rosterpanel', null,
          h('h3', null, 'Tug roster', tally),
          h('p.muted', null, 'Select a unit to remove it, then add a replacement below. Your Classic loadout stays unchanged.'),
          rosterHost,
          h('h4', { style: { marginTop: '12px' } }, 'Your designs'),
          poolHost,
        ),
        h('section.panel.tug-analysis', null, statsHost),
      ),
    )),
  );
  renderRoster();
  renderStatus();
  void refreshOpen();
  const timer = setInterval(() => { if (!waitingRoom) void refreshOpen(); }, 8000);
  return {
    el,
    destroy() {
      destroyed = true;
      window.removeEventListener('keydown', onKey);
      clearInterval(timer);
      if (waitingRoom) cancelWait();
    },
  };
};

// ---------------------------------------------------------------------------------------------------- the game

/** castle gun shop filters (kept while the page is open, so reopening the shop keeps them) */
type GunHit = 'all' | 'air' | 'ground' | 'aironly';
type GunSort = 'price' | 'dps' | 'air' | 'range' | 'name';
const gunFilter: { hit: GunHit; minReach: number; sort: GunSort; afford: boolean } = { hit: 'all', minReach: 0, sort: 'price', afford: false };

const MS_PER_TICK = 1000 / TICK_RATE;
/** roughly how long an online order takes to land (the server's lockstep lead) */
const TUG_LEAD_S = 0.8;

export const tugMatchScreen: ScreenFn<{ name: 'tugmatch'; launch: TugLaunch }> = (app, route): Screen => {
  playMusic('battle');
  const L = route.launch;
  const net = L.kind === 'net' ? L.room : null;
  const me: Side = net ? net.side : 0;
  const foe: Side = me === 0 ? 1 : 0;
  const seed = net ? net.seed : (Date.now() & 0x7fffffff) | 1;
  const rosters: [Design[], Design[]] = L.kind === 'net' ? L.room.rosters! : [L.roster, aiDeck(seed, L.difficulty)];
  const names: [string, string] = L.kind === 'net' ? [L.room.names[0] ?? '?', L.room.names[1] ?? '?'] : ['You', `AI (${L.difficulty})`];
  const g = new TugGame(seed, rosters);
  const ai = L.kind === 'ai' ? new TugAi(1, seed ^ 0x5bd1e995, L.difficulty) : null;
  // vs AI: every command applied (both sides, in order, with its tick) so the server can replay the game and learn
  // from its best designs (reportTugGame; online games are already logged by the server)
  const log: TugOrder[] = [];
  const applyLocal = (side: Side, cmd: TugCommand): void => { if (!g.apply(side, cmd)) log.push({ tick: g.tick, side, cmd }); };
  let reported = false;
  /** report a vs-AI game that ran long enough to say something (at its end, or when the player leaves) */
  const reportGame = (): void => {
    if (!ai || reported || g.time < 30) return;
    reported = true;
    void reportTugGame({ seed, rosters, orders: log, endTick: g.tick });
  };
  // handy for debugging in the console (like window.app)
  (window as unknown as { tugGame: TugGame }).tugGame = g;

  // ---- lockstep state (online) ----
  const orders: TugOrder[] = [];
  let nextOrder = 0;
  let frontier = -1;
  /** server tick estimate: the tick in the last poll answer and when it arrived */
  let clockTick = net ? net.tick : 0, clockAt = performance.now();
  let netDown = false;
  let destroyed = false;
  const abort = new AbortController();
  /** my commands sent but not yet applied: their gold is spoken for */
  let inFlight = 0;

  // ---- DOM ----
  const canvas = h('canvas.tug-canvas');
  const overlay = h('canvas.tug-overlay');
  const fieldwrap = h('div.tug-field', null, canvas, overlay);
  const hpBar = (side: Side) => {
    const fill = h('div.tug-hpfill');
    const txt = h('span.tug-hptxt');
    return { el: h('div.tug-hp', { class: side === me ? 'mine' : 'theirs' }, h('div.tug-hpname', null, names[side]), h('div.tug-hpbar', null, fill, txt)), fill, txt };
  };
  const hpMine = hpBar(me), hpFoe = hpBar(foe);
  const clockEl = h('div.tug-clock');
  const goldEl = h('div.tug-gold');
  const netEl = h('div.tug-net');
  const incomeBtn = h('button.tug-eco', { onclick: () => send({ t: 'income' }) });
  const tierBtn = h('button.tug-eco', { onclick: () => send({ t: 'tier' }) });
  const gunBtn = h('button.tug-eco.tug-gunbtn', { title: 'Buy a better gun for your castle (G)', onclick: () => openGunShop() });
  let speed = 1, paused = false;
  const speedBtns = ai ? h('div.row.tug-speed', null,
    ...([0, 1, 2, 4] as const).map((s) => h('button.small', {
      'data-s': String(s),
      onclick: () => { sfx('click'); if (s === 0) paused = !paused; else { speed = s; paused = false; } renderSpeed(); },
    }, s === 0 ? '❚❚' : `${s}×`)),
  ) : null;
  const renderSpeed = () => speedBtns?.querySelectorAll('button').forEach((b) => {
    const s = Number((b as HTMLElement).dataset.s);
    b.classList.toggle('on', s === 0 ? paused : !paused && speed === s);
    if (s === 0) {
      b.textContent = paused ? '▶︎' : '❚❚';
      b.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    }
  });
  const cardsEl = h('div.tug-cards');
  const hint = h('div.tug-hint');
  const el = h('div.screen.tug-match', null,
    h('div.tug-top', null,
      h('button.icon', { title: 'Surrender and leave', onclick: () => void quit() }, '‹'),
      hpMine.el, clockEl, hpFoe.el, netEl, speedBtns,
    ),
    fieldwrap,
    hint,
    h('div.tug-bottom', null,
      h('div.tug-econ', null, goldEl, incomeBtn, tierBtn, gunBtn),
      cardsEl,
    ),
  );

  const view: BattleView = makeView(canvas, me);
  applyViewSettings(view, loadSettings());
  view.controls.doubleClickZoom = false;
  // an endless battle has no end of round to clear the field: wrecks fade / sink away after a while
  view.wreckLife = TUG_WRECK_LIFE;
  // the same field controls as a match and the playground: wheel / pinch zoom, drag / WASD pan, right-drag (Ctrl /
  // Option + drag), two-finger twist or Q / E to turn the 3D view, +/- and F, and the zoom buttons
  view.controls.rotate = !!view.canRotate;
  fieldwrap.append(zoomButtons(view, null));
  let actionCam = false;

  // ---- roster cards ----
  let sel = -1, rot = false;
  function pickCard(index: number) {
    // A placement needs a stable view of our own end, even with the
    // automatic front-line camera disabled in settings.
    if (actionCam) {
      view.setDirector?.(false);
      view.frameDeploy(true);
      camUserAt = view.cam.userAt;
    }
    sel = sel === index ? -1 : index;
    renderCards();
  }
  /** squad spacing per roster design (mouse wheel / [ ] while its card is picked), kept between drops */
  const spacingOf = new Map<string, number>();
  const selSquad = (): boolean => sel >= 0 && hasSpacing(computeStats(cards[sel].d));
  /** the pointer is over our own deploy zone with the picked card's block on the field (else: no drop preview) */
  const hoverInZone = (): boolean => {
    if (sel < 0 || !hover) return false;
    const err = dropError(me, cards[sel].d, hover.x, hover.y, rot && computeStats(cards[sel].d).squad > 1, curSpacing());
    return err !== 'Only in your own deploy zone' && err !== 'Off the field';
  };
  const curSpacing = (): number => (sel >= 0 ? normSpacing(computeStats(cards[sel].d), spacingOf.get(cards[sel].d.id)) : 0);
  /** the buy command for the picked card dropped at (x, y), with its rotation and spacing */
  const buyCmd = (x: number, y: number): Extract<TugCommand, { t: 'buy' }> => {
    const sp = curSpacing();
    return { t: 'buy', designId: cards[sel].d.id, x, y, ...(rot ? { rot: true } : {}), ...(sp ? { spacing: sp } : {}) };
  };
  function stepSpacing(dir: number): boolean {
    if (!selSquad()) return false;
    const d = cards[sel].d, cur = curSpacing(), next = Math.max(0, Math.min(MAX_SPACING, cur + dir));
    if (next === cur) return true;
    spacingOf.set(d.id, next);
    sfx('click');
    renderWheelSign();
    return true;
  }
  // ---- long-press a card (touch): its full stat card as a bottom sheet, instead of the phone's own long-press ----
  let cardSheet: HTMLElement | null = null;
  let cardSheetOff: (() => void) | null = null;
  const hideCardSheet = () => { cardSheet?.remove(); cardSheet = null; cardSheetOff?.(); cardSheetOff = null; };
  const showCardSheet = (d: Design) => {
    hideCardSheet();
    const st = computeStats(d);
    const tip = tipFor(d, st, 1, 'Roster', true, normSpacing(st, undefined));
    tip.classList.add('sheet');
    tip.prepend(h('button.icon.small.ghost.close', { type: 'button', 'aria-label': 'Close', onclick: () => hideCardSheet() }, '✕'));
    // any touch outside closes it (armed after the long-press itself has ended)
    const off = (e: Event) => { if (!tip.contains(e.target as Node)) hideCardSheet(); };
    const t = window.setTimeout(() => document.addEventListener('pointerdown', off, true), 350);
    cardSheetOff = () => { clearTimeout(t); document.removeEventListener('pointerdown', off, true); };
    document.body.append(tip);
    cardSheet = tip;
  };
  function attachLongPress(b: HTMLElement, d: Design): void {
    let timer = 0, x0 = 0, y0 = 0;
    b.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      clearTimeout(timer);
      x0 = e.clientX; y0 = e.clientY;
      timer = window.setTimeout(() => { b.dataset.lp = '1'; navigator.vibrate?.(10); showCardSheet(d); }, 450);
    });
    // a finger that slides (scrolling the card row) isn't a long-press
    b.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clearTimeout(timer); });
    const end = () => { clearTimeout(timer); if (b.dataset.lp) setTimeout(() => delete b.dataset.lp, 400); };
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
    // the phone's own long-press menu / callout
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    // mouse: hovering the card shows its stat card above it
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showCardHover(b, d); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideCardHover(); });
  }
  // ---- hover a card (mouse): the same stat card, floating above the card row ----
  let cardHover: HTMLElement | null = null;
  const hideCardHover = () => { cardHover?.remove(); cardHover = null; };
  function showCardHover(b: HTMLElement, d: Design): void {
    hideCardHover();
    const st = computeStats(d);
    const tip = tipFor(d, st, 1, 'Roster', true, normSpacing(st, undefined));
    Object.assign(tip.style, { position: 'fixed', visibility: 'hidden', zIndex: '70' });
    document.body.append(tip);
    const r = b.getBoundingClientRect(), w = tip.offsetWidth, ht = tip.offsetHeight;
    const left = Math.max(4, Math.min(window.innerWidth - w - 4, r.left + r.width / 2 - w / 2));
    const top = r.top - ht - 8 >= 4 ? r.top - ht - 8 : Math.min(window.innerHeight - ht - 4, r.bottom + 8);
    Object.assign(tip.style, { left: `${left}px`, top: `${Math.max(4, top)}px`, visibility: '' });
    cardHover = tip;
  }

  const cards: { el: HTMLElement; d: Design; cost: HTMLElement; cd: HTMLElement }[] = [];
  /** online: designs bought but not yet in the game: when (performance.now ms) their cooldown runs out, and its length (s) */
  const localReady = new Map<string, { at: number; len: number }>();
  /** seconds until this design can be bought again */
  const cooldownLeft = (id: string): number => Math.max(g.cooldown(me, id) / TICK_RATE, ((localReady.get(id)?.at ?? 0) - performance.now()) / 1000);
  /** length (s) of this design's running cooldown */
  const cooldownLen = (id: string): number => Math.max((g.sides[me].cdLen[id] ?? 0) / TICK_RATE, localReady.get(id)?.len ?? 0);
  byCost(rosters[me]).forEach((d, i) => {
    const cv = h('canvas.tug-thumb');
    const cost = h('span.gold');
    const cd = h('span.tug-cd', { 'aria-hidden': 'true' });
    const st = computeStats(d);
    const info = designInfo(d);
    const hitsAir = !!info && info.air > 0, hitsGnd = !!info && info.gnd > 0;
    const c = h('button.tug-unit', {
      'aria-label': `${d.name} — ${st.cost}g, ${sizeLabel(st.size)}${st.squad > 1 ? `, squad of ${st.squad}` : ''}, ${hitsAir ? 'hits aircraft' : "can't hit aircraft"}  [${i + 1}]`,
      onclick: () => {
        if (c.dataset.lp) return; // the tap that ends a long-press opened the stat sheet: don't also pick the card
        sfx('click'); hideCardHover(); pickCard(i);
      },
    }, cv, cd, h('div.tug-unit-name', null, shortName(d)), h('div.tug-unit-meta', null, cost, st.squad > 1 ? h('span.muted', null, ` ×${st.squad}`) : null),
    // what it can shoot, readable at a glance on a phone: AIR is struck through when it can't hit aircraft
    h('div.tug-unit-caps', null,
      hitsGnd ? h('span.db-chip.gnd', { title: 'Hits ground units' }, 'GND') : null,
      h('span.db-chip', { class: hitsAir ? 'air' : 'none noair', title: hitsAir ? 'Hits aircraft' : "Can't hit aircraft" }, 'AIR')),
    h('kbd.tug-key', null, String(i + 1)));
    attachLongPress(c, d);
    cards.push({ el: c, d, cost, cd });
    cardsEl.append(c);
    paintWhenLaidOut([{ canvas: cv, design: d }]); // friendly colours, like our units on the field
  });

  /** gold I can still spend now (the server has my in-flight commands, the game hasn't applied them yet) */
  const pendingSpend = (): number => {
    let s = 0;
    for (let i = nextOrder; i < orders.length; i++) {
      const o = orders[i];
      if (o.side !== me) continue;
      const c = o.cmd;
      if (c.t === 'buy') { const d = g.design(me, c.designId); if (d) s += costOf(d); }
      else if (c.t === 'income') s += incomeCost(g.sides[me].incomeLvl);
      else if (c.t === 'tier') { const nt = g.nextTier(me); if (nt) s += TIER_COST[nt]; }
      else if (c.t === 'castleGun') { const m = MODULE_BY_ID.get(c.moduleId); if (m) s += castleGunPrice(m); }
    }
    return s + inFlight;
  };
  const spendable = () => g.sides[me].gold - pendingSpend();

  const renderCards = () => {
    const S = g.sides[me], gold = spendable();
    cards.forEach((c, i) => {
      const st = computeStats(c.d);
      const locked = st.size > S.tier;
      c.el.classList.toggle('sel', i === sel);
      c.el.classList.toggle('locked', locked);
      c.el.classList.toggle('poor', !locked && st.cost > gold);
      c.cost.textContent = locked ? `🔒 ${TIER_NAMES[st.size]}` : `${st.cost}g`;
      // cooldown: a dark wedge sweeping round the card, with the seconds left
      const left = locked ? 0 : cooldownLeft(c.d.id);
      c.el.classList.toggle('cooling', left > 0);
      c.cd.style.setProperty('--cd', String(left > 0 ? Math.min(1, left / Math.max(left, cooldownLen(c.d.id))) : 0));
      c.cd.textContent = left > 0 ? String(Math.ceil(left)) : '';
    });
    const gun = MODULE_BY_ID.get(S.castleGun);
    gunBtn.replaceChildren(h('span', null, 'Castle gun ▸'), h('small.muted', null, gun?.name ?? S.castleGun));
    goldEl.replaceChildren(h('b.gold', null, `${Math.floor(gold)}g`), h('span.muted', null, ` +${incomeRate(S.incomeLvl)}/s`));
    if (S.incomeLvl >= TUG.maxIncomeLevel) { incomeBtn.textContent = 'Income maxed'; incomeBtn.disabled = true; }
    else {
      const c = incomeCost(S.incomeLvl);
      incomeBtn.replaceChildren(h('span', null, `Invest +${TUG.incomeStep}/s`), h('small.gold', null, ` ${c}g`));
      incomeBtn.disabled = gold < c || g.done;
    }
    const nt = g.nextTier(me);
    if (nt === null) {
      // nothing bigger in the roster: no upgrade to sell
      tierBtn.textContent = S.tier >= TUG.maxTier ? 'All hulls unlocked' : 'No bigger hulls';
      tierBtn.title = S.tier >= TUG.maxTier ? '' : 'Your roster has no bigger designs to unlock';
      tierBtn.disabled = true;
    } else {
      const c = TIER_COST[nt];
      tierBtn.title = nt > S.tier + 1 ? `Your roster has no ${TIER_NAMES[(S.tier + 1) as Size]} designs, so this goes straight to ${TIER_NAMES[nt]} (U)` : `Unlock ${TIER_NAMES[nt]} hulls (U)`;
      tierBtn.replaceChildren(h('span', null, `Unlock ${TIER_NAMES[nt]}`), h('small.gold', null, ` ${c}g`));
      tierBtn.disabled = gold < c || g.done;
    }
  };

  // ---- castle gun shop: every weapon a castle can carry, cheapest first ----
  let shop: { close(): void } | null = null;
  function openGunShop(): void {
    if (g.done || shop) return;
    sfx('click');
    const rows: { b: HTMLButtonElement; m: ModuleDef; price: number; dps: number; air: number; range: number }[] = [];
    const cur = h('p');
    const r0 = h('p.bad.gunshop-err');
    const list = h('div.gunshop');
    const bar = h('div.gunshop-bar');
    const count = h('span.gunshop-count.muted');
    const guns = castleGuns();
    const maxReach = Math.ceil(Math.max(...guns.map((m) => m.range ?? 0)));
    for (const m of guns) {
      const price = castleGunPrice(m), dps = weaponDps(m), air = m.targetsAir ? dps * (m.airBonus ?? 1) : 0, range = m.range ?? 0;
      const icon = h('canvas.gunshop-icon', { width: '96', height: '96' }) as HTMLCanvasElement;
      try { drawPartIcon(icon, 'module', m.id, { backdrop: true }); } catch { /* icon is decoration */ }
      const tags = [
        m.splash ? `splash ${fmtMeters(m.splash)}` : '', m.pierce ? 'pierce' : '', m.chain ? `chain ×${m.chain}` : '',
        m.stun ? 'stun' : '', m.slow ? 'slow' : '', m.burn ? 'burn' : '', m.projectile === 'missile' ? 'homing' : '',
      ].filter(Boolean);
      const b = h('button.gunshop-card', {
        onclick: () => {
          const err = checkSpendable({ t: 'castleGun', moduleId: m.id });
          if (err) { sfx('error'); r0.textContent = err; return; }
          send({ t: 'castleGun', moduleId: m.id });
          close();
        },
      }, icon,
        h('span.gunshop-name', null, m.name),
        h('span.gunshop-hits', null,
          h('span.sc-chip', { class: m.targetsGround ? 'g' : 'off' }, 'GND'),
          h('span.sc-chip', { class: m.targetsAir ? 'a' : 'off' }, 'AIR')),
        h('span.gunshop-stats', null,
          h('b', null, fmtMeters(range)), m.minRange ? h('span.min', null, ` (min ${fmtMeters(m.minRange)})`) : null, ' · ',
          h('b', null, String(Math.round(dps))), ' dps',
          m.targetsAir && (m.airBonus ?? 1) > 1 ? h('span.air', null, ` · ${Math.round(air)} vs air`) : null),
        tags.length ? h('span.gunshop-tags', null, tags.join(' · ')) : null,
        h('span.gunshop-price.gold', null, `${price}g`), h('span.gunshop-need')) as HTMLButtonElement;
      rows.push({ b, m, price, dps, air, range });
    }
    const SORTS: Record<GunSort, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> = {
      price: (a, b) => a.price - b.price, dps: (a, b) => b.dps - a.dps, air: (a, b) => b.air - a.air,
      range: (a, b) => b.range - a.range, name: (a, b) => a.m.name.localeCompare(b.m.name),
    };
    const relist = () => {
      const f = gunFilter, gold = spendable();
      const shown = rows.filter((r) => {
        const m = r.m;
        if (f.hit === 'air' && !m.targetsAir) return false;
        if (f.hit === 'ground' && !m.targetsGround) return false;
        if (f.hit === 'aironly' && (!m.targetsAir || m.targetsGround)) return false;
        if (r.range < f.minReach) return false;
        if (f.afford && r.price > gold && m.id !== g.sides[me].castleGun) return false;
        return true;
      }).sort((a, b) => SORTS[f.sort](a, b) || a.price - b.price);
      list.replaceChildren(...shown.map((r) => r.b), ...(shown.length ? [] : [h('p.muted.gunshop-none', null, 'No gun matches these filters.')]));
      count.textContent = `${shown.length} of ${rows.length} guns`;
    };
    const renderBar = () => {
      const f = gunFilter;
      const set = (patch: Partial<typeof gunFilter>) => { Object.assign(gunFilter, patch); renderBar(); relist(); };
      bar.replaceChildren(
        kit.segmented<GunHit>({
          value: f.hit, label: 'What it hits', onChange: (v) => set({ hit: v }),
          options: [{ value: 'all', label: 'All' }, { value: 'air', label: 'Hits air' }, { value: 'ground', label: 'Hits ground' }, { value: 'aironly', label: 'Air only' }],
        }),
        h('label.gunshop-reach', null, h('span', null, 'Min reach'), kit.slider({
          value: f.minReach, min: 0, max: maxReach, step: 1, label: 'Minimum reach',
          format: (v) => (v ? `≥ ${fmtMeters(v)}` : 'any'), onInput: (v) => { gunFilter.minReach = v; relist(); },
        })),
        kit.select<GunSort>({
          value: f.sort, prefix: 'Sort', label: 'Sort by', onChange: (v) => set({ sort: v }),
          options: [{ value: 'price', label: 'Price' }, { value: 'dps', label: 'DPS' }, { value: 'air', label: 'DPS vs air' }, { value: 'range', label: 'Range' }, { value: 'name', label: 'Name' }],
        }),
        kit.toggle({ label: 'Affordable', on: f.afford, onChange: (v) => set({ afford: v }), title: 'Only guns you can buy now' }),
        count,
      );
    };
    const refresh = () => {
      const gold = spendable(), mine = g.sides[me].castleGun;
      cur.replaceChildren('Your castle has a ', h('b', null, MODULE_BY_ID.get(mine)?.name ?? mine), `. Buying a gun replaces it (the old one is not refunded). You have `, h('b.gold', null, `${Math.floor(gold)}g`), '.');
      for (const r of rows) {
        const on = r.m.id === mine;
        r.b.classList.toggle('on', on);
        r.b.classList.toggle('poor', !on && r.price > gold);
        r.b.disabled = on;
        r.b.title = on ? 'Equipped' : r.price > gold ? `Need ${Math.ceil(r.price - gold)}g more` : `Buy for ${r.price}g`;
        r.b.querySelector('.gunshop-need')!.textContent = !on && r.price > gold ? `need ${Math.ceil(r.price - gold)}g more` : '';
      }
      if (gunFilter.afford) relist();
    };
    renderBar();
    relist();
    refresh();
    const timer = window.setInterval(refresh, 300);
    const handle = openModal('Castle gun', h('div.gunshop-body', null, cur, r0, bar, list));
    const close = () => { window.clearInterval(timer); handle.close(); shop = null; };
    // the modal closes itself too (Close button, backdrop, Esc): stop refreshing then
    const obs = new MutationObserver(() => { if (!handle.el.isConnected) { window.clearInterval(timer); shop = null; obs.disconnect(); } });
    obs.observe(document.body, { childList: true });
    shop = { close };
  }

  // ---- commands ----
  function send(cmd: TugCommand): void {
    if (g.done) return;
    // check against what we can spend (gold spoken for by commands on their way doesn't count)
    const err = cmd.t === 'surrender' ? null : checkSpendable(cmd);
    if (err) { sfx('error'); flashHint(err); return; }
    sfx(cmd.t === 'buy' ? 'place' : 'click');
    if (cmd.t === 'buy') deployUntil = performance.now() + DEPLOY_HOLD * 1000;
    if (!net) { applyLocal(me, cmd); renderCards(); return; }
    const cost = cmd.t === 'buy' ? costOf(g.design(me, cmd.designId)!) : cmd.t === 'income' ? incomeCost(g.sides[me].incomeLvl)
      : cmd.t === 'tier' ? TIER_COST[g.nextTier(me) ?? 1] : cmd.t === 'castleGun' ? castleGunPrice(MODULE_BY_ID.get(cmd.moduleId)!) : 0;
    inFlight += cost;
    if (cmd.t === 'buy') {
      ghosts.push({ cmd, at: performance.now() });
      // the cooldown starts now on this screen (the game starts it when the order lands, ~1 s later); it lasts longer
      // the more blocks of this design are already on the field
      const len = g.nextCooldown(me, cmd.designId) + TUG_LEAD_S;
      localReady.set(cmd.designId, { at: performance.now() + len * 1000, len });
    }
    if (cmd.t !== 'buy') renderCards();
    tugCommand(net.id, cmd).then(() => { inFlight -= cost; }, (e) => { inFlight -= cost; flashHint(e instanceof Error ? e.message : 'Command failed'); });
  }
  function checkSpendable(cmd: TugCommand): string | null {
    if (cmd.t === 'buy') {
      const left = cooldownLeft(cmd.designId);
      if (left > 0) return `${g.design(me, cmd.designId)?.name ?? 'That design'} is ready again in ${Math.ceil(left)} s`;
    }
    const pend = pendingSpend();
    const S = g.sides[me];
    const saved = S.gold;
    S.gold -= pend;
    try { return g.check(me, cmd); } finally { S.gold = saved; }
  }

  let hintTimer = 0;
  const flashHint = (msg: string) => {
    hint.textContent = msg;
    hint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => { hintTimer = 0; hint.classList.remove('show'); }, 1600);
  };

  // drops sent to the server and not yet in the game (drawn as outlines)
  const ghosts: { cmd: Extract<TugCommand, { t: 'buy' }>; at: number }[] = [];

  // ---- pointer ----
  let hover: { x: number; y: number } | null = null;
  const local = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top }; };
  const toWorld = (e: PointerEvent) => { const { px, py } = local(e); try { return view.screenToWorld(px, py); } catch { return null; } };
  canvas.addEventListener('pointermove', (e) => {
    hover = toWorld(e);
    wheelPos = { x: e.clientX, y: e.clientY };
    renderWheelSign();
    // hovering a unit (mouse, not about to drop a card there): its weapon ranges are drawn round it (click for its card)
    if (e.pointerType !== 'mouse' || (sel >= 0 && hoverInZone()) || view.wasDrag || e.buttons) { ringId = -1; return; }
    const { px, py } = local(e);
    ringId = liveUnitAt(view, g.battle, px, py)?.id ?? -1;
  });
  canvas.addEventListener('pointerleave', () => { hover = null; wheelPos = null; renderWheelSign(); ringId = -1; });
  // a little sign by the cursor while a squad is about to be dropped: the wheel opens / closes its formation
  const wheelSign = h('div.tug-wheel', { 'aria-hidden': 'true' });
  fieldwrap.append(wheelSign);
  let wheelPos: { x: number; y: number } | null = null;
  function renderWheelSign(): void {
    const on = !!wheelPos && selSquad() && hoverInZone() && window.matchMedia('(hover: hover)').matches;
    wheelSign.classList.toggle('show', on);
    if (!on) return;
    const sp = curSpacing();
    wheelSign.replaceChildren(
      h('span.tug-wheel-ico', null, '🖱'),
      h('span', null, 'Shift + wheel: spacing'),
      h('b', null, sp ? fmtMeters(sp) : 'tight'),
      h('span.tug-wheel-dots', null, ...Array.from({ length: MAX_SPACING + 1 }, (_, i) => h('i', { class: i <= sp ? 'on' : '' }))));
    const fr = fieldwrap.getBoundingClientRect();
    wheelSign.style.left = `${wheelPos!.x - fr.left + 18}px`;
    wheelSign.style.top = `${wheelPos!.y - fr.top + 18}px`;
  }
  canvas.addEventListener('pointerup', (e) => {
    if (view.wasDrag || e.button > 0) return;
    if (sel < 0) {
      // no card picked: click a unit to pin its stats (live hp + damage), click empty ground to close
      const { px, py } = local(e);
      const u = liveUnitAt(view, g.battle, px, py);
      if (u) { showLiveTip(u, { x: e.clientX, y: e.clientY }); sfx('click'); } else hideTip();
      return;
    }
    const w = toWorld(e);
    if (!w) return;
    // a card is picked (it stays picked after a drop): a click outside our deploy zone that lands on a unit
    // inspects it instead of trying to drop there
    const d = cards[sel].d, err = dropError(me, d, w.x, w.y, rot && computeStats(d).squad > 1, curSpacing());
    if (err === 'Only in your own deploy zone' || err === 'Off the field') {
      const { px, py } = local(e);
      const u = liveUnitAt(view, g.battle, px, py);
      if (u) { showLiveTip(u, { x: e.clientX, y: e.clientY }); sfx('click'); return; }
    }
    send(buyCmd(w.x, w.y));
  });
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (sel >= 0 && !view.wasDrag) { sel = -1; renderCards(); } });
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const n = Number(e.key);
    if (n >= 1 && n <= cards.length) pickCard(n - 1);
    else if (e.key === 'Escape') { if (tipEl && sel < 0) hideTip(); sel = -1; renderCards(); }
    else if (e.key === 'r' || e.key === 'R') rot = !rot;
    else if ((e.key === '[' || e.key === ']') && !e.ctrlKey && !e.metaKey && !e.altKey) { if (stepSpacing(e.key === ']' ? 1 : -1)) e.preventDefault(); }
    else if (e.key === 'i' || e.key === 'I') send({ t: 'income' });
    else if (e.key === 'u' || e.key === 'U') send({ t: 'tier' });
    else if (e.key === 'g' || e.key === 'G') openGunShop();
    else if (e.key === ' ' && ai) { paused = !paused; renderSpeed(); e.preventDefault(); }
  };
  window.addEventListener('keydown', onKey);
  // while a squad card is picked Shift + wheel sets its spacing (captured before the camera's wheel zoom sees it);
  // the plain wheel keeps zooming the map
  let wheelAt = 0;
  const onWheel = (e: WheelEvent) => {
    if (!selSquad() || !e.shiftKey || e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    const dy = e.deltaY || e.deltaX, now = performance.now();
    if (!dy || now - wheelAt < 110) return; // one step per notch, not per trackpad tick
    wheelAt = now;
    stepSpacing(dy < 0 ? 1 : -1);
  };
  fieldwrap.addEventListener('wheel', onWheel, { capture: true, passive: false });
  const onResize = () => { try { view.resize(); } catch { /* */ } };
  window.addEventListener('resize', onResize);

  // ---- inspect: a clicked unit's stat card, pinned where it was clicked, its hp / damage kept live ----
  let tipEl: HTMLElement | null = null;
  let tipId = -1, tipT = 0;
  /** the picked card when the unit card was last checked (see the frame loop) */
  let tipSel = -1;
  // a press anywhere outside the card closes it; on the field itself the click decides (another unit opens its
  // card, empty ground closes it), so field presses are left to the canvas' pointerup
  const tipOutside = (e: PointerEvent) => {
    if (tipEl && !tipEl.contains(e.target as Node) && e.target !== canvas) hideTip();
  };
  function hideTip(): void {
    tipEl?.remove(); tipEl = null; tipId = -1;
    document.removeEventListener('pointerdown', tipOutside, true);
  }
  function showLiveTip(u: SimUnit, at: { x: number; y: number }): void {
    hideTip();
    const mine = u.side === me;
    tipEl = tipFor(u.design, u.stats, u.level, mine ? 'Yours' : 'Enemy', mine, normSpacing(u.stats, undefined), undefined, liveLine(g.battle, u));
    // pinned card: clickable, with a close button (on a phone it covers much of the field)
    tipEl.classList.add('pinned');
    tipEl.prepend(h('button.icon.small.ghost.close', { type: 'button', 'aria-label': 'Close', onclick: () => hideTip() }, '✕'));
    document.addEventListener('pointerdown', tipOutside, true);
    fieldwrap.append(tipEl);
    tipId = u.id;
    placeTipAt(tipEl, fieldwrap, at, { w: tipEl.offsetWidth, h: tipEl.offsetHeight });
  }
  /** the unit whose weapon ranges are drawn: the hovered one (else the one whose card is pinned) */
  let ringId = -1;
  /** its weapon / support rings on the ground (perspective-correct: each ring is traced through the camera) */
  const drawUnitRings = () => {
    const id = ringId >= 0 ? ringId : tipId;
    const u = id >= 0 ? g.battle.units.find((q) => q.id === id) : undefined;
    if (!u || !u.alive) return;
    const ring = (r: number) => {
      octx.beginPath();
      for (let a = 0; a <= 48; a++) {
        const p = w2s(u.x + Math.cos((a / 48) * Math.PI * 2) * r, u.y + Math.sin((a / 48) * Math.PI * 2) * r);
        if (a) octx.lineTo(p.x, p.y); else octx.moveTo(p.x, p.y);
      }
      octx.closePath();
    };
    const rings = ringsOf(u.design, u.stats).sort((a, b) => b.range - a.range);
    for (const rg of rings) {
      ring(rg.range);
      octx.globalAlpha = rg.kind === 'support' ? 0.05 : 0.09;
      octx.fillStyle = rg.color;
      octx.fill();
      octx.globalAlpha = 0.95;
      octx.strokeStyle = rg.color;
      octx.lineWidth = 2;
      octx.stroke();
      if (rg.minRange > 0) { ring(rg.minRange); octx.globalAlpha = 0.22; octx.fillStyle = '#000'; octx.fill(); }
      octx.globalAlpha = 1;
      // label at the ring's far side (toward the enemy)
      const fy = u.side === 0 ? -1 : 1, lp = w2s(u.x, u.y + fy * rg.range);
      octx.font = '600 12px Barlow, system-ui, sans-serif';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.lineWidth = 3;
      octx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      octx.strokeText(rg.label, lp.x, lp.y);
      octx.fillStyle = rg.color;
      octx.fillText(rg.label, lp.x, lp.y);
    }
  };
  function refreshTip(dt: number): void {
    if (!tipEl) return;
    tipT += dt;
    if (tipT < 0.2) return;
    tipT = 0;
    // wrecks are cleared from an endless battle after a while: the card goes with them
    const u = g.battle.units.find((q) => q.id === tipId);
    const old = tipEl.querySelector('.sc-live');
    if (!u) hideTip();
    else if (old) old.replaceWith(liveLine(g.battle, u));
  }

  // ---- overlay: drop zone, the block under the cursor, pending drops ----
  const octx = overlay.getContext('2d')!;
  /** the ground on screen this frame (world bbox of the screen corners, padded); a rectangle is clipped to it before
   *  being projected, so no corner lies behind the tilted 3D camera (those project to wild places: zone outlines
   *  flailing across the board while the camera zooms in) */
  let vis = [-1e9, -1e9, 1e9, 1e9];
  const updateVis = () => {
    try {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const c = [view.screenToWorld(0, 0), view.screenToWorld(w, 0), view.screenToWorld(0, h), view.screenToWorld(w, h)];
      if (c.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) { vis = [-1e9, -1e9, 1e9, 1e9]; return; }
      vis = [Math.min(...c.map((p) => p.x)) - 2, Math.min(...c.map((p) => p.y)) - 2, Math.max(...c.map((p) => p.x)) + 2, Math.max(...c.map((p) => p.y)) + 2];
    } catch { vis = [-1e9, -1e9, 1e9, 1e9]; }
  };
  /** world -> screen for the overlay, with the point first pulled onto the ground that's on screen (see vis) */
  const w2s = (x: number, y: number) => view.worldToScreen(Math.min(vis[2], Math.max(vis[0], x)), Math.min(vis[3], Math.max(vis[1], y)));
  const quad = (x0: number, y0: number, x1: number, y1: number) => {
    x0 = Math.max(x0, vis[0]); y0 = Math.max(y0, vis[1]); x1 = Math.min(x1, vis[2]); y1 = Math.min(y1, vis[3]);
    octx.beginPath();
    if (x0 >= x1 || y0 >= y1) return; // off screen: an empty path
    const p = [w2s(x0, y0), w2s(x1, y0), w2s(x1, y1), w2s(x0, y1)];
    octx.beginPath();
    octx.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < 4; i++) octx.lineTo(p[i].x, p[i].y);
    octx.closePath();
  };
  const drawBlock = (d: Design, x: number, y: number, r: boolean, ok: boolean, alpha: number, sp = 0) => {
    const st = computeStats(d);
    const spacing = normSpacing(st, sp), rotated = r && st.squad > 1;
    const { w, h } = blockDims(st, spacing, rotated);
    const col = Math.round(x - w / 2), row = Math.round(y - h / 2);
    if (col >= vis[2] || col + w <= vis[0] || row >= vis[3] || row + h <= vis[1]) return;
    // Keep the formation readable without repeating the heading or the
    // blocked symbol for every member. The frame matches dropError's bounds.
    octx.fillStyle = ok ? `rgba(78, 255, 214, ${0.19 * alpha})` : `rgba(255, 105, 85, ${0.18 * alpha})`;
    for (const c of blockCenters(me, d, x, y, rotated, spacing)) {
      quad(c.x - st.fw * 0.4, c.y - st.fh * 0.4, c.x + st.fw * 0.4, c.y + st.fh * 0.4);
      octx.fill();
    }
    drawDropFrame(octx, w2s, col, row, w, h, me, ok, alpha);
  };
  /** freshly dropped blocks: a ring that empties as their spawn freeze runs out, with the seconds left */
  const drawFrozen = () => {
    const freezeTicks = TUG.spawnFreeze * TICK_RATE;
    for (const sp of g.spawns) {
      let n = 0, cx = 0, cy = 0, ext = 0;
      for (const id of sp.ids) { const u = g.battle.units[id]; if (u.alive) { n++; cx += u.x; cy += u.y; } }
      if (!n) continue;
      cx /= n; cy /= n;
      for (const id of sp.ids) { const u = g.battle.units[id]; if (u.alive) ext = Math.max(ext, Math.hypot(u.x - cx, u.y - cy) + Math.max(u.stats.fw, u.stats.fh) / 2); }
      const c = w2s(cx, cy), e = w2s(cx + ext + 0.8, cy);
      const R = Math.max(10, Math.hypot(e.x - c.x, e.y - c.y));
      const left = Math.max(0, sp.until - g.tick) / freezeTicks;
      const col = sp.side === me ? '63, 182, 232' : '255, 106, 61';
      octx.lineWidth = 3;
      octx.strokeStyle = `rgba(${col}, 0.25)`;
      octx.beginPath(); octx.arc(c.x, c.y, R, 0, Math.PI * 2); octx.stroke();
      octx.strokeStyle = `rgba(${col}, 0.9)`;
      octx.beginPath(); octx.arc(c.x, c.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); octx.stroke();
      octx.font = '600 13px Barlow, system-ui, sans-serif';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.lineWidth = 3;
      octx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      const t = String(Math.ceil(Math.max(0, sp.until - g.tick) / TICK_RATE));
      octx.strokeText(t, c.x, c.y - R - 9);
      octx.fillStyle = `rgb(${col})`;
      octx.fillText(t, c.x, c.y - R - 9);
    }
  };
  const drawOverlay = () => {
    const r = overlay.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (overlay.width !== W || overlay.height !== H) { overlay.width = W; overlay.height = H; }
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, W, H);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (g.done || actionCam) return;
    updateVis();
    drawFrozen();
    drawUnitRings();
    // our deploy zone: a faint outline always (so it's learnt), lit up with the castle's no-drop circle while a
    // card is picked
    {
      const z = dropZone(me), on = sel >= 0;
      quad(z.x0 + 0.15, z.y0 + 0.15, z.x1 - 0.15, z.y1 - 0.15);
      octx.fillStyle = `rgba(63, 182, 232, ${on ? 0.14 : 0.03})`;
      octx.fill();
      octx.setLineDash(on ? [] : [6, 6]);
      octx.strokeStyle = `rgba(63, 182, 232, ${on ? 0.95 : 0.35})`;
      octx.lineWidth = on ? 2.5 : 1.5;
      octx.stroke();
      octx.setLineDash([]);
      if (on) {
        // label on the zone's front edge
        const front = me === 0 ? z.y0 : z.y1, lp = w2s((z.x0 + z.x1) / 2, front + (me === 0 ? 1.2 : -1.2));
        octx.font = '700 13px Barlow, system-ui, sans-serif';
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.lineWidth = 3;
        octx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
        octx.strokeText('DEPLOY ZONE', lp.x, lp.y);
        octx.fillStyle = 'rgb(120, 210, 245)';
        octx.fillText('DEPLOY ZONE', lp.x, lp.y);
        // the castle itself: no drops on it
        const c = castlePos(me), R = 3.5 + 0.4, pts: { x: number; y: number }[] = [];
        for (let a = 0; a <= 32; a++) pts.push(w2s(c.x + Math.cos((a / 32) * Math.PI * 2) * R, c.y + Math.sin((a / 32) * Math.PI * 2) * R));
        octx.beginPath();
        pts.forEach((p, i) => (i ? octx.lineTo(p.x, p.y) : octx.moveTo(p.x, p.y)));
        octx.closePath();
        octx.fillStyle = 'rgba(240, 80, 70, 0.12)';
        octx.fill();
        octx.setLineDash([5, 5]);
        octx.strokeStyle = 'rgba(255, 110, 90, 0.8)';
        octx.lineWidth = 1.5;
        octx.stroke();
        octx.setLineDash([]);
      }
    }
    if (sel >= 0) {
      if (hover && hoverInZone()) {
        const d = cards[sel].d;
        const ok = !checkSpendable(buyCmd(hover.x, hover.y));
        drawBlock(d, hover.x, hover.y, rot, ok, 1, curSpacing());
      }
    }
    const now = performance.now();
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const gh = ghosts[i];
      if (now - gh.at > TUG_GHOST_MS) { ghosts.splice(i, 1); continue; }
      const d = g.design(me, gh.cmd.designId);
      if (d) drawBlock(d, gh.cmd.x, gh.cmd.y, !!gh.cmd.rot, true, 0.5 + 0.3 * Math.sin(now / 90), gh.cmd.spacing ?? 0);
    }
  };

  // ---- HUD ----
  const renderHud = () => {
    for (const [bar, s] of [[hpMine, me], [hpFoe, foe]] as const) {
      const hp = g.castleHp(s);
      bar.fill.style.width = `${(100 * hp) / TUG.castleHp}%`;
      bar.txt.textContent = `${Math.ceil(hp).toLocaleString()} · ${g.aliveCount(s)} units`;
    }
    const t = Math.floor(g.time);
    clockEl.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    clockEl.classList.toggle('overtime', g.overtime);
    clockEl.title = g.overtime ? `Overtime: both castles crumble by ${TUG.overtimeDecay} hp/s` : `Overtime starts at ${TUG.overtimeAt / 60}:00`;
    netEl.textContent = net && netDown ? 'reconnecting…' : '';
    // the placement hint stays up while a card is picked (a refusal flashes over it for a moment)
    if (sel >= 0 && !hintTimer) {
      const d = cards[sel].d;
      hint.textContent = window.matchMedia('(hover: none)').matches ? `Tap your zone to place ${shortName(d)}`
        : `Place ${shortName(d)} in your zone${computeStats(d).squad > 1 ? ' · [ ] spacing · R to rotate' : ''} · Esc to cancel`;
      hint.classList.add('show');
    } else if (sel < 0 && !hintTimer) hint.classList.remove('show');
    // picking a card to drop closes an inspected unit's card (once: a unit clicked while a card stays picked keeps it)
    if (sel !== tipSel) { if (sel >= 0 && tipEl) hideTip(); tipSel = sel; }
    renderWheelSign();
    renderCards();
  };

  // ---- online: poll the order log ----
  const pollLoop = async () => {
    if (!net) return;
    if (net.orders.length) { orders.push(...net.orders); }
    frontier = net.frontier;
    while (!destroyed) {
      try {
        const sentAt = performance.now();
        const r = await tugPoll(net.id, orders.length, 500, abort.signal);
        if (destroyed) return;
        netDown = false;
        // only the orders we don't have yet (the reply starts at the index we asked from)
        const have = orders.length;
        const start = r.total - r.orders.length;
        for (let i = Math.max(0, have - start); i < r.orders.length; i++) orders.push(r.orders[i]);
        frontier = Math.max(frontier, r.frontier);
        const recv = performance.now();
        // half the round trip after the server's reading: its clock now
        clockTick = r.tick + (recv - sentAt) / 2 / MS_PER_TICK;
        clockAt = recv;
        if (r.status === 'done' && r.winner !== null && !g.done && orders.length === r.total && g.tick >= frontier) {
          // the other side saw the end (or we were away too long): nothing more will come
          finishedByServer = r.winner;
        }
      } catch (e) {
        if (destroyed) return;
        netDown = true;
        if (e instanceof NetError && e.status === 404) { endNote = 'The game is gone from the server.'; finishedByServer = -1; return; }
        await new Promise((res) => setTimeout(res, 800));
      }
    }
  };
  let finishedByServer: Side | -1 | null = null;
  let endNote = '';
  void pollLoop();

  // ---- main loop ----
  let raf = 0, last = performance.now(), acc = 0, hudT = 0, ended = false;
  view.fit(true);
  const fps = createFpsMeter(fieldwrap);
  // ---- auto camera (phone and desktop): the view shows only part of the long field, so the view follows the fighting by itself; picking a
  // card swings it to our deploy zone, and a while after the last drop it goes back to the fight; now and then it
  // glances at the enemy's deploy zone when they drop new units. The player's own pan / zoom pauses it for a few
  // seconds. (Settings > Auto battle camera turns it off.)
  // Comfort (motion sickness): the framing moves on a critically damped spring (starts from rest, eases out, never
  // overshoots), with capped pan / zoom speeds, and a dead zone: it only re-aims when the fight drifts well off centre
  // or needs a clearly different zoom, so it doesn't sway with every unit's step. Zoom runs in log space, slower than pan.
  let adaptive = loadSettings().autoCam !== false;
  /** seconds the view stays on the deploy zone after a drop before it heads back to the fight (the card may stay
   *  picked: picking a card again, or another one, brings it back) */
  const DEPLOY_HOLD = 2;
  /** ms after the player's last pan / zoom before the camera takes over again */
  const USER_PAUSE = 4000;
  /** enemy deploy glance: how long it lasts, and the least time between two (ms) */
  const PEEK_MS = 2200, PEEK_GAP = 20000;
  /** spring times (s) and speed caps: pan in view-heights per second, zoom in e-folds per second */
  // desktop (a big screen, a mouse): framed wider and moving less, slower and later than on a phone; the same motion
  // fills more of the eye on a big screen
  const DESKTOP = window.matchMedia('(hover: hover) and (pointer: fine)').matches && window.innerWidth > 900;
  const PAN_T = DESKTOP ? 1.4 : 0.9, ZOOM_T = DESKTOP ? 1.9 : 1.3, PAN_MAX = DESKTOP ? 0.3 : 0.55, ZOOM_MAX = DESKTOP ? 0.28 : 0.45;
  /** dead zone: share of the view's half-size the fight's centre may drift before the camera re-aims */
  const DEAD = DESKTOP ? 0.55 : 0.4;
  /** the swing to our deploy zone when a card is picked: quicker (the player is waiting to drop) */
  const DEPLOY_PAN_T = 0.35, DEPLOY_PAN_MAX = 2.2;
  /** tightest framing: cells across the field and along it (the field is 48 x 115) */
  const MIN_HW = DESKTOP ? 16 : 11, MIN_HH = DESKTOP ? 23 : 14;
  let camSel = -1;
  /** performance.now() until which the camera holds our deploy zone (Infinity while a card is picked and not dropped yet) */
  let deployUntil = 0;
  /** the camera move of the opening framing doesn't count as the player's */
  let camUserAt = Infinity;
  /** enemy deploy glance: until when, and when the last one started */
  let peekUntil = 0, peekAt = -Infinity;
  const seenFoe = new Set<number>();
  /** framing state [centre x, centre y, ln half-width, ln half-height] (world cells), its velocities, the aim it eases to */
  let cam: number[] | null = null;
  const camV = [0, 0, 0, 0];
  let aim: number[] | null = null;
  /** Unity's SmoothDamp (Game Programming Gems 4): a critically damped spring with a speed cap */
  const smoothDamp = (cur: number, target: number, i: number, smoothTime: number, maxSpeed: number, dt: number): number => {
    const omega = 2 / smoothTime, x = omega * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const maxChange = maxSpeed * smoothTime;
    const change = Math.max(-maxChange, Math.min(maxChange, cur - target)), to = cur - change;
    const temp = (camV[i] + omega * change) * dt;
    camV[i] = (camV[i] - omega * temp) * ex;
    let out = to + (change + temp) * ex;
    if ((target - cur > 0) === (out > target)) { out = target; camV[i] = 0; }
    return out;
  };
  /** long-range artillery (cells; 22 = 110 m): it fights from far behind the line, so it isn't framed with the
   *  frontline; when it fires, the camera only nudges toward it for a moment (ARTY_NUDGE) */
  const ARTY_RANGE = 22;
  /** arty glance: how long it holds (ms), the least time between two (ms), how far toward the guns (fraction of the gap,
   *  at most this share of the view's half-height) */
  const ARTY_HOLD = 1600, ARTY_GAP = 9000, ARTY_SHARE = 0.35, ARTY_MAX = 0.5;
  let artyUntil = 0, artyAt = -Infinity, artyX = 0, artyY = 0, artyOn = false;
  /** the frontline in combat (a gun on a target; artillery left out), else everyone out; its bulk, stragglers trimmed */
  const fightBox = (): [number, number, number, number] => {
    const castles = new Set<number>(g.castles);
    const xs: number[] = [], ys: number[] = [], ax: number[] = [], ay: number[] = [], rx: number[] = [], ry: number[] = [];
    for (const u of g.battle.units) {
      if (!u.alive || castles.has(u.id)) continue;
      if (u.stats.range >= ARTY_RANGE) { rx.push(u.x); ry.push(u.y); continue; }
      ax.push(u.x); ay.push(u.y);
      if (u.mounts.some((m) => m.target >= 0)) { xs.push(u.x); ys.push(u.y); }
    }
    // only artillery out: frame it after all
    if (!ax.length) { ax.push(...rx); ay.push(...ry); }
    const px = xs.length >= 2 ? xs : ax, py = xs.length >= 2 ? ys : ay;
    // nobody out yet: the middle of the field
    if (!px.length) return [FIELD_W / 2, FIELD_H / 2, FIELD_W / 2, FIELD_H / 2];
    px.sort((a, b) => a - b); py.sort((a, b) => a - b);
    // the bulk: with 6+, the outer 12% each way (a lone runner, a jet looping wide) is left out
    const cut = px.length >= 6 ? Math.floor(px.length * 0.12) : 0, hi = px.length - 1 - cut;
    const b: [number, number, number, number] = [px[cut], py[cut], px[hi], py[hi]];
    // the enemy closest to our castle is always in it, however far ahead of the rest
    const l = leadFoe();
    if (l) { b[0] = Math.min(b[0], l.x); b[1] = Math.min(b[1], l.y); b[2] = Math.max(b[2], l.x); b[3] = Math.max(b[3], l.y); }
    return b;
  };
  /** cells: the leading enemy and our nearest unit (or castle) this close = in contact; how far ahead of an enemy that
   *  is still far from anything of ours the view looks */
  const CONTACT = 14, LOOK = 30;
  /** the fight, ready for what's coming: until the leading enemy meets our line, frame it together with where it is
   *  heading (our nearest unit, else our castle; at most LOOK cells ahead), so it sits in the far part of the view
   *  with room in front instead of being chased along the screen's edge */
  /** our castle's hp a moment ago, and until when it counts as under fire (ms) */
  let castleHp = -1, castleHitUntil = 0;
  const approachBox = (): [number, number, number, number] => {
    const b = fightBox(), l = leadFoe();
    // our castle under fire (from guns that may be out of frame): it joins the shot for a few seconds
    const cu = g.battle.units.find((u) => g.castles.includes(u.id) && u.side === me);
    if (cu) {
      const now = performance.now();
      if (castleHp >= 0 && !g.overtime && cu.hp < castleHp - 0.5) castleHitUntil = now + 3000; // (overtime decay isn't fire)
      castleHp = cu.hp;
      if (now < castleHitUntil) { b[0] = Math.min(b[0], cu.x); b[1] = Math.min(b[1], cu.y); b[2] = Math.max(b[2], cu.x); b[3] = Math.max(b[3], cu.y); }
    }
    if (!l) return b;
    const castles = g.castles;
    let m: { x: number; y: number } = castlePos(me), md = Math.hypot(l.x - m.x, l.y - m.y);
    for (const u of g.battle.units) {
      if (!u.alive || u.side !== me || castles.includes(u.id)) continue;
      const d = Math.hypot(u.x - l.x, u.y - l.y);
      if (d < md) { md = d; m = u; }
    }
    if (md <= CONTACT) return b;
    // where it's heading, no further than LOOK cells ahead
    const k = Math.min(1, LOOK / md), tx = l.x + (m.x - l.x) * k, ty = l.y + (m.y - l.y) * k;
    return [Math.min(b[0], tx), Math.min(b[1], ty), Math.max(b[2], tx), Math.max(b[3], ty)];
  };
  /** the (visible) enemy unit closest to our castle: the threat, always kept in frame */
  const leadFoe = (): { x: number; y: number } | null => {
    const c = castlePos(me), castles = g.castles;
    let best: { x: number; y: number } | null = null, bd = Infinity;
    for (const u of g.battle.units) {
      if (!u.alive || u.side !== foe || castles.includes(u.id) || (u as { cloaked?: boolean }).cloaked) continue;
      const d = Math.hypot(u.x - c.x, u.y - c.y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  };
  /** framing [cx, cy, ln hw, ln hh] around a world box, padded, never tighter than MIN_HW x MIN_HH, kept on the field */
  const framing = (b: [number, number, number, number], padX: number, padY: number): number[] => {
    const hw = Math.min(FIELD_W / 2 + 3, Math.max(MIN_HW, (b[2] - b[0]) / 2 + padX));
    const hh = Math.min(FIELD_H / 2 + 3, Math.max(MIN_HH, (b[3] - b[1]) / 2 + padY));
    const cx = Math.min(Math.max((b[0] + b[2]) / 2, hw - 3), FIELD_W + 3 - hw);
    const cy = Math.min(Math.max((b[1] + b[3]) / 2, hh - 3), FIELD_H + 3 - hh);
    return [cx, cy, Math.log(hw), Math.log(hh)];
  };
  /** cells of our deploy zone that must come into view when deploying (the zone is 28 deep) */
  const DEPLOY_BAND = 9;
  /** where the new enemy units were dropped (world cells) */
  let peekBox: [number, number, number, number] = [0, 0, 0, 0];
  /** the least move of framing `f` (same zoom) that brings box `b` into view, `REVEAL_M` cells inside the edge; a
   *  box wider / taller than the view on an axis only has to overlap it there */
  const REVEAL_M = 3;
  const reveal = (f: number[], b: [number, number, number, number]): number[] => {
    const hw = Math.exp(f[2]), hh = Math.exp(f[3]), m = REVEAL_M;
    const axis = (c: number, h: number, lo: number, hi: number): number => {
      if (hi - lo > 2 * (h - m)) return Math.min(Math.max(c, lo - h + m), hi + h - m); // too big: overlap is enough
      if (lo < c - h + m) return lo + h - m;
      if (hi > c + h - m) return hi - h + m;
      return c;
    };
    // kept on the field, like framing()
    const cx = Math.min(Math.max(axis(f[0], hw, b[0], b[2]), hw - 3), FIELD_W + 3 - hw);
    const cy = Math.min(Math.max(axis(f[1], hh, b[1], b[3]), hh - 3), FIELD_H + 3 - hh);
    return [cx, cy, f[2], f[3]];
  };
  const adaptiveBtn = h('button.small', {
    type: 'button', title: 'Follow the front line and return to your zone when deploying',
    'aria-pressed': String(adaptive),
    onclick: () => {
      adaptive = true;
      camUserAt = view.cam.userAt;
      if (actionCam) view.setDirector?.(false);
      adaptiveBtn.setAttribute('aria-pressed', 'true');
      view.fit();
    },
  }, 'Adaptive');
  const film = actionCamButton(view, on => {
    actionCam = on;
    adaptiveBtn.setAttribute('aria-pressed', String(adaptive && !on));
    if (!on) return;
    camUserAt = view.cam.userAt;
    // Clear a pending drop and stale camera destinations. On release the
    // tactical camera can resume from the new view without a queued peek.
    sel = camSel = -1;
    deployUntil = peekUntil = artyUntil = 0;
    artyOn = false;
    cam = aim = null;
    hover = null;
    ringId = -1;
    hideTip();
    renderCards();
  });
  film.append('Action Cam');
  fieldwrap.append(h('div.tug-cameras', { role: 'group', 'aria-label': 'Battle camera' }, adaptiveBtn, film));

  const updateCam = (now: number, dt: number) => {
    if (!adaptive || actionCam) return;
    if (sel !== camSel) { deployUntil = sel >= 0 ? Infinity : Math.min(deployUntil, now + 600); camSel = sel; }
    // new enemy units: glance at their deploy zone (not while we're deploying, and not too often)
    const nb = [Infinity, Infinity, -Infinity, -Infinity];
    for (const u of g.battle.units) {
      if (u.side !== foe || seenFoe.has(u.id)) continue;
      seenFoe.add(u.id);
      if (g.castles.includes(u.id)) continue;
      nb[0] = Math.min(nb[0], u.x); nb[1] = Math.min(nb[1], u.y); nb[2] = Math.max(nb[2], u.x); nb[3] = Math.max(nb[3], u.y);
    }
    if (nb[0] <= nb[2] && now >= deployUntil && now - peekAt > PEEK_GAP && cam) {
      peekAt = now; peekUntil = now + PEEK_MS;
      peekBox = [nb[0] - 3, nb[1] - 3, nb[2] + 3, nb[3] + 3];
    }
    if (view.cam.userAt > camUserAt && now - view.cam.userAt < USER_PAUSE) { cam = null; return; }
    let want: number[], commit: boolean;
    if (now < deployUntil) {
      // our deploy zone: just the strip of it nearest the view, brought in at the screen's edge
      const z = dropZone(me), ref = aim ?? cam;
      const near = ref ? Math.abs(z.y0 - ref[1]) < Math.abs(z.y1 - ref[1]) : true;
      const band: [number, number, number, number] = near ? [z.x0, z.y0, z.x1, Math.min(z.y1, z.y0 + DEPLOY_BAND)] : [z.x0, Math.max(z.y0, z.y1 - DEPLOY_BAND), z.x1, z.y1];
      const l = leadFoe(), base = ref && l ? reveal(ref, [l.x - 2, l.y - 2, l.x + 2, l.y + 2]) : ref;
      want = base ? reveal(base, band) : framing([z.x0, z.y0, z.x1, z.y1], 2, 4); commit = true;
    } else if (now < peekUntil) {
      // the new enemy units, brought in at the screen's edge
      const ref = aim ?? cam;
      const l = leadFoe(), base = ref && l ? reveal(ref, [l.x - 2, l.y - 2, l.x + 2, l.y + 2]) : ref;
      want = base ? reveal(base, peekBox) : framing(peekBox, 2, 4); commit = true;
    } else {
      want = DESKTOP ? framing(approachBox(), 6, 8) : framing(approachBox(), 4, 5);
      // artillery firing (a muzzle flash on a gun with a target): a short nudge toward the guns, then back
      if (now >= artyUntil && now - artyAt > ARTY_GAP) {
        let n = 0, sx = 0, sy = 0;
        for (const u of g.battle.units) {
          if (!u.alive || u.stats.range < ARTY_RANGE || g.castles.includes(u.id)) continue;
          if (u.mounts.some((m) => m.target >= 0 && m.flash > 0.5)) { n++; sx += u.x; sy += u.y; }
        }
        if (n) { artyAt = now; artyUntil = now + ARTY_HOLD; artyX = sx / n; artyY = sy / n; }
      }
      if (now < artyUntil) {
        const lim = Math.exp(want[3]) * ARTY_MAX, limX = Math.exp(want[2]) * ARTY_MAX;
        want = [...want];
        want[0] += Math.max(-limX, Math.min(limX, (artyX - want[0]) * ARTY_SHARE));
        want[1] += Math.max(-lim, Math.min(lim, (artyY - want[1]) * ARTY_SHARE));
        const l = leadFoe();
        if (l) want = reveal(want, [l.x - 2, l.y - 2, l.x + 2, l.y + 2]); // never at the cost of the leading enemy
        aim = want; // the nudge itself skips the dead zone
        artyOn = true;
      }
      // dead zone: keep the current aim while the fight's centre stays in the middle 40% of it and the zoom it needs
      // is within ~30%; zooming OUT to keep the fight in view is never held back
      // the nudge just ended: straight back to the frontline
      commit = !aim || (artyOn && now >= artyUntil);
      if (now >= artyUntil) artyOn = false;
      if (aim && !commit) {
        const hw = Math.exp(aim[2]), hh = Math.exp(aim[3]);
        const l = leadFoe();
        // the leading enemy past 70% of the way to the view's edge: re-aim (ahead of it, see approachBox) before it gets there
        // (it is framed in the far part on purpose: behind it, only leaving the view counts)
        const ahead = l ? Math.sign(castlePos(me).y - l.y) * (l.y - aim[1]) : 0;
        commit = (!!l && (Math.abs(l.x - aim[0]) > hw * 0.7 || ahead > hh * 0.7 || Math.abs(l.y - aim[1]) > hh - REVEAL_M))
          || Math.abs(want[0] - aim[0]) > hw * DEAD || Math.abs(want[1] - aim[1]) > hh * DEAD
          || want[2] > aim[2] + 0.05 || want[3] > aim[3] + 0.05 || want[2] < aim[2] - 0.3 || want[3] < aim[3] - 0.3;
      }
    }
    if (commit || !aim) aim = want;
    if (!cam) {
      // first frame (or back from the player's own move): start from where the view is now, at rest
      cam = [...aim]; camV.fill(0);
      // (before the view is laid out this reads garbage far off the field: then start at the aim)
      try {
        const w = view.screenToWorld(canvas.clientWidth / 2, canvas.clientHeight / 2);
        if (canvas.clientWidth > 0 && w.x >= -4 && w.x <= FIELD_W + 4 && w.y >= -4 && w.y <= FIELD_H + 4) { cam[0] = w.x; cam[1] = w.y; }
      } catch { /* */ }
    }
    const span = Math.exp(cam[3]) * 2, fast = now < deployUntil;
    const pt = fast ? DEPLOY_PAN_T : PAN_T, pm = (fast ? DEPLOY_PAN_MAX : PAN_MAX) * span;
    cam[0] = smoothDamp(cam[0], aim[0], 0, pt, pm, dt);
    cam[1] = smoothDamp(cam[1], aim[1], 1, pt, pm, dt);
    cam[2] = smoothDamp(cam[2], aim[2], 2, ZOOM_T, ZOOM_MAX, dt);
    cam[3] = smoothDamp(cam[3], aim[3], 3, ZOOM_T, ZOOM_MAX, dt);
    // frameWorldBox adds a 6-cell margin round the box: take it off so the framing is the one asked for
    const hw = Math.max(1, Math.exp(cam[2]) - 6), hh = Math.max(1, Math.exp(cam[3]) - 6);
    view.frameWorldBox(cam[0] - hw, cam[1] - hh, cam[0] + hw, cam[1] + hh);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    fps.tick(now);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    try {
      if (!g.done) {
        if (net) {
          const target = Math.min(frontier, Math.floor(clockTick + (now - clockAt) / MS_PER_TICK) - 1);
          if (target > g.tick) {
            // catch up quickly after a stall, but never more than a burst of ticks per frame
            nextOrder = advance(g, orders, nextOrder, Math.min(target, g.tick + 30), () => view.pushEvents(g.battle.events));
          }
        } else if (!paused) {
          acc += dt * TICK_RATE * speed;
          let n = 0;
          const t0 = performance.now(); // time budget: a heavy tick must slow the game, not freeze frames
          while (acc >= 1 && !g.done && n++ < 40 && performance.now() - t0 < 12) {
            for (const c of ai!.think(g)) applyLocal(1, c);
            g.step();
            view.pushEvents(g.battle.events);
            acc -= 1;
          }
          if (acc > 4) acc = 4;
        }
      }
      updateCam(now, dt);
      view.drawBattle(g.battle, dt);
      drawOverlay();
      refreshTip(dt);
    } catch (e) { console.error('[tug] frame failed', e); }
    hudT -= dt;
    if (hudT <= 0) { hudT = 0.1; renderHud(); }
    if (!ended && (g.done || finishedByServer !== null)) { ended = true; void showEnd(); }
  };
  raf = requestAnimationFrame(frame);

  // ---- end ----
  const showEnd = async () => {
    const w = g.winner ?? finishedByServer ?? -1;
    if (net && g.done) void tugResult(net.id, w).catch(() => {});
    reportGame();
    sfx(w === me ? 'victory' : 'defeat');
    const title = w === me ? 'Victory' : w === -1 ? 'Draw' : 'Defeat';
    const S = g.sides[me];
    const box = h('div.tug-end', null,
      h('h1', { class: w === me ? 'good' : w === -1 ? '' : 'bad' }, title),
      h('p', null, g.surrendered !== null ? (g.surrendered === me ? 'You surrendered.' : `${names[foe]} surrendered.`) : w === me ? 'The enemy castle has fallen.' : w === -1 ? '' : 'Your castle has fallen.'),
      endNote ? h('p.muted', null, endNote) : null,
      h('p.muted', null, `${Math.floor(g.time / 60)}:${String(Math.floor(g.time) % 60).padStart(2, '0')} · ${S.bought} blocks bought · ${Math.round(S.spent)}g on units · income level ${S.incomeLvl} · ${TIER_NAMES[S.tier]} hulls`),
      h('div.row', null,
        ai ? h('button.primary', { onclick: () => { sfx('click'); app.go({ name: 'tugmatch', launch: { kind: 'ai', difficulty: L.kind === 'ai' ? L.difficulty : 'normal', roster: rosters[0] } }); } }, 'Play again') : null,
        h('button', { onclick: () => { sfx('click'); app.go({ name: 'tug' }); } }, 'Back'),
      ),
    );
    el.append(h('div.tug-endveil', null, box));
  };

  const quit = async () => {
    sfx('click');
    if (!g.done && !ended) {
      if (!confirm('Surrender and leave the game?')) return;
      if (net) { try { await tugCommand(net.id, { t: 'surrender' }); } catch { /* leaving anyway */ } }
      reportGame();
    }
    app.go({ name: 'tug' });
  };

  renderSpeed();
  renderCards();
  // frame the whole field with our castle at the bottom
  // the whole field, nudged toward our end so our castle clears the bottom edge (the 3D perspective framing cut it off)
  requestAnimationFrame(() => {
    try {
      view.resize();
      view.fit(true);
      view.frameWorldBox(-3, -3, FIELD_W + 3, FIELD_H + 3);
      view.centerOn(FIELD_W / 2, me === 0 ? FIELD_H / 2 + 6 : FIELD_H / 2 - 6);
    } catch { /* */ }
    camUserAt = view.cam.userAt;
  });

  return {
    el,
    destroy() {
      destroyed = true;
      shop?.close();
      hideCardSheet(); hideCardHover(); hideTip();
      setField(STANDARD_FIELD); // TugGame switched to the tug field; every other screen plays on the standard one
      abort.abort();
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      clearTimeout(hintTimer);
      try { view.destroy(); } catch { /* */ }
    },
  };
};

const TUG_GHOST_MS = 1400;
/** seconds of battle time a wreck stays on the tug field */
const TUG_WRECK_LIFE = 15;
