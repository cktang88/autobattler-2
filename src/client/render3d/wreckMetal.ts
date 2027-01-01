// All wreck sections share the same impact frame. Encode integer fields in
// the existing instance colour so each gun, track and turret can use it
// without cloning geometry or introducing another attribute stream.
import type { DeathKind, WreckLevel } from '../../shared/sim/types.ts';

// A brief strike on thin stock melts a pocket. A continuous cutter
// retains the same kerf as the live rig, including its inclination.
type Breach = DeathKind | 'melt';
const KIND: Record<Breach, number> = { kinetic:0, energy:1, explosive:2, fire:3, crush:4, melt:5 };

// A 16-bit coordinate covers [-64,192) at 1/256 cell precision.
function coord(v:number) { return Math.min(65535, Math.max(0,Math.round((v+64)*256))); }

export function breachData(x:number, z:number, radius:number, direction:number, level:WreckLevel, kind:Breach, seed:number) {
  return {
    x: coord(x) + 65536*(4*KIND[kind]+level),
    z: coord(z) + 65536*(Math.round(direction*128/Math.PI)&255),
    material: 65536*Math.max(1,Math.min(255,Math.round(radius*64))) + 256*(Math.floor(seed*256)&255),
  };
}

// For a known entry, tag 6 replaces the random phase with plate height.
// The shaft is bounded in three dimensions even when a raised gun and
// the knee below it overlap in plan. Keep the original angle and severity.
export function seatPuncture(data:ReturnType<typeof breachData>, p:{x:number;y:number;z:number}) {
  data.x=coord(p.x) + (data.x&0x30000) + (6<<18);
  data.z=coord(p.z) + (data.z&0xff0000);
  data.material=(data.material&0xff0000) + 256*Math.max(0,Math.min(255,Math.round((p.y+2)*16)));
}

// Bits 21..23 of the first float are spare. Count down so the settled
// word stays identical to an old wreck loaded directly from a replay.
export function openingWord(x:number, age:number) {
  return age<.12 ? x + Math.round(7*(1-age/.12))*0x200000 : x;
}

