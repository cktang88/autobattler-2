import * as THREE from 'three'

type Surface = 'armor' | 'steel' | 'recess' | 'trim' | 'team' | 'glass' | 'light' | 'heat' | 'rubber'
type Point = [number, number, number]
// Each station is a transverse frame, ordered stern to bow.
type Frame = [x:number, bottom:number, top:number, radius:number, center?:number]

export function buildHull(kind:string, seed:number, far:boolean, system:string='', variant:string='', services='', weapons=0): THREE.Group {
  const group = new THREE.Group()
  const buckets = new Map<Surface, number[]>()
  let state = seed | 0
  function rand() {
    let v = state = (state + 0x6d2b79f5) | 0
    v = Math.imul(v ^ v >>> 15, 1 | v)
    v ^= v + Math.imul(v ^ v >>> 7, 61 | v)
    return ((v ^ v >>> 14) >>> 0) / 4294967296
  }
  const style = Math.floor(rand()*4)
  const breadth = rand(), rake = rand(), trim = rand()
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
  const tracked=kind==='heavy'||kind==='assault'
  const walker=kind==='walker', scout=kind==='scout'
  const launcher=/rocket|missile|sam|pod|bomb|rack|mlrs|swarm/.test(system)
  const electric=/plasma|ion|beam|rail|laser|gauss|tesla|energy/.test(system)
  const half=(walker?.228:flight||scout?.161:large?.269:.214)+breadth*.045
  const nose=walker?.26:flight?.49:.428+.058*rake
  const back=walker?-.228:kind==='carrier'?-.48:-.436
  const tip=half*(flight?.21+.18*trim:tracked?.89:style===0?.91:style===1?.39:.56+.24*trim)
  const lip=tracked?.074+.034*trim:kind==='carrier'?.184:kind==='siege'?.105:kind==='hover'?.071:.107+.042*trim
  const shoulder=.18+rake*.046
  const aft=large?.228:.181
  const W=half
  const bodies:Record<string,Frame[]> = {
    walker:[[-.22,.072,.201,.128],[-.159,.012,.263,.19],[.043,0,.263,W],[.172,.039,.219,.209],[.21,.097,.181,.115]],
    fortress:[[back,.028,.219,.27],[-.26,.014,.242,W],[.194,.016,.243,W],[.312,.027,.181,.287],[.486,.057,.148,.252]],
    heavy:[[back,.046,.214,W],[-.237,.019,.211,.341],[.131,.011,.235,.337],[nose,.035,lip,.289]],
    assault:[[back,.058,.159,.212],[-.201,.018,.225,.263],[.114,.019,.224,.305],[nose,.045,lip,.228]],
    carrier:[[back,.026,.25,.298],[.147,.034,.25,.286],[.326,.042,.247,.239],[nose,.081,lip,.206]],
    siege:[[back,.019,.211,.263],[-.218,.034,.231,.279],[.188,.053,.223,W],[.288,.055,.153,.206],[nose,.072,lip,tip]],
    scout:[[back,.057,.104,.11],[-.211,.029,.199,.162],[.124,.019,.237,W],[.315,.04,.209,.103],[nose,.071,lip,.052]],
    hover:[[back,.073,.143,.125],[-.166,.04,.23,.272],[.053,.038,.234,.237],[.327,.03,.123,.18],[nose,.037,lip,.139]],
    aircraft:[[back,.073,.154,.081],[-.138,.047,.245,W],[.098,.029,.228,.128],[.327,.058,.188,.082],[nose,.097,.126,.019]],
    bomber:[[back,.069,.169,.18],[-.21,.026,.221,W],[.184,.024,.219,.197],[.356,.058,.199,.152],[nose,.092,.139,.097]],
  }
  const body=bodies[kind]||bodies.assault
  loft('steel',[[back,.055,.114,half*.59],[-.183,0,.136,half*.93],[.14,0,.108,half*.92],[walker?.207:nose-.022,.043,walker?.137:lip-.004,tip*.93]])
  loft('armor',body,1,walker?.37:.25)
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
  if(!walker&&!flight&&!scout) {
    const deck=kind==='carrier'?.256:tracked&&kind==='assault'?.209:.246
    loft('armor',[[back+.018,.119,deck-.028,.162],[-.38,.119,deck,.176],[-.201,.13,deck,.165]])
    for(const s of [-1,1]) {
      if(!far) grille(-.297,deck,.083,.144,.123,s)
      if(kind!=='carrier') jet(back-.021,.131,half*.49,.038,s)
    }
  }
  if (scout||kind==='carrier') {
    const z=kind==='carrier'?.091:scout?.042:0
    const w=kind==='carrier'?.111:.071
    const end=kind==='carrier'?.383:.374+.051*trim
    const h=kind==='carrier'?.247:.206
    loft('steel',[[.154,.145,.228,w,z],[.23,.14,.265,w*1.06,z],[end,.126,h,w*.64,z]])
    loft('glass',[[.175,.211,.238,w*.78,z],[.241,.191,.275,w*.94,z],[end-.012,.143,h+.014,w*.53,z]],1,.39)
    if (!far) {
      loft('armor',[[.17,.22,.244,w,z],[.229,.21,.275,w*.97,z],[.26,.241,.274,w*.78,z]])
      loft('trim',[[.235,.251,.277,.004,z],[end-.009,h-.018,h+.016,.004,z]],1,0)
    }
  } else if(tracked||kind==='fortress'||kind==='siege') {
    // Offset driver's periscope and flush escape hatch.
    const z=style%2?.126:-.126
    loft('armor',[[.163,.138,.226,.078,z],[.219,.134,.236,.073,z],[.293,.11,.174,.061,z]])
    block('recess',.229,.212,z,.043,.026,.102,1,.28)
    block('glass',.252,.216,z,.004,.014,.084)
    block('steel',.229,.237,z,.06,.006,.116)
    if(!far) for(let j=0;j<3;j++) block('trim',.252,.214,z+(j-1)*.041,.006,.018,.004)
  }
  if (!walker&&!tracked) {
    const [x,b,t,r]=body[body.length-1]
    for(const s of [-1,1]) {
      block('steel',x,(b+t)/2-.011,r*.58,.011,.022,r*.39,s,.31)
      block('light',x+.006,(b+t)/2-.004,r*.58,.003,.008,r*.26,s)
    }
  }
  // A segmented shoulder has a continuous load-bearing spar below the tiles.
  function shoulderPod(a:number,b:number,z:number,w:number,y:number,t:number,s:number,count:number) {
    const l=b-a
    if(far) count=Math.min(2,count)
    loft('recess',[[a,y+.03,t-.036,w*.8,z],[a+l*.14,y,t-.022,w*.94,z],[b-l*.13,y,t-.022,w*.94,z],[b-.008,y+.027,t-.05,w*.46,z]],s)
    for (let j=0;j<count;j++) {
      const p=a+l*j/count+.003, q=a+l*(j+1)/count-.003
      const first=j===0, last=j===count-1
      const top=t-(last?.009:0), end=last?w*(.48+trim*.25):w*.94
      const cut=Math.min(.024,(q-p)*.17)
      loft((style===3&&j===1)||(!large&&first&&count>1)?'team':'armor',[
        [p,y+.023,top-(first?.037:.01),w*(first?.72:.94),z],
        [p+cut,y+.012,top,w,z],
        [q-(last?cut*2:cut),y+.012,top,w,z],
        [q,y+.027,top-(last?.043:.01),end,z]],s)
      if (first&&large&&a<-.28) loft('team',[[p-.001,top-.051,top-.036,w*.26,z+w*.26],
        [p+cut,top-.01,top+.003,w*.26,z+w*.26],[p+cut+.061,top-.011,top+.003,w*.24,z+w*.26]],s,0)
      if (first&&!far) grille(p+cut+(q-p)*.23,top,z,(q-p)*.37,w*.87,s)
      if (last) block('light',q+.002,y+.041,z,.006,.011,end*.86,s)
      if (far) continue
      const u=(p+q)/2
      block('steel',u,y+.047,z+w-.002,(q-p)*.51,.027,.009,s)
      for (const k of [-1,1]) {
        block('trim',u+k*(q-p)*.19,y+.052,z+w+.003,.01,.016,.006,s)
        disc('steel',q-cut*(last?2.3:1.3),top-.002,z+k*w*.43,.005,.005,6,s)
      }
      if (!first&&j%2===1) {
        block('steel',u-.008,top-.003,z,(q-p)*.46,.008,w*.93,s,.23)
        disc('trim',u-.008,top+.004,z,.013,.004,8,s)
      }
      if (last) loft('team',[[q-cut*2,top-.008,top+.002,w*.23,z],[q,top-.052,top-.041,w*.15,z]],s,0)
    }
  }
  for (const s of [-1,1]) {
    if (flight) {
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
    // Transverse frame tying the shoulder stations to the central cell.
    if (!walker&&!tracked) {
      loft('steel',[[-.392,.095,.148,.114,.245],[-.21,.049,.179,.142,.245],[.196,.049,.179,.142,.245],[.349,.103,.143,.091,.245]],s)
    }
    switch (kind) {
      case 'walker': {
        // Compact pelvic block, breastplate, and overhanging pauldrons.
        block('steel',0,0,.171,.217,.13,.197,s,.29)
        loft('armor',[[-.191,.1,.208,.053,.289],[-.087,.073,.276,.108,.302],[.046,.049,.266,.115,.321],[.164,.083,.181,.085,.337]],s,.32)
        loft('team',[[.047,.212,.269,.045,.321],[.163,.122,.185,.037,.337]],s)
        loft('steel',[[.021,.041,.126,.063,.33],[.123,.004,.142,.091,.358],[.187,.016,.082,.047,.352]],s)
        loft('armor',[[.051,.089,.238,.111,.203],[.163,.05,.237,.091,.191],[.232,.066,.179,.075,.147],[.278,.096,.124,.036,.118]],s,.34)
        if (!far) {
          for(let i=0;i<4;i++) block('recess',-.077+i*.027,.14,.407+i*.005,.012,.072,.018,s)
          block('trim',.164,.113,.321,.007,.021,.079,s)
        }
        if(s===1){
          loft('steel',[[.143,.12,.232,.099],[.226,.119,.262,.102],[.289,.133,.204,.07]])
          loft('glass',[[.211,.164,.249,.104],[.302,.158,.22,.073]],1,.32)
          loft('armor',[[.16,.2,.245,.09],[.226,.218,.278,.111],[.308,.209,.234,.081]])
          block('light',.303,.184,0,.006,.011,.114)
          block('steel',.283,.137,0,.056,.029,.089,1,.28)
        }
        break
      }
      case 'assault':
      case 'heavy': {
        const H=kind==='heavy', roof=H?.206:.159, knee=H?.245:.087+.131*trim
        if(variant==='riot'||variant==='juggernaut'||variant==='colossus'){
          const reach=variant==='riot'?.548:.502
          loft('steel',[[.21,.047,.131,.066,.424],[.362,-.027,.164,.104,.392],[reach,-.059,.093,.087,.334]],s)
          loft('armor',[[.282,.07,.155,.086,.406],[.41,-.045,.159,.126,.379],[reach,-.067,.118,.103,.331],[reach+.031,-.048,.051,.075,.303]],s)
          loft('team',[[.408,.125,.164,.036,.374],[reach,.083,.122,.037,.334],[reach+.032,.03,.055,.036,.303]],s)
          block('recess',reach+.019,-.016,.309,.022,.047,.114,s,.24)
          block('light',reach+.031,.001,.308,.008,.012,.084,s)
        }
        // A load-bearing crossmember spans the idlers below the glacis.
        if(s===1) {
          loft('steel',[[.083,-.036,.112,.294],[.294,-.063,.115,.309],[nose-.019,-.034,lip-.012,.278],[nose+.004,.012,lip-.011,.245]],1,.29)
          loft('armor',[[.322,-.046,.105,.284],[nose-.022,-.019,lip+.007,.277],[nose+.006,.018,lip-.005,.239]],1,.35)
          loft('steel',[[.193,.167,.222,.034],[.286,.116,.179,.048],[nose-.013,lip-.015,lip+.013,.059]],1,.28)
        }
        const start=H?.131:.114
        const top=(x:number)=>(H?.235:.224)+(x-start)/(nose-start)*(lip-(H?.235:.224))
        // Split applique plates follow the actual slope, preserving the driver's view.
        const edge=nose-.026
        const mid=.305+(edge-.305)*.46
        const ranges=far?[[.295,edge]]:[[.291,mid-.003],[mid+.003,edge]]
        for(const [a,b] of ranges) {
          const plate=(x:number,h:number):Frame=>[x,top(x)-.017,top(x)+h,.107,.157+(nose-x)*.109]
          loft('armor',[plate(a,.011),plate(a+.009,.025),plate(b-.011,.024),plate(b,.008)],s,.31)
          if(!far) {
            const x=a+.015
            disc('steel',x,top(x)+.02,.102,.006,.009,6,s)
            disc('steel',x,top(x)+.02,.243,.006,.009,6,s)
          }
        }
        block('steel',nose+.002,.041,.181,.018,.043,.082,s,.28)
        block('light',nose+.012,.045,.181,.003,.009,.053,s)
        if(!far) {
          for(const sign of [-1,1]) block('steel',nose-.012,.002,.092+sign*.014,.043,.028,.011,s,.22)
          block('trim',nose+.009,.009,.092,.009,.012,.041,s)
          loft('armor',[[.193,.124,.177,.031,.241],[.239,.126,top(.239)+.024,.034,.25],[.307,.109,top(.307)+.017,.027,.256]],s)
        }
        loft('steel',[[-.485,-.021,.067,.116,.361],[-.39,-.03,roof-.055,.122,.361],[.31,-.03,.082,.122,.361],[.485,-.017,.056,.112,.373]],s,.146)
        // Return belt shield with sloped nose and outer vertical skirts.
        loft('armor',[[-.481,-.016,roof-.071,.122,.37],[-.362,-.025,roof,.135,.354],[knee,-.025,roof,.135,.354],[.431,-.024,.093,.116,.373],[.489,-.011,.053,.099,.394]],s,.22)
        const span=.794/(H?4:3)
        for(let i=0;!far&&i<(H?4:3);i++) {
          const a=-.395+i*span, b=a+span-.005
          const h=(x:number)=>roof*.68-Math.max(0,x-knee)*.253
          loft('armor',[[a,-.01,h(a)-.012,.026,.472],[a+.021,-.03,h(a),.026,.472],[b-.022,-.03,h(b),.026,.472],[b,-.011,h(b)-.014,.026,.472]],s,.16)
          if(!far) {
            block('steel',a+.061,h(a)-.024,.499,.063,.013,.002,s)
            for(const x of [a+.033,b-.038]) block('trim',x,.004,.499,.009,.009,.002,s)
          }
        }
        grille(-.289,roof,.35,.128,.148,s)
        loft('team',[[-.482,roof-.086,roof-.069,.033,.414],[-.36,roof-.01,roof+.002,.035,.415],[-.205,roof-.01,roof+.002,.035,.415]],s,0)
        loft('team',[[knee,roof-.009,roof+.002,.026,.35],[.431,.077,.095,.024,.373],[.488,.04,.055,.023,.394]],s,0)
        block('steel',.488,.002,.394,.016,.035,.125,s,.29)
        block('light',.497,.013,.394,.004,.013,.079,s)
        if(!far) {
          for(let i=0;i<(H?4:2);i++){
            const x=-.189+i*.095
            loft('armor',[[x,roof-.009,roof+.005,.061,.392],[x+.022,roof-.014,roof+.021,.084,.377],[x+.089,roof-.011,roof+.009,.079,.38]],s)
            disc('steel',x+.028,roof+.017,.423,.006,.005,6,s)
          }
        }
        break
      }
      case 'hover':
        for (const end of [-1,1]) {
          const x=end*(.251+.031*trim), z=.353, r=.143
          disc('rubber',x,.009,z,r,.058,far?8:24,s)
          disc('armor',x,.064,z,r,.069,far?8:24,s)
          disc('steel',x,.132,z,.119,.017,far?8:24,s)
          disc('recess',x,.148,z,.1,.008,far?8:24,s)
          disc('light',x,.155,z,.053,.004,far?8:24,s)
          disc('steel',x,.158,z,.043,.009,far?8:24,s)
          if (!far) for(let i=0;i<12;i++) {
            const a=i*Math.PI/6, u=Math.cos(a), v=Math.sin(a)
            const row=(rad:number):Point[]=>[[-.015,0],[.015,.005],[.015,.01],[-.015,.005]].map(([p,h])=>[x+rad*u-p*v,.155+h,z+rad*v+p*u])
            shell('trim',[row(.101),row(.052)],s)
          }
        }
        shoulderPod(-.318,.35,.255,.076,.135,.231,s,2)
        break
      case 'scout': {
        // Each axle has its own folded fender. The inboard sill bridges the suspension.
        const wheels=3+Math.abs(seed%2)
        loft('steel',[[-.482,.031,.082,.092,.312],[-.389,.009,.145,.14,.285],[.28,.011,.144,.131,.296],[.478,.027,.081,.094,.316]],s)
        loft('armor',[[-.477,.065,.126,.088,.291],[-.293,.077,.198,.129,.276],[.101,.069,.209,.119,.267],[.318,.051,.163,.097,.289],[.481,.059,.086,.076,.303]],s)
        for(let i=0;i<wheels;i++) {
          const x=(i/(wheels-1)-.5)*.77
          const h=i===0?.173:i===wheels-1?.137:.153
          const l=.113
          loft('armor',[[x-l,.011,.067,.079,.406],[x-.074,.032,h-.021,.101,.396],[x-.031,.052,h,.114,.385],[x+.054,.045,h-.013,.107,.392],[x+l,.017,.073,.083,.409]],s,.34)
          if(!far) {
            loft('steel',[[x-l,.01,.037,.011,.48],[x-.072,.057,.089,.011,.488],[x-.029,.076,.107,.011,.489],[x+.049,.069,.096,.011,.489],[x+l,.015,.048,.011,.483]],s)
            if(i===0) grille(x+.002,h-.007,.39,.049,.105,s)
            if(i===wheels-1) {
              loft('team',[[x-.031,h-.018,h+.002,.026,.381],[x+.054,h-.028,h-.011,.026,.392],[x+l,.05,.075,.025,.411]],s,0)
              block('light',x+l,.034,.404,.003,.011,.094,s)
            }
          }
        }
        break
      }
      case 'siege':
        shoulderPod(-.47,-.062,.35,.139,.052,.264,s,2)
        shoulderPod(.036,.494,.367,.121,.042,.198+.045*trim,s,style===0?1:2)
        block('recess',-.014,.061,.372,.132,.091,.148,s,.25)
        break
      case 'fortress':
        shoulderPod(-.485,.49,.366,.124,.019,.26,s,4+style%2)
        shoulderPod(-.374,.266,.24,.065,.157,.268,s,3)
        break
      case 'carrier':
        shoulderPod(-.491,.151,.366,.124,.03,.257,s,2+style%2)
        shoulderPod(.154,.434,.332,.121,.066,.212,s,1)
        block('steel',-.488,.067,.119,.019,.14,.221,s,.1)
        if (!far) for(let i=0;i<5;i++) block('trim',-.498,.08+i*.024,.117,.004,.006,.192,s)
        break
      default:
        shoulderPod(-.419,.366+.127*trim,.318,.105+.037*breadth,.06,.223,s,2+style%3)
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
