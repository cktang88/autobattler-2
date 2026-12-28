// A common traverse bearing under a single gun or a matched pair. Keep the
// large shapes at battle LOD. The outer cheeks carry the weapon's services.
import { Group, Vector3 } from 'three';
import type { ModuleDef } from '../../../shared/types.ts';
import { Bld, geoDetail } from '../geo.ts';
import type { Kit } from '../materials.ts';
import type { Turret } from '../weapons3d.ts';
import { director, intercooler } from './field-kit.ts';
import { frame, hose, piston, recessPanel } from './hs-kit.ts';
import { sight, weldedPlate } from './vehicle-fittings.ts';
import { block } from './shapes.ts';

export function fitBattery(kit: Kit, mod: ModuleDef, main: Turret, mate?: Turret, offset = 0, hull = ''): void {
  const armored = hull === 'riot' || hull === 'siegeplat';
  // Open remote stations already carry their own yoke, sights and feed
  // boxes. A second set of blast cheeks would obstruct the feed paths.
  if (!armored && !mate && ['mg', 'twinmg', 'hmg', 'ac20', 'autocannon', 'ac40'].includes(mod.id)) return;
  const rack = ['rocketPod', 'missileRack', 'mortar', 'artillery'].includes(mod.visual);
  // The single receiver includes its own armoured cheeks and bearing.
  // Only a launch rack needs lateral blast guards above the deck.
  if (!armored && !mate && !rack) return;
  const b = new Bld(), r = main.r;
  const lift = mate ? r * 0.26 : 0;
  if (hull === 'riot' && mod.visual === 'flamer') {
    // Scale at the elevation pivot so recoil and muzzle markers stay aligned.
    for (const gun of mate ? [main,mate] : [main]) {
      gun.pitch.scale.multiply(new Vector3(1.31,1.51,1.26));
      gun.pitch.position.y += .115*gun.r;
    }
  }
  if (mate) {
    // The motor is on the centreline. Slip both receivers sideways inside
    // that frame so traverse, elevation, recoil and ammo remain hierarchical.
    for (const part of main.yaw.children) {
      part.position.z -= offset;
      part.position.y += lift;
    }
    mate.yaw.position.set(0, lift, offset);
    mate.coupled = true;
    main.yaw.add(mate.yaw);
    // An open bridge follows each socket instead of a rectangular tray.
    for (const side of [-1,1]) {
      weldedPlate(b, kit.mech, [0,0,0], [r,r,side*r], [
        [-.859,-.034,.091,.312,.742],[-.598,-.037,.223,.924,.879],
        [.198,-.042,.221,.914,.974],[.639,.032,.159,.57,.978],
      ]);
      b.cylb(kit.armor2, .79*r, .106*r, .034*r, [0,.166*r,side*offset], 'y', 16);
    }
    weldedPlate(b, kit.armor, [0,lift,0], [r,r,r], [
      [-.911,-.12,.156,.103],[-.589,-.126,.42,.156],
      [.137,-.142,.312,.146],[.527,-.12,.033,.082],
    ]);
    b.box(kit.glass,.103*r,.097*r,.201*r,.105*r,lift+.257*r,0,.013*r);
  }
  if (armored) armoredCarriage(b, kit, main, offset, hull === 'siegeplat', rack);
  else if (rack) for (const side of [-1,1]) {
    // A short sacrificial shield over the rear launch vents leaves the
    // front and elevation axis visible from both sides.
    const z = side * (offset + .825 * r);
    weldedPlate(b,kit.mech,[0,lift,z],[r,r,side*r],[
      [-.776,.016,.229,.127,-.119],[-.522,.006,.395,.246,-.086],
      [.124,.008,.26,.192,-.071],[.443,.045,.122,.082,-.134],
    ]);
    weldedPlate(b,kit.armor2,[0,lift,z],[r,r,side*r],[
      [-.816,.146,.412,.051,.035],[-.606,.085,.611,.114,.061],
      [-.21,.112,.522,.128,.089],[.273,.081,.212,.084,.037],
    ]);
    if (geoDetail() >= 1) {
      b.strut(kit.joint, [-.63*r,lift+.31*r,z+side*.187*r],
        [.122*r,lift+.117*r,z+side*.171*r],.047*r,.034*r,8);
    }
  }
  const saddle = new Group();
  saddle.userData.torso = true; // keep hull hardware out of module picking
  b.mount(saddle);
  main.yaw.add(saddle);
}

