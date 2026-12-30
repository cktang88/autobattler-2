import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** One indexed gravity-store batch. The ejector gives us the installed
 * centre, axis, length and calibre. The rack in foundry/guns.ts carries
 * the same four diagonal tail vanes and tapered afterbody. */
export const STORE_PAINT = { iron: 8, heavy: 9, electric: 10, dispenser: 11, stunDispenser: 12 } as const;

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
  float joint = cluster ? .298 : shPat == ${STORE_PAINT.heavy} ? .252 : .178;
  float tail = 1.0 - smoothstep(-.337,-.318,shX);
  float metal = max(tail, smoothstep(cluster ? .473 : .451,.485,shX));
  float collar = shellBand(shX,-.335,.011,shPixel) + shellBand(shX,joint,.007,shPixel);
  float plug = (1.0-step(.227,length(vLoc.yz))) * (1.0-step(-.46,shX));
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.152,.168,.18),metal);
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.32,.341,.35),min(1.0,collar));
  vec3 vane = vPart>2.5 ? vec3(.084,.102,.124) : vPart>1.5 ? vec3(.257,.267,.27) : vec3(.05,.061,.072);
  diffuseColor.rgb = mix(diffuseColor.rgb,vane,shFin);
  shM = shellBand(shX,joint-.049,.012,shPixel) * (1.0-shFin);
  shDark = .82*plug + (.62*shellBand(shX,joint-.011,.005,shPixel) +
      .83*shellBand(shX,-.318,.004,shPixel))*(1.0-shFin);
  if (cluster) {
    float seam = smoothstep(.963,1.0,cos(shA*6.0));
    shDark += seam*.58*step(-.312,shX)*(1.0-step(.238,shX));
  }
  if (electric) {
    shM += shellBand(shX,-.116,.012,shPixel) + shellBand(shX,-.061,.012,shPixel);
    shE = shM * (.18+.1*sin(uTime*12.0+vSeed));
  }`;
