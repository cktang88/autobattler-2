// Off-board installations, in five-metre cells. Build one indexed, shaded
// batch for the whole map. No simulation entities, animation or shadow pass.
import * as THREE from 'three';
import { seaLocks } from './seaLocks.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Biome = 'basin' | 'plains' | 'steppe' | 'bastion';
const steel = 0x596068, zinc = 0x9a9c96, dark = 0x262d30, white = 0xc9c8b8, rust = 0x994d29;
const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Haul-road endpoints in the terrain's local axes, a quarter turn from
// the renderer. Both ends of each road have the same works after a half turn.
function roadOffset(span: number, lateral: boolean) {
  return span * (lateral ? .22 : -.16);
}

/** Distribute the outcrops along the two remaining shoulders. The largest
 * companion rock can reach 1.72 parent radii plus its own 1.12. Keep the
 * whole cluster clear of the access road without reseeding adjacent ones. */
export function outcropAlong(span: number, lateral: boolean, side: number, radius: number, sample: number) {
  const center = span*.5 - side*Math.abs(roadOffset(span,lateral));
  const reserve = 4.5 + 2.9*radius;
  const u = sample * (span - 2*reserve);
  return u < center - reserve ? u : u + 2*reserve;
}

export function landmarks(biome: Biome, w: number, h: number) {
  const parts: THREE.BufferGeometry[] = [];
  const origin = new THREE.Vector3();
  let yaw = 0;
  // Bake cavity darkness on the lower edges, and the brighter sky light on
  // exposed roofs, into the batch. Most details are subpixel at field fit.
  function add(g: THREE.BufferGeometry, tint: number, x: number, y: number, z: number) {
    const { position: p, normal: n } = g.attributes;
    const c = new THREE.Color(tint);
    const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    for (let i = 0; i < p.count; i++) {
      const k = 0.75 + 0.21 * n.getY(i) + 0.12 * Math.sign(p.getY(i));
      colors.setXYZ(i, c.r * k, c.g * k, c.b * k);
    }
    g.setAttribute('color', colors);
    parts.push(g.translate(x, y, z).rotateY(yaw).translate(origin.x, 0, origin.z));
  }
  function slab(x: number, y: number, z: number, a: number, b: number, d: number, color: number) {
    add(new THREE.BoxGeometry(a,b,d), color, x,y,z);
  }
  function drum(x: number, base: number, z: number, r: number, h: number, color: number, top = r) {
    add(new THREE.CylinderGeometry(top,r,h,16),color,x,base + h/2,z);
  }
  function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number, end = r) {
    const delta = b.clone().sub(a);
    const geo = new THREE.CylinderGeometry(end,r,delta.length(),7);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),delta.normalize()));
    add(geo,color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
  }
  // A flared apron, insulated conduits and railings share a level datum.
  function platform(width: number, level: number, length: number) {
    slab(0,level/2-1,0,width,level+1.8,length,steel);
    slab(0,level-.19,0,width+.22,.18,length+.22,dark);
    slab(0,level-.05,0,width+.44,.1,length+.44,zinc);
    for (const s of [-1,1]) {
      const z = s * length/2;
      strut(vec(-width/2,level+.32,z),vec(width/2,level+.32,z),.046,zinc);
      for (let i=0; i<=6; i++) {
        const x = width*(i/6-.5);
        slab(x,level+.14,z,.08,.4,.08,steel);
        slab(x,level-.74,z,.26,.92,.42,dark);
      }
    }
  }
  function refinery() {
    platform(13,1.15,5);
    for (const x of [-4.45,-1.15]) {
      drum(x,1.15,0,1.56,2.4,steel);
      drum(x,3.55,0,1.58,.32,zinc,.56);
      for (const y of [1.4,2.4,3.45]) drum(x,y,0,1.6,.085,dark);
      drum(x,3.87,0,.39,.22,rust);
      strut(vec(x,1.1,-1.65),vec(x,3.7,-1.65),.105,zinc);
    }
    for (const x of [1.55,3,4.45]) {
      const top = x===3 ? 7.1 : 5.85;
      drum(x,1.15,.72,.67,top-1.15,rust,.4);
      for (const y of [2.1,4.3,top-.6]) drum(x,y,.72,.65,.14,zinc);
      drum(x,top,.72,.42,.45,dark);
      strut(vec(x,4.25,.72),vec(x,4.25,-1.3),.19,steel);
      strut(vec(x,1.15,-1.3),vec(x,4.25,-1.3),.19,steel);
    }
    for (const z of [-1.8,-1.35]) {
      strut(vec(-6,1.7,z),vec(12,1.7,z),.17,zinc);
      for (let x=7;x<=12;x+=2.5) slab(x,.3,z,.3,3,.55,dark);
      strut(vec(12,1.7,z),vec(12,-.5,z),.17,zinc);
    }
  }
  function turbine(x: number, z: number, y: number, phase: number) {
    drum(x,-1,z,1.22,3.1,steel,.88);
    drum(x,2,z,.55,y-2,white,.22);
    slab(x,y,z+.2,.82,.77,1.9,zinc);
    strut(vec(x,y,z-.5),vec(x,y,z-1.46),.5,white,.16);
    for (let i=0;i<3;i++) {
      const a = phase + i * Math.PI*2/3;
      const blade = (d: number, bend: number) => vec(x+Math.cos(a)*d-Math.sin(a)*bend,
        y+Math.sin(a)*d+Math.cos(a)*bend,z-1.06);
      strut(blade(.2,0),blade(1.3,.06),.135,zinc,.28);
      strut(blade(1.3,.06),blade(y*.52,.47),.28,white,.045);
    }
  }
  function observatory() {
    platform(12,1.35,6);
    drum(-2,1.35,0,2.75,1.6,steel,2.34);
    drum(-2,2.95,0,2.5,.34,dark);
    drum(-2,3.29,0,2.6,.16,zinc);
    add(new THREE.SphereGeometry(2.39,20,10,0,Math.PI*2,0,Math.PI/2),white,-2,3.45,0);
    for (let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      strut(vec(-2+2.78*Math.sin(a),1.35,2.78*Math.cos(a)),vec(-2+2.34*Math.sin(a),3.29,2.34*Math.cos(a)),.095,zinc);
    }
    slab(3.6,2,0,3.3,1.3,4,dark);
    slab(3.6,2.7,0,3.5,.23,4.25,white);
    for (const x of [3,4.2]) {
      drum(x,2.8,.7,.21,3,zinc,.07);
      for (let i=0;i<3;i++) slab(x,4.6+i*.46,.7,.22,.14,1.5-.26*i,steel);
    }
  }
  // The road meets the first instrument piers just outside playable space.
  // A pair of waist-high rails guides the eye toward the much larger works.
  function checkpoint() {
    for (const s of [-1,1]) {
      const x = s*2.65;
      slab(x,-.17,0,.68,.88,6.25,steel);
      slab(x,.3,0,.49,.12,6.25,zinc);
      for (const z of [-2.7,0,2.7]) {
        slab(x,.48,z,.14,.4,.16,dark);
        slab(x,.67,z,.18,.09,.18,white);
      }
      strut(vec(x,.53,-2.72),vec(x,.53,2.72),.065,zinc);
      drum(x,0,3.3,.59,.85,dark,.45);
      drum(x,.85,3.3,.42,1.44,steel,.24);
      drum(x,2.29,3.3,.29,.23,0xffac4b);
      drum(x,2.52,3.3,.34,.08,dark);
      slab(x,1.98,2.95,.72,.29,.5,steel);
      slab(x,1.95,2.68,.58,.16,.06,0x152431);
      for (const z of [6,10,14]) {
        slab(x,-.12,z,.4,1,.45,steel);
        slab(x,.38,z,.49,.16,.53,zinc);
      }
      strut(vec(x,.6,5.8),vec(x,.6,14.2),.16,biome === 'basin' ? rust : zinc);
    }
  }

  for (let i=0;i<4;i++) {
    yaw = i*Math.PI/2;
    if (biome === 'bastion') {
      // The sea gates are on the two flanks of the island only.
      if (i%2 === 0) seaLocks(add);
      continue;
    }
    const distance = (i%2 ? w : h)/2 + 29;
    const along = roadOffset(i%2 ? h : w, i%2 === 0);
    origin.set(along,0,distance-20).applyAxisAngle(vec(0,1,0),yaw);
    checkpoint();
    origin.set(along,0,distance).applyAxisAngle(vec(0,1,0),yaw);
    if (biome === 'basin') refinery();
    else if (biome === 'steppe') observatory();
    else {
      // Keep the nearest blade tip below the lowest reverse camera ray.
      turbine(0,13,7.25,i*.7);
      // Transformer bank at the end of the access track.
      platform(8,1,4);
      for (const x of [-2,0,2]) {
        slab(x,1.7,0,1.64,1.4,2.6,steel);
        for (let j=0;j<4;j++) slab(x,1.74,j*.5-.75,1.78,1.34,.12,dark);
        slab(x,2.5,0,1.74,.24,2.75,zinc);
        for (const z of [-.7,.7]) drum(x,2.62,z,.16,.47,dark,.1);
      }
      turbine(-17,38,11.5,i*1.4);
      turbine(21,32,10.5,i*2+.8);
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .74, metalness: .27,
  }));
  if (biome === 'plains') {
    // The swept tips can span the edge of the storm dome. Lose the far
    // turbines in the rain before a lone white blade meets that edge.
    // Use horizontal distance so each mast fades with its nacelle.
    const mat = mesh.material;
    mat.transparent = true;
    mesh.renderOrder = -490; // just after the sky, behind particles
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float haze;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float range = length((modelMatrix * vec4(position,1.)).xz - cameraPosition.xz);
        haze = smoothstep(86.,111.,range) * (1.-smoothstep(6.,18.,cameraPosition.y));`);
      sh.fragmentShader = 'varying float haze;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
        if (haze >= 1.) discard;
        diffuseColor.a *= 1.-haze;
        #include <opaque_fragment>`);
    };
  }
  mesh.name = 'Horizon installations';
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}
