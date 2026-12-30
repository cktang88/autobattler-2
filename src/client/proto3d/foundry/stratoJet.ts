import type {AirframeTools} from './aviation.ts'
import type {Frame,Point} from './hulls.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'

// Long endurance swing-wing bomber in its attack sweep. A single deep
// centre beam carries two pivot drums. The ram ducts over the paired
// bays split aft to feed four engines, with a heat shield between jets.
export function stratoJet(t:AirframeTools,far:boolean){
  const {loft,disc,shell}=t
  const {pod,jacket,shaft,foil,rudder,nozzle,blister,lens,wheelWell}=aircraftSkin(t,far)
  const body:Frame[]=[[-.501,.125,.178,.017],[-.432,.099,.203,.034],[-.309,.083,.222,.056],
    [-.198,.047,.231,.079],[-.059,.031,.24,.088],[.094,.033,.231,.094],
    [.223,.055,.209,.085],[.314,.083,.187,.069],[.404,.091,.157,.046],
    [.488,.107,.137,.021],[.543,.116,.126,.004]]
  pod('steel',body,1,.77)
  jacket('armor',body.slice(1,9),-1.644,1.644,1,.004,.77)
  jacket('armor',body.slice(1,9),1.922,4.37,1,.004,.77)
  // Nose radome is separate from the angular four-pane bridge. The
  // instrument fairing tapers away under the pressure glass.
  blister([[.177,.148,.211,.052],[.234,.139,.229,.061],
    [.278,.136,.238,.061],[.318,.137,.222,.053],[.364,.13,.178,.042],
    [.39,.128,.146,.032]],[1,3,4])
  const spine:Frame[]=[[-.44,.149,.204,.013],[-.32,.186,.235,.028],
    [-.209,.203,.245,.035],[-.081,.208,.257,.041],[.073,.193,.255,.054],
    [.181,.177,.243,.061],[.251,.172,.219,.061]]
  pod('armor',spine,1,.74,far?6:16)
  rudder([[.182,-.477,-.173,0,.021],[.224,-.481,-.241,0,.019],
    [.323,-.518,-.401,0,.011],[.348,-.522,-.437,0,.009]],1)
  if(!far){
    jacket('steel',spine.slice(1,6),-.59,.59,1,.004,.74)
    jacket('armor',spine.slice(3,5),-.407,.407,1,.007,.74)
    jacket('recess',[[.39,.09,.163,.051],[.397,.09,.161,.049]],-2.923,2.917,1,.006,.77)
    jacket('trim',[[.401,.091,.159,.047],[.404,.091,.157,.046]],-1.98,2.01,1,.004,.77)
    shaft('trim',[.536,.121,0],[.567,.121,0],.002,1,7,.001)
    pod('recess',[[.32,.088,.118,.022],[.36,.072,.113,.027],[.411,.093,.119,.023]],1,.62,12)
    lens(.395,.098,0,.014)
    pod('steel',[[-.526,.316,.344,.008],[-.486,.311,.353,.014],
      [-.427,.32,.352,.012],[-.411,.33,.343,.004]],1,.74,10)
    disc('recess',.155,.239,0,.023,.009,14)
    disc('armor',.155,.247,0,.02,.005,14)
    disc('glass',.155,.251,0,.011,.003,14)
    // Two doors meeting at the keel, ahead of the bomb transfer rail.
    wheelWell([[.236,.061,.11,.018],[.27,.056,.112,.032],
      [.313,.065,.113,.034],[.34,.085,.11,.011]],1)
  }
  for(const s of [-1,1]){
    if(!far){
      // Centre glazing strip, static pressure sensors and service sill.
      if(s===1)shaft('steel',[.313,.218,0],[.372,.163,0],.004,s)
      shaft('steel',[.281,.222,.039],[.345,.175,.043],.003,s)
      shaft('trim',[.333,.142,.069],[.444,.134,.041],.0027,s)
      loft('recess',[[.319,.096,.121,.008,.056],[.356,.093,.118,.01,.05],[.386,.099,.111,.005,.04]],s,.29)
      lens(.38,.108,.044,.007,s)
    }
    // Split tailplane and its actuator pod, immediately above each
    // exhaust deck. The shafts go into the spar ahead of the hot ends.
    foil([[.016,-.483,-.185,.185,.026],[.064,-.485,-.222,.198,.028],
      [.138,-.496,-.299,.216,.022],[.24,-.531,-.393,.248,.017],
      [.284,-.539,-.448,.263,.009]],s,'tail',undefined,[1,3,'travel',-.21])
    const tail:Frame[]=[[-.499,.189,.217,.008,.088],[-.432,.172,.237,.025,.085],
      [-.324,.171,.228,.027,.081],[-.222,.184,.219,.013,.067]]
    pod('steel',tail,s,.67,far?6:12)
    if(!far){
      jacket('armor',tail,-.64,1.318,s,.005,.67)
      shaft('trim',[-.455,.221,.082],[-.358,.229,.082],.004,s)
      disc('trim',-.499,.203,.088,.006,.005,8,s,true)
    }
    // Swept wing glove above the intake. The outboard panel disappears
    // under the glove at the training pivot, leaving an exposed hinge.
    foil([[.048,-.263,.351,.151,.069],[.161,-.215,.268,.153,.07,.014],
      [.246,-.174,.177,.156,.063,.017],[.298,-.151,.11,.154,.052,.02]],s,'tail',undefined,[1,2,'charge',.198])
    foil([[.231,-.161,.136,.151,.041],[.31,-.152,.108,.14,.04,.016],
      [.387,-.227,-.001,.126,.034,.022],[.462,-.287,-.116,.105,.027,.023],
      [.529,-.335,-.224,.093,.019,.017],[.572,-.366,-.291,.078,.008,.013]],s,'main',[.63,.739])
    const fairing:Frame[]=[[-.189,.11,.177,.008,.241],[-.106,.113,.206,.029,.251],
      [-.016,.114,.225,.053,.241],[.069,.122,.218,.043,.228],[.169,.141,.189,.014,.21]]
    pod('steel',fairing,s,.62,far?6:14)
    disc('steel',-.012,.174,.245,.057,.049,far?10:24,s)
    disc('armor',-.012,.221,.245,.05,.009,far?10:24,s)
    if(!far){
      jacket('armor',fairing.slice(0,3),-.748,1.431,s,.004,.62)
      jacket('team',fairing.slice(2),.087,.66,s,.011,.62)
      disc('recess',-.012,.228,.245,.036,.005,24,s)
      disc('steel',-.012,.232,.245,.033,.005,24,s)
      disc('armor',-.012,.236,.245,.019,.005,18,s)
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        disc('trim',-.012+.026*Math.sin(a),.237,.245+.026*Math.cos(a),.003,.002,6,s)
      }
      shaft('steel',[-.123,.18,.232],[-.045,.212,.241],.007,s)
      const tip:Frame[]=[[-.39,.072,.086,.004,.571],[-.351,.067,.097,.011,.571],
        [-.304,.073,.1,.01,.569],[-.278,.079,.093,.004,.568]]
      pod('steel',tip,s,.8,10)
      jacket('team',tip.slice(1,3),-1.382,1.82,s,.005,.8)
      lens(-.278,.086,.568,.005,s,true)
      // Leading-edge antenna cover and the spoiler piston immediately aft.
      const rail:Frame[]=[[-.273,.086,.1,.006,.558],[-.112,.101,.128,.009,.462],
        [.001,.121,.148,.009,.384],[.109,.144,.164,.007,.309]]
      pod('steel',rail,s,.73,10)
      jacket('trim',rail.slice(1),.359,.997,s,.004,.73)
      shaft('steel',[-.287,.117,.451],[-.207,.128,.454],.009,s)
      shaft('trim',[-.302,.115,.449],[-.268,.119,.451],.005,s)
    }
    const duct:Frame[]=[[-.39,.081,.169,.069,.127],[-.314,.065,.195,.079,.13],
      [-.17,.058,.213,.086,.134],[-.058,.054,.229,.089,.141],
      [.066,.061,.232,.084,.138],[.156,.071,.219,.07,.129],
      [.193,.083,.192,.059,.129]]
    pod('steel',duct,s,.54,far?7:18)
    jacket('armor',duct.slice(0,6),-.847,1.24,s,.005,.54)
    jacket('armor',duct.slice(1),1.93,3.69,s,.005,.54)
    // Each rectangular mouth has an independent splitter wedge and two
    // rows of vanes set back behind the rolled cowl.
    const intake:Frame[]=[[.154,.072,.218,.069,.129],[.202,.078,.211,.068,.132],
      [.238,.089,.196,.057,.134]]
    jacket('armor',intake,-2.72,2.61,s,.004,.56)
    pod('recess',[[.19,.079,.206,.064,.132],[.197,.082,.202,.063,.132]],s,.56,far?6:16)
    loft('steel',[[.189,.08,.207,.008,.132],[.241,.083,.18,.004,.13]],s,.27)
    for(const z of [.091,.165])nozzle(-.424,.124,z,.035,.04,s,false,'travel')
    wheelWell([[-.212,.082,.159,.01,.198],[-.166,.064,.148,.034,.202],
      [-.036,.058,.143,.037,.199],[.071,.06,.136,.034,.196],[.16,.111,.136,.019,.192]],s)
    if(far)continue
    // Full-width lower ramp and articulated flaps over the compressor.
    jacket('steel',intake.slice(1),-.963,1.552,s,.008,.56)
    jacket('trim',[[.226,.086,.201,.06,.133],intake[2]],-1.221,1.47,s,.011,.56)
    loft('steel',[[.19,.07,.105,.066,.132],[.245,.089,.115,.054,.133],
      [.271,.103,.117,.046,.134]],s,.22)
    for(let i=0;i<4;i++){
      const y=.125+i*.019
      flightHinge(t,'load','xy',.198,y,.473,p=>
        p.loft('steel',[[.197,y-.005,y+.003,.052,.133],[.215,y-.003,y+.005,.05,.133]],s,.13))
    }
    jacket('steel',duct.slice(1,4),-.56,.732,s,.011,.54)
    jacket('recess',duct.slice(2,4),-.365,.51,s,.014,.54)
    for(let i=0;i<6;i++){
      const x=-.166+i*.018,y=.229+i*.0026,z=.134+i*.001
      flightHinge(t,'vent','xy',x-.006,y,.57,p=>
        p.loft('steel',[[x-.007,y-.003,y+.002,.03,z],[x+.007,y-.001,y+.005,.031,z+.002]],s,.14))
    }
    for(const j of [1,2,3]){
      const [x,b,h,r,z]=duct[j]
      const band:Frame[]=[[x-.002,b,h,r,z],[x+.002,b,h,r,z]]
      jacket('trim',band,.67,2.682,s,.008,.54)
    }
    // The exhaust chutes have three folded heat shields per side.
    for(const z of [.061,.127,.194]){
      const lip=(x:number,y:number,h:number,w:number):Point[]=>[
        [x,y,z-w],[x,y+h,z-w],[x,y+h,z+w],[x,y,z+w]]
      shell('steel',[lip(-.435,.093,.056,.003),lip(-.379,.068,.111,.007),
        lip(-.311,.071,.12,.009)],s)
    }
  }
}
