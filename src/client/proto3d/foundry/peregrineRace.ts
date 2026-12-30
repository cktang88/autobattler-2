import { hinge, slide } from './actuator.ts'
import { forge } from './walkingPress.ts'
import type { Turret } from '../weapons3d.ts'

// The pin spacing is set by the *outside* objectives when converging,
// not the centre of the lenses. A long triple prism can otherwise lay
// its innermost director across the other barrel at minimum range.
export function peregrineSeat(kind:string){
  switch(kind){
    case 'prism':return {pin:.377,spacing:.302,stop:.432}
    case 'gravity':return {pin:.371,spacing:.256,stop:.351}
    case 'tesla':return {pin:.348,spacing:.263,stop:.36}
    default:return {pin:.337,spacing:.243,stop:.325}
  }
}

// Protect the intakes even during acquisition. The apron is measured
// from the yaw axis, so subtract the lead of the physical pin. The
// coil over the forward cockpit has the longest lead and a moving base.
export function intakeStops(t:Turret,unit:number,bodyY:number,forward=false){
  t.apron={radius:(forward?.982:.988)/unit-t.pitch.position.x,level:.42/unit-bodyY}
  t.elevation=()=>1.49
}

// Outboard fork and a short, split saddle. The paired installation
// carries its own two swing bearings. Leave the space between them
// clear for the depressed lenses and the recoil stroke of the flak gun.
export function peregrineRace(far:boolean,kind:string,paired:boolean){
  const {pin,spacing}=peregrineSeat(kind)
  const p=paired?spacing*1000:0,h=pin*1000
  const shoulder=p+(paired?164:203),n=far?10:26
  const base=forge(far,1)
  base.turn('steel',[0,7,0],[0,97,0],302,272,n)
  base.turn('recess',[0,81,0],[0,116,0],279,274,n)
  base.turn('steel',[0,107,0],[0,149,0],283,242,n)
  if(!far)base.turn('trim',[0,96,0],[0,106,0],276,276,n)
  const race=base.finish()
  for(const s of [-1,1]){
    const arm=forge(far,s),z=shoulder,flak=kind==='flak'
    arm.cast('steel',[-343,48,103,39,118],[-249,11,151,146,161],
      [-128,42,161,z*.5,z*.54],[73,53,172,z*.51,z*.52],[214,77,147,86,z*.71])
    arm.cast('steel',[-381,173,276,36,z+28],[-245,79,324,69,z+33],
      [-59,62,h+11,76,z+53],[89,101,h+75,74,z+58],[193,177,h+29,74,z+65],
      [254,212,h-67,29,z+49])
    arm.sheet('armor',49,[-358,z-8,z+61,283,271],[-281,z-21,z+76,338,309],
      [-78,z-19,z+113,h+27,h-5],[33,z-8,z+84,h+69,h+21])
    arm.panel('armor',z+95,55,[[-231,167],[-91,83],[132,143],[222,228],[183,h+4],
      [9,h+16],[-213,286]])
    // The joint projects into each receiver from the outside only.
    const edge=z+129
    // Taper the inner pin to a ball nose. With a cylindrical pin the
    // raised outside lens can clip its edge at maximum outward slew.
    const nose=p+(paired?103:133)
    arm.turn('steel',[82,h,nose],[82,h,nose+44],18,74,n)
    arm.turn('steel',[82,h,nose+43],[82,h,edge+32],74,77,n)
    arm.turn('recess',[82,h,edge+31],[82,h,edge+54],69,64,n)
    arm.turn('armor',[82,h,edge+42],[82,h,edge+68],53,46,n)
    arm.sheet('team',17,[114,z-1,z+121,h+76,h+59],[157,z+7,z+122,h+54,h+46],
      [183,z+5,z+107,h+24,h+18])
    if(far){race.add(arm.finish());continue}
    arm.turn('steel',[82,h,edge+64],[82,h,edge+75],32,29,12)
    arm.turn('recess',[82,h,edge+73],[82,h,edge+79],15,13,8)
    for(const [x,y] of [[-171,186],[95,187],[162,237],[-92,312]]){
      arm.turn('steel',[x,y,z+141],[x,y,z+163],17,16,11)
      arm.turn('recess',[x,y,z+161],[x,y,z+168],9,8,6)
    }
    arm.pipe(8,[-295,295,z+96],[-202,319,z+141],[-87,h-29,z+142],[16,h+8,z+158])
    arm.pipe(11,[-239,162,z+118],[-162,138,z+162],[112,191,z+166],[205,258,z+136])
    arm.panel('recess',z+149,10,[[-166,222],[-99,174],[73,211],[8,293],[-139,271]])
    for(let j=0;j<5;j++){
      const x=-141+j*32
      arm.turn('steel',[x,207+j*3,z+162],[x+29,264+j*3,z+166],9,8,7)
    }
    const relief=forge(false,s)
    // Slide the ammunition shoe on the flak version. On the capacitor
    // banks a ram-air relief leaf tips up to uncover the return manifold.
    const u=z+38
    arm.cast('steel',[-431,229,312,42,u],[-375,192,341,71,u],[-272,199,351,68,u])
    arm.turn('recess',[-421,277,u],[-217,277,u],57,55,16)
    if(flak){
      arm.turn('steel',[-432,267,u],[-341,267,u],59,57,16)
      relief.turn('trim',[-433,267,u],[-523,267,u],42,40,13)
      relief.turn('steel',[-526,267,u],[-496,267,u],54,61,14)
      relief.sheet('armor',29,[-537,u-51,u+52,334,321],[-417,u-73,u+70,365,348],
        [-347,u-54,u+63,364,353])
      race.add(slide(relief.finish(),'feed',.102,0,0))
    }else{
      arm.turn('steel',[-162,359,u-83],[-162,359,u+91],23,22,14)
      for(let i=0;i<4;i++){
        const x=-397+i*41
        arm.turn('steel',[x,339,u-71],[x,333,u+73],14,13,10)
      }
      relief.sheet('steel',28,[-458,u-30,u+24,325,314],[-386,u-83,u+69,385,366],
        [-249,u-81,u+76,397,385],[-149,u-49,u+34,375,358])
      relief.sheet('armor',19,[-402,u-42,u+46,379,366],[-351,u-66,u+56,398,387],
        [-248,u-58,u+57,411,401],[-184,u-23,u+44,386,375])
      relief.turn('steel',[-346,352,u+79],[-162,359,u+77],11,9,10)
      race.add(hinge(relief.finish(),'vent','xy',-.162,.359,-.438))
    }
    if(!flak){
      arm.turn('steel',[-419,274,u],[-473,274,u],44,39,14)
      arm.turn('recess',[-472,274,u],[-481,274,u],31,26,14)
    }
    race.add(arm.finish())
  }
  return race
}
