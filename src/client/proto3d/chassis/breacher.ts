// Riot. A central armoured citadel sits between two replaceable drive
// cassettes. Blade loads go into the lower frame, clear of the gun bearing.
// Dimensions are in cells for the 3 x 2 chassis, relative to the track tops.
import { geoDetail, type V3, type MatLike } from '../geo.ts';
import type { ChassisCtx, ChassisOut } from './registry.ts';
import { at as onFace, armorPlate, cableBundle, cagedLamp, frame, handrail, jointDrum, piston,
  rectP, smokeLaunchers, towHooks, trapP } from './hs-kit.ts';
import { grille } from './hs-kit-vehicles.ts';
import { beam, block, both, collar } from './shapes.ts';
import { radiator, sight, weldedPlate } from './vehicle-fittings.ts';

/** Each wing has a curved mouldboard, a hinged outer extension, sacrificial
 * cutting shoes, and an open debris screen with a boxed upper chord. */
function plough(c: ChassisCtx, deck: number, side: number, fine: boolean): void {
  const { b, kit } = c;
  const bottom = Math.max(.072, deck - .371);
  const height = deck + .441 - bottom;
  // One common datum for the curved skins, gussets, shoes and push links.
  // The return wings wrap forward from the hinge to catch rubble.
  const p = (v: number, h: number, shim = 0): V3 => [
    1.608 + .172*v + 1.341*Math.max(0, v-.7) - .591*h + .494*h*h + shim,
    bottom + h * (height + .19*Math.max(0, v-.51)), side*(.046 + 1.813*v),
  ];
  const strip = (mat: MatLike, a: number, d: number, low: number, high: number,
    back: number, front: number, steps = 1) => {
    // Loft the cross sections up the curve rather than filling a
    // concave end cap, so both ends show the actual blade thickness.
    const cuts: V3[][] = [];
    for (let j=0; j<=steps; j++) {
      const h = low + (high-low)*j/steps;
      cuts.push([p(a,h,back),p(d,h,back),p(d,h,front),p(a,h,front)]);
    }
    b.loft(mat, cuts);
  };
  for (const [a,d] of [[0,.69],[.71,1]]) {
    strip(kit.mech,a,d,.03,.824,-.072,-.006,fine?10:5);
    strip(kit.armor2,a,d,.159,.805,-.014,.025,fine?9:4);
    strip(kit.armor,a,d,.753,.829,-.1,.038);
    strip(kit.armor,a,d,.943,1,-.091,.031);
    if (fine) strip(kit.joint,a,d,.997,1.018,-.043,.038);
  }
  // The hinge spine and stiffeners extend up into the debris screen.
  for (const v of [.019,.194,.394,.568,.697,.85,.981]) {
    strip(kit.armor2,v-.016,v+.016,.087,.994,-.125,.043,fine?6:2);
    if (fine) strip(kit.joint,v-.009,v+.009,.23,.788,.037,.062,6);
  }
  for (const [a,d] of [[.005,.219],[.227,.457],[.465,.686],[.716,.989]]) {
    strip(kit.joint,a,d,-.005,.177,-.078,.066);
    strip(kit.steel,a+.009,d-.009,-.018,.036,.027,.083);
    if (fine) for (const v of [a+.04,d-.04]) {
      b.cyl(kit.mech,.023,.023,.021,p(v,.114,.076),'x',8);
      b.cyl(kit.fitting,.014,.014,.014,p(v,.114,.089),'x',6);
    }
  }
  // Vertical hinge axis sits in a bracket on the convex back of the blade.
  const a = p(.7,.17,-.178), end = p(.7,.866,-.178);
  const d: V3 = [a[0],end[1],a[2]];
  for (const f of [.208,.795]) beam(b,kit.mech,[a[0],p(.7,f)[1],a[2]],p(.7,f,-.04),.139,.086);
  b.strut(kit.joint,a,d,.053,.053,14);
  if (fine) for (const f of [.25,.52,.776]) {
    b.cyl(kit.mech,.067,.067,.061,[a[0],a[1]+(d[1]-a[1])*f,a[2]],'y',12);
  }
  // The wide outboard sweep is supported by a second telescoping
  // stay. Leave the triangular relief between the push beams open.
  const shoe: V3 = [.523,deck+.148,side*1.373];
  const link = p(.864,.471,-.106);
  // Armoured link cover, tapered into the outboard hinge.
  weldedPlate(b,kit.armor2,[0,deck,0],[1,1,side],[
    [.643,.132,.259,.068,1.392],[.954,.121,.314,.149,1.423],
    [1.295,.092,.302,.132,1.482],[1.55,.026,.144,.082,1.535],
  ]);
  jointDrum(b,kit,shoe,.098,.186);
  piston(b,kit,shoe,link,.068,.56,fine);
  jointDrum(b,kit,link,.084,.142);
  const lug = p(.394,.451,-.124);
  const pivot: V3 = [.277,deck-.049,side*.77];
  const upper: V3 = [.465,deck+.459,side*.692];
  beam(b,kit.armor2,pivot,lug,.191,.176);
  jointDrum(b,kit,lug,.121,.223);
  beam(b,kit.mech,[.925,deck-.043,side*.712],p(.685,.35,-.094),.124,.123);
  piston(b,kit,upper,p(.394,.768,-.126),.095,.582,fine);
  jointDrum(b,kit,upper,.123,.228);
  if (fine) cableBundle(b,kit,[.439,deck+.525,side*.815],p(.394,.761,-.182),.021,[0,0,1],2,.17);
}

