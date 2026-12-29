import { riot } from './breacher.ts';
import { siegeplat } from './siege.ts';
// Armored breaching vehicle, self-propelled artillery and heavy gun carrier.
import { geoDetail, type P2, type V3 } from '../geo.ts';
import type { MatLike } from '../materials.ts';
import { registerChassis, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar } from './shapes.ts';
import { smokeLaunchers, piston, fineFor } from './hs-kit.ts';
import { director, intercooler } from './field-kit.ts';
import { sight, radiator, weldedPlate } from './vehicle-fittings.ts';
import { frame, crewHatch, handrail, ladder, towHooks } from './hs-kit.ts';
import { grille, ringSeat } from './hs-kit-vehicles.ts';

registerChassis('riot', riot);

registerChassis('siegeplat', siegeplat);

// =====================================================================================================================
// GOLIATH: low dreadnought with an armored bridge and two stepped barbettes
// =====================================================================================================================
function goliath(c: ChassisCtx): ChassisOut {
  const { b, kit, L, W, S, stance } = c;
  const kx = L / 4.8, kz = W / 4, k = Math.min(kx, kz);
  const fine = fineFor(S) && geoDetail() >= 1;
  const legged = stance.legs !== null;
  const y0 = stance.y0;
  const ya = legged ? y0 + 0.3 * k : c.mob.id === 'megatracks' ? stance.yt : Math.max(stance.yt, y0 + 0.4 * k); // datum at the pod pivots
  const wi = Math.min(stance.wi, 1.1 * kz);
  const hero = c.mounts.find(m => m.i === 0 && m.x < L*.5);
  const hx = hero?.x ?? 0.72 * kx, R = hero?.r ?? 1.5 * k;
  // Everything above the crawler pivots is fabricated from folded plate.
  // Sections in this builder are relative to the bearing plane, in cells.
  // Keep the main carriage broad and low. The lateral seats step up behind it.
  // Superfire over the flank guns. Without a second battery the main
  // bearing can sit flush with the glacis.
  const stepped = c.mounts.some(m => m !== hero && m.mod.kind === 'weapon');
  const chestTop = ya + 1.23 * k, seatY = chestTop + (stepped ? .91 : .065) * k;
  const shY = ya + 1.62 * k;
  const flank = c.mounts.find(m => m.x < L*.5 && Math.abs(m.z) > .9 * kz);
  const shX = flank?.x ?? -.768 * kx, shZ = flank ? Math.abs(flank.z) : 1.48 * kz;
  const humpX = -1.632 * kx, humpY = ya + 1.03 * k;
  const point = (x: number, y: number, z: number): V3 => [x * kx, ya + y * k, z * kz];
  // A side elevation cut through a billet, with a recessed backing,
  // a sheared face and a narrow bright edge along the outer perimeter.
  function cheek(mat: MatLike, side: number, z: number, depth: number, profile: P2[], rake = 0) {
    let cx = 0, cy = 0;
    for (const [x,y] of profile) { cx += x; cy += y; }
    cx /= profile.length; cy /= profile.length;
    const ring = (t: number, scale: number) => profile.map(([x,y]) =>
      point(cx + (x-cx)*scale + t*rake, cy + (y-cy)*scale, side * (z + depth*t)));
    b.loft(mat, [ring(0,.96), ring(.12,1), ring(.81,1), ring(1,.91)]);
  }
  // The lower keel narrows between the track pods. The deck chines flare
  // out again at shoulder height and converge on the central bow optic.
  const cx0 = -1.28 * kx, cx1 = 1.52 * kx;
  block(b, kit.mech, -.07*kx, y0, 0, 4.07*kx, wi*1.96, ya-y0+.13*k,
    { ch: .25*k, bot: .09*k, top: [1,.89] });
  const keel = (mat: MatLike, sections: [number,number,number,number,number][]) => {
    b.loft(mat, sections.map(([x,lo,hi,beam,roof]) => {
      const h = hi-lo;
      return [
        point(x,lo,-beam*.76), point(x,lo,beam*.76), point(x,lo+h*.27,beam),
        point(x,lo+h*.63,beam), point(x,hi,roof), point(x,hi,-roof),
        point(x,lo+h*.63,-beam), point(x,lo+h*.27,-beam),
      ];
    }));
  };
  keel(kit.armor2, [
    [-2.19,.06,.41,.73,.64], [-1.75,-.12,.87,1.2,.83], [-.74,-.12,1.04,1.44,1.1],
    [.88,-.12,1.04,1.38,1.06], [1.42,-.12,.87,1.15,.89], [1.94,-.04,.31,.89,.56],
  ]);
  keel(kit.armor, [
    [-1.29,.75,.94,.79,.65], [-.67,.67,1.18,1.07,.86], [.91,.54,1.19,1.28,1.07],
    [1.43,.48,1.08,1.15,.98], [1.73,.37,.76,.96,.73],
  ]);
  // Recessed optic in the gap between the two armoured horns.
  keel(kit.mech, [[1.69,.05,.75,.44,.39],[1.94,.04,.63,.31,.28],[2.05,.16,.52,.29,.27]]);
  b.box(kit.glass,.04*kx,.14*k,.438*kz,...point(2.05,.385,0),.01*k);
  b.box(kit.glow,.02*kx,.039*k,.15*kz,...point(2.072,.394,.093),.004*k);
  b.cylb(kit.joint,.066*k,.05*k,.009*k,point(2.055,.385,-.11),'x',16);
  b.cyl(kit.glass,.048*k,.045*k,.01*k,point(2.106,.385,-.11),'x',16);
  // Rotating race and stationary blast shield. Size the
  // bearing to the actual gun rather than forcing a fixed diameter.
  b.lathe(kit.mech, [[0,0],[R*.85,0],[R*.87,.12*k],[R*.78,.21*k],[0,.21*k]],
    [hx,chestTop-.18*k,hero?.z ?? 0],'y',32);
  b.cylb(kit.joint, R*.824,.07*k,.014*k,[hx,chestTop-.053*k,hero?.z ?? 0],'y',32);
  both(s => {
    const P = (x: number,y: number,z: number) => point(x,y,s*z);
    const z = s*shZ;
    // The breaching arms curve around an open recovery throat. Wear
    // strips line the inside faces while a hydraulic rod drives each tip.
    const datum: V3 = [0,ya,0], side: V3 = [kx,k,s*kz];
    weldedPlate(b,kit.armor2,datum,side,[
      [.12,.18,.89,.414,.658],[.87,-.043,1.065,.572,.717],
      [1.63,-.116,.892,.516,.825],[2.26,-.15,.663,.436,1.037],
      [2.88,-.127,.513,.326,1.175],[3.48,-.058,.239,.163,1.024],
    ]);
    weldedPlate(b,kit.armor,datum,side,[
      [.25,.834,1.069,.33,.677],[.91,.828,1.129,.458,.707],
      [1.66,.686,.954,.44,.831],[2.132,.557,.724,.334,1.017],
    ]);
    weldedPlate(b,kit.shell,datum,side,[
      [2.162,.441,.723,.337,1.026],[2.521,.33,.626,.393,1.134],
      [2.902,.281,.563,.357,1.183],[3.432,.147,.301,.179,1.05],
    ]);
    weldedPlate(b,kit.joint,datum,side,[
      [2.747,-.148,.139,.311,1.157],[3.124,-.134,.262,.286,1.087],
      [3.59,-.027,.234,.184,.978],[3.681,.117,.257,.105,.968],
    ]);
    piston(b,kit,P(1.818,.304,.304),P(3.201,.183,.916),.089*k,.575,fine);
    b.cylb(kit.mech,.145*k,.187*k,.016*k,P(3.145,.198,1.257),s>0?'z':'-z',16);
    b.cylb(kit.steel,.079*k,.05*k,.008*k,P(3.145,.198,1.43),s>0?'z':'-z',12);
    if (fine) towHooks(b,kit,frame(P(2.125,.171,.621),[1,0,0],[0,0,1]),.171*kz,.075*k);

    // Independent ram modules buttress the bow over the front trucks.
    // The optical bar remains in shadow under each armoured eyebrow.
    const root: V3 = [0,ya,s*1.336*kz], scale: V3 = [kx,k,s*kz];
    weldedPlate(b,kit.armor2,root,scale,[
      [.25,.118,.741,.32],[.834,.173,1.037,.449],
      [1.838,.21,.744,.452,.122],[2.607,.149,.432,.241,.167],
    ]);
    weldedPlate(b,kit.armor,root,scale,[
      [1.186,.468,.944,.343,.083],[1.701,.449,.903,.429,.128],
      [2.483,.324,.611,.363,.154],[2.79,.344,.409,.216,.118],
    ]);
    b.box(kit.glass,.053*k,.104*k,.465*k,...P(2.605,.293,1.482),.016*k);
    piston(b,kit,P(.637,.617,1.869),P(2.226,.361,1.87),.082*k,.63,fine);
    if (fine) {
      smokeLaunchers(b,kit,frame(P(1.297,.71,1.855),[.252,.537,s]),4,.056*k);
      handrail(b,kit,[P(1.766,.991,1.643),P(2.344,.748,1.641)],.014*k,.173*k);
      grille(b,kit,frame(P(1.42,1.006,.766),[.244,1,0]),.572*k,.472*k,.043*k,6);
    }
    // Continuous load beam and two raised side barbettes with removable
    // armour blocks stepping forward to the front bogie deck.
    cheek(kit.mech,s,.812,.951,[
      [-2.155,.045],[-2.15,.887],[-1.34,1.465],[-.35,1.479],[1.4,.65],[1.69,.035],
    ]);
    cheek(kit.armor2,s,1.06,.798,[
      [-1.964,.155],[-1.96,1.142],[-1.423,1.502],[-.268,1.502],[.681,.981],[.81,.208],
    ]);
    cheek(kit.armor,s,1.176,.715,[
      [-1.52,1.291],[-1.255,1.55],[-.312,1.55],[.221,1.277],
    ]);
    for (const x of [-.632,-.23,.172]) {
      const y = 1.42 - (x+.632)*.36;
      cheek(kit.armor,s,1.748,.231,[[x,.549],[x,y],[x+.377,y-.126],[x+.377,.55]],.169);
      if (fine) for (const dx of [.05,.28]) {
        b.cyl(kit.joint,.019*k,.017*k,.031*k,P(x+.166+dx,.637,1.962),s>0?'z':'-z',6);
      }
    }
    grille(b,kit,frame(P(-1.213,.886,1.863),[0,0,s]),.715*kx,.694*k,.081*k,8,kit.joint);
    if (fine) ladder(b,kit,P(-.731,.078,1.91),P(-.731,1.444,1.91),.211*k,[1,0,0],[0,0,s],.085*k);
    // Independent fender caps leave a visible articulation gap midships.
    for (const d of [-1,1]) {
      const x = d*1.388;
      cheek(kit.armor,s,1.109,.98,[
        [x-.97,.026],[x-.763,.265],[x+.72,.265],[x+.967,.081],[x+.928,-.014],[x-.947,-.014],
      ]);
      for (const t of [-1,0,1]) {
        const u = x+t*.545;
        cheek(kit.armor2,s,2.028,.103,[
          [u-.262,-.151],[u-.262,.131],[u-.205,.209],[u+.215,.209],[u+.262,.13],[u+.262,-.151],
        ]);
        if (fine) b.box(kit.joint,.228*kx,.05*k,.044*kz,...P(u,.133,2.137),.008*k);
      }
    }
    b.box(kit.lamp,.024*kx,.043*k,.194*kz,...P(2.637,.29,1.475),.006*k);
    intercooler(b,kit,-1.861*kx,ya+1.178*k,s*1.354*kz,.783*kx,.542*kz,.266*k,true);
    b.cylb(kit.joint,.408*k,.141*k,.023*k,[shX,shY-.141*k,z],'y',24);
    if (!c.mounts.some(m => Math.hypot(m.x-shX,m.z-z) < m.r + .25*k)) {
      if (s > 0) director(b,kit,shX,shY,z,.342*k);
      else radiator(b,kit,[shX,shY,z],.337*k);
      sight(b,kit,[shX+.411*kx,shY-.091*k,z],.298*k);
    }
    // The two waste-heat channels curve behind the recovery bay into
    // the aft fan. Their outer shells open up around a short strut.
    weldedPlate(b,kit.armor2,datum,side,[
      [-3.697,.012,.432,.192,.493],[-3.11,-.094,.659,.396,.766],
      [-2.59,-.114,.773,.397,1.331],[-1.927,.062,.759,.361,1.64],
    ]);
    weldedPlate(b,kit.armor,datum,side,[
      [-3.315,.458,.743,.216,.873],[-2.778,.256,.912,.327,1.453],
      [-2.324,.2,.916,.317,1.769],[-1.576,.133,.536,.152,2.172],
    ]);
    piston(b,kit,P(-2.619,.377,1.597),P(-1.032,.243,2.079),.089*k,.52,fine);
    // Twin ducted exhausts stand clear of the rear centre mount.
    cheek(kit.armor2,s,.51,1.145,[[-2.349,.162],[-2.349,1.03],[-1.916,1.221],[-1.415,1.224],[-1.361,.161]]);
    grille(b,kit,frame(P(-2.351,.569,1.142),[-1,0,0],[0,0,1]),.812*kz,.57*k,.091*k,6);
    const stack = P(-2.089,.965,.714);
    b.lathe(kit.metal,[[.269*k,0],[.269*k,.52*k],[.214*k,.57*k],[.214*k,.931*k],[.168*k,.931*k],[.168*k,.747*k]],stack,'y',20);
    b.cyl(kit.mech,.17*k,.17*k,.05*k,P(-2.089,1.675,.714),'y',20);
    for (const y of [1.275,1.453,1.694]) {
      b.cylb(kit.joint,(y<1.5?.293:.236)*k,.066*k,.012*k,P(-2.089,y,.714),'y',20);
    }
    if (fine) {
      handrail(b,kit,[P(-2.308,1.366,1.017),P(-2.308,1.366,1.572),P(-1.94,1.366,1.572),P(-1.579,1.366,1.572)],.016*k,.398*k);
      for (const x of [-2.23,-2.02,-1.81]) b.box(kit.joint,.084*kx,.368*k,.06*kz,...P(x,.64,1.657),.013*k);
    }
    b.box(kit.hot,.055*k,.04*k,.19*k,...P(-2.32,.185,1.024),.008*k);
  });
  // The radiator faces upward, with two protected exits beneath it.
  keel(kit.mech,[[-3.978,.077,.421,.457,.366],[-3.498,-.114,.62,.871,.713],
    [-2.851,-.12,.696,.862,.69],[-2.139,.042,.53,.433,.334]]);
  keel(kit.armor,[[-3.873,.41,.64,.418,.297],[-3.573,.33,.842,.726,.511],
    [-2.729,.339,.856,.711,.568],[-2.426,.302,.632,.548,.474]]);
  radiator(b,kit,point(-3.149,.837,0),.524*k);
  grille(b,kit,frame(point(-3.963,.256,0),[-1,0,0],[0,0,1]),.647*kz,.259*k,.073*k,6);
  // Recess the rear power unit below the outboard barbettes.
  block(b,kit.mech,humpX,ya-.08*k,0,1.17*kx,1.54*kz,1.09*k,
    { top:[.87,.73], ch:.19*k, bev:.045*k });

  if (!c.mounts.some(m => Math.hypot(m.x-humpX,m.z) < m.r+.24*k)) {
    crewHatch(b,kit,frame([humpX,humpY,0],[0,1,0]),.247*k);
  }
  let hips: Hip[] | undefined;
  if (stance.legs === 'biped') {
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.2 * kx, stance.hipY, s * 1.15 * kz] as V3, side: s, t: stance.thick, foot: [-0.2 * kx, 0, s * 1.35 * kz] as V3, phase: s > 0 ? Math.PI : 0 }));
    both((s) => b.cylb(kit.mech, stance.thick * 1.4, 0.5 * kz, 0.05, [-0.2 * kx, stance.hipY, s * 0.95 * kz - 0.25 * kz], 'z', 12));
  }
  const deck = (x: number, z: number) => {
    const az = Math.abs(z);
    if (Math.hypot(x - shX, az - shZ) < 0.45 * kz) return shY;
    if (Math.abs(x - humpX) < 0.5 * kx && az < 0.5 * kz) return humpY;
    if (x > cx0 && x < cx1 && az < 1.0 * kz) return chestTop;
    return Math.abs(x) <= 2.4 * kx && az <= 2 * kz ? ya + 0.16 * k : -1;
  };
  return {
    deckAt: deck, top: shY + 0.1 * k, custom: true, dressed: true, hips,
    seat: (m: MountSpec) => {
      if (m.x > L*.5) {
        // Recessed bow gun, braced back to the inner track box. Leave
        // the shoulder stations and their optical fittings in place.
        const y = ya + .57*k;
        const end:V3 = [m.x,y-.19*k,m.z];
        beam(b,kit.armor2,[1.17*kx,ya+.58*k,m.z*.72],end,.38*k,.33*k);
        beam(b,kit.mech,[1.53*kx,ya+.13*k,m.z],end,.18*k,.13*k);
        collar(b,kit,m.x,y,m.z,m.r,y-.28*k,20);
        return { y, socket:true };
      }
      if (m === hero) {
        if (stepped) {
          b.lathe(kit.armor2, [[0,0],[R*.93,0],[R*.91,.19*k],[R*.74,.61*k],[R*.74,.71*k],[0,.71*k]],
            [m.x,chestTop-.04*k,m.z],'y',24);
          b.cylb(kit.metal,R*.77,.1*k,.019*k,[m.x,seatY-.26*k,m.z],'y',32);
        }
        collar(b,kit,m.x,seatY,m.z,R,stepped ? seatY-.17*k : chestTop-.1*k,32);
        return { y: seatY, socket: true };
      }
      if (Math.abs(m.z) > 0.9 * kz) { collar(b, kit, m.x, shY, m.z, m.r, shY - 0.12 * k, 16); return { y: shY, socket: true }; }
      if (m.x < -1.2 * kx) { collar(b, kit, m.x, humpY, m.z, m.r, humpY - 0.1 * k, 16); return { y: humpY, socket: true }; }
      return { y: ringSeat(b, kit, m, Math.max(ya, deck(m.x, m.z)), 0.04 * k, 14), socket: true };
    },
  };
}

registerChassis('goliath', goliath);
