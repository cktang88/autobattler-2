import * as T from 'three'
import { forge, mountLeg } from './walkingPress.ts'
import { mantleForge, toeGuard } from './mantleForge.ts'

// The pelvic shaft turns in the hip flanges, not the waist. During a
// stride the patella moves with the thigh and the high boot passes just
// behind it. Every section is made in hip-local coordinates.
export function monolithLegs(far:boolean){
  const gear=new T.Group()
  const pelvis=mantleForge(far)
  pelvis.press('steel',[-178,-54,92,69],[-137,-103,121,107],[-59,-131,102,148],[4,-81,75,97])
  pelvis.turn('steel',[0,-78,-186],[0,-78,186],73,73,26)
  pelvis.press('armor',[-182,33,89,34],[-154,57,119,69],[-88,91,135,86,0,8],[-58,103,122,73])
  pelvis.press('recess',[-150,112,122,41],[-123,122,132,47],[-102,121,137,53])
  if(!far)for(let i=0;i<4;i++)pelvis.turn('steel',[123+i*4,-147+i*12,-32],[123+i*4,-147+i*12,32],4,4,8)
  gear.add(pelvis.finish())
  for(const s of [-1,1]){
    const hip=forge(far,s),thigh=mantleForge(far,s),shin=mantleForge(far,s)
    const x=143+s*18,y=-407,z=46
    const a=-12+s*48,b=-878,c=81
    hip.turn('recess',[0,-78,92],[0,-78,149],94,93,22)
    hip.turn('steel',[0,-78,123],[0,-78,144],96,95,26)
    hip.turn('brass',[0,-78,132],[0,-78,138],97,98,22)
    hip.piston([-74,-17,63],[-128,-123,162],19)
    hip.cast('steel',[-172,-107,-53,19,132],[-122,-154,-28,53,140],[-42,-126,-17,46,131])
    hip.pipe(8,[-48,9,101],[-128,-8,114],[-155,-47,150],[-121,-137,182])
    gear.add(hip.finish())

    // Two polished actuator rods emerge beneath the upper cuirass.
    // The floating guard attaches above them on an outboard clutch.
    thigh.journal(0,0,0,83,79)
    thigh.journal(x,y,z,73,85)
    thigh.turn('steel',[0,0,93],[0,0,113],47,42,22)
    thigh.turn('armor',[0,0,107],[0,0,123],37,28,18)
    if(!far)for(let j=0;j<8;j++){
      const u=Math.cos(j*Math.PI/4),v=Math.sin(j*Math.PI/4)
      thigh.turn('steel',[u*58,v*58,84],[u*58,v*58,99],9,7,9)
      thigh.bolt(u*58,v*58,99,5,true)
    }
    thigh.press('steel',[y-39,x-20,x+42,49,z],[y+32,x-61,x+67,82,z],[-208,7,110,67,27],[-78,-69,71,79,4],[29,-56,53,48])
    for(const d of [-1,1]){
      thigh.piston([-36,-61,d*63],[x-67,y+18,z+d*53],22)
      thigh.piston([66,-87,d*57],[x+23,y+57,z+d*48],18)
    }
    thigh.press('steel',[-316,x-38,x+17,44,z+21],[-243,14,175,83,47],[-133,-37,164,86,32],[-71,-36,119,74,22])
    thigh.press('armor',[-285,94,149,68,44],[-246,68,189,85,39],[-141,5,177,97,34,8],[-69,26,121,84,22],[-45,53,92,59,11])
    thigh.panel('steel',102,29,[[6,-168],[66,-290],[132,-238],[154,-158],[66,-76],[2,-101]])
    thigh.panel('armor',127,18,[[22,-172],[64,-258],[126,-237],[144,-152],[67,-91],[13,-121]])
    thigh.panel('team',145,5,[[37,-201],[55,-237],[135,-178],[140,-144]])
    thigh.press('recess',[y-71,x+21,x+66,43,z],[y-15,x+16,x+113,78,z],[y+68,x+22,x+117,72,z],[y+95,x+8,x+76,61,z])
    thigh.press('armor',[y-61,x+64,x+89,55,z],[y+11,x+76,x+144,86,z,14],[y+81,x+44,x+131,98,z,19],[y+121,x+32,x+69,71,z])
    thigh.press('steel',[y-44,x+78,x+101,22,z],[y+11,x+127,x+151,29,z],[y+65,x+105,x+147,21,z])
    thigh.panel('armor',z+85,17,[[x+61,y-31],[x+104,y+27],[x+81,y+79],[x+10,y+91],[x+61,y+38]])
    if(!far){
      thigh.pipe(8,[-57,-44,65],[-94,-124,64],[-25,-236,91],[x-35,y+48,z+67])
      thigh.pipe(7,[-75,-49,33],[-113,-127,40],[-35,-219,61],[x-55,y+49,z+44])
      thigh.turn('steel',[20,-106,115],[20,-106,137],19,19,17)
      thigh.bolt(20,-106,137,8,true)
      thigh.bolt(111,-216,147,6,true)
      thigh.bolt(x+74,y+48,z+105,7,true)
      thigh.bolt(x+35,y+80,z+99,5,true)
    }
    shin.journal(a,b,c,66,85)
    const m=(a+x)*.5,n=(b+y)*.5,q=(z+c)*.5
    shin.press('steel',[b-29,a-36,a+32,49,c],[b+37,a-59,a+63,73,c],
      [n,m-62,m+53,61,q],[y-41,x-59,x+46,79,z],[y+16,x-46,x+44,61,z])
    for(const d of [-1,1]){
      shin.piston([x-81,y-47,z+d*62],[a-77,b+47,c+d*63],21)
      shin.piston([x+37,y-22,z+d*65],[a+55,b+34,c+d*51],18)
      shin.turn('steel',[x-67,y-18,z+d*32],[x-87,y-72,z+d*72],27,26,14)
    }
    // The rear castings guard the oil reservoirs. Negative space along
    // the sides leaves both ankle pistons visible from ground level.
    shin.press('steel',[n-49,m-111,m-12,49,q],[n+32,m-144,m+3,82,q],[y-54,x-152,x-17,79,z],[y+13,x-98,x-46,53,z])
    shin.press('armor',[n-12,m-136,m-81,61,q],[n+86,m-144,m-7,96,q],[y-52,x-159,x-75,85,z],[y-14,x-104,x-47,63,z])
    shin.press('armor',[b+44,a+22,a+89,59,c],[b+144,a+4,a+119,82,c,11],
      [n+18,m-3,m+133,105,q,16],[y-87,x-9,x+98,92,z],[y-67,x+21,x+66,67,z])
    shin.press('steel',[b+76,a+83,a+113,37,c],[b+169,a+99,a+131,49,c],
      [n+51,m+69,m+144,64,q],[y-112,x+58,x+100,44,z])
    shin.press('steel',[b-51,a+58,a+119,104,c],[b+9,a+27,a+142,97,c,14],[b+53,a+8,a+103,72,c])
    shin.press('armor',[b-37,a+111,a+146,81,c],[b+2,a+83,a+151,104,c,9],[b+58,a+33,a+109,85,c],[b+78,a+44,a+75,63,c])
    shin.press('steel',[b-70,a-68,a+14,51,c],[b-28,a-99,a+57,74,c],[b+13,a-77,a+63,74,c])
    shin.press('armor',[b-49,a-163,a-52,69,c],[b-1,a-145,a-61,79,c],[b+78,a-103,a-42,51,c])
    shin.press('recess',[b+209,m+111,m+141,39,q],[n+47,m+104,m+148,43,q],[n+74,m+99,m+130,27,q])
    shin.press('armor',[b+146,a+72,a+138,42,c],[n+11,m+105,m+143,54,q],[n+30,m+119,m+153,53,q])
    shin.panel('steel',q+97,18,[[m-11,n+9],[m+29,n-26],[m+88,n+41],[x+27,y-125],[x-18,y-96],[m-54,n+102]])
    if(!far){
      for(const s of [-1,1]){
        shin.piston([a-63,b+73,c+s*49],[a-113,b-39,c+s*62],17)
        shin.pipe(6,[x+44,y-123,z+s*78],[m+49,n,q+s*99],[a+79,b+87,c+s*79],[a+27,b+18,c+s*86])
      }
      for(let i=0;i<3;i++)shin.turn('steel',[m+151,n+27+11*i,q-35],[m+151,n+27+11*i,q+35],4,4,7)
      shin.pipe(9,[x-13,y-26,z+73],[x-72,y-106,z+115],[m-26,n+15,q+104],[a-11,b+94,c+55],[a-31,b+30,c+67])
      shin.turn('steel',[x-51,y-125,z+54],[x-51,y-125,z+108],24,22,17)
      shin.bolt(x-51,y-125,z+108,9,true)
      shin.bolt(m+51,n+51,q+117,7,true)
      shin.bolt(a+41,b+33,c+84,7,true)

    }
    const shoe=mountLeg(gear,'monolith',far,s,[0,-78,178],[x,y,z],[a,b,c],122,thigh.finish(),shin.finish())
    shoe.add(toeGuard(far,s,true,[a,b,c]))
  }
  return gear
}
