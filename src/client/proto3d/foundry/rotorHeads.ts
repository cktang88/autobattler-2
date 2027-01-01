import * as T from 'three'
import {makeShell,type Point,type Surface} from './hulls.ts'

function fit(parent:T.Object3D,shape:T.BufferGeometry,finish:Surface,x=0,y=0,z=0){
  const m=new T.Mesh(shape)
  m.name=finish
  m.position.set(x,y,z)
  parent.add(m)
  return m
}

function profile(parent:T.Object3D,finish:Surface,path:number[][],segments:number,start=0,arc=Math.PI*2){
  return fit(parent,new T.LatheGeometry(path.map(([r,y])=>new T.Vector2(r,y)),segments,start,arc),finish)
}

function spindle(base:T.Group,x:number,h:number,z:number){
  const drum=new T.Group()
  drum.name='rotor'
  drum.position.set(x,h,z)
  base.add(drum)
  return drum
}

// Span, chord, collective, sweep at the quarter-chord and vertical droop.
// Use built-up airfoil sections (not rotated slabs) so opposite hands can
// have the same twist distribution, camber and a thin swept trailing edge.
type Blade=[number,number,number,number,number]
function airfoil(rows:Blade[],hand:number,far:boolean|'skin'){
  // Small distant fans can lose camber but need the full sweep and
  // collective on both faces. Keep the original leading and trailing edges.
  const section=far==='skin'?[[-.5,0],[.5,0]]:far?[[-.5,0],[.39,-.06],[.5,0],[.24,.09]]:
    [[-.5,-.012],[.21,-.047],[.454,-.033],[.5,.013],[.41,.071],[.163,.096],[-.19,.062],[-.5,.018]]
  if(hand<0)section.reverse()
  const positions:number[]=[]
  const rings=rows.map(([x,c,a,z,y])=>section.map(([u,v]):Point=>[
    x, y+c*(v*Math.cos(a)+u*Math.sin(a)), hand*(z-c*(u*Math.cos(a)-v*Math.sin(a))) ]))
  const last=rings[rows.length-1],first=rings[0],n=section.length
  for(let j=1;j<n-1;j++)positions.push(...first[0],...first[j+1],...first[j],...last[0],...last[j],...last[j+1])
  for(let i=1;i<rows.length;i++){
    const a=rings[i-1],b=rings[i]
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      positions.push(...a[j],...a[k],...b[k],...a[j],...b[k],...b[j])
    }
  }
  const part=new T.BufferGeometry()
  part.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  part.computeVertexNormals()
  return part
}

export const scoutFan={x:.016,h:.153,z:.343,r:.149}

// The aft pair sit higher and wider. Their intake lips clear the wake
// of the forward pair. Both stages share the same fan/keel trunnions.
export const cargoFans=[
  {x:-.215,h:.218,z:.333,r:.165},
  {x:.206,h:.137,z:.308,r:.157},
]

