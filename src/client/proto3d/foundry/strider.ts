import * as T from 'three'
import type { Tooling } from './platforms.ts'
import type { Frame,Surface } from './hulls.ts'
import { mill } from './heavywalker.ts'

// Strider's bow and two rearward nacelle roots form a single arrowhead.
// The lower truss follows the inner edge of the two launch boxes.
export function striderHull(h:Tooling,far:boolean){
  function skin(tag:Surface,s:number,...rows:Frame[]){
    h.loft(tag,rows.map(([x,b,t,r,z=0])=>[x*.001,b*.001,t*.001,r*.001,z*.001]),s,.17)
  }
  skin('steel',1,[-214,49,164,62],[-73,12,174,99],[114,21,152,118],[284,34,119,84],[424,61,92,28])
  skin('armor',1,[-158,157,194,51],[29,121,229,63],[201,111,201,77],[317,92,151,62])
  skin('armor',1,[319,91,150,62],[452,71,104,31],[553,54,67,4])
  skin('steel',1,[282,57,119,43],[376,36,103,38],[476,52,81,9])
  h.disc('recess',.393,.065,0,.028,.032,far?8:22,1,true)
  h.disc('glass',.425,.065,0,.022,.004,far?8:22,1,true)
  h.disc('heat',.429,.067,0,.006,.003,8,1,true)
  h.disc('steel',0,.127,0,.089,.056,far?12:28)
  for(const s of [-1,1]){
    skin('steel',s,[-277,34,102,37,279],[-111,13,163,92,242],[86,27,133,71,163],[295,38,93,37,89])
    skin('armor',s,[-291,134,167,12,242],[-119,108,204,37,186],[81,117,208,51,126],[204,99,194,49,95])
    skin('team',s,[125,107,208,55,116],[155,102,206,52,108])
    skin('armor',s,[205,84,192,49,95],[316,58,143,32,78],[456,58,97,18,44],[516,53,72,4,19])
    skin('armor',s,[91,-13,95,36,108],[254,-23,111,44,101],[373,-47,84,15,62],[408,-23,57,9,49])
    skin('steel',s,[-288,118,143,21,332],[-125,82,163,77,324],[79,84,158,83,321],[175,91,124,54,282])
    h.disc('steel',-.039,.142,.316,.066,.037,far?10:24,s)
    h.disc('steel',-.277,.131,.048,.033,.146,far?8:18,s,true)
    h.disc('recess',-.278,.131,.048,.026,.004,far?8:18,s,true)
    if(!far){
      h.grille(-.098,.205,.163,.066,.023,s)
      for(const x of [.23,.281,.366]){
        const z=.155-.222*x,y=.268-.392*x
        h.disc('steel',x,y-.01,z,.007,.012,8,s)
      }
      skin('steel',s,[-195,149,172,8,222],[-68,127,157,8,201],[24,119,138,8,187])
    }
  }
}

type P=[number,number,number]
export function striderLegs(far:boolean){
  const base=new T.Group()
  for(const s of [-1,1]){
    const limb=new T.Group()
    limb.name='limb'
    limb.position.set(-.193,0,.274*s)
    limb.rotation.y=s*.35
    base.add(limb)
    const {ram,casting,pipe}=mill(limb,far,s)
    const hip:P=[0,0,0],knee:P=[-164,-132,134],ankle:P=[-244,-284,177]
    function pin([x,y,z]:P,r:number,w:number){
      ram('steel',[x,y,z-w],[x,y,z+w],r,r,far?10:22)
      ram('recess',[x,y,z+w],[x,y,z+w+7],r*.81)
      ram('armor',[x,y,z+w+7],[x,y,z+w+12],r*.61)
      if(!far)ram('trim',[x,y,z+w+12],[x,y,z+w+16],r*.31,r*.31,6)
    }
    function jack(a:P,b:P,r:number){
      const at=(t:number):P=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
      ram('trim',a,b,r*.62)
      ram('steel',a,at(.51),r)
      ram('recess',at(.47),at(.57),r*1.1)
      if(!far)ram('brass',at(.53),at(.55),r*1.12)
    }
    pin(hip,59,74)
    pin(knee,43,54)
    pin(ankle,39,53)
    ram('steel',hip,knee,41,27)
    ram('steel',knee,ankle,28,19)
    casting('steel',[-161,-184,-111,134,38],[-62,-145,44,78,67],[1,-74,57,39,55])
    casting('armor',[-142,-163,-94,156,31],[-74,-154,-34,134,48],[-5,-123,51,71,51],[42,-45,41,16,36])
    casting('armor',[-249,-254,-189,167,31],[-165,-203,-124,135,41],[-125,-181,-123,131,29])
    jack([71,28,28],[-55,-143,133],21)
    pin([-55,-143,133],23,27)
    ram('steel',[-55,-143,133],knee,18)
    jack([-73,-137,137],[-189,-278,191],18)
    ram('steel',[-189,-278,191],ankle,16)
    jack([-178,-118,81],[-265,-285,151],16)
    pipe([[-21,21,71],[-131,13,114],[-184,-35,146],[-171,-121,181]],8)
    casting('steel',[-345,-286,-163,177,63],[-296,-271,-153,177,69],[-272,-254,-189,177,45])
    casting('armor',[-366,-368,-293,177,28],[-343,-344,-255,177,35],[-284,-291,-245,177,26])
    for(const d of [-1,1]){
      const z=177+d*51
      pin([-172,-319,z],26,25)
      casting('steel',[-366,-164,-29,z+d*19,18],[-342,-194,-71,z+d*15,27],[-303,-183,-111,z,23])
      casting('armor',[-366,-85,-21,z+d*22,9],[-337,-142,-56,z+d*16,24],[-306,-139,-92,z+d*8,24],[-298,-133,-109,z,12])
    }
  }
  return base
}
