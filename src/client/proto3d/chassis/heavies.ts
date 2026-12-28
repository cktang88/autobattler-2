// Armored breaching vehicle, self-propelled artillery and heavy gun carrier.
import { intercooler, director } from './field-kit.ts';
import { weldedPlate } from './vehicle-fittings.ts';
import { geoDetail, type P2, type V3 } from '../geo.ts';
import type { MatLike } from '../materials.ts';
import { registerChassis, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar } from './shapes.ts';
import { smokeLaunchers, fineFor, jointDrum, piston } from './hs-kit.ts';
import { applique, sight, radiator } from './vehicle-fittings.ts';
import { frame, crewHatch, handrail, ladder, towHooks } from './hs-kit.ts';
import { grille, ringSeat } from './hs-kit-vehicles.ts';

const biggest = (ms: MountSpec[]) => ms.reduce<MountSpec | undefined>((a, m) => (!a || m.r > a.r ? m : a), undefined);

// Wide assault chassis. The split dozer blade attaches to the lower
// frame so it stays square to the tracks as the battery traverses.
function riot(c: ChassisCtx): ChassisOut {
  const {b,kit,L,W,stance} = c;
  const x = L/2, z = W/3, k = Math.min(x,z);
  const y = Math.max(stance.yt,stance.y0+.24*k);
  const seat = y+.759*k;
  const hero = biggest(c.mounts);
  block(b,kit.mech,0,stance.y0,0,1.82*x,Math.min(1.71*z,stance.wi*1.94),y-stance.y0+.216*k,
    {ch:.204*k,bot:.056*k,top:[.92,1]});
  weldedPlate(b,kit.armor2,[0,y,0],[x,k,z],[
    [-1.189,.043,.416,.872],[-.92,-.121,.585,1.263],[-.43,-.153,.687,1.28],
    [.369,-.153,.64,1.22],[.842,-.124,.426,1.179],[1.135,.028,.19,.953]]);
  both(side => {
    const flank: V3 = [x,k,side*z];
    weldedPlate(b,kit.armor,[0,y,0],flank,[
      [-1.03,.28,.56,.254,.969],[-.713,.153,.7,.418,.945],[.04,.175,.663,.396,1.036],
      [.712,.102,.49,.37,1.063],[1.06,.127,.266,.295,.989]]);
    applique(b,kit,[-.046*x,y+.109*k,side*1.361*z],1.794*x,.437*k,.087*k,4,kit.armor2);
    intercooler(b,kit,-.701*x,y+.642*k,side*.979*z,.57*x,.466*z,.098*k,true);
    // Sloped replaceable cheek and a bank of smoke dischargers sit
    // just outside the receiver sweep, above the outer track guard.
    weldedPlate(b,kit.armor2,[0,y,0],flank,[
      [-.43,.559,.717,.21,1.05],[-.27,.562,.84,.282,1.064],
      [.254,.499,.75,.284,1.099],[.849,.325,.486,.206,1.099]]);
    smokeLaunchers(b,kit,frame([.216*x,y+.663*k,side*1.295*z],[.55,.7,side*.56],[1,-.43,0]),3,.059*k);
    block(b,kit.mech,.854*x,y+.361*k,side*.963*z,.261*x,.378*z,.123*k,
      {ch:.04*k,top:[.82,.92]});
    b.box(kit.lamp,.02*k,.038*k,.21*k,.984*x,y+.422*k,side*.963*z,.009*k);
    // Cast push arms and a replaceable cutting edge on each blade half.
    const hinge: V3 = [.59*x,y-.018*k,side*.81*z];
    const lug: V3 = [1.219*x,y-.133*k,side*.81*z];
    beam(b,kit.mech,hinge,lug,.173*k,.203*k);
    jointDrum(b,kit,lug,.119*k,.233*k,'z');
    piston(b,kit,[.452*x,y+.292*k,side*.94*z],lug,.066*k,.61,true);
    const bottom = Math.max(.06*k, y-.482*k);
    for (const [lo,hi,thick,paint] of [[0,.14,.081,kit.joint],[.14,.91,.067,kit.armor2],[.91,1,.082,kit.armor]] as const) {
      const section = (v:number): V3[] => {
        const edge = (f:number, dx:number): V3 => [(1.522-.32*v-.203*f+.121*f*f+dx)*x,
          bottom+f*(y+.304*k-bottom),side*(.018+1.398*v)*z];
        return [edge(lo,-thick),edge(lo,thick),edge(hi,thick),edge(hi,-thick)];
      };
      b.loft(paint,[section(0),section(.786),section(1)]);
    }
    for (const v of [.14,.53,.87]) {
      block(b,kit.armor,(1.531-.32*v)*x,bottom+.12*k,side*(.018+1.398*v)*z,
        .161*k,.067*k,y+.172*k-bottom,{ch:.018*k,top:[.84,.86]});
    }
  });
  sight(b,kit,[.804*x,y+.426*k,0],.306*k);
  grille(b,kit,frame([.523*x,y+.582*k,0],[.44,1,0],[0,0,1]),.731*z,.371*x,.052*k,7);
  if (hero) b.cylb(kit.mech,.812*k,.134*k,.022*k,[hero.x,seat-.141*k,0],'y',28);
  const deck = (a:number,d:number) => Math.abs(a)<x && Math.abs(d)<1.3*z ? y+.61*k : -1;
  return { deckAt:deck, top:seat, custom:true, dressed:true, seat(m) {
    const top = m === hero ? seat : y+.691*k;
    b.cylb(kit.armor2,m.r*.961,.149*k,.031*k,[m.x,top-.195*k,m.z],'y',24);
    collar(b,kit,m.x,top,m.z,m.r,top-.075*k,28);
    return {y:top,socket:true};
  }};
}

