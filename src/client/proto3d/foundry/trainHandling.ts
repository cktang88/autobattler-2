import type {Group} from 'three'
import {forge} from './walkingPress.ts'
import {hinge,slide} from './actuator.ts'

// The five cars articulate separately. All moving details stay with
// their own shell, never with the common keel or the neighbouring truck.
export function truckVent(shell:Group,lane:number){
  const fixed=forge(false,1)
  const z=-lane*1.21
  for(const x of [-163,-118,-73]){
    const leaf=forge(false,1)
    fixed.turn('steel',[x,284,z-62],[x,284,z+67],8,8,9)
    leaf.sheet('armor',10,[x-41,z-47,z+43,304,304],[x-28,z-56,z+57,311,309],
      [x+6,z-54,z+55,291,287])
    leaf.turn('steel',[x-31,310,z-38],[x-31,309,z+34],6,6,8)
    shell.add(hinge(leaf.finish(),'vent','xy',x*.001,.284,-.88))
  }
  const sight=forge(false,1)
  sight.cast('steel',[43,269,291,23,-lane],[75,258,319,51,-lane],
    [129,266,312,49,-lane],[149,272,303,26,-lane])
  sight.sheet('armor',14,[44,-lane-37,-lane+36,298,298],[91,-lane-54,-lane+57,324,325],
    [146,-lane-31,-lane+39,309,314])
  sight.optic(151,287,-lane,18,'light')
  shell.add(fixed.finish(),hinge(sight.finish(),'idle','xz',.091,-lane*.001,.95))
}

export function transferHoist(shell:Group){
  const fixed=forge(false,1),shoe=forge(false,1)
  // The magazine body stays strapped to the bed. Only the extractor
  // travels on its runners. The hook itself folds out of the recess.
  for(const s of [-1,1]){
    const z=s*219
    fixed.turn('steel',[-238,313,z],[-102,311,z],8,8,10)
    fixed.turn('steel',[-102,311,z],[229,314,z],9,9,10)
    shoe.turn('steel',[-176,321,z],[-113,321,z],18,19,13)
    shoe.turn('trim',[-122,321,z],[-97,321,z],17,18,12)
    shoe.turn('steel',[-156,325,z],[-142,347,s*93],13,12,10)
  }
  shoe.turn('steel',[-142,347,-106],[-142,347,106],21,21,14)
  shoe.turn('brass',[-142,347,-33],[-142,347,33],23,21,14)
  shell.add(fixed.finish(),slide(shoe.finish(),'feed',.261,0,0))
}

export function tenderVents(shell:Group){
  for(const s of [-1,1]){
    const guide=forge(false,s),cover=forge(false,s),port=forge(false,s)
    guide.turn('steel',[68,269,71],[176,302,69],11,11,13)
    guide.turn('steel',[68,274,211],[176,305,211],11,11,13)
    cover.sheet('steel',19,[24,87,192,307,305],[69,57,217,334,328],
      [175,58,218,331,329],[228,84,186,302,298])
    cover.sheet('armor',9,[46,94,183,323,317],[87,68,209,346,344],
      [179,79,188,341,337],[213,93,184,319,315])
    cover.turn('steel',[78,343,152],[165,340,154],8,8,9)
    // A purge plug opens axially into the two aft silencers.
    guide.turn('steel',[-446,235,207],[-486,235,207],29,28,13)
    port.turn('trim',[-437,235,207],[-507,235,207],17,19,13)
    port.turn('steel',[-501,235,207],[-526,235,207],29,28,14)
    port.turn('recess',[-518,235,207],[-531,235,207],21,18,13)
    shell.add(guide.finish(),hinge(cover.finish(),'vent','xy',.201,.289,-.36),
      slide(port.finish(),'idle',-.042,0,0))
  }
}

// A separate stream on each bearing keeps the two round cycles out of
// phase. The gun's own mechanism handles chambering and barrel recoil.
export function trainCircuit(group:Group,id:string,h:number){
  const mortar=id==='mortar',rocket=id==='mlrs'
  const z=mortar?187:234
  for(const s of [-1,1]){
    const frame=forge(false,s),piston=forge(false,s)
    frame.turn('steel',[-53,116,z-11],[-184,104,z-11],22,25,14)
    frame.turn('brass',[-171,105,z-11],[-188,104,z-11],28,26,15)
    piston.turn('trim',[-119,110,z-11],[-228,100,z-11],13,13,12)
    piston.turn('steel',[-216,101,z-11],[-243,99,z-11],22,19,12)
    piston.turn('recess',[-241,99,z-11],[-246,99,z-11],15,13,10)
    frame.turn('steel',[-109,108,z-11],[-87,171,z],15,13,10)
    if(mortar){
      // Hinged indexer on a vertical axis clears the descending breech.
      const valve=forge(false,s)
      frame.turn('steel',[-108,156,z-12],[-108,230,z-12],38,39,16)
      valve.turn('steel',[-108,223,z-12],[-108,249,z-12],42,41,18)
      valve.turn('trim',[-108,246,z-12],[-108,259,z-12],14,13,12)
      valve.turn('steel',[-155,251,z-12],[-57,251,z-12],11,9,10)
      valve.turn('brass',[-157,251,z-12],[-143,251,z-12],12,13,10)
      group.add(hinge(valve.finish(),'feed','xz',-.108,s*(z-12)*.001,s*1.43))
    }else if(rocket){
      const shutter=forge(false,s)
      frame.turn('steel',[-41,243,z-67],[-41,243,z],12,12,12)
      shutter.sheet('steel',13,[-138,z-64,z-12,207,206],[-92,z-75,z-3,247,241],[-37,z-65,z-8,252,249])
      shutter.turn('trim',[-119,226,z-48],[-64,249,z-48],7,7,9)
      group.add(hinge(shutter.finish(),'feed','xy',-.041,.243,-.73))
    }else{
      // The transfer track on the barrage receiver drives a low
      // escapement. Its offset pawl pulls the clamp open at reload.
      const clamp=forge(false,s)
      frame.turn('steel',[-184,168,z-15],[-51,h+33,z-16],8,9,10)
      clamp.turn('steel',[-156,182,z-14],[-113,204,z-14],17,17,12)
      clamp.turn('brass',[-143,189,z-14],[-129,195,z-14],18,17,13)
      clamp.turn('steel',[-143,189,z-14],[-153,141,z+6],11,10,10)
      group.add(slide(clamp.finish(),'feed',.068,.035,0))
    }
    group.add(frame.finish(),slide(piston.finish(),rocket?'charge':'recoil',-.047,-.004,0))
  }
}
