// Main menu: title, animated background (looping AI-vs-AI skirmish, or idling units), navigation.

import { loadSettings } from '../storage.ts';
import { h, type App, type Screen } from '../app.ts';
import { playMusic, sfx } from '../audio.ts';
import type { BoardUnit } from '../render/field.ts';
import type { BattleView } from '../render/view.ts';
import { MAPS } from '../render/ground.ts';
import { LocalDriver } from '../localdriver.ts';
import { Battle } from '../../shared/sim/battle.ts';
import { TICK_RATE, type BattleInput } from '../../shared/sim/types.ts';
import { DEPLOY_D, DEPLOY_W, MAX_SPACING, blockDims, blocksOverlap, hasSpacing, placementUnitCenters, type BlockShape } from '../../shared/grid.ts';
import { computeStats } from '../../shared/stats.ts';
import { STARTER_DESIGNS } from '../../shared/starters.ts';
import { makeRng } from '../../shared/rng.ts';
import type { Design, Placement, Side, Size } from '../../shared/types.ts';
import { openModal } from './modal.ts';
import { accountChip } from './account.ts';
import { onSessionChange } from '../net.ts';

/** Random but legal-looking boards built from starter designs. */
function demoInput(seed: number): BattleInput | null {
  const designs = STARTER_DESIGNS.filter((d) => { try { computeStats(d); return true; } catch { return false; } });
  if (!designs.length) return null;
  const rng = makeRng(seed);
  const mk = (featured=false): Placement[] => {
    const out: Placement[] = [];
    let budget = 3500;
    for (let tries = 0; tries < 80 && budget > 0; tries++) {
      const opening=featured && tries===0;
      const d = (opening && designs.find(d=>d.id==='starter-matriarch')) || designs[Math.floor(rng() * designs.length)];
      const st = computeStats(d);
      if (st.cost > budget) continue;
      const spacing = hasSpacing(st) ? Math.floor(rng() * (MAX_SPACING + 1)) : 0;
      const dim = blockDims(st, spacing);
      const x = opening ? Math.floor((DEPLOY_W-dim.w)/2) : Math.floor(rng() * (DEPLOY_W - dim.w + 1));
      const y = opening ? 0 : Math.floor(rng() * (DEPLOY_D - dim.h + 1));
      if (out.some((p) => blocksOverlap({ x, y, spacing }, st, p, shapeOf(designs, p.designId)))) continue;
      out.push({ uid: out.length + 1, designId: d.id, x, y, level: 1 + Math.floor(rng() * 2), round: 1, ...(spacing ? { spacing } : {}) });
      budget -= st.cost;
    }
    return out;
  };
  return { seed, sides: [{ designs, units: mk(true) }, { designs, units: mk() }] };
}

function shapeOf(designs: Design[], id: string): BlockShape {
  const d = designs.find((x) => x.id === id);
  return d ? computeStats(d) : { size: 1, squad: 1 };
}
function boardUnits(input: BattleInput): BoardUnit[] {
  const out: BoardUnit[] = [];
  input.sides.forEach((s, side) => {
    for (const p of s.units) {
      const d = s.designs.find((x) => x.id === p.designId);
      if (!d) continue;
      for (const c of placementUnitCenters(side as Side, p, computeStats(d))) out.push({ side: side as Side, design: d, x: c.x, y: c.y, level: p.level });
    }
  });
  return out;
}

export function howToPlay(): HTMLElement {
  return h('div.howto', null,
    h('ol', null,
      h('li', null, h('b', null, 'Build your army'), 'Start with the preset units or fit a frame in Unit Designer. Pick up to nine designs in Loadout.'),
      h('li', null, h('b', null, 'Deploy in secret'), 'Spend supply to place squads or upgrade units. Put armor in front, keep artillery back and cover both with air defense.'),
      h('li', null, h('b', null, 'Watch the battle'), 'Units fight automatically. Enemy survivors damage your base if you lose. Your army returns next round.'),
      h('li', null, h('b', null, 'Adapt and win'), 'Counter the enemy formation with your next purchases. Take their base to zero HP to win Classic.'),
    ),
  );
}

const marks = {
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .5-1 2M12 17h.01',
  settings: 'M3 6h4m4 0h10M3 18h10m4 0h4M3 12h12m4 0h2 M7 4h4v4H7zM15 10h4v4h-4zM13 16h4v4h-4z',
  live: 'M5 3v18l15-9z',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
};
function icon(id:keyof typeof marks) {
  const node=h('span.menu-symbol',{'aria-hidden':'true'});
  node.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${marks[id]}"/></svg>`;
  return node;
}