registerChassis('riot', riot);

// Self-propelled gun with rear powerpack and folding stabilizers.
function siegeplat(c: ChassisCtx): ChassisOut {
  const { b, kit, L, W, S, stance } = c;
  const kx = L / 4, kz = W / 1.7; // authored at L = 4, W = 1.7
  const k = Math.min(kx, kz) * (0.9 + 0.035 * S);
  const fine = fineFor(S);
  const y0 = stance.y0;
  const ya = Math.max(stance.yt, y0 + 0.22 * k);
  const wi = Math.min(stance.wi, 0.5 * kz);
  const hero = biggest(c.mounts);
  const hx = hero?.x ?? 0.8 * kx, R = hero?.r ?? 0.68 * k;
  const gs = hx >= -0.05 ? 1 : -1; // tower end (+1 front)
  const seatY = ya + 1.285 * k;
  // ---- keel: a narrow dark girder spine recessed between the bogies, sloped armour skirts leaning in over it
  block(b, kit.mech, 0, y0, 0, 3.7 * kx, 2 * wi * 0.85, ya - y0 + 0.1 * k, { top: [0.97, 0.9], ch: 0.1 * k, bev: 0.025 * k, bot: 0.05 * k });
  both((s) => block(b, kit.armor2, -gs * 0.2 * kx, ya - 0.12 * k, s * 0.36 * kz, 2.6 * kx, 0.22 * kz, 0.26 * k, { top: [0.94, 0.5], shift: [0, -s * 0.06 * kz], ch: 0.06 * k, bev: 0.02 * k }));
  const tx = hx;
  const mx = -gs * 1.3 * kx, ml = 1.05 * kx, mH = 0.72 * k;
  // A low armored drivetrain connects the narrower track units. Two
  // thrust rails spread recoil from the turntable out to the four jacks.
  weldedPlate(b,kit.armor2,[0,ya,0],[gs*kx,k,kz],[
    [-2.073,.011,.496,.454],[-1.801,-.091,.676,.731],[-.74,-.09,.721,.701],
    [.684,-.08,.687,.81],[1.511,-.107,.493,.791],[2.056,.063,.203,.547]]);
  both(s => {
    weldedPlate(b,kit.armor,[0,ya,0],[gs*kx,k,s*kz],[
      [-1.893,.212,.576,.13,.556],[-1.568,.163,.76,.206,.562],
      [-.774,.152,.693,.197,.534],[.35,.109,.81,.264,.524],
      [1.19,.094,.679,.259,.623],[1.902,.056,.35,.131,.576]]);
    piston(b,kit,[-gs*1.013*kx,ya+.254*k,s*.799*kz],
      [tx,ya+.556*k,s*.832*kz],.071*k,.52,fine);
    intercooler(b,kit,mx,ya+.718*k,s*.499*kz,.777*k,.343*k,.107*k,true);
    jointDrum(b,kit,[tx,ya+.548*k,s*.682*kz],.173*k,.202*k,'z');
  });
  weldedPlate(b,kit.armor,[tx,ya,0],[gs*kx,k,kz],[
    [-1.11,.463,.722,.469],[-.627,.494,1.047,.668],[-.31,.576,1.14,.717],
    [.31,.468,1.109,.712],[.849,.327,.647,.605],[1.064,.269,.392,.471]]);
  b.lathe(kit.mech,[[0,0],[R*.964,0],[R*.974,.096*k],[R*.885,.193*k],[0,.193*k]],
    [tx,seatY-.24*k,hero?.z ?? 0],'y',32);
  // Protected panoramic sight behind the gun and exposed recoil cylinders.
  director(b,kit,-gs*1.694*kx,ya+.651*k,0,.228*k);
  grille(b,kit,frame([-gs*1.064*kx,ya+.741*k,0],[0,1,0],[0,0,1]),.518*kz,.726*kx,.072*k,8);
  both(side => {
    const z = side*.573*kz;
    block(b,kit.mech,tx,seatY-.322*k,z,.83*kx,.241*kz,.274*k,
      {ch:.084*k,top:[.78,.73],bev:.022*k});
    piston(b,kit,[tx-.805*gs*kx,ya+.566*k,z],[tx,seatY-.209*k,z],.085*k,.54,fine);
    applique(b,kit,[tx-.301*gs*kx,ya+.408*k,side*.759*kz],1.175*kx,.411*k,.058*k,3);
  });
  // ---- four splayed jack legs: armoured upper leg out from the keel to a knee drum, a jack down to a broad pad
  const g = c.mob.id === 'anchor';
  for (const fx of [1, -1]) both((s) => {
    const hip: V3 = [fx * 1.25 * kx, ya + 0.02 * k, s * 0.42 * kz];
    const knee: V3 = g ? [fx * 1.62 * kx, ya + 0.28 * k, s * 1.05 * kz] : [fx * 1.45 * kx, ya + 0.26 * k, s * 0.72 * kz];
    const foot: V3 = g ? [fx * 1.95 * kx, 0, s * 1.3 * kz] : [fx * 1.62 * kx, ya - 0.05 * k, s * 0.86 * kz];
    jointDrum(b, kit, hip, 0.1 * k, 0.16 * k, 'x');
    beam(b, kit.mech, hip, knee, 0.13 * k, 0.11 * k);
    beam(b, fx === gs ? kit.armor : kit.shell, [hip[0], hip[1] + 0.08 * k, hip[2]], [knee[0], knee[1] + 0.07 * k, knee[2]], 0.19 * k, 0.07 * k);
    b.cylb(kit.joint, 0.085 * k, 0.16 * k, 0.015 * k, [knee[0], knee[1], knee[2] - 0.08 * k], 'z', 10);
    // Telescopic hydraulic strut, swivelling shoe and broad steel claw.
    const toe: V3 = [foot[0], foot[1] + 0.092 * k, foot[2]];
    piston(b, kit, knee, toe, 0.078 * k, 0.59, fine);
    jointDrum(b, kit, toe, 0.077 * k, 0.184 * k, 'z');
    block(b, kit.joint, foot[0], foot[1] + 0.019 * k, foot[2], 0.339 * k, 0.251 * k, 0.054 * k,
      { top: [0.76, 0.89], ch: 0.059 * k, bot: 0.013 * k });
    block(b, kit.armor2, knee[0], knee[1] - 0.095 * k, knee[2], 0.263 * k, 0.22 * k, 0.17 * k,
      { top: [0.65, 0.88], shift: [-fx * 0.029 * k, 0], ch: 0.035 * k, bev: 0.021 * k });
    b.lathe(kit.mech, [[0, 0], [0.17 * k, 0], [0.17 * k, 0.03 * k], [0.12 * k, 0.07 * k], [0, 0.07 * k]], foot, 'y', 8);
    piston(b, kit, [hip[0] - fx * 0.1 * kx, hip[1] - 0.05 * k, s * 0.3 * kz], [knee[0] - fx * 0.05 * kx, knee[1] - 0.12 * k, knee[2] - s * 0.05 * kz], 0.028 * k, 0.5, fine);
  });
  if (stance.legs) {
    const t = stance.thick;
    block(b, kit.mech, 0, stance.hipY - t * 0.9, 0, L * 0.6, W * 0.5, y0 - stance.hipY + t * 0.95, { top: [1.06, 1.08], ch: t * 0.5, bev: t * 0.12 });
  }
  const deck = (x: number, z: number) => {
    if (Math.abs(x - tx) < R * 0.55 && Math.abs(z) < R * 0.55) return seatY;
    if (Math.abs(x - mx) < ml / 2 && Math.abs(z) < 0.4 * kz) return ya + mH * 0.85 + 0.2 * k;
    return Math.abs(x) <= 1.9 * kx && Math.abs(z) <= 0.7 * kz ? ya + 0.12 * k : -1;
  };
  return {
    deckAt: deck, top: seatY + 0.1 * k, custom: true, dressed: true,
    seat: (m) => {
      if (m === hero) { collar(b, kit, m.x, seatY, m.z, m.r, seatY - 0.06 * k, 16); return { y: seatY, socket: true }; }
      return { y: ringSeat(b, kit, m, Math.max(ya + 0.12 * k, deck(m.x, m.z)), 0.03 * k, 14), socket: true };
    },
  };
}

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
  const hero = c.mounts.find(m => m.i === 0);
  const hx = hero?.x ?? 0.72 * kx, R = hero?.r ?? 1.5 * k;
  // Everything above the crawler pivots is fabricated from folded plate.
  // Sections in this builder are relative to the bearing plane, in cells.
  // Keep the main carriage broad and low. The lateral seats step up behind it.
  // Superfire over the flank guns. Without a second battery the main
  // bearing can sit flush with the glacis.
  const stepped = c.mounts.some(m => m !== hero && m.mod.kind === 'weapon');
  const chestTop = ya + 1.23 * k, seatY = chestTop + (stepped ? .91 : .065) * k;
  const shY = ya + 1.62 * k;
  const flank = c.mounts.find(m => Math.abs(m.z) > .9 * kz);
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
    // Twin glacis leaves. Each has a short upturned lower lip and three
    // separate roof plates following the break in slope below the mantlet.
    cheek(kit.armor2,s,.245,1.015,[
      [.14,.07],[.16,.97],[.91,1.065],[1.71,.85],[2.82,.272],[2.82,.127],[2.44,-.131],[.61,-.131],
    ]);
    for (const [x,y,u,v] of [[.38,1.084,1.17,1.064],[1.18,1.064,1.756,.878],[1.77,.871,2.846,.309]]) {
      cheek(kit.armor,s,.22,1.068,[[x,y-.12],[x,y],[u,v],[u,v-.129]]);
      if (fine) for (const t of [.105,.893]) for (const iz of [.332,1.17]) {
        b.cyl(kit.joint,.02*k,.018*k,.026*k,P(x+(u-x)*t,y+(v-y)*t-.01,iz),'y',6);
      }
    }
    cheek(kit.armor,s,.263,.987,[[2.32,-.144],[2.81,.171],[2.82,.072],[2.49,-.144]]);
    b.box(kit.trim,.06*kx,.121*k,.304*kz,...P(2.82,.183,.785),.018*k);
    if (fine) towHooks(b,kit,frame(P(2.841,.18,.785),[1,0,0],[0,0,1]),.171*kz,.075*k);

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
    b.box(kit.mech,.265*kx,.15*k,.429*kz,...P(2.123,.227,1.662),.028*k);
    b.box(kit.lamp,.019*kx,.046*k,.215*kz,...P(2.26,.22,1.662),.006*k);
    b.cylb(kit.joint,.408*k,.141*k,.023*k,[shX,shY-.141*k,z],'y',24);
    if (!c.mounts.some(m => Math.hypot(m.x-shX,m.z-z) < m.r + .25*k)) {
      radiator(b,kit,[shX,shY,z],.337*k);
      sight(b,kit,[shX+.34*kx,shY-.05*k,z],.31*k);
    }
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
  // Recess the rear power unit below the outboard barbettes.
  block(b,kit.mech,humpX,ya-.08*k,0,1.17*kx,1.54*kz,1.09*k,
    { top:[.87,.73], ch:.19*k, bev:.045*k });
  grille(b,kit,frame(point(-2.2,.49,0),[-1,.07,0],[0,0,1]),1.17*kz,.73*k,.115*k,7);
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