export const CHAR_VERT_DECL = /* glsl */ `
  varying vec3 vChP, vChN;
  flat varying vec4 vChData;
  #ifndef MECHANISM
    attribute vec4 machine;
  #endif
`;
export const CHAR_VERTEX = /* glsl */ `
  #include <begin_vertex>
  #if defined(USE_INSTANCING_COLOR) && defined(USE_INSTANCING)
    vec3 data = floor(abs(instanceColor) + .01);
    vec3 code = floor(data / 65536.);
    vec3 local = data - code*65536.;
    vec2 point = local.xy / 256. - 64.;
    if (instanceColor.z < 0.) {
      // A sliding exchanger still has pressure in its lift cylinder.
      // The existing actuator attribute holds its full travel.
      vec2 low = mod(local.xy,4.);
      point += (1.5-low)/256.;
      if (machine.x == 32.) transformed += machine.yzw*(low.x+4.*low.y)/(15.*2048.);
    }
    float fresh = floor(code.x/32.);
    code.x -= fresh*32.;
    float kind = floor(code.x*.25);
    float level = code.x - kind*4.;
    float seed = floor(local.z / 256.);
    float heat = (local.z - seed*256.)/255.;
    float angle = code.y * .024543692606;
    vec2 axis = vec2(cos(angle),sin(angle));
    float radius = max(.06,code.z/64.);
    vec3 p = (instanceMatrix*vec4(transformed,1.)).xyz;
    vec2 off = p.xz-point;
    float depth = 0.;
    if (kind == 6.) {
      depth = p.y + 2. - seed/16.;
      seed = fract(code.y*.618034+code.z*.31831)*256.;
      // Express the plate normal in the same impact frame as the
      // channel. Keep y vertical for the soot and sky response.
      vChN.xz = vec2(dot(vChN.xz,axis),dot(vChN.xz,vec2(-axis.y,axis.x)));
    }
    vChP = vec3(dot(off,axis),dot(off,vec2(-axis.y,axis.x)),kind==6.?depth:p.y)/radius;
    vChData = vec4(kind,level+fresh*.125,heat,seed/256.);
    // A pressure dent rolls up into an out-turned lip. Apply identical
    // world-space displacement to adjoining parts even across scaled joints.
    float r = dot(vChP.xy,vChP.xy) + (depth/radius)*(depth/radius);
    if (r < 2.25 && p.y > 0.) {
      float roll = 1.-smoothstep(.0,1.4,r);
      float lip = max(0.,1.-abs(r-.74)*2.8);
      float d = (lip*.14-roll*.36)*radius * (kind == 3. ? .1 : kind == 2. ? 1. : .57);
      d *= 1.-smoothstep(3.,7.,fresh);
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
  float chKind = vChData.x, chLv = floor(vChData.y), chHeat = vChData.z;
  vec2 chUV = vChP.xy + vec2(.37,-.53)*vChP.z + vChData.w*19.;
  float chGrain = texture2D(chNoise,chUV*.23).r;
  float chPit = texture2D(chNoise,chUV*1.82).r;
  float chRough = (chGrain-.5)*.81 + (chPit-.5)*.46;
  vec2 chD = vChP.xy;
  // Local axes run from the attacker into the wreck. A penetrator punches
  // a channel. A beam scores a narrow oblique kerf. Blast tears a wide
  // irregular crater. Fuel fires cook the deck without cutting steel.
  if (chKind == 0. || chKind == 6.) chD *= vec2(.72,1.75);
  if (chKind == 1.) chD = vec2(.58*chD.x,4.*(chD.y-.32*chD.x+.16*vChP.z-.22));
  if (chKind == 4.) chD *= vec2(1.5,.8);
  if (chKind == 5.) {
    // From a punched pit to a glancing gouge. Follow the incident
    // ray across the deck and taper down at the far side.
    float sweep = fract(vChData.w*9.1+.11);
    float bias = vChData.w*2.-1.;
    float run = max(0., chD.x-.19);
    chD.y -= bias*(.56*chD.x-.49*run) + .31*chRough;
    chD.y *= (1.44+2.21*sweep)*(1.+.38*run);
    chD.x *= 1.02-.56*sweep;
  }
  float chRange = length(vec3(chD,chKind == 6. ? 1.45*vChP.z : 0.));
  float chScar = chRange + chRough * (chKind == 2. ? 1.28 : .7);
  float chAA = clamp(fwidth(chRange)*.45,.025,.38);
  float chEdge = chScar - (chKind == 2. ? .87 : .64);
  float chVoid = 1.-smoothstep(-chAA,chAA,chEdge);
  float chRim = 1.-smoothstep(.0,.16+chAA,abs(chEdge));
  if (chKind == 3.) { chVoid = 0.; chRim = 0.; }
  if (chKind == 4.) chVoid *= .42;
  // On light stock the ribs behind the opening remain visible even
  // after the glow fades. Break up the rim over surviving hardware.
  if (chKind == 5.) {
    chVoid *= .36 + .42*chPit;
    chRim *= .47 + .51*chGrain;
  }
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
  float chFold = 0.;
  if (chKind == 6. && chVoid > 0.) {
    // A rib turned into the shaft catches light from its opposite wall.
    // Leave the centre in shadow and reveal the sheared stock at the lip.
    float facing = clamp(-2.4*dot(vChN.zy,vec2(chD.y,1.45*vChP.z)),0.,1.);
    float shelf = smoothstep(.13,.58,chScar+.16*(chPit-.5));
    chFold = (.22+.78*shelf)*clamp(.13+.39*(1.-abs(vChN.x))+.64*facing+.23*chPit,0.,1.);
    chInner = mix(chInner,vec3(.102,.086,.069)*(.57+.86*chPit),chFold);
    chSteel = max(chSteel,chVoid*chFold*.51*smoothstep(.3,.7,chPit));
  }
  if (vChData.y > chLv) {
    // The lip folds first. Scorch spreads out from the rupture, catching
    // rough pockets early and muting the paint and its reflection together.
    float age = 1.-(vChData.y-chLv)*(8./7.);
    float lag = clamp(.28*(1.-chBurn)+.22*chRough,0.,.33);
    float soot = smoothstep(lag,lag+.67,age);
    float split = smoothstep(0.,.57,age);
    chC = mix(diffuseColor.rgb,chC,soot);
    chSoot *= soot;
    chSteel *= soot;
    chVoid *= split;
    chHeat *= split;
  }
  diffuseColor.rgb = mix(chC,chInner,chVoid);
`;
export const CHAR_EMBER = /* glsl */ `
  float chK = chHeat*chHeat;
  float chVent = chRim * (chKind == 1. ? 2.8 : 1.6) + chVoid*.12;
  vec3 chBounce = vec3(0.);
  if (chKind == 6.) {
    // Use the contrast between the two wear scales here. Their sum
    // already cuts the contour and would trace a continuous glowing ring.
    float torn = smoothstep(.32,.72,.46+.87*(chPit-chGrain)+.14*vChN.y-.23*vChP.z);
    chVent = chRim*(.06+1.58*torn);
    chBounce = vec3(1.04,.227,.039)*chK*chVoid*chFold*(.44+.93*chGrain);
    // Preserve a portion of the actual light on exposed facets even
    // when the last internal reflection dies out.
    chVoid *= 1.-.68*chFold;
  }
  if (chKind == 3.) chVent = chTop*chBurn*smoothstep(.53,.73,chGrain)*(.3+chPit);
  if (chKind == 5.) {
    // Heat lingers in the rough exit edge. Leave islands of hot metal
    // between the cooling sections instead of outlining the whole cut.
    float molten = smoothstep(.37,.76,.62*chPit+.38*chGrain+.19*vChP.x);
    chVent = chRim*(.19+2.48*molten) + chVoid*.22*molten;
  }
  // Concentrate the remaining heat at the rupture, just a few red
  // islands on the darkening lip by the end of the cooling period.
  float chGlow = chK*chVent*(.21+chPit)*smoothstep(-.03,.42,chPit+chHeat*.35);
  totalEmissiveRadiance = vec3(3.5,.12+chK*.72,.09*chK)*chGlow + chBounce + diffuseColor.rgb*.097;
  #include <lights_fragment_begin>
`;
