// A four-bogie siege carrier. Dimensions are in cells from the track tops.
// The transmission tunnel, final drives, trunnion bed and generator are
// separate fabrications. Only the gun cradle follows the yaw bearing.
import { place, XBld } from './tanks-kit.ts';
import { geoDetail, type V3 } from '../geo.ts';
import type { ChassisCtx, ChassisOut } from './registry.ts';
import { beam, block, both, collar } from './shapes.ts';
import { antenna, armorPlate, boltRow, cableBundle, cagedLamp, crewHatch,
  frame, handrail, hose, jointDrum, piston, rectP, towHooks, trapP } from './hs-kit.ts';
import { grille } from './hs-kit-vehicles.ts';
import { weldedPlate, radiator, sight } from './vehicle-fittings.ts';

export function siegeplat(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, mounts } = c;
  const fine = geoDetail() >= .8;
  const y = Math.max(stance.yt, stance.y0 + .22);
  const main = mounts.find(m => m.mod.kind === 'weapon');
  const tx = main?.x ?? .8;
  const seat = y+.91;
  const p = (x:number, h:number, z:number): V3 => [x,y+h,z];
  const up: V3 = [0,1,0];
  const origin = p(0,0,0);
  const deployed = c.mob.id === 'anchor';

  // Both generator covers and rear guards pivot around the same
  // bulkhead. The wheels themselves remain parallel to the spine.
  const rear = (s:number) => new XBld(b, place(-.48,0,s*.321,s*.247)
    .multiply(place(.48,0,-s*.414)));

  // Keep the belly high so the cutout between the two drive units is
  // visible in profile. A pair of box spars flanks the transfer shaft.
  block(b,kit.mech,-.04,stance.y0,0,3.49,Math.min(.68,stance.wi*1.93),y-stance.y0+.198,
    {ch:.148,bev:.032,bot:.064});
  if (stance.legs) {
    block(b,kit.mech,0,stance.hipY-.8*stance.thick,0,2.14,.86,
      stance.y0-stance.hipY+.91*stance.thick,{ch:.12,top:[1.05,.89]});
  }
  weldedPlate(b,kit.armor2,origin,[1,1,1],[
    [-1.88,.012,.236,.232],[-1.525,-.118,.358,.375],[-.57,-.103,.281,.542],
    [.284,-.034,.37,.538],[1.488,-.151,.415,.595],[2.164,.067,.203,.338]]);
  both(s => {
    const flank: V3 = [1,1,s];
    beam(b,kit.joint,p(-1.47,.183,s*.48),p(.875,.283,s*.48),.118,.176);
    // Sliding buffer, gland and hydraulic return line in the exposed waist.
    jointDrum(b,kit,p(-.588,.175,s*.599),.146,.29,'z');
    jointDrum(b,kit,p(.524,.244,s*.619),.177,.278,'z');
    piston(b,kit,p(-.627,.187,s*.739),p(.526,.263,s*.753),.092,.59,fine);
    if (fine) {
      hose(b,kit,p(-.691,.344,s*.698),p(.586,.407,s*.77),.029,.105,7);
      cableBundle(b,kit,p(-.63,.095,s*.654),p(.49,.151,s*.686),.017,[0,0,s],2,.104);
    }

    // Swept mudguards hug the individual bogies. Each pair of skirts is
    // hung from its own hinge pin, with a stepped gap over the sprocket.
    for (const end of [-1,1]) {
      const b = end < 0 ? rear(s) : c.b;
      const x = end*1.28;
      weldedPlate(b,kit.mech,p(x,0,0),[end,1,s],[
        [-.75,.029,.211,.176,.539],[-.498,.009,.343,.311,.644],
        [.392,-.027,.301,.331,.667],[.799,.006,.106,.218,.702]]);
      weldedPlate(b,kit.armor,p(x,0,0),[end,1,s],[
        [-.648,.164,.308,.178,.632],[-.408,.176,.43,.316,.654],
        [.248,.167,.404,.331,.686],[.594,.097,.247,.3,.709],[.818,.012,.108,.213,.725]]);
      for (const a of [-1,1]) {
        const ox = x + end*(.039+a*.321);
        const f = frame(p(ox,.058,s*(.954+a*.021)),[0,.164,s],[end,0,s*.04]);
        armorPlate(b,kit,kit.armor2,f,trapP(.608,.259,.377,.063),.052,{standoff:.041,taper:.91});
        if (fine) {
          b.cylb(kit.joint,.034,.363,.006,p(ox-.18,.244,s*(.994+a*.021)),'x',12);
          boltRow(b,kit,f,-.194,.194,0,3,.018,.095);
        }
      }

      // Swing-out spades spread the load at the rear. The lead pair folds against the track guards.
      const hinge = p(x-end*.473,.226,s*.869);
      const knuckle = deployed ? p(x+end*.152,.217,s*(end<0?1.034:1.139)) : p(x+end*.319,.274,s*(end<0?.978:.981));
      const foot: V3 = deployed ? [x+end*.452,.065,s*(end<0?.886:1.139)] : p(x+end*.681,.178,s*(end<0?.884:1.003));
      jointDrum(b,kit,hinge,.131,.31,'z');
      beam(b,kit.mech,hinge,knuckle,.13,.163);
      piston(b,kit,[hinge[0],hinge[1]+.119,hinge[2]],knuckle,.059,.64,fine);
      piston(b,kit,knuckle,foot,.082,.57,fine);
      block(b,kit.steel,foot[0],foot[1]-.049,foot[2],.294,.267,.088,{ch:.061,bev:.016,top:[.78,.77]});
      jointDrum(b,kit,knuckle,.086,.151,'z');
    }

    // Split recoil bed. Core web, sloped cover and a separate upper
    // cheek feed the bearing load directly into the front suspension.
    weldedPlate(b,kit.armor2,origin,flank,[
      [-.579,.218,.37,.113,.407],[-.078,.23,.616,.164,.487],
      [.449,.19,.75,.236,.536],[1.09,.214,.731,.258,.513],
      [1.57,.157,.517,.231,.595],[2.14,.056,.254,.138,.536]]);
    weldedPlate(b,kit.armor,origin,flank,[
      [.161,.462,.604,.124,.624],[.387,.42,.763,.158,.704],
      [.92,.37,.77,.174,.775],[1.336,.312,.661,.169,.766],
      [1.982,.159,.311,.128,.655],[2.123,.174,.234,.077,.621]]);
    const face = frame(p(.788,.56,s*.917),[0,.22,s]);
    armorPlate(b,kit,kit.armor2,face,trapP(.694,.217,.286,.055),.044,{standoff:.036});
    grille(b,kit,frame(p(.796,.574,s*.998),[0,.22,s]),.49,.146,.034,fine ? 6 : 0);
    cagedLamp(b,kit,frame(p(1.964,.255,s*.671),[.88,.457,s*.246],[0,0,1]),.106,fine);
    if (fine) {
      piston(b,kit,p(-.37,.374,s*.586),p(.403,.654,s*.625),.054,.56,true);
      towHooks(b,kit,frame(p(2.122,.116,s*.264),[1,-.16,0],[0,0,1]),.143,.058);
    }
  });

  // Forward driver station and armored observation visor. The upper
  // hinge is safely below the swept volume of the gun bustle.
  weldedPlate(b,kit.armor,origin,[1,1,1],[
    [1.015,.305,.629,.431],[1.43,.207,.655,.483],
    [1.661,.144,.535,.46],[2.198,.057,.246,.361]]);
  grille(b,kit,frame(p(1.93,.407,0),[.49,1,0],[0,0,1]),.564,.381,.055,8);
  sight(b,kit,p(1.596,.568,-.119),.315,kit.armor2);
  block(b,kit.mech,tx,y+.245,0,1.36,1.138,.459,{ch:.29,top:[.935,.902],bev:.029});
  const race = main ? Math.max(.664,main.r*.974) : .556;
  b.lathe(kit.armor2,[[0,0],[race+.094,0],[race+.125,.093],[race+.082,.182],[race,.242],[0,.242]],
    p(tx,.554,0),'y',36);
  b.cylb(kit.joint,race,.052,.009,p(tx,.788,0),'y',36);
  b.cylb(kit.mech,race*.977,.087,.012,p(tx,.824,0),'y',36);

  // External race retainers. Segments stop short of the two shoulder
  // rails, leaving the silver race visible under the rotating gun fork.
  for (const side of [-1,1]) {
    for (const offset of [-.47,0,.47]) {
      const arc: V3[][] = [];
      for (let i=0; i<=5; i++) {
        const a = offset + (i/5-.5)*.423;
        const point = (r:number,h:number) => p(tx+Math.sin(a)*r,h,side*Math.cos(a)*r);
        arc.push([point(race,.689),point(race+.114,.653),point(race+.109,.759),
          point(race+.083,.791),point(race,.791)]);
      }
      b.loft(kit.armor,arc);
    }
    // Covers follow the descending glacis, leaving a slot for the sight.
    const cheek = frame(p(1.614,.514,side*.709),[.49,.95,side*.19],[1,-.51,0]);
    armorPlate(b,kit,kit.armor2,cheek,trapP(.521,.203,.274,.037),.039,{standoff:.024});
    if (fine) boltRow(b,kit,cheek,-.181,.181,0,3,.015,.066);
  }

  // Rear module split along a service passage. Port carries protected
  // charge bins, starboard carries the engine with two screened fans.
  both(s => {
    const b = rear(s);
    const z = .501*s;
    weldedPlate(b,kit.armor2,origin,[1,1,s],[
      [-2.188,.086,.442,.253,.453],[-1.994,.102,.68,.356,.477],
      [-1.693,.175,.706,.393,.499],[-.76,.237,.654,.387,.491],
      [-.491,.19,.479,.279,.467]]);
    block(b,kit.armor,-1.339,y+.54,z,1.494,.704,.199,
      {ch:.116,bev:.028,top:[.948,.885],shift:[-.029,-s*.021]});
    if (s > 0) {
      for (const x of [-1.658,-1.021]) radiator(b,kit,p(x,.736,z),.271);
      grille(b,kit,frame(p(-1.453,.503,.869),[0,.1,1]),.879,.226,.058,10);
    } else {
      for (const x of [-1.799,-1.355,-.911]) {
        const lid = frame(p(x,.739,z),up);
        armorPlate(b,kit,kit.armor2,lid,rectP(.418,.553,.039),.054,{standoff:.018});
        if (fine) {
          boltRow(b,kit,lid,-.131,.131,.185,3,.014,.074);
          b.cylb(kit.joint,.022,.229,.005,p(x-.119,.815,z-.19),'x',10);
        }
      }
    }
    grille(b,kit,frame(p(-2.159,.319,z),[-1,.25,0],[0,0,1]),.456,.273,.091,6);
    if (fine) handrail(b,kit,[p(-2.042,.707,s*.702),p(-1.861,.809,s*.849),
      p(-1.355,.814,s*.875),p(-.75,.767,s*.833)],.017,.16);
  });
  const aux = mounts.find(m => m !== main);
  if (!aux) {
    block(b,kit.mech,-.393,y+.283,0,.538,.618,.222,{ch:.074,bev:.02});
    crewHatch(b,kit,frame(p(-.388,.502,0),up),.226,fine);
  }
  // Split powerplant service hatch and recessed reverse lamps.
  // Recessed power take-off beneath the loading passage between packs.
  weldedPlate(b,kit.mech,origin,[1,1,1],[
    [-1.929,.012,.424,.203],[-1.634,-.046,.416,.321],[-1.02,.021,.399,.458]]);
  const stern = frame(p(-1.907,.217,0),[-1,.127,0],[0,0,1]);
  armorPlate(b,kit,kit.mech,stern,rectP(.522,.515,.064),.056,{standoff:.027});
  armorPlate(b,kit,kit.armor,frame(p(-1.981,.225,0),[-1,.127,0],[0,0,1]),
    rectP(.424,.403,.046),.043,{standoff:.014});
  both(s => {
    const b = rear(s);
    block(b,kit.mech,-2.185,y+.184,s*.707,.146,.209,.143,{ch:.024,bev:.012});
    b.box(kit.lamp,.021,.036,.132,-2.263,y+.247,s*.707,.008);
    if (fine) {
      c.b.cylb(kit.joint,.026,.156,.005,p(-2.038,.061,s*.154-.078),'z',12);
      c.b.box(kit.joint,.044,.053,.061,-2.053,y+.344,s*.132,.007);
    }
  });
  if (fine) antenna(rear(-1),kit,-1.978,y+.698,-.227,.29,.012,[-.44,0,-.12]);
  return {
    custom:true, dressed:true, top:seat,
    deckAt(x,z) {
      if (Math.abs(z) > .89 || Math.abs(x)>2.08) return -1;
      if (Math.hypot(x-tx,z)<race) return seat;
      return y+(x<-.58 ? .739 : .328);
    },
    seat(m) {
      if (m===main) return {y:seat,socket:true};
      collar(b,kit,m.x,y+.746,m.z,m.r,y+.285,24);
      return {y:y+.746,socket:true};
    },
  };
}
