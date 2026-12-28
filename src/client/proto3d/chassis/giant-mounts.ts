// Battlements for giant weapons. The load path runs from the deck through a saddle
// and a pair of cheeks into the actual pitch axle, including on a rotating torso
// where units3d removes the standard turret yoke. All pieces traverse with the gun.
import type { ModuleDef } from '../../../shared/types.ts';
import { Bld, geoDetail, type V3 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import type { Turret } from '../weapons3d.ts';
import { weldedPlate } from './vehicle-fittings.ts';
import { bx, cbox, shell, drum, ring, openBearing } from '../weapons/wkit.ts';

export function giantMount(t: Turret, kit: Kit, mod: ModuleDef, primary: boolean) {
  if (mod.kind !== 'weapon' || mod.projectile === 'melee' || mod.visual === 'charge') return;
  const { x, y, z } = t.pitch.position;
  const r = t.r;
  const launcher = mod.visual === 'rocketPod' || mod.visual === 'missileRack' || mod.visual === 'cruise';
  const energy = mod.visual === 'rail' || mod.visual === 'gauss' || mod.visual === 'plasma' ||
    mod.visual === 'laser' || mod.visual === 'tesla' || mod.visual === 'heatray' || mod.visual === 'emp';
  // Low and wide beneath launch cells, deep aft of a cannon for its recuperators.
  const large = r > 1, xl = r > 2;
  const width = r * (launcher ? 0.81 : large ? 0.75 : 0.62);
  const back = r * (primary ? 1.1 : 0.87), nose = r * (launcher ? 0.54 : 0.72);
  const h = r * (primary ? 0.58 : 0.48), seat = y - h;
  const b = new Bld();
  if (openBearing(mod, r)) {
    openFork(b, kit, t, mod);
    b.mount(t.yaw);
    t.tris += b.tris;
    return;
  }
  // A deep keel reaches the support even under a small replacement gun.
  shell(b, kit.mech, [
    [x - back, width * 0.66, width * 0.59, h * 0.47],
    [x - back * 0.61, width, width * 0.85, h * 0.64],
    [x + nose * 0.46, width, width * 0.83, h * 0.57],
    [x + nose, width * 0.55, width * 0.46, h * 0.38],
  ], seat - h * 0.18, z);
  // Through-pin tied directly to the trunnions, which stay fixed as the gun elevates.
  const pin = launcher ? y - h * 0.56 : y;
  b.cyl(kit.joint, r * 0.103, r * 0.103, 2 * width + r * 0.26, [x, pin, z - width - r * 0.13], 'z', 10);
  for (const s of [-1, 1]) {
    const side = z + s * width, lip = side + s * r * 0.16;
    const height = launcher ? h * 0.61 : h * 1.15;
    // Tapered shoe and bare steel slide sit below the moving barrel.
    shell(b, kit.armor2, [
      [x - back * 0.84, r * 0.1, r * 0.076, height * 0.66],
      [x - r * 0.2, r * 0.164, r * 0.119, height],
      [x + r * 0.16, r * 0.158, r * 0.112, height],
      [x + nose, r * 0.078, r * 0.05, height * 0.48],
    ], seat, side);
    cbox(b, kit.shell, x - r * 0.042, seat + height * 0.38, side + s * r * 0.12,
      r * 0.94, height * 0.45, r * 0.121, r * 0.04, [0, 0, -0.11], 0.85);
    b.cyl(kit.mech, r * 0.153, r * 0.147, r * 0.15, [x, pin, lip - s * r * 0.078], s > 0 ? 'z' : '-z', 12);
    b.cyl(kit.joint, r * 0.09, r * 0.077, r * 0.036,
      [x, pin, lip + s * r * 0.066], s > 0 ? 'z' : '-z', 8);
    const rear = x - back * 0.67, cap = seat + height * 0.75;
    if (launcher) {
      // Paired actuator housings point up toward the forward crossmember.
      b.strut(kit.steel, [x, seat, side], [x + nose * 0.88, seat + height * 0.67, side], r * 0.056, r * 0.056, 8);
      cbox(b, kit.armor, rear, cap, side, r * 0.4, r * 0.2, r * 0.23);
      bx(b, kit.hazard, rear, cap + r * 0.102, side, r * 0.104, r * 0.018, r * 0.194);
    } else if (energy) {
      // Sloped ceramic capacitor jacket with a recessed heat exchanger.
      // Keep the charge indicator small and visible through the side port.
      shell(b, kit.armor, [
        [rear - r * 0.32, r * 0.095, r * 0.076, r * 0.28],
        [rear - r * 0.21, r * 0.16, r * 0.124, r * 0.39],
        [rear + r * 0.17, r * 0.16, r * 0.124, r * 0.39],
        [rear + r * 0.34, r * 0.115, r * 0.082, r * 0.28],
      ], cap - r * 0.2, side);
      cbox(b, kit.mech, rear, cap + r * 0.19, side, r * 0.32, r * 0.021, r * 0.17);
      if (geoDetail() >= 1) {
        for (let i = -2; i <= 2; i++) bx(b, kit.joint, rear + r * 0.054 * i,
          cap + r * 0.2, side, r * 0.021, r * 0.022, r * 0.156, [0, 0, -0.25]);
        bx(b, kit.trim, rear, cap, lip, r * 0.26, r * 0.063, r * 0.018);
        bx(b, kit.plasma, rear - r * 0.076, cap, lip + s * r * 0.011, r * 0.064, r * 0.024, r * 0.01);
      }
    } else {
      // Kinetic guns use long recuperators and an aft ammunition box.
      cbox(b, kit.armor, rear, cap, side, r * 0.51, r * 0.29, r * 0.31);
      b.cyl(kit.joint, r * 0.071, r * 0.071, r * 0.52, [rear, cap, lip], 'x', 8);
      bx(b, kit.hazard, rear, cap + r * 0.147, side, r * 0.12, r * 0.014, r * 0.23);
    }
    if (geoDetail() >= 1 && large) {
      const count = xl ? 5 : 3;
      for (let i = 0; i < count; i++) bx(b, kit.trim, x - r * 0.32 + i * r * 0.089,
        seat + height * 0.42, lip + s * r * 0.016, r * 0.045, height * 0.21, r * 0.023, [0, 0, -0.31]);
    }
  }
  b.mount(t.yaw);
  t.tris += b.tris;
}

// A capital gun carries one fork instead of the standard yoke buried in a
// second armoured box. The gun's measured pivot is already in yaw space.
// Return the side arms inboard under the breech, opening a sight line
// between the actuator, the heel of the fork and the moving receiver.
function openFork(b: Bld, kit: Kit, t: Turret, mod: ModuleDef) {
  const { x, y, z } = t.pitch.position, r = t.r;
  const fine = geoDetail() >= .8, seg = fine ? 20 : 10;
  const rail = mod.visual === 'rail', rotary = mod.visual === 'gatling';
  const energy = rail || mod.visual === 'plasma';
  const reach = rail ? .98 : rotary ? .66 : .81;
  const side = rail ? .59 : mod.visual === 'artillery' ? .752 : rotary ? .664 : .625;
  const at = (a:number, h:number, d:number): V3 => [x+a*r, y+h*r, z+d*r];
  const foot = at(0, -.57, 0);
  shell(b, kit.mech, [
    [x-reach*r, r*.196, r*.163, r*.087],
    [x-r*.416, r*.424, r*.387, r*.197],
    [x+r*.146, r*.452, r*.376, r*.224],
    [x+r*.481, r*.186, r*.113, r*.132],
  ], foot[1], z);
  drum(b, kit.joint, ...at(0, 0, -side-.049), r*.086, r*(side+.049)*2, seg, 'z');
  for (const s of [-1, 1]) {
    const point = (a:number, h:number, d:number) => at(a,h,s*d);
    const origin = point(0,0,side);
    const scale: V3 = [r,r,r*s];
    weldedPlate(b, kit.armor2, origin, scale, [
      [-reach,-.481,-.378,.039,-.292],[-reach*.71,-.526,-.296,.107,-.17],
      [-.278,-.501,-.273,.097,-.088],[-.109,-.473,.051,.094,-.026],
      [.042,-.461,.117,.093],[.154,-.426,.018,.079,-.048],
      [.364,-.44,-.266,.061,-.171],[.427,-.454,-.349,.054,-.306],
    ]);
    weldedPlate(b, kit.shell, origin, scale, [
      [-.534,-.442,-.375,.022,-.024],[-.24,-.439,-.297,.052,.029],
      [-.057,-.387,-.147,.049,.061],[.088,-.334,-.155,.055,.048],
      [.278,-.361,-.271,.028,-.083],
    ]);
    // Flanged trunnion cap, open hydraulic strut and removable aft hinge.
    const a = point(-reach*.724,-.321,side-.131);
    const c = point(-.049,.014,side);
    const m: V3 = [a[0]*.42+c[0]*.58,a[1]*.42+c[1]*.58,a[2]*.42+c[2]*.58];
    b.strut(energy ? kit.hull : kit.joint, a,m,r*.072,r*.064,seg);
    b.strut(kit.steel,m,c,r*.038,r*.038,seg);
    drum(b, kit.joint,a[0],a[1],a[2]-r*.094,r*.079,r*.188,seg,'z');
    drum(b, kit.mech, x,y,origin[2]-r*.111,r*.137,r*.222,seg,'z');
    ring(b, kit.joint, ...point(0,0,side+.114),r*.075,r*.126,r*.036,seg,'z');
    ring(b, kit.steel, ...point(0,0,side+.128),0,r*.051,r*.046,8,'z');
    if (fine) for(let i=0; i<6; i++){
      const angle = i * Math.PI/3;
      ring(b, kit.mech, ...point(.099*Math.cos(angle),.099*Math.sin(angle),side+.131),0,r*.012,r*.011,6,'z');
    }
  }
}
