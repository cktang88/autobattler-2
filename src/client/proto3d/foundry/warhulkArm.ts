import * as T from 'three'
import type {Outrigger} from '../../../shared/outriggers.ts'
import type {Turret} from '../weapons3d.ts'

// The rotary follows the low lane between the front armor packs. Leave
// the high radiator deck to the hull drive. A flak gun keeps its full
// horizon and a separate rooftop mount rotates above the working breech.
export function warhulkGun(t:Turret,main:boolean,id:string,primary:string,H:number,bridge:boolean) {
  const rotary=primary==='avenger'
  if(!main){
    t.depression=()=>rotary?.115:.151
    return
  }
  if(rotary){
    const arc=104*Math.PI/180
    t.yaw.position.y=.234*H
    t.sweep=[-arc,arc]
    // The long jacket travels between the two knuckles, crosses the
    // outboard service arm, then gains clearance over the bogies.
    t.depression=c=>.136+.125*T.MathUtils.smoothstep(c,.868,.992)
      +.067*(1-T.MathUtils.smoothstep(c,.136,.528))
    // When the director bridge carries its own flak cannon, leave
    // that gun a clear line to a close flyer above the rotary jacket.
    t.elevation=()=>bridge?.131:.196
  }else {
    t.elevation=()=>id==='skyfortress'?(bridge?.193:.357):.39
    t.depression=()=>.036
  }
}

// A cantilever turns outward past the beam but cannot cross behind its
// own leading drive case. A roof-mounted antiaircraft pod is unrestricted.
export function warhulkPod(t:Turret,pt:Outrigger,id:string) {
  if(!pt.down)return
  const inside=(pt.seat[2]<0?51:89)*Math.PI/180,outside=142*Math.PI/180
  t.sweep=pt.seat[2]<0 ? [-outside,inside] : [-inside,outside]
  if(id==='tesla')t.elevation=c=>.731-.331*T.MathUtils.smoothstep(-c,.27,.71)
  else t.elevation=()=>id==='inferno'?.417:.314
  t.depression=()=>id==='inferno'?.334:.515
}

type Rail=[x:number,low:number,high:number,inside:number,outside:number]

// The remote station must clear the idler even at full inward lock. Its
// long span is a box-section extension of the track guard, through-bolted
// into the forward knuckle. A trailing tie rod braces the open underside.
export function warhulkArm(pt:Outrigger,far:boolean){
  const g=new T.Group()
  const [x,y,offset]=pt.seat,z=Math.abs(offset),s=Math.sign(offset)
  const heavy=pt.scale>.2,r=heavy?.091:.052, end=x-r*.74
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
  beam('steel',[.262,.129,.173,.328,.432],[.359,.122,.193,.361,.484],[.482,.096,.143,.427,.566],
    [end,.083,.126,z-r,z+r*.87],[x+.011,y+.024,.127,z-.038,z+.029])
  beam('armor',[.257,.151,.192,.351,.415],[.33,.134,.218,.336,.48],
    [.451,.112,.157,.403,.545],[.512,.104,.137,.476,.575])
  beam('armor',[.518,.094,.137,.481,.575],[end,.087,.125,z-.049,z+.037],
    [x+.016,y+.051,y+.073,z-.027,z+.023])
  pin('steel',[x,y+.003,z],[x,.124,z],r,r*.92,24)
  pin('recess',[x,y-.005,z],[x,y+.021,z],r*.88,r*.88,24)
  pin('armor',[x,.117,z],[x,.152,z],r*.98,r*.81,24)
  if(heavy){
    // Paired pressure lines enter the turntable through a rotary union.
    // The tapered channel follows them back into the forward bulkhead.
    beam('armor',[.28,.161,.207,.342,.426],[.346,.164,.258,.332,.488],
      [.432,.14,.218,.367,.522],[.573,.119,.172,.445,.591],[x-.023,.109,.162,z-.073,z+.065])
    beam('steel',[.385,.145,.205,.462,.524],[.481,.12,.191,.499,.568],
      [.694,.104,.153,z-.021,z+.094],[x+.034,.096,.14,z-.009,z+.065])
    pin('steel',[x,y+.002,z],[x,y+.064,z],.107,.101,28)
    pin('armor',[x,y+.059,z],[x,y+.101,z],.104,.093,28)
    pin('recess',[x,y+.102,z],[x,y+.117,z],.074,.069,22)
    pin('steel',[x,y+.106,z],[x,y+.131,z],.051,.044,18)
    if(!far){
      // Front of the slewing ring. The outer webs land on the fixed
      // flange, leaving the narrow rotating seal below unobstructed.
      pin('steel',[x,y+.049,z],[x,y+.055,z],.11,.109,32)
      pin('recess',[x,y+.055,z],[x,y+.063,z],.109,.108,32)
      pin('steel',[x,y+.014,z],[x,y+.022,z],.11,.112,32)
      for(let i=-3;i<=3;i++){
        const angle=i*.484,dx=Math.cos(angle)/scale.x,dz=Math.sin(angle)
        pin('steel',[x+.104*dx,y+.019,z+.104*dz],[x+.102*dx,y+.052,z+.102*dz],.01,.012,8)
        pin('steel',[x+.092*dx,y+.081,z+.092*dz],[x+.103*dx,y+.077,z+.103*dz],.011,.01,12)
        pin('trim',[x+.099*dx,y+.078,z+.099*dz],[x+.107*dx,y+.075,z+.107*dz],.006,.005,6)
      }
      pin('steel',[x+.011,.203,z],[x+.055,.181,z],.018,.011)
      pin('steel',[x+.043,.189,z],[x+.065,.163,z],.016,.012)
      // Guards around the exposed steel return and flexible feed.
      for(const [a,h,b] of [[.655,.178,.569],[.743,.177,.596]]){
        pin('steel',[a,h-.039,b-.042],[a,h+.014,b-.046],.008)
        pin('steel',[a,h+.014,b-.046],[a,h+.024,b-.03],.008)
        pin('steel',[a,h+.024,b-.03],[a,h+.024,b+.03],.008)
        pin('steel',[a,h+.024,b+.03],[a,h+.014,b+.046],.008)
        pin('steel',[a,h+.014,b+.046],[a,h-.038,b+.043],.008)
      }
      for(const lane of [-1,1]){
        const q=.022*lane
        const line:[number,number,number][]=[[.261,.204,.312+q],[.32,.256,.372+q],[.389,.258,.435+q],
          [.511,.213,.509+q],[.605,.178,.548+q],[x-.019,.176,z+q]]
        for(let i=1;i<line.length;i++)pin(lane===-1?'steel':'rubber',line[i-1],line[i],.019)
        for(const [a,h,b] of [line[1],line[4],line[5]]){
          pin('steel',[a-.009,h+.002,b-.004],[a+.01,h,b+.004],.026,.026,14)
          pin(lane===1?'brass':'trim',[a-.003,h+.001,b],[a+.003,h,b+.001],.028,.028,12)
        }
      }
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,u=x+Math.cos(a)*.055,v=z+Math.sin(a)*.078
        pin('trim',[u,y+.095,v],[u,y+.107,v],.006,.006,6)
      }
      beam('team',[.509,.132,.199,.489,.57],[.539,.136,.189,.504,.584])
      pin('steel',[.412,.172,.514],[.49,.151,.603],.041,.036,16)
      pin('trim',[.479,.153,.588],[.54,.141,.649],.024,.021,18)
      pin('steel',[.532,.143,.641],[.697,.128,.688],.028,.021,16)
    }
  }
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
