// The four heavy payloads share Fx3D's lights, particle budgets and battle
// clock. The only persistent state in flight belongs to the projectile.
import { MathUtils, Vector3 } from 'three';
import { RAMPS, type Fx3D } from './fx3d.ts';
import type { Booster } from './booster.ts';
import { gasScale } from './ordnance.ts';

const TAU = Math.PI * 2;
const random = (a: number, b: number) => a + Math.random() * (b - a);
const steam = [.97,.92,.79,.59, .63,.66,.67,.32, .38,.42,.47,0];
const motorSmoke = [.68,.71,.69,.21, .49,.49,.47,.29, .31,.31,.34,0];
const boundary = [.68,.65,.55,.37, .56,.62,.67,.23, .31,.34,.4,0];
const ash = [.52,.23,.094,.28, .096,.079,.068,.82, .212,.203,.207,0];
const front = [.77,.57,.34,.26, .35,.31,.26,.48, .21,.2,.19,0];
const hot = [5.1,4.2,2.5,1, 3.2,1.24,.21,.95, 1.25,.15,.02,0];
const afterburn = [3.8,1.71,.24,1, 3.1,.58,.068,.89, .96,.04,.008,0];

/** The rack has four rows of four. Walk each column clear of the previous
 * missile and use row height to separate the returning paths. */
export function batteryLane(tube: number, dx: number, dz: number) {
  const col = (tube & 3) - 1.5, row = ((tube >> 2) & 3) - 1.5;
  const wing = .74 * col - .16 * row;
  return new Vector3(-dz * wing, .51 * row + .31 * col, dx * wing);
}

/** Keep the bore trajectory until separation. The slope goes to zero at
 * both ends, including on short shots where there is no room to spread. */
export function spreadSalvo(nose: Vector3, lane: Vector3, clearance: number, progress: number) {
  const opening = MathUtils.smoothstep(clearance, .1, 3.9);
  const lock = 1 - MathUtils.smoothstep(progress, .46, .96);
  nose.addScaledVector(lane, opening * lock);
}

/** Gas from the two ejector shoes, or the pressure seal at a battery cell.
 * No light, flames or glowing streaks until the departing motor is clear. */
export function purgeLauncher(fx: Fx3D, motor: Booster, x: number, y: number, z: number, load:number) {
  const { alpha, lodN, windX, windZ } = fx.emitters;
  const { length, diameter: d, direction: dir, exposed } = motor;
  const pressure=gasScale(load,exposed ? 4 : 1.85);
  const k = Math.hypot(dir.x, dir.z) || 1;
  const sx = -dir.z/k, sz = dir.x/k;
  const n = exposed ? lodN(5) : 1;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < n; i++) {
    const station = exposed ? length * (i % 2 ? .7 : .35) : 0;
    const outward = d * side * (exposed ? .69 : .48);
    const cross = side * (exposed ? random(2.5,5.4) : 1.6)*pressure;
    const forward = (exposed ? random(.1,1.95) : 2.22)*pressure;
    alpha.emit(x - dir.x*station + sx*outward, y - dir.y*station, z - dir.z*station + sz*outward,
      windX + dir.x*forward + sx*cross, dir.y*forward + random(-.67,.29), windZ + dir.z*forward + sz*cross,
      exposed ? random(.55,1.04) : .31, d*.83, d*(exposed ? 4.9 : 5.6)*pressure, -side*1.8, 2.44, .46, 1+(i&1), exposed ? steam : boundary);
  }
}

interface Wake {
  ex: number; ey: number; ez: number;
  dx: number; dy: number; dz: number;
  seed: number;
}

/** Sample arc length rather than display frames. Residual travel carries
 * into the next frame. Size covers the interval between samples even at
 * reduced LOD. Never bridge a cut between camera positions. */
