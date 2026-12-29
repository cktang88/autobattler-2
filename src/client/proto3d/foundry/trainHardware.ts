import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { trainLane, trainSeats } from '../../../shared/mountgeo.ts'
import type { Surface } from './hulls.ts'

// Roof heights in tractor widths. Each rear mount has a clear forward
// line over the gun two cars ahead. Both forward bores clear the cab.
export const trainDeck=(car:number)=>car<2?.423:.689

// Build in units of tractor width. Undo the non-uniform hull transform once
// for the assembly so a hoist pivot, handrail or cylinder stays circular.
export function trainHardware(hull:T.Group, length:number, height:number, width:number,
                              armed:boolean[], far:boolean) {
  const frame=new T.Group(), aspect=length/width, rise=height/width
  frame.scale.set(1/aspect,1/rise,1)
  hull.add(frame)
  let parent=frame
  const cylinder=new T.CylinderGeometry(1,1,1,far?8:18)
  function fit(tag:Surface,geo:T.BufferGeometry,x:number,y:number,z:number) {
    const part=new T.Mesh(geo)
    part.name=tag;part.position.set(x,y,z);parent.add(part)
    return part
  }
  function cast(tag:Surface,x:number,y:number,z:number,l:number,h:number,w:number){
    const geo=far?new T.BoxGeometry(l,h,w):new RoundedBoxGeometry(l,h,w,1,Math.min(.014,l*.18,h*.18,w*.18))
    return fit(tag,geo,x,y,z)
  }
  function pin(tag:Surface,x:number,y:number,z:number,r:number,len:number,axis='y'){
    const m=fit(tag,cylinder,x,y,z);m.scale.set(r,len,r)
    if(axis==='z')m.rotation.x=Math.PI/2
    if(axis==='x')m.rotation.z=Math.PI/2
    return m
  }
  type V=[number,number,number]
  function rod(tag:Surface,r:number,a:V,b:V){
    const d=new T.Vector3(...b).sub(new T.Vector3(...a))
    const m=pin(tag,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,d.length())
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  }
  function pipe(tag:Surface,r:number,...points:V[]){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    fit(tag,new T.TubeGeometry(curve,points.length*3,r,7,false),0,0,0)
  }
  // Recessed optical head on its own flanged base, with anti-glare hood.
  const cab=.375*aspect
  pin('recess',cab,.406,0,.132,.031)
  pin('steel',cab,.427,0,.111,.024)
  cast('armor',cab,.473,0,.184,.086,.226)
  cast('recess',cab+.09,.47,0,.025,.066,.201)
  cast('steel',cab+.014,.521,0,.215,.021,.239)
  for(const s of [-1,1]){
    pin('trim',cab+.111,.47,.057*s,.026,.022,'x')
    pin('glass',cab+.125,.47,.057*s,.021,.012,'x')
    const x=.349*aspect
    cast('steel',x,.355,.215*s,.269,.022,.166)
    cast('armor',x,.373,.215*s,.222,.024,.147)
    cast('steel',.491*aspect,.12,.207*s,.092,.075,.146)
    cast('light',.501*aspect,.121,.211*s,.012,.022,.081)
    cast('armor',.495*aspect,.063,.206*s,.155,.041,.222)
    if(far)continue
    // Cab door, recessed grab bar and the paired pistons guarding the glass.
    cast('steel',.388*aspect,.162,.445*s,.174,.176,.023)
    cast('armor',.388*aspect,.156,.46*s,.145,.153,.019)
    cast('recess',.389*aspect,.201,.47*s,.074,.023,.01)
    pipe('trim',.007,[x-.091,.384,.17*s],[x-.091,.407,.187*s],[x+.08,.407,.187*s],[x+.08,.384,.17*s])
    rod('steel',.015,[.407*aspect,.346,.325*s],[.478*aspect,.182,.309*s])
    rod('trim',.01,[.463*aspect,.216,.311*s],[.496*aspect,.136,.279*s])
    for(let j=0;j<4;j++)cast('recess',.445*aspect+j*.033,.137,.425*s,.016,.078,.021).rotation.z=-.27
    const eye=fit('steel',new T.TorusGeometry(.035,.009,6,16),.516*aspect,.023,.21*s)
    eye.rotation.y=.22*s
  }
  trainSeats.forEach((u,i)=>{
    parent=new T.Group();parent.position.x=u*aspect;frame.add(parent)
    // Car deck with a circular service race, independently sprung feed
    // chests and external hydraulic jumpers between adjacent cars.
    pin('steel',0,.208,0,.224,.026)
    pin('recess',0,.222,0,.199,.012)
    pin('trim',0,.23,0,.182,.009)
    for(const s of [-1,1]){
      cast('steel',-.272,.202,s*.166,.121,.085,.176)
      cast('armor',-.271,.248,s*.166,.127,.019,.18)
      cast('armor',.278,.209,s*.155,.147,.038,.216)
      pin('steel',.454,.076,s*.122,.025,.222,'x')
      pin('trim',.513,.076,s*.122,.016,.181,'x')
      if(!far){
        for(const x of [-.265,.265]){
          cast('steel',x,.136,.455*s,.157,.041,.022)
          for(const d of [-1,1])pin('trim',x+.052*d,.139,.469*s,.01,.019,'z')
        }
        pipe('steel',.009,[-.338,.193,.351*s],[-.293,.263,.366*s],[.284,.263,.366*s],[.337,.192,.351*s])
        pipe('rubber',.013,[.385,.112,.221*s],[.476,.14,.235*s],[.546,.076,.242*s],[.637,.097,.228*s])
        for(let k=0;k<4;k++)cast('recess',-.31+.026*k,.259,.166*s,.014,.006,.118)
      }
    }
    if(armed[i]){
      const z=trainLane(i),h=trainDeck(i)
      pin('steel',0,.252,z*.43,.239,.065)
      pin('armor',0,(h+.221)/2,z,.174,h-.221)
      pin('steel',0,h-.041,z,.197,.044)
      pin('recess',0,h-.019,z,.18,.018)
      pin('trim',0,h-.005,z,.169,.01)
      for(const d of [-1,1]){
        rod('steel',.04,[d*.133,.211,-z*.53],[d*.132,h-.058,z*.61])
        if(!far){
          rod('trim',.015,[d*.19,.216,-z*.66],[d*.169,h-.041,z*.59])
          pin('steel',d*.124,h-.082,z*1.62,.021,.094)
        }
      }
    }else{
      // Stow the recovery hook under the gun lanes on empty cars.
      const hoist=new T.Group()
      parent.add(hoist)
      hoist.scale.y=.55
      hoist.position.y=.22*(1-hoist.scale.y)
      parent=hoist
      // Folded resupply crane on a full-width pivot, hoist sling and pallet
      // of vertical cartridges. An armed car replaces all of it with its gun.
      pin('steel',-.24,.249,0,.122,.112)
      pin('armor',-.24,.316,0,.114,.045)
      cast('armor',-.24,.416,0,.166,.184,.209)
      pin('steel',-.245,.513,0,.089,.264,'z')
      for(const s of [-1,1]){
        const z=.084*s
        rod('armor',.042,[-.244,.532,z],[.196,.702,z])
        rod('steel',.024,[-.233,.479,z],[.178,.658,z])
        rod('trim',.012,[-.246,.35,z],[.046,.621,z])
        pin('trim',-.245,.513,s*.135,.045,.019,'z')
        rod('steel',.008,[.195,.69,z],[.135,.583,z])
        for(const k of [-1,1])rod('steel',.005,[.135,.576,z],[.135+k*.136,.465,z])
      }
      pin('steel',.196,.68,0,.048,.244,'z')
      pin('trim',.135,.577,0,.021,.208,'z')
      cast('steel',.135,.281,0,.328,.042,.269)
      for(const s of [-1,1])for(let j=0;j<4;j++){
        const x=.027+j*.072,z=s*.061
        pin('brass',x,.381,z,.031,.174)
        pin('steel',x,.463,z,.029,.034)
        if(!far)pin('trim',x,.478,z,.017,.021)
      }
      for(const z of [-.111,.111])cast('armor',.135,.343,z,.328,.041,.022)
    }
    if(!armed[i])parent=parent.parent as T.Group
    if(!far)for(let k=0;k<12;k++){
      const a=k*Math.PI/6
      pin('trim',.209*Math.cos(a),.222,.209*Math.sin(a),.008,.007)
    }
  })
}
