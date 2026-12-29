import { airframe } from './aviation.ts'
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
  if(flight){
    airframe(variant,far,weapons,{loft,shell,disc,block,grille,jet})
  }else if(!walker){
    platform(variant,drive,far,{loft,shell,disc,block,grille,jet})
  }else{
    loft('steel',[[walker?-.22:back,.055,.114,W*.59],[-.183,0,.136,W*.93],[.14,0,.108,W*.92],[walker?.207:nose-.022,.043,walker?.137:.108,walker?.095:large?.091:.019]])
    loft('armor',body,1,walker?.37:.25)
  }
  if(!flight&&!system) {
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
  } else if(!flight) {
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
      loft('team',[[.041,.228,.254,r*.314,z+.007],[front,.142,.166,r*.271,z-.022]],s,0)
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
