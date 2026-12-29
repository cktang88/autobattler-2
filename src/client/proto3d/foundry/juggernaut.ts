import type { Tooling } from './platforms.ts'
import type { Point, Surface } from './hulls.ts'

// The assault projector traverses on a shallow, sealed hull. The descending
// glacis splits around a recessed optical head. Volatile stores stay inside
// the armoured tub, below the ring and forward of the cooling bulkhead.
export function juggernaut({loft, shell, disc, block, grille}:Tooling, far:boolean) {
  loft('steel',[[-.461,.022,.089,.148],[-.369,-.049,.124,.22],
    [-.132,-.069,.161,.237],[.118,-.068,.143,.226],
    [.344,-.044,.074,.148],[.444,-.023,.038,.084]])
  loft('armor',[[-.244,.093,.135,.166],[-.183,.069,.158,.216],
    [.067,.086,.153,.224],[.177,.08,.128,.197],[.268,.055,.096,.118]],1,.28)
  // Anchor the yaw ring to both front gearboxes. The left and right
  // circuits feed separate stub axles through the opening between trucks.
  for(const x of [-.138,.096])block('steel',x,.007,0,.074,.069,.666,1,.23)
  block('recess',-.336,.087,0,.194,.031,.432,1,.21)
  grille(-.353,.12,0,.151,.219,1)
  if(!far) {
    for (const z of [-.135,.135]) {
      block('steel',-.361,.115,z,.181,.014,.022,1,.18)
      for(const x of [-.422,-.294])disc('trim',x,.128,z,.006,.003,8)
    }
    // Geared drive and quick-disconnect lugs for the removable engine tray.
    block('recess',-.456,.028,0,.034,.04,.226)
    block('armor',-.468,.009,0,.035,.024,.251,1,.26)
    for(const z of [-.085,.085])disc('steel',-.484,.056,z,.019,.019,14,1,true)
  }

  loft('steel',[[.262,.043,.101,.052],[.322,.039,.086,.061],[.372,.031,.065,.052]])
  if(!far)loft('armor',[[.233,.097,.126,.038],[.31,.086,.096,.062],[.39,.067,.077,.054]])
  for(const s of [-1,1]) {
    // A folded ceramic shell slopes down outboard. The inner edge is
    // independently cut back so the projector can fire below horizontal.
    type Die=[x:number,base:number,height:number,inside:number,outside:number]
    function cheek(tag:Surface,rows:Die[]) {
      const profile=([x,b,t,i,o]:Die):Point[]=>{
        const w=o-i,h=t-b
        return [[x,b,i+w*.15],[x,b+h*.25,i],[x,t-h*.23,i+w*.07],
          [x,t,i+w*.24],[x,t-h*.036,i+w*.58],[x,t-h*.13,i+w*.76],
          [x,t-h*.4,o-w*.034],[x,t-h*.52,o],[x,b+h*.19,o-w*.04],[x,b,o-w*.22]]
      }
      shell(tag,rows.map(profile),s)
    }
    // Independent aft return guard. An inspection door with a recessed
    // pull sits outboard of the smaller final drive.
    loft('steel',[[-.426,.042,.07,.016,.409],[-.362,-.014,.11,.02,.422],
      [-.19,.004,.099,.02,.421],[-.136,.056,.086,.013,.398]],s)
    loft('armor',[[-.391,.052,.084,.008,.426],[-.359,.012,.104,.014,.438],
      [-.237,.016,.097,.012,.438],[-.205,.049,.084,.008,.432]],s)
    if(!far) {
      block('recess',-.286,.046,.45,.038,.021,.007,s)
      block('steel',-.286,.055,.454,.024,.006,.004,s)
      disc('steel',-.359,.104,.432,.009,.108,10,s,true)
    }

    // Small aft bogie under the exchanger. Flattened exhaust outlets
    // discharge aft under a slotted shroud, below the traversing breech.
    loft('steel',[[-.466,.051,.105,.058,.31],[-.378,.068,.132,.104,.308],
      [-.166,.066,.147,.114,.294],[-.086,.049,.122,.052,.264]],s)
    cheek('armor',[[-.462,.073,.131,.186,.341],[-.37,.065,.169,.157,.416],
      [-.243,.068,.173,.174,.427],[-.153,.073,.161,.214,.406],[-.119,.086,.137,.293,.366]])
    grille(-.297,.172,.254,.132,.1,s)
    loft('steel',[[-.498,.069,.12,.057,.247],[-.454,.061,.136,.077,.252],
      [-.389,.067,.137,.065,.251]],s)
    block('recess',-.497,.077,.247,.011,.034,.094,s)
    // Couple the thermal module to the aft drive with a protected
    // service trunk, accessible from the rear deck.
    loft('steel',[[-.401,.09,.121,.029,.381],[-.363,.078,.151,.035,.397],
      [-.273,.089,.153,.038,.405],[-.207,.1,.151,.024,.401]],s)
    loft('armor',[[-.381,.11,.143,.022,.385],[-.349,.125,.167,.034,.39],
      [-.293,.131,.167,.033,.394],[-.274,.118,.147,.024,.402]],s)
    if(!far){
      for(const x of [-.261,-.236])disc('trim',x,.15,.405,.006,.006,8,s)
      block('recess',-.321,.165,.394,.043,.004,.018,s)
      block('trim',-.321,.168,.393,.024,.005,.007,s)
      for(const y of [.083,.096])block('steel',-.501,y,.247,.008,.004,.093,s)
      for(const x of [-.374,-.213]){
        block('armor',x,.158,.248,.016,.019,.15,s,.21)
        for(const z of [.201,.294])disc('steel',x,.176,z,.005,.003,8,s)
      }
      // Flexible power conduits bridge the axle access gap.
      for(const z of [.242,.271]){
        disc('recess',-.158,.101,z,.011,.203,10,s,true)
        for(const x of [-.148,-.075,-.022])disc('trim',x,.101,z,.014,.013,10,s,true)
      }
    }

    // Narrow inner mandibles deflect incoming fire past the sight head;
    // a second skin behind each plate absorbs spall.
    cheek('steel',[[.047,.048,.144,.102,.258],[.157,.026,.136,.018,.289],
      [.31,-.016,.093,.036,.253],[.466,-.041,.018,.097,.183]])
    cheek('armor',[[.08,.088,.145,.099,.202],[.168,.059,.156,.021,.265],
      [.284,.039,.125,.043,.247],[.348,.019,.098,.073,.206]])
    cheek('armor',[[.352,.017,.093,.077,.205],[.436,-.044,.045,.086,.178],
      [.507,-.059,-.009,.11,.154]])
    block('glass',.374,.037,.023,.009,.022,.043,s)
    // The sight rail is protected by a shallow wedge-shaped lid.
    loft('steel',[[.152,.14,.159,.017,.067],[.2,.136,.161,.017,.066],
      [.259,.112,.14,.019,.083],[.33,.076,.11,.016,.115]],s)
    if(!far){
      for(const z of [.127,.149]){
        loft('steel',[[.19,.143,.156,.006,z],[.27,.119,.131,.006,z+.029]],s)
      }
      loft('recess',[[.242,.129,.14,.027,.139],[.283,.113,.13,.029,.152]],s)
      for(let i=0;i<4;i++){
        const x=.248+.01*i,y=.139-.0025*i
        block('steel',x,y,.147,.005,.005,.042,s)
      }
    }
    if(!far){
      disc('recess',.375,.049,.022,.013,.009,16,s,true)
      disc('glass',.383,.049,.022,.009,.003,16,s,true)
      block('light',.386,.05,.021,.003,.004,.012,s)
      for(const z of [.116,.176]){
        loft('steel',[[.323,.082,.101,.008,z],[.365,.061,.083,.008,z]],s)
        disc('trim',.329,.098,z,.004,.006,8,s)
      }
    }

    // The wider front track carries the extra armour. Its side shield
    // cantilevers over the return shoes, leaving the idler accessible.
    loft('steel',[[-.077,.066,.114,.038,.387],[.047,.065,.127,.126,.389],
      [.268,.066,.118,.125,.394],[.428,.064,.089,.095,.402],
      [.479,.038,.067,.061,.393]],s)
    cheek('armor',[[-.067,.072,.119,.315,.438],[.004,.066,.157,.266,.501],
      [.11,.067,.178,.269,.521],[.196,.071,.17,.286,.527]])
    cheek('armor',[[.201,.071,.167,.288,.526],[.336,.068,.139,.305,.526],
      [.428,.069,.105,.319,.487],[.499,.024,.062,.337,.422]])
    loft('team',[[.009,.142,.157,.025,.368],[.11,.166,.179,.033,.379],
      [.194,.155,.171,.032,.389]],s,.08)
    loft('team',[[.203,.155,.168,.032,.39],[.336,.13,.14,.028,.404],
      [.419,.101,.11,.015,.399]],s,.08)
    // A cast lip shields the return over the idler. Keep the shoe's
    // normalised radius of .094 free inside the bend, all the way to the
    // free edge where the mud flap can fold back against the shoulder.
    const lip:Die[]=[]
    const steps=far?3:9
    for(let i=0;i<=steps;i++) {
      const a=i*1.415/steps
      const x=.407+.13*Math.sin(a), y=-.098+.176*Math.cos(a)
      lip.push([x,y-.012,y+.032-.009*i/steps,.292+.029*i/steps,.526-.02*i/steps])
    }
    cheek('armor',lip)
    if(!far) {
      for(const z of [.333,.482]){
        loft('steel',[[.421,.075,.095,.017,z],[.475,.048,.087,.018,z],
          [.514,.018,.042,.016,z],[.537,-.06,-.019,.012,z]],s)
        disc('trim',.532,-.029,z,.006,.009,8,s,true)
      }
      block('recess',.537,-.069,.407,.013,.021,.143,s)
    }
    // Flush projector diagnostics and paired position lights tucked
    // under the cheek. Protected sight lines stay below the muzzle.
    loft('steel',[[.425,.055,.103,.033,.407],[.48,.051,.097,.047,.407],
      [.503,.037,.078,.042,.407]],s)
    block('glass',.503,.051,.407,.009,.022,.069,s)
    for(const z of [.39,.424])block('light',.508,.056,z,.003,.009,.019,s)

    // Two articulated shields over the upper track run with a swept
    // lower edge. The hinge rods meet the ends of each armoured cheek.
    loft('recess',[[-.032,.034,.082,.009,.527],[.021,-.03,.114,.009,.527],
      [.302,-.035,.104,.009,.527],[.414,.023,.083,.009,.520]],s)
    for(const [x,end,y] of [[-.028,.168,.108],[.175,.402,.098]]){
      const l=end-x
      loft('steel',[[x,.044,y-.023,.007,.524],[x+l*.24,-.011,y,.016,.535],
        [end-l*.24,-.028,y-.005,.015,.535],[end,.008,y-.026,.008,.534]],s,.25)
      loft('armor',[[x+.02,.046,y-.024,.012,.56],[x+l*.27,.004,y+.003,.014,.543],
        [end-l*.27,-.019,y-.005,.013,.544],[end-.012,.006,y-.023,.012,.540]],s)
      if(far)continue
      for(const v of [x+.054,end-.056]){
        block('steel',v,y-.036,.557,.011,.025,.005,s,.22)
        block('trim',v,y-.033,.560,.004,.006,.003,s)
      }
      disc('steel',x+l*.25,y-.001,.537,.008,l*.47,10,s,true)
    }
    // Smoked radar windows run in the two shoulders, below the gun sweep.
    loft('steel',[[.039,.144,.167,.018,.466],[.066,.142,.179,.032,.465],
      [.113,.141,.178,.033,.462],[.152,.141,.164,.02,.46]],s,.22)
    block('glass',.098,.164,.49,.079,.008,.016,s)
    loft('armor',[[.067,.17,.182,.026,.47],[.117,.169,.18,.034,.464]],s,.24)
    if(far)continue
    // Hardened alignment rails give the nose a continuous directional line.
    loft('steel',[[.021,.151,.16,.011,.335],[.091,.167,.185,.011,.333],
      [.194,.159,.175,.011,.341]],s)
    loft('steel',[[.2,.158,.172,.011,.341],[.328,.128,.144,.011,.36],
      [.405,.104,.119,.007,.364]],s)
    for (const [x,y,z] of [[.092,.179,.332],[.173,.171,.338],[.213,.166,.342],[.37,.126,.362]]){
      block('armor',x,y-.011,z,.018,.017,.036,s,.21)
      disc('trim',x,y+.004,z,.004,.004,8,s)
    }
    // Sloped access door on the front shoulder. The service latch and
    // armour hinge each ride the actual incline, clear of the idler.
    loft('steel',[[.229,.148,.159,.027,.466],[.283,.134,.148,.042,.467],
      [.34,.114,.134,.037,.459]],s)
    loft('armor',[[.241,.149,.163,.019,.466],[.282,.134,.152,.032,.467],
      [.332,.125,.14,.03,.459]],s)
    block('recess',.308,.142,.465,.017,.009,.026,s)
    block('steel',.308,.149,.465,.005,.003,.026,s)
    disc('steel',.239,.159,.446,.008,.022,10,s,true)
    loft('steel',[[.045,.089,.12,.018,.29],[.251,.089,.11,.017,.276],
      [.379,.076,.086,.013,.313]],s)
    // Four visible tie rods across the open trough between the fender
    // and centre armour. Each terminates inside a bolted clevis.
    for(const x of [.12,.22,.322,.387]){
      const y=.122-.12*(x-.1)
      block('steel',x,y-.023,.262,.022,.019,.194,s,.27)
      block('armor',x,y-.023,.291,.031,.025,.029,s,.18)
      disc('trim',x,y,.291,.006,.005,8,s)
    }
  }
}