export function bomberDucts(far:boolean,beam:number){
  const root=new T.Group()
  // Alternating insertion order makes opposite corners turn together
  // when the common flight rig drives the four independent spindles.
  for(const s of [-1,1])for(let i=0;i<2;i++){
    const {x,h,z,r}=cargoFans[s<0?i:1-i]
    const hand=i===0?1:-1
    const shroud=new T.Group()
    shroud.position.set(x/beam,h,s*z)
    shroud.scale.setScalar(r)
    root.add(shroud)
    const hub=new T.Group()
    hub.scale.setScalar(r)
    spindle(root,x/beam,h,s*z).add(hub)
    const n=far?16:40
    const outside=s<0?Math.PI:0
    if(far){
      profile(shroud,'armor',[[1,-.29],[1.111,-.162],[1.127,.148],[1.061,.25],[1,.21],[1,-.29]],n)
      profile(shroud,'steel',[[0,-.282],[.157,-.251],[.182,-.062]],9)
      profile(hub,'armor',[[.182,-.061],[.204,.05],[.144,.16],[0,.19]],9)
    }else{
      // Separate intake lip, rubbed seal, lower diffuser and the
      // protection ring at tip height. Leave the centre fully open.
      profile(shroud,'steel',[[1.013,-.317],[1.06,-.315],[1.081,-.221],
        [1.061,-.091],[1.074,.14],[1.018,.214],[.995,.15],[.994,-.092],[1.013,-.317]],n)
      profile(shroud,'armor',[[1.074,-.217],[1.105,-.183],[1.131,.104],[1.108,.179],[1.05,.158]],n)
      profile(shroud,'recess',[[1.11,-.135],[1.135,-.062],[1.137,.014],[1.115,.055]],n)
      profile(shroud,'steel',[[1.122,.066],[1.156,.151],[1.121,.218],[1.075,.252],
        [1.031,.237],[.997,.182],[.99,.074]],n)
      profile(shroud,'armor',[[1.14,.167],[1.131,.22],[1.079,.261],[1.024,.251],[.999,.213]],n)
      profile(shroud,'trim',[[1.132,.215],[1.12,.238],[1.108,.242]],n)
      profile(shroud,'recess',[[.995,.159],[.989,.126],[.988,-.091],[1.004,-.168]],n)
      // Exterior cooling shoes are separate from the two heavier spar
      // fittings. The inner fittings butt into the carry-through beam.
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,load=(j%4)===2,w=load?.132:.061
        profile(shroud,load?'steel':'armor',[[1.078,-.229],[1.115,-.182],
          [1.171,.162],[1.134,.234],[1.072,.268],[1.039,.253]],4,a-w,2*w)
        if(load)profile(shroud,'armor',[[1.131,-.167],[1.226,-.103],[1.243,.195],
          [1.113,.273],[1.059,.278],[1.03,.267]],5,a-.077,.154)
        fit(shroud,new T.CylinderGeometry(.023,.028,.023,7),'trim',
          Math.sin(a)*1.079,load?.274:.268,Math.cos(a)*1.079)
      }
      profile(shroud,'recess',[[1.119,-.087],[1.191,-.053],[1.191,.06],[1.143,.082]],5,outside-.132,.264)
      profile(shroud,'light',[[1.188,-.024],[1.197,-.018],[1.197,.015],[1.188,.023]],4,outside-.064,.128)
      profile(shroud,'steel',[[0,-.314],[.108,-.305],[.158,-.233],[.164,-.071],[.131,-.056]],16)
      profile(shroud,'trim',[[.14,-.263],[.154,-.251],[.155,-.245]],16)
      profile(hub,'steel',[[.14,-.069],[.192,-.064],[.209,.039],[.186,.117],[.15,.12]],20)
      profile(hub,'armor',[[.179,.113],[.174,.146],[.121,.191],[.074,.201],[.03,.207],[0,.207]],20)
      profile(hub,'trim',[[.175,.14],[.168,.152],[.161,.158]],20)
    }
    for(const angle of [outside-.56,outside+.56])
      profile(shroud,'team',[[1.108,-.121],[1.143,.034],[1.151,.203],[1.111,.25],[1.075,.267],[1.022,.259]],
        far?2:5,angle-.124,.248)
    // Swept stationary guide stage extracts swirl below the rotating
    // blade roots. The two stages have different blade counts.
    const outlet=airfoil([[.142,.171,-.19,.013,-.185],[1.022,.143,-.283,-.121,-.231]],hand,far)
    for(let j=0;j<(far?4:9);j++)fit(shroud,outlet,'steel').rotation.y=j*Math.PI*2/(far?4:9)
    const cuff:Blade=[.168,.149,.58,0,0],mid:Blade=[.61,.339,.292,-.03,.01]
    const band:Blade=[.798,.277,.212,.057,.016],tip:Blade=[.937,.193,.171,.16,.021]
    const vane=airfoil(far?[cuff,mid,tip]:[cuff,[.299,.237,.417,-.042,.009],
      [.42,.296,.35,-.072,.008],mid,band],hand,far)
    const end=!far&&airfoil([band,[.891,.238,.186,.094,.02],tip],hand,false)
    for(let j=0;j<7;j++){
      const a=j*Math.PI*2/7
      fit(hub,vane,'steel').rotation.y=a
      if(end)fit(hub,end,j===0?'team':'armor').rotation.y=a
    }
  }
  return root
}