export function payloadWake(fx: Fx3D, rec: Wake, x: number, y: number, z: number,
                            kind: 'booster'|'salvo'|'incendiary'|'cargo'|'fuse', expansion=1) {
  const dx=x-rec.ex, dy=y-rec.ey, dz=z-rec.ez;
  const d = Math.hypot(dx,dy,dz);
  if (d > 3) { rec.ex=x; rec.ey=y; rec.ez=z; return; }
  const strategic = kind==='booster', battery = kind==='salvo', fuse = kind==='fuse';
  const jet = strategic || battery, shell=kind==='incendiary';
  const pitch = (strategic ? .164 : battery ? .132 : fuse ? .09 : shell ? .21 : .187) / Math.max(.72,fx.lod);
  const n = Math.min(10, Math.floor(d/pitch));
  if (!n) return;
  const step = n===10 ? d/n : pitch;
  // Sample spacing widens at low frame rates. Limit the cross section
  // to the type of exhaust, with only a mild increase for heavier loads.
  const limit=strategic ? .61 : battery ? .39 : fuse ? .18 : .41;
  const width=Math.min(limit,Math.max(strategic ? .49 : .16, step*(jet ? 2.66 : 2.27))) * (.5+.5*expansion);
  // The shorter residue behind an unpowered round needs less overlap.
  const tangent=step/d*(shell ? .61 : 1);
  const { alpha, windX, windZ } = fx.emitters;
  for (let i=0; i<n; i++) {
    // The shell's hot heel stays clear of the drifting, elongated wake.
    const f = (shell ? i : i+1)*step/d;
    const a=rec.ex+dx*f, b=rec.ey+dy*f, c=rec.ez+dz*f;
    const phase = rec.seed + 2.3*a + 1.87*b + 2.11*c;
    const swirl=Math.sin(phase), bend=Math.cos(phase);
    const life = (strategic ? 2.04 : battery ? .54 : fuse ? .192 : .68) * (1+.18*bend);
    const drag = (strategic ? .16 : .066) * swirl;
    alpha.emit(a,b,c,windX*.7+drag, .07+.082*bend, windZ*.7-drag,life,width*(shell ? .72 : .93),
      width*(strategic ? 2.65 : battery ? 1.47 : 1.36),swirl,.55,.12,jet || shell ? 11 : 1+(i&1),
      strategic ? motorSmoke : jet ? RAMPS.motorVapor : shell ? RAMPS.powder : RAMPS.vapor,
      1,dx*tangent,dy*tangent,dz*tangent);
  }
  const k=n*step/d;
  rec.ex+=dx*k; rec.ey+=dy*k; rec.ez+=dz*k;
}

/** The primer catches on the moving nozzle, never on the pod. Use a
 * fresh, short exposure each frame so a fast motor can't leave a light
 * hanging in space. Don't replay the flash on a camera cut downrange. */
export function lightMotor(fx:Fx3D, motor:Booster, x:number,y:number,z:number, age:number,dt:number,expansion:number) {
  const {diameter:d,plumeLimit:gap}=motor;
  if (gap<d*.5 || gap>motor.length*3.5) return;
  const first=motor.ignitionAge===undefined;
  const t=(age-(motor.ignitionAge??=age))/(.064+Math.min(.065,d*.42));
  if(t>=1 || t<0)return;
  const flare=(.046+4.57*d)*expansion;
  const peak=Math.min(gap*1.7,flare);
  fx.glow(x,y,z,peak*(1-t*t),dt*1.34,RAMPS.ignition);
  if(first && (fx.lod>.65 || flare>.51)){
    fx.emitters.lights.pulse(fx.eye,x,y,z,.42+flare*1.93,.076,0xffbd85,Math.min(1.18,.24+flare*.82)*fx.hdr);
  }
}

/** The nozzle, shock cells and cooling wake move with the missile. Clamp
 * every visible part to the distance behind the rocket cleared by Booster. */
