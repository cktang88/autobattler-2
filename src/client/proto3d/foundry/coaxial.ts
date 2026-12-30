import type {AirframeTools} from './aviation.ts'
import type {Frame,Point} from './hulls.ts'
import {flightHinge} from './aircraftSkin.ts'
import {rotaryTools} from './rotaryTools.ts'

// Tandem gunship. Both crew stations and the chin drive bolt into a deep
// armored keel. Keep the front glazing low and the upper station far
// enough ahead of the coaxial gear tower to see over the gunner's head.
export function coaxial(tools:AirframeTools,far:boolean,chin:boolean){
  const {loft,shell,disc,block,grille}=tools
  const {pod,jacket,shaft,lens,greenhouse,wheel}=rotaryTools(tools,far)
  const keel:Frame[]=[[-.235,.098,.192,.052],[-.146,.035,.242,.094],
    [-.051,.036,.278,.128],[.078,.013,.268,.134],[.192,.007,.211,.111],
    [.307,.028,.158,.096],[.391,.038,.121,.074],[.465,.041,.092,.037]]
  pod('steel',keel,1,.68)
  jacket('armor',keel.slice(2,7),2.61,3.67,1,.005,.68)
  const sill:Frame[]=[[.048,.153,.272,.094],[.12,.132,.231,.101],
    [.204,.11,.213,.106],[.243,.081,.189,.102],[.278,.074,.153,.096],
    [.367,.069,.131,.086],[.437,.058,.118,.069],[.489,.053,.089,.036]]
  pod('armor',sill,1,.55)
  // Thick center windshield and overhead armor divided at the step.
  greenhouse([[.072,.223,.289,.08],[.103,.219,.336,.084],[.147,.207,.343,.089],
    [.178,.203,.338,.092],[.228,.189,.278,.088],[.263,.167,.215,.076]],[1,3,5])
  greenhouse([[.231,.164,.223,.078],[.26,.151,.251,.087],[.319,.134,.241,.087],
    [.343,.129,.23,.083],[.399,.112,.171,.076],[.438,.105,.127,.061]],[1,3,5])
  // The crew brace their heads below two reinforced access hatches.
  // Leave the inclined windscreens and the side quarters unobstructed.
  pod('armor',[[.082,.278,.326,.049],[.112,.318,.35,.061],
    [.165,.317,.353,.064],[.183,.324,.344,.056]],1,.56,far?6:14)
  pod('steel',[[.235,.19,.24,.062],[.257,.221,.263,.065],
    [.318,.223,.25,.059],[.344,.22,.236,.052]],1,.52,far?6:14)
  if(!far){
    loft('steel',[[.108,.334,.351,.034],[.12,.343,.357,.041],
      [.161,.341,.358,.04],[.172,.338,.351,.036]],1,.2)
    // Rip-out handles sit in the sill of each dark upper quarterlight.
    block('recess',.14,.356,0,.043,.004,.066,1,.2)
    block('glass',.14,.359,0,.034,.003,.056,1,.18)
    block('steel',.121,.357,0,.006,.005,.028,1,.12)
    block('brass',.121,.361,0,.002,.002,.017)
    loft('armor',[[.263,.247,.265,.047],[.282,.249,.263,.048],
      [.316,.238,.254,.044],[.335,.231,.245,.041]],1,.23)
    loft('recess',[[.272,.257,.267,.035],[.289,.252,.265,.036],[.322,.24,.255,.034]])
    loft('glass',[[.277,.259,.268,.03],[.29,.26,.266,.031],[.317,.244,.258,.029]])
    block('steel',.274,.263,0,.005,.005,.029)
    block('brass',.274,.267,0,.002,.002,.017)
    // Shallow armored overhangs shield the stepped windscreens.
    loft('steel',[[.168,.324,.341,.05],[.182,.326,.346,.066],[.19,.323,.334,.058]],1,.18)
    loft('steel',[[.323,.228,.246,.053],[.342,.224,.244,.059],[.353,.22,.234,.054]],1,.18)
  }
  // Rotor gearbox and the drive tunnel between the turbines.
  const doghouse:Frame[]=[[-.227,.128,.197,.07],[-.167,.162,.255,.091],
    [-.077,.203,.284,.105],[-.015,.213,.312,.102],[.044,.241,.321,.086],
    [.073,.233,.31,.079],[.112,.212,.237,.078]]
  pod('armor',doghouse,1,.6)
  disc('steel',.025,.27,0,.064,.045,far?10:24)
  if(!far){
    disc('recess',.025,.303,0,.058,.014,24)
    disc('trim',.025,.315,0,.05,.006,24)
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25
      disc('steel',.025+.032*Math.cos(a),.318,.045*Math.sin(a),.0034,.006,6)
    }
    loft('steel',[[-.142,.245,.269,.046],[-.091,.259,.292,.057],
      [-.048,.262,.299,.054],[-.023,.27,.293,.049]])
    grille(-.081,.294,0,.057,.074,1)
    // Aft compartment keel, fuel service cover and thermal suppressor.
    jacket('armor',keel.slice(0,3),2.04,4.22)
    loft('steel',[[-.255,.106,.149,.048],[-.214,.084,.176,.067],[-.154,.078,.161,.061]])
    block('recess',-.254,.113,0,.007,.03,.073)
    for(const y of [.117,.129,.141])block('steel',-.258,y,0,.006,.004,.072)
  }
  if(chin){
    // The front bulkhead doubles as the bearing cover. The azimuth
    // and elevation drives are part of the moving assembly underneath.
    const cowl:Frame[]=[[.245,.021,.067,.039],[.305,.008,.074,.073],
      [.369,.006,.07,.078],[.418,.017,.053,.059],[.45,.031,.044,.041]]
    pod('steel',cowl,1,.58,far?6:16)
    disc('steel',.349,-.005,0,.061,.024,far?10:24)
    if(!far){
      jacket('armor',cowl.slice(1,4),1.67,2.63,1,.005,.58)
      jacket('armor',cowl.slice(1,4),1.67,2.63,-1,.005,.58)
      disc('trim',.349,.001,0,.063,.006,24)
    }
  }
  // Gimballed rangefinder on the nose, ahead of the ventral gun.
  pod('steel',[[.386,.032,.11,.066],[.431,.031,.12,.076],[.466,.023,.116,.073],
    [.503,.014,.104,.06],[.515,.019,.097,.049]],1,.84,far?8:20)
  pod('recess',[[.497,.013,.106,.063],[.516,.016,.096,.052]],1,.66,far?6:16)
  lens(.517,.055,.014,.029,1,true)
  // A shingled coaming over the sight sheds spray from the rotor and
  // shelters an independent blue-green day channel over the FLIR ball.
  pod('armor',[[.403,.086,.132,.073],[.44,.094,.141,.078],
    [.492,.088,.129,.073],[.528,.087,.105,.062]],1,.57,far?8:16)
  if(!far){
    lens(.517,.069,-.034,.012)
    lens(.515,.036,-.03,.014)
    loft('steel',[[.413,.121,.14,.036],[.448,.119,.157,.048],
      [.495,.101,.149,.045],[.509,.112,.134,.038]],1,.31)
    pod('glass',[[.499,.104,.142,.041],[.515,.107,.136,.037],
      [.519,.109,.132,.031]],1,.52,12)
    block('recess',.515,.114,.012,.006,.014,.018,1,.18)
    block('light',.519,.117,.013,.004,.006,.009,1,.13)
    shaft('steel',[.342,.231,0],[.397,.173,.032],.0023,1,6)
  }

  for(const s of [-1,1]){
    // Ballistic side cheeks form the chine from the seat rails into the
    // nose trunnions. The impulse path stays independent of the windows.
    const shoulder:Frame[]=[[.039,.015,.217,.036,.094],[.129,.011,.185,.036,.112],
      [.207,.011,.157,.029,.108],[.26,.019,.126,.03,.097],
      [.338,.032,.098,.022,.085],[.401,.047,.082,.015,.073],
      [.455,.053,.076,.007,.052]]
    pod('armor',shoulder,s,.53,far?6:16)
    jacket('team',shoulder.slice(0,6),.64,.781,s,.004,.53)
    if(!far){
      jacket('steel',shoulder.slice(1,4),1.04,2.01,s,.005,.53)
      jacket('armor',shoulder.slice(1,4),1.18,1.89,s,.008,.53)
      const door:Frame[]=[[.069,.113,.225,.009,.117],[.119,.138,.212,.013,.116],
        [.189,.118,.195,.016,.116],[.221,.109,.174,.011,.113],
        [.251,.103,.142,.01,.103]]
      pod('steel',door,s,.53,12)
      jacket('armor',door.slice(1,4),1.09,1.93,s,.006,.53)
      shaft('trim',[.173,.16,.136],[.195,.154,.135],.003,s,8)
      // Rear canopy latch and forward armored windscreen posts.
      loft('armor',[[.068,.216,.254,.013,.091],[.104,.208,.235,.014,.095],
        [.194,.184,.218,.012,.1],[.257,.136,.171,.012,.097]],s,.18)
      for(const [a,b,w,z] of [[.096,.119,.222,.087],[.241,.275,.155,.089]]){
        shaft('steel',[a,w,z],[b,w+.063,z-.012],.007,s)
        shaft('trim',[a,w,z],[b-.011,w+.04,z-.006],.004,s)
      }
      shaft('steel',[.173,.32,.068],[.247,.224,.059],.005,s)
      shaft('steel',[.34,.219,.059],[.404,.149,.056],.005,s)
      jacket('steel',shoulder.slice(2,5),2.16,2.33,s,.005,.53)
      for(const x of [.153,.192]){
        shaft('steel',[x,.045,.143],[x,.052,.154],.004,s,8)
        shaft('trim',[x,.12,.138],[x,.127,.149],.004,s,8)
      }
      loft('recess',[[.199,.086,.107,.009,.138],[.227,.074,.11,.01,.134],
        [.248,.075,.094,.008,.128]],s,.19)
      loft('steel',[[.204,.092,.099,.004,.148],[.233,.084,.096,.004,.145]],s)
      // Independent optical warning apertures down each side.
      pod('steel',[[.275,.062,.092,.011,.124],[.303,.041,.103,.021,.117],
        [.349,.044,.089,.017,.106],[.376,.05,.084,.015,.1]],s,.64,12)
      lens(.377,.067,.1,.012,s)
      // Trunnion caps and a cheek on each end of the sight yoke.
      loft('armor',[[.392,.057,.115,.013,.065],[.429,.039,.114,.018,.076],
        [.461,.03,.109,.017,.079],[.49,.054,.098,.009,.072]],s,.3)
      shaft('steel',[.46,.059,.054],[.46,.059,.098],.026,s,20)
      shaft('trim',[.46,.059,.096],[.46,.059,.102],.018,s,14)
      shaft('steel',[.46,.059,.101],[.46,.059,.106],.012,s,8)
      shaft('steel',[.431,.131,.059],[.502,.11,.06],.005,s)
      for(const [x,y,z] of [[.141,.355,.038],[.295,.26,.043]]){
        shaft('steel',[x-.016,y+.002,z],[x+.016,y-.002,z],.004,s,8)
        shaft('trim',[x-.004,y+.001,z],[x+.003,y,z],.0044,s,8)
      }
      // Mechanical lock rail and a small folding cockpit access step.
      loft('steel',[[.097,.203,.219,.009,.098],[.194,.181,.2,.008,.104],
        [.259,.136,.159,.01,.098],[.353,.115,.13,.009,.093],[.417,.1,.113,.006,.071]],s)
      shaft('steel',[.126,.193,.107],[.169,.186,.111],.004,s)
      shaft('steel',[.286,.147,.098],[.323,.139,.099],.004,s)
      shaft('trim',[.132,.194,.107],[.145,.192,.11],.005,s)
      shaft('trim',[.29,.147,.098],[.3,.145,.098],.005,s)
      shaft('steel',[.17,.017,.113],[.236,.02,.121],.004,s)
      shaft('steel',[.236,.02,.121],[.239,.045,.106],.004,s)
    }
    // High-mounted turbines use a continuous rolled intake lip. Their
    // divided, flattened exhausts spill over the two tail booms.
    const nacelle:Frame[]=[[-.229,.158,.227,.027,.158],[-.19,.125,.273,.047,.16],
      [-.086,.117,.296,.069,.168],[.009,.131,.276,.068,.168],
      [.083,.152,.25,.057,.158],[.111,.172,.233,.039,.152]]
    pod('steel',nacelle,s,.76)
    jacket('armor',nacelle.slice(1,5),-.89,1.27,s,.006,.76)
    const intake:Frame[]=[[.081,.156,.253,.058,.161],[.112,.156,.246,.054,.157],
      [.122,.162,.241,.048,.153],[.122,.169,.234,.042,.153],
      [.11,.17,.234,.041,.156],[.092,.175,.229,.038,.155]]
    pod('armor',intake,s,.68,far?8:20)
    pod('recess',[[.092,.173,.229,.04,.154],[.113,.169,.233,.042,.156]],s,.72,far?8:18)
    if(!far){
      for(const k of [-2,-1,0,1,2]){
        const width=.028-k*k*.0018
        shaft('steel',[.114,.202-width,.156+k*.014],[.115,.202+width,.156+k*.014],.0022,s,6)
      }
      jacket('steel',nacelle.slice(1,4),1.41,1.9,s,.009,.76)
      // Separate fire-wall and compressor access doors terminate on the
      // circumferential joints of the flared inlet and the tailpipe.
      for(const i of [2,3]){
        const [x,y,t,r,z]=nacelle[i]
        jacket('steel',[[x-.003,y,t,r,z],[x+.003,y,t,r,z]],-.9,2.22,s,.009,.76)
      }
      const duct:Frame[]=[[.022,.14,.269,.067,.166],[.056,.146,.264,.064,.163],
        [.08,.154,.25,.06,.16]]
      jacket('steel',duct,.323,1.28,s,.009,.76)
      for(let i=0;i<4;i++){
        const x=.035+i*.012
        shaft('steel',[x,.215,.235-x*.08],[x+.006,.26-x*.2,.209-x*.05],.004,s,8)
      }
      jacket('steel',intake.slice(0,2),-.781,2.114,s,.002,.68)
      jacket('trim',intake.slice(1,3),-.84,2.335,s,.002,.68)
      jacket('armor',nacelle.slice(1,4),1.49,1.82,s,.011,.76)
      jacket('team',nacelle.slice(1,4),.33,.51,s,.009,.76)
      pod('steel',[[-.248,.17,.226,.031,.156],[-.197,.134,.264,.046,.161],
        [-.163,.13,.26,.053,.164]],s,.52,16)
      pod('recess',[[-.251,.176,.22,.027,.156],[-.238,.164,.236,.033,.159]],s,.46,12)
      for(let j=0;j<3;j++){
        const y=.181+j*.016
        flightHinge(tools,'load','xy',-.248,y,.56,
          part=>part.block('steel',-.254,y-.002,.156,.016,.005,.049,s))
      }
      loft('steel',[[-.147,.25,.282,.027,.16],[-.114,.259,.304,.032,.167],
        [-.065,.278,.306,.032,.172],[-.032,.274,.287,.026,.171]],s,.32)
      grille(-.094,.304,.167,.048,.048,s)
      // Side armor doubles as a walk-on hinge cover over the exhaust.
      for(const [u,v] of [[-.123,.232],[-.044,.241]]){
        shaft('steel',[u,.191,v-.025],[u,.193,v+.008],.006,s)
        shaft('trim',[u,.193,v+.007],[u,.193,v+.011],.004,s,8)
      }
    }
    // Short anhedral wings with a downward break outside the gun trunnion.
    // Forward portions remain rigid. The aft pair carries separate flaps.
    const ribs=[
      [.083,-.157,.169,.123,.071],[.193,-.139,.123,.122,.049],
      [.275,-.101,.088,.132,.041],[.332,-.095,.034,.134,.026],
      [.405,-.13,-.041,.113,.013]]
    function wing(tag:'armor'|'steel'|'team',rows:number[][],a:number,b:number,height:number,part=tools){
      part.shell(tag,rows.map(([z,l,r,y,h]):Point[]=>{
        function at(q:number,t:number):Point{return [l+q*(r-l),y+h*(.12+Math.sin(Math.PI*q))*t+height,z]}
        const m=a+(b-a)*.63
        return [at(a,-.53),at(m,-.54),at(b,-.47),at(b,.68),at(m,1),at(a,.78)]
      }),s)
    }
    if(far)wing('armor',ribs,0,1,0)
    else{
      // The short folding wing splits at the ordnance pin. Deflect
      // the trailing surfaces to counter the paired guns' pitch kick.
      flightHinge(tools,'charge','xy',-.087,.126,-.23,part=>wing('steel',ribs.slice(0,3),0,.21,-.004,part))
      flightHinge(tools,'travel','xy',-.083,.129,.194,part=>wing('steel',ribs.slice(2),0,.21,-.004,part))
      wing('armor',ribs,.211,.88,0)
      wing('steel',ribs,.884,1,.001)
      wing('team',ribs.slice(2),.619,.759,.006)
      shaft('steel',[-.093,.122,.276],[-.111,.115,.386],.005,s)
      shaft('trim',[-.097,.12,.293],[-.102,.118,.329],.005,s)
      // Folded rear and forward gear inside the lower sponsons.
      for(const [x,y,z,r] of [[.132,.032,.103,.046],[-.1,.043,.097,.039]]){
        wheel(x,y,z,r,s,.654)
        shaft('steel',[x,y,z-.036],[x+.027,y+.051,.086],.012,s)
        const well:Frame[]=[[x-.066,y-.004,y+.025,.023,.089],
          [x-.023,y-.028,y+.058,.042,.107],[x+.023,y-.029,y+.054,.042,.109],
          [x+.057,y-.009,y+.02,.022,.1]]
        pod('steel',well,s,.67,12)
        jacket('armor',well,1.36,2.511,s,.004,.67)
        shaft('steel',[x-.018,y-.008,.152],[x+.018,y-.009,.154],.003,s)
      }
    }
    const tip:Frame[]=[[-.146,.101,.131,.009,.406],[-.121,.089,.149,.022,.404],
      [-.081,.091,.144,.024,.405],[-.042,.102,.132,.013,.406]]
    pod('steel',tip,s,.66,far?6:14)
    if(!far){
      jacket('armor',tip,-1.14,1.43,s,.004,.66)
      disc('light',-.043,.117,.406,.007,.006,10,s,true)
      disc('trim',-.147,.116,.411,.006,.036,10,s,true)
      shaft('steel',[-.129,.123,.408],[-.159,.175,.423],.004,s)
    }
    // Below-wing thrust webs support paired stores through a long chord;
    // the seat hardpoint and any moving gun come from the actual loadout.
    const saddle:Frame[]=[[-.135,.086,.127,.012,.294],[-.098,.065,.148,.035,.3],
      [-.005,.063,.143,.039,.301],[.043,.069,.129,.034,.3],[.083,.082,.104,.018,.295]]
    pod('steel',saddle,s,.68,far?6:14)
    if(!far){
      jacket('armor',saddle.slice(1),1.15,2.31,s,.004,.68)
      block('recess',-.009,.091,.342,.056,.026,.005,s)
      block('steel',-.009,.095,.344,.041,.015,.005,s)
      for(const k of [-1,1])shaft('trim',[k*.028-.018,.082,.333],[k*.028-.018,.082,.347],.004,s)
    }

    // High split tail. Long tapered box beams support a common cross-spar
    // aft of the rotor sweep. Offset fins clear both tail weapon pads.
    const boom:Frame[]=[[-.523,.161,.201,.012,.234],[-.469,.146,.236,.027,.225],
      [-.399,.132,.225,.034,.216],[-.29,.096,.177,.032,.199],
      [-.16,.072,.172,.048,.161],[-.074,.074,.158,.062,.129]]
    pod('steel',boom,s,.61,far?6:16)
    jacket('armor',boom.slice(1,5),-.94,1.38,s,.004,.61)
    const ribsTail=[[0,-.504,-.43],[.12,-.478,-.409],[.193,-.469,-.395],
      [.225,-.48,-.389],[.279,-.503,-.434]]
    function elevator(tag:'armor'|'steel'|'team',lo:number,hi:number,ribs:number[][],lift=0){
      shell(tag,ribs.map(([z,a,b]):Point[]=>{
        const skin=(t:number,f:number):Point=>[a+(b-a)*t,.195+(.005+.013*Math.sin(Math.PI*t))*f+lift,z]
        const mid=(lo+hi)*.5
        return [skin(lo,-.6),skin(mid,-.63),skin(hi,-.5),skin(hi,.6),skin(mid,1),skin(lo,.72)]
      }),s)
    }
    if(far)elevator('steel',0,1,ribsTail)
    else{
      elevator('armor',0,.23,ribsTail,-.002)
      elevator('steel',.236,.873,ribsTail)
      elevator('armor',.873,1,ribsTail)
      elevator('team',.338,.476,ribsTail.slice(0,3),.005)
      for(const z of [.036,.134]){
        const x=z<.1?-.478:-.459
        shaft('steel',[x-.014,.202,z],[x+.022,.214,z],.004,s,8)
        shaft('trim',[x-.005,.203,z],[x+.004,.208,z],.005,s,8)
      }
    }
    const rudder=[[.155,-.523,-.413,.247],[.208,-.539,-.403,.262],
      [.295,-.583,-.473,.306],[.338,-.591,-.525,.331]]
    shell('armor',rudder.map(([h,a,b,z])=>[[a,h,z+.005],[b-.031,h,z+.011],[b,h,z],
      [b-.024,h,z-.009],[a,h,z-.004]]),s)
    if(!far){
      jacket('team',boom.slice(1,4),.862,1.138,s,.008,.61)
      shaft('steel',[-.508,.184,.268],[-.56,.329,.334],.006,s)
      shaft('trim',[-.54,.272,.307],[-.549,.302,.324],.004,s)
      pod('steel',[[-.601,.332,.348,.006,.333],[-.583,.326,.351,.012,.332],
        [-.522,.328,.346,.007,.328]],s,.75,12)
      disc('light',-.604,.34,.333,.004,.007,8,s,true)
      loft('armor',[[-.495,.192,.229,.016,.231],[-.446,.176,.24,.03,.222],
        [-.37,.171,.206,.026,.211]],s,.32)
      block('steel',-.46,.236,.218,.039,.006,.035,s,.22)
      block('armor',-.46,.241,.219,.031,.006,.026,s,.16)
      shaft('steel',[-.395,.184,.247],[-.242,.139,.22],.005,s)
      shaft('trim',[-.363,.176,.244],[-.344,.169,.239],.006,s)
      // Hinged trim tab at the end of each fin and two spar covers.
      loft('steel',[[-.588,.32,.337,.006,.329],[-.574,.291,.338,.01,.322],
        [-.54,.234,.266,.008,.285],[-.513,.179,.212,.009,.258]],s)
      loft('team',[[-.58,.301,.31,.006,.322],[-.535,.299,.313,.012,.319],
        [-.496,.302,.31,.009,.315]],s,.21)
    }
  }
}
