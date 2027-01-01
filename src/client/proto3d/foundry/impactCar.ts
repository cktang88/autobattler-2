// A nose-drive conversion for the Scout. The two longitudinal castings
// stop inboard of the wishbone pick-ups. The lower cassette is sprung
// with the chassis. Its bright rods stay in the glands even at full throw.
import { makeShell, type Frame } from './hulls.ts'
import { coachwork } from './coachwork.ts'

// A low tooth can pass under a raised shoe. The raked armor behind
// it is also a working face, shared with the contact probe.
export const ramCrown:Frame[]=[
  [.561,.013,.054,.062],[.61,.034,.082,.084],
  [.65,.044,.078,.051],[.684,.026,.056,.025],
]

export const impactCar = (far:boolean) => {
  const base = makeShell(far), slide = makeShell(far)
  const h=base.tools, head=slide.tools
  const {rod,plate,fixing}=coachwork(h,far)
  const piston=coachwork(head,far)
  const n=far?8:20
  // Use the empty roof race for a hooded stereoscopic rangefinder.
  h.disc('steel',0,.216,0,.1,.02,n)
  h.loft('armor',[[-.123,.209,.228,.051],[-.074,.212,.264,.076],
    [.026,.215,.277,.082],[.065,.223,.266,.076],[.086,.239,.254,.067]],1,.24)
  h.loft('recess',[[.069,.228,.259,.056],[.087,.234,.257,.053]])
  h.block('glass',.088,.237,0,.004,.015,.085)
  // Shaped keel and replaceable heel guard under the rams.
  h.loft('steel',[[.174,-.096,-.03,.102],[.354,-.086,.041,.163],
    [.463,-.072,.032,.17],[.503,-.054,.011,.141]])
  h.loft('recess',[[.474,-.064,-.014,.141],[.534,-.052,-.01,.129]])
  h.loft('armor',[[.371,-.097,-.086,.136],[.492,-.072,-.054,.15],[.545,-.046,-.024,.114]])
  // The moving anvil is bowed to put the centre tooth into contact first.
  head.loft('steel',[[.53,-.04,.019,.068],[.573,-.057,.052,.165],[.606,-.052,.067,.149],
    [.66,-.023,.059,.073],[.683,-.02,.045,.045]])
  head.loft('armor',ramCrown)
  head.loft('steel',[[.625,-.016,.064,.037],[.697,-.009,.052,.036],
    [.738,.008,.039,.023],[.763,.018,.032,.012]])
  head.loft('trim',[[.731,.026,.042,.023],[.765,.019,.033,.011]])
  const z=.134
  for(const s of [-1,1]){
    h.block('light',.09,.239,.041,.003,.009,.012,s)
    h.loft('steel',[[.154,-.064,.051,.029,.129],[.245,-.064,.075,.059,.15],
      [.405,-.05,.075,.067,.159],[.482,-.044,.048,.052,.157]],s,.27)
    h.loft('armor',[[.186,.039,.08,.025,.148],[.292,.053,.118,.051,.159],
      [.412,.04,.088,.048,.162],[.486,.024,.056,.031,.15]],s,.23)
    rod('steel',[.255,.011,z],[.523,.011,z],.043,s,n,.048)
    rod('recess',[.473,.011,z],[.52,.011,z],.049,s,n)
    rod('steel',[.499,.011,z],[.523,.011,z],.045,s,n,.041)
    rod('rubber',[.516,.011,z],[.528,.011,z],.032,s,n)
    piston.rod('trim',[.385,.011,z],[.583,.011,z],.024,s,n)
    piston.rod('steel',[.548,.011,z],[.58,.011,z],.032,s,n,.042)
    // Narrow shear links tie each outer tooth to the anvil. The opening
    // beside each link lets the driver check the polished guide rod.
    head.loft('steel',[[.536,-.018,.024,.029,.242],[.57,-.046,.053,.071,.205],
      [.606,-.048,.051,.088,.186],[.639,-.026,.034,.047,.167]],s,.23)
    head.loft('armor',[[.539,.004,.032,.023,.246],[.569,.017,.055,.037,.223],
      [.619,.021,.065,.052,.158],[.663,.035,.068,.023,.078]],s,.19)
    head.loft('steel',[[.574,-.043,.057,.04,.225],[.639,-.025,.044,.033,.213],
      [.7,-.004,.024,.019,.181]],s,.22)
    head.loft('trim',[[.666,.021,.036,.022,.195],[.705,.008,.025,.018,.181]],s)
    if(far)continue
    plate('steel',[[.256,.099,.177],[.304,.119,.173],[.403,.091,.179],[.414,.089,.158],
      [.298,.122,.149],[.244,.098,.156]],[0,1,0],.003,s,.001)
    rod('steel',[.268,.079,.203],[.382,.059,.203],.016,s,12)
    rod('recess',[.226,.062,.191],[.269,.079,.203],.008,s,9)
    rod('rubber',[.384,.059,.203],[.449,.015,.198],.007,s,9)
    rod('steel',[.446,.018,.195],[.458,.013,.167],.012,s,9)
    for (const x of [.298,.321,.362]) rod('armor',[x,.075-(x-.298)*.177,.203],[x+.006,.074-(x-.298)*.177,.203],.017,s,14)
    h.block('team',.51,.035,.134,.012,.004,.058,s)
    for (let j=0;j<8;j++) {
      const a=j*Math.PI/4
      fixing([.523,.011+Math.sin(a)*.036,z+.036*Math.cos(a)],[1,0,0],.004,s)
    }
    head.disc('recess',.59,.048,.151,.021,.015,14,s)
    head.disc('steel',.59,.061,.151,.017,.007,14,s)
    head.disc('trim',.59,.068,.151,.009,.002,6,s)
    for(const x of [.602,.627,.658])piston.fixing([x,.059,.075-(x-.602)*.53],[0,1,0],.004,s)
    piston.rod('steel',[.564,-.036,.113],[.636,-.012,.091],.015,s,10)
    head.block('recess',.65,.069,.042,.021,.003,.009,s)
  }
  return { chassis:base.finish(), ram:slide.finish(), length:.765, stroke:.106 }
}