export function rocketMotor(fx: Fx3D, rec: Wake, motor: Booster, strategic: boolean, x: number, y: number, z: number,
                            progress: number, age: number, dt: number, expansion=1) {
  const { length: l, diameter: d, plumeLimit: gap } = motor;
  if (gap<=0) return;
  const { dx,dy,dz }=rec;
  const a=x-dx*l, b=y-dy*l, c=z-dz*l;
  const ignite = Math.min(1,gap/(d*1.36));
  const boost = 1 - MathUtils.smoothstep(progress,.17,strategic?.84:.54);
  const pulse = 1 + .076*Math.sin(age*117+rec.seed) + .03*Math.cos(age*67);
  const len = Math.min(gap,(strategic ? 5.71 : 4.6)*d*(1+.77*boost)*pulse*expansion);
  const gain = ignite*(.75+boost*.37)*fx.hdr;
  const width = d*(.34+.15*boost)*pulse*(.5+.5*expansion);
  const proj = fx.proj;
  proj.exhaust(a-dx*len,b-dy*len,c-dz*len,a,b,c,width,gain,gain*(strategic?.51:.69),gain*(strategic?.11:.38));
  const core = Math.min(len*.77,d*(strategic?2.56:1.87)*expansion);
  proj.round(a-dx*core,b-dy*core,c-dz*core,a,b,c,width*.64,ignite*1.47,ignite*1.2,ignite*.98,gap-core);
  const peak = Math.min(len*.38,d*.72);
  fx.glow(a-dx*peak,b-dy*peak,c-dz*peak,Math.min(gap,d*(strategic ? 2.53 : 1.8)*expansion)*ignite,dt*1.49,RAMPS.exhaust);
  const back = Math.min(len*.71,1.75*d);
  const tx=a-dx*back, ty=b-dy*back, tz=c-dz*back;
  if (!motor.lit) {
    motor.lit=true;
    rec.ex=tx; rec.ey=ty; rec.ez=tz;
  }
  payloadWake(fx,rec,tx,ty,tz,strategic?'booster':'salvo',expansion);
}

// Front-to-back window centres in twinHowitzer's long brake, measured
// from the crown. The shot runs at 84% of the .063672 liner diameter.
const brakeWindows=[.04,.095,.1555];
const propellant=[.81,.57,.28,.25, .26,.25,.24,.46, .41,.42,.44,0];
const brakeSmoke=[.68,.53,.34,.09, .37,.35,.32,.26, .44,.44,.46,0];
const brakeFlame=[4.86,1.15,.094,.74, 3.9,.54,.014,.64, 1.44,.108,.004,0];

/** Doomsday vents its charge through the brake, leaving a short flash
 * at the lip and a clear path for the relatively slow incendiary shell. */