/** A big action that opens a game mode (or a mode's vs AI / vs players page): title, one line on what it is, chevron. */
export function modeCard(title: string, desc: string, onclick: () => void, primary = false): HTMLButtonElement {
  return h('button.mode-card', { class: primary ? 'primary' : null, onclick },
    h('span.mc-title', null, title), h('span.mc-desc', null, desc), h('span.mc-go', { 'aria-hidden': 'true' }, icon('arrow')));
}

/** Classic (round-based) mode: pick the opponent. */
export function classicScreen(app: App): Screen {
  const go = (fn: () => void) => () => { sfx('click'); fn(); };
  const resumable = LocalDriver.resumable();
  const el = h('div.screen.mode-page', null,
    h('div.topbar', null,
      h('button.icon', { onclick: go(() => app.go({ name: 'menu' })), title: 'Back' }, '‹ Back'),
      h('h2', null, 'Classic'),
    ),
    h('div.screen-scroll.grow', null, h('div.page.mode-page-body', null,
      h('p.muted', null, 'Deploy in secret each round. Your units fight automatically. Destroy the enemy base to win.'),
      h('div.mode-head', null, 'Choose your opponent'),
      h('div.mode-cards', null,
        resumable ? h('button.mode-card.primary', { onclick: go(() => { const d = LocalDriver.resume(); if (d) app.go({ name: 'match', driver: d }); }) },
          h('span.mc-title', null, 'Resume vs AI'), h('span.mc-desc', null, `Your game in progress · round ${resumable.match.round}`), h('span.mc-go', null, icon('arrow'))) : null,
        modeCard('vs AI', 'Play against the computer, at your own pace.', go(() => app.go({ name: 'vsai' })), !resumable),
        modeCard('Multiplayer', 'Take turns online. Return to deploy whenever you like.', go(() => app.go({ name: 'lobby' }))),
      ),
      h('div.menu-links', null,
        h('button.link', { onclick: go(() => app.go({ name: 'vsai', from: 'classic' })) }, 'Edit Loadout'),
        h('button.link', { onclick: go(() => openModal('How to play', howToPlay())) }, 'How to play'),
      ),
    )),
  );
  const choices = Array.from(el.querySelectorAll<HTMLButtonElement>('.mode-card'))
  const key = (event:KeyboardEvent) => {
    if(document.querySelector('.modal-back'))return
    if(event.key==='Escape')app.go({name:'menu'})
    if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      event.preventDefault()
      const index = choices.indexOf(document.activeElement as HTMLButtonElement)
      choices[index<0 ? 0 : (index+(event.key==='ArrowDown'?1:-1)+choices.length)%choices.length].focus()
    }
    if(event.key==='Enter'&&document.activeElement===document.body)choices[0].click()
  }
  window.addEventListener('keydown',key)
  return { el, destroy:()=>window.removeEventListener('keydown',key) };
}

