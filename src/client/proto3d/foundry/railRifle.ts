import type {Projector} from './projectorWorks.ts'

// Unlike the enclosed heavy rail keeper, the rifle has two independent
// tensioned leaves. Its disposable guide shoes can slide off either toe.
// Maintain the thickness of the support hardware on the narrow Backstop
// throat by moving both leaves inwards, rather than scaling the whole fork.
export function railRifle({slide,gun,section,far,terminal}:Projector,b:number) {
  gun.userData.boreDiameter=b*.002
  const m=section(slide),z=b+46
  m.turn('blued',0,0,far?[[98,122],[276,130],[317,93]]:
    [[77,115],[118,124],[154,124],[169,138],[198,138],[226,118],[273,118],[301,111],[317,93]],32)
  // Set the shutter back inside the injector. The opening stays clear
  // out to the paired contact faces, even during the closing stroke.
  m.turn('recess',0,0,[[312,99],[330,85],[330,0]],24)
  m.stock('composite',[[107,24,106,96],[163,32,141,111],[264,53,139,109],
    [322,77,116,81],[350,85,103,62]],.28)
  if(!far){
    m.band('copper',0,0,205,220,137)
    m.band('titanium',0,0,237,266,127)
    m.stock('recess',[[167,121,144,53],[262,121,144,50],[304,115,130,44]],.22)
    for(let i=0;i<5;i++){
      const x=174+16*i
      m.stock('titanium',[[x,136,145,41],[x+6,140,153,44],[x+10,141,149,38]],.18)
    }
  }
  for(const s of [-1,1]){
    const a=m.sides(s)
    // Taper the spring steel and turn up its lower edge as it enters
    // the toe. Both contact faces finish on the flash plane.
    a.stock('blued',[[210,-91,89,47,z+9],[349,-85,86,44,z+2],[583,-72,69,37,z],
      [844,-58,48,34,z-4],[923,-49,54,35,z-5],[986,-35,42,31,z-8],[1000,-23,29,22,z-11]],.19)
    a.stock('machined',[[282,-34,36,9,b+10],[969,-27,29,8,b+9],[1000,-19,21,7,b+8]],.14)
    a.stock('titanium',[[163,-83,66,32,z+9],[259,-111,71,50,z+20],[368,-89,78,44,z+29],
      [455,-64,49,26,z+34],[489,-45,29,23,z+31]],.27)
    a.stock('armor',[[197,25,107,33,z-3],[247,27,134,42,z+2],[324,39,128,49,z+5],
      [395,41,86,33,z+19],[459,27,64,24,z+23]],.23)
    a.stock('composite',[[447,-28,49,24,z+24],[495,-58,77,29,z+18],[602,-53,65,24,z+20],
      [768,-22,48,17,z+21],[796,-12,35,13,z+18]],.27)
    a.stock('titanium',[[826,-33,36,19,z+20],[879,-68,61,27,z+23],[918,-63,68,28,z+23],
      [955,-32,57,23,z+17],[982,-19,32,16,z+12]],.22)
    if(far)continue
    // Opposed pressure shoes bear on stationary braid as the injector
    // closes. Small hot contacts sit under the ceramic arc guards.
    const clamp=section(slide,[5,.043,0,0]),dog=clamp.sides(s)
    dog.stock('blued',[[361,-44,47,14,z+54],[383,-62,63,22,z+52],
      [411,-59,53,23,z+51],[421,-32,25,14,z+48]],.23)
    dog.rod('machined',[390,5,z+55],[390,5,z+79],18,14,18)
    dog.rod('recess',[390,5,z+78],[390,5,z+81],8,7,6)
    clamp.seal()
    a.stock('copper',[[326,-22,18,14,z+62],[432,-17,12,11,z+55],[494,-12,8,8,z+45]],.24)
    a.stock('ceramic',[[299,74,120,18,z-24],[327,71,122,21,z-25],[369,66,101,15,z-21]],.22)
    a.stock('blued',[[335,36,67,9,b+13],[349,37,73,13,b+14],[391,46,69,11,b+11],[417,39,58,9,b+13]],.22)
    m.turn('carbide',72,s*(b+8),[[353,5],[358,8],[389,8],[397,5]],14).userData.excited=0x7d340e
    m.turn('copper',72,s*(b+8),[[339,9],[352,10],[358,8]],14)
    m.turn('ceramic',72,s*(b+8),[[387,9],[392,12],[401,11],[403,8]],14)
    a.stock('titanium',[[361,64,85,9,b+13],[366,65,88,14,b+12],[374,67,84,12,b+11]],.21)
    a.panel('composite',z+57,15,[[241,-23],[282,-69],[338,-56],[362,-22],[342,45],[292,64],[243,52]])
    a.panel('recess',z+72,4,[[271,-15],[306,-32],[334,-13],[323,23],[269,32]])
    for(const [u,v] of [[263,41],[312,46],[301,-47]]){
      a.rod('machined',[u,v,z+69],[u,v,z+77],9,8,13)
      a.rod('recess',[u,v,z+76],[u,v,z+79],4,5,6)
    }
    a.rod('blued',[139,-56,113],[311,-79,z+39],26,21,18)
    a.rod('machined',[282,-75,z+34],[446,-51,z+34],14,12,16)
    a.rod('copper',[320,-71,z+34],[335,-69,z+34],16,16,15)
    // A feed and return tube run on opposite sides of each leaf.
    m.conduit('titanium',7,[[313,119,s*(z+23)],[374,98,s*(z+29)],[488,66,s*(z+33)],
      [551,56,s*(z+39)],[735,49,s*(z+29)],[830,31,s*(z+25)],[885,22,s*(z+27)]],16)
    m.conduit('copper',6,[[447,-22,s*(z+46)],[498,-31,s*(z+52)],[616,-27,s*(z+45)],
      [791,-11,s*(z+34)],[884,-28,s*(z+31)]],15)
    a.stock('machined',[[427,66,82,11,z-17],[702,45,65,9,z-16],[851,38,50,8,z-18]],.19)
    a.stock('carbide',[[453,67,77,11,z+13],[527,62,85,21,z+13],
      [621,60,70,18,z+14],[718,51,58,11,z+16]],.19)
    for(const [x,h,w] of [[481,81,49],[579,73,43],[754,55,34],[889,63,43]]){
      a.stock('blued',[[x-14,-27,h-19,14,z+w-8],[x-3,-39,h+4,19,z+w-10],
        [x+13,-32,h,14,z+w-9],[x+20,-23,h-19,13,z+w-13]],.25)
      a.rod('machined',[x,1,z+w-4],[x,1,z+w+10],11,10,14)
      a.rod('recess',[x,1,z+w+9],[x,1,z+w+13],6,5,6)
      a.rod('machined',[x,h-7,z+w-14],[x,h+8,z+w-14],8,7,6)
    }
    a.stock('ceramic',[[863,37,53,11,z-16],[893,39,64,14,z-17],[937,35,55,12,z-16]],.21)
    a.stock('carbide',[[897,-38,33,19,z+25],[926,-41,47,19,z+26],[968,-15,29,14,z+24]],.23)
    a.rod('titanium',[922,7,z+36],[922,7,z+49],16,14,18)
    a.rod('recess',[922,7,z+48],[922,7,z+51],9,9,6)
    a.rod('machined',[963,2,z+3],[999,2,z+3],9,8,16)
    a.rod('recess',[998,2,z+3],[1000,2,z+3],5,4,8)
  }
  // Underhung saddles take tension below the projectile path.
  for(const x of [365,561,843]){
    const y=-b-12
    m.stock('blued',[[x-21,y-15,y,77],[x-8,y-33,y,z+13],[x+27,y-20,y,z+6]],.25)
    for(const s of [-1,1]){
      const a=m.sides(s)
      a.rod('blued',[x,y-19,z+11],[x,-27,z+13],16,14,far?6:16)
      if(!far){
        a.rod('machined',[x,y-12,z+11],[x,y-12,z+29],13,11,10)
        a.rod('recess',[x,y-12,z+28],[x,y-12,z+31],6,6,6)
      }
    }
    if(!far)m.rod('titanium',[x,y-11,-z-14],[x,y-11,z+14],9,9,12)
  }
  m.seal()
  terminal(0,0)
}
