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
    [.745,.5],[.75,.481],[.758,.481],[.763,.5],[.803,.49],
    [.878,.42],[.924,.369],[.957,.296],[.985,.19],[.994,.143],[1,.061],[1,0],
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

/** A single filtered recognition stripe. The nozzle, ferrules and steel
 * control surfaces take their light from the scene, including at launch. */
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
  // A broad yellow identification band stays visible on cold MLRS
  // rounds crossing the train roof before the motor ignites.
  shM = shellBand(shX,.188,shPat == ${MOTOR_PAINT.mlrs} ? .052 : .013,shPixel) * (1.0 - shFin);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.31,.33,.33), clamp(ferrule,0.0,1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.051,.063,.078), max(shFin,nozzle));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.036,.049), shLens);
  shDark = shellBand(shX,.386,.004,shPixel)*.84 + shellBand(shX,-.305,.006,shPixel)*.6;`;
