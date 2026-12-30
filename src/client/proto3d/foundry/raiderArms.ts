import type {Group} from 'three'
import {projectorWorks} from './projectorWorks.ts'

// The Raider has a trunnion at each wrist. Keep the payload, exit lens
// and focus mechanism from the actual gun. Everything added here sits
// behind the muzzle and stays with the arm when it fires.
export function raiderArm(gun:Group,kind:'laser'|'atgm',far:boolean){
  const {section}=projectorWorks(far)
  const frame=section(gun)
  if(far){
    // At small screen sizes, preserve the gaps above the lens and
    // beneath the empty launcher without drawing the return gear.
    for(const s of [-1,1]){
      const p=frame.sides(s)
      if(kind==='laser'){
        p.stock('armor',[[143,-63,84,20,156],[282,-107,169,46,142],
          [514,-57,86,36,133],[763,-19,40,19,93]],.12)
      }else{
        p.stock('armor',[[33,15,102,30,114],[154,-51,172,42,137],
          [419,30,143,36,127],[722,18,88,21,111]],.14)
      }
    }
    frame.seal()
    return
  }
  if(kind==='laser'){
    // The two longitudinal coolers straddle an exposed optical bench.
    // The moving shades of the lens need clearance above and below it.
    frame.stock('steel',[[174,-99,122,163],[296,-147,155,156],[449,-105,112,132],[503,-73,89,96]],.23)
    frame.stock('recess',[[198,109,158,113],[313,94,179,110],[463,84,147,93],[555,71,113,58]],.17)
    // A four-piece sunshade clamps to the moving objective. Keep a
    // visible ring of glass at the very tip, even at full focus.
    const lens=section(gun.getObjectByName('recoil') as Group)
    lens.band('steel',0,0,826,869,113,4,20)
    lens.band('trim',0,0,851,863,117,2,20)
    lens.band('steel',0,0,936,967,117,3,20)
    for(let i=0;i<4;i++)lens.casing(i%2?'armor':'steel',0,0,.16+i*Math.PI/2,1.11,
      [[875,91],[874,109],[900,131],[931,131],[979,120],[983,109],[921,103]],-16,6)
    lens.seal()
    for(const s of [-1,1]){
      const p=frame.sides(s)
      p.stock('armor',[[142,-65,82,17,156],[216,-123,124,39,154],[351,-98,149,39,150],
        [450,-57,108,23,142],[513,-19,65,22,126]],.2)
      p.stock('steel',[[312,-63,81,39,138],[518,-78,88,37,121],[719,-49,51,24,105],
        [808,-21,44,14,83]],.21)
      p.stock('armor',[[452,-54,32,34,138],[527,-85,11,31,141],[639,-58,-4,28,133],
        [747,-28,13,14,109]],.2)
      p.stock('team',[[453,13,79,32,137],[504,22,77,28,135],[529,38,62,25,132]],.15)
      p.panel('steel',184,13,[[184,-29],[224,-82],[301,-81],[374,-30],[341,79],[250,97],[201,46]])
      p.rod('recess',[251,19,192],[251,19,201],48,42,16)
      p.rod('steel',[251,19,199],[251,19,206],34,29,14)
      p.rod('trim',[251,19,205],[251,19,208],14,13,6)
      p.rod('recess',[504,29,153],[706,23,119],24,15)
      p.rod('trim',[512,31,162],[704,24,128],9,7,9)
      frame.conduit('brass',7,[[307,-14,s*179],[378,9,s*180],[459,13,s*169],
        [514,-5,s*173],[607,-23,s*162],[679,-23,s*135]])
      for(const x of [373,401,429,457,485]){
        const y=154-(x-373)*.29
        p.stock('steel',[[x,y-23,y,32,67],[x+13,y-21,y+6,31,63]],.1)
      }
      // Fold the two radiator covers out of the path of the rack.
      const lift=section(gun,[3,.269,.163,.35])
      const lid=lift.sides(s)
      lid.stock('armor',[[205,136,160,34,71],[262,157,199,46,81],[366,171,188,45,78],
        [502,130,149,33,79],[538,115,127,19,81]],.16)
      lid.rod('steel',[269,163,93],[269,163,142],26,25,14)
      lid.rod('trim',[269,163,135],[269,163,146],13,11,8)
      lid.rod('steel',[362,186,48],[478,153,55],8,7,8)
      lift.seal()
    }
  }else{
    // Horseshoe carriage. A narrow return ram and two extending guide
    // shoes stay attached when the exposed motor leaves the lower rail.
    const loader=section(gun,[4,-.131,0,0])
    frame.stock('steel',[[-197,94,161,85],[-60,73,173,114],[133,46,198,138],
      [294,75,188,145],[475,86,168,121],[671,81,133,75]],.18)
    frame.stock('recess',[[46,150,176,94],[123,151,217,105],[387,145,207,97],[538,126,171,68]],.15)
    frame.stock('armor',[[-166,126,157,73],[-42,136,216,86],[63,168,236,91],[136,179,214,62]],.15)
    loader.stock('armor',[[226,178,208,74],[345,181,244,77],[459,155,213,66],[528,155,182,42]],.2)
    for(const s of [-1,1]){
      const p=frame.sides(s),rail=loader.sides(s)
      p.stock('steel',[[31,-2,113,22,108],[118,-67,146,35,121],[237,-48,174,36,128],
        [419,-24,151,25,116],[643,15,118,19,103]],.21)
      p.stock('armor',[[62,42,106,21,135],[151,-49,169,32,146],[255,-16,186,34,145],
        [349,84,159,25,137]],.16)
      p.stock('team',[[262,3,95,32,146],[302,36,112,26,145],[325,67,118,20,145]],.16)
      rail.stock('armor',[[386,39,107,29,121],[513,-29,96,34,133],[628,-24,126,31,119],
        [738,14,84,15,105]],.14)
      p.rod('steel',[138,57,145],[138,57,187],48,43,16)
      p.rod('recess',[138,57,186],[138,57,190],31,30,16)
      p.rod('trim',[138,57,189],[138,57,194],16,14,7)
      p.rod('steel',[97,191,78],[362,191,80],19,18,14)
      p.rod('trim',[290,191,84],[448,186,67],10,10)
      p.rod('recess',[314,112,143],[527,104,130],21,18)
      p.rod('trim',[372,111,152],[594,104,134],10,10)
      frame.conduit('rubber',9,[[-40,124,s*88],[92,115,s*170],[256,146,s*180],
        [360,153,s*137],[472,146,s*115]])
      rail.rod('steel',[458,10,149],[652,13,135],11,9)
      rail.rod('brass',[453,31,153],[657,35,136],6,5)
      for(const x of [488,542,596])rail.rod('steel',[x,54,124],[x,54,169-(x-488)*.12],14,12,8)
    }
    frame.optic(706,117,0,39,'glass')
    frame.stock('recess',[[593,94,150,38],[643,77,165,53],[676,81,159,47]],.12)
    loader.rod('steel',[283,230,0],[391,234,0],12,9)
    loader.seal()
  }
  frame.seal()
}
