import type {Frame,Point,Surface} from './hulls.ts'
import {walkers} from './walkers.ts'

interface Foundry {
  shell:(metal:Surface,rings:Point[][],side?:number)=>void
  loft:(metal:Surface,ribs:Frame[],side?:number,bevel?:number)=>void
  block:(metal:Surface,x:number,y:number,z:number,l:number,h:number,w:number,side?:number,b?:number)=>void
  disc:(metal:Surface,x:number,y:number,z:number,r:number,h:number,n?:number,side?:number,axial?:boolean)=>void
  grille:(x:number,y:number,z:number,l:number,w:number,side:number)=>void
  jet:(x:number,y:number,z:number,r:number,side:number)=>void
}

// Transverse ribs describe the inner lip and outer knuckle separately. The
// armour rolls over the top then steps inwards underneath the longitudinal rail.
type Rib=[x:number,belly:number,crown:number,inner:number,outer:number]
type Form=[tail:number,bow:number,beam:number,chin:number,sill:number,deck:number]
const forms:Record<string,Form>={
  striker:[-.475,.461,.295,.126,.016,.215],
  crab:[-.348,.349,.355,.191,.008,.189],
  scorpion:[-.516,.449,.246,.083,.011,.237],
  arachnid:[-.458,.326,.272,.092,.031,.222],
  broodmother:[-.548,.398,.341,.174,.013,.233],
  arachne:[-.431,.501,.288,.121,.034,.242],
  hunter:[-.241,.344,.294,.079,-.043,.233],
  mantis:[-.294,.224,.333,.072,-.036,.182],
  raider:[-.283,.315,.304,.104,-.021,.217],
  strider:[-.294,.306,.361,.122,-.063,.231],
  warlord:[-.326,.357,.451,.161,-.098,.249],
  titan:[-.381,.368,.477,.153,-.107,.251],
}

