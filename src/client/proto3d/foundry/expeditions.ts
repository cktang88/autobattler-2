import { monolithTub } from './monolith.ts'
import { lanceTub } from './lance.ts'
import {aegisCell} from './aegis.ts'
import {gunCarriage} from './gunCarriage.ts'
import {scoutCell} from './scout.ts'
import {carrierDeck, carrierDucts} from './impeller.ts'
import {peregrineCell} from './peregrineCell.ts'
import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'

// Bow ring relative to hull length and height. The weapon rig shares
// this datum so a nose-down shot clears the forward deck at both LODs.
export const bowRing = [.36,.345] as const

// Flight decks, field carriages and siege machinery. Local +X is the bow.
export function expedition(h:Tooling,id:string,far:boolean,forwardCoil=false) {
  const {loft,disc,grille,block,shell}=h
  const sides=[-1,1], n=far?12:32
  function fan(x:number,z:number,y:number,r:number,s:number) {
    // Compensate for the carrier's long flight decks. Keep the ducts round.
    const rz=id==='carrier'?r*6.55/4.4:r
    function course(tag:Surface,bottom:number,top:number,k:number){
      const section=(dy:number):Point[]=>Array.from({length:n},(_,i)=>{
        const a=i*Math.PI*2/n
        return [x+r*k*Math.sin(a),y+dy,z+rz*k*Math.cos(a)]
      })
      shell(tag,[section(bottom),section(top)],s)
    }
    if(far){
      // The impeller is parked in tactical view. One continuous lip
      // retains the full outer diameter without drawing six cap seams.
      course('armor',-.09,.028,1.085)
      course('recess',.028,.031,.84)
      course('steel',.031,.044,.207)
      return
    }
    course('steel',-.09,-.005,1)
    course('armor',-.048,.006,1.02)
    course('trim',.006,.013,.87)
    course('recess',.013,.017,.83)
    course('steel',.017,.036,.23)
    course('armor',.035,.044,.18)
    // Replace the exposed outer drum with removable arc segments.
    // Leave a gap between neighbours, and keep all returns outside
    // the .805 blade-tip circle even on the stretched carrier decks.
    for(let j=0;j<6;j++){
      const start=j*Math.PI/3
      const guard=(tag:Surface,margin:number,skin:number,low:number,high:number)=>{
        const steps=far?2:6
        shell(tag,Array.from({length:steps+1},(_,i)=>{
          const theta=start+margin+(Math.PI/3-2*margin)*i/steps
          return [[.969,low],[.969,high],[skin-.023,high],[skin,high-.007],[skin,low+.008],[skin-.025,low]]
            .map(([k,h]):Point=>[x+r*k*Math.sin(theta),y+h,z+rz*k*Math.cos(theta)])
        }),s)
      }
      guard('armor',.021,1.085,-.061,.028)
      if(far)continue
      guard('steel',.15,1.104,-.045,-.016)
      for(const a of [start+.103,start+.945]){
        block('trim',x+r*1.023*Math.sin(a),y+.027,z+rz*1.023*Math.cos(a),.006,.004,.006,s)
      }
    }

  }
  function optic(x:number,y:number,z:number,s:number){
    block('steel',x,y,z,.057,.039,.086,s,.28)
    block('glass',x+.029,y+.009,z,.009,.022,.071,s)
    block('light',x+.035,y+.011,z,.005,.009,.038,s)
  }
  function mast(x:number,z:number,y:number,s:number){
    if(far)return
    disc('steel',x,y,z,.014,.036,10,s)
    disc('trim',x,y+.036,z,.005,.036,8,s)
    disc('steel',x,y+.072,z,.0025,.121,6,s)
  }
  function bearing(x=0,r=.16){
    disc('recess',x,.13,0,r,.089,n)
    disc('steel',x,.219,0,r*.94,.022,n)
    disc('armor',x,.241,0,r*.9,.026,n)
  }
  switch(id){
    case 'scout':scoutCell(h,far);break
    case 'carriage':gunCarriage(h,far);break
    case 'aegis':aegisCell(h,far);break
    case 'saucer':peregrineCell(h,far,forwardCoil);break
    case 'scorpion':
      loft('steel',[[-.43,-.047,.148,.172],[-.244,-.093,.207,.314],[.131,-.08,.214,.276],[.448,.014,.129,.092]])
      loft('armor',[[-.453,.089,.204,.158],[-.267,.112,.24,.211],[.196,.095,.239,.158],[.445,.048,.153,.092]])
      grille(-.325,.238,0,.139,.234,1)
      for(const s of sides){
        for(let j=0;j<3;j++){
          const x=-.35+j*.095
          block('armor',x,.076,.259,.089,.167,.134,s,.28)
          block('steel',x,.137,.327,.063,.052,.014,s,.2)
        }
        optic(.351,.159,.095,s)
      }
      bearing()
      break
    default:return capital(h,id,far,fan,optic,mast,bearing)
  }
  return true
}