// A sacrificial leading edge wraps around the fan, carrying side load
// into the fork. The long tapered shoulder at the trailing side contains
// the current regulator. Cross-sections use duct radii, so the shaped
// covers sit on the outer casing even when the fuselage is stretched.
function scoutShroud(hand:number,far:boolean){
  const {tools:{shell},finish}=makeShell(far)
  type Section=[angle:number,r:number,h:number]
  const fore:Section[]=[[.15,1.118,.16],[.45,1.148,.21],[.82,1.196,.231],
    [1.09,1.251,.236],[1.39,1.314,.248],[1.61,1.323,.259],[1.85,1.275,.263],
    [2.05,1.183,.247],[2.35,1.117,.211]]
  const aft:Section[]=[[-2.41,1.123,.186],[-2.19,1.211,.215],[-1.93,1.298,.243],
    [-1.68,1.399,.26],[-1.41,1.354,.239],[-1.12,1.271,.211],
    [-.93,1.209,.186],[-.56,1.137,.164],[-.19,1.113,.144]]
  function channel(tag:Surface,sections:Section[],section:(r:number,h:number)=>number[][]){
    shell(tag,sections.map(([a,r,h])=>section(r,h).map(([u,v]):Point=>
      [u*Math.sin(a),v,u*Math.cos(a)])),-hand)
  }
  for(const edge of [fore,aft]){
    if(far){
      // Carry the leading-edge identification strip across the simplified lip.
      channel(edge===fore?'team':'armor',edge.filter((_,i)=>!(i%2)),(r,h)=>
        [[1,-.16],[1,.159],[r,h],[r,-.16]])
      continue
    }
    channel('steel',edge,(r,h)=>[[1.052,-.156],[1.055,.154],[r-.024,h-.038],
      [r-.009,.061],[r-.025,-.114],[1.105,-.171]])
    channel('armor',edge,(r,h)=>[[1.051,.15],[1.069,.193],[r-.032,h],
      [r,h-.04],[r,.069],[r-.036,.037]])
    channel('armor',edge,(r,h)=>[[1.052,-.142],[1.091,-.047],[r-.026,-.018],
      [r-.008,-.094],[r-.069,-.164]])
  }
  if(!far){
    // Carbon break strips protect the two lifting eyes. The flow fences
    // downstream double as fins for the rear motor controller.
    channel('team',fore.slice(2,5),(r,h)=>[[r-.08,h-.029],[r-.078,h-.006],
      [r-.032,h+.005],[r+.006,h-.039],[r+.006,.098],[r-.033,.092]])
    channel('recess',aft.slice(2,6),(r,h)=>[[1.138,h-.092],[1.139,h-.019],
      [r-.04,h+.006],[r+.004,h-.042],[r+.004,.074],[r-.069,.053]])
    for(let i=0;i<5;i++){
      const a=-1.888+.15*i
      const slot=(x:number):Section=>{
        const index=aft.findIndex(([t])=>t>x)
        const [u,r,h]=aft[index-1],[v,s,k]=aft[index],t=(x-u)/(v-u)
        return [x,r+(s-r)*t,h+(k-h)*t]
      }
      channel('steel',[slot(a),slot(a+.047)],(r,h)=>[[1.145,h-.039],
        [1.169,h+.001],[r-.033,h+.019],[r+.013,h-.038],[r+.008,.109],[r-.02,.085]])
    }
  }
  return finish()
}