export function buildWalkerHull(id:string,spider:boolean,system:string,far:boolean,tool:Foundry) {
  const {shell,loft,disc,block,grille,jet}=tool
  const [tail,bow,w,chin,base,deck]=forms[id]??(spider?forms.striker:forms.strider)
  const titan=id==='titan', siege=id==='warlord'||titan
  const claw=id==='crab', blade=id==='mantis', moth=id==='broodmother'
  const outrider=id==='arachnid',scope=id==='hunter'
  const beam=/plasma|rail|laser|storm|tesla/.test(system)
  const shoulder=spider?w*.91:w
  function plate(tag:Surface,s:number,rows:Rib[]){
    shell(tag,rows.map(([x,y,t,l,h]):Point[]=>{
      const f=Math.min((t-y)*.215,(h-l)*.23,.022)
      if(far)return [[x,y,l],[x,t,l],[x,t-f,h],[x,y,h]]
      return [[x,y,l+f],[x,y+f,l],[x,t-f,l],[x,t,l+f],[x,t,h-f*1.8],
        [x,t-f*.38,h-f],[x,t-f*1.46,h],[x,y+f*1.26,h],[x,y,h-f*1.32]]
    }),s)
  }
  function ram(s:number,a:Point,b:Point,r:number){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const l=Math.hypot(x,y,z),m=Math.hypot(x,z)
    const ring=(u:number,k:number)=>Array.from({length:far?6:10},(_,i):Point=>{
      const ang=i*2*Math.PI/(far?6:10),v=k*r*Math.cos(ang),p=k*r*Math.sin(ang)
      return [a[0]+u*x-v*x*y/(m*l)-p*z/m,a[1]+u*y+v*m/l,a[2]+u*z-v*z*y/(m*l)+p*x/m]
    })
    shell('steel',[ring(0,1.07),ring(.41,1.07),ring(.48,.95)],s)
    shell('trim',[ring(.47,.675),ring(1,.675)],s)
    if(!far)for(const u of [.09,.425,.876])shell('recess',[ring(u,1.13),ring(u+.042,1.13)],s)
  }
  function eye(x:number,y:number,z:number,r:number,s:number){
    disc('steel',x-.017,y,z,r,.029,far?8:16,s,true)
    disc('recess',x+.011,y,z,r*.83,.006,far?8:16,s,true)
    disc('glass',x+.016,y,z,r*.673,.005,far?8:16,s,true)
    if(!far)disc('light',x+.021,y+.19*r,z-.18*r,r*.106,.002,7,s,true)
  }
  function magazine(x:number,z:number,len:number,s:number,rounds:number) {
    const y=.052, top=.195
    block('recess',x,y,z-.029,len,top-y,.063,s,.16)
    for(const f of [-1,1]){
      block('armor',x+f*len*.5,y-.009,z,.019,top-y+.031,.119,s,.14)
      block('steel',x,f===1?top:y-.011,z,len,.016,.107,s,.2)
    }
    if(far)return
    const r=Math.min((len-.027)/rounds*.443,.022)
    for(let j=0;j<rounds;j++) {
      const u=x+(j-(rounds-1)*.5)*(len-.026)/rounds
      disc('steel',u,y+.004,z+.024,r,.086,10,s)
      disc(beam?'trim':'brass',u,y+.016,z+.024,r*1.036,.011,10,s)
      const loop=(v:number,k:number)=>Array.from({length:10},(_,i):Point=>[u+k*r*Math.sin(i*.62832),v,z+.024+k*r*Math.cos(i*.62832)])
      shell(beam?'steel':'trim',[loop(y+.09,1),loop(y+.099,.953),loop(top-.005,beam?.798:.225)],s)
    }
    block('steel',x,.147,z+.051,len,.009,.011,s)
    for(const f of [-1,1])for(const u of [.064,.185]){
      const a=x+f*len*.5
      shell('trim',[.056,.063].map(d=>Array.from({length:6},(_,i):Point=>[a+.005*Math.cos(i*Math.PI/3),u+.005*Math.sin(i*Math.PI/3),z+d])),s)
    }
  }
  // Undercarriage, recessed neck, and independent gun bearing.
  loft('recess',[[tail+.014,.033,.131,w*.36],[tail*.464,base-.026,.153,w*.675],[.071,base-.037,.151,w*.59],[bow*.78,base+.021,.126,chin*1.26],[bow,.063,.117,chin*.72]],1,.36)
  loft('steel',[[tail,.067,deck-.047,w*.366],[tail*.611,.041,deck,w*.497],[-.108,.018,.234,.158],[.083,.028,.239,.15],[bow-.051,.087,.153,chin*.89]],1,.29)
  if(system){
    const x=system==='missile'?-.058:beam?-.021:0
    disc('armor',x,.17,0,.182,.067,far?12:32)
    disc('recess',x,.236,0,.166,.016,far?12:32)
    disc('steel',x,.251,0,.159,.015,far?12:32)
    if(!far)for(let j=0;j<20;j++){
      const a=j*Math.PI*.1
      disc('trim',x+.173*Math.cos(a),.236,.173*Math.sin(a),.004,.005,6)
    }
  }
  const brow=blade?.161:claw?.151:siege?.209:.183
  // Optical cassette is inset below the leading lip with its own lower guard.
  loft('recess',[[bow-.136,.061,brow,.102],[bow,.079,brow-.009,chin*.98]])
  loft('armor',[[bow-.149,brow-.027,brow+.034,.122],[bow-.025,brow-.012,brow+.019,chin*1.157],[bow+.024,brow-.008,brow+.01,chin*.961]])
  loft('steel',[[bow-.117,base+.027,.108,chin*1.327],[bow+.004,.055,.087,chin],[bow+.024,.067,.081,chin*.861]])
  eye(bow,(brow+.075)*.5,chin*.29,Math.min(.042,chin*.351),1)
  eye(bow,(brow+.075)*.5,chin*.37,Math.min(.029,chin*.277),-1)
  for(const s of [-1,1]){
    const p=shoulder
    const end=bow-.007
    const k=blade?.034:spider?.136:bow*.28
    // Curved in plan, stepped in section. The colour panel replaces one
    // whole piece of armour, including the bevel at its return edge.
    plate('steel',s,[[tail,.07,deck-.074,.038,w*.458],[tail*.715,base+.027,deck-.016,.047,w*.749],
      [-.122,base,.213,.063,w*.923],[.076,base,.207,.071,w*.904],[bow*.697,.048,.157,chin*.761,w*.65],[end,.08,.143,chin*.673,chin*1.374]])
    plate('armor',s,[[tail-.013,.099,deck-.047,.056,p*.581],[tail*.886,.069,deck+.004,.086,p*.71],
      [tail*.488,.074,deck+.017,.121,p*.889],[tail*.297,.066,deck+.012,.137,p*.97]])
    plate(s===1?'team':'armor',s,[[tail*.297+.003,.067,deck+.012,.137,p*.97],
      [tail*.124,.053,deck+.01,.143,p],[.009,.049,deck-.002,.151,p]])
    plate('armor',s,[[.012,.049,deck-.002,.151,p],[k,.051,deck-.028,.144,p*.934],
      [bow*.622,.065,.17,chin*.864,p*.78],[bow*.801,.078,.162,chin*.86,p*.645],[end,.104,brow+.002,chin*.835,chin*1.349]])
    plate('armor',s,[[tail*.751,base+.058,.099,.096,p*.741],[tail*.451,base-.014,.121,.122,p*.957],
      [-.054,base+.011,.102,.129,p*.98],[.091,base-.013,.078,.117,p*.908],[bow*.711,.035,.102,.067,p*.637]])
    if(!far){
      ram(s,[tail*.671,.088,p*.859],[.093,.048,p*.903],.012)
      ram(s,[.061,.159,.131],[bow-.04,.121,chin*1.271],.019)
      for(let i=0;i<5;i++){
        const x=tail*.636+.018*i
        block('recess',x,deck-.003,.131,.011,.016,.045,s)
      }
      for(const f of [.35,.62,.82])disc('steel',tail*f*.269,deck+.007,p*.882,.004,.007,6,s)
    }
    if(spider){
      const mounts=walkers[id]?.stations??walkers.striker.stations
      for(const [j,[x,z,, ,,,width]] of mounts.entries()){
        const u=z*.76,r=width*.717
        const edge=j===0||j===mounts.length-1
        const y=edge?.175:.14
        plate('armor',s,[[x-r,.047,.121,u*.421,u],[x-r*.616,.012,y,u*.48,u+r*.769],
          [x+r*.298,.015,y+.007,u*.516,u+r*.939],[x+r,.04,.119,u*.542,u+.025]])
        if(!far) {
          ram(s,[x-.036,.136,u*.676],[x+.044,.112,u+r*.937],.012)
          disc('steel',x,y-.004,u,r*.4,.016,12,s)
          disc('recess',x,y+.011,u,r*.283,.006,12,s)
          disc('trim',x,y+.017,u,r*.144,.005,6,s)
        }
      }
    }else{
      // Biped shoulder sockets are tied into the spine by twin inclined struts.
      const span=p+(siege?.087:.05)
      plate('steel',s,[[-.151,.047,.128,.109,p*.841],[-.092,base,.179,.126,span],[.043,base,.172,.128,span],[.136,.053,.146,.114,p*.773]])
      ram(s,[-.154,.167,p*.587],[.079,.079,span],.028)
      ram(s,[-.128,.081,p*.575],[.109,.035,span-.034],.019)
      const y=base+.076
      const loop=(u:number,r:number)=>Array.from({length:far?8:18},(_,i):Point=>[-.032+r*Math.cos(i*Math.PI*2/(far?8:18)),y+r*Math.sin(i*Math.PI*2/(far?8:18)),u])
      shell('recess',[loop(span-.078,.081),loop(span+.006,.081)],s)
      shell('steel',[loop(span+.004,.068),loop(span+.013,.068)],s)
      if(!far){
        shell('trim',[loop(span+.012,.048),loop(span+.017,.048)],s)
        shell('recess',[loop(span+.016,.04),loop(span+.02,.04)],s)
        shell('steel',[loop(span+.019,.031),loop(span+.024,.031)],s)
      }
    }
    switch(id) {
      case 'raider':
        plate('armor',s,[[-.372,.119,.188,.214,.31],[-.286,.079,.22,.187,.362],[-.144,.054,.234,.157,.339],[.06,.078,.173,.221,.301]])
        jet(-.405,.148,.263,.056,s)
        grille(-.209,.227,.244,.106,.069,s)
        break
      case 'mantis':
        plate('armor',s,[[-.398,.014,.064,.418,.474],[-.231,.032,.157,.312,.48],[-.102,.026,.199,.184,.449],[.063,.058,.127,.194,.339]])
        plate('steel',s,[[-.351,.029,.056,.376,.428],[-.204,.008,.113,.213,.356],[-.067,.019,.089,.13,.301]])
        ram(s,[-.291,.078,.363],[.043,.082,.228],.022)
        break
      case 'hunter':
        if(s===1){
          plate('armor',s,[[-.183,.098,.159,.189,.324],[-.101,.055,.189,.221,.438],[.11,.059,.192,.239,.451],[.216,.079,.178,.269,.401]])
          eye(.216,.13,.341,.049,s)
          if(!far)grille(.026,.19,.354,.081,.064,s)
        }else magazine(-.141,.291,.17,s,4)
        break
      case 'strider':
        plate('armor',s,[[-.204,.03,.16,.204,.347],[-.076,-.072,.234,.262,.429],[.057,-.118,.203,.302,.479],[.179,-.083,.121,.294,.421],[.212,.021,.081,.276,.37]])
        plate('steel',s,[[-.068,-.064,.096,.345,.412],[.07,-.16,.101,.361,.484],[.149,-.114,.045,.36,.464]])
        ram(s,[-.083,.086,.413],[.097,.002,.465],.026)
        break
      case 'warlord':
      case 'titan': {
        const f=titan?.588:.51
        magazine(-.191,f-.049,.259,s,titan?6:5)
        plate('armor',s,[[-.121,.194,.239,.236,f-.053],[-.033,.144,.256,.214,f+.005],[.115,.089,.218,.251,f],[.224,.052,.146,.237,f-.066]])
        plate('armor',s,[[.031,-.071,.108,.263,f-.039],[.113,-.132,.147,.283,f+.017],[.231,-.098,.092,.234,f-.038],[.312,-.038,.037,.203,f-.115]])
        if(!far){
          ram(s,[.019,.124,f-.009],[.228,-.074,f-.057],.026)
          for(let j=0;j<5;j++)block('recess',-.028+j*.022,.14,f-.004,.012,.059,.012,s)
        }
        if(titan){
          plate('armor',s,[[-.427,.023,.128,.137,.276],[-.363,.039,.224,.151,.372],[-.259,.079,.239,.201,.417],[-.166,.119,.208,.18,.391]])
          grille(-.311,.23,.286,.076,.089,s)
          jet(-.457,.095,.214,.049,s)
        }
        break
      }
      case 'striker':
        magazine(-.306,.26,.209,s,5)
        plate('armor',s,[[.037,.092,.174,.164,.275],[.144,.081,.203,.147,.337],[.324,.073,.164,.126,.289],[.46,.106,.145,.087,.177]])
        break
      case 'crab':
        plate('armor',s,[[.009,.019,.11,.164,.264],[.141,.01,.184,.212,.392],[.274,.023,.181,.184,.407],[.389,.036,.139,.163,.363],[.457,.065,.093,.163,.221]])
        ram(s,[.154,.133,.338],[.369,.075,.352],.028)
        break
      case 'arachnid':
        plate('armor',s,[[-.502,.091,.138,.037,.116],[-.407,.072,.219,.041,.213],[-.267,.066,.247,.078,.247],[-.101,.089,.195,.131,.222]])
        grille(-.297,.238,.166,.077,.081,s)
        jet(-.53,.117,.086,.04,s)
        break
      case 'broodmother':
        magazine(-.399,.305,.248,s,6)
        for(let i=0;i<3;i++){
          const x=-.478+i*.099
          plate('armor',s,[[x,.111,.201,.038,.212],[x+.018,.103,.259,.054,.281],[x+.096,.124,.235,.059,.294]])
          if(!far)block('steel',x+.04,.244,.143,.018,.016,.128,s)
        }
        break
      case 'scorpion':
      case 'arachne':
        plate('armor',s,[[tail-.028,.096,.167,.076,.172],[tail+.076,.072,.238,.079,.236],[-.183,.091,.236,.117,.269],[-.09,.128,.184,.154,.257]])
        grille(tail+.143,.238,.151,.106,.079,s)
        plate('steel',s,[[.041,.056,.144,.123,.231],[.214,.036,.128,.103,.211],[bow-.023,.069,.129,.077,.172]])
        for(const d of [-1,1])ram(s,[.056,.157,.167+d*.024],[bow-.082,.139,.121+d*.023],.017)
        break
    }
  }
}
