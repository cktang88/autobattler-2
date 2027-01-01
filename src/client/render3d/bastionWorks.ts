// Sea Bastion's sea locks. Dimensions match the battered curtain and gate
// towers in gen-map-bastion.py. Coordinates are local to the imported island.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceUniforms } from '../proto3d/surface3d.ts';
import { signalLenses, signalWash } from './bastionSignals.ts';

// The island is shared between views. Bake sea stains, oil-dark roof bays
// and the cool shade under each overhang once on its imported vertices.
export function weatherBastion(mesh:THREE.Mesh) {
  const mat=mesh.material as THREE.MeshStandardMaterial;
  const name=mesh.name;
  if(name.startsWith('struct_glow_')){
    if(name==='struct_glow_red'||name==='struct_glow_blue') mat.onBeforeCompile=signalLenses;
    mat.emissiveIntensity*=name==='struct_glow_red'?.33:
      name==='struct_glow_blue'?.44:name==='struct_glow_amber'?.42:.58;
    return;
  }
  const concrete=name==='struct_concrete';
  if(!concrete&&name!=='struct_armor')return;
  mat.onBeforeCompile=signalWash;
  const point=mesh.geometry.getAttribute('position'),normal=mesh.geometry.getAttribute('normal');
  const tint=new THREE.BufferAttribute(new Float32Array(point.count*3),3);
  for(let i=0;i<point.count;i++){
    const x=Math.abs(point.getX(i)),z=point.getZ(i),y=point.getY(i);
    const ramp=THREE.MathUtils.smoothstep(y,-.2,2.85);
    const overhang=THREE.MathUtils.smoothstep(normal.getY(i),-.05,.87);
    const salt=.64+.23*ramp+.13*overhang;
    const bay=Math.cos(x*.36+z*.18)*.039+Math.sin(y*.7+x*.21+z*.61)*.03;
    const value=(concrete?.366:.681)*salt+bay;
    tint.setXYZ(i,value*.773,value*.901,value);
  }
  mesh.geometry.setAttribute('color',tint);
  mat.vertexColors=true;
}

