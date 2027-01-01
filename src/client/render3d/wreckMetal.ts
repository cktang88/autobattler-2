// All wreck sections share the same impact frame. Encode integer fields in
// the existing instance colour so each gun, track and turret can use it
// without cloning geometry or introducing another attribute stream.
import type { DeathKind, WreckLevel } from '../../shared/sim/types.ts';

const KIND: Record<DeathKind, number> = { kinetic:0, energy:1, explosive:2, fire:3, crush:4 };

export function breachData(x:number, z:number, radius:number, direction:number, level:WreckLevel, kind:DeathKind, seed:number) {
  // A 16-bit coordinate covers [-64,192) at 1/256 cell precision. Even
  // detached pieces beyond the largest field fall within this interval.
  const coord = (v:number) => Math.min(65535, Math.max(0,Math.round((v+64)*256)));
  return {
    x: coord(x) + 65536*(4*KIND[kind]+level),
    z: coord(z) + 65536*(Math.round(direction*128/Math.PI)&255),
    material: 65536*Math.max(1,Math.min(255,Math.round(radius*64))) + 256*(Math.floor(seed*256)&255),
  };
}

export const CHAR_VERT_DECL = '\nvarying vec3 vChP, vChN; flat varying vec4 vChData;';
export const CHAR_VERTEX = /* glsl */ `
  #include <begin_vertex>
  #if defined(USE_INSTANCING_COLOR) && defined(USE_INSTANCING)
    vec3 data = floor(instanceColor + .01);
    vec3 code = floor(data / 65536.);
    vec3 local = data - code*65536.;
    vec2 point = local.xy / 256. - 64.;
    float kind = floor(code.x*.25);
    float level = code.x - kind*4.;
    float seed = floor(local.z / 256.);
    float heat = (local.z - seed*256.)/255.;
    float angle = code.y * .024543692606;
    vec2 axis = vec2(cos(angle),sin(angle));
    float radius = max(.06,code.z/64.);
    vec3 p = (instanceMatrix*vec4(transformed,1.)).xyz;
    vec2 off = p.xz-point;
    vChP = vec3(dot(off,axis),dot(off,vec2(-axis.y,axis.x)),p.y)/radius;
    vChData = vec4(kind,level,heat,seed/256.);
    // A pressure dent rolls up into an out-turned lip. Apply identical
    // world-space displacement to adjoining parts even across scaled joints.
    float r = dot(vChP.xy,vChP.xy);
    if (r < 2.25 && p.y > 0.) {
      float roll = 1.-smoothstep(.0,1.4,r);
      float lip = max(0.,1.-abs(r-.74)*2.8);
      float d = (lip*.14-roll*.36)*radius * (kind == 3. ? .1 : kind == 2. ? 1. : .57);
      mat3 basis = mat3(instanceMatrix);
      vec3 scale2 = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
      transformed += vec3(basis[0].y,basis[1].y,basis[2].y) * clamp(d,-p.y*.7,p.y*.32)/max(scale2,vec3(.000001));
    }
  #else
    vChP=vec3(3.); vChData=vec4(0.);
  #endif
`;

export const CHAR_FRAG_DECL = /* glsl */ `
  #define WRECK_METAL
  varying vec3 vChP, vChN;
  flat varying vec4 vChData;
  uniform sampler2D chNoise;
`;
export const CHAR_COLOR = /* glsl */ `
  float chKind = vChData.x, chLv = vChData.y, chHeat = vChData.z;
  vec2 chUV = vChP.xy + vec2(.37,-.53)*vChP.z + vChData.w*19.;
  float chGrain = texture2D(chNoise,chUV*.23).r;
  float chPit = texture2D(chNoise,chUV*1.82).r;
  float chRough = (chGrain-.5)*.81 + (chPit-.5)*.46;
  vec2 chD = vChP.xy;
  // Local axes run from the attacker into the wreck. A penetrator punches
  // a channel. A beam scores a narrow oblique kerf. Blast tears a wide
  // irregular crater. Fuel fires cook the deck without cutting steel.
  if (chKind == 0.) chD *= vec2(.72,1.75);
  if (chKind == 1.) chD = vec2(.58*chD.x,4.*(chD.y-.32*chD.x+.16*vChP.z-.22));
  if (chKind == 4.) chD *= vec2(1.5,.8);
  float chRange = length(chD);
  float chScar = chRange + chRough * (chKind == 2. ? 1.28 : .7);
  float chAA = clamp(fwidth(chRange)*.45,.025,.38);
  float chEdge = chScar - (chKind == 2. ? .87 : .64);
  float chVoid = 1.-smoothstep(-chAA,chAA,chEdge);
  float chRim = 1.-smoothstep(.0,.16+chAA,abs(chEdge));
  if (chKind == 3.) { chVoid = 0.; chRim = 0.; }
  if (chKind == 4.) chVoid *= .42;
  float chTop = smoothstep(-.3,.92,vChN.y);
  float chBurn = 1.-smoothstep(.49,2.5,chScar);
  float chChar = .29+.15*chLv + (chKind == 3. ? .32 : 0.);
  float chSoot = clamp(chChar + chTop*.14 + chRough*.49 + .53*chBurn, .1, .97);
  float chL = dot(diffuseColor.rgb,vec3(.299,.587,.114));
  // Preserve unburned plate boundaries. Oxidised blue steel becomes a
  // brown heat tint, bright bare metal then an unlit recessed interior.
  vec3 chC = mix(vec3(chL),diffuseColor.rgb,.36) * .86;
  chC = mix(chC,vec3(.024,.022,.021)*(.52+chGrain),chSoot);
  float chOx = chBurn*smoothstep(.55,.96,chScar);
  float chSteel = chRim*(1.-chVoid)*smoothstep(.2,.64,chPit);
  chC = mix(chC,mix(vec3(.037,.047,.063),vec3(.14,.057,.024),chPit),chOx*.88);
  chC = mix(chC,vec3(.31,.295,.26),chSteel);
  // Distinguish internal scorched ribs and spalled edges from the hole's
  // deepest shadow. A solid black decal hides the shape of a broken deck.
  vec3 chInner = mix(vec3(.008,.006,.004), chC*.33, .17+.36*chPit+.19*chTop);
  diffuseColor.rgb = mix(chC,chInner,chVoid);
`;
export const CHAR_EMBER = /* glsl */ `
  float chK = chHeat*chHeat;
  float chVent = chRim * (chKind == 1. ? 2.8 : 1.6) + chVoid*.12;
  if (chKind == 3.) chVent = chTop*chBurn*smoothstep(.53,.73,chGrain)*(.3+chPit);
  // Concentrate the remaining heat at the rupture, just a few red
  // islands on the darkening lip by the end of the cooling period.
  float chGlow = chK*chVent*(.21+chPit)*smoothstep(-.03,.42,chPit+chHeat*.35);
  totalEmissiveRadiance = vec3(3.5,.12+chK*.72,.09*chK)*chGlow + diffuseColor.rgb*.097;
  #include <lights_fragment_begin>
`;
