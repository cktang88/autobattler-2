import type {Frame} from './hulls.ts'
import type {AirframeTools} from './aviation.ts'
import {flightHinge} from './aircraftSkin.ts'
import {rotaryTools} from './rotaryTools.ts'
import {scoutFan} from './rotorHeads.ts'

// A binocular survey head travels inside the armored roll cage under the
// nose. Keep the gun turntable on the next bulkhead aft. The ducts are
// carried out in the clear on a fork and a lower torque arm per side.
export function scoutDrone(tools:AirframeTools,far:boolean){
  const {loft,disc,grille,block}=tools
  const {pod,shaft,jacket,lens}=rotaryTools(tools,far)
  const spine:Frame[]=[
    [-.341,.108,.159,.042],[-.254,.074,.209,.071],[-.114,.031,.244,.104],
    [.011,.004,.261,.111],[.161,-.009,.252,.118],[.236,.023,.228,.116],
    [.32,.09,.196,.09],[.374,.122,.158,.059]]
  pod('steel',spine)
  // Flush battery cassettes on the spine and a rolled, sloping brow.
  // Maintain a narrow shadow gap at the break between service panels.
  const crown:Frame[]=[
    [-.3,.14,.201,.048],[-.195,.152,.241,.078],[-.111,.156,.263,.092],
    [.005,.158,.281,.105],[.15,.145,.271,.114],[.226,.137,.251,.118],
    [.308,.131,.214,.103],[.366,.125,.18,.087],[.387,.13,.159,.071]]
  pod('steel',crown,1,.66,far?12:32)
  jacket('team',crown.slice(2),-.048,.048,1,.0025,.66)
  // Extend the visor beyond the lenses. Its swept return lip shields
  // the aperture from rotor spray without obscuring the downward sight.
  const visor:Frame[]=[[.267,.141,.218,.106],[.339,.128,.192,.101],
    [.389,.121,.155,.083],[.414,.118,.132,.068]]
  pod('armor',visor,1,.64,far?8:18)
  jacket('team',visor.slice(1),-.041,.041,1,.002,.64)
  if(!far){
    pod('recess',[[.347,.118,.138,.086],[.399,.109,.133,.073],[.414,.11,.121,.064]],1,.63,14)
    for(const i of [2,4,6]){
      const [x,y,t,w]=crown[i]
      for(const hand of [-1,1])
        jacket('recess',[[x-.0011,y,t,w],crown[i],[x+.0011,y,t,w]],.052,1.33,hand,.002,.66)
    }
    loft('steel',[[-.258,.198,.218,.035],[-.199,.218,.25,.048],[-.143,.24,.262,.048],
      [-.089,.255,.26,.038]])
    grille(-.153,.261,0,.052,.052,1)
    // Flush data-link blade and shielded aft cooling fan.
    pod('steel',[[-.371,.114,.159,.041],[-.321,.109,.182,.048],[-.236,.141,.204,.041]])
    disc('recess',-.374,.137,0,.023,.012,20,1,true)
    for(let i=-2;i<=2;i++)block('steel',-.375,.134+i*.008,0,.004,.003,.036)
    loft('armor',[[-.304,.173,.252,.004],[-.273,.18,.25,.005],[-.234,.186,.207,.009]])
  }
  // Sweep the optical bench up into the brow. The outside corner of a
  // loaded rocket cell passes directly below the lower camera on slew.
  pod('steel',[[.237,.025,.153,.061],[.269,.016,.158,.076],[.318,.016,.137,.082],
    [.361,.031,.13,.074],[.383,.043,.114,.055]],1,.89)
  pod('recess',[[.364,.031,.13,.058],[.383,.041,.119,.061],[.391,.044,.111,.051]])
  lens(.393,.08,-.016,.029,1,true)
  if(!far){
    lens(.392,.091,.031,.012)
    lens(.393,.058,.026,.014)
  }
  for(const s of [-1,1]){
    // Cheeks enclose the optical bench, but its transverse pivot pins
    // remain accessible through the fairings.
    const side:Frame[]=[
      [.044,.041,.172,.023,.096],[.164,.021,.209,.026,.109],
      [.257,.019,.188,.032,.117],[.331,.027,.151,.026,.101],[.368,.084,.141,.014,.089]]
    pod('armor',side,s,.65,far?6:14)
    if(!far){
      // A screened ram-air mouth opens ahead of the front fork. Its
      // cheek and lower lip are separate castings around the guide vanes.
      const ram:Frame[]=[[.141,.082,.171,.014,.122],[.207,.068,.181,.024,.131],
        [.262,.068,.169,.019,.137],[.29,.081,.152,.009,.137]]
      pod('steel',ram,s,.5,12)
      pod('recess',[[.166,.092,.159,.006,.141],[.205,.081,.164,.017,.14],
        [.262,.078,.151,.014,.144],[.281,.091,.144,.007,.141]],s,.52,12)
      for(let i=0;i<5;i++){
        const x=.184+i*.018
        loft('steel',[[x,.085,.094,.005,.155],[x+.016,.082,.156,.005,.155],
          [x+.021,.144,.157,.005,.155]],s,.2)
      }
      loft('armor',[[.117,.149,.168,.014,.13],[.19,.164,.196,.024,.135],
        [.246,.153,.185,.022,.141],[.309,.119,.155,.015,.127],[.349,.115,.143,.012,.112]],s,.26)
      loft('armor',[[.146,.061,.082,.009,.131],[.224,.051,.081,.016,.142],
        [.268,.057,.078,.015,.142],[.292,.069,.096,.009,.13]],s,.28)
      block('steel',.194,.176,.16,.031,.008,.003,s)
      block('light',.199,.177,.162,.014,.004,.002,s)

      shaft('steel',[.312,.061,.062],[.312,.061,.138],.029,s,20)
      shaft('trim',[.312,.061,.138],[.312,.061,.142],.02,s,20)
      shaft('recess',[.312,.061,.142],[.312,.061,.144],.015,s,16)
      shaft('steel',[.312,.061,.144],[.312,.061,.147],.01,s,6)
      // Segmented fairings return the hot air to the slipstream. The
      // dorsal cassette follows the shell and carries four cam locks.
      const cover:Frame[]=[[-.074,.176,.27,.096],[.005,.158,.281,.105],[.116,.145,.274,.113]]
      jacket('recess',cover,.174,.688,s,.004,.66)
      jacket('armor',cover,.211,.649,s,.006,.66)
      for(const [u,y,z] of [[-.068,.258,.08],[.079,.262,.093]]){
        shaft('recess',[u,y,z],[u+.032,y+.002,z],.006,s)
        shaft('steel',[u-.003,y,z],[u+.035,y+.002,z],.004,s)
        shaft('trim',[u+.009,y+.001,z],[u+.021,y+.001,z],.005,s)
        block('steel',u+.015,y-.001,z-.006,.009,.004,.016,s)
      }
      jacket('armor',crown.slice(1,3),.28,1.18,s,.004,.66)
      for(const [x,y,z] of [[-.061,.273,.038],[.101,.278,.045],[-.061,.264,.073],[.101,.268,.078]])
        disc('steel',x,y-.006,z,.003,.008,8,s)
      const mouth:Frame[]=[[.01,.157,.281,.105],[.044,.159,.279,.108],[.122,.152,.273,.112]]
      jacket('steel',mouth,.819,1.379,s,.011,.66)
      jacket('recess',mouth,.87,1.285,s,.013,.66)
      for(let i=0;i<5;i++){
        const x=.023+i*.017,z=.106+x*.07,y=.271-x*.08
        shaft('steel',[x,y-.009,z-.002],[x+.013,y-.024,z+.013],.0042,s,6)
      }
      jacket('steel',crown.slice(5,7),.998,1.064,s,.003,.66)
      const brow:Frame[]=[[.255,.132,.239,.115],[.308,.131,.214,.103],[.356,.125,.186,.09]]
      jacket('recess',brow,.234,.295,s,.004,.66)
      jacket('armor',brow,.32,.802,s,.006,.66)
      shaft('steel',[.268,.176,.137],[.297,.159,.123],.006,s)
      shaft('trim',[.274,.173,.135],[.283,.168,.131],.007,s)
      for(const u of [-1,1]){
        shaft('trim',[.312+.012*u,.061,.139],[.312+.012*u,.061,.145],.0024,s,8)
        block('steel',.344+u*.022,.134-u*.014,.105-u*.007,.009,.018,.017,s,.16)
      }
      shaft('steel',[.323,.181,.093],[.37,.157,.07],.009,s,12)
      shaft('glass',[.361,.162,.074],[.375,.155,.068],.007,s,12)
      shaft('light',[.372,.156,.069],[.376,.155,.067],.003,s,8)

      jacket('steel',spine.slice(1,4),1.12,1.8,s,.01)
      jacket('armor',spine.slice(1,4),1.21,1.7,s,.013)
      loft('steel',[[-.195,.091,.141,.011,.081],[-.112,.081,.169,.017,.106],[.038,.071,.155,.01,.108]],s)
      block('trim',-.065,.124,.123,.045,.006,.004,s)
    }
    // Rolled V-tail with two discrete rudder skins on the fixed spar.
    const tail:Frame[]=[[-.466,.25,.261,.029,.201],[-.416,.205,.256,.048,.166],
      [-.33,.155,.202,.064,.112],[-.236,.123,.174,.048,.068],[-.183,.147,.171,.024,.064]]
    // The section follows the cant of the tail, preserving a clear gap
    // down the centre and avoiding a solid block at the root.
    const cant=(z:number)=>.77*z
    function fin(tag:'armor'|'steel'|'team',a:number,b:number,offset:number,part=tools){
      part.shell(tag,tail.map(([x,y,t,r,z=0])=>{
        const edge=(q:number,h:number):[number,number,number]=>[x,(t+y)*.5+cant(r*q)+h+offset,z+r*q]
        return [edge(a,-.005),edge(a,.003),edge(a+(b-a)*.74,.01),edge(b,.003),edge(b,-.005)]
      }),s)
    }
    if(far)fin('armor',-1,1,0)
    else{
      flightHinge(tools,'travel','yz',.162,s*.09,s*.112,part=>fin('steel',-1,-.33,-.003,part))
      fin('armor',-.32,1,0)
      fin('team',.54,.68,.008)
      // Tip fairings enclose the rudder actuator and aft position lamp.
      pod('steel',[[-.477,.241,.263,.009,.202],[-.455,.23,.273,.016,.196],
        [-.387,.201,.239,.018,.152],[-.293,.154,.183,.009,.088]],s,.78,12)
      shaft('trim',[-.449,.256,.196],[-.396,.228,.162],.005,s)
      disc('light',-.481,.252,.202,.005,.008,8,s,true)
      loft('armor',[[-.47,.252,.32,.004,.207],[-.449,.239,.311,.006,.197],
        [-.372,.209,.231,.011,.153]],s,.26)
    }
    // Use the same shroud dimensions as the live rotor assembly. Tangent
    // fairings end at the outer race and never invade the intake throat.
    for(const d of [-1,1]){
      const at=scoutFan.x, x=at+d*.124,z=scoutFan.z-.121
      const fork:Frame[]=[
        [at+d*.105,.126,.219,.052,.086],[at+d*.137,.124,.211,.036,.144],
        [at+d*.13,.139,.21,.026,.191],[x,.14,.209,.022,z]]
      // A wing spar crosses the beam, so use spanwise stations and
      // loft an airfoil from the carry-through box into the duct clevis.
      function spar(tag:'steel'|'armor',t:number,offset:number){
        tools.shell(tag,fork.map(([u,y,h,w,v=0])=>{
          const m=(h+y)*.5+offset,b=(h-y)*t*.5
          return [[u-w,m-.19*b,v],[u,m-.57*b,v],[u+w,m-.21*b,v],
            [u+w,m+.21*b,v],[u+w*.33,m+b,v],[u-w*.86,m+b*.65,v],[u-w,m+.18*b,v]]
        }),s)
      }
      spar('armor',1,0)
      if(!far){
        spar('steel',.25,-.022)
        shaft('steel',[x,.141,z],[x,.213,z],.023,s,16)
        shaft('trim',[x,.213,z],[x,.218,z],.014,s,16)
        shaft('steel',[x,.218,z],[x,.222,z],.009,s,6)
        shaft('steel',[at+d*.129,.204,.12],[at+d*.126,.201,.206],.007,s)
        shaft('trim',[at+d*.129,.204,.137],[at+d*.128,.204,.155],.008,s)
        shaft('steel',[at+d*.075,.066,.079],[x,.141,z],.012,s)
        shaft('trim',[at+d*.084,.08,.106],[at+d*.096,.103,.155],.014,s)
      }
      // Tuck the front skates above the swept corner of a rocket cell.
      // Keep the rear pair low under the ducts so steep rearward fire
      // clears the ankle instead of cutting across a folded brace.
      const k=d<0?.043:.055, h=d<0?.001:.034, mid=d<0?.021:.046
      const knee:[number,number,number]=[at+d*.139,k,.149]
      const foot:[number,number,number]=[at+d*.202,h,.179]
      shaft('steel',[at+d*.114,.084,.083],knee,.019,s)
      shaft('steel',knee,foot,.013,s)
      const u=foot[0]
      loft('rubber',[[u-.046,h-.014,h-.002,.012,.179],[u+.027,h-.014,h+.002,.019,.179],
        [u+.053,h+.008,h+.016,.009,.179]],s,.25)
      if(far)continue
      shaft('armor',[at+d*.117,.078,.097],[at+d*.133,k+.01,.143],.02,s,10,.017)
      shaft('steel',[knee[0],k,.13],[knee[0],k,.17],.019,s,14)
      shaft('trim',[knee[0],k,.17],[knee[0],k,.175],.01,s,10)
      shaft('machined',[at+d*.184,mid,.158],[at+d*.22,h,.177],.006,s)
      shaft('steel',[at+d*.132,k+.005,.147],[at+d*.185,mid,.16],.009,s)
      shaft('armor',[u,h,.161],[u,h,.197],.012,s,10)
      shaft('trim',[u,h,.197],[u,h,.201],.006,s,8)
    }
  }
}