function trackGuard(c: ChassisCtx, y: number, side: number, fine: boolean): void {
  const {b,kit} = c;
  const at = (x:number,h:number,z:number):V3 => [x,y+h,side*z];
  const scale: V3 = [1,1,side];
  // Under the armoured shoulder the horizontal girder ties the front
  // hydraulic clevis to the rear final drive.
  weldedPlate(b,kit.mech,[0,y,0],scale,[
    [-1.185,.01,.37,.244,1.068],[-.83,-.046,.566,.421,1.054],
    [.315,-.049,.547,.422,1.09],[.971,.011,.341,.224,1.205]]);
  weldedPlate(b,kit.armor2,[0,y,0],scale,[
    [-.999,.096,.579,.285,1.11],[-.636,.137,.772,.357,1.034],
    [.086,.098,.728,.413,1.063],[.881,.026,.466,.264,1.201]]);
  // Separate skirt cassettes on a recessed mounting rail. The forward
  // shoe tapers up to expose the leading idler and blade return spring.
  for (const [x,top,bot,l] of [[-.794,.403,-.114,.441],[-.304,.507,-.135,.495],
    [.196,.488,-.132,.459],[.682,.384,-.061,.478]]) {
    const F = frame(at(x,(top+bot)/2,1.425),[0,.23,side],[1,0,0]);
    armorPlate(b,kit,kit.armor,F,trapP(l,top-bot-.057,top-bot,.064),.09,
      {standoff:.044,gap:.032,taper:.86});
    const pin = onFace(F,0,.122,-side*((top-bot)*.5-.062));
    // Each hinge is fixed to the skirt by a saddle and retaining ears.
    b.box(kit.mech,l*.51,.089,.163,x,pin[1]+.011,pin[2]-side*.061,.014);
    b.cylb(kit.mech,.046,l*.581,.008,[pin[0]-l*.29,pin[1],pin[2]],'x',12);
    if (fine) {
      b.cylb(kit.joint,.027,l*.788,.005,[pin[0]-l*.394,pin[1],pin[2]],'x',10);
      for (const dx of [-1,1]) {
        b.cyl(kit.joint,.016,.019,.024,onFace(F,dx*l*.266,.137,side*((top-bot)*.5-.137)),'z',6);
        b.box(kit.joint,.042,.108,.105,x+l*.333*dx,pin[1],pin[2]-.021*side,.011);
      }
    }
  }
  // Sloping glacis plates break independently across the shoulder.
  for (const [x,h,a,len] of [[-.34,.692,.07,.387],[.104,.647,.26,.44],[.496,.537,.36,.31]]) {
    const F = frame(at(x,h,1.163),[a,1,side*.273],[1,-a,0]);
    armorPlate(b,kit,kit.armor,F,trapP(len,.475,.511,.053),.092,{standoff:.019,gap:.021});
    if (fine && x<.3) {
      const a = onFace(F,0,.144,-.092), d = onFace(F,0,.144,.092);
      b.strut(kit.joint,a,d,.012);
      b.strut(kit.mech,a,onFace(F,0,.107,-.092),.015);
      b.strut(kit.mech,d,onFace(F,0,.107,.092),.015);
    }
  }
  // The optic sits in a recessed slot above the work lamps. The smoke
  // bank faces off-axis, outside the gun's projected firing lane.
  block(b,kit.mech,.782,y+.22,side*1.17,.404,.493,.251,
    {top:[.932,.925],shift:[-.027,0],ch:.081,bev:.019});
  for (const dz of [-.085,.085]) cagedLamp(b,kit,frame(at(.964,.286,1.167+dz),[0,1,0]),.137,fine);
  armorPlate(b,kit,kit.armor2,frame(at(.832,.455,1.167),[.176,1,0]),
    trapP(.417,.446,.528,.048),.058,{standoff:.013,gap:.025});
  smokeLaunchers(b,kit,frame(at(.355,.544,1.384),[.073,.61,side*.83],[1,-.22,side*.28]),4,.049);
  // Recessed aft heat exchanger and accessible filter cassette.
  weldedPlate(b,kit.armor,[0,y,0],scale,[
    [-1.312,.103,.438,.208,.969],[-1.138,.077,.654,.366,1.026],
    [-.766,.067,.671,.368,1.033],[-.49,.209,.619,.255,1.067]]);
  radiator(b,kit,at(-.917,.661,1.04),.259);
  grille(b,kit,frame(at(-1.306,.321,.984),[-1,0,0],[0,0,1]),.436,.218,.047,5);
  block(b,kit.mech,-1.271,y+.173,side*.984,.163,.406,.064,{ch:.014,bev:.009});
  b.box(kit.hot,.019,.025,.17,-1.356,y+.205,side*1.043,.004);
  if (fine) {
    handrail(b,kit,[at(-1.19,.674,1.281),at(-1.049,.757,1.337),at(-.676,.757,1.337)],.016,.222);
    towHooks(b,kit,frame(at(-1.275,.12,.964),[-1,0,0],[0,0,1]),.183,.087);
  }
}

