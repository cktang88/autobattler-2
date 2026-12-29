import { roadBody } from './road.ts'
import { carriage, wheelStops } from './chassis.ts'
import type {Surface,Point,Frame} from './hulls.ts'

export interface Tooling {
  loft:(tag:Surface,frames:Frame[],side?:number,bevel?:number)=>void
  shell:(tag:Surface,rows:Point[][],side?:number)=>void
  disc:(tag:Surface,x:number,y:number,z:number,r:number,h:number,n?:number,side?:number,axial?:boolean)=>void
  block:(tag:Surface,x:number,y:number,z:number,dx:number,dy:number,dz:number,side?:number,b?:number)=>void
  grille:(x:number,y:number,z:number,length:number,width:number,side:number)=>void
  jet:(x:number,y:number,z:number,r:number,side:number)=>void
}

// The rear deck, waist and bow are independent from the wheelbase. The two
// longitudinal endpoints describe the load-bearing tub, excluding overhangs.
type Keel=[aft:number,tail:number,waist:number,bow:number,tip:number,height:number]
const profiles:Record<string,Keel>={
  warden:[-.421,.17,.243,.487,.154,.097],
  aegis:[-.457,.244,.202,.514,.113,.156],
  riot:[-.434,.187,.226,.386,.284,.192],
  longarm:[-.497,.21,.187,.355,.091,.087],
  siegeplat:[-.367,.131,.226,.367,.131,.132],
  bastion:[-.405,.156,.229,.318,.163,.154],
  colossus:[-.466,.263,.297,.448,.252,.143],
  juggernaut:[-.403,.103,.224,.48,.218,.17],
  goliath:[-.431,.188,.224,.461,.105,.093],
  leviathan:[-.486,.142,.183,.321,.129,.108],
  lance:[-.412,.102,.177,.558,.056,.084],
  citadel:[-.417,.285,.251,.42,.264,.172],
  monolith:[-.314,.165,.29,.314,.165,.111],
  scout:[-.411,.086,.154,.493,.042,.11],
  carriage:[-.469,.218,.193,.433,.158,.175],
  centipede:[-.52,.194,.173,.484,.128,.151],
  carrier:[-.527,.217,.246,.493,.167,.163],
  dreadnought:[-.422,.152,.211,.529,.069,.109],
  saucer:[-.334,.16,.287,.344,.137,.115],
  striker:[-.47,.119,.184,.407,.067,.115],
  arachnid:[-.511,.123,.183,.284,.137,.188],
  crab:[-.32,.126,.244,.324,.224,.199],
  scorpion:[-.512,.067,.152,.439,.068,.089],
  broodmother:[-.501,.217,.298,.313,.172,.174],
  arachne:[-.361,.167,.243,.374,.127,.135],
}
export function platform(id:string,drive:string,far:boolean,tools:Tooling) {
  const {loft,shell,disc,block,grille,jet}=tools
  const [aft,tail,waist,bow,tip,h]=profiles[id]??profiles.warden
  const spider=drive==='spider', hover=drive==='hover'
  const wheels=drive==='wheels',half=drive==='halftrack'
  const giant=['citadel','monolith','leviathan','goliath','lance','dreadnought','arachne'].includes(id)
  const trucks=hover||spider||wheels?[]:carriage(id,drive)
  const round=['saucer','broodmother','arachnid','monolith','siegeplat'].includes(id)

  // Broad folded corners with an eased crown. Intermediate ribs keep tapered
  // shoulders smooth without rounding the intentional breaks along the chine.
  function cast(tag:Surface,frames:Frame[],s=1) {
    if(far){loft(tag,frames,s,.34);return}
    const sections:Point[][]=[]
    for(let i=0;i<frames.length;i++) {
      const [x,b,t,r,z=0]=frames[i],H=t-b
      const row:Point[]=[]
      for(const [u,v] of [[-.59,0],[-.84,.09],[-1,.32],[-.99,.53],[-.9,.71],[-.7,.9],[-.45,.981],[0,1],[.45,.981],[.7,.9],[.9,.71],[.99,.53],[1,.32],[.84,.09],[.59,0]])
        row.push([x,b+H*v,z+r*u])
      sections.push(row)
    }
    shell(tag,sections,s)
  }
  function hose(tag:Surface,pts:Point[],radius:number,s:number) {
    if(far)return
    shell(tag,pts.map(([x,y,z],i)=>{
      const [a,,b]=pts[Math.max(0,i-1)], [c,,d]=pts[Math.min(i+1,pts.length-1)]
      const angle=Math.atan2(d-b,c-a)
      return Array.from({length:7},(_,j):Point=>{
        const dy=radius*Math.cos(j*Math.PI*2/7),dz=radius*Math.sin(j*Math.PI*2/7)
        return [x-Math.sin(angle)*dz,y+dy,z+Math.cos(angle)*dz]
      })
    }),s)
  }
  function impeller(x:number,y:number,z:number,r:number,s:number,lit=false) {
    disc('steel',x,y-.061,z,r,.067,far?10:24,s)
    disc('recess',x,y+.005,z,r*.87,.01,far?10:24,s)
    disc(lit?'light':'armor',x,y+.014,z,r*.34,.012,far?8:16,s)
    if(far)return
    for(let i=0;i<13;i++){
      const a=2*Math.PI*i/13
      function rib(u:number,v:number):Point[] {
        const c=Math.cos(a+v),d=Math.sin(a+v)
        return [[-.049,0],[.041,.027],[.041,.054],[-.049,.029]].map(([l,k])=>[x+r*(u*c-l*d),y+.014+r*k,z+r*(u*d+l*c)])
      }
      shell('trim',[rib(.85,0),rib(.318,.27)],s)
    }
    disc('steel',x,y+.025,z,r*.21,.004,12,s)
  }
  // Vary the bevelled feedback ring and central hydraulic manifold independently.
  function socket(x:number,y:number,z:number,r:number,s:number){
    disc('recess',x,y-.049,z,r,.053,far?8:16,s)
    disc('armor',x,y+.002,z,r*.83,.013,far?8:16,s)
    if(!far){
      disc('steel',x,y+.014,z,r*.6,.006,12,s)
      disc('trim',x,y+.019,z,r*.34,.004,6,s)
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        disc('recess',x+r*.71*Math.sin(a),y+.014,z+r*.71*Math.cos(a),.003,.004,6,s)
      }
    }
  }
  function lamps(x:number,y:number,z:number,len:number,s:number){
    block('recess',x,y-.016,z,.021,.034,len+.019,s,.31)
    block('light',x+.011,y-.005,z,.004,.011,len,s)
    if(!far)block('steel',x+.012,y-.007,z,.006,.014,.006,s)
  }
  cast('steel',[[aft,-.009,.127,tail*.83],[-.196,-.064,.164,waist],[.164,-.061,.134,waist],[bow,-.004,h*.83,tip*.86]])
  const core:Frame[]=[[aft,.049,.158,tail],[-.247,.014,.214,(waist+tail)*.55],[-.124,.012,.253,waist],[.106,.001,.251,waist],[bow*.73,.021,h+.06,(waist+tip)*.52],[bow,.033,h,tip]]
  if(round||spider||hover||wheels)cast('armor',core)
  else loft('armor',core,1,.32)
  if(round) {
    const R=id==='monolith'?.354:id==='saucer'?.412:.28
    disc('steel',0,.063,0,R,.074,far?16:36)
    disc('armor',0,.132,0,R*.934,.062,far?16:36)
    disc('recess',0,.19,0,R*.782,.019,far?16:36)
    disc('armor',0,.207,0,R*.726,.019,far?16:36)
  }
  for(const s of [-1,1]){
    lamps(bow-.004,h*.64,tip*.442,tip*.58,s)
    if(!far) {
      jet(aft-.032,.084,tail*.49,Math.min(.039,tail*.32),s)
      hose('steel',[[aft+.038,.117,tail*.5],[-.216,.173,waist*.84],[-.133,.177,waist*.91],[.157,.133,waist*.97],[bow-.02,.054,tip*.71]],.013,s)
    }
    // Only full-width tracked frames use the cross hull. Between split
    // bogies the gearbox, swing shafts and fluid lines remain exposed.
    for(const [j,[rear,front,z,w,t]] of trucks.entries()){
      const L=front-rear,mid=(rear+front)*.5
      const frontmost=j===trucks.length-1&&!half
      const broad=['juggernaut','goliath','citadel','colossus'].includes(id)
      const r=w*(broad?1.15:1.054)
      const reach=frontmost&&['bastion','leviathan'].includes(id)?.069:.009
      const end=front+reach
      loft('steel',[[rear,.023,.067,w*.87,z],[rear+.056,.003,.112,w*.99,z],[front-.064,.002,.091,w,z],[front,.028,.063,w*.91,z]],s)
      const pivot=mid*.85
      const inner=Math.max(.099,waist*.67)
      const f=(z-inner)*.51
      loft('steel',[[pivot-.107,.026,.093,f*.69,inner+f],[pivot-.065,.012,.162,f,inner+f],[pivot+.062,.012,.154,f,inner+f],[pivot+.097,.044,.089,f*.68,inner+f]],s)
      if(trucks.length===1){
        loft('steel',[[rear+.123,.027,.09,.116,.246],[mid,.038,.153,.14,.255],[front-.117,.022,.094,.113,.244]],s)
      }
      const fall=frontmost&&!broad?.073:t*.63
      const skins:Frame[]=[
        [rear-.014,.037,t*.59,r*.68,z-.018],
        [rear+.047,.011,t*.92,r*.94,z],
        [rear+.081,.008,t,r,z],
        [rear+L*.49,.006,t,r*.99,z],
        [rear+L*.721,.008,t*.91,r*.947,z+.006],
        [front-.025,.029,fall+.029,r*.789,z],
        [end,.032,fall,r*.578,z-.017]]
      if(broad||id==='warden')loft('armor',skins,s,.28)
      else cast('armor',skins,s)
      // Floating cap plates with a reveal down the return belt.
      if(!far) {
        const ctr=z+w*.96
        const count=Math.max(1,Math.floor(L/.17))
        for(let k=0;k<count;k++){
          const a=rear+.055+k*(L-.123)/count,b=a+(L-.123)/count-.005
          const top=(x:number)=>t*.61-Math.max(0,(x-mid)/L)*t*.56
          loft(k===count-1&&broad?'team':'armor',[[a,.009,top(a)-.011,.021,ctr],[a+.023,-.028,top(a),.027,ctr+.007],[b-.012,-.023,top(b),.027,ctr+.006],[b,.006,top(b)-.008,.021,ctr]],s,.21)
          block('steel',a+.043,top(a)-.03,ctr+.034,.044,.013,.006,s)
          block('trim',a+.029,.003,ctr+.034,.008,.008,.005,s)
        }
        for(const sign of [-1,1]){
          const x=mid+sign*.047
          hose('trim',[[x*.5,.094,inner*.81],[x*.84,.142,z-w*1.09],[x,.119,z-.03]],.011,s)
        }
      }
      const deck=rear+L*.36
      if((j===0&&id!=='siegeplat')||id==='monolith'){
        if(['goliath','citadel','bastion','leviathan','monolith','centipede'].includes(id))
          impeller(deck,t,z,r*.641,s,id==='monolith')
        else grille(deck,t,z,Math.min(.158,L*.29),r*.92,s)
      }
      if(trucks.length>1&&!far)socket(pivot,.152,inner+f*.694,Math.min(.07,f*.5),s)
      const c=broad?.32:.208
      loft('team',[[rear+L*.492,t-.018,t+.002,w*c,z],[rear+L*.721,t*.91-.017,t*.91+.002,w*c,z+.006],[front-.025,fall+.013,fall+.031,w*c*.82,z],[end,fall-.014,fall+.002,w*c*.57,z-.017]],s,0)
      lamps(end-.001,(fall+.032)*.5,z-.017,r*.623,s)
      if(!far&&broad){
        for(let k=0;k<3;k++){
          const x=rear+L*(.53+k*.052)
          const y=t*(.984-k*.021)
          block('steel',x,y-.003,z-w*.449,.012,.012,w*.359,s,.14)
        }
      }
    }
    const customRoad=(wheels||half)&&roadBody(id,s,far,tools)
    if(!customRoad&&(wheels||half)){
      const stops=wheelStops[id]??(half?wheelStops.aegis:wheelStops.scout)
      for(const [i,x] of stops.entries()){
        const z=.414,y=(id==='scout'?.119:.155)+(i===0?.045:0)
        loft('steel',[[x-.092,.014,.071,.09,.244],[x-.044,.01,.107,.153,.268],[x+.064,.006,.093,.144,.269],[x+.094,.013,.059,.079,.258]],s)
        cast('armor',[[x-.116,.014,.064,.049,z],[x-.079,.026,y*.79,.081,z],[x-.022,.041,y,.109,z-.023],[x+.044,.041,y-.009,.104,z-.009],[x+.11,.017,.073,.068,z]],s)
        if(!far){
          loft('steel',[[x-.113,.007,.039,.009,.47],[x-.071,.043,.068,.012,.49],[x-.024,.052,.095,.013,.49],[x+.043,.051,.091,.014,.49],[x+.109,.016,.049,.012,.474]],s)
          socket(x,.102,.25,.049,s)
        }
        if(i===stops.length-1){
          loft('team',[[x-.02,y-.014,y+.002,.024,z-.023],[x+.044,y-.024,y-.007,.024,z-.009],[x+.11,.056,.075,.021,z]],s,0)
          lamps(x+.106,.049,z,.067,s)
        }
      }
    }
    if(spider){
      const bulk=id==='broodmother'||id==='arachne'
      const spread=id==='crab'?.431:bulk?.399:.339
      const front=id==='scorpion'?.509:id==='arachnid'?.299:.415
      // Flexible hip fairings leave open windows over the leg cylinders.
      cast('steel',[[-.401,.041,.151,.06,.271],[-.249,.034,.213,.124,.207],[.21,.036,.159,.131,.201],[.402,.036,.122,.051,.275]],s)
      for(const end of [-1,1]){
        const x=end*(bulk?.301:.29)
        cast('armor',[[x-.116,.064,.164,.047,spread*.831],[x-.049,.036,.218,.119,spread*.793],[x+.024,.036,.225,.108,spread*.788],[x+.102,.081,.151,.06,spread*.717]],s)
        socket(x,.218,spread*.807,.068,s)
      }
      if(id==='crab'||id==='scorpion'){
        cast('armor',[[.073,.064,.178,.064,.236],[.294,.068,.238,.134,spread],[front,.014,.182,.084,spread*.96],[front+.108,-.053,.068,.028,spread*.67]],s)
        cast('steel',[[front-.075,.039,.125,.065,spread],[front+.021,-.076,.042,.049,spread*.77],[front+.041,-.079,-.031,.013,spread*.57]],s)
      }else{
        const y=bulk?.247:.216
        cast('armor',[[-.471,.097,.143,.031,.232],[-.309,.031,y,.143,.219],[-.083,.057,y,.104,.278],[.071,.089,.16,.042,.22]],s)
        impeller(-.217,y,.26,bulk?.087:.066,s,true)
      }
    }
    if(hover){
      if(id==='saucer'||id==='monolith'){
        // Annular lift apron interrupted by radial cooling channels.
        for(let j=0;j<6;j++){
          const a=j*Math.PI/6+.015,b=a+Math.PI/6-.03
          const rows=Array.from({length:far?3:7},(_,i)=>{
            const angle=a+(b-a)*i/(far?2:6)
            return [[.217,.055],[.469,.039],[.512,.082],[.49,.132],[.407,.192],[.273,.238],[.214,.187]].map(([r,y]):Point=>[r*Math.cos(angle),y,r*Math.sin(angle)])
          })
          shell(j===1||j===4?'team':'armor',rows,s)
        }
      } else {
        const war=id==='dreadnought'
        cast('steel',[[-.424,.061,.148,.119,.258],[-.246,.034,.161,.172,.197],[.186,.034,.128,.176,.219],[.409,.054,.098,.091,.291]],s)
        cast('armor',[[-.517,.019,.137,.061,.393],[-.389,.018,.232,.124,.351],[-.211,.009,.242,.15,.334],[.087,.012,.158,.131,.328],[.295,.008,.189,.143,.389],[war?.56:.467,.046,.092,.038,war?.45:.302]],s)
        impeller(-.292,.238,.345,.098,s,true)
        impeller(.288,.183,.389,.096,s,true)
        if(!far)hose('team',[[-.371,.17,.441],[-.223,.168,.456],[.108,.113,.424],[.274,.131,.502]],.014,s)
      }
    }
    // Plough hardpoints, recoil braces and tail equipment follow each mission.
    switch(id){
      case 'riot':
      case 'colossus': {
        const reach=id==='riot'?.59:.549
        loft('steel',[[.233,.023,.115,.053,.229],[reach-.034,-.074,.118,.066,.262]],s)
        const section=(z:number,x:number):Point[]=>[[x-.037,-.109,z],[x,-.118,z],[x-.043,-.016,z],[x,.17,z],[x-.046,.157,z],[x-.089,-.017,z]]
        shell('armor',[section(0,reach),section(.251,reach-.041),section(.521,reach-.099)],s)
        for(let j=0;j<6;j++){
          const z=(j+.5)*.085,x=reach-z*.187
          loft(j===3?'team':'steel',[[x-.059,-.111,.038,.038,z],[x-.013,-.122,-.048,.037,z],[x+.012,-.127,-.106,.031,z]],s)
          if(!far)block('trim',x-.038,.069,z,.018,.018,.016,s)
        }
        break
      }
      case 'leviathan':
      case 'bastion':
      case 'lance': {
        const z=id==='leviathan'?.294:.214
        const x=id==='lance'?.302:.427
        loft('steel',[[.042,.052,.144,.046,.17],[.209,.007,.171,.09,z],[x,.034,.084,.063,z]],s)
        for(const k of [-1,1]){
          const u=z+k*.031
          disc('trim',.216,.139,u,.018,x-.219,far?6:12,s,true)
          disc('steel',.173,.139,u,.026,.119,far?6:12,s,true)
        }
        loft('armor',[[x-.072,.042,.161,.067,z],[x,.049,.175,.079,z],[x+.052,.023,.117,.043,z]],s)
        if(id==='leviathan') {
          cast('armor',[[-.54,.079,.126,.054,.123],[-.398,.074,.241,.112,.143],[-.178,.078,.179,.037,.221]],s)
          if(!far)grille(-.369,.232,.149,.073,.063,s)
        }
        break
      }
      case 'goliath':
      case 'juggernaut':
      case 'warden': {
        const w=id==='warden'?.07:.108
        for(let k=0;k<3;k++){
          const x=.127+k*.078,y=.23-k*.041
          loft(k===2&&id==='juggernaut'?'team':'armor',[[x,y-.092,y-.015,w*.85,.177],[x+.033,y-.106,y+.008,w,.17],[x+.117,y-.11,y-.048,w*.9,.148]],s,.35)
        }
        if(id==='goliath') {
          loft('armor',[[-.453,.038,.174,.062,.184],[-.338,.052,.254,.097,.23],[-.094,.093,.167,.067,.267]],s)
          if(!far)grille(-.34,.248,.231,.067,.092,s)
        }
        break
      }
      case 'siegeplat':
      case 'monolith':
      case 'citadel': {
        const citadel=id==='citadel'
        for(const end of [-1,1]){
          const x=end*(citadel?.327:.299)
          loft('steel',[[x-.098,.094,.145,.069,.232],[x,.046,.226,.11,.276],[x+.092,.112,.167,.073,.247]],s)
          if(citadel) {
            block('armor',x,.11,.262,.176,.14,.138,s,.24)
            grille(x,.25,.262,.124,.089,s)
          }else {
            socket(x,.22,.277,.086,s)
            if(!far)hose('trim',[[x,.208,.279],[x*.83,.204,.178],[x*.71,.202,.113]],.011,s)
          }
        }
        if(id==='monolith') {
          for(let j=0;j<7;j++){
            const a=(j+.5)*Math.PI/7
            const row=(angle:number):Point[]=>[[.239,.128],[.394,.092],[.429,.148],[.354,.214],[.257,.244],[.219,.212]].map(([r,y])=>[r*Math.cos(angle),y,r*Math.sin(angle)])
            shell(j===3?'team':'armor',[row(a-.204),row(a),row(a+.204)],s)
          }
        }
        break
      }
      case 'longarm':
      case 'scorpion':
      case 'striker':
        cast('armor',[[-.539,.029,.173,.058,.165],[-.428,.025,.256,.086,.176],[-.246,.031,.256,.083,.192],[-.129,.04,.158,.043,.123]],s)
        grille(-.333,.256,.184,.143,.086,s)
        if(id==='scorpion')jet(-.573,.106,.165,.061,s)
        break
      case 'broodmother':
      case 'carrier':
        for(let j=0;j<3;j++){
          const x=-.482+.099*j
          loft('armor',[[x,.079,.203,.094,.121],[x+.024,.078,.252,.112,.122],[x+.093,.084,.241,.103,.116]],s)
          if(!far)block('steel',x+.059,.24,.111,.026,.012,.087,s)
        }
        break
      case 'arachne':
      case 'arachnid':
        for(let j=0;j<3;j++){
          const x=.011+.087*j
          cast('armor',[[x,.091,.217,.073,.204],[x+.054,.063,.247,.094,.211],[x+.183,.074,.136,.043,.209-j*.037]],s)
        }
        break
    }
    if(customRoad)continue
    if(wheels||half||id==='carrier'||id==='dreadnought'){
      const w=wheels?.072:.094
      cast('steel',[[.143,.093,.226,w,.061],[.223,.097,.261,w*1.26,.073],[bow-.034,.059,h+.018,w*.51,.047]],s)
      cast('glass',[[.176,.172,.24,w,.061],[.232,.126,.271,w*1.1,.072],[bow-.057,.102,h+.046,w*.55,.043]],s)
    }else if(!round&&!spider){
      const x=bow*.61
      loft('steel',[[.164,.132,.214,.061,.041],[x,.097,h+.082,.057,.04],[bow-.022,.051,h+.017,.038,.035]],s)
      if(s===1)block('glass',x,h+.064,.046,.026,.024,.084,s,.22)
    }
    if(!far&&trucks.length>0&&!round) {
      const x=aft*.731
      block('steel',x,.141,.069,.136,.052,.112,s,.21)
      grille(x,.193,.069,.116,.094,s)
    }
  }
}