export function doomsdayBlast(fx: Fx3D, x:number,y:number,z:number, dir:Vector3, bore:number,tube:number, flash:number,load:number) {
  const {alpha,add,tongue,spill,lights,lodN,windX,windZ}=fx.emitters;
  const {x:dx,y:dy,z:dz}=dir, flat=Math.hypot(dx,dz);
  const sx=flat ? -dz/flat : 1, sz=flat ? dx/flat : 0;
  const ux=-sz*dy, uz=sx*dy;
  const scale=bore/(.063672*.84), pressure=gasScale(load,4);
  const reach=Math.min(1.82,9.2*bore)*pressure, hotGas=gasScale(flash,4), h=fx.hdr*hotGas;
  const lead=1.1*bore, ax=x+dx*lead, ay=y+dy*lead, az=z+dz*lead;
  tongue(x,y,z,dx,dy,dz,3.65*bore*hotGas,2.3,.054,hot,h);
  add.emit(ax,ay,az,dx,dy,dz,.054,7.2*bore,2.5*bore,0,2.5,0,10,RAMPS.ignition,h);
  spill(ax,ay,az,8*hotGas,.19,RAMPS.blastSpill,h*.39,0);
  lights.pulse(fx.eye,ax,ay,az,14*hotGas,.16,0xff5011,.64*h);
  const n=lodN(9);
  for(let side=-1;side<=1;side+=2){
    // The inner flow turns up through the gap between the barrels.
    // Cant the outer fan back from the normal to the posed bore.
    const inner=side===(tube ? -1 : 1);
    const offset=side*scale*(inner ? .088 : .061);
    const px=x+sx*offset, pz=z+sz*offset;
    const vx=inner ? ux : sx*side, vy=inner ? flat : 0, vz=inner ? uz : sz*side;
    const length=reach*(inner ? 1.08 : 1.36);
    for(const window of brakeWindows){
      const back=window*scale;
      const cant=window*2.3;
      tongue(px-dx*back,y-dy*back,pz-dz*back,vx-dx*cant,vy-dy*cant,vz-dz*cant,
        length*random(.85,1.12),2.84,.104,brakeFlame,h*.79);
    }
    for(let i=0;i<n;i++){
      const back=brakeWindows[i%3]*scale, a=px-dx*back,b=y-dy*back,c=pz-dz*back;
      const phase=(i+Math.random())*TAU/n, pitch=.34*Math.cos(phase), cant=.14+.23*Math.sin(phase);
      const rx=vx-dx*cant+(inner ? sx : ux)*pitch, ry=vy-dy*cant+(inner ? 0 : flat)*pitch;
      const rz=vz-dz*cant+(inner ? sz : uz)*pitch;
      // Short, turbulent sheets thin out along each flow. A few slower
      // curls carry powder up after the flash has collapsed.
      const curl=i%3===2;
      const speed=length*random(4.4,9.6)*(curl ? .76 : 1), drift=length*.22;
      alpha.emit(a,b,c,rx*speed+windX,ry*speed+.33,rz*speed+windZ,
        random(.62,1.04),reach*.23,reach*(curl ? 1.56+.28*pitch : 1.25),side*2.96,5.3,1.21,
        curl ? 1+(i&1) : 11,curl ? brakeSmoke : propellant,1,rx*drift,ry*drift,rz*drift);
      if(i%3===1)alpha.emit(a,b,c,rx*length*15,ry*length*15,rz*length*15,
        random(.10,.145),reach*.21,reach*.68,side*2.61,6,.5,11,brakeFlame,h*.82,rx*drift,ry*drift,rz*drift);
      if(i%3===0)add.emit(a,b,c,rx*speed*1.45,ry*speed*1.45,rz*speed*1.45,
        random(.13,.23),reach*.062,.009,0,3.1,-6,3,RAMPS.spark,h);
    }
  }
}

/** The short cargo brake supplements the regular howitzer charge. */
export function breechBlast(fx: Fx3D, x: number, y: number, z: number, dir: Vector3, bore: number, load:number) {
  const { alpha, add, tongue, windX, windZ, lodN, lights } = fx.emitters;
  const k = Math.hypot(dir.x,dir.z) || 1;
  const sx=-dir.z/k, sz=dir.x/k;
  const jet = gasScale(load,1.74);
  const size = Math.min(.72,bore*6)*jet;
  const h = fx.hdr*jet;
  lights.pulse(fx.eye,x,y,z,3.1*jet,.14,0xffc27a,h*.67);
  const n = lodN(4);
  for (let side=-1; side<=1; side+=2) {
    const vx=sx*side-dir.x*.12, vy=-dir.y*.12, vz=sz*side-dir.z*.12;
    tongue(x,y,z,vx,vy,vz,size*1.05,3.35,.076,hot,h*.73);
    for(let i=0;i<n;i++){
      const phase = (i+Math.random())*TAU/n;
      const spread = .24*Math.sin(phase);
      const v = random(6.9,11.7)*size;
      const ax = (vx+dir.x*spread)*v, ay = (vy+.26*Math.cos(phase))*v, az = (vz+dir.z*spread)*v;
      alpha.emit(x,y,z,ax+windX,ay+.5,az+windZ,random(.49,.96),size*.29,
        size*(1.36+spread),2.8*side,4.1,.92,1+(i&1),i%3 ? RAMPS.powder : boundary);
      if (!(i&1)) add.emit(x,y,z,ax*1.63,ay*1.63,az*1.63,random(.13,.37),size*.095,.009,0,2.9,-6,3,RAMPS.spark,h);
    }
  }
}