export function riot(c: ChassisCtx): ChassisOut {
  const { b, kit, stance } = c;
  const y = Math.max(stance.yt,stance.y0+.24);
  const seat = y+.93, fine = geoDetail() >= 1;
  const hero = c.mounts.find(m => m.mod.kind === 'weapon');
  block(b,kit.mech,-.094,stance.y0,0,1.958,Math.min(1.89,stance.wi*1.96),y-stance.y0+.234,
    {ch:.188,bot:.05,top:[.91,1]});
  weldedPlate(b,kit.armor2,[0,y,0],[1,1,1],[
    [-1.307,.114,.388,.662],[-1.041,-.171,.662,.918],
    [-.523,-.181,.749,1.026],[.204,-.133,.715,.912],
    [.758,-.105,.447,.676],[1.121,.018,.183,.495]]);
  // Upper and lower cheeks surround the hydraulic trough, leaving the
  // moving rods visible. A hooded low sight covers the gap between them.
  both(side => {
    trackGuard(c,y,side,fine);
    plough(c,y,side,fine);
    weldedPlate(b,kit.armor,[0,y,0],[1,1,side],[
      [.211,.375,.678,.231,.311],[.518,.297,.614,.264,.307],
      [.935,.104,.378,.23,.33],[1.14,.062,.199,.189,.297]]);
    armorPlate(b,kit,kit.armor2,frame([.782,y+.448,side*.315],[.555,1,0]),
      rectP(.438,.379,.043),.076,{standoff:.03,gap:.026});
    // Serrated baffle shields the air outlet from debris kicked up by the tracks.
    grille(b,kit,frame([-1.157,y+.534,side*.317],[-.719,1,0],[0,0,1]),.54,.298,.069,7);
  });
  // Recovery winch sits low between the towing eyes. Rollers guide
  // the line away from the stepped exhaust bank and the tracks.
  const drum: V3 = [-1.318,y+.218,0];
  b.cyl(kit.mech,.116,.116,.696,drum,'z',16);
  b.cyl(kit.joint,.093,.093,.52,[-1.368,y+.216,0],'z',16);
  both(s=>{
    const z = s*.366;
    block(b,kit.armor2,-1.308,y+.049,z,.348,.153,.309,
      {top:[.85,.93],shift:[.025,0],ch:.041,bev:.012});
    b.cyl(kit.joint,.045,.045,.269,[-1.456,y+.211,z*.756],'y',12);
    b.cyl(kit.steel,.031,.031,.563,[-1.456,y+.213+s*.101,0],'z',12);
    if (fine) {
      b.cyl(kit.mech,.083,.086,.197,[-1.347,y+.217,z],'z',14);
      for (let i=1;i<6;i++) b.cyl(kit.steel,.095,.095,.018,[-1.369,y+.215,s*i*.039],'z',10);
    }
  });
  sight(b,kit,[.567,y+.609,0],.334,kit.armor2);
  // The lower race is keyed to the frame. The upper saddle belongs to
  // the rotating battery. Smaller single guns use a smaller adapter.
  const deckAt = (x:number,z:number) => Math.abs(x)<1.17 && Math.abs(z)<1.39 ? y+.633 : -1;
  return {deckAt, top:seat, custom:true, dressed:true, seat(m) {
    const top = m === hero ? seat : y+.762;
    const r = m === hero ? Math.min(.783, m.r*1.09+.08) : m.r*.97;
    b.lathe(kit.armor2,[[0,0],[r*1.08,0],[r*1.09,.106],[r,.159],[r,.179],[0,.179]],
      [m.x,top-.276,m.z],'y',32);
    b.cylb(kit.joint,r*.944,.059,.011,[m.x,top-.107,m.z],'y',32);
    collar(b,kit,m.x,top,m.z,m.r,top-.064,32);
    return {y:top,socket:true};
  }};
}
