import * as T from 'three'
import type {Outrigger} from '../../../shared/outriggers.ts'

// Stops are measured to the lowest spinning barrel. Lower the rotary
// through the cleft at the bow, hold up over the two arms, then open
// the full depression arc over the track sides. The stern has a second
// narrow channel between its two radiator cassettes.
export function avengerDepression(c:number) {
  const {smoothstep}=T.MathUtils
  const broadside=1-smoothstep(c,.654,.885)
  const bow=smoothstep(c,.994,1)
  const radiators=smoothstep(-c,.555,.819)
  const stern=smoothstep(-c,.953,.998)
  const spar=1-smoothstep(c,.88,.955)
  return .286+.014*spar+.298*broadside+.073*bow-.128*radiators+.068*stern
}

type Rail=[x:number,low:number,high:number,inside:number,outside:number]

// The remote station must clear the idler even at full inward lock. Its
// long span is a box-section extension of the track guard, through-bolted
// into the forward knuckle. A trailing tie rod braces the open underside.
export function warhulkArm(pt:Outrigger,far:boolean){
  const g=new T.Group()
  const [x,y,offset]=pt.seat,z=Math.abs(offset),s=Math.sign(offset)
  const heavy=pt.scale>.2,r=heavy?.067:.052, end=x-r*.74
  const scale=new T.Vector3(4.56/3.26,.89,1)
  function beam(tag:string,...rows:Rail[]){
    const p:number[]=[],idx:number[]=[]
    for(const [u,b,t,l,h] of rows){
      const v=p.length/3
      const f=Math.min(.022,.31*(t-b),.33*(h-l))
      for(const [y,z] of [[b,l+f],[b+f,l],[t-f,l],[t,l+f],[t,h-f],[t-f,h],[b+f,h],[b,h-f]])p.push(u,y,z*s)
      if(v)for(let j=0;j<8;j++){
        const a=v+j,b=v+(j+1)%8
        idx.push(a-8,b-8,b,a-8,b,a)
      }
    }
    const last=p.length/3-8
    for(let i=1;i<7;i++)idx.push(0,i+1,i,last,last+i,last+i+1)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setIndex(s===1?idx:idx.reverse())
    const flat=geo.toNonIndexed()
    flat.computeVertexNormals()
    const m=new T.Mesh(flat)
    m.name=tag
    g.add(m)
  }
  // Cut plates in drawing coordinates, add pins and bearings in common
  // transverse units. Unscale before the whole hull is baked together.
  const hardware=new T.Group()
  hardware.scale.set(1/scale.x,1/scale.y,1)
  g.add(hardware)
  const point=(p:T.Vector3)=>p.multiply(scale)
  function pin(tag:string,a:[number,number,number],b:[number,number,number],r:number,t=r,n=12){
    const low=point(new T.Vector3(a[0],a[1],a[2]*s))
    const high=point(new T.Vector3(b[0],b[1],b[2]*s))
    const d=high.clone().sub(low)
    const m=new T.Mesh(new T.CylinderGeometry(t,r,d.length(),far?8:n))
    m.name=tag
    m.position.lerpVectors(low,high,.5)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
    hardware.add(m)
  }
  beam('steel',[.262,.129,.173,.328,.432],[.359,.122,.193,.361,.484],[.482,.104,.162,.427,.566],
    [end,.091,.136,z-r,z+r*.87],[x+.011,y+.024,.127,z-.038,z+.029])
  beam('armor',[.257,.151,.192,.351,.415],[.33,.134,.218,.336,.48],
    [.451,.125,.183,.403,.545],[.512,.121,.159,.476,.575])
  beam('armor',[.518,.105,.159,.481,.575],[end,.106,.147,z-.049,z+.037],
    [x+.016,y+.051,y+.073,z-.027,z+.023])
  pin('steel',[x,y+.003,z],[x,.124,z],r,r*.92,24)
  pin('recess',[x,y-.005,z],[x,y+.021,z],r*.88,r*.88,24)
  pin('armor',[x,.117,z],[x,.152,z],r*.98,r*.81,24)
  if(far)return g
  pin('steel',[x,.15,z],[x,.158,z],r*.65,r*.61,18)
  pin('trim',[x,.158,z],[x,.16,z],r*.28,r*.27,8)
  pin('steel',[.376,.153,.439],[.376,.153,.518],.043,.044,18)
  pin('recess',[.376,.153,.517],[.376,.153,.529],.033,.033,18)
  pin('steel',[.376,.153,.528],[.376,.153,.541],.019,.018,12)
  pin('trim',[.376,.153,.541],[.376,.153,.544],.009,.009,6)
  pin('steel',[.394,.138,.523],[.521,.108,.594],.016)
  pin('trim',[.518,.109,.593],[x-.02,y+.056,z+r*.89],.009)
  pin('steel',[x-.025,y+.056,z+r*.59],[x-.025,y+.056,z+r],.018)
  beam('steel',[.343,.191,.212,.417,.449],[.444,.164,.195,.461,.536],[.483,.149,.181,.494,.553])
  for(let i=0;i<5;i++){
    const u=.389+.015*i,h=.213-.0038*i,v=.474+.01*i
    pin('steel',[u,h-.01,v-.033],[u,h-.01,v+.018],.005)
  }
  for(const [u,v,h] of [[.315,.411,.218],[.346,.394,.216],[.459,.508,.184],[.546,.545,.16],[end,.593,.148]]){
    pin('steel',[u,h-.019,v],[u,h+.003,v],.008,.009,8)
    pin('trim',[u,h+.002,v],[u,h+.007,v],.005,.005,6)
  }
  return g
}
