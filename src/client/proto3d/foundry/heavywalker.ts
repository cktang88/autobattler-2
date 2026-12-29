import * as T from 'three'
import type { Surface } from './hulls.ts'

// Heights, aft and fore limits, lateral centre and half-beam in thousandths
// of a frame. Stations define a closed horizontal octagon with pitched sides.
type Section=[number,number,number,number,number]
type P=[number,number,number]
const V=(p:P)=>new T.Vector3(...p).multiplyScalar(.001)

function mill(target:T.Group,far:boolean,side:number){
  function add(tag:Surface,g:T.BufferGeometry,p:P=[0,0,0]){
    const m=new T.Mesh(g);m.name=tag;m.position.copy(V(p));target.add(m);return m
  }
  function casting(tag:Surface,...rows:Section[]){
    const p:number[]=[],ix:number[]=[]
    for(const [h,a,b,z,r] of rows){
      const i=p.length/3,d=Math.min((b-a)*.21,r*.41,35)
      const ring=[[a+d,z-r],[b-d,z-r],[b,z-r+d],[b,z+r-d],[b-d,z+r],[a+d,z+r],[a,z+r-d],[a,z-r+d]]
      if(side<0)ring.reverse()
      for(const [x,c] of ring)p.push(x*.001,h*.001,c*side*.001)
      if(i)for(let j=0;j<8;j++){
        const l=i+j,k=i+(j+1)%8
        ix.push(l-8,l,k,l-8,k,k-8)
      }
    }
    const end=p.length/3-8
    for(let i=1;i<7;i++)ix.push(0,i,i+1,end,end+i+1,end+i)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(ix)
    const skin=geo.toNonIndexed();skin.computeVertexNormals()
    return add(tag,skin)
  }
  function point([x,y,z]:P):P{return [x,y,z*side]}
  function ram(tag:Surface,a:P,b:P,r:number,tip=r,n=far?7:14){
    const line=V(point(b)).sub(V(point(a)))
    const mesh=add(tag,new T.CylinderGeometry(tip*.001,r*.001,line.length(),n))
    mesh.position.copy(V(point(a))).addScaledVector(line,.5)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),line.normalize())
    return mesh
  }
  function plate(tag:Surface,p:P,l:number,h:number,w:number){
    return add(tag,new T.BoxGeometry(l*.001,h*.001,w*.001),point(p))
  }
  function pipe(path:P[],r:number){
    if(far)return
    add('rubber',new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>V(point(p)))),12,r*.001,7,false))
  }
  return {casting,ram,plate,pipe}
}

export function heavyMantle(hull:T.Group,id:string,far:boolean){
  if(id!=='warlord'&&id!=='titan')return
  const titan=id==='titan'
  for(const side of [-1,1]){
    const {casting,ram,plate,pipe}=mill(hull,far,side)
    if(titan){
      // Independent overhanging cheek, collar and three stacked spaced
      // armor shingles with a protected observation recess underneath.
      casting('steel',[-76,42,241,382,94],[-16,-193,281,388,153],[114,-298,309,405,177],[189,-253,246,418,152])
      for(let j=0;j<3;j++){
        const y=19+69*j,x=374-26*j,z=401+13*j
        casting('recess',[y-8,x-155,x-10,z,117],[y+24,x-141,x-33,z,128])
        casting('armor',[y,x-136,x,z,118],[y+26,x-175,x+8,z,143],[y+58,x-163,x-29,z,135],[y+62,x-152,x-44,z,117])
        if(!far)for(const s of [-1,1])ram('steel',[x-18,y+31,z+s*94],[x+3,y+31,z+s*94],8,7,8)
      }
      casting('armor',[177,-266,136,503,62],[212,-223,151,522,77],[248,-175,126,515,81],[276,-138,83,489,62])
      plate('recess',[12,266,524],139,13,78)
      if(!far)for(let j=0;j<8;j++)plate('steel',[-49+j*17,277,526],10,15,72).rotation.z=-.32
      ram('steel',[151,8,316],[353,-37,282],31,27)
      ram('glass',[352,-37,282],[365,-40,281],23,21)
      ram('heat',[364,-40,281],[368,-40,281],11)
      pipe([[-160,116,521],[-84,89,586],[43,97,579],[134,128,533]],9)
    }else{
      // Shoulder gearbox behind an arch of spaced armour. The outer shell
      // is swept back in plan, with a separate overlapping collar.
      ram('steel',[0,134,184],[0,134,426],86)
      ram('recess',[0,134,316],[0,134,397],101)
      ram('armor',[0,134,342],[0,134,362],106)
      ram('trim',[0,134,383],[0,134,394],98)
      casting('steel',[-21,21,185,488,27],[98,-127,199,442,80],[191,-211,169,403,74],[233,-165,91,358,68])
      casting('armor',[172,-218,164,391,79],[225,-168,168,375,90],[246,-147,138,351,77],[251,-105,108,342,63])
      casting('armor',[116,34,254,368,38],[141,-18,254,372,55],[208,-57,196,342,66],[222,-24,166,341,58])
      casting('armor',[-46,-34,165,547,31],[-23,-51,197,551,43],[102,-188,262,489,54],[163,-226,203,442,51],[179,-185,145,413,41])
      casting('steel',[-41,-43,153,559,28],[91,-187,257,504,45],[118,-211,233,484,38])
      casting('team',[-36,19,68,569,27],[83,-16,39,518,37],[121,-44,11,496,35])
      casting('armor',[-48,136,174,551,27],[-22,143,204,554,45],[92,208,274,494,54],[113,201,257,484,52])
      casting('recess',[41,198,271,499,26],[88,212,272,487,28])
      ram('steel',[207,72,488],[274,72,488],24)
      ram('glass',[274,72,488],[279,72,488],19)
      ram('heat',[279,72,488],[281,72,488],10)
      plate('recess',[-38,247,383],114,12,47)
      if(!far){
        for(let j=0;j<7;j++)plate('steel',[-83+j*15,259,383],8,10,43).rotation.z=-.32
        for(const x of [-66,82,164]){
          ram('steel',[x,-16,594],[x-58,92,541],6)
          ram('trim',[x,-16,586],[x,-16,599],6,6,6)
        }
        pipe([[-148,104,314],[-188,41,357],[-69,28,394],[-26,91,388]],12)
        pipe([[-169,126,295],[-196,18,281],[14,20,319],[52,74,332]],8)
      }
    }
  }
}

