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
        // Two broad hinged dielectric covers over the field windings.
        arc('steel',0,0,[[.283,.225],[.536,.056],[.535,.096],[.472,.166],[.317,.252],[.284,.252]],a+.046,b-.046,n)
        if(!far)for(const f of [a+.083,b-.083]){
          for(const [r,h] of [[.318,.246],[.465,.16]])disc('steel',r*Math.cos(f),h,r*Math.sin(f),.012,.015,8,s)
        }
        arc('team',0,0,[[.302,.211],[.541,.063],[.54,.101],[.478,.171],[.36,.238],[.302,.261]],a+.147,b-.147,n)
      }else if(i===2||i===3){
        // Conductors are visible through the break in the skirt.
        arc('steel',0,0,[[.278,.208],[.514,.078],[.53,.128],[.454,.199],[.316,.255],[.281,.247]],a+.031,b-.031,n)
        arc('recess',0,0,[[.337,.213],[.504,.126],[.503,.157],[.45,.206],[.337,.254]],a+.069,b-.069,n)
        if(!far)for(const [r,h] of [[.376,.245],[.419,.227],[.465,.199]]){
          arc(r===.419?'brass':'steel',0,0,[[r-.011,h-.019],[r+.011,h-.019],[r+.011,h],[r,h+.009],[r-.011,h+.006]],a+.062,b-.062,n)
        }
        for(const t of [a+.048,b-.096]){
          arc('armor',0,0,[[.277,.223],[.53,.092],[.529,.141],[.45,.221],[.32,.272],[.277,.266]],t,t+.048,1)
        }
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
    // Forward ranging optics and aft thrust ports break the radial symmetry.
    loft('steel',[[.366,.03,.193,.069,.096],[.469,.015,.158,.083,.098],[.526,.023,.115,.052,.089]],s)
    loft('armor',[[.357,.138,.226,.047,.077],[.469,.114,.171,.084,.091],[.536,.099,.121,.052,.089]],s)
    disc('recess',.519,.071,.089,.032,.014,12,s,true)
    disc('glass',.533,.071,.089,.021,.004,12,s,true)
    jet(-.536,.053,.108,.059,s)
    return
  }

  function duct(x:number,y:number){
    const z=.353,n=far?10:24
    disc('steel',x,-.125,z,.113,y+.125,n,s)
    if(!far)arc('armor',x,z,[[.109,-.104],[.12,-.091],[.137,.016],[.102,.034]],0,2*Math.PI,n)
    disc('recess',x,y-.002,z,.1,.006,n,s)
    disc('steel',x,y,z,.033,.024,n,s)
    // Armoured, segmented intake guards recessed around the fan blades.
    for(let k=0;k<3;k++){
      const a=k*2*Math.PI/3
      arc('armor',x,z,[[.105,y-.052],[.131,y-.057],[.132,y-.009],[.122,y+.018],[.108,y+.022],[.104,y+.013]],a+.033,a+2.055,far?3:8)
    }
    if(far)return
    arc('trim',x,z,[[.099,y],[.107,y],[.104,y+.009],[.099,y+.009]],0,2*Math.PI,n)
    for(let i=0;i<13;i++){
      const a=i*2*Math.PI/13
      function blade(r:number,t:number):Point[]{
        return [[-.009,.006],[.009,.009],[.009,.014],[-.009,.009]].map(([w,h])=>[x+r*Math.cos(t)-w*Math.sin(t),y+h,z+r*Math.sin(t)+w*Math.cos(t)])
      }
      shell('steel',[blade(.096,a),blade(.031,a+.41)],s)
    }
    disc('recess',x,y+.023,z,.022,.008,12,s)
    disc('steel',x,y+.03,z,.014,.006,6,s)
    for(const u of [-1,1]){
      const p=x+u*.051
      block('steel',p,y+.016,z,.009,.013,.212,s,.16)
      for(const v of [-1,1])block('steel',p,y+.005,z+v*.099,.021,.029,.024,s,.26)
    }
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
    // Armoured reload trunk and an inspection window onto the ammunition.
    loft('steel',[[-.132,.089,.168,.052,.398],[-.104,.053,.239,.065,.377],[.075,.054,.239,.068,.375],[.135,.053,.147,.049,.382]],s)
    loft('armor',[[-.141,.221,.314,.04,.307],[-.081,.234,.359,.073,.326],[.052,.224,.354,.071,.326],[.109,.173,.29,.054,.336]],s)
    grille(-.024,.36,.312,.103,.07,s)
    if(!far){
      for(let j=0;j<5;j++){
        const x=-.092+j*.039
        disc('steel',x,.141,.422,.018,.1,10,s)
        disc('brass',x,.16,.422,.019,.012,10,s)
        shell('steel',[[.24,.018],[.276,.009],[.288,.003]].map(([y,r])=>Array.from({length:8},(_,i):Point=>[x+r*Math.sin(i*Math.PI/4),y,.422+r*Math.cos(i*Math.PI/4)])),s)
      }
      for(const h of [.15,.245])block('steel',-.014,h,.447,.206,.012,.014,s)
      for(const x of [-.114,.087])block('armor',x,.131,.42,.023,.15,.079,s,.18)
    }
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
    // Shielded conduits from the stern generators to the cannon cradle.
    loft('steel',[[-.155,.036,.201,.049,.389],[-.095,.007,.217,.069,.394],[.088,.004,.194,.062,.404],[.167,.029,.137,.037,.418]],s)
    if(!far)for(const z of [.37,.423]){
      disc('steel',-.149,.209,z,.026,.293,12,s,true)
      for(const x of [-.117,-.065,.034,.093])disc('brass',x,.209,z,.028,.013,12,s,true)
    }
    for(const x of [-.126,.075]){
      loft('armor',[[x,.126,.238,.077,.393],[x+.023,.134,.254,.089,.391],[x+.048,.128,.248,.078,.392]],s)
    }
    loft('armor',[[-.459,.085,.196,.043,.224],[-.374,.11,.264,.068,.196],[-.238,.082,.264,.055,.185],[-.128,.089,.225,.038,.2]],s)
    grille(-.309,.264,.19,.105,.064,s)
    loft('armor',[[.314,.084,.192,.051,.302],[.405,.062,.166,.079,.315],[.553,.023,.089,.044,.346]],s)
    disc('recess',.547,.059,.346,.031,.012,12,s,true)
    disc('glass',.558,.059,.346,.023,.007,12,s,true)
    jet(-.524,.089,.316,.074,s)
    duct(-.251,.251)
    duct(.251,.197)
  }
}
