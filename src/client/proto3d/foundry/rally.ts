import * as T from 'three'
import {wheelStops} from './chassis.ts'
import type {Drive} from './rolling.ts'
import type {Surface} from './hulls.ts'

const V = T.Vector3
const y=-.049, z=.419, radius=.133

// Light open-wheel running gear. A short CV shaft drives each upright
// between the wishbones. The fork clears the knuckle at full steering lock.
// The vertex shader weights the inboard half of the links with the tub.
export function rallyGear(far:boolean, ratio:number) {
  const group=new T.Group()
  group.scale.x=1/ratio
  const block=new T.BoxGeometry()
  const barrel=new T.CylinderGeometry(1,1,1,far?6:12)
  const hub=new T.CylinderGeometry(1,1,1,far?10:28)
  const nut=new T.CylinderGeometry(1,1,1,6)
  let drive:Drive|undefined
  function part(shape:T.BufferGeometry, tag:Surface, p:T.Vector3) {
    const mesh=new T.Mesh(shape)
    mesh.position.copy(p)
    mesh.name=tag
    if(drive&&!far)mesh.userData.drive=drive
    group.add(mesh)
    return mesh
  }
  function rod(tag:Surface, a:T.Vector3, b:T.Vector3, r:number, section:T.BufferGeometry=barrel) {
    const axis=b.clone().sub(a)
    const m=part(section,tag,a.clone().lerp(b,.5))
    const width=section===block?2*r:r
    m.scale.set(width,axis.length(),width)
    m.quaternion.setFromUnitVectors(new V(0,1,0),axis.normalize())
    return m
  }
  function ring(tag:Surface, p:T.Vector3, r:number, w:number, section=hub) {
    const m=part(section,tag,p)
    m.scale.set(r,w,r)
    m.rotation.x=Math.PI*.5
    return m
  }

  const bead=far?null:new T.TorusGeometry(.071,.003,6,32)
  const sidewall=far?null:new T.LatheGeometry([
    [.078,-.002],[.079,.0029],[.081,.0033],[.083,-.001],
    [.102,-.002],[.104,.0007],[.106,.0005],[.108,-.005],
  ].map(([r,w])=>new T.Vector2(r,w)),32).rotateX(Math.PI/2)
  const rubber=far?null:new T.LatheGeometry([
    [.067,-.065],[.082,-.07],[.098,-.068],[.114,-.061],[.123,-.047],
    [.125,-.035],[.125,.035],[.123,.047],[.114,.061],[.098,.068],
    [.082,.07],[.067,.065],[.067,-.065]
  ].map(([r,w])=>new T.Vector2(r,w)),32).rotateX(Math.PI/2)
  for(const s of [-1,1])for(const axle of wheelStops.scout){
    const x=axle*ratio, d=axle>0?-1:1
    const p=(a:number,b:number,c:number)=>new V(x+a,y+b,s*c)
    const top=p(d*.079,.153,.154), foot=p(d*.01,-.023,.307)
    const at=(t:number)=>top.clone().lerp(foot,t)
    drive=[.15,.342,0,1]
    // Separate cross-pins for both fork roots. All eight hinges are
    // carried by the narrow tunnel, including the outboard nose pins.
    for(const j of [-1,1]){
      const a=d*.058+j*.09
      const end=p(a,-.02,j*d>0?.135:.096)
      const upper=p(a*.94,.067,j*d>0?.136:.102)
      rod('steel',end,p(0,-.027,.343),.013,far?block:barrel)
      if(!far){
        rod('armor',upper,p(0,.032,.339),.0085)
        for(const A of [upper,end]){
          const b=A.clone().add(new V(0,0,-s*.062))
          ring('recess',b.lerp(A,.66),.019,.09,barrel)
          ring('steel',A.clone().add(new V(0,0,s*.026)),.014,.009,barrel)
          ring('trim',A.clone().add(new V(0,0,s*.033)),.008,.006,nut)
        }
      }
    }
    rod('trim',top,foot,.010)
    rod('steel',top,at(.61),.017)
    ring('steel',p(0,0,.345),.033,.061,barrel)
    if(!far){
      // Inboard pot joint and the corrugated gaiter on its outboard end.
      rod('steel',p(0,.004,.076),p(0,0,.344),.011)
      ring('steel',p(0,.004,.124),.029,.069,barrel)
      for(let i=0;i<4;i++){
        ring('rubber',p(0,0,.292+i*.011),.016+i*.003,.008,barrel)
        ring('rubber',p(0,0,.161+i*.01),.025-i*.002,.007,barrel)
      }
      const tie=p(d*.034,.002,.327)
      rod('trim',p(d*.114,.005,.11),tie,.0055)
      rod('steel',tie,p(0,.009,.35),.009)
      ring('steel',tie,.012,.024,barrel)
      rod('steel',p(0,-.036,.336),p(0,.046,.336),.015)
      ring('steel',foot,.016,.038,barrel)
      ring('trim',p(d*.011,-.023,.328),.008,.017,nut)
      ring('steel',top,.024,.061,barrel)
      ring('trim',p(d*.079,.153,.187),.011,.009,nut)
      // Preloaded coil between the upper and lower spring seats.
      for(const t of [.105,.157,.648])rod(t===.157?'trim':'steel',at(t),at(t+.044),.026)
      rod('recess',at(.29),at(.603),.0165)
      rod('rubber',at(.853),at(.933),.016)
      const axis=foot.clone().sub(top).normalize()
      const u=axis.clone().cross(new V(1,0,0)).normalize()
      const v=axis.clone().cross(u)
      class Spring extends T.Curve<T.Vector3>{
        constructor(){super()}
        getPoint(t:number){
          const a=Math.PI*2*5.5*t
          return at(.19+.46*t).addScaledVector(u,.0225*Math.sin(a)).addScaledVector(v,.0225*Math.cos(a))
        }
      }
      part(new T.TubeGeometry(new Spring(),66,.0039,5,false),'steel',new V())
    }

    drive=[x,y,radius,s*z]
    const hubAt=(k:number)=>p(0,0,z+k)
    if(!rubber||!bead||!sidewall){
      ring('rubber',hubAt(0),radius,.132)
      ring('armor',hubAt(.067),.062,.014,barrel)
      ring('steel',hubAt(.076),.029,.01,nut)
      continue
    }
    part(rubber,'rubber',hubAt(0))
    // A rolled bead guard and two groups of moulded witness bars on
    // the outer flank only. The sidewalls share the wheel rotation.
    part(sidewall,'rubber',hubAt(.0688)).rotation.x=s<0?Math.PI:0
    for (let i=0;i<8;i++) {
      const a=i*.126+(i>3?Math.PI-.504:0)
      const bar=part(block,'rubber',p(.094*Math.cos(a),.094*Math.sin(a),z+.069))
      bar.scale.set(.013,.004,.003)
      bar.rotation.z=a-.21
    }
    // Broken chevron tread with alternating centre and shoulder lugs.
    for(let i=0;i<30;i++)for(const flank of [-1,1]){
      const a=(i+flank*.125)*Math.PI/15
      const tread=part(block,'rubber',p(.127*Math.cos(a),.127*Math.sin(a),z+flank*.027))
      tread.scale.set(.011,.017,.052)
      tread.rotation.set(flank*.39,0,a,'ZXY')
      const side=part(block,'rubber',p(.117*Math.cos(a),.117*Math.sin(a),z+flank*.054))
      side.scale.set(i%2?.019:.026,.017,.025)
      side.rotation.set(flank*.26,flank*.65,a,'ZXY')
    }
    // Pressed wheel shield on a recessed dish. The split retaining
    // ring protects the inflation line, which turns with the hub.
    ring('steel',hubAt(0),.07,.123)
    ring('recess',hubAt(.061),.067,.005)
    ring('recess',hubAt(-.063),.055,.01)
    part(bead,'steel',hubAt(.068))
    ring('armor',hubAt(.065),.059,.009)
    ring('steel',hubAt(.07),.038,.008)
    ring('recess',hubAt(.074),.029,.009,barrel)
    ring('steel',hubAt(.08),.022,.006,barrel)
    ring('trim',hubAt(.084),.011,.004,nut)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const polar=(r:number,w:number)=>p(Math.cos(a)*r,Math.sin(a)*r,z+w)
      // Alternating cooling slots and reinforcing ribs stamped into
      // the dish. The six lugs sit just inside the raised annulus.
      if(i%2)ring('recess',polar(.048,.07),.008,.003,nut)
      else{
        const web=part(block,'steel',polar(.048,.07))
        web.scale.set(.024,.009,.005)
        web.rotation.z=a
        ring('trim',polar(.034,.075),.0036,.006,nut)
      }
      ring('steel',polar(.071,.071),.0044,.007,nut)
    }
    rod('steel',hubAt(.084),p(.026,.014,z+.082),.003)
    rod('steel',p(.026,.014,z+.082),p(.055,.013,z+.071),.003)
    ring('brass',p(.055,.013,z+.071),.004,.012,nut)
  }
  return group
}
