import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A motor uses the same instanced shell pass as ballistic ammunition.
// Local +X points downrange. Length and diameter scale independently.
export const MOTOR_PAINT = { rocket: 5, guided: 7, mlrs: 13 } as const;

/** Recessed nozzle, boat tail, constant-diameter motor, fuze seat and
 * seeker dome. Keep the lathe indexed even when drawing a full salvo. */
export function motorGeometry(): THREE.BufferGeometry {
  const profile = [
    [.036,0],[.036,.17],[0,.29],[0,.355],[.038,.465],[.054,.5],
    [.216,.5],[.221,.478],[.227,.478],[.232,.5],
    [.745,.5],[.75,.481],[.758,.481],[.763,.5],[.803,.49],
    [.874,.42],[.879,.434],[.884,.43],[.888,.407],
    [.924,.369],[.957,.296],[.985,.19],[.994,.143],[1,.061],[1,0],
  ];
  const body = new THREE.LatheGeometry(profile.map(([x,r]) => new THREE.Vector2(r,x-.5)),16)
    .rotateZ(-Math.PI/2);
  const parts: THREE.BufferGeometry[] = [];
  function add(g: THREE.BufferGeometry, part: number) {
    g.deleteAttribute('uv');
    const count = g.attributes.position.count;
    if (!g.index) g.setIndex(Array.from({length:count},(_,i)=>i));
    g.setAttribute('part',new THREE.BufferAttribute(new Float32Array(count).fill(part),1));
    parts.push(g);
  }
  add(body,0);
  // The aft bank is common to both motors. Guidance vanes remain
  // recessed on unguided rounds. Both fold under the same skin.
  for (const [part, root, chord, sweep, span] of [
    [1,-.429,.16,.106,1.088],
    [2,-.051,.139,.09,.869],
  ]) {
    const shape = new THREE.Shape();
    shape.moveTo(root,.418);
    shape.lineTo(root+chord,.418);
    shape.lineTo(root+chord-sweep,span);
    shape.lineTo(root-.017,span);
    shape.closePath();
    const blade = new THREE.ExtrudeGeometry(shape,{depth:.047,bevelEnabled:false}).translate(0,0,-.0235);
    for (let i=0; i<4; ++i) add(blade.clone().rotateX((i+.5)*Math.PI/2),part);
  }
  return mergeGeometries(parts);
}

// iGlow.w is signed. While negative, the fragment shader clips the
// captive length. Once the tail clears, it carries the deployment stroke.
// A flat on the 16-sided cylinder lies .490 diameters from the axis.
export const deployVanes = /* glsl */ `
bool unguided = iBand.w == ${MOTOR_PAINT.rocket}.0 || iBand.w == ${MOTOR_PAINT.mlrs}.0;
if (unguided || iBand.w == ${MOTOR_PAINT.guided}.0) {
  if (part > .5) {
    bool forward = part > 1.5;
    float open = forward && unguided ? 0.0 :
      smoothstep(forward ? .23 : .0, forward ? 1.0 : .82, iGlow.w);
    float radial = length(position.yz);
    float folded = max(0.0, radial - .472) * (1.0 - open);
    transformed.yz *= 1.0 - folded / radial;
    transformed.x += folded * .137;
  } else if (unguided) {
    transformed.yz *= 1.0 - .51 * smoothstep(.267,.5,position.x);
  }
}`;

/** Match the four diagonal vane pockets and the turned nose of the
 * loaded store. Only resolve the tooling when a motor spans many pixels. */
