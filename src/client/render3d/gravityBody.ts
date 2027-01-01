import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ShellLook } from './fx3d.ts';

/** One indexed gravity-store batch. The ejector gives us the installed
 * centre, axis, length and calibre. The rack in foundry/guns.ts carries
 * the same four diagonal tail vanes and tapered afterbody. */
export const STORE_PAINT = { iron: 8, heavy: 9, electric: 10, dispenser: 11, stunDispenser: 12 } as const;

// The loaded finish travels with its casing, independent of damage buffs.
// Enamel is a dielectric. Only the two powered collar designs emit in
// the shader. The vane travel in iGlow.w must never light a bomb's nose.
const finish = (pat: number, body: ShellLook['body'], band: ShellLook['band']): ShellLook =>
  ({ pat, body, band, glow: [0, 0, 0], heat: 0 });
export const STORE_FINISH: Readonly<Record<string, ShellLook>> = {
  bombs: finish(STORE_PAINT.iron, [.164,.181,.102], [.77,.47,.07]),
  heavybomb: finish(STORE_PAINT.heavy, [.119,.158,.19], [.79,.422,.105]),
  clusterbombs: finish(STORE_PAINT.dispenser, [.19,.224,.233], [.76,.45,.092]),
  stunbomb: finish(STORE_PAINT.electric, [.115,.158,.219], [.19,.48,1.1]),
  empbomb: finish(STORE_PAINT.electric, [.157,.197,.247], [.23,.55,1.04]),
  stuncluster: finish(STORE_PAINT.stunDispenser, [.168,.22,.247], [.19,.48,1.1]),
};

export function gravityGeometry(): T.BufferGeometry {
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, part: number) {
    const n = g.attributes.position.count;
    g.deleteAttribute('uv');
    if (!g.index) g.setIndex(Array.from({length:n},(_,i)=>i));
    g.setAttribute('part',new T.BufferAttribute(new Float32Array(n).fill(part),1));
    parts.push(g);
  }
  // X = -.5 at the recessed base plug, +.5 at the flat fuze cap.
  const casing = [
    [-.478,0],[-.478,.199],[-.5,.242],[-.5,.318],[-.486,.35],[-.47,.35],
    [-.359,.489],[-.35,.5],[-.342,.512],[-.324,.512],[-.319,.5],
    [.185,.5],[.224,.488],[.314,.397],[.392,.284],[.457,.164],
    [.479,.104],[.482,.109],[.497,.088],[.5,.071],[.5,0],
  ];
  add(new T.LatheGeometry(casing.map(([x,r])=>new T.Vector2(r,x)),18).rotateZ(-Math.PI/2),0);

  // A swept, clipped nose on each fin, with a load-bearing root rail.
  const shape = new T.Shape();
  shape.moveTo(-.471,.336);
  shape.lineTo(-.302,.426);
  shape.lineTo(-.346,.569);
  shape.lineTo(-.404,.7);
  shape.lineTo(-.48,.7);
  shape.lineTo(-.48,.406);
  shape.closePath();
  const vane = new T.ExtrudeGeometry(shape,{depth:.044,bevelEnabled:false}).translate(0,0,-.022);
  // Sliding inserts nest inside the root fairings. They extend together
  // after the tail clears the bay and retain an overlap at full travel.
  const tab = new T.Shape();
  tab.moveTo(-.472,.292);
  tab.lineTo(-.394,.292);
  tab.lineTo(-.414,.576);
  tab.lineTo(-.445,.696);
  tab.lineTo(-.472,.696);
  tab.closePath();
  const extension = new T.ExtrudeGeometry(tab,{depth:.023,bevelEnabled:false}).translate(0,0,-.0115);
  const rail = new T.CylinderGeometry(.036,.029,.164,7).rotateZ(-Math.PI/2)
    .rotateZ(.73).translate(-.398,.446,0);
  for(let i=0;i<4;i++){
    const angle=(i+.5)*Math.PI/2;
    add(vane.clone().rotateX(angle),1);
    add(rail.clone().rotateX(angle),2);
    add(extension.clone().rotateX(angle),3);
  }
  return mergeGeometries(parts);
}

export const VANE_TRAVEL = .367;
export function vaneDeployment(fall:number, diameter:number) {
  return T.MathUtils.smoothstep(fall,diameter*.85,diameter*2.45);
}

/** Keep the diagonal fins on their rack bearings until clear of the doors.
 * The tail then slowly rolls the case. Submunitions tumble independently. */