// A turret in the yaw frame. Only the saddles and the ends of the
// trunnions touch the weapons. The channels aft of both slides stay open.
function armoredCarriage(b: Bld, kit: Kit, gun: Turret, offset: number, siege: boolean, rack: boolean): void {
  const fine = geoDetail() >= 1;
  const r = gun.r, x = gun.pitch.position.x, y = gun.pitch.position.y;
  // Lateral separation follows the actual breech. Depth is set by the hull
  // so even small autoguns retain their armored traverse drive.
  const k = siege ? .77 : .71;
  const z = offset + r * (rack ? 1.05 : .83);
  const span = z + .14*k;
  const back = siege ? 1.59 : 1.18;
  const pivot = Math.max(.345*k, y);
  if (fine) b.simp = .0018;
  b.cylb(kit.joint, Math.min(.67,span*.86), .097*k, .012*k, [0,0,0], 'y', 36);
  // A transverse pump and two runners leave the breeches open underneath.
  // A single gun needs more clearance behind the long sliding receiver.
  const pump = -(back - (offset ? .14 : -.02))*k;
  const axis = (offset ? .328 : .199)*k;
  b.cylb(kit.joint,.179*k,z*2,.021*k,[pump,axis,-z],'z',20);
  if (offset) {
    intercooler(b,kit,pump,.306*k,0,.671*k,.577*k,.276*k,true);
    weldedPlate(b,kit.armor2,[0,0,0],[k,k,k],[
      [-.64,.083,.279,.076],[-.28,.064,.439,.136],
      [.13,.053,.423,.135],[.38,.111,.221,.076],
    ]);
    sight(b,kit,[-.093*k,.426*k,0],.294*k,kit.armor);
  } else {
    // Keep the top of the gearbox below the solo weapon's recoil path.
    block(b,kit.armor2,pump,.044*k,0,.422*k,.54*k,.34*k,
      { ch:.049*k, top:[.82,.89], bev:.015*k });
    if (fine) recessPanel(b,kit,frame([pump-.21*k,.198*k,0],[-1,0,0]),
      .353*k,.168*k,.023*k,{slats:4});
  }
  for (const s of [-1,1] as const) {
    weldedPlate(b,kit.mech,[0,0,s*(z-.12*k)],[k,k,s*k],[
      [-back-.08,.087,.207,.113],[-back+.18,.042,.249,.224],
      [-.44,.053,.225,.233],[.39,.09,.171,.139],
    ]);
    if (offset) {
      const lane = s*offset;
      weldedPlate(b,kit.metal,[0,0,lane],[k,k,s*k],[
        [-back+.14,.138,.342,.135],[-back+.44,.121,.271,.16],
        [-.39,.087,.185,.132],
      ]);
      b.cyl(kit.armor2,.215*k,.215*k,.256*k,[pump,axis,lane-.128*k],'z',16);
      if (fine) {
        for (const d of [-.111,.111]) {
          b.cyl(kit.steel,.229*k,.229*k,.036*k,[pump,axis,lane+(d-.018)*k],'z',16);
          b.cylb(kit.joint,.032*k,-pump-.338*k,.006*k,
            [pump,.31*k,lane+d*k],'x',10);
        }
        hose(b,kit,[pump+.184*k,.452*k,s*.137*k],[-.28*k,.349*k,s*.093*k],
          .035*k,.043,6,kit.trim);
        hose(b,kit,[pump+.15*k,.386*k,s*.224*k],[-.22*k,.245*k,s*.138*k],
          .028*k,.094,6,kit.metal);
      }
    }
    const outer = s*(z+.209*k);
    const side = s > 0 ? 'z' : '-z';
    if (!offset) {
      const coupler = s*(z-.372*k);
      b.cyl(kit.armor,.213*k,.213*k,.226*k,[pump,axis,coupler-.113*k],'z',16);
      if (fine) {
        for (const d of [-.098,.098]) {
          b.cyl(kit.steel,.22*k,.22*k,.03*k,[pump,axis,coupler+(d-.015)*k],'z',16);
        }
        hose(b,kit,[pump,.372*k,coupler],[-.60*k,.244*k,s*(z-.208*k)],
          .038*k,.054,6,kit.metal);
      }
    }
    // Fork with a tapered wraparound nose and a separate field-replaceable
    // side plate. Riot's deeper prow shields the shorter burner assembly.
    const tip = siege ? .81 : 1.064;
    weldedPlate(b,kit.armor2,[0,0,s*z],[k,k,s*k],[
      [-back,.112,.427,.148,-.128],[-.79,.059,.625,.198,-.042],
      [-.237,.045,.704,.196],[.279,.059,.687,.178],
      [tip*.74,.103,.482,.152],[tip,.201,.306,.064,-.092],
    ]);
    weldedPlate(b,kit.armor,[0,0,s*z],[k,k,s*k],[
      [-.798,.249,.61,.074,.124],[-.617,.186,.715,.109,.124],
      [-.214,.126,.725,.131,.123],[.104,.164,.709,.113,.149],
      [tip*.75,.19,.542,.084,.147],[tip+.039,.245,.365,.049,.016],
    ]);
    // The through-pin is coaxial to the elevating assembly. A geared
    // ring sits outboard, a short ram links the arm to the rear magazine.
    const pin = Math.min(.178*k, pivot*.43);
    b.cylb(kit.mech,pin,.676*k,.021*k,[x,pivot,s*(z-.389*k)],side,24);
    b.cylb(kit.joint,pin*.72,.042*k,.009*k,[x,pivot,s*(z+.281*k)],side,20);
    b.cylb(kit.armor2,pin*.56,.034*k,.009*k,[x,pivot,s*(z+.32*k)],side,12);
    if (fine) {
      piston(b,kit,[-.856*k,.443*k,outer],[x-.04*k,pivot,outer+s*.081*k],.049*k,.6,true);
      for (const a of [0,1,2,3,4,5]) {
        const u = a*Math.PI/3;
        b.cyl(kit.steel,.018*k,.018*k,.022*k,[x+Math.cos(u)*pin*.84,
          pivot+Math.sin(u)*pin*.84,s*(z+.29*k)],side,6);
      }
    }
    // Isolated side cassettes. Siege gets tall slide-in power modules,
    // Riot gets low pressure bottles tucked behind the front shoulders.
    const cx = -(back-.226)*k, cz = s*(z-.055*k);
    if (siege) {
      block(b,kit.armor2,cx,.151*k,cz,.728*k,.515*k,.569*k,
        { ch:.093*k, top:[.902,.813], shift:[.037*k,0], bev:.022*k });
      block(b,kit.armor,cx,.704*k,cz,.684*k,.464*k,.11*k,
        {ch:.088*k,top:[.91,.922],bev:.019*k});
      if (fine) {
        recessPanel(b,kit,frame([cx,.811*k,cz],[0,1,0]),.466*k,.253*k,.041*k,{slats:5});
        hose(b,kit,[cx,.433*k,outer],[-.526*k,.303*k,outer+s*.017*k],.031*k,.125);
      }
    } else {
      const centre = .426*k;
      b.cylb(kit.metal,.246*k,.824*k,.069*k,[cx-.498*k,centre,cz],'x',20);
      for (const dx of [-.38,.068]) {
        b.cylb(kit.trim,.271*k,.083*k,.016*k,[cx+dx*k,centre,cz],'x',20);
      }
      b.cylb(kit.mech,.166*k,.075*k,.021*k,[cx-.536*k,centre,cz],'x',16);
      if (fine) hose(b,kit,[cx-.523*k,centre,cz],[-.417*k,.264*k,outer],.035*k,.153);
    }
  }
  // The panoramic sight looks along the outer shoulder, away from both
  // weapon paths. The inner end of that shoulder carries the power run.
  if (siege) director(b,kit,-.713*k,.614*k,-z,.216*k);
  else sight(b,kit,[-.393*k,.722*k,-z],.345*k,kit.armor2);
}