export const motorFinish = /* glsl */ `
  bool seeker = shPat == ${MOTOR_PAINT.guided};
  float ferrule = shellBand(shX,-.431,.004,shPixel) +
                  shellBand(shX,-.276,.004,shPixel) +
                  shellBand(shX,.251,.006,shPixel);
  if (seeker) {
    // Preserve the loaded ceramic radome, gasket and much smaller lens
    // during ejection. Filter the boundaries at the shell's pixel scale.
    float tipAA = max(.001,.5*shPixel);
    float nose = smoothstep(.378-tipAA,.378+tipAA,shX);
    shLens = smoothstep(.492-tipAA,.492+tipAA,shX);
    shCeramic = nose - shLens;
    ferrule += shellBand(shX,.487,.004,shPixel);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.503,.468,.366),shCeramic);
  }
  float nozzle = 1.0 - smoothstep(-.474,-.436,shX);
  float steel = max(nozzle,shFin);
  // Measure distance from the nearest of the two diagonal planes
  // through the shaft. This is continuous across the seam of the lathe.
  float seat = .70710678 * (abs(vLoc.y)-abs(vLoc.z));
  float pitch = max(.001,.70710678*(shRadial.x+shRadial.y));
  float detail = (1.-smoothstep(.033,.109,pitch))*(1.-smoothstep(.01,.04,shPixel));
  float dark = 0.;
  if (detail > 0. && shFin < .5) {
    // Two banks of narrow folded blades. Their edges part as each
    // blade rises, revealing the dark pocket behind the hinge.
    float aft = shellBand(shX,-.3475,.0815,shPixel);
    float fore = seeker ? shellBand(shX,.020,.071,shPixel) : 0.;
    float slot = (aft+fore)*shellBand(seat,0.,.057,pitch);
    float folded = aft*(1.-smoothstep(0.,.82,vGlow.w))+
                   fore*(1.-smoothstep(.23,1.,vGlow.w));
    float hinge = shellBand(shX,-.413,.01,shPixel) +
                  (seeker ? shellBand(shX,-.036,.01,shPixel) : 0.);
    float blade = min(slot,folded*shellBand(seat,0.,.026,pitch)+
                     hinge*shellBand(seat,0.,.04,pitch));
    dark = .94*detail*(slot-blade);
    ferrule += detail*blade;
    // The service cover follows the curvature between adjacent blades.
    // A catch at either end interrupts the narrow rolled edge.
    float side = min(abs(vLoc.z),abs(vLoc.y));
    float cover = shellBand(shX,-.154,.082,shPixel);
    float field = shellBand(side,0.,.112,pitch);
    float lip = cover*shellBand(side,.111,.012,pitch);
    float latch = shellBand(abs(shX+.154),.067,.006,shPixel)*shellBand(side,0.,.036,pitch);
    float seam = shellBand(abs(shX+.154),.083,.003,shPixel)*field;
    dark += detail*(.72*seam+cover*shellBand(side,.089,.009,pitch)*.68);
    diffuseColor.rgb *= 1.+detail*(.28*cover*field+.32*shellBand(shX,.317,.046,shPixel));
    ferrule += detail*(.63*lip+latch);
    // A split collar seats the ceramic. Recess the retainers in that
    // collar and in the joint behind the guidance electronics.
    float neck = shellBand(shX,.381,.006,shPixel);
    float fasteners = shellBand(min(side,abs(seat)),0.,.022,pitch);
    ferrule += detail*(neck+.38*shellBand(shX,.265,.005,shPixel));
    dark += detail*fasteners*(neck+shellBand(shX,.252,.006,shPixel))*.93;
    if (seeker) {
      // The service plug is on the port and starboard cheeks. Its rim
      // retains a metal highlight while the aperture falls into shadow.
      float px = max(pitch,8.*shPixel);
      float port = length(vec2((shX-.307)*8.,vLoc.y-.024));
      float rim = shellBand(port,.054,.012,px);
      float recess = shellBand(port,0.,.041,px);
      float lock = shellBand(port,0.,.016,px);
      float clear = 1.-smoothstep(.03,.074,px);
      ferrule += detail*clear*(rim+.63*lock);
      dark += detail*clear*.94*(recess-lock);
    }
  }
  // A broad yellow identification band stays visible on cold MLRS
  // rounds crossing the train roof before the motor ignites.
  shM = shellBand(shX,.188,shPat == ${MOTOR_PAINT.mlrs} ? .052 : .013,shPixel) * (1.0 - shFin);
  ferrule = clamp(ferrule,0.,1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.37,.39,.395), ferrule);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.084,.098,.116), steel);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.036,.049), shLens);
  shStoreSteel = mix(.41,1.,max(steel,ferrule))*(1.-shM);
  shDark = max(dark,shellBand(shX,.39,.004,shPixel)*.84 + shellBand(shX,-.305,.006,shPixel)*.6);`;