// Upper lip rolls into the intake. A separate lower diffuser carries the
// fixed guide stage. The live rotor turns between them, just below the lip.
export function ductedScout(far:boolean,beam:number){
  const root=new T.Group()
  const {x,h,z,r}=scoutFan
  const resolution=far?26:48
  for(const hand of [1,-1]){
    const casework=new T.Group()
    casework.position.set(x/beam,h,-hand*z)
    root.add(casework)
    const fan=spindle(root,x/beam,h,-hand*z)
    casework.scale.setScalar(r)
    casework.add(scoutShroud(hand,far))
    // The moving root's scale is reset by the live joint. Keep all blade
    // dimensions in the rotor's local frame, inside a scaled child.
    const hub=new T.Group()
    hub.scale.setScalar(r)
    fan.add(hub)
    if(far){
      profile(casework,'team',[[1,-.216],[1.081,-.14],[1.102,.123],[1.064,.183],[.996,.123],[1,-.216]],resolution)
      profile(casework,'steel',[[0,-.206],[.159,-.165],[.163,-.046],[.083,-.035]],10)
      profile(hub,'steel',[[.152,-.054],[.162,.023],[.098,.116],[0,.133]],5)
    }else{
      profile(casework,'steel',[[1.008,-.253],[1.037,-.242],[1.052,-.191],[1.069,-.103],
        [1.073,.09],[1.025,.149],[1.001,.104],[.999,-.153],[1.008,-.253]],resolution)
      profile(casework,'recess',[[1.015,.13],[.993,.078],[.993,-.091],[1.002,-.166]],resolution)
      profile(casework,'steel',[[1.055,-.16],[1.086,-.135],[1.097,.026],[1.086,.055],[1.05,.08]],resolution)
      profile(casework,'steel',[[1.062,.048],[1.11,.103],[1.114,.152],[1.085,.186],[1.05,.193],
        [1.026,.186],[1.003,.154],[.993,.089],[.993,.04]],resolution)
      profile(casework,'trim',[[1.091,.18],[1.082,.189],[1.075,.19]],resolution)
      profile(casework,'steel',[[1.09,-.123],[1.102,-.105],[1.107,-.007],[1.097,.001]],resolution)

      // Safety clamps join the rolled bellmouth to the propulsion ring.
      // Only the outboard joint carries a navigation lamp.
      const outer=hand>0?Math.PI:0
      for(const a of [-2.56,0,2.56,Math.PI]){
        const w=a===0?.24:.105
        profile(casework,'steel',[[1.034,-.244],[1.075,-.188],[1.108,-.121],[1.118,.096],[1.122,.15],
          [1.089,.197],[1.032,.203],[1.015,.187]],4,outer+a-w/2,w)
        const u=Math.sin(outer+a),v=Math.cos(outer+a)
        fit(casework,new T.CylinderGeometry(.014,.02,.008,8),'trim',u*1.066,.204,v*1.066)
        if(a===0){
          profile(casework,'steel',[[1.119,.139],[1.115,.174],[1.073,.207],[1.024,.21],[1.006,.151]],5,
            outer+a-.089,.178)
          for(const d of [-1,1]){
            const pin=outer+a+d*.05
            fit(casework,new T.CylinderGeometry(.014,.018,.013,8),'trim',Math.sin(pin)*1.06,.21,Math.cos(pin)*1.06)
          }
        }
      }
      profile(casework,'recess',[[1.09,-.088],[1.135,-.078],[1.134,.081],[1.09,.085]],6,outer-.093,.186)
      profile(casework,'light',[[1.128,-.029],[1.143,-.025],[1.143,.021],[1.127,.025]],5,outer-.062,.124)
      profile(casework,'steel',[[0,-.24],[.081,-.231],[.133,-.2],[.151,-.172],[.154,-.06],[.121,-.036]],24)
      profile(casework,'brass',[[.152,-.116],[.156,-.102],[.155,-.086]],24)
      profile(hub,'steel',[[.104,-.052],[.162,-.039],[.177,.017],[.15,.055],[.138,.074],[.09,.081]],24)
      profile(hub,'trim',[[.133,.072],[.132,.089],[.106,.091]],24)
      profile(hub,'armor',[[.109,.088],[.094,.125],[.064,.138],[.03,.148],[0,.148]],24)
    }
    // Three stationary, swept outlet guides take motor torque back to the
    // duct. Their peaks lie below the deepest part of the moving blades.
    const guide=airfoil([[.105,.158,-.37,.002,-.151],[1.014,.097,-.31,-.134,-.169]],hand,far)
    for(let i=0;i<3;i++)fit(casework,guide,'steel').rotation.y=i*Math.PI*2/3
    const rootSection:Blade=[.136,.126,.58,0,0],end:Blade=[.953,.188,.213,.119,.012]
    // Use a five-blade disk with one brightly indexed tracking tip.
    // Six identical leaves almost freeze at 30 fps at combat rotor RPM.
    const band:Blade=[.834,.208,.259,.018,.004], edge:Blade=[.912,.197,.23,.069,.007]
    const blade=airfoil(far?[rootSection,[.621,.246,.336,-.021,0],end]:
      [rootSection,[.219,.216,.533,-.02,0],[.44,.26,.401,-.046,0],[.67,.236,.326,-.027,0],band],hand,far?'skin':false)
    const stripe=!far&&airfoil([band,edge],hand,false)
    const tip=!far&&airfoil([edge,end],hand,false)
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5
      fit(hub,blade,'steel').rotation.y=a
      if(stripe)fit(hub,stripe,i===0?'team':'steel').rotation.y=a
      if(tip)fit(hub,tip,'steel').rotation.y=a
    }
  }
  return root
}