export function gravityRoll(q:number, age:number, seed:number, separated:boolean) {
  if (separated) return age*3+seed;
  return T.MathUtils.smoothstep(q,.2,.91) * (seed-Math.PI) * .22;
}

// The cluster dispenser is cylindrical to its petalled shoulder. Standard
// bombs have a longer ogive. Neither stretches past the installed fuze.
export const gravityProfile = /* glsl */ `
if (part == 3.0 && iBand.w >= ${STORE_PAINT.iron}.0 && iBand.w <= ${STORE_PAINT.stunDispenser}.0) {
  transformed.yz += sign(position.yz) * .70710678 * (${VANE_TRAVEL} * iGlow.w);
}
if (iBand.w == ${STORE_PAINT.dispenser}.0 || iBand.w == ${STORE_PAINT.stunDispenser}.0) {
  transformed.x += (.5-position.x)*.64*smoothstep(.185,.31,position.x);
}`;

/** Matte painted case, dark fins and bright machined edges. Filter the
 * stripe across a pixel so tiny salvos don't glitter in the distance. */
export const gravityFinish = /* glsl */ `
  bool cluster = shPat >= ${STORE_PAINT.dispenser};
  bool electric = shPat == ${STORE_PAINT.electric} || shPat == ${STORE_PAINT.stunDispenser};
  bool heavy = shPat == ${STORE_PAINT.heavy};
  float joint = cluster ? .298 : heavy ? .252 : .178;
  float tail = 1.0 - smoothstep(-.337,-.318,shX);
  // A large penetrator has a steel forebody and wider reinforcing
  // bands. A dispenser retains its painted cylindrical opening panels.
  float nose = smoothstep(joint,joint+.025,shX);
  float collar = min(1.0,shellBand(shX,-.335,heavy ? .023 : .013,shPixel)
                     + shellBand(shX,joint,heavy ? .018 : .011,shPixel));
  float plug = (1.0-step(.227,length(vLoc.yz))) * (1.0-step(-.46,shX));
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.127,.144,.155),tail);
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.363,.389,.406),nose);
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.617,.661,.674),collar);
  vec3 vane = vPart>2.5 ? vec3(.209,.232,.256) : vPart>1.5 ? vec3(.438,.452,.464) : vec3(.048,.056,.065);
  diffuseColor.rgb = mix(diffuseColor.rgb,vane,shFin);
  shM = shellBand(shX,joint-.056,heavy ? .026 : .018,shPixel) * (1.0-shFin);
  shDark = .82*plug + (.72*shellBand(shX,joint-.022,.006,shPixel) +
      .83*shellBand(shX,-.306,.006,shPixel) + .62*shellBand(shX,.432,.005,shPixel) +
      .77*smoothstep(.455,.478,shX))*(1.0-shFin);
  shStoreSteel = mix(max(max(tail,nose),collar),vPart>1.5 ? .79 : .18,shFin);
  // The heavy casing has a pair of recessed side channels under the
  // control rails. Integrate both edges over the fragment footprint.
  if (heavy) {
    float dy = max(.001,fwidth(vLoc.y));
    float rail = shellBand(shX,-.073,.202,shPixel);
    float flange = rail * shellBand(vLoc.y,-.083,.088,dy);
    float lip = rail * shellBand(vLoc.y,-.008,.016,dy);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.056,.071,.08),flange);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.435,.48,.487),lip);
    shStoreSteel = max(shStoreSteel,max(flange*.7,lip));
  }
  if (cluster) {
    float seam = smoothstep(.963,1.0,cos(shA*6.0)) * (1.0-smoothstep(.014,.044,shPixel));
    shDark = max(shDark,seam*.67*step(-.295,shX)*(1.0-step(.205,shX)));
  }
  if (electric) {
    // A brief surface discharge crosses the insulator between the two
    // live collars. Keep it in case space through separation and roll.
    float coils = shellBand(shX,-.116,.012,shPixel) + shellBand(shX,-.061,.012,shPixel);
    float phase = uTime*14.0 + vSeed;
    float charge = smoothstep(.05,.96,sin(phase));
    float bridge = shellBand(shX,-.0885,.016,shPixel);
    float line = cos(shA*3.0 + vSeed + .21*sin(shX*240.0+phase*5.0));
    float arc = bridge*charge*smoothstep(.935,.995,line)*(1.0-smoothstep(.01,.033,shPixel));
    shE = shM*.19 + coils*(.51+.69*charge) + arc*3.7;
    shM += coils + arc;
    shDark = max(shDark,.78*bridge*(1.0-arc));
  }`;