export function bastionWorks(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const steel = 0x495360, zinc = 0x828984, dark = 0x202833, glass = 0x152431;
  function add(g: THREE.BufferGeometry, tint: number, x: number, y: number, z: number) {
    const c = new THREE.Color(tint), count = g.getAttribute('position').count;
    const rgb = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    for (let j = 0; j < count; j++) rgb.setXYZ(j, c.r, c.g, c.b);
    g.setAttribute('color', rgb);
    parts.push(g.translate(x, y, z));
  }
  function beam(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    add(new THREE.BoxGeometry(w, h, d), tint, x, y, z);
  }
  // Flush metalwork has a single exposed face. The normals point back
  // across the field from either the end cap or a side wall.
  function plate(x:number,y:number,z:number,w:number,h:number,tint:number,yaw:number) {
    add(new THREE.PlaneGeometry(w,h).rotateY(yaw),tint,x,y,z);
  }
  function hub(x: number, y: number, z: number, r: number, h: number, tint: number, taper = 1) {
    const n=r>.65?16:10;
    // These sit on the deck or on another cylinder. Skip the buried
    // bottom and recess the intake discs flush in the surrounding rim.
    if(h<.05) {
      add(new THREE.CircleGeometry(r,n).rotateX(-Math.PI/2),tint,x,y+.004,z);
      return;
    }
    const g=new THREE.CylinderGeometry(r*taper,r,h,n);
    g.setIndex(new THREE.BufferAttribute(g.index!.array.subarray(0,n*9),1));
    add(g,tint,x,y+h/2,z);
  }
  // A square-section beam between two support points, plus a round
  // housing for the larger high-pressure mains.
  type V=[number,number,number];
  function tie(a:V,b:V,d:number,tint:number,round=false){
    const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b);
    const length=p.distanceTo(q);
    const shape=round?new THREE.CylinderGeometry(d*.5,d*.5,length,9):
      new THREE.BoxGeometry(d,length,d);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0,1,0),q.sub(p).normalize()));
    add(shape,tint,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
  }
  const alloy=0x404952, red=0x784734, brass=0xa77b53, shadow=0x0f191f;
  // One maintenance crane per flank. The booms operate over the tide
  // channel and stay outside the playable deck at any camera angle.
  function crane(side:number,end:number) {
    const x=end*20,z=side*54;
    hub(x,2.48,z,1.6,1.05,dark,.882);
    hub(x,3.53,z,1.54,.28,zinc);
    hub(x,3.81,z,1.38,.63,steel,.833);
    beam(x-.5*end,4.69,z-.6*side,4.1,.55,3.7,dark);
    beam(x-1.34*end,5.79,z-1.55*side,2.5,1.73,2.28,alloy);
    beam(x+.67*end,5.65,z-1.72*side,1.67,1.5,1.81,steel);
    beam(x+.67*end,6.18,z-1.83*side,1.71,.52,2,glass);
    beam(x+.67*end,6.54,z-1.82*side,1.94,.19,2.16,zinc);
    // Folded window returns, roof tie-downs and the hinge pins of
    // the counterweight beside the operator's cab.
    for(const s of [-1,1]) {
      const post=x+.67*end+s*.8;
      beam(post,6.14,z-2.8*side,.094,.63,.15,steel);
      beam(post,6.65,z-1.74*side,.09,.13,1.22,alloy);
      tie([x+s*1.24,4.76,z-2.47*side],[post,5.57,z-2.85*side],.16,red);
      beam(x+end*(s*.84-1.34),5.85,z-2.69*side,.14,1.59,.18,dark);
    }
    const drive=x-end*1.34, yaw=side>0?Math.PI:0;
    plate(drive,5.86,z-side*2.66,1.32,1.07,shadow,yaw);
    for(let i=0;i<5;i++)plate(drive,5.48+.19*i,z-side*2.67,1.24,.103,alloy,yaw);
    plate(drive,5.13,z-side*2.67,.46,.1,brass,yaw);
    const node=(t:number,k:number):V=>[x+end*(.18+5.74*t)+k*(1-.56*t),
      5.21+5.58*t,z+side*(.82+8.09*t)];
    for(const k of [-1,1]){
      tie(node(0,k),node(1,k),.225,red);
      tie([x+k*1.32,4.96,z-side*1.03],[x,9.12,z],.24,steel);
      tie([x,9.12,z],node(.89,k),.08,zinc);
      for(let j=0;j<6;j++)tie(node(j/6,k),node((j+1)/6,-k),.112,steel);
    }
    tie([x,9.12,z],node(0,0),.36,red);
    tie(node(1,-1),node(1,1),.48,dark);
    const [a,h,b]=node(1,0);
    tie([a,h,b],[a,4.7,b],.08,dark);
    hub(a,4.17,b,.38,.58,red,.63);
    beam(a,3.92,b,.14,.61,.17,dark);
    beam(a+.11,3.64,b,.36,.12,.17,alloy);
    beam(a+.27,3.74,b,.12,.22,.17,alloy);
  }
  function exchange(side:number,end:number) {
    const x=end*26,z=side*54;
    beam(x,2.78,z,10.24,.41,4.69,dark);
    beam(x,3.71,z,9.86,1.6,4.4,steel);
    beam(x,4.58,z,10.13,.19,4.49,zinc);
    // A low heat exchanger and oil separators, fed from the service main.
    beam(x,3.81,z-2.19*side,7.28,1.1,.38,shadow);
    for(let j=0;j<7;j++)beam(x-3.12+j*1.04,3.78,z-side*2.41,.14,1.19,.31,steel);
    for(const sign of [-1,1]) {
      const a=x+sign*2.36;
      hub(a,4.66,z,1.74,.5,steel,.9);
      hub(a,5.14,z,1.35,.16,dark);
      for(let i=-2;i<=2;i++)beam(a,5.33,z+i*.46,2.54-i*i*.147,.093,.14,alloy);
    }
    // The flues taper above the fan floor. Join all three to the
    // exchanger with a railed gallery and a common external header.
    beam(end*17.84,4.37,z-side*.99,7.01,.16,.87,steel);
    beam(end*17.84,4.66,z-side*1.38,7,.047,.05,zinc);
    beam(end*17.84,3.31,z-side*1.55,7.01,.31,.28,alloy);
    for(let i=0;i<=4;i++)beam(end*(14.39+1.72*i),4.55,z-side*1.38,.052,.26,.052,steel);
    for(const j of [0,1,2]){
      const p=end*(19-j*1.94), top=8.54-j*1.23;
      hub(p,2.57,z,.95,1.8,steel,.81);
      hub(p,4.37,z,.77,top-4.53,alloy,.62);
      add(new THREE.CylinderGeometry(.55,.57,.35,12,1,true),red,p,top-.17,z);
      hub(p,top-.16,z,.55,.04,shadow);
      add(new THREE.RingGeometry(.43,.55,12).rotateX(-Math.PI/2),steel,p,top+.006,z);
      // Return the flue lip down to the soot-black throat. This seals
      // the inside even at glancing angles from an aircraft.
      const lip=new THREE.RingGeometry(.29,.43,12).rotateX(-Math.PI/2);
      for(let i=0;i<=12;i++)lip.attributes.position.setY(i,-.167);
      lip.computeVertexNormals();
      add(lip,dark,p,top+.006,z);
      for(const t of [.04,.72]) {
        const radius=.82-.29*t;
        add(new THREE.CylinderGeometry(radius,radius,.099,12,1,true),zinc,p,4.43+(top-4.53)*t,z);
      }
      tie([p,4.49,z-.8*side],[p,top-.32,z-.53*side],.091,dark);
      tie([p,3.42,z],[p,3.42,z-side*2.05],.6,steel,true);
      tie([p,3.42,z-side*2.05],[p,2.48,z-side*2.05],.63,zinc,true);
    }
  }
  function breakwater(side:number,end:number) {
    const x=end*24,z=side*50.92;
    beam(x,.26,z,31.8,.49,2.7,dark);
    beam(x,1.3,z,31.4,1.71,1.96,alloy);
    beam(x,2.12,z,31.9,.23,2.56,steel);
    beam(x,2.39,z+.87*side,31.94,.32,.83,dark);
    for(let i=0;i<4;i++) {
      const a=end*(12+i*8);
      const h=(side*end>0)===(i%3===0)?1.57:1.23;
      beam(a,1.23,z-side*1.05,6.67,h,.44,dark);
      beam(a,1.29,z-side*1.28,5.67,h*.68,.16,steel);
      beam(a,1.03,z-side*1.36,1.65,.37,.19,shadow);
      for(const d of [-1,1]) {
        const q=a+d*3.41;
        tie([q,.19,side*49.42],[q,2.53,side*50.62],.66,alloy);
        beam(q,2.41,side*50.99,.83,.44,1.45,zinc);
      }
      for(const sign of [-1,1]){
        const q=a+sign*1.92;
        beam(q,1.18,z-side*1.44,1.2,.64,.21,shadow);
        for(const dy of [-.15,.15])plate(q,1.19+dy,z-side*1.554,1.12,.075,alloy,side>0?Math.PI:0);
      }
    }
    // Tie a cast gutter to the deck, then step down into the lock.
    beam(x,2.28,side*49.71,31.6,.16,.25,dark);
    tie([x-end*15.45,2.53,side*49.93],[x+end*15.45,2.53,side*49.93],.22,steel,true);
    if(side*end>0)crane(side,end); else exchange(side,end);
  }
  // Local coordinates match the four battered octagons in citadel().
  // A skirt backs the imported lamps where the wall slopes away from
  // the lenses. The gallery wraps the existing mast, clear of the roof.
  function watch(end:number,side:number) {
    const x=52*end,z=49.5*side, front=-end*Math.PI/2, flank=side>0?Math.PI:0;
    beam(47.87*end,3.28,z,.86,3.11,3.6,dark);
    beam(47.78*end,4.91,z,1.34,.21,3.97,steel);
    for(const offset of [-1.2,0,1.2])
      plate(47.43*end,3.3,z+offset,.59,2.96,shadow,front);
    // Recess the intake behind two guard piers along the flank.
    beam(x,3.21,45.66*side,4.56,4.92,1.41,alloy);
    plate(x,3.27,44.94*side,4.15,4.28,shadow,flank);
    for(let i=0;i<7;i++)plate(x,1.44+.6*i,44.93*side,4.09,.29,steel,flank);
    for(const d of [-1,1]){
      beam(x+1.41*d,3.12,44.93*side,.19,5.3,.4,zinc);
      tie([x+1.34*d,8.67,z],[x,10.94,z],.084,alloy);
    }
    const ring=(y:number,r:number,h:number,c:number,top=r)=>{
      const g=new THREE.CylinderGeometry(top,r,h,8,1,true,Math.PI/8);
      add(g,c,x,y+h/2,z);
    };
    ring(7.52,3.67,.2,steel,3.35);
    ring(7.72,3.35,.76,glass);
    ring(8.48,3.35,.21,alloy,3.54);
    add(new THREE.CircleGeometry(3.54,8,Math.PI/8).rotateX(-Math.PI/2),zinc,x,8.69,z);
    for(const d of [-.87,0,.87]){
      plate(x-3.11*end,8.1,z+side*d,.082,.83,steel,front);
      plate(x+d,8.1,z-3.11*side,.082,.83,steel,flank);
    }
  }
  // A 2.2 m service door between the hydraulic lift and the signalling
  // plinth. The ladder runs from the .22 high curb to the .69 landing.
  function access(end:number,side:number) {
    const x=(offset:number)=>end*(46+offset);
    const z=side*12.08, yaw=-end*Math.PI/2;
    beam(x(2.36),2.21,side*14.5,.94,3.98,3.54,dark);
    beam(x(2.29),4.31,side*14.5,1.23,.18,3.85,steel);
    beam(x(3.19),.61,z,3.05,1.2,1.49,steel);
    plate(x(1.66),.92,z,.39,.5,shadow,yaw);
    plate(x(1.65),.92,z,.27,.44,alloy,yaw);
    plate(x(1.64),1.03,z,.14,.063,glass,yaw);
    for(const a of [-1,1])beam(x(1.57),.92,z+a*.186,.2,.52,.052,steel);
    for(const y of [.8,.95])beam(x(1.63),y,z+.1,.064,.034,.074,brass);
    beam(x(1.59),1.19,z,.26,.042,.44,zinc);
    beam(x(1.53),.657,z,.87,.069,1.67,alloy);
    for(const a of [-.76,.23])beam(x(1.13),.8,z+a*side,.035,.24,.035,zinc);
    beam(x(1.13),.92,z-.265*side,.038,.039,1.04,zinc);
    const ladder=z+.455*side;
    beam(x(.91),.12,ladder,1.07,.2,.6,alloy);
    for(const a of [-1,1])beam(x(1.12),.47,ladder+a*.105,.04,.56,.04,steel);
    for(let k=0;k<7;k++)
      add(new THREE.CylinderGeometry(.017,.017,.21,4,1,true).rotateX(Math.PI/2),
        zinc,x(1.12),.247+k*.07,ladder);
  }
  function forecourt(end:number) {
    const p=(distance:number)=>end*(46+distance);
    // Sliding blast doors on paired guide rails under a steel lintel.
    beam(p(2.43),3.96,0,1.92,.43,22.31,dark);
    beam(p(2.12),4.19,0,1.3,.18,21.55,steel);
    for(const d of [-1,1]){
      watch(end,d);
      access(end,d);
      const yaw=-end*Math.PI/2;
      for(const bay of [20,26,32]){
        const u=d*bay;
        // The baked hangar doors end at x=49.55. Protect each guide
        // track and close the gap under the leaves with a steel sill.
        beam(p(3.82),.24,u,.84,.48,4.17,alloy);
        for(const a of [-1,1])beam(p(3.62),1.72,u+a*1.93,.41,2.69,.213,alloy);
        plate(p(3.54),1.73,u,3.63,2.34,shadow,yaw);
        for(let i=0;i<4;i++)plate(p(3.53),.81+i*.6,u,3.52,.49,i===3?dark:steel,yaw);
        for(const a of [-1,1]) {
          plate(p(3.52),2.57,u+a*.87,1.38,.2,glass,yaw);
          plate(p(3.52),.77,u+a*1.48,.27,.11,brass,yaw);
        }
      }
      const z=d*5.02;
      beam(p(2.06),1.67,z,.44,3.14,9.18,alloy);
      beam(p(1.86),1.67,z,.31,2.33,7.87,dark);
      for(let i=0;i<3;i++)beam(p(1.73),.99+i*.68,z,.17,.42,7.43,steel);
      beam(p(1.73),1.67,z,.2,2.53,.21,alloy);
      beam(p(1.69),1.68,d*.85,.66,2.94,.63,steel);
      for(const y of [.83,2.52]){
        beam(p(1.54),y,d*.97,.46,.37,1.36,dark);
        beam(p(1.28),y,d*.97,.21,.18,.88,brass);
      }
      const rail=d*10.56;
      beam(p(2.35),2.34,rail,1.55,4.63,1.63,steel);
      beam(p(1.54),2.38,rail,.29,3.36,1.03,dark);
      tie([p(1.35),.1,rail],[p(1.35),3.98,rail],.44,zinc,true);
      beam(p(2.12),4.81,rail,2.21,.48,2.03,alloy);
      // Service pipes and shell-proof cooling shutters on the first tier.
      for(const off of [6.1,6.95]){
        tie([p(off),5.22,d*13.1],[p(off),5.22,d*31.84],.49,steel,true);
        for(const a of [14,21,28,31])beam(p(off),5.22,d*a,.69,.69,.24,zinc);
      }
      beam(p(8.45),5.18,d*23.5,4.23,.65,9.68,alloy);
      beam(p(8.45),5.54,d*23.5,3.23,.27,8.93,shadow);
      for(let i=0;i<8;i++)beam(p(8.45),5.66,d*(19.9+i*1.03),3.27,.32,.46,steel);
      beam(p(15.9),9.55,d*23.67,2.48,.54,16.78,dark);
      for(const level of [10,10.68]){
        beam(p(15.32),level,d*23.67,1.1,.52,16.87,alloy);
        beam(p(14.76),level,d*23.67,.29,.22,16,dark);
      }
      beam(p(15.87),11.19,d*23.67,2.71,.49,17.16,steel);
    }
    const u=p(16.3);
    beam(u,12.36,0,3.36,.63,23.6,alloy);
    beam(u,13.58,0,2.72,1.92,23.14,glass);
    beam(u,14.71,0,3.95,.43,24.21,steel);
    for(let i=-3;i<=3;i++){
      beam(p(14.9),13.55,3.36*i,.66,2.51,.44,steel);
      beam(p(14.65),12.61,3.36*i,.31,.22,.79,brass);
    }
  }
  for(const end of [-1,1])forecourt(end);
  // Span the lock with a mobile hoist on the western gate. The eastern
  // leaves a clear channel below two independent capstans.
  for(const side of [-1,1]) {
    const z=side*54.35;
    // The rock shelf reaches y=1.04 under the far side of the hoist.
    // Keep the track level over that crest before running into the tide.
    function slipway(start:number,end:number,y0:number,y1:number){
      const span=Math.hypot(end-start,y1-y0), pitch=side*Math.atan2(y0-y1,end-start);
      const plate=(x:number,width:number,h:number,level:number,tint:number)=>{
        const g=new THREE.BoxGeometry(width,h,span).translate(0,level-h/2,0).rotateX(pitch);
        add(g,tint,x,(y0+y1)*.5,side*(start+end)*.5);
      };
      plate(0,4.81,.78,0,alloy);
      for(const s of [-1,1]){
        plate(s*1.65,.25,.14,.11,zinc);
        plate(s*2.29,.26,.34,.16,steel);
      }
      // The gap between tracks is free of rails, with shallow traction
      // ribs in the area above the waterline.
      for(let i=1;i<5;i++){
        const u=i/6;
        add(new THREE.BoxGeometry(2.48,.09,.19).rotateX(pitch),dark,0,
          y0+(y1-y0)*u+.015,side*(start+(end-start)*u));
      }
    }
    slipway(49.04,53.04,.19,1.29);
    const apron=side*56.52;
    beam(0,.49,apron,4.81,1.6,6.96,alloy);
    slipway(60,68,1.29,-1.21);
    for(const sign of [-1,1]){
      beam(sign*1.65,1.336,apron,.25,.13,6.96,zinc);
      beam(sign*2.29,1.28,apron,.26,.34,6.96,steel);
      hub(sign*1.15,1.29,z+side*2.7,.65,.52,steel,.87);
      hub(sign*1.15,1.81,z+side*2.7,.64,.12,dark);
    }
    if(side>0) {
      for(const d of [-1,1]){
        beam(0,8.14,z+d*.91,8.22,.61,.38,steel);
        beam(0,8.59,z+d*.91,8.12,.21,.44,zinc);
      }
      beam(.75,8.9,z,2.66,.68,2.55,dark);
      beam(.95,9.53,z,1.74,.67,2.15,alloy);
      tie([.75,8.69,z],[.75,5.92,z],.12,shadow);
      beam(.75,5.72,z,.38,.54,.51,red);
    }
  }
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    breakwater(side,end);
    const x = end * 5.2, z = side * 54.35;
    // The imported vertical signal sits at |z|=49.08..49.16, but the
    // battered lock recedes to 50.18 behind its head. Carry it on a
    // grounded pier with a recessed gasket, storm hood and lens guards.
    beam(x,2.72,side*49.88,1.04,5.27,1.3,alloy);
    beam(x,.31,side*49.68,1.29,.68,1.72,dark);
    beam(x,.71,side*49.74,1.34,.16,1.83,steel);
    beam(x,3.3,side*49.21,.68,3.69,.16,shadow);
    beam(x,5.22,side*49.62,1.26,.27,1.86,steel);
    beam(x,5.39,side*49.64,1.32,.10,1.92,zinc);
    for (const s of [-1,1]) {
      beam(x+s*.31,3.3,side*49.13,.14,3.81,.34,steel);
      beam(x+s*.45,1.12,side*49.27,.16,.82,.47,dark);
    }
    for (const level of [2.18,4.42]) beam(x,level,side*49.04,.72,.082,.13,alloy);
    // Stacked, recessed observation gallery under a projecting storm visor.
    beam(x, 8.96, z, 3.5, .22, 6.5, steel);
    beam(x, 9.38, z, 3.08, .66, 5.96, glass);
    beam(x, 9.78, z, 3.68, .18, 6.62, zinc);
    for (const a of [-1, 1]) {
      beam(x + a * 1.55, 9.4, z, .19, .74, 5.96, steel);
      beam(x + a * .85, 9.38, z - side * 3, .11, .68, .12, zinc);
      // Side access gallery and the paired hydraulic risers follow the
      // battered concrete. A thin deck bridges them below the windows.
      beam(x + a * 2.05, 7.12, z, .73, .25, 6.96, steel);
      beam(x + a * 2.37, 7.42, z, .06, .14, 6.92, zinc);
      for (const station of [-2.95, 0, 2.95]) {
        const riser = z + station;
        beam(x + a * 2.37, 7.28, riser, .08, .44, .11, steel);
        add(new THREE.BoxGeometry(.43, 6.79, .82).rotateZ(a * .122), dark, x + a * 2.32, 3.52, riser);
        for (const offset of [-.18, .18]) {
          add(new THREE.CylinderGeometry(.13, .13, 7.1, 10, 1, true).rotateZ(a * .122), zinc, x + a * 2.55, 3.52, riser + offset);
        }
        for (const level of [1.2, 4.85, 6.64]) {
          beam(x + a * (2.97 - level * .122), level, riser, .44, .19, .9, steel);
        }
      }
      // Intake grilles follow the slope of the concrete.
      const slot = x + a * 1.13;
      add(new THREE.BoxGeometry(.68, 4.8, .23).rotateX(side * .122), dark, slot, 4.62, side * 50.04);
      for (let i = 0; i < 8; i++) {
        beam(slot, 2.52 + .58 * i, side * (49.66 + i * .071), .74, .12, .32, steel);
      }
    }
    const rear = z + side * 1.24;
    hub(x, 9.86, rear, 1.39, .44, dark, .89);
    hub(x, 10.3, rear, 1.18, .55, steel, .76);
    hub(x, 10.85, rear, .87, .14, zinc);
    hub(x, 10.99, rear, .66, .05, dark);
    hub(x, 11.04, rear, .6, .05, steel);
    hub(x, 9.86, z - side * 1.72, .37, .95, dark, .54);
    hub(x, 10.81, z - side * 1.72, .11, 2.85, zinc, .36);
    // Conduits and clamp saddles down both sides of the access way.
    for (const lane of [51.86, 54.64]) {
      add(new THREE.CylinderGeometry(.15, .15, 28, 10).rotateZ(Math.PI / 2), steel, end * 24, 2.73, side * lane);
      for (let i = 11; i < 39; i += 4) beam(end * i, 2.74, side * lane, .22, .4, .48, zinc);
    }
    for (const at of [16, 32]) {
      const u = end * at, v = side * 53.27;
      beam(u, 2.69, v, 4.4, .26, 2.14, dark);
      for (const a of [-1, 1]) {
        const fan = u + a * 1.05;
        hub(fan, 2.82, v, .94, .36, steel, .9);
        hub(fan, 3.18, v, .74, .03, dark);
        for (let j = -2; j <= 2; j++) beam(fan, 3.23, v + j * .25, 1.46 - j * j * .09, .06, .08, zinc);
      }
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .63, metalness: .46,
  }));
  // Steel sheeting and hydraulic fittings share the fleet's weathering
  // scan. Project in metres so the streaks keep one scale across parts.
  mesh.material.onBeforeCompile=sh=>{
    signalWash(sh);
    sh.uniforms.dockWear=surfaceUniforms.sdB;
    sh.vertexShader=sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDock;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 wall=vec2(position.x+position.z,position.y*.48);
        vDock=mix(wall,position.xz,abs(normal.y))*.27;`);
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec2 vDock;uniform sampler2D dockWear;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 wear=texture2D(dockWear,vDock).rgb;
        diffuseColor.rgb*=.65+.7*wear.b-.37*wear.g;
        diffuseColor.rgb+=.026*wear.r;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor+=wear.g*.16-wear.r*.23;`);
  };
  mesh.name = 'Sea lock galleries';
  mesh.receiveShadow = true;
  return mesh;
}