/** These effects have authored dimensions for one stock round. Expand the
 * volume, not the particle count, with its actual yield. Apply this once
 * to the stock dimensions, never to an already powered burst radius. */
export function payloadScale(energy: number, nominal=0) {
  if (!(nominal>0) || !Number.isFinite(energy)) return 1;
  return Math.max(.6,Math.min(1.28,Math.cbrt(energy/nominal)));
}

/** The two high-rate salvos have a single contact transient per warhead.
 * The 16-cell rack scatters metal over a wider angle. The smaller cluster
 * bomblets fire down and leave compact, nearly vertical dirt fans. */
export function salvoHit(fx: Fx3D, x: number, y: number, z: number, missile: boolean, air: boolean,
  load=1, incoming?: { nx:number; nz:number; top:boolean } | null) {
  const { alpha, fire, add, heat, lights, spill, lodN, debris, windX, windZ }=fx.emitters;
  const h = fx.hdr/(1+.36*heat.at(x,z));
  heat.add(x,z,missile?.66:.53);
  const s = (missile ? 1.12 : .82)*load;
  const cy = y+.065;
  const above = y-(fx.surface?.height(x,z)??0);
  lights.pulse(fx.eye,x,cy+.18,z,2.77*s,.18,missile ? 0xffb97c : 0xff871e,.84*h);
  add.emit(x,cy,z,0,0,0,.084,s*1.8,s*.49,0,0,0,10,hot,h);
  if (!air) {
    spill(x,cy,z,2.88*s,.32,RAMPS.blastSpill,h*.55);
    if (!incoming && above<.36) fx.scorchMark(x,z,s*.51);
  }
  // Point the visible ejecta back out of the entry face. Preserve a
  // full circle for a free burst or an upward fan on a horizontal deck.
  const face=incoming && !incoming.top && Math.hypot(incoming.nx,incoming.nz)>.05 ? incoming : null;
  const outward=face ? Math.atan2(-face.nz,-face.nx) : 0;
  const phase=Math.random();
  const count=lodN(missile ? 3 : 2);
  for (let i=0;i<count;i++) {
    const a=face ? outward+Math.PI*((i+.25+.5*phase)/count-.5) : TAU*(phase+i/count);
    const sp=(missile ? random(2.9,6.1) : random(1.4,2.85))*load;
    const vx=Math.cos(a)*sp, vz=Math.sin(a)*sp;
    const vy=(air && !incoming?.top ? random(-3,5) : missile ? random(1,4.8) : random(3.5,6.6))*load;
    const spin=(i%2 ? 1 : -1);
    fire.emit(x,cy,z,vx,vy,vz,random(.29,.61),.31*s,1.28*s,spin*1.76,3.76,.69,1+(i&1),RAMPS.fireball,h);
    alpha.emit(x,cy,z,vx*.56+windX,.6+.51*vy,vz*.56+windZ,random(.7,1.52),.19*s,1.62*s,spin*.72,2.1,.94,1+(i&1),RAMPS.blastSmoke);
    if (i===0 || !missile) debris.add(x,cy,z,vx*1.56,vy*1.28,vz*1.56,random(.038,.09)*load,.16,.88);
    if (!missile && !incoming && above<.35) alpha.emit(x,cy,z,vx,vy*1.36,vz,.41,.11*load,.69*load,0,1.54,-10,7,front);
    for (let j=0;j<3;j++) {
      const speed=random(1.5,3.3), side=random(-1,1);
      const dx=face ? -face.nz*side : side, dz=face ? face.nx*side : random(-1,1);
      add.emit(x,cy,z,vx*speed+dx,vy*speed,vz*speed+dz,
        random(.15,.49),s*.073,.016,0,1.63,-16,3,j===1?RAMPS.cinder:RAMPS.spark,h);
    }
  }
  fx.trauma=Math.min(1,fx.trauma+(missile?.055:.037));
}

