// A common traverse bearing under a single gun or a matched pair. Keep the
// large shapes at battle LOD. The outer cheeks carry the weapon's services.
import { Group } from 'three';
import type { ModuleDef } from '../../../shared/types.ts';
import { Bld, geoDetail } from '../geo.ts';
import type { Kit } from '../materials.ts';
import type { Turret } from '../weapons3d.ts';
import { weldedPlate } from './vehicle-fittings.ts';
import { block } from './shapes.ts';

export function fitBattery(kit: Kit, mod: ModuleDef, main: Turret, mate?: Turret, offset = 0): void {
  // Open remote stations already carry their own yoke, sights and feed
  // boxes. A second set of blast cheeks would obstruct the feed paths.
  if (!mate && ['mg', 'twinmg', 'hmg', 'ac20', 'autocannon', 'ac40'].includes(mod.id)) return;
  const rack = ['rocketPod', 'missileRack', 'mortar', 'artillery'].includes(mod.visual);
  // The single receiver includes its own armoured cheeks and bearing.
  // Only a launch rack needs lateral blast guards above the deck.
  if (!mate && !rack) return;
  const b = new Bld(), r = main.r;
  const lift = mate ? r * 0.26 : 0;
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
  if (rack) for (const side of [-1,1]) {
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