// A short chin gearbox sits inside the sensor keel. The flared front
// handguard feeds the ring from the optic bulkhead and the two diagonal
// rods take recoil back into the front duct spar. Leave the underside of
// the race clear for the weapon and its counterweight at all azimuths.
export function scoutSeat(tools:AirframeTools,far:boolean,x:number,seat:number){
  const {disc}=tools
  const {shaft,pod,jacket}=rotaryTools(tools,far)
  const keel:Frame[]=[
    [x-.172,.004,.062,.024],[x-.108,seat+.054,.068,.063],
    [x-.045,seat+.022,.057,.082],[x+.015,seat+.019,.055,.081],
    [x+.074,seat+.046,.065,.068],[x+.128,.009,.07,.045]]
  pod('steel',keel,1,.63,far?8:20)
  disc('steel',x,seat-.009,0,.066,.041,far?10:28)
  if(!far){
    disc('recess',x,seat-.012,0,.058,.009,26)
    disc('trim',x,seat+.003,0,.067,.005,26)
    disc('steel',x,seat+.009,0,.069,.012,28)
  }
  for(const side of [-1,1]){
    const cheek:Frame[]=[
      [x-.082,seat+.053,.037,.007,.068],[x-.023,seat+.018,.034,.013,.078],
      [x+.024,seat+.021,.039,.015,.076],[x+.082,seat+.045,.046,.011,.069],
      [x+.118,.007,.042,.009,.059]]
    pod('armor',cheek,side,.58,far?6:12)
    if(far)continue
    jacket('armor',keel.slice(3),1.79,3.15,side,.004,.63)
    shaft('steel',[x-.135,.033,.074],[x-.05,seat+.055,.078],.012,side)
    shaft('trim',[x-.116,.017,.075],[x-.061,seat+.047,.077],.008,side)
    shaft('steel',[x-.049,seat+.054,.064],[x-.049,seat+.054,.091],.017,side,14)
    shaft('trim',[x-.049,seat+.054,.091],[x-.049,seat+.054,.094],.009,side,8)
    shaft('steel',[x-.003,seat+.031,.086],[x+.079,.006,.076],.006,side)
    shaft('trim',[x+.013,seat+.043,.089],[x+.044,seat+.066,.086],.003,side)
    for(const a of [.38,1.1,2.04,2.76])
      disc('steel',x+Math.cos(a)*.06,seat-.012,Math.sin(a)*.06,.004,.006,6,side)
  }
}
