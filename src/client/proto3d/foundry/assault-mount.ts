import * as T from 'three'
import type {Surface} from './hulls.ts'

// The Juggernaut's glacis turns with its projector. The two impact shields
// sweep back past the trunnion, with daylight between the cheek and breech.
// Dimensions are local to the bearing frame. Pitch stays on the gun.
export function assaultMount(far:boolean,width:number,axis:number,kind:string) {
  const g=new T.Group()
  const gap=width/2
  const axle=.082
  const thermal=kind==='heatray'||kind==='plasmaorb'
  function part(tag:Surface,geo:T.BufferGeometry,x=0,y=0,z=0) {
    const m=new T.Mesh(geo)
    m.name=tag
    m.position.set(x,y,z)
    g.add(m)
    return m
  }
  function drum(tag:Surface,h:number,r:number,depth:number) {
    // Horse-shoe collar: leave a clear sector in front of the axle so
    // the tube can depress into the glacis gap without hitting the drive.
    const throat=gap+.016, a=Math.asin(throat/r)
    const p=new T.Shape()
    p.moveTo(-.042,throat)
    p.lineTo(r*Math.cos(a),throat)
    p.absarc(0,0,r,a,2*Math.PI-a,false)
    p.lineTo(-.042,-throat)
    p.closePath()
    const geo=new T.ExtrudeGeometry(p,{depth,bevelEnabled:false,curveSegments:far?6:20})
    part(tag,geo,0,h-depth*.5,0).rotation.x=-Math.PI/2
  }
  // The recessed collar sits inside the hull's fixed ring.
  drum('steel',.087,.266,.057)
  drum('recess',.122,.281,.022)
  drum('trim',.138,.267,.011)
  drum('steel',.153,.253,.021)
  for(const s of [-1,1]){
    function pin(tag:Surface,x:number,y:number,z:number,r:number,len:number){
      part(tag,new T.CylinderGeometry(r,r,len,far?10:22),x,y,z*s).rotation.x=Math.PI/2
    }
    // Variable-section armour plate. A wide upper bevel catches light
    // along the cutting edge as the turret swings out across the deck.
    type Row=[x:number,lo:number,hi:number,inner:number,outer:number]
    function plate(tag:Surface,...rows:Row[]){
      const p:number[]=[],ix:number[]=[]
      for(const [x,a,b,i,o] of rows) {
        const h=b-a,w=o-i,base=p.length/3
        for(const [u,v] of [[.06,0],[.85,0],[1,.23],[.91,.61],[.66,.97],[.47,1],[.12,1],[0,.83],[0,.16]]) {
          p.push(x,a+v*h,s*(i+u*w))
        }
        if(base>0)for(let k=0;k<9;k++){
          const c=base+k,d=base+(k+1)%9
          ix.push(c-9,c,d,d-9,c-9,d)
        }
      }
      const end=p.length/3-9
      for(let i=1;i<8;i++)ix.push(0,i,i+1,end,end+i+1,end+i)
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geo.setIndex(s===1?ix:ix.reverse())
      const skin=geo.toNonIndexed()
      skin.computeVertexNormals()
      part(tag,skin)
    }
    // Each stub shaft ends in a geared hub. Its upper and lower supports
    // bridge the bearing to a swept cheek, leaving a triangular opening.
    plate('steel',[-.219,.122,.222,gap+.008,gap+.108],
      [-.06,.116,.294,gap-.019,gap+.16],[.128,.114,.336,gap-.019,gap+.161],
      [.274,.139,.245,gap+.018,gap+.084])
    pin('recess',axle,axis,gap+.011,.11,.079)
    pin('steel',axle,axis,gap+.122,.098,.279)
    pin('trim',axle,axis,gap+.233,.071,.052)
    pin('steel',axle,axis,gap+.28,.126,.112)
    pin('recess',axle,axis,gap+.346,.075,.022)
    pin('armor',axle,axis,gap+.36,.054,.023)
    const z=gap+.026
    // Raked lower skirt and replaceable ceramic upper shingle. Its tip
    // projects past the hub to shield the open side of the gun slide.
    plate('steel',[-.32,.139,.232,z+.426,z+.475],
      [-.097,.121,.334,z+.299,z+.462],[.083,.128,.362,z+.221,z+.38],
      [.31,.13,.327,z+.064,z+.252],[.482,.149,.247,z,z+.076])
    plate('armor',[-.349,.174,.254,z+.437,z+.494],
      [-.18,.157,.348,z+.361,z+.517],[.062,.153,.384,z+.274,z+.444],
      [.244,.173,.376,z+.101,z+.305])
    plate('armor',[.253,.176,.372,z+.096,z+.297],
      [.389,.165,.337,z+.011,z+.217],[.506,.183,.266,z,z+.091])
    // The continuous band is visible from above even in the distant mesh.
    plate('team',[-.282,.281,.3,z+.43,z+.468],[-.181,.337,.354,z+.402,z+.464],
      [.064,.371,.39,z+.303,z+.375],[.211,.362,.383,z+.172,z+.246])
    if(far)continue
    // Shock damper behind the shield, pinned to the lower cheek bracket.
    function rod(tag:Surface,x:number,y:number,z:number,x2:number,y2:number,z2:number,r:number){
      const line=new T.Vector3(x2-x,y2-y,s*(z2-z))
      const m=part(tag,new T.CylinderGeometry(r,r,line.length(),10),(x+x2)/2,(y+y2)/2,s*(z+z2)/2)
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),line.normalize())
    }
    rod('steel',-.093,.188,gap+.071,-.21,.207,z+.355,.036)
    rod('trim',-.21,.207,z+.355,-.256,.215,z+.459,.022)
    rod('steel',-.146,.179,gap+.065,-.15,.231,z+.384,.02)
    pin('steel',-.209,.206,z+.462,.045,.109)
    pin('trim',-.209,.206,z+.521,.026,.015)
    // A rearward-facing louvre bank sheds heat from the drive inverter.
    plate('steel',[-.193,.249,.313,z+.372,z+.431],
      [-.152,.261,.356,z+.337,z+.472],[-.052,.29,.372,z+.295,z+.427])
    for(let i=0;i<5;i++){
      const x=-.153+.019*i, y=.354+.0035*i, d=z+.369-.009*i
      rod('recess',x,y,d-.018,x,y+.004,d+.058,.008)
    }
    // Sacrificial wear strip at the leading shoulder. The outer optic
    // is recessed into the leading corner and visible beneath the lip.
    plate('steel',[.286,.323,.372,z+.089,z+.18],
      [.371,.29,.351,z+.03,z+.137],[.431,.267,.314,z+.027,z+.09])
    plate('recess',[.419,.212,.272,z+.079,z+.189],[.498,.201,.246,z+.039,z+.116])
    part('glass',new T.BoxGeometry(.014,.035,.059),.497,.227,s*(z+.077))
    part(thermal?'light':'heat',new T.BoxGeometry(.009,.007,.037),.506,.229,s*(z+.077))
    for(const x of [.079,.19]){
      const d=z+.412-(x-.079)*.72
      pin('steel',x,.234,d,.023,.056)
      pin('trim',x,.234,d+.031,.014,.014)
    }
  }
  return g
}