/** A ring of separated casing fragments marks the real separation event.
 * The bright fuse streaks belong to the real falling submunitions. */
export function splitCarrier(fx: Fx3D, x: number, y: number, z: number, r: number, load=1) {
  const { lights, alpha, debris, lodN }=fx.emitters;
  const cy=y>0 ? y+.15 : (fx.surface?.height(x,z)??0)+.7+.25*r;
  fx.clusterBurst(x,z,r,y,load);
  lights.pulse(fx.eye,x,cy,z,3*load,.143,0xffd195,.8*fx.hdr);
  const phase=random(0,TAU), n=lodN(10);
  for (let i=0;i<n;i++) {
    const a=phase+(i+Math.random()*.33)*TAU/n;
    const u=Math.cos(a), v=Math.sin(a);
    if (!(i&1)) debris.add(x,cy,z,u*5*load,random(.5,2.4)*load,v*5*load,.082*load,.34,.47);
    alpha.emit(x,cy,z,u*7*load,random(-.3,.8)*load,v*7*load,.45,.25*load,1.18*load,.71,4.2,0,1+(i&1),steam);
  }
}

/** A rolling, low skirt outruns the hot centre. A second sheet of dust
 * curls back towards the rising column instead of inflating in place. */
function surge(fx: Fx3D, x: number, z: number, radius: number, nuclear: boolean) {
  const { alpha, lodN, windX, windZ }=fx.emitters;
  fx.shockwave(x,z,radius*.86);
  const phase=random(0,TAU), n=12+lodN(nuclear?29:17);
  for (let i=0;i<n;i++){
    const a=phase+(i+Math.random()*.41)*TAU/n;
    const u=Math.cos(a), v=Math.sin(a);
    const speed=radius*random(3.1,4.56);
    const vx=u*speed+windX, vz=v*speed+windZ;
    const d=radius*random(.13,.28);
    const size=random(.34,.61)*radius;
    const floor=fx.surface?.height(x+u*d,z+v*d)??0;
    alpha.emit(x+u*d,floor+.157,z+v*d,vx,random(.4,1.3),vz,random(.96,1.69),
      size*.23,size*1.56,random(-1.2,1.2),2.94,.1,1+(i&1),i%3===0 ? front : RAMPS.powder);
    if (nuclear) alpha.emit(x+u*d,floor+.25,z+v*d,vx*1.39,random(3,8),vz*1.39,
      random(.36,.68),.26,size*1.2,1.12,2.36,-2,2,boundary);
    if (i%3===1) {
      const ax=x+u*radius*.56, az=z+v*radius*.56;
      alpha.emit(ax,.13+(fx.surface?.height(ax,az)??0),az,-u*1.74,.71,-v*1.74,
        1.39,.17,size,1.38,.77,.85,1,RAMPS.powder);
    }
  }
}

/** A 406 mm strike throws burning fuel and spall low and wide. The
 * simulation's persistent fire field takes over as the lances cool. */
