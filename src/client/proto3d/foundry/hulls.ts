import { platform } from './platforms.ts'
import * as THREE from 'three'

export type Surface = 'armor' | 'steel' | 'recess' | 'trim' | 'team' | 'glass' | 'light' | 'heat' | 'rubber'
export type Point = [number, number, number]
// Each station is a transverse frame, ordered stern to bow.
export type Frame = [x:number, bottom:number, top:number, radius:number, center?:number]

export function buildHull(kind:string, seed:number, far:boolean, system:string='', variant:string='', services='', weapons=0, drive=''): THREE.Group {
  const group = new THREE.Group()
  const buckets = new Map<Surface, number[]>()
  let state = seed | 0
  function rand() {
    let v = state = (state + 0x6d2b79f5) | 0
    v = Math.imul(v ^ v >>> 15, 1 | v)
    v ^= v + Math.imul(v ^ v >>> 7, 61 | v)
    return ((v ^ v >>> 14) >>> 0) / 4294967296
  }
  const breadth = rand()
  function buffer(tag:Surface) {
    let b = buckets.get(tag)
    if (!b) buckets.set(tag, b = [])
    return b
  }
  // Closed loft. Mirroring the actual vertices keeps all objects in hull space.
  function shell(tag:Surface, rows:Point[][], side=1) {
    const out = buffer(tag)
    function face(a:Point,b:Point,c:Point) {
      if (side < 0) out.push(a[0],a[1],-a[2],c[0],c[1],-c[2],b[0],b[1],-b[2])
      else out.push(...a,...b,...c)
    }
    const first = rows[0], last = rows[rows.length-1], n = first.length
    for (let i=1;i<n-1;i++) {
      face(first[0],first[i+1],first[i])
      face(last[0],last[i],last[i+1])
    }
    for (let k=1;k<rows.length;k++) {
      const a=rows[k-1], b=rows[k]
      for (let i=0;i<n;i++) {
        const j=(i+1)%n
        face(a[i],a[j],b[j])
        face(a[i],b[j],b[i])
      }
    }
  }
  function loft(tag:Surface, frames:Frame[], side=1, bevel=.24) {
    // Roll the leading and trailing edges of substantial castings into
    // their end faces. Keep decals, small fittings and distant hulls flat.
    if(!far && bevel && (tag==='armor'||tag==='steel')){
      const rolled:Frame[]=[]
      for(let i=0;i<frames.length;i++){
        const f=frames[i], [x,y,t,r,z=0]=f
        if(i!==0&&i!==frames.length-1){rolled.push(f);continue}
        const next=frames[i===0?1:i-1]
        const run=next[0]-x
        const d=Math.min(.0055,(t-y)*.081,r*.14,Math.abs(run)*.19)
        if(d<.0017){rolled.push(f);continue}
        const k=d/Math.abs(run)
        const cap:Frame=[x,y+d,t-d,r-d,z]
        const shoulder:Frame=[x+run*k,y+(next[1]-y)*k,t+(next[2]-t)*k,r+(next[3]-r)*k,z+((next[4]??0)-z)*k]
        if(i===0) rolled.push(cap,shoulder)
        else rolled.push(shoulder,cap)
      }
      frames=rolled
    }
    shell(tag,frames.map(( [x,y,t,r,z=0] ):Point[]=>{
      const l=z-r, h=z+r
      if (!bevel) return [[x,y,l],[x,t,l],[x,t,h],[x,y,h]]
      const d=Math.min((t-y)*bevel,r*.52), w=Math.min(r*.62,d*1.45)
      return [[x,y,l+w],[x,y+d,l],[x,t-d,l],[x,t,l+w],[x,t,h-w],[x,t-d,h],[x,y+d,h],[x,y,h-w]]
    }),side)
  }
  function block(tag:Surface,x:number,y:number,z:number,dx:number,dy:number,dz:number,side=1,b=0) {
    loft(tag,[[x-dx/2,y,y+dy,dz/2,z],[x+dx/2,y,y+dy,dz/2,z]],side,b)
  }
  function disc(tag:Surface,x:number,y:number,z:number,r:number,h:number,n=12,side=1,axial=false) {
    shell(tag,[0,h].map(d=>Array.from({length:n},(_,i):Point=>{
      const a = (i+.5)*Math.PI*2/n, s=r*Math.sin(a), c=r*Math.cos(a)
      return axial ? [x+d,y+c,z+s] : [x+s,y+d,z+c]
    })),side)
  }
  function grille(x:number,y:number,z:number,length:number,width:number,side:number) {
    block('recess',x,y-.004,z,length,.007,width,side)
    if (far) return
    const count=Math.ceil(length/.016)
    for (let i=0;i<count;i++) {
      const l=x+length*((i+.5)/count-.5)
      loft('steel',[[l-.004,y+.002,y+.006,width*.46,z],[l+.004,y+.002,y+.011,width*.46,z]],side,0)
    }
    for (const s of [-1,1]) block('trim',x,y,z+s*width*.49,length,.008,.004,side)
  }
  function jet(x:number,y:number,z:number,r:number,side:number) {
    const n=far?8:14
    disc('steel',x,y,z,r,.048,n,side,true)
    disc('recess',x-.003,y,z,r*.83,.005,n,side,true)
    disc('heat',x-.005,y,z,r*.57,.003,n,side,true)
    if (!far) {
      disc('recess',x-.006,y,z,r*.34,.003,n,side,true)
      for (let j=0;j<8;j++) {
        const a=j*Math.PI/4
        block('trim',x+.024,y+r*.95*Math.sin(a)-.005,z+r*.95*Math.cos(a),.031,.01,.01,side)
      }
    }
  }
  const flight=kind==='aircraft'||kind==='bomber'
  const large=['heavy','siege','fortress','carrier','bomber'].includes(kind)
  const walker=kind==='walker'
  const launcher=/rocket|missile|sam|pod|bomb|rack|mlrs|swarm/.test(system)
  const electric=/plasma|ion|beam|rail|laser|gauss|tesla|energy/.test(system)
  const W=(walker?.228:large?.269:.161)+breadth*.045
  const back=-.436,nose=.49
  const body:Frame[]=walker?[[-.22,.072,.201,.128],[-.159,.012,.263,.19],[.043,0,.263,W],[.172,.039,.219,.209],[.21,.097,.181,.115]]:
    large?[[back,.069,.169,.18],[-.21,.026,.221,W],[.184,.024,.219,.197],[.356,.058,.199,.152],[nose,.092,.139,.097]]:
    [[back,.073,.154,.081],[-.138,.047,.245,W],[.098,.029,.228,.128],[.327,.058,.188,.082],[nose,.097,.126,.019]]
  if(!walker&&!flight){
    platform(variant,drive,far,{loft,shell,disc,block,grille,jet})
  }else{
    loft('steel',[[walker?-.22:back,.055,.114,W*.59],[-.183,0,.136,W*.93],[.14,0,.108,W*.92],[walker?.207:nose-.022,.043,walker?.137:.108,walker?.095:large?.091:.019]])
    loft('armor',body,1,walker?.37:.25)
  }
  if(flight) {
    // A continuous spar runs under the wing skin out to each pair of stores.
    for(let pair=0;pair<Math.floor(weapons/2);pair++)for(const side of [-1,1]){
      const z=.205+.118*pair
      loft('steel',[[-.095,.104,.143,.029,z],[-.024,.021,.147,.032,z],[.102,.02,.125,.035,z],[.184,.068,.102,.021,z]],side)
      loft('armor',[[-.052,.044,.092,.038,z],[.072,.025,.108,.041,z],[.213,.054,.082,.018,z]],side)
    }
    // Dorsal fairing blends the electronics bay into the canopy sill.
    const w=kind==='bomber'?.119:.079
    const peak=kind==='bomber'?.268:.28
    loft('armor',[[-.415,.117,.166,.034],[-.241,.152,.232,w*.77],[-.082,.182,.265,w*1.07],[.114,.177,peak,w*1.19],[.25,.14,.225,w],[.381,.132,.182,w*.64]],1,.39)
    loft('steel',[[.023,.208,.254,w*.83],[.124,.202,.274,w*1.23],[.256,.165,.232,w*1.02],[.419,.132,.166,w*.57]],1,.32)
    loft('glass',[[.055,.236,.268,w*.89],[.136,.219,peak+.017,w*1.11],[.244,.187,peak-.006,w*.96],[.37,.159,.196,w*.62],[.413,.146,.17,w*.48]],1,.42)
    if(!far) {
      loft('armor',[[-.132,.225,.258,w*.8],[.049,.232,peak+.009,w*1.07],[.103,.238,peak+.015,w*1.04]],1,.41)
      loft('steel',[[.214,.197,peak+.003,w*1.053],[.226,.192,peak+.001,w*1.03]],1,.42)
      loft('trim',[[.22,peak-.015,peak+.004,.003],[.244,peak-.022,peak-.004,.003],[.37,.181,.198,.003],[.413,.159,.172,.002]],1,0)
      for(const side of [-1,1]){
        loft('team',[[-.328,.155,.201,.011,.037],[-.163,.189,.245,.016,w*.62],[.033,.208,.26,.011,w*.99]],side)
        loft('armor',[[.079,.156,.229,.025,w],[.227,.139,.209,.029,w*.92],[.419,.121,.158,.012,w*.52]],side)
      }
    }
  } else if(!system) {
    // Unarmed support variants replace the entire bearing with a mission bay.
    const relay=/sensor|uplink|jammer|target|stealth|link/.test(services)
    const field=/shield|dome|aegis|deflector/i.test(services)
    loft('steel',[[-.24,.132,.214,.153],[-.136,.117,.318,.186],[.078,.116,.323,.183],[.221,.106,.191,.123]])
    for(const s of [-1,1]){
      loft('armor',[[-.212,.172,.237,.077,.132],[-.122,.152,.344,.076,.127],[.068,.156,.347,.078,.121],[.189,.142,.209,.047,.103]],s)
      loft('team',[[-.12,.314,.346,.026,.129],[.068,.319,.349,.026,.125],[.174,.202,.231,.018,.119]],s)
      if(!far)grille(-.115,.331,.043,.086,.047,s)
    }
    if(field||relay){
      disc('recess',0,.309,0,.106,.059,24)
      disc('steel',0,.365,0,.085,.036,24)
      if(relay){
        loft('armor',[[-.046,.39,.461,.18],[.031,.396,.448,.176],[.052,.4,.415,.162]])
        block('glass',.036,.402,0,.018,.034,.278)
      }else{
        disc('light',0,.397,0,.073,.017,24)
        disc('armor',0,.414,0,.081,.017,24)
      }
    }else{
      block('armor',.012,.307,0,.226,.059,.109,1,.31)
      for(const s of [-1,1])block('steel',s*.066,.353,0,.016,.024,.112)
    }
  } else {
    // The bearing sits inside either a recoil box, insulated power saddle or launcher yoke.
    const support=launcher?.183:electric?.224:.202
    loft('armor',[[-support,.123,.204,.154],[-.14,.118,.268,.184],[.124,.112,.268,.183],[support,.111,walker?.2:.186,.136]],1,.37)
    disc('steel',0,.261,0,.157,.019,far?12:32)
    for(const s of [-1,1]) {
      if(launcher){
        loft('steel',[[-.136,.133,.199,.054,.177],[-.044,.146,.273,.043,.153],[.087,.123,.268,.045,.158],[.165,.127,.161,.039,.199]],s)
        if(!far) block('team',.017,.267,.161,.061,.008,.048,s)
      } else if(electric) {
        loft('steel',[[-.3,.126,.208,.039,.143],[-.167,.127,.257,.051,.155],[.062,.154,.257,.03,.176]],s)
        if(!far) {
          grille(-.085,.257,.17,.121,.047,s)
          block('light',.018,.256,.17,.044,.004,.012,s)
        }
      } else if(!far) {
        loft('steel',[[-.21,.162,.207,.027,.151],[-.1,.191,.254,.027,.156],[.057,.16,.25,.031,.157],[.192,.14,.204,.026,.165]],s)
        for(const x of [-.084,.067]) disc('trim',x,.247,.16,.009,.011,6,s)
      }
    }
  }
  for (const s of [-1,1]) {
    if (flight) {
      const [x,b,t,r]=body[body.length-1]
      block('steel',x,(b+t)/2-.011,r*.58,.011,.022,r*.39,s,.31)
      block('light',x+.006,(b+t)/2-.004,r*.58,.003,.008,r*.26,s)
      // Spanwise sections describe the trailing and leading edges independently.
      // Additional stations introduce a cranked leading edge or a notched flap.
      type Rib = [span:number, trailing:number, leading:number, y:number, thickness:number]
      const plans:Record<string,Rib[]> = {
        drone:[[.075,-.17,.15,.118,.043],[.451,-.173,-.013,.142,.026]],
        gunship:[[.078,-.253,.16,.122,.065],[.272,-.167,.164,.117,.046],[.487,-.153,.013,.155,.022]],
        bomberhull:[[.089,-.304,.252,.129,.067],[.326,-.193,.14,.119,.046],[.493,-.177,.087,.144,.028]],
        heavyheli:[[.095,-.185,.202,.151,.062],[.33,-.137,.146,.135,.05],[.484,-.16,.035,.142,.037]],
        deltawing:[[.063,-.402,.402,.113,.073],[.288,-.396,.01,.13,.046],[.499,-.378,-.301,.157,.015]],
        interceptor:[[.093,-.151,.287,.116,.057],[.251,-.171,.073,.133,.038],[.499,-.37,-.229,.183,.012]],
        strikejet:[[.067,-.344,.129,.112,.058],[.271,-.268,.102,.124,.047],[.499,-.097,.031,.169,.019]],
        stratobomber:[[.06,-.368,.393,.089,.114],[.239,-.253,.193,.089,.103],[.329,-.353,.084,.109,.062],[.498,-.443,-.225,.134,.019]],
        strategic:[[.096,-.159,.286,.146,.081],[.27,-.189,.143,.162,.051],[.498,-.344,-.11,.197,.021]],
        superfortress:[[.108,-.199,.266,.146,.067],[.354,-.168,.216,.166,.045],[.499,-.156,.118,.181,.026]],
      }
      function airfoil(ribs:Rib[], painted=true) {
        function station([z,a,b,y,d]:Rib,u:number,v:number):Point[] {
          const x=(f:number)=>a+(b-a)*f
          return [[x(u),y,z],[x(v),y+d*.23,z],[x(v),y+d*.66,z],[x(u),y+d,z]]
        }
        const last=ribs[ribs.length-1], prev=ribs[ribs.length-2]
        const split=last.map((x,i)=>x+(prev[i]-x)*.17) as Rib
        const main=painted?[...ribs.slice(0,-1),split]:ribs
        shell('armor',main.map(r=>station(r,.172,1)),s)
        shell('steel',main.map(r=>station(r,0,.17)),s)
        if(painted) shell('team',[station(split,0,1),station(last,0,1)],s)
        if(!far) {
          shell('trim',main.map(([z,a,b,y,d])=>station([z,a,b,y+.001,d],.934,1)),s)
          if(painted) block('light',(last[1]+last[2])/2,last[3]+last[4]*.37,last[0],.027,.007,.002,s)
        }
      }
      function rudder(z:number,a:number,b:number,y:number,rise:number,cant:number,rakeBack:number) {
        const chord=b-a
        function slice(f:number):Point[] {
          const l=a-rakeBack*f, r=l+chord*(1-.64*f)
          const w=.018-.011*f, depth=z+f*cant, h=y+rise*f
          return [[l,h,depth-w],[l,h,depth+w],[r,h,depth+w*.48],[r,h,depth-w*.48]]
        }
        shell('armor',[slice(0),slice(.82)],s)
        shell('team',[slice(.82),slice(1)],s)
      }
      airfoil(plans[variant]??plans[large?'strategic':'interceptor'])
      const rotary=['drone','gunship','heavyheli','bomberhull'].includes(variant)
      if(rotary) {
        const twin=variant==='gunship'||variant==='bomberhull'
        const z=twin?(large?.276:.21):.10
        if(twin) {
          // Twin tail booms carry the stabilizer clear of the rear cargo ramp.
          loft('armor',[[-.47,.132,.196,.025,z],[-.22,.071,.19,.053,z],[.037,.047,.21,.066,z],[.167,.081,.151,.048,z]],s)
          rudder(z,-.433,-.243,.158,.148,large?-.037:.042,.046)
          if(large) airfoil([[0,-.491,-.385,.173,.035],[.341,-.48,-.393,.169,.019]],false)
          else airfoil([[z-.01,-.469,-.286,.152,.027],[.384,-.489,-.418,.191,.012]])
        } else if(variant==='heavyheli') {
          if(s===1)rudder(0,-.437,-.183,.135,.234,0,.051)
          airfoil([[0,-.479,-.313,.281,.031],[.244,-.49,-.39,.265,.02]])
          loft('armor',[[-.299,.105,.145,.044,.202],[-.183,.052,.242,.086,.208],[.158,.051,.24,.083,.207],[.288,.093,.167,.049,.178]],s)
        } else {
          rudder(.052,-.433,-.24,.142,.133,.125,.049)
        }
        if(!far&&variant!=='drone') {
          const top=variant==='heavyheli'?.241:.204
          grille(.02,top,z+(twin?0:.106),.106,.071,s)
        }
        if(variant==='drone') block('steel',-.085,.079,.264,.102,.057,.065,s,.22)
      } else {
        const flyingWing=variant==='stratobomber'
        const z=flyingWing?.165:variant==='superfortress'?.278:large?.217:.167
        const w=large?.081:.063
        const b=variant==='interceptor'?.191:variant==='strikejet'?.064:large?.177:.109
        const h=flyingWing?.209:.235
        loft('steel',[[-.439,.072,.181,w*.82,z],[-.29,.032,h,w,z],[.011,.047,.196,w,z],[b,.097,.166,w*.63,z]],s)
        loft('armor',[[-.406,.142,.199,w*.73,z],[-.261,.137,h+.017,w,z],[-.107,.137,h+.017,w,z],[b-.012,.127,.171,w*.65,z]],s)
        jet(-.489,.134,z,w*.86,s)
        block('recess',b+.001,.109,z,.004,.044,w*.9,s,.26)
        grille(-.173,h+.017,z,.103,w,s)
        if(variant==='deltawing') {
          if(s===1)rudder(0,-.428,-.131,.143,.195,0,.046)
        } else if(variant==='strikejet') {
          airfoil([[.082,.164,.346,.152,.047],[.325,.091,.167,.207,.015]])
          rudder(z,-.391,-.198,.197,.126,.129,.065)
        } else if(variant==='interceptor') {
          airfoil([[.129,-.442,-.257,.153,.034],[.33,-.49,-.413,.169,.011]])
          rudder(z,-.416,-.179,.194,.185,.102,.073)
        } else if(variant==='superfortress') {
          rudder(z,-.417,-.188,.188,.177,.013,.038)
          airfoil([[0,-.486,-.318,.169,.043],[.398,-.475,-.356,.157,.022]])
          loft('armor',[[-.31,.091,.185,.038,.405],[-.125,.052,.202,.063,.405],[.163,.08,.189,.052,.405]],s)
          jet(-.353,.136,.405,.046,s)
          block('recess',.164,.104,.405,.005,.065,.068,s,.26)
        } else if(!flyingWing) {
          if(s===1) rudder(0,-.416,-.126,.152,.227,0,.062)
          airfoil([[0,-.464,-.286,.313,.029],[.263,-.497,-.428,.345,.012]])
        }
      }
      continue
    }
    if(walker) {
      // Paired clavicle bearings carry the shoulder shields independently of the turret.
      const titan=variant==='titan',massive=titan||variant==='warlord'
      const blade=variant==='mantis',scoped=variant==='hunter',wing=variant==='raider'
      const z=titan?.437:massive?.391:blade?.369:.318
      const r=titan?.15:massive?.134:wing?.092:.105
      block('steel',0,0,.171,.217,.13,.197,s,.29)
      loft('steel',[[-.146,.088,.133,.053,.213],[-.116,.017,.213,z/2,.082+z/2],[.057,.053,.227,z/2,.079+z/2],[.175,.052,.139,.099,.217]],s,.31)
      const aft=wing?-.354:massive?-.283:-.189
      const front=blade?.099:massive?.251:.17
      loft('armor',[[aft,.109,.209,r*.45,z-.015],[-.104,.047,.261,r*.94,z],[.041,.027,.249,r,z+.007],[front,.062,.161,r*.627,z-.022]],s,.31)
      loft('team',[[.043,.199,.25,r*.391,z],[front,.107,.164,r*.336,z-.022]],s,.34)
      if(massive) {
        // Counterweight cassettes and separate side rams on the assault walkers.
        loft('armor',[[-.309,.015,.123,.061,.262],[-.209,.016,.248,.097,.273],[-.096,.056,.251,.083,.283],[.139,.078,.184,.046,.239]],s)
        grille(-.153,.25,.274,.105,.093,s)
        for(const sign of [-1,1]){
          const a=z+sign*r*.61
          disc('steel',-.13,.064,a,.034,.215,far?6:12,s,true)
          disc('trim',.084,.064,a,.022,.105,far?6:12,s,true)
        }
        loft('armor',[[.093,-.04,.043,.074,z],[.158,-.087,.101,r*.95,z],[.226,-.114,.086,r*.88,z],[.283,-.119,.028,r*.534,z-.029]],s,.33)
        block('recess',.271,-.095,z-.022,.032,.061,.107,s,.23)
        if(titan) {
          disc('steel',-.043,.223,z,.117,.045,far?10:24,s)
          disc('recess',-.043,.267,z,.095,.009,far?10:24,s)
          disc('armor',-.043,.274,z,.071,.011,far?10:24,s)
          disc('team',-.043,.284,z,.047,.004,far?10:24,s)
          if(!far)for(let i=0;i<12;i++){
            const a=i*Math.PI/6
            disc('trim',-.043+.083*Math.sin(a),.275,z+.083*Math.cos(a),.005,.006,6,s)
          }
        }else {
          for(let i=0;i<3;i++){
            const x=-.205+i*.082
            loft('armor',[[x,.171,.244,.091,z],[x+.03,.188,.269,.123,z],[x+.078,.201,.251,.107,z]],s)
          }
        }
      }else if(blade){
        // A rearward scabbard leaves the entire forward arc clear for melee.
        loft('steel',[[-.216,-.018,.091,.051,.414],[-.043,.03,.153,.094,.419],[.108,.043,.129,.046,.398]],s)
        loft('armor',[[-.357,.023,.077,.016,.457],[-.218,.023,.163,.078,.459],[-.095,.017,.184,.089,.442],[.089,.056,.106,.028,.423]],s)
        loft('trim',[[-.353,.023,.079,.011,.457],[-.217,.126,.166,.02,.461],[-.095,.151,.187,.026,.442]],s)
        if(!far)grille(-.149,.176,.432,.071,.047,s)
      }else if(wing) {
        jet(-.392,.151,z-.011,.056,s)
        loft('armor',[[-.318,.12,.215,.027,.419],[-.191,.129,.241,.076,.367],[.081,.08,.172,.053,.322]],s)
        if(!far)grille(-.115,.253,.316,.1,.065,s)
      }else if(scoped&&s===1) {
        loft('armor',[[-.199,.062,.142,.063,.369],[-.11,.052,.227,.102,.398],[.144,.06,.227,.078,.423],[.211,.095,.188,.054,.412]],s)
        disc('recess',.202,.138,.409,.047,.037,16,s,true)
        disc('glass',.238,.138,.409,.037,.007,16,s,true)
        disc('light',.244,.138,.409,.016,.003,12,s,true)
      }else {
        loft('armor',[[-.195,.002,.143,.047,.31],[-.076,-.091,.209,.066,.403],[.125,-.122,.159,.071,.437],[.222,-.068,.093,.041,.391]],s)
        if(!far)grille(-.043,.256,z,.089,.069,s)
      }
      loft('armor',[[.051,.089,.238,.111,.203],[.163,.05,.237,.091,.191],[.232,.066,.179,.075,.147],[.278,.096,.124,.036,.118]],s,.34)
      if(!far) {
        block('recess',.205,.129,.187,.033,.024,.068,s,.26)
        for(let j=0;j<3;j++) block('trim',.215,.132,.164+j*.021,.014,.018,.006,s)
        for(let j=0;j<3;j++) {
          const x=-.106+j*.04
          block('steel',x,.094,z+r*.977,.027,.051,.021,s,.25)
        }
      }
      if(s===1){
        const jaw=massive?.097:.071
        loft('steel',[[.143,.12,.232,.099],[.226,.119,.262,.102],[.289,.133,.204,jaw]])
        loft('glass',[[.211,.164,.249,.104],[.302,.158,.22,jaw]],1,.32)
        loft('armor',[[.16,.2,.245,.09],[.226,.218,.278,.111],[.308,.209,.234,jaw+.012]])
        block('light',.303,.184,0,.006,.011,jaw*1.65)
        block('steel',.283,.137,0,.056,.029,jaw*1.155,1,.28)
        if(massive) block('armor',.308,.171,0,.011,.044,.013)
      }
    }
  }
  for (const [tag, positions] of buckets) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry)
    mesh.name = tag
    group.add(mesh)
  }
  return group
}
