import type { Tooling } from './platforms.ts'
import type { Frame, Point, Surface } from './hulls.ts'
import { trackedBeds } from '../../../shared/mountgeo.ts'

// Uncrewed breacher. Two long sponsons protect the tracks and transfer
// loads from the cutting shoes into the final drives. Inside them the
// turret can depress through a low, open throat.
export function breacher(h:Tooling, far:boolean, offset:boolean) {
  const {loft,disc,grille,block,shell}=h
  const x0=trackedBeds.crab.ring
  const sides=[-1,1]
  const n=far?10:24
  // Cylindrical components are circular in the finished (non-square) hull.
  function drum(tag:Surface,x:number,y:number,z:number,r:number,height:number,s:number) {
    function rim(t:number):Point[]{
      return Array.from({length:n},(_,i)=>{
        const a=i*2*Math.PI/n
        return [x+.7174*r*Math.sin(a),y+t,z+r*Math.cos(a)]
      })
    }
    shell(tag,[rim(0),rim(height)],s)
  }
  // Thin welded pressure tub with a ring bulkhead and a steep lower glacis.
  loft('steel',[[-.466,.008,.106,.18],[-.369,-.038,.139,.278],
    [-.168,-.059,.124,.227],[.159,-.057,.158,.277],[.361,-.024,.099,.194],[.45,.032,.067,.099]],1,.34)
  loft('armor',[[-.211,.087,.162,.138],[-.046,.09,.201,.211],[.149,.094,.221,.238],
    [.278,.079,.18,.19],[.432,.044,.084,.097]],1,.33)
  // A gun sits above the left final drive. The power conditioner and its
  // removable filters occupy the opposite cheek. Rams need the centreline.
  const race=offset?trackedBeds.crab.gunSide:0
  if(offset){
    loft('steel',[[-.048,.125,.175,.091,race],[.054,.112,.214,.188,race],
      [.184,.139,.218,.165,race],[.286,.084,.158,.067,race]])
    loft('recess',[[-.164,.162,.196,.092,.168],[-.076,.143,.214,.147,.192],
      [.213,.132,.212,.109,.172],[.354,.083,.143,.046,.243]])
    loft('armor',[[-.147,.182,.22,.063,.162],[-.062,.171,.251,.113,.174],
      [.174,.178,.251,.095,.183],[.239,.152,.212,.079,.197],[.354,.097,.154,.034,.246]])
    grille(.061,.252,.186,.158,.109,1)
    loft('team',[[.158,.237,.256,.079,.183],[.174,.238,.256,.078,.183],
      [.219,.219,.231,.071,.194]])
    if(!far){
      for(const x of [-.065,.138])for(const z of [.124,.248])
        disc('steel',x,.249,z,.009,.007,8)
      for(const z of [.129,.202]){
        disc('steel',-.096,.217,z,.019,.021,14)
        disc('trim',-.096,.237,z,.014,.007,10)
      }
    }
  }
  drum('recess',x0,.16,race,.173,.058,1)
  drum('armor',x0,.211,race,.16,.016,1)
  drum('steel',x0,.227,race,.135,.012,1)

  // The power pack slides out aft between the exhaust shrouds. One
  // recessed fan and two banks of shutters share a protected plenum.
  loft('steel',[[-.49,.041,.127,.178],[-.41,.067,.18,.201],
    [-.17,.106,.181,.159],[-.079,.117,.173,.095]])
  loft('armor',[[-.462,.117,.153,.115],[-.368,.138,.2,.159],
    [-.219,.136,.2,.153],[-.087,.137,.185,.087]],1,.35)
  drum('steel',-.298,.192,0,.119,.021,1)
  drum('recess',-.298,.212,0,.099,.007,1)
  drum('armor',-.298,.216,0,.032,.011,1)
  if(!far)for(const side of [-1,1]){
    for(const x of [-.349,-.247])block('steel',x,.228,.04,.006,.004,.08,side,.15)
    for(const z of [.043,.076])block('steel',-.298,.228,z,.081,.005,.006,side,.15)
  }
  if(!far)for(let i=0;i<16;i++){
    const blade=(r:number,theta:number):Point[]=>{
      const a=i*Math.PI/8+theta
      return [[0,0],[.082,0],[.095,.009],[0,.012]].map(([t,b])=>
        [-.298+.7174*r*Math.cos(a+t),.216+b,r*Math.sin(a+t)])
    }
    shell('steel',[blade(.029,0),blade(.091,.34)])
  }
  for(const s of sides) {
    // Separate skirt plates follow the return run. Expose the inner
    // arm of the drive sprocket between the fore and aft pieces.
    const rail=(tag:Surface,...sections:Frame[])=>loft(tag,sections,s,.32)
    rail('steel',[-.476,.019,.079,.063,.372],[-.365,.028,.093,.114,.373],
      [.258,.03,.104,.114,.364],[.46,.012,.055,.076,.364])
    rail('armor',[-.492,.023,.102,.049,.317],[-.399,.05,.165,.126,.335],
      [-.225,.045,.166,.127,.34],[-.136,.071,.116,.058,.314])
    rail('steel',[-.343,.117,.16,.112,.227],[-.149,.106,.189,.095,.204],[.043,.126,.166,.074,.2])
    rail('armor',[-.46,.11,.134,.037,.215],[-.368,.137,.204,.077,.214],
      [-.159,.145,.204,.081,.218],[-.054,.135,.186,.068,.186])
    grille(-.262,.204,.227,.136,.081,s)
    // Each cheek wraps over a track and sweeps inward to a separate
    // reinforced toe. The central channel stays below the gun axis.
    rail('recess',[-.144,.053,.127,.038,.313],[.034,.034,.158,.141,.319],
      [.27,.018,.13,.157,.34],[.434,.024,.071,.105,.349])
    rail('armor',[-.152,.074,.12,.026,.292],[-.026,.083,.178,.089,.332],
      [.124,.097,.195,.123,.351],[.23,.059,.151,.116,.361],[.309,.039,.121,.058,.399])
    rail('armor',[.006,.046,.14,.04,.259],[.161,.083,.187,.046,.239],
      [.293,.031,.156,.099,.271],[.428,.028,.096,.075,.328],[.514,.003,.044,.03,.34])
    rail('team',[.134,.143,.182,.021,.256],[.291,.129,.159,.029,.282],
      [.423,.075,.101,.021,.337],[.474,.042,.066,.012,.341])
    rail('armor',[.215,.053,.119,.03,.438],[.327,.031,.132,.074,.414],
      [.435,-.018,.081,.071,.39],[.503,-.058,.025,.04,.342])
    rail('steel',[.387,-.025,.021,.047,.346],[.496,-.067,.019,.068,.335],[.535,-.073,-.034,.055,.314])
    rail('trim',[.493,-.069,-.046,.061,.334],[.537,-.076,-.055,.057,.314])
    // Armored optical windows set into the brow, out of the cutting path.
    rail('steel',[.278,.084,.119,.031,.21],[.349,.071,.132,.045,.227],[.368,.069,.114,.031,.23])
    block('glass',.367,.082,.23,.012,.021,.055,s,.24)
    block('light',.373,.088,.23,.006,.007,.034,s)
    if(far) continue

    // Recessed drive access, hinges and tie-downs. Leave the faceted
    // slope of the cheek uninterrupted along the vehicle's firing line.
    drum('steel',.076,.178,.353,.059,.016,s)
    drum('recess',.076,.194,.353,.046,.006,s)
    drum('armor',.076,.2,.353,.039,.004,s)
    block('steel',.076,.203,.353,.018,.009,.042,s,.2)
    for(const x of [-.39,-.199]){
      block('steel',x,.155,.369,.037,.014,.106,s,.28)
      for(const z of [.334,.404])disc('trim',x,.168,z,.006,.004,8,s)
    }
    for(const x of [-.31,-.162,-.016,.13,.276]){
      const y=x<-.25?.12:x<0?.087:x<.2?.121:.096
      rail('armor',[x-.065,-.011,y*.81,.01,.469],[x-.023,-.047,y,.019,.477],
        [x+.059,-.05,y*.8,.013,.473])
      block('steel',x,y*.78,.478,.049,.017,.032,s,.19)
      rail('steel',[x-.056,-.018,.038,.007,.485],[x+.043,-.028,.045,.007,.487])
      block('armor',x,.015,.49,.083,.02,.009,s,.24)
      for(const t of [-1,1])disc('trim',x+.016*t,y*.78+.016,.479,.004,.005,6,s)
    }
    // Push cylinder and chrome rod between fixed lugs under each shoe.
    disc('steel',.212,.024,.192,.023,.125,16,s,true)
    disc('trim',.324,.024,.192,.015,.106,16,s,true)
    for (const x of [.238,.313,.421])disc('recess',x,.024,.192,.025,.015,16,s,true)
    rail('steel',[.414,-.008,.053,.023,.196],[.456,-.039,.019,.068,.253],[.478,-.044,.003,.05,.292])
    // Aft heat shielding and two distinct exhaust passages.
    disc('steel',-.491,.101,.224,.032,.098,20,s,true)
    disc('recess',-.494,.101,.224,.025,.006,20,s,true)
    for (let j=0;j<4;j++)block('steel',-.497,.082+.012*j,.224,.009,.004,.041,s)
    // Oblique service hose returns along the seam between the rear
    // heat exchanger and the skirt. Keep its unions on the structure.
    disc('steel',-.192,.124,.383,.023,.185,14,s,true)
    disc('trim',-.153,.124,.383,.024,.089,14,s,true)
    for(const x of [-.16,-.054])disc('recess',x,.124,.383,.028,.015,16,s,true)
    // Cheek cover joint follows the plate slope. Flush bolt heads pin
    // the outboard access hatch and the tow lugs pick up the front rib.
    rail('steel',[.122,.154,.191,.062,.368],[.157,.14,.183,.061,.372],[.203,.127,.166,.054,.387])
    rail('armor',[.129,.179,.194,.058,.368],[.159,.171,.186,.058,.372],[.197,.151,.169,.05,.387])
    for(const z of [.326,.403])disc('trim',.146,.189,z,.005,.005,8,s)
    rail('steel',[.281,.127,.166,.012,.111],[.314,.111,.15,.017,.107],[.4,.076,.106,.008,.069])
    rail('recess',[.309,.139,.148,.011,.107],[.38,.102,.116,.006,.076])
    rail('steel',[.397,-.025,.048,.032,.44],[.441,-.039,.025,.016,.445])
    disc('trim',.429,.006,.445,.009,.026,10,s,true)
    for(let j=0;j<5;j++){
      const a=(j+.5)*Math.PI/5
      disc('trim',x0+.107*Math.cos(a),.227,.149*Math.sin(a),.005,.004,6,s)
    }
  }
}