export function incendiaryHit(fx: Fx3D, x: number, y: number, z: number, stock: number, load=1,
  contact?: {y:number; nx:number; nz:number; top:boolean} | null) {
  const { alpha, add, fire, heat, lights, later, spill, lodN, windX, windZ }=fx.emitters;
  const r=stock*load;
  const h = fx.hdr/(1+.29*heat.at(x,z));
  // The shared explosion adds extra jets as its radius grows. Thin the
  // core slightly on boosted shots while retaining the burning fragments.
  const density=Math.max(.7,.75/Math.sqrt(Math.max(1,load)));
  // Fuel still spreads and burns at full radius after a deck strike.
  // Only a casing that reached the road breaks the surface.
  fx.explosion(x,z,r*.345,'fire',y,true,density,undefined,!!contact,contact??undefined);
  if (!contact) fx.scorchMark(x,z,stock*.81);
  surge(fx,x,z,r*.87,false);
  if (!contact && y-(fx.surface?.height(x,z)??0)<.2) fx.dirtGeyser(x,z,1.6);
  spill(x,y+.51,z,1.54*r,.54,afterburn,.42*h);
  lights.pulse(fx.eye,x,y+.87,z,9*load,.34,0xff9823,h);
  const n = lodN(9), phase=random(0,TAU);
  for (let i=0; i<n; i++) {
    const a=phase+(i+Math.random()*.52)*TAU/n, u=Math.cos(a), v=Math.sin(a);
    const speed=r*random(1.91,3.12);
    const vx=u*speed, vy=random(2.31,6.61)*load, vz=v*speed;
    const scale=random(.43,.78)*r;
    const spin=i%2 ? 1 : -1;
    fire.emit(x,y+.22,z,vx,vy,vz,random(.56,1.14),.29*scale,scale,spin*1.77,2.85,.47,
      1+(i&1),afterburn,.83*h);
    alpha.emit(x,y+.31,z,vx*.59+windX,vy*.83,vz*.59+windZ,random(1.44,2.48),
      scale*.2,scale*1.45,spin*.76,2.25,1.18,1+(i&1),ash);
    for (let j=0; j<4; j++){
      const k=random(.7,1.35);
      add.emit(x,y+.16,z,vx*k,vy*k+random(-1.3,1.3),vz*k,random(.28,.87),.126*load,.025,0,1.41,-11,3,RAMPS.cinder,h);
    }
  }
  later(.19,()=>{
    lights.pulse(fx.eye,x,y+1.15,z,8*load,.68,0xff530c,.57*h);
    for (let i=0; i<n; i++) {
      // Keep the fuel pool fixed as the initial fireball expands.
      const a=phase+i*TAU/n, d=stock*random(.24,.59);
      const ax=x+Math.cos(a)*d, az=z+Math.sin(a)*d;
      fire.emit(ax,.14+(fx.surface?.height(ax,az)??0),az,windX,random(1.42,3.69)*load,windZ,random(.59,1.09),
        .53*load,random(1.27,2.3)*load,.63,1.78,-.32,8,RAMPS.flame,.79*h);
    }
  });
}

/** A single short optical pulse driven by the flash setting, then a hot
 * bubble rolling up into a torus. The buoyant stem feeds it from below.
 * Sizes and velocities are in scene units. The blast never moves the
 * gameplay marker, even if it strikes the side of tall armour. */
