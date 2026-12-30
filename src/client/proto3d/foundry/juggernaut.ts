import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'
import {coachwork} from './coachwork.ts'
import {trackedBeds} from '../../../shared/mountgeo.ts'

// A lifting central pod between four fully separated crawler trucks.
// Axle centres, elbows and lower pins are visible across the open bow.
const sides=[-1,1],up:Point=[0,1,0],out:Point=[0,0,1]
export function juggernaut(h:Tooling,far:boolean) {
  const {loft,block,grille,disc}=h
  const {rod,plate,fixing}=coachwork(h,far)
  const n=far?10:28
  // Suspended pressure cell with bevels rising from an exposed keel.
  loft('steel',[[-.453,.025,.106,.104],[-.401,-.016,.144,.203],
    [-.253,-.052,.197,.246],[.038,-.027,.202,.237],
    [.251,.011,.159,.215],[.376,.056,.123,.112]],1,.274)
  loft('recess',[[-.368,.019,.171,.197],[-.253,.036,.211,.241],[-.017,.029,.206,.225],
    [.267,.079,.167,.224],[.394,.084,.114,.119]],1,.21)
  loft('armor',[[-.364,.088,.169,.144],[-.232,.113,.203,.217],
    [.072,.103,.214,.257],[.256,.101,.192,.236],[.377,.091,.15,.156]],1,.18)
  // Low bridge over the two rocker pivots. Its three recessed vision
  // blocks are visible between the barrel and the armored toe.
  loft('steel',[[.147,.084,.17,.136],[.246,.123,.201,.204],[.341,.105,.192,.176],
    [.418,.089,.136,.086]])
  loft('armor',[[.193,.157,.196,.128],[.237,.141,.214,.194],[.309,.14,.204,.173],
    [.354,.145,.18,.146]])
  loft('glass',[[.31,.126,.153,.166],[.348,.139,.178,.149],[.392,.121,.144,.108]],1,.073)
  loft('armor',[[.288,.086,.142,.176],[.393,.069,.134,.137],[.451,.06,.114,.088]],1,.19)
  loft('steel',[[.269,.026,.113,.168],[.379,.017,.099,.129],[.456,.055,.091,.099]],1,.18)
  block('recess',.446,.064,0,.034,.041,.151,1,.18)
  block('steel',.463,.081,0,.009,.009,.116)
  // The lower flange follows a circular race, not the hull aspect ratio.
  const row=(y:number,r:number):Point[]=>Array.from({length:2*n},(_,i)=>{
    const a=i*Math.PI/n
    return [trackedBeds.juggernaut.ring+r*.8667*Math.sin(a),y,r*Math.cos(a)]
  })
  for(const [tag,y,r,Y,R] of [['steel',.14,.284,.214,.27],['armor',.183,.273,.228,.25],
    ['recess',.225,.234,.238,.234],['steel',.232,.222,.241,.222]] as const)
      h.shell(tag,[row(y,r),row(Y,R)])
  for(const s of sides){
    // The cylindrical accumulators sit low and outside the ring. Heat
    // shields cover their exposed end domes. Vents face outboard.
    const z=.265
    loft('steel',[[-.47,.028,.117,.064,z],[-.351,-.001,.155,.116,z],
      [-.198,-.016,.139,.099,z],[-.104,.004,.082,.056,z]],s)
    rod('steel',[-.462,.109,z],[-.128,.109,z],.075,s,n)
    rod('armor',[-.393,.109,z],[-.153,.109,z],.082,s,n)
    rod('armor',[-.162,.109,z],[-.122,.109,z],.081,s,n,.044)
    rod('recess',[-.128,.109,z],[-.108,.109,z],.04,s,n)
    rod('trim',[-.12,.109,z],[-.099,.109,z],.031,s,n)
    for(const x of [-.348,-.207]){
      disc('steel',x,.109,z,.087,.023,n,s,true)
      block('steel',x+.01,.035,z+.069,.043,.084,.04,s,.15)
      if(!far){
        rod('trim',[x+.016,.09,z+.079],[x+.016,.141,z+.079],.008,s)
        for(const y of [.083,.142])fixing([x+.016,y,z+.081],out,.008,s)
      }
    }
    loft('armor',[[-.469,.047,.129,.063,.265],[-.423,.035,.175,.081,.257],
      [-.369,.022,.171,.078,.264]],s)
    block('steel',-.457,.069,.103,.091,.078,.157,s,.115)
    grille(-.367,.154,.106,.13,.135,s)
    disc('steel',-.515,.107,.114,.071,.056,n,s,true)
    disc('recess',-.523,.107,.114,.053,.043,n,s,true)
    if(!far){
      for(const y of [.081,.099,.117,.135])rod('steel',[-.523,y,.076],[-.523,y,.152],.006,s,6)
      for(let j=0;j<4;j++){
        const z=.03+j*.038
        rod('steel',[-.298,.147,z],[-.309,.176,z],.007,s)
        rod('trim',[-.34,.166,z],[-.307,.176,z],.005,s)
      }
      rod('steel',[-.102,.112,.265],[-.079,.107,.283],.017,s)
      rod('steel',[-.079,.107,.283],[.045,.075,.263],.014,s)
      rod('steel',[.045,.075,.263],[.164,.103,.214],.014,s)
      rod('steel',[.341,.184,.051],[.394,.126,.039],.007,s)
      rod('steel',[.333,.191,.127],[.369,.134,.106],.01,s)
      block('steel',.226,.194,.085,.097,.023,.115,s,.193)
      block('recess',.231,.216,.084,.073,.005,.083,s)
      rod('steel',[.226,.224,.051],[.226,.224,.116],.006,s)
      disc('steel',.369,.097,.148,.032,.047,n,s,true)
      disc('recess',.408,.097,.148,.025,.014,n,s,true)
      disc('light',.42,.097,.148,.014,.006,n,s,true)
      disc('recess',-.189,.194,.176,.035,.021,n,s)
      disc('steel',-.189,.212,.176,.027,.013,n,s)
    }
    // Two mechanically independent pinned arms on each side. Swept
    // front pair and a narrower, shorter return around the fuel saddle.
    for(const forward of [true,false]){
      const side=forward?1:-1,span=forward?.462:.411
      const hub=forward?.285:-.302
      const upper=side*.152
      const lower=hub-side*.021
      const point=(u:number,y:number,z:number):Point=>[u,y,z]
      rod('recess',[upper,.109,.168],[upper,.109,.338],.089,s,n)
      rod('steel',[upper,.109,.281],[upper,.109,.374],.079,s,n)
      rod('armor',[upper,.109,.345],[upper,.109,.376],.061,s,n)
      rod('steel',[lower,.033,span-.118],[lower,.033,span+.016],.062,s,n)
      for(const z of [.268,.328]){
        rod('steel',point(upper,.111,z),point(lower,.025,z+span-.299),.045,s,far?7:16)
        rod('armor',point(upper,.119,z),point(lower,.055,z+span-.299),.047,s,8,.039)
      }
      rod('steel',[upper,.109,.372],[upper,.109,.386],.047,s,n)
      rod('trim',[upper,.109,.386],[upper,.109,.391],.024,s,8)
      if(!far){
        rod('steel',[side*.087,.067,.218],[side*.163,.057,.311],.023,s,14)
        rod('trim',[side*.133,.061,.273],[lower,.033,span-.082],.015,s,14)
        rod('steel',[side*.121,.014,.249],[side*.214,-.007,.317],.011,s)
        rod('steel',[side*.214,-.007,.317],[lower,.025,span-.091],.011,s)
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3
          fixing([upper+.054*Math.cos(a),.109+.054*Math.sin(a),.373],out,.006,s)
        }
      }
      // The bow pods are longer and wider than the trailing brakes.
      const x=hub, z=span
      const a=forward?.207:.199
      loft('steel',[[x-a,.012,.069,.074,z],[x-.114,.04,.101,.112,z],
        [x+.093,.026,.125,.114,z],[x+a-.033,.004,.079,.094,z],
        [x+a,-.046,.027,.059,z]],s,.23)
      loft('armor',[[x-a,.046,.089,.083,z],[x-.141,.088,.135,.106,z],
        [x-.043,.091,.148,.119,z],[x+.079,.079,.144,.121,z],
        [x+.178,.011,.077,.106,z],[x+a,-.011,.028,.068,z]],s,.204)
      // A stepped wheel arch leaves the upper run and its rollers legible.
      const Z=z+.103
      plate('steel',[[x-.179,.051,Z],[x-.119,.103,Z],[x+.061,.117,Z],
        [x+.169,.067,Z],[x+.174,.013,Z],[x+.098,-.019,Z],
        [x-.106,-.013,Z],[x-.17,.006,Z]],out,.018,s,.008)
      plate('armor',[[x-.133,.066,Z+.017],[x-.077,.122,Z+.017],
        [x+.079,.113,Z+.017],[x+.143,.067,Z+.017],[x+.134,.018,Z+.017],
        [x+.026,.005,Z+.017],[x-.084,.01,Z+.017]],out,.013,s,.006)
      if(forward){
        loft('team',[[x+.008,.139,.151,.107,z],[x+.059,.134,.15,.109,z]],s)
        plate('team',[[x+.009,.114,Z+.031],[x+.057,.112,Z+.031],[x+.086,.018,Z+.031],
          [x+.046,.011,Z+.031]],out,.005,s)
        block('recess',x+.175,.048,z,.023,.034,.118,s,.19)
        block('light',x+.188,.055,z,.006,.013,.072,s,.17)
      }else{
        grille(x+.014,.151,z,.098,.127,s)
        block('recess',x-.19,.037,z,.032,.052,.142,s,.16)
        block('heat',x-.209,.057,z,.007,.01,.064,s)
      }
      if(far)continue
      // Bolt-on edge over each return, with the two rams sliding down
      // the inboard edge instead of terminating in the air beside it.
      const sidewall=z+.092
      rod('steel',[x+.085,.111,sidewall],[x+.161,.057,sidewall],.012,s,10)
      rod('steel',[x-.146,.066,sidewall],[x-.081,.098,sidewall],.012,s,10)
      rod('steel',[x+.063,.122,z-.086],[x+.132,.074,z-.096],.014,s,10)
      for (const [u,v] of [[-.132,.041],[-.09,.009],[.116,.024]])
        rod('steel',[x+u,v,Z+.022],[x+u,v,Z+.04],.009,s,6)
      // Stepped hatch with two clamp dowels and a heat transfer comb.
      const m=x-.072
      plate('recess',[[m-.04,.028,Z+.03],[m-.04,.082,Z+.03],
        [m+.048,.081,Z+.03],[m+.051,.032,Z+.03]],out,.007,s,.002)
      for(let j=0;j<5;j++){
        const t=m-.034+j*.017
        rod('steel',[t,.035,Z+.038],[t+.017,.079,Z+.038],.005,s,6)
      }
      for(const [u,y] of [[-.073,.101],[.094,.087],[.116,.041],[-.114,.052]])
        fixing([x+u,y,Z+.03],out,.006,s)
      rod('steel',[x-.123,.135,z-.045],[x-.123,.135,z+.048],.011,s)
      if(forward){
        // Lamp cover, recessed wiper bars and two towing clevises.
        plate('steel',[[x+.083,.142,z-.057],[x+.083,.142,z+.057],
          [x+.165,.085,z+.057],[x+.165,.085,z-.057]],up,.006,s,.003)
        plate('armor',[[x+.09,.144,z-.046],[x+.09,.144,z+.046],
          [x+.147,.104,z+.046],[x+.147,.104,z-.046]],up,.009,s,.003)
        for(const d of [-1,1]){
          rod('steel',[x+.097,.151,z+d*.041],[x+.146,.116,z+d*.041],.005,s)
          block('steel',x+.188,.044,z+d*.045,.016,.036,.009,s)
        }
        block('steel',x-.068,.14,z,.101,.012,.145,s,.192)
        block('armor',x-.069,.149,z,.081,.01,.131,s,.173)
        rod('steel',[x-.056,.167,z-.036],[x-.056,.167,z+.042],.006,s)
        for(const d of [-1,1]){
          rod('steel',[x+.083,.153,z+d*.071],[x+.166,.086,z+d*.071],.006,s)
          fixing([x-.084,.16,z+d*.045],up,.005,s)
          rod('steel',[x+.181,.008,z+d*.035],[x+.217,-.029,z+d*.035],.011,s)
        }
        rod('trim',[x+.216,-.028,z-.033],[x+.216,-.028,z+.033],.009,s)
      }else{
        for(const a of [-.116,.102])for(const d of [-.065,.065])
          fixing([x+a,.135,z+d],up,.006,s)
        rod('steel',[x-.133,.083,z-.096],[x-.186,.054,z-.071],.008,s)
      }
    }
  }
}