// The coaxial attack aircraft needs a clear pilot sightline forward of a
// single gearbox. The tiltrotor has a short, hollow mast at each wingtip.
// Its fixed flak pedestal can continue through the rotor's open centre.
export function rotorDrive(far:boolean,beam:number,coax:boolean){
  const base=new T.Group()
  const count=coax?3:4
  // Fill the span available to the tiltrotor. Opposed tips never
  // intermesh, even at full blade extension above the centreline.
  const x=(coax?.025:.069)/beam,r=coax?.622:.321
  const chord=coax?.049:.047
  const R=coax?1:.82
  // Build each hub in the plane of its blade roots. Section rings leave
  // the centre bore open for the upper coaxial shaft or the AA pedestal.
  for(const hand of [1,-1]){
    const upper=coax&&hand<0
    const y=coax?(upper?.471:.386):.334,z=coax?0:-hand*.334
    const height=upper?.062:coax?.088:.134
    const drum=spindle(base,x,y,z)
    const shaft=new T.Group()
    shaft.position.set(x,y,z)
    base.add(shaft)
    const cyl=(group:T.Group,finish:Surface,r:number,h:number,u:number,v:number,w:number,n=10,top=r)=>{
      return fit(group,new T.CylinderGeometry(top,r,h,n),finish,u,v,w)
    }
    if(far){
      profile(shaft,'steel',[[upper?.015:.024,upper?-.085:-height],[.023,-.045],[.035,-.03],[.02,-.018],[.02,.012]],8)
      profile(drum,'steel',[[.018,-.024],[.036,-.016],[.037,.014],[.018,.022]],8)
      if(upper)profile(drum,'armor',[[.028,.014],[.03,.029],[.014,.039],[0,.039]],8)
    }else{
      // The lower fixed race, three jack cylinders and the upper rotating
      // race are concentric. Their two rows of rods never cross on yaw.
      if(upper)profile(shaft,'steel',[[.015,-.082],[.015,-.064],[.034,-.062],[.033,-.057],
        [.029,-.056],[.026,-.041],[.018,-.019],[.017,.018]],24)
      else profile(shaft,'steel',[[.017,-height],[.022,-height],[.023,-height+.012],[.022,-.066],
        [.022,-.061],[.026,-.058],[.026,-.041],[.018,-.019],[.017,.018]],24)
      profile(shaft,'trim',[[.026,-.056],[.028,-.054],[.028,-.048],[.026,-.046]],24)
      profile(shaft,'recess',[[.027,-.052],[.034,-.047],[.036,-.04],[.036,-.036],[.018,-.036]],24)
      profile(shaft,'armor',[[.029,-.05],[.037,-.046],[.036,-.041],[.035,-.04]],24)
      profile(drum,'trim',[[.018,-.036],[.035,-.035],[.036,-.032],[.034,-.029],[.019,-.028]],24)
      profile(drum,'steel',[[.017,-.035],[.021,-.034],[.022,-.022],[.03,-.017],
        [.034,-.009],[.034,.009],[.031,.017],[.025,.019],[.017,.018]],24)
      profile(drum,'trim',[[.027,.017],[.028,.018],[.025,.021],[.017,.021]],24)
      if(upper){
        // Low-drag radar crown on the inner shaft.
        profile(drum,'steel',[[.022,.019],[.026,.022],[.027,.026],[.023,.031],[0,.032]],20)
        profile(drum,'armor',[[.023,.026],[.028,.029],[.027,.036],[.021,.041],[.013,.043],[0,.043]],20)
      }else if(!coax){
        profile(drum,'armor',[[.024,.018],[.029,.021],[.028,.028],[.017,.031],[.017,.018]],20)
      }
      for(let k=0;k<3;k++){
        const a=k*Math.PI*2/3
        const u=Math.cos(a)*.03,w=Math.sin(a)*.03
        if(!upper)cyl(shaft,'steel',.0065,height-.067,u,(-height-.067)/2,w)
        cyl(shaft,'trim',.0035,upper?.014:.024,u,upper?-.055:-.058,w)
        cyl(shaft,'steel',.006,.008,u,-.05,w)
        cyl(shaft,'steel',upper?.006:.011,upper?.005:.009,u,-height+(upper?.003:.006),w)
      }
    }
    // Root reinforcement tapers into the spar. A rising leading edge
    // carries washout outboard to the swept, downturned noise-control tip.
    const begin:Blade=[r*.102,chord*.51,.2,0,0]
    const step:Blade=[r*.215,chord,.183,-.001,.001]
    const sweep:Blade=[r*.884,chord*(coax?.94:.809),.084,.001,.004]
    const end:Blade=[r*.984,chord*.64,.067,chord*.49,-.003]
    const blade=airfoil(far?[begin,step,sweep,end]:
      [begin,[r*.173,chord*.84,.198,0,0],step,[r*.43,chord*(coax?1.026:1.124),.14,-.002,.002],
        [r*.737,chord,.099,0,.004],sweep],hand,far)
    const knuckle:Blade=[r*.938,chord*.85,.082,chord*.193,.002]
    const tip=!far&&airfoil([sweep,knuckle],hand,false)
    const outer=!far&&airfoil([knuckle,end],hand,false)
    for(let i=0;i<count;i++){
      const grip=new T.Group()
      // Clock the two coaxes apart for an unpowered static view.
      grip.rotation.y=(coax?(upper?Math.PI/3:0):hand*Math.PI/4)+i*Math.PI*2/count
      drum.add(grip)
      fit(grip,blade,'steel')
      if(far){
        if(coax)cyl(grip,'steel',.01,.057,.05,0,0,5).rotation.z=-Math.PI/2
        continue
      }
      if(tip)fit(grip,tip,i===0?'armor':'team')
      if(outer)fit(grip,outer,i===0?'team':'armor')
      // Each feathering spindle is retained by two horizontal fork plates
      // and a vertical pin. A short trailing horn connects its pitch link
      // to the rotating race beneath the hub.
      const pin=coax?.053:.036
      const outboard=Math.max(r*.174,pin+.017)
      cyl(grip,'steel',.012*R,outboard-.02,(outboard+.02)*.5,0,0,12,.009*R).rotation.z=-Math.PI/2
      cyl(grip,'steel',.014*R,.031,pin,0,0,12)
      cyl(grip,'trim',.008*R,.035,pin,0,0,10)
      cyl(grip,'steel',.005*R,.038,pin,0,0,6)
      for(const a of [-1,1]){
        fit(grip,new T.BoxGeometry(pin-.008,.005,.019*R),'steel',pin*.5+.009,a*.011,0)
      }
      const cuff=airfoil([[pin+.006,chord*.51,.21,0,0],
        [outboard-.004,chord*.85,.2,0,0],[outboard+.007,chord,.19,0,.001]],hand,false)
      cuff.scale(1,1.44,1)
      fit(grip,cuff,'armor')
      cyl(grip,'steel',.003,.033,.029,-.016,.015*hand,8)
      cyl(grip,'trim',.0045,.01,.029,-.024,.015*hand,8)
      cyl(grip,'steel',.005,.021,.029,0,.008*hand,8).rotation.x=Math.PI/2
    }
  }
  return base
}