export function nuclearHit(fx: Fx3D, x: number, y: number, z: number, splash: number, load=1) {
  const { add, alpha, fire, heat, lights, later, spill, lodN, windX, windZ }=fx.emitters;
  const radius=splash*load;
  const h = fx.hdr/(1+.27*heat.at(x,z));
  const cy=y+.39;
  const floor=fx.surface?.height(x,z)??0;
  heat.add(x,z,1.6);
  fx.trauma = Math.min(1,fx.trauma+.52);
  fx.flashA = Math.min(1,fx.flashA+.27);
  fx.scorchMark(x,z,splash);
  surge(fx,x,z,radius,true);
  lights.pulse(fx.eye,x,cy+.91,z,14*load,.59,0xffdda5,1.33*h);
  add.emit(x,cy,z,0,0,0,.13,radius*1.58,radius*.48,0,0,0,10,hot,h);
  add.emit(x,cy,z,0,2,0,.37,radius*2.36,radius*.8,0,0,0,0,hot,.6*h);
  spill(x,cy+.39,z,1.48*radius,.37,hot,.61*h);
  // Hot material below a roof strike is drawn up into the column before
  // the outer cap rolls over. Keep the foot narrow and fixed to the hit.
  later(.1,()=>{
    fire.emit(x,floor+.34,z,windX,.68*load,windZ,.88,1.88*load,3.44*load,.55,.67,.57,8,afterburn,.73*h);
    alpha.emit(x,floor+.38,z,windX,2.52*load,windZ,1.97,1.74*load,3.77*load,.85,.73,.85,2,ash);
  });
  fire.emit(x,cy,z,windX,4.73*load,windZ,.91,radius*.69,radius*1.32,.5,.95,.5,1,hot,h);
  const n=lodN(13), phase=random(0,TAU);
  for(let i=0;i<n;i++) {
    const a=phase+(i+.32*Math.random())*TAU/n, u=Math.cos(a), v=Math.sin(a);
    const speed=random(4.58,5.94)*load, climb=random(8.75,11.51)*load;
    const vx=u*speed+windX, vz=v*speed+windZ;
    const spin=1.64*Math.sin(a);
    const b=random(.73,1.11)*radius;
    // The luminous cap and the slower-cooling smoke share a trajectory.
    fire.emit(x,cy,z,vx,climb,vz,random(.86,1.56),b*.22,b*.94,spin,1.54,.24,
      1+(i&1),i%3 ? RAMPS.fireball : afterburn,h*.78);
    alpha.emit(x,cy,z,vx,climb,vz,random(2.68,4.12),b*.23,b*1.26,spin*.52,1.54,.52,
      1+(i&1),ash);
    for(let j=0;j<3;j++) {
      const k=random(1.5,3.8);
      add.emit(x,cy,z,u*k*speed,random(1.5,12)*load,v*k*speed,random(.4,.94),.16*load,.047,0,1.36,-12,3,RAMPS.spark,h);
    }
  }
  // Tint the underside after the white flash has collapsed. Staggering
  // the draw-up keeps the outline narrow at its base even in silhouette.
  const bridge=Math.min(1,Math.max(0,(y-floor-.5)/2));
  for (let j=0;j<4;j++) later(.09+j*.34,()=>{
    const k=.96-.28*j;
    // Feed the column in stages under a single cooling glow. Restarting
    // the light as each group rises looks like another detonation.
    if (j===0) {
      lights.pulse(fx.eye,x,cy+2.7,z,10*load,1.27,0xff791d,.92*h);
      spill(x,cy+1.83,z,radius*1.42,1.18,afterburn,.27*h);
    }
    const count=lodN(5);
    for (let i=0;i<count;i++){
      // A burst on tall armour needs a continuous stem between the
      // surface and the rising cap. Feed its foot more slowly than its top.
      const f=(i+.5)/count, a=phase+i*TAU/count+j;
      const r=random(.18,.78)*load*(1-.3*bridge);
      const ax=x+Math.cos(a)*r, az=z+Math.sin(a)*r;
      const vy=(random(5.35,8.42)-1.14*j)*load*(1+.5*(f-.5)*bridge);
      const height=floor+.26+(cy-floor)*((1-bridge)*(3-j)*.45+bridge*f*(1+.14*j));
      // Stretch burning gas with the updraft. Spherical billows stacked
      // all the way down to the ground read as a string of fresh blasts.
      if(bridge>.25 && f<.86) {
        fire.emit(ax,height,az,windX,vy,windZ,.69,1.19*load,1.92*load,Math.sin(a),1.39,.68,8,RAMPS.flame,.54*k*k*h);
      } else {
        fire.emit(ax,height,az,windX,vy,windZ,.84,1.12*load,2.61*load,-1.76,1.39,.68,1+(i&1),afterburn,k*h);
      }
      alpha.emit(ax,height,az,windX,vy,windZ,2.68,1.5*load,3.31*load,-.85,1.39,.92,1+(i&1),ash);
    }
  });
}
