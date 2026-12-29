import * as T from 'three'
import type { Surface } from './hulls.ts'

// The platform loads from the rear, between the open legs of the gantry.
// Only the quadrant and its cross shaft elevate with the barrel. The pinion
// and the two outer ribs are fixed to the traversing race.
export function siegeMount(far:boolean, gap:number, axis:number, elevating=false){
  const g=new T.Group()
  function part(tag:Surface,geo:T.BufferGeometry,x:number,y:number,z:number) {
    const m=new T.Mesh(geo)
    m.name=tag; m.position.set(x,y,z); g.add(m)
    return m
  }
  function pin(tag:Surface,x:number,y:number,z:number,r:number,l:number,ax:'x'|'y'|'z'='z'){
    const m=part(tag,new T.CylinderGeometry(r,r,l,far?10:r>.05?32:12),x,y,z)
    if(ax==='z')m.rotation.x=Math.PI/2
    if(ax==='x')m.rotation.z=Math.PI/2
  }
  function rib(tag:Surface,z:number,w:number,xy:number[][],d=.006){
    const path=new T.Shape(xy.map(([x,y])=>new T.Vector2(x,y)))
    const geo=new T.ExtrudeGeometry(path,{depth:w,bevelEnabled:!far,bevelSegments:1,bevelThickness:d,bevelSize:d})
    part(tag,geo,0,0,z-w/2)
  }
  const x=.082
  if(elevating){
    pin('steel',0,0,0,.064,2*(gap+.092))
    for(const s of [-1,1]){
      const z=s*(gap+.036)
      // Circular rack concentric with the trunnion. Teeth engage the
      // reduction shaft at bottom dead centre throughout the working arc.
      const sector:number[][]=[]
      const n=far?8:22
      for(const r of [.203,.151])for(let i=0;i<=n;i++){
        const a=-1.72+2.53*(r>.16?i:n-i)/n
        sector.push([r*Math.sin(a),-r*Math.cos(a)])
      }
      rib('steel',z,.043,sector,.003)
      for(const a of [-1.51,-.48,.64]){
        part('armor',new T.BoxGeometry(.034,.14,.032),.107*Math.sin(a),-.107*Math.cos(a),z).rotation.z=a
      }
      if(!far)for(let j=0;j<22;j++){
        const a=-1.67+j*.116
        part('trim',new T.BoxGeometry(.012,.018,.035),.209*Math.sin(a),-.209*Math.cos(a),z).rotation.z=a
      }
    }
    return g
  }
  pin('steel',0,.033,0,.302,.092,'y')
  pin('recess',0,.083,0,.286,.023,'y')
  pin('trim',0,.098,0,.259,.01,'y')
  for(const s of [-1,1]){
    const z=s*(gap+.105)
    // Long triangular backstay with a window through to the loading tray.
    rib('steel',z,.061,[[-.386,.109],[-.31,.074],[.247,.076],[.319,.129],
      [.233,.164],[-.272,.143],[-.356,.153]])
    rib('armor',z,.058,[[-.36,.135],[-.262,.122],[.094,axis+.018],[.039,axis+.076],
      [-.038,axis+.072],[-.315,.219]])
    rib('steel',z,.066,[[.015,axis-.011],[.06,axis+.067],[.139,axis+.047],
      [.261,.155],[.211,.127],[.134,.142]])
    pin('steel',x,axis,z,.101,.105)
    pin('armor',x,axis,z+s*.053,.087,.025)
    pin('recess',x,axis,z+s*.067,.061,.016)
    pin('trim',x,axis,z+s*.074,.038,.019)
    pin('steel',x,axis-.247,z-s*.019,.038,.161)
    pin('armor',x,axis-.247,z+s*.064,.045,.043)
    // Power cylinders project aft, one each side of the feed throat.
    pin('steel',-.311,.201,z,.066,.411,'x')
    pin('armor',-.416,.201,z,.072,.183,'x')
    pin('team',-.308,.201,z,.068,.031,'x')
    pin('recess',-.522,.201,z,.056,.023,'x')
    pin('trim',-.536,.201,z,.032,.014,'x')
    if(far)continue
    for(const a of [-.481,-.36,-.161])pin('steel',a,.201,z,.075,.012,'x')
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      pin('trim',x+.074*Math.cos(a),axis+.074*Math.sin(a),z+s*.07,.008,.018)
    }
    const path=new T.CatmullRomCurve3([[-.452,.24,z],[-.38,.297,z+s*.029],
      [-.28,.296,z+s*.051],[-.176,.256,z+s*.055],[-.066,axis+.014,z+s*.021]].map(p=>new T.Vector3(...p)))
    part('rubber',new T.TubeGeometry(path,13,.012,7),0,0,0)
    pin('steel',-.303,.216,z,.033,.177)
    pin('trim',-.303,.216,z+s*.09,.023,.014)
  }
  return g
}
