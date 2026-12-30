import * as T from 'three'
import type { Point, Surface } from './hulls.ts'
import { makeShell } from './hulls.ts'
import { crawler } from './crawlers.ts'
import { millShell } from './bipedShell.ts'

// Bench drawings are in millimetres, with +X facing the target. Assemblies
// can be canted independently before the entire kit is cast as one mesh.
type Section = [length:number,radius:number]
export const X:Point=[1,0,0], Y:Point=[0,1,0], Z:Point=[0,0,1]
const yAxis=new T.Vector3(0,1,0)
const v=(p:Point)=>new T.Vector3(...p).multiplyScalar(.001)
export type Bench=ReturnType<typeof bench>
export function bench(){
  const {tools,finish}=makeShell(false)
  const mill=crawler(tools,false,1,1,1)
  const {turn,bolt,cast}=mill
  const extras=new T.Group()

  function assemble(){
    const body=finish()
    body.add(extras)
    return body
  }
  function attach(part:Bench,at:Point,angles:Point=[0,0,0]){
    const group=part.assemble()
    group.position.copy(v(at))
    group.rotation.set(...angles)
    extras.add(group)
  }
  function add(tag:Surface,g:T.BufferGeometry){
    const mesh=new T.Mesh(g)
    mesh.name=tag
    extras.add(mesh)
    return mesh
  }
  // A machined shoulder and its inside return share the same profile.
  // Keeping the bore open lets low-angle lights through the aperture.
  function profile(tag:Surface,at:Point,axis:Point,cuts:Section[],n=36){
    const rings=cuts.map(([d,r])=>new T.Vector2(r*.001,d*.001))
    const part=add(tag,new T.LatheGeometry(rings,n))
    part.position.copy(v(at))
    part.quaternion.setFromUnitVectors(yAxis,new T.Vector3(...axis).normalize())
  }
  function collar(tag:Surface,at:Point,axis:Point,r:number,inner:number,length:number,n=36){
    const c=Math.min((r-inner)*.22,length*.24)
    profile(tag,at,axis,[[0,r-c],[c,r],[length-c,r],[length,r-c],[length,inner+c],
      [length-c,inner],[c,inner],[0,inner+c],[0,r-c]],n)
  }
  function disc(tag:Surface,at:Point,axis:Point,r:number,t:number,n=28){
    turn(tag,at,[at[0]+axis[0]*t,at[1]+axis[1]*t,at[2]+axis[2]*t],r,r,n)
  }
  // Sweep an expanding passage along a curved centerline. One shell
  // avoids visible joints where the compressor volute grows in diameter.
  function scroll(tag:Surface,start:number,end:number,route:Point[]){
    const path=new T.CatmullRomCurve3(route.map(v))
    const tube=new T.TubeGeometry(path,route.length*2,.001,24)
    const {position,normal,uv}=tube.attributes
    for(let i=0;i<position.count;i++){
      const dr=.001*(start-1+(end-start)*uv.getX(i))
      position.setXYZ(i,position.getX(i)+normal.getX(i)*dr,
        position.getY(i)+normal.getY(i)*dr,position.getZ(i)+normal.getZ(i)*dr)
    }
    add(tag,tube)
  }
  function hose(tag:Surface,r:number,...route:Point[]){
    const path=new T.CatmullRomCurve3(route.map(v))
    add(tag,new T.TubeGeometry(path,route.length*4,r*.001,9))
    for(const end of [0,1]){
      const p=route[end?route.length-1:0],q=route[end?route.length-2:1]
      const axis=new T.Vector3().subVectors(v(q),v(p)).normalize().toArray()
      disc('steel',p,axis,1.67*r,2.7*r,8)
      disc('trim',p,axis,1.28*r,3.5*r,14)
    }
  }
  function casework(tag:Surface,x:number,y:number,z:number,l:number,h:number,w:number){
    const a=x-l/2,b=x+l/2,d=y-h/2,t=y+h/2,c=Math.min(l*.09,h*.12,w*.105,24)
    cast(tag,[a,d+c,t-c,w/2-c,z],[a+c,d,t,w/2,z],[b-c,d,t,w/2,z],[b,d+c,t-c,w/2-c,z])
  }
  // Annular foot with a clamping ring and a separate inner race.
  function foot(r:number,h:number,x=0,z=0){
    disc('steel',[x,0,z],Y,r,.36*h)
    disc('recess',[x,.34*h,z],Y,r*.91,.6*h)
    collar('trim',[x,.39*h,z],Y,r*.93,r*.89,.075*h)
    disc('steel',[x,.7*h,z],Y,.81*r,.3*h)
    collar('brass',[x,.63*h,z],Y,r*.847,r*.804,.107*h)
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5
      bolt(x+.95*r*Math.cos(a),.36*h,z+.95*r*Math.sin(a),r*.028)
    }
  }
  function cap(x:number,y:number,z:number,r:number){
    disc('steel',[x,y,z],Z,r,r*.3)
    collar('trim',[x,y,z+r*.22],Z,r*.94,r*.74,r*.14,28)
    disc('recess',[x,y,z+r*.29],Z,r*.72,r*.09)
    disc('brass',[x,y,z+r*.32],Z,r*.5,r*.1,8)
    disc('steel',[x,y,z+r*.41],Z,r*.36,r*.14,8)
    disc('recess',[x,y,z+r*.54],Z,r*.205,r*.02,6)
  }
  return {...mill,...millShell(tools,false).sides(),assemble,attach,profile,collar,disc,scroll,hose,casework,foot,cap}
}