export function menuScreen(app: App): Screen {
  playMusic('menu');
  const canvas = h('canvas.menu-bg');
  // the background battlefield is built after the menu is up (see startBackground): building it (and loading the
  // renderer) takes long enough that doing it first left the buttons dead on the first load
  let view: BattleView | null = null;
  const go = (fn: () => void) => () => {
    sfx('click');
    fn();
  };
  const resumable = LocalDriver.resumable();
  const resumeBtn = resumable
    ? h('button.command.resume', {
        onclick: go(() => {
          const d = LocalDriver.resume();
          if (d) app.go({ name: 'match', driver: d });
        }),
      }, `Resume vs AI · Round ${resumable.match.round}`)
    : null;

  const acctHost = h('div.menu-acct');
  const renderAcct = () => acctHost.replaceChildren(accountChip(app, renderAcct));
  renderAcct();
  const offSession = onSessionChange(renderAcct);

  const tools = (mark:keyof typeof marks,label:string,action:()=>void) =>
    h('button.nav-tool',{onclick:go(action),title:label,'aria-label':label},icon(mark),h('span.nav-label',null,label));
  const demo = h('button.demo-toggle', { onclick:go(()=>void toggleDemo()),'aria-pressed':'false' },icon('live'),'Watch battle');
  const command = (name:string, desc:string, action:()=>void) => h('button.command',{
    onclick:go(action), title:desc,
  },name)
  const list = h('nav.commands',{'aria-label':'Main'},
    resumeBtn,
    command('Classic','Face the AI or another player in rounds.',()=>app.go({name:'classic'})),
    command('Tug of War','Break the enemy fortress in real time.',()=>app.go({name:'tug'})),
    command('Playground','Build both armies and test them in battle.',()=>app.go({name:'playground'})),
    command('Unit Designer','Build and customize your own machines.',()=>app.go({name:'garage'})),
    command('Loadout','Choose up to nine designs for Classic.',()=>app.go({name:'vsai',from:'menu'})),
  )
  const items=Array.from(list.querySelectorAll('button'))
  const hint=h('div.command-hint')
  function select(item:HTMLButtonElement) {
    for(const b of items)b.classList.toggle('current',item===b)
    hint.textContent=item.title || 'Continue your saved game against the AI.'
  }
  for(const item of items) {
    item.addEventListener('pointerenter',()=>select(item))
    item.addEventListener('focus',()=>select(item))
  }
  select(items[0])
  const el = h('div.screen.menu', null,
    canvas,
    h('div.menu-veil'),
    h('div.menu-body',null,
      h('div.menu-content',null,
        h('h1',null,h('img',{src:'assets/ironclad.svg',alt:'Ironclad'}),h('span',null,'Assembly')),
        list, hint,
      ),
      h('button.featured',{onclick:go(()=>app.go({name:'garage',designId:'starter-matriarch'})), title:'Inspect Matriarch in Unit Designer'},
        h('span',null,'Matriarch',h('small',null,'240 mm siege cannon')),icon('arrow')),
    ),
    h('div.menu-footer',null,
      tools('help','How to play',()=>openModal('How to play Classic',howToPlay())),
      tools('settings','Settings',()=>app.go({name:'settings'})),demo,h('span.spacer'),acctHost,
    ),
  )
  const onKey=(e:KeyboardEvent)=>{
    if(e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || document.querySelector('.modal-back'))return
    if(view){ if(e.key==='Escape')demo.click(); return }
    const cursor=items.findIndex(b=>b.classList.contains('current'))
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault()
      items[(cursor+(e.key==='ArrowUp'?-1:1)+items.length)%items.length].focus()
    }
    if(e.key==='Enter' && (document.activeElement===document.body || list.contains(document.activeElement))) {
      e.preventDefault()
      if(!e.repeat)items[cursor]?.click()
    }
  }
  window.addEventListener('keydown',onKey)

  // ---- background animation ----
  let raf = 0;
  let last = performance.now();
  let battle: Battle | null = null;
  let idle: BoardUnit[] = [];
  let acc = 0;
  let endTimer = 0;
  let seed = (Date.now() & 0xffff) + 1;
  let battleWorks = true;

  const newScene = () => {
    seed++;
    const input = demoInput(seed);
    idle = input ? boardUnits(input) : [];
    battle = null;
    if (!input || !battleWorks) return;
    try {
      battle = new Battle(input);
      view?.setDirector?.(true,true);
      battle.step();
      if (battle.done) { battleWorks = false; battle = null; } // sim not available yet → idle board only
    } catch (e) {
      battleWorks = false;
      battle = null;
    }
    endTimer = 0;
    acc = 0;
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!view) return;
    try {
      if (battle) {
        acc += dt * TICK_RATE * 0.8;
        let n = 0;
        while (acc >= 1 && !battle.done && n++ < 8) {
          battle.step();
          acc -= 1;
          view.pushEvents(battle.events);
        }
        view.drawBattle(battle, dt);
        if (battle.done) {
          endTimer += dt;
          if (endTimer > 2.5) newScene();
        }
      } else {
        view.drawBoard(idle, { showZone: false }, now / 1000);
      }
    } catch (e) {
      console.warn('menu background', e);
      cancelAnimationFrame(raf);
    }
  };

  const ro = new ResizeObserver(() => view?.resize());
  ro.observe(canvas);
  let gone = false;
  // The full 3D renderer is only needed when the player chooses a live battle.
  // Keep the menu instantly interactive, including on low-power devices.
  async function toggleDemo() {
    if (view) {
      cancelAnimationFrame(raf);
      view.destroy();
      view = null;
      el.classList.remove('demo-on');
      list.inert = false;
      demo.setAttribute('aria-pressed','false');
      demo.replaceChildren(icon('live'),'Watch battle');
      return;
    }
    demo.disabled = true;
    demo.textContent = 'Loading battle…';
    try {
      const { makeView, preload3d, webglAvailable } = await import('../render/viewfactory.ts');
      if (!webglAvailable()) throw new Error('WebGL unavailable');
      await preload3d();
      if (gone) return;
      view = makeView(canvas, 0, { interactive: false });
      view.muted = true;
      view.setTilt(loadSettings().tilt !== false);
      view.setMap(MAPS[Math.floor(Math.random() * MAPS.length)]);
      view.resize();
      newScene();
      last = performance.now();
      raf = requestAnimationFrame(frame);
      el.classList.add('demo-on');
      list.inert = true;
      demo.setAttribute('aria-pressed','true');
      demo.textContent = 'Close battle';
    } catch (error) {
      console.warn(error);
      view?.destroy();
      view = null;
      if (!gone) app.toast('Battle preview needs WebGL 2. Check hardware acceleration.','error');
      demo.replaceChildren(icon('live'),'Watch battle');
    } finally {
      demo.disabled = false;
    }
  }

  return {
    el,
    destroy() {
      offSession();
      window.removeEventListener('keydown',onKey);
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      view?.destroy();
    },
  };
}