// Four-bar legs hang from transverse final drives. Keep rigid parts local
// to the animated hip so the return hose and piston stay registered in gait.
export function heavyLegs(titan:boolean,far:boolean){
  const base=new T.Group()
  for(const side of [-1,1]){
    const s=side, stance=titan?239:285, upper=mill(base,far,s)
    const limb=new T.Group()
    limb.name='limb'
    limb.position.z=s*stance*.001
    limb.rotation.y=-s*(titan?.052:.125)
    base.add(limb)
    const {casting,ram,plate,pipe}=mill(limb,far,s)
    const step=s*(titan?49:21)
    const kx=titan?137+step*.3:-154+step*.37, ky=titan?-291:-217, kz=titan?74:47
    const ax=titan?-52+step:206+step, ay=titan?-678:-503, az=titan?119:74
    const sole=ay-(titan?113:109)
    const hip:P=[0,0,0],knee:P=[kx,ky,kz],ankle:P=[ax,ay,az]
    function at(a:P,b:P,t:number,dx=0,dz=0):P{
      return [a[0]+(b[0]-a[0])*t+dx,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t+dz]
    }
    function actuator(a:P,b:P,r:number){
      ram('trim',a,b,r*.58)
      ram('steel',a,at(a,b,.55),r)
      ram('recess',at(a,b,.51),at(a,b,.59),r*1.12)
      ram('steel',at(a,b,.896),b,r*.91)
      if(!far){
        ram('brass',at(a,b,.56),at(a,b,.58),r*1.134)
        ram('trim',at(a,b,.097),at(a,b,.148),r*1.026)
      }
    }
    function axle([x,y,z]:P,r:number,w:number){
      const course=(tag:Surface,a:number,b:number,k:number,n=far?10:22)=>
        ram(tag,[x,y,z+a*w],[x,y,z+b*w],r*k,r*k,n)
      course('recess',-1,1,1)
      course('steel',.75,1.13,.907)
      course('armor',1.12,1.16,.783)
      course('steel',1.15,1.19,.499,10)
      course('recess',1.18,1.21,.329)
      if(far)return
      course('trim',1.19,1.24,.201,8)
      course('steel',-1.1,-.92,.804)
      for(let j=0;j<8;j++){
        const a=Math.PI*j/4,u=x+r*.637*Math.cos(a),v=y+r*.637*Math.sin(a)
        ram('trim',[u,v,z+w*1.145],[u,v,z+w*1.199],r*.068,r*.068,6)
      }
    }
    upper.ram('steel',[0,0,0],[0,0,stance],68)
    upper.ram('recess',[0,0,86],[0,0,stance-84],91)
    upper.casting('steel',[titan?-91:-55,-82,59,66,66],[-42,-168,127,83,85],[43,-178,169,79,78],[82,-118,97,58,58])
    upper.casting('armor',[-31,-102,106,57,52],[21,-176,172,88,84],[51,-128,185,97,61])
    upper.pipe([[-87,44,10],[-171,2,91],[-134,-25,151],[-15,2,183]],13)
    axle(hip,titan?103:104,titan?104:86)
    axle(knee,titan?89:72,titan?104:78)
    axle(ankle,titan?69:61,titan?95:83)
    ram('steel',hip,knee,titan?73:51)
    ram('recess',knee,ankle,titan?55:33)
    for(const dir of [-1,1]){
      actuator(at(hip,knee,.03,titan?-58:74,dir*65),at(hip,knee,.98,titan?-65:63,dir*58),23)
      actuator(at(knee,ankle,.023,titan?-81:-53,dir*57),at(knee,ankle,.982,titan?-42:-43,dir*51),titan?24:18)
      ram('steel',at(knee,ankle,.134,19,dir*52),at(knee,ankle,.945,10,dir*43),titan?28:17)
    }
    if(titan){
      // Castellated thigh, deep forward knee and segmented descending greave.
      casting('armor',[-222,kx-25,kx+63,kz-18,76],[-142,-31,182,49,105],[-82,-84,148,29,119],[-13,-53,90,0,92])
      casting('steel',[-169,39,121,144,13],[-62,-41,114,144,17],[-32,-29,58,112,12])
      casting('armor',[ky-103,kx+7,kx+65,kz,75],[ky-34,kx-19,kx+111,kz,108],[ky+33,kx-22,kx+123,kz,103],[ky+101,kx-27,kx+65,kz,81])
      casting('steel',[ky-77,kx+61,kx+89,kz,39],[ky-21,kx+99,kx+128,kz,56],[ky+41,kx+99,kx+128,kz,54],[ky+68,kx+79,kx+103,kz,44])
      plate('recess',[kx+126,ky+11,kz],8,38,83)
      if(!far)for(let j=-1;j<=1;j++)plate('steel',[kx+132,ky+11+j*11,kz],9,5,78).rotation.z=-.24
      for(let j=0;j<3;j++){
        const [x,y,z]=at(knee,ankle,.78-j*.211),r=76+13*j
        casting('steel',[y-54,x-19,x+74,z,r-28],[y+49,x+14,x+124,z,r-6])
        casting('armor',[y-57,x+16,x+74,z,r-17],[y-33,x+3,x+114,z,r],[y+28,x+18,x+135,z,r+4],[y+45,x+36,x+128,z,r])
        if(j===1)casting('team',[y-22,x+103,x+119,z,52],[y-4,x+108,x+125,z,59])
        if(!far)for(const d of [-1,1])ram('trim',[x+99,y-21,z+d*(r-27)],[x+126,y-21,z+d*(r-27)],6,6,6)
      }
      pipe([[-62,28,42],[-164,-54,72],[kx-161,ky+61,kz+92],[kx-46,ky,kz+78]],11)
    }else{
      // An open return linkage gives the lighter frame a pronounced hock.
      casting('steel',[ky+37,kx-46,kx+58,44,64],[-82,-129,56,39,84],[-28,-84,68,9,79])
      casting('armor',[ky+73,kx-34,kx+68,41,58],[-131,-163,26,62,94],[-51,-126,75,31,98],[-17,-59,67,14,71])
      casting('armor',[ky-58,kx-56,kx+17,kz,44],[ky-11,kx-96,kx+28,kz,81],[ky+79,kx-77,kx+26,kz,62])
      casting('team',[-121,-91,-32,144,9],[-106,-86,-29,142,9])
      actuator([kx+71,ky+51,kz],[ax+72,ay+25,az],26)
      for(const dir of [-1,1]){
        const z=dir*61
        actuator(at(knee,ankle,.104,32,z),at(knee,ankle,.921,44,z),21)
        ram('steel',at(knee,ankle,.067,-23,z),at(knee,ankle,.86,-37,z),19)
      }
      casting('armor',[-72,-132,57,4,71],[-11,-119,129,0,85],[69,-71,135,0,85],[98,-48,86,0,69])
      casting('steel',[-57,72,91,0,42],[58,114,144,0,59])
      casting('steel',[ay+22,ax-27,ax+84,az,62],[ay+79,ax-59,ax+92,az-9,73],[ay+149,ax-94,ax+15,az-21,62])
      casting('armor',[ay+28,ax+31,ax+101,az,46],[ay+88,ax+7,ax+98,az-9,62],[ay+124,ax-14,ax+59,az-21,47])
      pipe([[31,-7,61],[81,-112,124],[kx+67,ky-3,kz+98],[ax+47,ay+31,az+72]],9)
    }
    // The heel and splayed toes each have an independent rubber contact pad.
    const heel=titan?156:189
    casting('rubber',[sole,ax-heel,ax+56,az,96],[sole+21,ax-heel-7,ax+65,az,99])
    casting('steel',[sole+21,ax-heel-8,ax+72,az,99],[sole+49,ax-heel,ax+91,az,107],[ay+6,ax-73,ax+81,az,88])
    casting('armor',[sole+36,ax-heel,ax-57,az,93],[sole+61,ax-heel+8,ax-45,az,99],[ay+29,ax-75,ax-36,az,65])
    for(const d of [-1,1]){
      const z=az+d*(titan?64:61),tip=ax+(titan?211:182)
      casting('rubber',[sole,ax+24,tip,z,51],[sole+24,ax+17,tip+4,z,57])
      casting('armor',[sole+23,ax+22,tip+4,z,57],[sole+47,ax+13,tip,z,56],[ay-14,ax+18,tip-51,z,51],[ay+10,ax+34,tip-71,z,34])
      ram('steel',[ax+63,ay-41,z-58],[ax+63,ay-41,z+58],24)
      if(!far){
        plate('steel',[tip-23,sole+68,z],9,47,73).rotation.z=-.84
        for(let j=0;j<3;j++)plate('recess',[tip-9-j*22,sole+28,z],6,11,86)
      }
    }
  }
  return base
}