function capital(h:Tooling,id:string,far:boolean,
  fan:(x:number,z:number,y:number,r:number,s:number)=>void,
  optic:(x:number,y:number,z:number,s:number)=>void,
  mast:(x:number,z:number,y:number,s:number)=>void,
  bearing:(x?:number,r?:number)=>void){
  const {loft,disc,grille,block,shell}=h
  const n=far?12:32
  switch(id){
    case 'carrier':
      loft('steel',[[-.566,.007,.123,.289],[-.473,-.101,.19,.386],[-.216,-.109,.141,.261],[-.051,-.047,.125,.269]])
      loft('armor',[[-.56,.056,.122,.207],[-.448,.087,.231,.264],[-.236,.079,.23,.196],[-.077,.049,.149,.131]])
      // Flush command island. The segmented search array surrounds the
      // AA mounting pad. Keep the hard point planar at .267 hull height.
      disc('recess',-.29,.131,0,.127,.107,n)
      disc('steel',-.29,.234,0,.121,.011,n)
      disc('recess',-.29,.244,0,.111,.006,n)
      disc('armor',-.29,.248,0,.056,.019,n)
      if(!far){
        for(let j=0;j<6;j++){
          const start=j*Math.PI/3
          const sector=(tag:Surface,gap:number,profile:number[][])=>{
            shell(tag,Array.from({length:7},(_,k)=>{
              const a=start+gap+k*(Math.PI/3-2*gap)/6
              return profile.map(([r,y]):Point=>[-.29+r*Math.cos(a),y,r*Math.sin(a)])
            }))
          }
          // Sloping glazed faces return to a raised outer armor lip.
          // Narrow service trenches separate the individual cassettes.
          sector('armor',.021,[[.104,.239],[.123,.239],[.123,.251],[.117,.262],[.104,.262]])
          sector('glass',.042,[[.071,.246],[.105,.246],[.105,.257],[.071,.263]])
          sector('steel',.019,[[.055,.245],[.069,.245],[.069,.263],[.055,.266]])
          sector('trim',.157,[[.107,.259],[.111,.259],[.111,.265],[.107,.265]])
          for(const arc of [.096,.951]){
            const a=start+arc
            disc('steel',-.29+.115*Math.cos(a),.261,.115*Math.sin(a),.0035,.004,6)
          }
        }
      }
      for(const s of [-1,1]){
        // Flared launch lanes. Each fascia and its guide lights follow
        // the same centreline, swept out from the aft command island.
        const deck=carrierDeck
        const stations=[-.499,-.322,-.158,-.042,.123,.24,.406,.493,.56]
        const widths=[.065,.174,.182,.113,.16,.126,.119,.104,.053]
        const strip=(tag:Surface,y:number,t:number,z:number,k:number)=>
          loft(tag,stations.map((x,i)=>[x,y,t,widths[i]*k,deck(x)+z]),s)
        strip('steel',-.055,.093,0,.85)
        strip('armor',.073,.132,0,1)
        strip('recess',.132,.138,0,.69)
        strip('trim',.137,.14,0,.014)
        for(const {x,z,y,r} of carrierDucts)fan(x,z,y,r,s)
        // The cantilever loads of the forward fan pair return through
        // an open diagonal box spar to the centre of the command hull.
        loft('steel',[[-.139,-.092,.034,.061,.059],[-.047,-.089,.057,.069,.103],
          [.063,-.06,.067,.086,.199],[.178,-.04,.084,.037,.287]],s)
        loft('armor',[[-.089,.04,.117,.037,.109],[-.028,.023,.109,.041,.141],
          [.123,.033,.101,.053,.239],[.193,.052,.068,.011,.267]],s)
        if(!far)for(const d of [-1,1]){
          const z=d*.046
          loft('steel',[[-.074,.027,.107,.009,.11+z],[.019,.049,.113,.009,.168+z],
            [.132,.061,.09,.009,.251+z]],s,0)
        }
        // Sloped blast screens enclose the outboard service passage.
        // Follow the actual deck taper, preserving the centre strip.
        if(!far)for(let j=1;j<stations.length;j++){
          const x=stations[j-1],l=stations[j]-x
          const edge=(k:number)=>deck(x+k*l)+.85*(widths[j-1]+k*(widths[j]-widths[j-1]))
          loft('steel',[[x,-.043,.077,.012,edge(0)],[x+l,-.034,.072,.012,edge(1)]],s)
          const count=Math.ceil(l/.17)
          for(let m=0;m<count;m++){
            const panel=(q:number,lo:number,hi:number,w:number):[number,number,number,number,number]=>{
              const k=(m+q)/count
              return [x+k*l,lo,hi,w,edge(k)+.009]
            }
            loft('armor',[panel(.02,.003,.048,.012),panel(.14,-.039,.078,.023),
              panel(.69,-.031,.076,.023),panel(.973,.021,.051,.013)],s,.14)
            // Paired tensioning rails run inside a shadowed recess, with
            // the forward end anchored to the removable thrust shoe.
            loft('recess',[panel(.16,-.008,.052,.024),panel(.63,.002,.051,.024),
              panel(.81,.024,.047,.023)],s,0)
            for(const y of [.014,.032])
              loft('steel',[panel(.18,y,y+.007,.028),panel(.65,y+.004,y+.011,.028)],s,0)
            loft('trim',[panel(.21,.029,.035,.029),panel(.43,.032,.038,.029)],s,0)
            loft('steel',[panel(.65,.009,.068,.026),panel(.73,.016,.067,.028)],s,0)
          }
        }
        loft('steel',[[.425,-.059,.048,.067,deck(.425)],[.528,-.074,.051,.069,deck(.528)],[.567,-.023,.058,.046,deck(.567)]],s,.16)
        if(!far){
          block('recess',.568,.004,deck(.567),.008,.034,.072,s)
          for(const d of [-1,1])block('light',.573,.018,deck(.567)+d*.028,.004,.009,.012,s)
        }
        // Offset catapult rails leave the rotor wells clear. The tow shoe
        // and gas return share an inboard spine, clipped to the deck at
        // each spar. The forward guide tapers to the recessed shuttle.
        loft('steel',[[-.238,.092,.155,.022,.155],[-.048,.087,.161,.028,.212],[.154,.083,.155,.031,.229],[.304,.091,.153,.027,.259],[.481,.049,.136,.017,.327]],s)
        loft('recess',[[.217,.13,.155,.018,.247],[.325,.129,.154,.018,.269],[.478,.097,.14,.012,.329]],s)
        loft('armor',[[.234,.116,.159,.031,.402],[.382,.106,.205,.069,.459],[.468,.084,.182,.071,.47],[.528,.073,.132,.016,.437]],s)
        loft('steel',[[.318,.062,.128,.048,.476],[.419,.032,.129,.043,.511],[.555,.049,.099,.013,.481]],s)
        // Lateral thrust vector nacelle joins both spars midships,
        // with a swept inlet whose roof follows the rotor clearance arc.
        loft('steel',[[-.162,.009,.126,.036,.425],[-.114,-.014,.155,.069,.433],[.011,-.013,.134,.055,.441],[.072,.022,.117,.023,.471]],s)
        loft('armor',[[-.144,.074,.157,.047,.436],[-.072,.109,.191,.056,.427],[.027,.112,.184,.061,.433],[.079,.057,.143,.017,.466]],s)
        // Open the thrust-vector module outboard. The lip projects
        // beyond both fan housings while the vanes sit back in the throat.
        loft('steel',[[-.139,.025,.098,.023,.473],[-.11,-.014,.14,.036,.493],
          [.014,-.014,.122,.031,.491],[.064,.028,.095,.016,.485]],s)
        loft('armor',[[-.144,.089,.121,.014,.477],[-.098,.112,.159,.036,.497],
          [.016,.101,.142,.032,.499],[.066,.076,.106,.016,.481]],s)
        if(!far){
          block('recess',-.049,.013,.522,.134,.096,.018,s)
          for(let i=0;i<7;i++){
            const x=-.106+i*.019
            loft('steel',[[x,.019,.107,.014,.521],[x+.008,.021,.104,.009,.536]],s,0)
          }
          for(const x of [-.117,.02]){
            block('steel',x,.004,.526,.014,.123,.039,s)
            block('armor',x,.031,.546,.01,.065,.008,s)
          }
          block('steel',-.048,.005,.526,.149,.013,.038,s)
          // A swivel boss visibly couples each of the moving vanes.
          disc('steel',-.119,.124,.522,.013,.024,12,s)
          disc('trim',-.119,.147,.522,.007,.004,6,s)
          // Anti-blast shutters on the inboard face below the launch rail.
          for(let j=4;j<=7;j++){
            const a=stations[j-1],b=stations[j]
            const u=deck(a)-widths[j-1]*.85,v=deck(b)-widths[j]*.85
            loft('armor',[[a,-.036,.081,.012,u],[a*.3+b*.7,-.048,.077,.018,u*.3+v*.7],
              [b,-.016,.063,.01,v]],s)
            loft('steel',[[a*.9+b*.1,.001,.024,.006,u*.9+v*.1-.011],
              [a*.3+b*.7,.006,.027,.005,u*.3+v*.7-.016]],s,0)
          }
        }
        block('steel',-.159,.021,.439,.033,.096,.098,s,.19)
        block('recess',-.177,.038,.439,.006,.065,.078,s)
        loft('team',[[.361,.152,.207,.043,.446],[.388,.151,.207,.044,.451]],s)
        if(!far){
          for(const d of [-1,1]){
            loft('trim',[[.216,.152,.159,.003,.247+d*.014],[.324,.152,.158,.003,.269+d*.014],[.469,.139,.146,.003,.326+d*.009]],s,0)
            for(let i=0;i<3;i++)block('steel',-.183,.047+.021*i,.439+d*.018,.011,.006,.034,s)
          }
          for(const [x,z] of [[.241,.251],[.293,.263],[.354,.281],[.407,.301],[.465,.325]]){
            // Guide hardware keys into the tapered inboard rail, including
            // where the shuttle narrows past the last pair of lift fans.
            block('steel',x,.127,z-.019,.023,.017,.017,s)
            block('brass',x,.14,z-.022,.017,.009,.004,s)
            block('light',x,.137,z-.028,.012,.005,.003,s)
          }
          grille(-.026,.187,.432,.078,.057,s)
          grille(.423,.193,.473,.058,.056,s)
          optic(.47,.137,.434,s)
        }
        loft('armor',[[-.49,.111,.229,.037,.154],[-.401,.139,.271,.051,.174],[-.296,.15,.218,.044,.182]],s)
        if(!far){
          // Armored glacis with a recessed two-piece bridge window.
          // Stagger the frames along the slope of the deck.
          loft('steel',[[-.198,.19,.223,.031,.104],[-.157,.177,.204,.042,.081],[-.075,.129,.171,.042,.065]],s)
          loft('glass',[[-.161,.174,.204,.034,.078],[-.105,.149,.192,.044,.067],[-.081,.136,.157,.038,.065]],s)
          loft('armor',[[-.198,.211,.228,.027,.1],[-.146,.2,.219,.047,.08],[-.098,.184,.202,.047,.067]],s)
          block('steel',-.095,.15,.054,.009,.046,.006,s,.15)
          block('light',-.094,.179,.084,.009,.006,.025,s)
          loft('armor',[[-.195,.202,.22,.016,.051],[-.132,.154,.203,.022,.018],[-.07,.13,.16,.011,.008]],s)
          // Aft heat exchangers and two catwalks frame the main race.
          loft('steel',[[-.567,.098,.166,.043,.089],[-.5,.153,.236,.062,.091],[-.442,.216,.242,.033,.108]],s)
          loft('armor',[[-.549,.131,.19,.037,.085],[-.498,.179,.247,.056,.089],[-.455,.21,.25,.04,.097]],s)
          grille(-.486,.248,.094,.058,.084,s)
          loft('steel',[[-.472,.191,.233,.01,.13],[-.365,.218,.246,.014,.124],[-.231,.214,.241,.012,.147],[-.157,.178,.204,.008,.132]],s)
          for(let i=0;i<4;i++)block('steel',-.351+i*.049,.221,.143,.017,.019,.033,s)
        }
        // A pair of blast-deflector fins and an elevated operations
        // gallery run outboard of the gun race, aft of the rotor disks.
        loft('steel',[[-.591,.019,.092,.012,.368],[-.503,-.032,.167,.066,.332],
          [-.422,.021,.18,.071,.303],[-.328,.067,.144,.027,.249]],s)
        loft('armor',[[-.579,.064,.122,.013,.358],[-.49,.099,.204,.051,.334],
          [-.41,.122,.207,.045,.304],[-.334,.098,.148,.014,.26]],s)
        loft('steel',[[-.596,.259,.28,.005,.398],[-.56,.131,.3,.009,.377],
          [-.494,.135,.233,.015,.349],[-.452,.163,.195,.016,.33]],s)
        if(!far){
          loft('armor',[[-.588,.263,.28,.004,.402],[-.555,.172,.295,.008,.383],
            [-.49,.174,.224,.013,.36],[-.47,.174,.198,.013,.345]],s)
          loft('glass',[[-.493,.183,.219,.019,.246],[-.432,.184,.23,.035,.252],
            [-.382,.164,.213,.032,.248],[-.356,.158,.197,.018,.233]],s)
          loft('armor',[[-.502,.213,.231,.013,.245],[-.437,.223,.248,.042,.251],
            [-.38,.21,.228,.037,.248],[-.35,.187,.204,.017,.235]],s)
          for(const [x,y,z] of [[-.456,.205,.28],[-.421,.204,.285],[-.393,.195,.282]]){
            block('steel',x,y,z,.006,.029,.009,s)
            block('light',x+.009,y+.009,z,.009,.005,.007,s)
          }
          // Recessed exhaust throat at the very end of each launch lane.
          block('steel',-.566,.015,.218,.024,.094,.139,s,.14)
          block('recess',-.581,.026,.218,.009,.073,.119,s,.08)
          for(let i=0;i<3;i++)block('trim',-.586,.036+i*.023,.218,.009,.004,.112,s)
          // Twin sheaves guide the return cable beneath the nose fence.
          loft('steel',[[.397,.084,.161,.008,.53],[.46,.074,.172,.018,.528],[.538,.05,.113,.008,.473]],s)
          for(const x of [.407,.444]){
            disc('recess',x,.146,.529,.013,.027,12,s)
            disc('trim',x,.173,.529,.008,.004,10,s)
          }
          loft('trim',[[.307,.147,.152,.003,.404],[.382,.198,.208,.004,.426],[.483,.158,.179,.003,.447]],s)
        }
        block('glass',-.386,.228,.217,.109,.026,.012,s)
        optic(-.083,.106,.077,s)
        mast(-.389,.158,.211,s)
      }
      break
    case 'broodmother':
      // Vault over an open hangar. Two longerons reach the loading lip,
      // leaving a full-depth cavity between the doorposts.
      loft('steel',[[-.462,.017,.185,.153],[-.302,-.116,.277,.211],[.059,-.137,.314,.192],[.139,-.109,.253,.172]])
      loft('armor',[[-.474,.087,.176,.117],[-.239,.089,.328,.162],[.082,.135,.357,.16],[.289,.188,.322,.186],[.444,.162,.241,.161]])
      block('recess',.143,-.101,0,.009,.291,.32)
      for(const x of [.178,.245,.312,.379]){
        block('steel',x,.14,0,.021,.06,.313)
        block('light',x,.137,0,.013,.005,.064)
      }
      block('steel',.289,-.134,0,.32,.047,.294,1,.18)
      block('recess',.405,.153,0,.087,.041,.286)
      block('light',.45,.166,0,.006,.009,.21)
      for(const s of [-1,1]){
        loft('steel',[[-.322,.01,.141,.115,.291],[-.255,-.056,.165,.157,.304],[.222,-.061,.161,.157,.303],[.308,.016,.15,.095,.301]],s)
        for(const x of [-.102,.081]){
          const ring=(z:number,r:number):Point[]=>Array.from({length:n},(_,i)=>{
            const a=i*Math.PI*2/n
            return [x+r*Math.cos(a),.197+r*Math.sin(a),z]
          })
          shell('steel',[ring(.163,.02),ring(.186,.061),ring(.216,.079),ring(.366,.079),ring(.399,.068),ring(.417,.037),ring(.421,.012)],s)
          for(const z of [.222,.36])shell('trim',[ring(z,.081),ring(z+.009,.081)],s)
          shell('armor',[ring(.28,.08),ring(.305,.08)],s)
          block('armor',x,.081,.432,.163,.068,.055,s,.22)
          if(!far)block('brass',x,.107,.462,.038,.012,.008,s)
        }
        for(const x of [-.282,-.194,.181,.282]){
          const outer=Math.abs(x)>.2
          loft('armor',[[x-.019,.087,outer?.277:.196,.123,.297],[x+.019,.074,outer?.264:.188,.126,.295]],s)
        }
        loft('armor',[[.182,-.065,.297,.031,.158],[.305,-.104,.248,.049,.16],[.44,-.127,.162,.034,.146],[.47,-.092,.191,.024,.168]],s)
        loft('team',[[.335,.172,.238,.04,.191],[.374,.164,.21,.036,.191]],s)
        // Cantilevered hangar cheeks leave the launch aperture open.
        // Each covers a hoist cylinder whose rod enters the door track.
        loft('steel',[[.217,.089,.244,.031,.28],[.296,.074,.287,.071,.293],[.422,.035,.22,.049,.228],[.521,.019,.106,.027,.193]],s)
        loft('armor',[[.233,.174,.221,.035,.283],[.314,.193,.304,.067,.289],[.42,.125,.241,.058,.239],[.492,.079,.191,.04,.21],[.546,.053,.088,.018,.19]],s)
        loft('team',[[.339,.242,.292,.039,.275],[.367,.215,.275,.039,.26]],s)
        loft('steel',[[-.531,.029,.114,.033,.254],[-.398,-.007,.188,.071,.262],[-.284,.076,.221,.075,.302],[-.231,.081,.212,.031,.343]],s)
        loft('armor',[[-.507,.078,.166,.044,.262],[-.419,.132,.247,.051,.269],[-.285,.151,.279,.053,.306]],s)
        if(!far){
          disc('steel',.286,.107,.272,.026,.136,14,s,true)
          disc('trim',.381,.107,.272,.014,.086,12,s,true)
          disc('steel',.455,.107,.272,.023,.022,12,s,true)
          block('armor',.463,.072,.249,.023,.046,.058,s,.18)
          for(const z of [.235,.286]){
            disc('steel',-.539,.102,z,.022,.065,12,s,true)
            disc('recess',-.544,.102,z,.017,.007,12,s,true)
          }
          // A split roll-up door drum and its two external bearings.
          block('steel',.376,.239,.069,.052,.049,.133,s,.21)
          for(const z of [.024,.114])block('trim',.38,.257,z,.042,.013,.012,s,.17)
          loft('steel',[[.207,.257,.34,.018,.148],[.302,.24,.318,.019,.146],[.413,.182,.267,.017,.137]],s)
          for(const x of [.234,.266,.298])block('armor',x,.296,.133,.015,.041-(x-.234)*.18,.055,s,.16)
        }
        // Stow the ramps across the hangar for travel. The two leaves
        // register against the doorposts above the lower hinge beam.
        block('recess',.421,-.103,.072,.043,.258,.144,s)
        loft('armor',[[.429,-.106,.151,.068,.072],[.466,-.089,.127,.065,.072],[.489,-.036,.056,.058,.072]],s)
        block('steel',.442,-.121,.073,.053,.047,.153,s,.23)
        if(!far){
          block('recess',.49,-.025,.072,.005,.072,.095,s)
          for(let j=0;j<5;j++)block('steel',.493,-.021+j*.014,.072,.011,.006,.089,s)
          for(const z of [.024,.118]){
            block('steel',.46,-.107,z,.035,.064,.028,s,.18)
            block('trim',.467,.083,z,.023,.015,.012,s)
            block('brass',.48,-.09,z,.008,.012,.018,s)
          }
          // Armored access doors shield the lower hydraulic bay.
          for(let j=0;j<4;j++){
            const x=-.176+j*.113
            block('recess',x,-.042,.462,.111,.118,.016,s)
            block('armor',x,-.033,.474,.103,.099,.022,s,.16)
            for(const u of [-.027,.027])block('steel',x+u,.046,.486,.019,.029,.009,s)
            block('trim',x,-.019,.486,.04,.006,.005,s)
          }
          // Protective hoops and a handrail along the exposed cylinders.
          for(const x of [-.102,.081]){
            disc('steel',x,.185,.412,.023,.037,12,s)
            block('steel',x,.217,.414,.015,.044,.018,s)
          }
          disc('trim',-.114,.257,.414,.007,.211,8,s,true)
        }
        loft('armor',[[.221,.079,.254,.064,.176],[.349,.022,.223,.073,.176],[.454,-.071,.202,.028,.182]],s)
        for(const x of [.296,.357,.418]){
          block('steel',x,-.091,.128,.017,.194,.014,s)
          block('light',x,.082,.104,.019,.006,.013,s)
        }
        for(let i=0;i<5;i++)block('brass',.26+i*.036,.062,.119,.013,.009,.019,s)
        mast(-.245,.117,.292,s)
        grille(-.274,.312,.067,.096,.071,s)
      }
      disc('steel',0,.314,0,.143,.039,n)
      disc('armor',0,.353,0,.129,.017,n)
      break
    case 'dreadnought':
      // Boat keel and knuckle line. The narrow foredeck continues the gun
      // race into the ram, with raised sheer plates to either side.
      loft('steel',[[-.519,-.014,.101,.117],[-.36,-.076,.157,.181],[-.17,-.113,.165,.212],[.095,-.139,.168,.218],[.277,-.133,.134,.148],[.463,-.095,.113,.054],[.543,.059,.094,.008]],1,.38)
      loft('armor',[[-.51,.046,.118,.093],[-.31,.078,.195,.154],[-.144,.059,.214,.191],[.117,.052,.214,.193],[.278,.049,.163,.135],[.431,.04,.138,.072],[.568,.079,.099,.006]])
      loft('steel',[[.098,.166,.219,.088],[.284,.128,.175,.068],[.477,.092,.132,.027],[.543,.085,.106,.006]])
      loft('recess',[[.153,.195,.21,.059],[.291,.153,.175,.047],[.479,.118,.133,.015]])
      loft('armor',[[-.466,.115,.201,.068],[-.41,.156,.228,.081],[-.234,.174,.23,.081],[-.183,.178,.202,.066]])
      grille(-.349,.23,0,.143,.104,1)
      for(const s of [-1,1]){
        loft('armor',[[-.329,.015,.135,.026,.148],[-.121,.008,.209,.039,.186],[.104,.022,.213,.039,.181],[.302,.039,.16,.023,.115],[.49,.072,.118,.009,.042],[.564,.08,.099,.003,.006]],s)
        loft('trim',[[.128,.193,.214,.007,.109],[.302,.155,.172,.005,.073],[.51,.106,.122,.003,.021]],s)
        loft('team',[[.215,.054,.187,.033,.145],[.236,.057,.182,.033,.138]],s)
        // Waterline belt and separate angled keel plates taper under
        // the ram. Leave the illuminated bridge recess above the belt.
        loft('steel',[[-.16,-.066,.02,.018,.199],[.084,-.089,.028,.022,.207],
          [.281,-.058,.034,.016,.142],[.448,-.026,.045,.009,.068]],s,.12)
        loft('armor',[[-.148,-.021,.012,.015,.216],[-.105,-.072,.029,.023,.219],
          [.066,-.089,.031,.022,.219],[.097,-.048,.019,.016,.219]],s,.14)
        loft('armor',[[.104,-.068,.025,.023,.216],[.262,-.076,.048,.021,.159],
          [.419,-.012,.066,.011,.084],[.492,.047,.067,.008,.042]],s,.13)
        // Forward trim planes have a cranked leading edge. The
        // exposed spar continues across the root into the belt armor.
        loft('steel',[[.042,.037,.074,.016,.312],[.116,.023,.092,.079,.25],
          [.213,.038,.1,.059,.202],[.352,.063,.085,.016,.113]],s,.14)
        loft('armor',[[.072,.062,.084,.021,.306],[.146,.076,.111,.066,.245],
          [.233,.081,.118,.049,.192],[.346,.076,.098,.012,.114]],s,.18)
        if(!far){
          loft('steel',[[.028,.047,.069,.006,.332],[.085,.052,.091,.014,.317],
            [.184,.083,.112,.007,.269]],s)
          loft('armor',[[.021,.054,.068,.003,.335],[.07,.068,.094,.01,.328],
            [.139,.084,.109,.008,.297],[.212,.092,.108,.004,.256]],s)
          loft('recess',[[.097,.092,.099,.009,.287],[.167,.101,.116,.015,.243],
            [.248,.102,.118,.006,.19]],s)
          loft('trim',[[.122,.099,.106,.002,.275],[.166,.114,.12,.003,.246],
            [.224,.113,.121,.002,.209]],s)
          // Segmented sloping foredeck belt. Each plate locks against
          // the next below the sightline of the central battery.
          for(let i=0;i<3;i++){
            const x=.245+i*.065, z=.139-i*.028, y=.179-i*.014
            loft('steel',[[x,y-.052,y,.02,z],[x+.062,y-.061,y-.013,.017,z-.028]],s)
            loft('armor',[[x+.004,y-.038,y+.005,.018,z+.004],
              [x+.018,y-.046,y+.004,.023,z-.001],[x+.059,y-.047,y-.009,.016,z-.021]],s)
            disc('trim',x+.018,y+.003,z-.002,.004,.004,6,s)
          }
        }
        // The command deck sits below the cannon bearing. A projecting
        // eyebrow shades the glazing and carries an outboard cable chase.
        loft('steel',[[-.164,.054,.176,.021,.211],[-.111,.039,.193,.039,.215],
          [.079,.053,.201,.04,.212],[.168,.085,.172,.018,.18]],s)
        loft('glass',[[-.128,.101,.157,.021,.232],[-.083,.099,.166,.027,.233],
          [.068,.097,.172,.026,.232],[.118,.107,.154,.018,.208]],s)
        loft('armor',[[-.142,.141,.177,.026,.229],[-.071,.156,.202,.031,.235],
          [.069,.162,.207,.033,.235],[.149,.127,.181,.021,.197]],s)
        loft('armor',[[-.142,.067,.104,.019,.231],[-.081,.048,.115,.029,.234],
          [.075,.044,.109,.032,.231],[.151,.081,.135,.016,.194]],s)
        // Ventral chine and spar bend upward to meet the tapered prow.
        // Break the long lower edge into compression and tension members.
        loft('steel',[[.112,-.102,-.028,.014,.197],[.264,-.116,-.017,.024,.155],
          [.414,-.081,.019,.021,.082],[.493,-.034,.052,.012,.041]],s)
        loft('armor',[[.136,-.098,-.052,.015,.202],[.237,-.118,-.041,.021,.175],
          [.328,-.103,-.017,.026,.131],[.428,-.054,.016,.012,.081]],s)
        if(!far){
          // Recess the bridge lights. Stout ribs transfer the outer
          // stringer into the outboard trim-plane hinge below each mullion.
          for(let j=0;j<6;j++){
            const x=-.093+j*.032,z=.259-j*.0003
            block('steel',x,.094,z,.006,.077,.01,s)
            block('light',x+.012,.126,z,.012,.007,.004,s)
          }
          loft('trim',[[-.079,.111,.115,.003,.264],[.069,.108,.112,.003,.263]],s,0)
          for(const x of [-.107,-.04,.027,.094]){
            loft('steel',[[x-.029,.044,.086,.008,.26],[x-.012,.041,.123,.009,.261],
              [x+.01,.083,.107,.008,.259]],s,0)
          }
          // Paired access covers sit on different slopes of the keel.
          for(let j=0;j<3;j++){
            const x=.241+j*.068,z=.182-j*.028
            loft('armor',[[x,-.038,.034,.011,z],[x+.042,-.039,.051,.012,z-.017],
              [x+.064,-.017,.043,.009,z-.028]],s)
            loft('recess',[[x+.009,-.017,.007,.005,z+.005],[x+.046,-.016,.013,.005,z-.009]],s,0)
            loft('steel',[[x+.013,-.009,-.004,.004,z+.008],[x+.041,-.007,0,.004,z-.003]],s,0)
          }
          // Extend the outboard nacelle with an upper bypass channel.
          // Keep the front ring open all the way around its intake.
          loft('steel',[[-.341,.155,.185,.022,.389],[-.274,.168,.203,.041,.39],
            [-.166,.176,.213,.043,.391],[-.082,.132,.18,.032,.39],[-.046,.116,.141,.013,.392]],s)
          loft('armor',[[-.197,.185,.217,.039,.391],[-.137,.18,.221,.043,.392],
            [-.063,.15,.182,.034,.391]],s)
          block('recess',-.114,.197,.39,.052,.014,.046,s)
          for(let j=0;j<4;j++)block('steel',-.137+j*.012,.207-.005*j,.39,.006,.016,.046,s)
          for(const z of [.345,.434]){
            loft('steel',[[-.208,.163,.199,.008,z],[-.128,.159,.21,.009,z],[-.041,.111,.131,.005,z]],s)
            block('trim',-.141,.201,z,.009,.012,.012,s)
          }
        }
        // Swept spars bridge daylight between the outboard fans and fuselage.
        loft('steel',[[-.336,.002,.104,.032,.334],[-.25,-.007,.128,.123,.274],[-.162,.003,.12,.107,.257],[-.106,.027,.118,.035,.195]],s)
        loft('armor',[[-.318,.078,.134,.026,.357],[-.237,.096,.166,.106,.269],[-.186,.103,.17,.106,.249],[-.129,.083,.163,.026,.183]],s)
        // Thin bifurcated stabilizers grow out of each engine keel.
        loft('steel',[[-.672,.087,.106,.009,.257],[-.462,.048,.133,.022,.314],[-.324,.032,.141,.043,.345],[-.122,.081,.138,.021,.35]],s)
        loft('armor',[[-.684,.084,.109,.004,.253],[-.559,.084,.129,.021,.289],[-.392,.087,.145,.029,.331],[-.241,.091,.161,.032,.367]],s)
        loft('armor',[[-.624,.262,.269,.004,.208],[-.59,.201,.272,.011,.223],[-.515,.104,.183,.015,.275],[-.429,.077,.127,.017,.315]],s)
        loft('armor',[[-.641,-.118,-.103,.005,.241],[-.613,-.117,-.052,.009,.252],[-.508,.051,.103,.014,.299],[-.464,.068,.102,.01,.319]],s)
        loft('team',[[-.594,.187,.213,.011,.226],[-.563,.17,.195,.015,.244]],s)
        loft('steel',[[-.497,.125,.142,.006,.293],[-.323,.129,.155,.016,.341]],s)
        loft('armor',[[-.271,.165,.235,.04,.087],[-.191,.154,.278,.038,.072],[-.12,.17,.223,.034,.058]],s)

        const ring=(x:number,r:number):Point[]=>Array.from({length:n},(_,i)=>{
          const a=i*Math.PI*2/n
          return [x,.052+r*Math.sin(a)/.82,.389+r*Math.cos(a)]
        })
        // Ring winding faces -X, so the outer cowling runs inlet to exhaust.
        shell('armor',[ring(-.043,.087),ring(-.061,.098),ring(-.103,.109),ring(-.16,.114),ring(-.301,.112),ring(-.347,.098),ring(-.391,.079)],s)
        shell('steel',[ring(-.355,.096),ring(-.386,.094),ring(-.424,.08),ring(-.452,.082)],s)
        shell('team',[ring(-.119,.112),ring(-.142,.114)],s)
        shell('steel',[ring(-.019,.085),ring(-.028,.094),ring(-.056,.098)],s)
        shell('trim',[ring(-.018,.084),ring(-.027,.095)],s)
        disc('recess',-.019,.052,.389,.079,.004,n,s,true)
        disc('steel',-.015,.052,.389,.026,.021,n,s,true)
        disc('light',.006,.052,.389,.012,.002,n,s,true)
        grille(-.297,.191,.107,.13,.054,s)
        mast(-.242,.072,.212,s)
        optic(.174,.169,.133,s)
        if(far)continue
        for(const [x,r] of [[-.314,.111],[-.282,.114],[-.18,.115],[-.083,.106],[-.39,.096]])
          shell('steel',[ring(x,r),ring(x-.007,r)],s)
        // Armored clamshell covering only the outboard compressor
        // quadrant. The inboard spar and exhaust stay exposed.
        for(const [x1,x2] of [[-.304,-.24],[-.235,-.158]]){
          const tile=(x:number,k:number):Point[]=>{
            const point=(a:number,r:number):Point=>[x,.052+r*Math.sin(a)/.82,.389+r*Math.cos(a)]
            return [point(-k,.108),point(-k,.119),point(-k*.45,.126),
              point(k*.49,.126),point(k,.119),point(k,.108),
              point(k*.49,.106),point(-k*.45,.106)]
          }
          shell('armor',[tile(x2,.45),tile(x2-.012,.71),tile(x1+.012,.71),tile(x1,.45)],s)
          block('steel',(x1+x2)*.5,.035,.514,.033,.034,.009,s,.12)
          block('trim',(x1+x2)*.5,.049,.521,.021,.005,.004,s)
        }
        for(let i=0;i<16;i++){
          const vane=(a:number,r:number,x:number):Point=>[x,.052+r*Math.sin(a+i*Math.PI/8)/.82,.389+r*Math.cos(a+i*Math.PI/8)]
          shell('steel',[[vane(0,.024,-.013),vane(.21,.024,-.004),vane(.22,.024,-.002),vane(0,.024,-.009)],
            [vane(.17,.078,-.013),vane(.47,.078,-.006),vane(.49,.078,-.002),vane(.17,.078,-.009)]],s)
        }
        for(let j=0;j<4;j++){
          const x=.184+j*.059
          loft('armor',[[x,.181-j*.013,.205-j*.013,.017-j*.003,.022-j*.003],[x+.054,.168-j*.013,.193-j*.013,.014-j*.003,.019-j*.003]],s)
          block('steel',-.405+j*.038,.185,.103,.034,.018,.041,s,.16)
        }
        // Reinforced pylon spar follows the rake of the inlet.
        loft('steel',[[-.284,.128,.153,.019,.32],[-.226,.138,.175,.041,.269],[-.152,.137,.176,.031,.223]],s)
        loft('armor',[[-.271,.14,.159,.014,.314],[-.216,.152,.18,.032,.262],[-.155,.155,.18,.026,.218]],s)
        loft('trim',[[-.25,.163,.171,.004,.312],[-.196,.171,.18,.004,.269]],s)
        disc('steel',-.191,.172,.246,.012,.011,10,s)
        // Split variable-area exhaust. The actuator saddles land on
        // the aft band, leaving a radial gap between the nozzle petals.
        disc('recess',-.458,.052,.389,.079,.011,n,s,true)
        disc('steel',-.466,.052,.389,.035,.012,16,s,true)
        disc('heat',-.47,.052,.389,.026,.005,16,s,true)
        for(let i=0;i<12;i++){
          const petal=(x:number,r:number,w:number):Point[]=>[[-w,r-.006],[-w,r],[0,r+.004],[w,r],[w,r-.006],[0,r-.002]].map(([d,k])=>{
            const a=i*Math.PI/6+d
            return [x,.052+k*Math.sin(a)/.82,.389+k*Math.cos(a)]
          })
          shell('steel',[petal(-.383,.096,.247),petal(-.424,.085,.245),petal(-.472,.089,.219)],s)
        }
        loft('steel',[[-.411,.142,.161,.011,.431],[-.305,.161,.187,.014,.446],[-.251,.144,.177,.012,.465]],s)
        loft('armor',[[-.396,.149,.166,.007,.431],[-.308,.168,.192,.012,.445],[-.278,.165,.182,.009,.456]],s)
        block('brass',-.327,.18,.444,.012,.014,.024,s)
        block('steel',-.232,.156,.453,.098,.014,.014,s,.2)
        block('steel',-.232,.192,.389,.094,.019,.072,s,.2)
        grille(-.232,.211,.389,.072,.058,s)
      }
      // Carry the gun ahead of the bridge on a tapered deckhouse. A round
      // slewing race seats in the roof, independent of the keel mounts.
      loft('steel',[[-.113,.178,.224,.092],[.096,.144,.248,.148],[.322,.082,.29,.126],[.436,.078,.232,.052],[.483,.094,.132,.029]])
      loft('armor',[[-.096,.203,.234,.079],[.096,.217,.263,.114],[.281,.185,.317,.125],[.366,.171,.305,.096],[.447,.142,.164,.047]])
      const [bx,by]=bowRing
      disc('recess',bx,by-.078,0,.075,.043,n)
      disc('steel',bx,by-.035,0,.068,.019,n)
      disc('trim',bx,by-.016,0,.063,.016,n)
      if(!far)for(const side of [-1,1]){
        grille(.054,.257,.058,.101,.053,side)
        loft('armor',[[.155,.19,.244,.014,.119],[.237,.174,.276,.018,.126],[.334,.14,.252,.011,.114]],side)
        block('steel',.28,.256,.132,.073,.031,.012,side)
        block('light',.283,.257,.139,.052,.007,.003,side)
      }
      break
    case 'lance':lanceTub(h,far);break
    case 'monolith':monolithTub(h,far);break
    default:return false
  }
  return true
}
