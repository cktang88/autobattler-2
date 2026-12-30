import {Group} from 'three'
import {hinge,slide} from './actuator.ts'
import {forge} from './walkingPress.ts'

// The field gun is already equipped with a firing slide and a timing
// dog. The carrier drives the *next* cycle: feed pressure from the hull
// winch, transfer from the transverse magazine, and cooling after recoil.
// Both mill and forge use thousandths of a cell on this installation.
export function siegeDucts(hull:Group){
  for(const s of [-1,1]){
    const casting=forge(false,s),rotor=forge(false,s),governor=forge(false,s)
    const y=207,z=317
    casting.cast('steel',[-1976,126,295,99,z],[-1898,77,355,147,z],[-1753,52,373,181,z],
      [-1611,136,374,151,z],[-1486,243,344,97,z])
    casting.sheet('armor',24,[-1954,z-101,z+104,313,291],[-1863,z-122,z+144,363,349],
      [-1765,z-164,z+142,389,385],[-1583,z-130,z+147,377,362])
    casting.lathe('steel',y,z,[[-1941,94],[-2004,124],[-2017,117],[-2017,103],[-1978,99],[-1978,92]],22)
    casting.lathe('recess',y,z,[[-1993,104],[-1986,106],[-1970,89]],19)
    for(let j=0;j<9;j++){
      const a=j*2*Math.PI/9
      const vy=Math.sin(a),vz=Math.cos(a)
      rotor.turn('steel',[-1995,y+vy*18,z+vz*18],[-1991,y+vy*87-vz*24,z+vz*87+vy*24],16,10,8)
    }
    governor.lathe('steel',y,z,[[-2029,17],[-2025,30],[-2007,34],[-1962,29]],17)
    governor.lathe('trim',y,z,[[-2007,32],[-1998,33]],16)
    governor.lathe('recess',y,z,[[-2031,14],[-2027,14]],11)
    casting.pipe(11,[-1895,341,z+88],[-1807,383,z+117],[-1664,392,z+102],[-1591,366,z+106])
    for(const x of [-1885,-1802,-1719]){
      const leaf=forge(false,s),h=x===-1885?354:384
      casting.turn('steel',[x,h,z-106],[x,h,z+85],11,11,10)
      leaf.sheet('steel',13,[x-65,z-102,z+72,h+27,h+22],[x-48,z-112,z+82,h+32,h+29],
        [x+6,z-93,z+64,h+10,h+8])
      leaf.turn('steel',[x-59,h+25,z-82],[x-59,h+22,z+49],8,8,10)
      hull.add(hinge(leaf.finish(),'vent','xy',x*.001,h*.001,-.9))
    }
    hull.add(casting.finish(),hinge(rotor.finish(),'spin','yz',.207,s*.317,s*2*Math.PI),
      slide(governor.finish(),'idle',-.022,0,0))
  }
}

// Captive pressure return over the armoured stowage cells. The port
// and starboard cassettes on a rocket launcher purge through independent
// relief gates. The shell guns drive a sprung piston back into its stop.
export function siegeReturn(bearing:Group,beam:number,rack:boolean){
  for(const s of [-1,1]){
    const fixed=forge(false,s),rod=forge(false,s)
    const z=beam+214
    fixed.turn('steel',[-1256,395,z-35],[-1244,540,z],46,39,17)
    fixed.turn('steel',[-914,355,z-24],[-953,544,z],41,39,15)
    fixed.turn('steel',[-912,535,z],[-1267,535,z],46,45,17)
    fixed.turn('brass',[-1251,535,z],[-1276,535,z],50,51,16)
    rod.turn('trim',[-1116,535,z],[-1315,535,z],28,28,15)
    rod.turn('steel',[-1307,535,z],[-1369,535,z],39,38,16)
    rod.turn('recess',[-1363,535,z],[-1379,535,z],33,32,15)
    rod.turn('trim',[-1316,535,z],[-1329,535,z],40,40,16)
    if(rack){
      for(const y of [463,598]){
        const gate=forge(false,s)
        fixed.turn('steel',[-1361,y+72,z-281],[-1361,y+72,z-142],13,12,10)
        gate.cast('steel',[-1411,y-48,y+29,42,z-208],[-1385,y-44,y+72,62,z-208],[-1363,y+33,y+84,57,z-208])
        gate.turn('steel',[-1398,y+9,z-261],[-1399,y+9,z-159],11,12,11)
        bearing.add(hinge(gate.finish(),'vent','xy',-1.361,(y+72)*.001,-1.04))
      }
    }
    bearing.add(fixed.finish(),slide(rod.finish(),rack?'charge':'recoil',-.112,0,0))
  }
}
