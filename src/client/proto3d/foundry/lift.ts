import type { Tooling } from './platforms.ts'
import type { Point, Surface } from './hulls.ts'

// One half of the lift system. Duct axes coincide with the four nozzles
// on the undercarriage, even when the nose and tail rake inwards.
export function lift(id:string,s:number,far:boolean,tools:Tooling) {
  const {loft,shell,disc,block,grille,jet}=tools
  type Section = [number,number][]
  function arc(tag:Surface,x:number,z:number,profile:Section,a:number,b:number,count:number) {
    shell(tag,Array.from({length:count+1},(_,i)=>{
      const t=a+(b-a)*i/count
      return profile.map(([r,y]):Point=>[x+r*Math.cos(t),y,z+r*Math.sin(t)])
    }),s)
  }

  if(id==='saucer'){
    // The open annulus exhausts outboard between a split upper cowling
    // and a much smaller lower lip. The guide vanes also support the lip.
    arc('steel',0,0,[[.224,-.095],[.41,-.095],[.453,-.044],[.453,.095],[.224,.104]],0,Math.PI,far?12:32)
    arc('armor',0,0,[[.391,-.096],[.454,-.096],[.493,-.063],[.498,-.046],[.418,-.046]],0,Math.PI,far?12:32)
    arc('team',0,0,[[.442,-.027],[.457,-.027],[.457,.018],[.442,.018]],0,Math.PI,far?12:32)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/6,b=a+Math.PI/6,n=far?2:6
      arc('armor',0,0,[[.239,.064],[.516,.047],[.522,.081],[.477,.142],[.393,.204],[.282,.249],[.239,.206]],a+.012,b-.012,n)
      if(i===1||i===4){
        arc('team',0,0,[[.317,.212],[.518,.045],[.524,.083],[.479,.144],[.395,.206],[.317,.238]],a+.084,b-.084,n)
      }else{
        arc('recess',0,0,[[.343,.196],[.417,.16],[.417,.193],[.343,.231]],a+.095,b-.095,n)
        if(!far)for(let j=0;j<5;j++){
          const f=a+.112+j*.064
          arc('trim',0,0,[[.346,.216],[.417,.178],[.417,.198],[.346,.234]],f,f+.013,1)
        }
      }
      if(!far)for(let j=0;j<4;j++){
        const f=a+j*Math.PI/24
        arc('steel',0,0,[[.441,-.057],[.488,-.055],[.51,.055],[.443,.068]],f,f+.026,1)
      }
    }
    return
  }

  function duct(x:number,y:number){
    const z=.353,n=far?10:24
    disc('steel',x,-.125,z,.113,y+.125,n,s)
    if(!far)arc('armor',x,z,[[.109,-.104],[.12,-.091],[.137,.016],[.102,.034]],0,2*Math.PI,n)
    disc('recess',x,y-.002,z,.1,.006,n,s)
    disc('team',x,y,z,.033,.018,n,s)
    if(far)return
    arc('trim',x,z,[[.099,y],[.107,y],[.104,y+.009],[.099,y+.009]],0,2*Math.PI,n)
    for(let i=0;i<13;i++){
      const a=i*2*Math.PI/13
      function blade(r:number,t:number):Point[]{
        return [[-.009,.006],[.009,.009],[.009,.014],[-.009,.009]].map(([w,h])=>[x+r*Math.cos(t)-w*Math.sin(t),y+h,z+r*Math.sin(t)+w*Math.cos(t)])
      }
      shell('steel',[blade(.096,a),blade(.031,a+.41)],s)
    }
    disc('trim',x,y+.016,z,.019,.006,12,s)
  }

  if(id==='carrier'){
    // Deep feed trunks flank the turret race. Three separate blast doors
    // per side follow the crown of the magazines.
    loft('steel',[[-.528,.008,.187,.146,.18],[-.326,-.049,.241,.183,.215],[.117,-.048,.208,.161,.263],[.404,.013,.117,.096,.244]],s)
    loft('armor',[[-.506,.051,.23,.09,.194],[-.37,.037,.327,.091,.215],[-.189,.014,.369,.089,.238],[.078,.023,.343,.109,.265],[.209,.049,.188,.071,.224]],s,.29)
    loft('recess',[[-.485,.184,.243,.069,.173],[-.33,.191,.259,.078,.161],[-.229,.161,.253,.089,.141]],s)
    for(let j=0;j<3;j++){
      const x=-.475+j*.085
      loft('armor',[[x,.179,.287,.074,.145],[x+.013,.184,.313,.076,.145],[x+.078,.186,.309,.076,.145]],s,.19)
      if(!far)block('steel',x+.046,.309,.113,.031,.008,.034,s)
    }
    loft('armor',[[-.417,.014,.149,.075,.369],[-.337,-.044,.205,.142,.354],[-.167,-.063,.205,.154,.349],[-.084,-.039,.157,.103,.382],[.098,-.036,.143,.093,.382],[.166,-.061,.18,.139,.362],[.319,-.053,.18,.141,.358],[.453,.027,.112,.062,.311]],s,.32)
    loft('team',[[-.184,.091,.189,.029,.468],[-.083,.076,.153,.036,.445],[.098,.069,.138,.036,.444],[.171,.087,.168,.032,.469]],s)
    grille(-.024,.354,.271,.112,.064,s)
    jet(-.454,.099,.363,.067,s)
    duct(-.251,.218)
    duct(.251,.193)
  }else{
    // Swept spars join the recoil cradle to the nacelles, leaving an
    // open slot alongside the canopy and an uninterrupted forward chine.
    loft('steel',[[-.39,.021,.165,.131,.204],[-.222,-.062,.19,.163,.236],[.012,-.042,.161,.134,.225],[.223,-.049,.121,.138,.226],[.32,.007,.103,.092,.243]],s)
    loft('armor',[[-.488,.031,.153,.07,.314],[-.361,-.049,.237,.143,.331],[-.175,-.062,.237,.154,.332],[-.013,-.034,.181,.114,.341],[.162,-.057,.183,.14,.36],[.31,-.059,.183,.134,.363],[.453,-.004,.131,.082,.392],[.588,.041,.091,.021,.433]],s,.32)
    loft('armor',[[-.412,.123,.206,.052,.204],[-.237,.12,.264,.068,.198],[-.097,.087,.246,.082,.239],[.106,.031,.183,.058,.275],[.171,.008,.167,.041,.237]],s)
    loft('team',[[.318,.087,.182,.027,.444],[.451,.046,.133,.029,.43],[.588,.048,.092,.019,.434]],s)
    loft('steel',[[.337,-.024,.062,.04,.334],[.444,-.012,.08,.045,.37],[.566,.022,.061,.018,.415]],s)
    grille(.009,.185,.369,.134,.096,s)
    jet(-.524,.089,.316,.074,s)
    duct(-.251,.251)
    duct(.251,.197)
  }
}
