import {trackedBeds} from '../../../shared/mountgeo.ts'
import {coachwork} from './coachwork.ts'
import type {Frame,Point,Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'

const up:Point=[0,1,0],out:Point=[0,0,1]
const sides=[-1,1]

// The lower cradle ends just behind the crosshead. Leave a real channel
// between the rails for the working tool and its two moving wear shoes.
export function breacher(h:Tooling,far:boolean,offset:boolean){
  h.loft('steel',[[-.499,.014,.078,.132],[-.401,-.089,.148,.285],
    [-.16,-.122,.194,.348],[-.043,-.126,.165,.345],[.052,-.116,.039,.314],
    [.153,-.096,-.014,.301],[.216,-.067,-.045,.248]],1,.214)
  h.loft('recess',[[-.437,.055,.152,.156],[-.326,.071,.186,.264],
    [-.194,.046,.213,.322],[-.084,.037,.208,.327],[.024,.014,.138,.222]])
  for(const s of sides){
    arm(h,s,far,offset && s<0)
    cooler(h,s,far,offset)
  }
  powerUnit(h,far,offset)
  if(offset) projectorWell(h,far)
  else doghouse(h,far)
}

// Each side is a continuous boxed spar rising above the sprocket, a
// replaceable cheek over the idler and three sections of stand-off skirt.
function arm(h:Tooling,s:number,far:boolean,low:boolean){
  const {loft,block}=h, {plate,fixing,rod}=coachwork(h,far)
  const high=(y:number)=>low?y*.80:y
  loft('steel',[[-.486,.032,.109,.052,.339],[-.409,.032,.151,.104,.371],
    [-.26,.039,.157,.122,.361],[-.044,.052,.176,.129,.349],
    [.113,.039,.154,.124,.366],[.25,.024,.15,.118,.365],
    [.38,.013,.097,.092,.342],[.471,-.067,.047,.076,.321],
    [.53,-.157,-.043,.038,.282]],s,.18)
  loft('steel',[[-.41,-.025,.075,.022,.45],[-.303,-.072,.112,.027,.465],
    [.173,-.086,.132,.028,.464],[.342,-.029,.092,.016,.458]],s)
  const side=(tag:Surface,pts:[number,number][],depth:number=.018,z=.479)=>{
    plate(tag,pts.map(([x,y])=>[x,y,z]),out,depth,s,.005)
  }
  side('armor',[[-.411,.053],[-.348,.103],[-.216,.112],[-.173,.051],
    [-.207,-.047],[-.275,-.071],[-.374,-.022]])
  side('armor',[[-.204,.112],[-.022,.115],[.026,.041],[-.004,-.079],
    [-.193,-.056],[-.16,.05]])
  side('armor',[[-.011,.117],[.182,.132],[.252,.075],[.203,-.042],
    [.146,-.074],[.008,-.081],[.042,.04]])
  side('steel',[[.22,-.029],[.267,.071],[.215,.119],[.291,.112],[.364,.049],
    [.326,.007]],.013,.478)

  // The upper crown draws inward twice, first at the compressor opening,
  // then around the front wheel. A break over the idler lets the shroud
  // lift off without disturbing the main hydraulic lines.
  const cap=(tag:Surface,frames:Frame[])=>loft(tag,frames.map(([x,b,t,r,z])=>
    [x,b,high(t),r,z]),s,.23)
  cap('armor',[[-.31,.099,.21,.093,.36],[-.245,.102,.231,.11,.357],
    [-.205,.105,.235,.086,.385],[-.139,.109,.239,.053,.413],
    [-.019,.115,.242,.061,.412],[.05,.113,.241,.093,.388],
    [.113,.094,.242,.115,.366]])
  cap('team',[[.109,.086,.243,.115,.367],[.161,.09,.232,.115,.366]])
  cap('armor',[[.158,.092,.231,.115,.365],[.212,.091,.22,.115,.364],
    [.313,.075,.175,.107,.358],[.355,.06,.152,.097,.347]])
  side('team',[[.104,.124],[.159,.128],[.127,-.077],[.062,-.079]],.004,.497)
  plate('team',[[.109,high(.218),.482],[.16,high(.206),.48],
    [.159,.125,.498],[.104,.121,.498]],out,.004,s)
  loft('steel',[[.249,-.035,.069,.082,.333],[.383,-.076,.116,.091,.334],
    [.468,-.156,.01,.084,.319],[.535,-.18,-.076,.05,.283]],s,.22)
  cap('armor',[[.36,.003,.15,.096,.346],[.406,-.029,.117,.091,.339],
    [.47,-.097,.042,.082,.326],[.529,-.173,-.046,.061,.301],
    [.553,-.173,-.104,.036,.272]])
  // Tungsten edge just outside each translating toe. The forefoot ends
  // short of the tip of the tool throughout its travel.
  loft('steel',[[.472,-.156,-.093,.068,.302],[.532,-.181,-.109,.055,.29],
    [.561,-.186,-.153,.034,.27]],s,.18)
  block('recess',.486,.001,.329,.016,.031,.075,s,.21)
  block('light',.498,.009,.329,.007,.011,.054,s)
  if(far)return
  // An inspection panel sits down in the filler's shallow rebate.
  // Cut the two covers along different inclines on either side of the
  // band. The seams terminate at steel piano hinges under the lip.
  const cover=(corners:[number,number][],y:(x:number)=>number)=>{
    const points=corners.map(([x,z]):Point=>[x,high(y(x)),z])
    plate('steel',points,up,.004,s,.001)
    const cx=corners.reduce((a,p)=>a+p[0],0)/corners.length
    const cz=corners.reduce((a,p)=>a+p[1],0)/corners.length
    plate('armor',points.map(([x,v,z])=>[x+(cx-x)*.045,v+.003,z+(cz-z)*.09]),up,.004,s,.002)
  }
  cover([[-.116,.399],[-.089,.383],[.018,.363],[.079,.363],[.092,.396],
    [.074,.437],[-.089,.438],[-.116,.427]],x=>.241+.016*x)
  cover([[.192,.302],[.246,.288],[.314,.296],[.329,.326],[.293,.4],
    [.196,.424],[.18,.406]],x=>.299-.389*x)
  for(const [x,y] of [[-.09,.244],[.066,.246],[.226,.214],[.297,.185]]){
    const z=x>.1?.331:.412
    block('steel',x,high(y)+.002,z,.017,.007,.031,s,.21)
    rod('trim',[x,high(y)+.009,z-.009],[x,high(y)+.009,z+.009],.003,s,7)
  }
  // The removable center skirt wraps a roller inspection slot. The
  // back grate extends through the bottom corner of the rear plate.
  side('steel',[[-.364,.014],[-.31,.046],[-.231,.039],[-.234,-.023],[-.302,-.039],[-.357,-.01]],.009,.495)
  side('recess',[[-.341,.009],[-.318,.033],[-.25,.027],[-.255,-.012],[-.309,-.022],[-.34,-.005]],.008,.5)
  for(let j=0;j<4;j++){
    const x=-.325+j*.019
    rod('steel',[x-.007,-.013,.509],[x+.011,.029,.509],.005,s,7)
  }
  side('steel',[[-.122,.052],[-.048,.056],[-.023,.02],[-.036,-.036],[-.116,-.033],[-.139,.013]],.011,.496)
  side('armor',[[-.119,.045],[-.055,.049],[-.031,.02],[-.043,-.027],[-.113,-.028],[-.131,.011]],.01,.501)
  rod('steel',[-.104,.022,.513],[-.068,.022,.513],.005,s,9)
  for(const x of [-.109,-.062])rod('trim',[x,.015,.511],[x,.015,.518],.006,s,7)
  for(const [x,y] of [[-.32,.079],[-.233,.074],[-.126,.079],[-.046,.082],
    [.041,.073],[.181,.076],[.246,.046]]){
    block('steel',x,y-.016,.498,.022,.032,.006,s,.19)
    block('recess',x,y-.011,.501,.013,.023,.003,s,.14)
    rod('trim',[x+.001,y-.007,.507],[x+.001,y+.006,.507],.004,s,7)
    rod('steel',[x-.007,y+.008,.508],[x+.008,y+.008,.508],.004,s,7)
  }
  for(const x of [-.3,-.1,.145]){
    rod('steel',[x-.024,.118,.473],[x+.024,.118,.473],.011,s,10)
    rod('trim',[x-.009,.118,.473],[x+.009,.118,.473],.012,s,10)
  }
  const shackle:Point[]=[[.456,-.065,.392],[.461,-.03,.396],[.475,-.033,.393],
    [.483,-.061,.39],[.476,-.085,.392],[.46,-.089,.395],[.456,-.065,.392]]
  rod('steel',[.451,-.061,.362],[.459,-.062,.404],.014,s)
  for(let i=1;i<shackle.length;i++)rod('brass',shackle[i-1],shackle[i],.005,s,8)
  for(const x of [-.367,-.238,-.048,.165,.224])fixing([x,-.024,.498],out,.006,s)
}

// An air path from the raised mouth through a fin pack into the final
// drives. The slats are hinged in lightMechanisms. The lower projector
// installation needs a shallower intake under its traverse envelope.
function cooler(h:Tooling,s:number,far:boolean,gun:boolean){
  const {loft,block}=h, {rod,fixing,plate}=coachwork(h,far)
  const t=gun?.228:.347, w=gun?.163:.177
  loft('steel',[[-.511,.061,.134,.056,.287],[-.462,.052,.16,.108,.316],
    [-.31,.091,.208,.131,.321],[-.22,.089,.19,.144,.309]],s,.19)
  loft('armor',[[-.482,.104,t-.064,.062,.308],[-.434,.12,t-.005,.097,.313],
    [-.346,.146,t,.113,.317],[-.328,.142,t-.004,.112,.317]],s,.17)
  // Recessed intake face and two thin folded sides.
  loft('recess',[[-.351,.153,t-.012,.092,.316],[-.327,.149,t-.009,.092,.316],
    [-.237,.127,w+.012,.088,.316]],s,.08)
  for(const j of sides){
    const z=.316+j*.097
    loft('armor',[[-.369,.148,t-.007,.016,z],[-.328,.149,t-.005,.018,z],
      [-.248,.13,w+.026,.021,z],[-.219,.137,w+.01,.015,z]],s,.22)
  }
  loft('steel',[[-.269,.144,w+.009,.108,.316],[-.223,.153,w+.018,.113,.316],
    [-.208,.125,w+.004,.093,.323]],s,.15)
  const vent=(tag:Surface,x:number,y:number,r:number,end:number)=>
    rod(tag,[x,y,.294],[end,y,.294],r,s,far?9:22,r*.91)
  vent('steel',-.446,.097,.054,-.504)
  vent('recess',-.5,.097,.041,-.509)
  block('recess',-.474,.128,.36,.026,.033,.062,s,.1)
  block('heat',-.487,.137,.36,.006,.011,.046,s)
  if(far){
    for(let j=0;j<3;j++){
      const x=-.327+j*.031, y=t-.007-(t-w)*j*.294
      rod('steel',[x,y,.225],[x,y,.407],.009,s,6)
    }
    return
  }
  plate('steel',[[-.457,t-.029,.31],[-.432,t-.004,.236],[-.369,t+.001,.222],
    [-.356,t+.001,.384],[-.415,t-.003,.399]],up,.006,s,.003)
  rod('steel',[-.342,t-.002,.211],[-.342,t-.002,.42],.011,s,10)
  for(const z of [.261,.374]){
    fixing([-.401,t+.002,z],up,.006,s)
    rod('steel',[-.481,.078,z],[-.518,.074,z],.012,s,10)
  }
  for(const y of [.075,.09,.105,.12])rod('steel',[-.509,y,.264],[-.509,y,.324],.004,s,6)
  for(const a of [.448,.407,.362]){
    fixing([-a,t-.066,a>.42?.414:.431],out,.005,s)
  }
  for(const z of [.216,.416])rod('steel',[-.278,w+.026,z],[-.214,w+.019,z+.014],.007,s,8)
}

// A narrow removable spine between the two fan cases. Lower the whole
// installation for the rotating projector. Leave its bellows stroke free.
function powerUnit(h:Tooling,far:boolean,gun:boolean){
  const {loft,disc,block}=h, {fixing,rod}=coachwork(h,far)
  const t=gun?.224:.257,n=far?8:20
  loft('steel',[[-.526,.058,t-.048,.075],[-.471,.063,t-.013,.114],
    [-.344,.121,t,.122],[-.223,.134,t-.005,.125]],1,.15)
  loft('recess',[[-.482,t-.019,t-.006,.071],[-.297,t-.021,t+.005,.085]])
  h.grille(-.421,t,.001,.091,.133,1)
  for(const s of sides){
    loft('steel',[[-.489,t-.037,t+.009,.012,.085],[-.295,t-.015,t+.012,.012,.098]],s)
    // A pass-through for the recovery eye. Both legs seat in a casting.
    block('steel',-.483,t-.024,.044,.064,.027,.047,s,.15)
    const eye:Point[]=[[-.492,t-.012,.044],[-.492,t+.022,.044],
      [-.492,t+.039,.031],[-.492,t+.039,0]]
    for(let j=1;j<eye.length;j++)rod('steel',eye[j-1],eye[j],.012,s,far?6:12)
    loft('steel',[[-.444,.123,.166,.084,.176],[-.313,.132,.186,.088,.182],
      [-.254,.086,.198,.061,.163]],s)
    if(!far){
      for(const z of [.122,.18]){
        rod('recess',[-.454,.17,z],[-.242,.194,z],.022,s)
        rod('trim',[-.436,.184,z],[-.217,.209,z],.011,s)
        for(const x of [-.41,-.31]){
          const a=.186+(x+.41)*.111
          rod('steel',[x,a,z],[x+.017,a+.002,z],.018,s)
        }
      }
      block('steel',-.46,.127,.145,.079,.052,.109,s,.16)
      rod('recess',[-.484,.133,.145],[-.511,.133,.145],.037,s,n)
      for(const y of [.116,.134,.152])rod('steel',[-.511,y,.119],[-.511,y,.171],.005,s)
    }
  }
  disc('steel',-.322,t-.011,0,.057,.026,n)
  disc('armor',-.322,t+.012,0,.046,.011,n)
  if(far)return
  for(let j=0;j<8;j++){
    const a=Math.PI*(j+.5)/4
    fixing([-.322+.038*Math.sin(a),t+.023,.038*Math.cos(a)],up,.005)
  }
  block('steel',-.322,t+.019,0,.036,.009,.007,1,.1)
}

function doghouse(h:Tooling,far:boolean){
  const {loft,disc}=h,{plate,rod,fixing}=coachwork(h,far)
  const n=far?8:22
  // A single butterfly casting with a spine and two separate service
  // doors. Its leading lip overhangs the sloped optical block below.
  loft('steel',[[-.294,.137,.241,.077],[-.223,.128,.316,.124],
    [-.113,.125,.316,.179],[-.039,.128,.307,.128],[.033,.085,.249,.045]])
  loft('recess',[[-.14,.24,.298,.142],[-.057,.238,.314,.136],
    [.002,.239,.307,.084],[.025,.24,.296,.05]])
  loft('glass',[[-.094,.253,.299,.134],[-.038,.252,.302,.128],
    [.004,.247,.292,.085],[.031,.251,.291,.045]],1,.12)
  const frames=[
    [-.27,.275,.353,.086],[-.226,.302,.386,.119],[-.152,.307,.403,.165],
    [-.094,.302,.398,.196],[-.051,.302,.386,.16],[-.032,.298,.38,.117],
    [.024,.288,.354,.069],[.046,.287,.337,.031],[.049,.302,.325,.017]
  ]
  h.shell('armor',frames.map(([x,b,t,r])=>{
    const y=t-r*.25
    return [[x,b,-r+.012],[x,b+.011,-r],[x,Math.max(b+.013,y-.012),-r],[x,y,-r+.012],
      [x,t,-.009],[x,t,.009],[x,y,r-.012],[x,Math.max(b+.013,y-.012),r],
      [x,b+.011,r],[x,b,r-.012]]
  }))
  for(const s of sides){
    const near=(z:number)=>.405-.25*z
    const door=(z:number,x:number):Point=>[x,near(z)+Math.min(0,(x+.154)*.25,-(x+.137)*.15),z]
    plate('recess',[door(.026,-.228),door(.091,-.207),door(.151,-.118),
      door(.107,-.079),door(.049,-.061),door(.024,-.079)],up,.007,s,.003)
    plate('armor',[door(.032,-.219),door(.085,-.198),door(.143,-.12),
      door(.101,-.084),door(.049,-.067),door(.03,-.082)],up,.011,s,.005)
    // A compressor scroll, armored pressure coupling and two bent
    // returns sit below the edges of the visor, away from the cutter.
    loft('steel',[[-.269,.109,.196,.058,.202],[-.174,.088,.214,.107,.231],
      [-.034,.061,.154,.094,.247],[.074,.021,.132,.071,.231]],s)
    for(const [x,a,b,r] of [[-.176,.202,.065,.068],[-.134,.221,.049,.064]]){
      rod('steel',[x,a,.304],[x+b,a,.304],r,s,n,r*.81)
    }
    for(const [x,r] of [[-.103,.069],[-.074,.064],[-.05,.055],[-.019,.032]]){
      rod('steel',[x-.017,.206,.309],[x,.206,.309],r,s,n,r*.86)
    }
    disc('recess',-.024,.206,.309,.031,.011,n,s,true)
    disc('trim',-.012,.206,.309,.016,.008,n,s,true)
    for(let k=0;k<2;k++){
      const z=k*.045
      const pipe:Point[]=[[-.233,.188,.136+z],[-.196,.227,.149+z],
        [-.077,.225,.193+z],[-.013,.211,.179+z],[.04,.207,.193+z],[.10,.205,.193+z]]
      for(let i=1;i<pipe.length;i++)rod('trim',pipe[i-1],pipe[i],.015,s,far?6:12)
      rod('steel',[.048,.207,.193+z],[.083,.205,.193+z],.024,s,n)
      rod('steel',[-.135,.226,.169+z],[-.117,.226,.178+z],.022,s,n)
      if(!far)rod('brass',[-.066,.222,.19+z],[-.058,.22,.189+z],.018,s,12)
    }
    if(far)continue
    fixing([-.125,.387,.093],up,.006,s)
    fixing([-.183,.394,.051],up,.005,s)
    rod('steel',[-.091,.229,.331],[-.038,.227,.342],.009,s)
    rod('trim',[-.038,.227,.342],[.019,.178,.331],.008,s)
    rod('steel',[-.239,.277,.144],[-.208,.297,.161],.011,s)
    rod('steel',[-.22,.274,.202],[-.174,.241,.285],.012,s)
  }
}

// Ranged sister. The projector uses the rearmost transverse gusset for
// its left cheek and a baffled pressure vessel on the opposite shoulder.
function projectorWell(h:Tooling,far:boolean){
  const {loft,grille,block}=h, {rod,fixing,plate}=coachwork(h,far)
  const n=far?9:24
  const x=trackedBeds.crab.ring,z=trackedBeds.crab.gunSide
  loft('steel',[[-.182,.097,.194,.113,z],[-.02,.055,.214,.231,z],
    [.219,.015,.21,.213,z],[.362,.006,.117,.118,z],[.489,-.03,.004,.063,z]])
  loft('armor',[[.065,.041,.17,.128,.172],[.153,.034,.217,.123,.176],
    [.315,.026,.148,.116,.177],[.452,-.045,.051,.045,.169]],1,.2)
  grille(.153,.22,.171,.122,.137,1)
  // The bearing sits down inside a welded plinth. The two outboard
  // braces wrap the final drive and carry the load into the left track.
  // Stay under the swivelling feed loop even at maximum depression.
  loft('steel',[[-.078,.128,.164,.12,z],[-.011,.096,.215,.206,z],
    [.162,.067,.218,.229,z],[.271,.051,.184,.19,z],[.373,.018,.098,.123,z]],1,.23)
  const race=(a:number,r:number,y:number):Point=>[x+.7174*r*Math.sin(a),y,z+r*Math.cos(a)]
  const band=(tag:Surface,...profile:[number,number][])=>{
    h.shell(tag,profile.map(([r,y])=>Array.from({length:n*2},(_,i)=>race(Math.PI*i/n,r,y))))
  }
  band('steel',[.221,.163],[.209,.202],[.196,.214])
  band('recess',[.192,.209],[.189,.218])
  band('steel',[.172,.215],[.169,.224],[.158,.228])
  band('rubber',[.148,.224],[.141,.231])
  for(const a of [.33,1.17,2.04,2.81,3.58,4.35,5.17,5.87]){
    // Segment joints are deliberate service breaks in the outer race.
    // Each keeper is stepped up from the sloping skirt to the captive lip.
    const end=a>5.5?.279:.32
    const sector=(r:number,y:number,d:number):Point[]=>[
      race(a-d,r,y),race(a,r+.006,y),race(a+d,r,y),
      race(a+d*.92,.171,y),race(a-d*.92,.171,y),
    ]
    h.shell('steel',[sector(.239,.181,end),sector(.218,.208,end),sector(.214,.216,end-.025)])
    if(far)continue
    for(const b of [a-.166,a+.166])fixing(race(b,.195,.216),up,.008)
  }
  for(const side of [-1,1]){
    const c=side*.085
    loft('armor',[[.073+c,.105,.181,.055,.354],[.109+c,.113,.207,.068,.351],
      [.162+c,.112,.205,.065,.342],[.19+c,.102,.154,.054,.337]],-1,.23)
    if(far)continue
    plate('recess',[[.1+c,.202,-.357],[.113+c,.206,-.38],
      [.154+c,.204,-.378],[.159+c,.202,-.356]],up,.004)
    fixing([.133+c,.21,-.369],up,.009)
  }
  if(!far){
    // Two narrow pressure lines leave the fixed side of the union
    // and enter the access cover behind the gun.
    for(const r of [.226,.244]){
      const points:Point[]=[[-.126,.254,z+r*.4],[-.07,.257,z+r*.41],
        race(-1.05,r,.224),race(-.64,r,.222),race(-.24,r,.204)]
      for(let i=1;i<points.length;i++)rod('trim',points[i-1],points[i],.005)
      rod('steel',points[0],points[1],.01)
    }
  }
  // Fixed feed bay below the swivelling receiver. The paired plungers
  // run aft under the brow. A horseshoe shield joins the shoulder rail.
  loft('steel',[[-.257,.113,.194,.079,.221],[-.171,.126,.213,.12,.225],
    [-.062,.103,.182,.124,.214],[.015,.096,.17,.073,.214]],-1,.21)
  loft('armor',[[-.238,.149,.202,.04,.253],[-.184,.164,.235,.048,.26],
    [-.127,.159,.239,.043,.267],[-.086,.15,.206,.021,.277]],-1,.18)
  for(const q of [0,.053]){
    const z=.122+q
    rod('steel',[-.247,.191,z],[-.101,.216,z],.029,-1,n,.025)
    rod('trim',[-.115,.212,z],[-.02,.19,z-.009],.017,-1,n)
    rod('steel',[-.04,.196,z-.008],[.012,.178,z-.009],.021,-1,n)
    if(far)continue
    for(const x of [-.196,-.141]){
      const y=.191+(x+.247)*.15
      rod('trim',[x,y,z],[x+.01,y+.001,z],.029,-1,12)
    }
    fixing([-.169,.236,.24+q],up,.008,-1)
  }
  if(!far){
    rod('steel',[-.182,.205,.312],[-.028,.164,.288],.013,-1,13)
    rod('trim',[-.083,.186,.297],[.046,.156,.289],.008,-1,11)
    for(const x of [-.137,-.092,-.047])rod('steel',[x,.144,.223],[x+.031,.206,.253],.009,-1)
  }
  // A low slit covers the approach below the gun's swept volume. The
  // brow overhangs the glazing and leaves room for the booster pipes.
  loft('steel',[[-.261,.123,.218,.061,.061],[-.194,.119,.244,.151,.044],
    [-.043,.104,.241,.162,.066],[.048,.067,.158,.082,.089]])
  loft('glass',[[-.104,.196,.254,.104,.069],[-.027,.198,.248,.113,.073],
    [.001,.188,.224,.073,.092]])
  loft('armor',[[-.268,.185,.249,.093,.044],[-.206,.219,.279,.127,.045],
    [-.122,.239,.274,.15,.049],[-.037,.232,.261,.114,.074],
    [.014,.212,.231,.047,.081]],1,.19)
  plate('steel',[[-.199,.281,-.021],[-.163,.278,-.036],[-.088,.271,.016],
    [-.091,.271,.087],[-.174,.279,.091],[-.208,.281,.062]],up,.005)
  // Use the opposite flank for a shielded cylinder instead of extending
  // the casemate across the whole roof. Two bands bind it to the rail.
  loft('recess',[[-.244,.144,.183,.065,.284],[-.186,.109,.219,.122,.277],
    [.089,.055,.203,.12,.258],[.211,.032,.175,.087,.242]],1,.19)
  const p=(x:number):Point=>[x,.209-.059*x,.276]
  for(const [a,b,r,end,tag] of [
    [-.226,-.194,.047,.068,'steel'],[-.194,.073,.068,.068,'steel'],
    [.073,.11,.068,.044,'armor'],[.109,.142,.044,.028,'steel']
  ] as const)rod(tag,p(a),p(b),r,1,n,end)
  for(const x of [-.16,.028]){
    rod('armor',p(x),p(x+.025),.075,1,n)
    rod('steel',[x+.012,.182,.203],[x+.012,.258,.226],.013)
  }
  loft('armor',[[-.193,.104,.239,.037,.375],[-.076,.099,.268,.035,.374],
    [.028,.16,.247,.049,.365],[.082,.147,.201,.047,.366]],1,.24)
  for(const q of [0,.027]){
    const path:Point[]=[[.115,.204,.277+q],[.181,.204,.277+q],[.228,.178,.252+q],
      [.245,.173,.169+q],[.195,.191,.077+q],[.182,.19,.042+q]]
    for(let i=1;i<path.length;i++)rod('trim',path[i-1],path[i],.01,1,far?6:12)
    if(!far)rod('steel',path[0],path[1],.015)
  }
  // Angled lower armor closes under the ring and leaves two tow pockets.
  for(const s of sides){
    loft('steel',[[.219,-.093,.067,.152,.164],[.341,-.089,.022,.156,.165],
      [.474,-.166,-.059,.089,.195],[.516,-.168,-.127,.052,.217]],s,.148)
    loft('armor',[[.236,-.023,.137,.128,.155],[.336,-.042,.089,.13,.158],
      [.439,-.132,-.031,.081,.201],[.497,-.161,-.102,.052,.218]],s,.18)
    if(far)continue
    rod('steel',[.33,.078,.121],[.457,-.066,.176],.011,s)
    fixing([.393,.023,.213],[1,1,0],.008,s)
    fixing([.428,-.017,.217],[1,1,0],.008,s)
  }
  if(far)return
  for(const q of [-.011,.079])fixing([-.179,.281,q],up,.006)
  for(const x of [-.177,-.027]){
    rod('steel',[x,.249,.332],[x,.253,.383],.008)
    fixing([x,.251,.35],up,.006)
  }
  block('steel',-.109,.258,.182,.068,.015,.057,1,.14)
}
