import * as THREE from 'three';
import type { BoardOverlay, BoardUnit } from '../render/field.ts';
import type { Side } from '../../shared/types.ts';
import { DEPLOY_D, FIELD_H, FIELD_W } from '../../shared/grid.ts';
import { CHASSIS_BY_ID, MOBILITY_BY_ID } from '../../shared/parts.ts';
import { Overflight, type FlightUnit } from '../../shared/sim/overflight.ts';

// World-locked marks. Distances are cells, line weights are drawing-buffer
// pixels so they survive both a full-field view and a low-angle inspection.
const vertexShader = /* glsl */ `
  varying vec2 world;
  void main(){
    vec4 p = modelMatrix * vec4(position, 1.);
    world = p.xz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const grid = /* glsl */ `
  varying vec2 world;
  uniform vec2 focus;
  uniform float front;
  uniform float direction;
  uniform float seconds;
  void main(){
    vec2 cell = vec2(world.x, (world.y - front) * direction);
    vec2 px = max(fwidth(cell), vec2(.001));
    vec2 d = abs(fract(cell+.5)-.5) / px;
    float focusWeight = 1.-smoothstep(2.,10.,distance(world,focus));
    // At field scale a fixed nine-pixel cross is wider than a scout.
    // Resolve the fine grid only as the cells separate in projection.
    float cellPx = 1./max(px.x,px.y);
    float detail = smoothstep(5.,30.,cellPx);
    float local = mix(detail,1.,focusWeight);
    float seams = 1.-smoothstep(.0,1.05,min(d.x,d.y));
    vec2 crossD = abs(fract(cell*.25+.5)-.5)*4./px;
    float radius = mix(1.45,3.7,local);
    float major = (1.-smoothstep(.18,1.,min(crossD.x,crossD.y))) *
      (1.-smoothstep(.49*radius,radius,max(crossD.x,crossD.y)));
    float edge = cell.y / px.y;
    float lip = 1.-smoothstep(1.,2.5,edge);
    float ticks = (1.-smoothstep(3.,7.,edge))*(1.-smoothstep(.5,1.3,crossD.x));
    float pulse = .5+.5*cos(world.x*.32-seconds*1.8);
    float intensity = max(ticks,lip*(.56+.35*pulse));
    vec3 tint = mix(vec3(.055,.28,.43),vec3(.17,1.22,1.9),max(major*(.34+.66*local),intensity));
    float a = .026 + seams*(.065+.083*detail+.26*focusWeight)
      + major*(.1+.15*detail+.19*focusWeight) + intensity*.89 + .1*exp(-edge*.12);
    gl_FragColor = vec4(tint,min(a,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const marker = /* glsl */ `
  varying vec2 world;
  uniform vec2 center, halfSpan;
  uniform float direction, seconds, mode;
  uniform vec3 tint;
  float line(float d,float w){return 1.-smoothstep(w-.5,w+.5,abs(d));}
  void main(){
    vec2 p = world-center;
    vec2 px = max(fwidth(p),vec2(.001));
    vec2 b = (halfSpan-abs(p))/px;
    float dist = min(b.x,b.y);
    float radius = min(halfSpan.x/px.x,halfSpan.y/px.y);
    float arm = clamp(radius*.52,3.,21.);
    // Corner ears separated from the fine cell-indexed alignment rail.
    float corner = 1.-smoothstep(arm,arm+1.,max(b.x,b.y));
    float bracket = line(dist,1.6)*corner;
    float ink = line(dist,2.9)*corner;
    vec2 index = abs(fract(p+halfSpan+.5)-.5)/px;
    float tick = line(dist+2.1,2.95)*line(b.x<b.y?index.y:index.x,.75);
    float rail = line(dist,.65)*.45;
    float halo = exp(-.39*abs(dist))*.19;
    float signY = p.y * direction;
    float x = abs(p.x)/px.x;
    float y = (signY-halfSpan.y)/px.y;
    float badge = clamp(radius*.5,4.,11.);
    float symbol = 0., outline = 0.;
    if(mode>.5){
      // Arrow points towards the opposing deployment line. Blocked drops
      // have a distinct cross even under colour vision deficiency.
      float cy = y-badge*.86;
      float d = mode>1.5 ? abs(abs(cy)-x)*.707 : abs(cy-badge*.32+x*.56)*.87;
      float extent = mode>1.5 ? max(x,abs(cy))*1.8 : x;
      symbol = line(d,1.5)*(1.-smoothstep(badge-1.,badge,extent));
      outline = line(d,2.75)*(1.-smoothstep(badge,badge+1.,extent));
      float pulse = .5+.5*cos(seconds*3.8);
      halo *= 1.+pulse*.55;
    }
    float shape = max(symbol,max(bracket,max(tick*.72,rail)));
    float base = max(outline,max(ink,line(dist,1.55)*.52));
    float a = max(shape,max(base*.88,halo));
    gl_FragColor = vec4(mix(vec3(.005,.013,.02),tint,max(shape,halo*(1.-base))/max(.001,a)),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function plane(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, order: number) {
  const mat = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, depthTest: order === 1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI / 2), mat);
  mesh.renderOrder = order;
  return mesh;
}

export class Deployment {
  readonly group = new THREE.Group();
  private lineup:FlightUnit[]=[];
  private clock = { value: 0 };
  private focus = new THREE.Vector2();
  private zone: THREE.Mesh;
  private span = new THREE.Vector2();
  private color = new THREE.Color();
  private direction = { value: 1 };
  private mode = { value: 0 };
  private target = plane(marker, {
    seconds: this.clock, center: { value: this.focus }, halfSpan: { value: this.span },
    direction: this.direction, tint: { value: this.color }, mode: this.mode,
  }, 5);

  constructor(side: Side) {
    const front = side ? DEPLOY_D : FIELD_H - DEPLOY_D;
    const direction = side ? -1 : 1;
    this.zone = plane(grid, {
      seconds: this.clock, focus: { value: this.focus }, front: { value: front }, direction: { value: direction },
    }, 1);
    this.zone.position.set(FIELD_W/2, .04, front + direction*DEPLOY_D/2);
    this.zone.scale.set(FIELD_W, 1, DEPLOY_D);
    this.group.add(this.zone, this.target);
    this.group.visible = false;
  }

  /** Carry the opening airspace into deployment. The cards and selection
   * change every frame, but only a changed footprint needs another solve.
   * A placement ghost cannot move any of the committed aircraft. */
  private arrange(units:BoardUnit[]) {
    if(units.length===this.lineup.length && units.every((u,i)=>{
      const p=this.lineup[i];
      return p.design===u.design && p.side===u.side && p.x===u.x && p.y===u.y && p.alive===!u.ghost;
    }))return;
    const path=new Overflight();
    this.lineup=units.map(({x,y,side,design,ghost})=>{
      const c=CHASSIS_BY_ID.get(design.chassis)!;
      const size=c.size, [fw,fh]=c.footprint??[size,size];
      const flying=MOBILITY_BY_ID.get(design.mobility)?.kind==='air';
      const unit={x,y,side,design,alive:!ghost,flying,stats:{size,fw,fh}};
      path.add(unit);
      return unit;
    });
    path.update(0);
  }
  liftAt(i:number){return this.lineup[i].flightLift??0;}

  update(units: BoardUnit[], overlay: BoardOverlay, time: number, k: number): void {
    this.arrange(units);
    const h = overlay.hover;
    this.clock.value = time;
    this.group.visible = true;
    this.zone.visible = !!overlay.showZone;
    this.target.visible = !!h;
    if (!h) { this.focus.set(-100,-100); return; }
    const w = h.w ?? h.size, d = h.h ?? h.size;
    this.focus.set(h.col+w/2, h.row+d/2);
    this.span.set(w/2, d/2);
    const ghost = units.find(u => u.ghost && u.x >= h.col && u.x <= h.col+w && u.y >= h.row && u.y <= h.row+d);
    // The ground footprint of a selected flight can sit behind a Titan.
    // Only an active placement needs to mark blocked cells through armor.
    this.target.material.depthTest = !ghost;
    this.direction.value = ghost?.side ? 1 : -1;
    this.mode.value = ghost ? (h.valid ? 1 : 2) : 0;
    this.color.set(h.valid ? ghost ? '#55ffd9' : '#7cd6ff' : '#ff5239').multiplyScalar(1.75);
    this.target.position.set(this.focus.x,.065,this.focus.y);
    const pad = 70 / Math.max(1,k);
    this.target.scale.set(w+pad,1,d+pad);
  }
}

// Preserve hard-surface shading under a moving projection band. Depth writes
// stop overlapping internal hardware turning a complex hull into a solid glow.
export function projectionMaterial(blocked: boolean, clock: THREE.IUniform<number>) {
  const m = new THREE.MeshStandardMaterial({
    color: blocked ? 0xaf5547 : 0x39877e, roughness: .48, metalness: .34,
    transparent: true, opacity: .84, depthWrite: true,
  });
  const light = new THREE.Color(blocked ? '#ff5239' : '#55ffd9');
  m.onBeforeCompile = sh => {
    sh.uniforms.projectionTime = clock;
    sh.uniforms.projectionLight = { value: light };
    sh.vertexShader = 'varying float altitude;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      altitude = (modelMatrix * instanceMatrix * vec4(transformed,1.)).y;`);
    sh.fragmentShader = 'varying float altitude; uniform vec3 projectionLight; uniform float projectionTime;\n' +
      sh.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.), 2.8);
      float sweep = abs(fract(altitude * .34 - projectionTime * .37) - .5);
      float beam = 1. - smoothstep(.005,.026 + fwidth(altitude) * .2, sweep);
      outgoingLight = outgoingLight * .73 + projectionLight * (.045 + rim * .68 + .43 * beam);
      #include <opaque_fragment>`);
  };
  return m;
}

// One draw for a whole selection. Four interrupted arcs identify the pivot
// of each unit without competing with the enclosing formation brackets.
export function selectionBatch(capacity: number) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 local;
      void main(){
        local = uv*2.-1.;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      void main(){
        float r=length(local);
        float d=abs(r-.83)/max(.001,fwidth(r));
        float gap=smoothstep(.07,.11,min(abs(local.x),abs(local.y)));
        float stroke=1.-smoothstep(.38,1.22,d);
        gl_FragColor=vec4(mix(vec3(.006,.019,.03),vec3(.14,1.25,2.),stroke),
                          gap*(1.-smoothstep(1.05,2.,d))*.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2), mat, capacity);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.renderOrder = 3;
  return mesh;
}
