// Off-board installations, in five-metre cells. Build one indexed, shaded
// batch for the whole map. No simulation entities, animation or shadow pass.
import * as THREE from 'three';
import { plumeNoise } from '../render3d/plumeNoise.ts';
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
    const { position: p, normal: n, uv } = g.attributes;
    const c = new THREE.Color(tint);
    const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    for (let i = 0; i < p.count; i++) {
      if (biome!=='bastion') uv.setXY(i,p.getX(i)+x,p.getZ(i)+z);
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
  // A modular weighbridge runs from the dirt track to each installation.
  // Its dipped entry, guide strips and drainage slots sit below the first
  // instrument housings. Leave 4 cells clear between the crash barriers.
  function checkpoint() {
    const ice = biome === 'steppe', quarry = biome === 'basin';
    const curb = ice ? white : quarry ? 0x8c7053 : 0x62645b;
    const paint = ice ? 0xd46324 : 0xcb913c;
    slab(0,-.105,4.3,4.86,.245,23.3,dark);
    for (let j=0; j<5; j++) {
      slab(0,-.04,j*4.55-4.86,4.41,.16,4.48,ice ? 0x667481 : j%2 ? 0x414344 : 0x504c44);
    }
    slab(0,.047,13.26,3.91,.016,.21,paint);
    for (const side of [-1,1]) {
      const x = side*2.62;
      // Drain the footing into the earth outside the curb. A level steel
      // lip here reflects a bright strip of sky under the entire platform.
      const footing = new THREE.BoxGeometry(1.32,.224,22.31);
      const p = footing.attributes.position;
      for (let i=0;i<p.count;i++) if (side*p.getX(i)>0) p.setY(i,p.getY(i)-.048);
      footing.computeVertexNormals();
      add(footing,0x1d2021,x,-.085,4.55);
      slab(side*2.22,.049,4.28,.085,.11,22.82,zinc);
      slab(x,-.12,4.64,.78,.78,21.4,curb);
      slab(x,.29,4.64,.83,.09,21.4,steel);
      for (let j=0;j<6;j++) {
        const z = j*3.65-5;
        slab(x,.27,z,.87,.57,.38,dark);
        slab(x,.59,z,.85,.095,.37,curb);
        slab(side*1.82,.047,z,.091,.017,1.36,paint);
      }
      // A recessed marker and a cast crash post at the mouth of the ramp.
      slab(x,.28,-5.94,.72,.66,.75,dark);
      slab(x,.47,-6.31,.54,.12,.12,paint);
      slab(x,.637,-5.94,.86,.11,.94,curb);
      if (quarry) {
        // Twin product lines emerge from the cut and climb over the road
        // in an expansion loop, supported on a cross-braced service rack.
        for (const z of [-4.21,1.83,8.33,14.92])
          slab(x,.63,z,.69,.62,.42,steel);
        strut(vec(x,.48,-4.93),vec(x,1.01,-4.19),.25,rust);
        strut(vec(x,1.01,-4.29),vec(x,1.01,15.14),.26,rust);
        for (const z of [-4.01,1.83,8.33,14.92])
          strut(vec(x,1.01,z-.077),vec(x,1.01,z+.077),.324,zinc);
        slab(x,2.04,8.84,.58,3.59,.56,steel);
        strut(vec(x,2.58,8.58),vec(x*.69,3.35,8.58),.14,zinc);
        strut(vec(x,1.01,8.2),vec(x,3.36,8.2),.17,rust);
        strut(vec(x,3.26,8.2),vec(.82*x,3.94,8.2),.17,rust);
      } else if (ice) {
        // Slatted snow fences shelter a heated weather station. The last
        // red mast at each end stays visible above the accumulated drift.
        for (const z of [-2.23,.24,4,8.52,12.31]) {
          slab(x,.96,z,.18,1.42,.21,steel);
          slab(x,1.63,z,.22,.42,.24,paint);
          strut(vec(x,1.23,z),vec(x+side*.79,.04,z),.074,steel);
        }
        for (let i=0;i<3;i++)
          slab(x,.7+i*.34,4.4,.27,.22,16.12,i===2 ? white : 0x747e82);
      } else {
        // Lidded cable trenches and ribbed transformer bushings.
        slab(x,.47,4.16,.74,.31,18.6,steel);
        slab(x,.66,4.16,.81,.08,18.6,zinc);
        for (const z of [-2.2,4.9,12.1]) {
          slab(x,.97,z,.67,.69,.79,steel);
          slab(x,1.32,z,.79,.11,.94,dark);
          slab(x,1.43,z-.36,.54,.145,.13,0xe4b035);
        }
        for (let i=0;i<4;i++) {
          const z=7.56+i*.68;
          slab(x,1.15,z,1.12,1.05,.52,0x373f3e);
          slab(x,1.69,z,1.19,.099,.59,zinc);
          strut(vec(x,1.73,z),vec(x,2.28,z),.155,dark,.087);
          strut(vec(x,1.91,z),vec(x,2.04,z),.21,white,.132);
        }
        strut(vec(x,2.28,7.5),vec(x,2.28,9.66),.067,rust);
      }
    }
    if (quarry) {
      slab(0,3.54,8.83,6.56,.43,.87,steel);
      slab(0,3.78,8.82,6.79,.12,1.17,zinc);
      strut(vec(-2.26,3.92,8.2),vec(2.26,3.92,8.2),.17,rust);
      for (const x of [-1.78,0,1.78])
        slab(x,3.52,8.36,1.06,.22,.12,paint);
    } else {
      // Offset control cabin, with deep glazing and a projecting visor.
      const x=ice ? -3.13 : 3.13, z=ice ? 6.6 : 1.54;
      slab(x,.06,z,2.19,.34,3.13,dark);
      slab(x,.52,z,2.03,1.17,2.92,steel);
      for (let j=0;j<3;j++) slab(x,.36+j*.17,z-1.47,1.51,.083,.07,dark);
      slab(x,1.25,z,1.92,.73,2.67,ice?white:0x7e816d);
      slab(x,1.84,z,1.83,.47,2.56,0x152431);
      for (const s of [-1,1]) {
        slab(x+s*.855,1.86,z-1.23,.135,.48,.17,steel);
        slab(x+s*.855,1.86,z+1.23,.135,.48,.17,steel);
      }
      slab(x,1.84,z-1.29,.094,.47,.12,zinc);
      slab(x,1.61,z-1.29,1.93,.1,.2,zinc);
      slab(x,2.12,z,2.21,.16,3.17,dark);
      slab(x,2.24,z,2.28,.09,3.25,ice ? white : zinc);
      if (ice) {
        strut(vec(x,2.23,z),vec(x,3.46,z),.11,steel);
        add(new THREE.SphereGeometry(.4,10,6),white,x,3.42,z);
        slab(x,2.49,z-.81,.71,.43,.62,paint);
      } else {
        slab(x,2.41,z,.79,.28,1.12,steel);
        slab(x,2.6,z,.86,.115,1.22,zinc);
      }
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
  if (biome!=='bastion') {
    // Project a filtered grain field across the assembly. UVs are in
    // installation space, so the wheel paths cross all five plates and
    // the darker run-off under the parapets follows every turn of the road.
    mesh.material.map = plumeNoise();
    mesh.material.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float elevation;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        elevation = position.y;`);
      sh.fragmentShader = 'varying float elevation;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        vec2 uvRoad = vMapUv + vec2(.53,.83)*elevation;
        float grit = texture2D(map,uvRoad*.84).r;
        float wash = texture2D(map,uvRoad*.097).r;
        float edge = abs(vMapUv.x);
        float track = 1.-smoothstep(.075,.43,abs(edge-.89)+.29*(grit-.5));
        float wear = 1.-.49*track-.57*smoothstep(1.47,2.4,edge);
        float deck = 1.-smoothstep(.08,.37,elevation);
        diffuseColor.rgb *= mix(.54+.36*grit+.38*wash,
          (.19+.61*grit+.53*wash)*wear,deck);`);
    };
  }
  if (biome === 'plains') {
    // The swept tips can span the edge of the storm dome. Lose the far
    // turbines in the rain before a lone white blade meets that edge.
    // Use horizontal distance so each mast fades with its nacelle.
    const mat = mesh.material;
    mat.transparent = true;
    mesh.renderOrder = -490; // just after the sky, behind particles
    const weather = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, renderer) => {
      weather(sh, renderer);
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
