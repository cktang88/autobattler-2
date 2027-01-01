import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ThermalJets,fuelFlight} from '../src/client/render3d/thermalJets.ts'

test('a shield stops the spray and falling droplets while the tail keeps moving',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const fx={thermal:jets,emitters:{},lod:1} as Parameters<typeof fuelFlight>[0]
  const g=jets.mesh.geometry,a=g.getAttribute('iFrom'),b=g.getAttribute('iTo')
  for(const d of [5.5,6,6.6]){
    fuelFlight(fx,16,.42,d,.1,1+d*.8,4+d*.6,7,.8,.6,0,true,null,'flamer',5)
    jets.flush(1+d,1)
    if(d>=6.47){
      assert.equal(g.instanceCount,0)
      continue
    }
    assert.equal(g.instanceCount,1)
    assert.ok(Math.abs(a.getX(0)-(1+(d-1.47)*.8))<1e-5)
    assert.equal(b.getX(0),5)
    assert.equal(b.getY(0),7)
    assert.equal(g.getAttribute('iEnds').getY(0),-1)
  }
  // Reusing the packet for an unshielded hit restores the normal taper.
  jets.packet(16,.4,6,.1,7,4,0,1,0,0)
  jets.flush(8,1)
  assert.equal(b.getX(0),7)
  assert.equal(g.getAttribute('iEnds').getY(0),0)
  jets.dispose()
})

test('the light injector stays on its own aperture and narrows the full connected fuel stream',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const fx={thermal:jets,emitters:{}} as Parameters<typeof fuelFlight>[0]
  for(const slot of [0,1]){
    const m=new T.Vector3(1,4,slot)
    for(let i=0;i<2;i++){
      const d=.4+1.2*i
      fuelFlight(fx,slot,.025+.095*i,d,.1,1+d,4,slot,1,0,0,false,m,slot===0?'flamer':'inferno')
    }
  }
  jets.flush(1,1)
  const g=jets.mesh.geometry,a=g.getAttribute('iFrom'),b=g.getAttribute('iTo')
  assert.equal(g.instanceCount,4)
  assert.equal(a.getX(0),1)
  assert.equal(a.getZ(0),0)
  assert.equal(a.getZ(2),1)
  assert.equal(a.getW(1),b.getW(0))
  assert.ok(Math.abs(a.getW(0)/a.getW(2)-.36)<1e-6)
  assert.ok(b.getW(1)>2*b.getW(0) && b.getW(1)<b.getW(3))
  assert.ok(g.getAttribute('iFlow').getY(0)>g.getAttribute('iFlow').getY(2))
  jets.dispose()
})

test('only the free front of a wide Inferno jet tapers, even during ignition and first contact',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const g=jets.mesh.geometry,tip=new T.Vector3(2,4,5)
  const from=g.getAttribute('iFrom'),to=g.getAttribute('iTo'),ends=g.getAttribute('iEnds')
  const fx={thermal:jets,emitters:{}} as Parameters<typeof fuelFlight>[0]
  const push=(d:number)=>fuelFlight(fx,1,d/12,d,.157,tip.x+d,4,5,1,0,0,false,tip,'inferno')
  // The first visible pulse is shorter than the diameter of the spray.
  push(.18)
  jets.flush(.015,1)
  assert.equal(g.instanceCount,1)
  assert.equal(from.getX(0),tip.x)
  assert.ok(to.getX(0)-tip.x < 2*to.getW(0))
  assert.equal(ends.getZ(0),1)
  assert.equal(ends.getY(0),0)
  for(const feeding of [false,true]){
    if(feeding)jets.contact(1,5.1,4,5,1,0)
    for(const d of [2.58,1.38,.18])push(d)
    jets.flush(feeding?.29:.23,1)
    assert.equal(g.instanceCount,feeding?4:3)
    assert.equal(from.getX(0),tip.x)
    for(let i=0;i<g.instanceCount;i++){
      assert.equal(ends.getX(i),i===0?0:1)
      assert.equal(ends.getY(i),i+1<g.instanceCount?1:feeding?-1:0)
    }
  }
  jets.dispose()
})

test('the stream attaches to its live nozzle, connects adjacent packets in flight order, then breaks clear',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const m=new T.Vector3(11,3,7)
  const push=(age:number,x:number,key=32)=>jets.packet(key,age,x-11,.1,x,3,7,1,0,0,m)
  // Interleave two ships and reverse the projectile array.
  push(.22,14.27);push(.12,12.8,48);push(.12,12.8);push(.02,11.3)
  m.set(0,0,0)
  jets.flush(1,1)
  const g=jets.mesh.geometry,from=g.getAttribute('iFrom'),to=g.getAttribute('iTo')
  assert.equal(g.instanceCount,4)
  assert.equal(from.getX(0),11)
  assert.equal(from.getX(3),11)
  for(let i=1;i<3;i++){
    assert.equal(from.getX(i),to.getX(i-1))
    assert.equal(from.getW(i),to.getW(i-1))
  }
  // The far end of the previous stream survives valve closure. A new
  // close-range pulse must not draw a line through the missing section.
  m.set(11,3,7)
  push(.05,11.6);push(.42,17.2)
  jets.flush(1.35,1)
  assert.equal(g.instanceCount,2)
  assert.ok(from.getX(1)>15)
  assert.ok(from.getX(1)>to.getX(0))
  jets.flush(1.41,1)
  assert.equal(g.instanceCount,0)
  assert.equal(jets.mesh.visible,false)
  jets.dispose()
})

test('the magnetic wake has no pre-launch tail and respects the fixed instance budget',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.001})
  const push=(length:number)=>jets.plasma(2,6,3,.8,-.6,0,.179,length,.45)
  const g=jets.mesh.geometry,from=g.getAttribute('iFrom')
  push(0)
  jets.flush(1,1)
  assert.equal(g.instanceCount,0)
  for(let i=0;i<1200;i++)push(.125)
  jets.flush(1.01,.45)
  assert.ok(g.instanceCount>0)
  assert.equal(g.instanceCount,from.count)
  assert.ok(Math.abs(from.getX(0)-1.9)<1e-6)
  assert.ok(Math.abs(from.getY(0)-6.075)<1e-6)
  assert.equal(jets.mesh.material.uniforms.uPower.value,.45)
  jets.clear()
  assert.equal(g.instanceCount,0)
  jets.dispose()
})

test('low streams light the ground in the same draw and retain the same width at packet boundaries',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const m=new T.Vector3(5,.7,2)
  for(let i=0;i<4;i++){
    const d=.6+i*1.2
    jets.packet(0,.05+.1*i,d,.105,5+d,.7,2+(i%2)*.4,1,0,0,m)
  }
  jets.flush(1,1)
  const g=jets.mesh.geometry,from=g.getAttribute('iFrom'),to=g.getAttribute('iTo')
  assert.equal(g.instanceCount,8)
  for(let i=0;i<4;i++){
    assert.ok(to.getY(i)>.69)
    assert.ok(to.getY(i+4)>0 && to.getY(i+4)<.005)
    assert.ok(to.getW(i+4)>to.getW(i))
    assert.equal(to.getX(i),to.getX(i+4))
    assert.equal(to.getZ(i),to.getZ(i+4))
    if(i){
      assert.equal(from.getZ(i),to.getZ(i-1))
      assert.equal(from.getW(i+4),to.getW(i+3))
    }
  }
  jets.dispose()
})

test('a spent fuel packet can bridge only its own forward impact and only for one feed interval',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const g=jets.mesh.geometry
  const emit=(time:number)=>{
    for(const mount of [16,17,18,19])jets.packet(mount,.37,5.6,.1,6,3,2,1,0,0)
    jets.flush(time,1)
  }
  emit(2)
  assert.equal(g.instanceCount,4)
  jets.contact(16,7.2,3,2,1,0)
  jets.contact(18,5,3,2,1,0) // jet already past
  jets.contact(19,11,3,2,1,0) // different target
  emit(2.07)
  assert.equal(g.instanceCount,5)
  assert.equal(g.getAttribute('iFrom').getX(1),6)
  assert.ok(Math.abs(g.getAttribute('iTo').getX(1)-7.2)<1e-5)
  emit(2.18)
  assert.equal(g.instanceCount,4)
  jets.dispose()
})

test('plasma discharges from the exit centre at every angle, before a tail is visible',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const g=jets.mesh.geometry
  for(const v of [new T.Vector3(0,-1,0),new T.Vector3(.8,-.6,0),new T.Vector3(-1,0,0)]){
    const tip=new T.Vector3(4,7,8)
    jets.head(4,7,8,v.x,v.y,v.z,.08,1)
    jets.flush(.3,1)
    assert.equal(g.instanceCount,1)
    const end=new T.Vector3().fromBufferAttribute(g.getAttribute('iTo'),0)
    const start=new T.Vector3().fromBufferAttribute(g.getAttribute('iFrom'),0)
    assert.equal(start.distanceTo(tip),0)
    assert.ok(end.sub(start).distanceTo(v)<1e-6)
  }
  jets.dispose()
})

test('plasma reflected light stays under the moving core and weakens at altitude',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const g=jets.mesh.geometry,energy:number[]=[]
  for(const y of [.3,1.5,3]){
    const x=7-y
    jets.head(x,y,4,-1,0,0,.2,.44)
    jets.flush(y,1)
    assert.equal(g.instanceCount,2)
    const a=g.getAttribute('iFrom'),b=g.getAttribute('iTo')
    assert.ok(Math.abs((a.getX(1)+b.getX(1))*.5-x)<1e-6)
    assert.ok(a.getY(1)>0 && a.getY(1)<.005)
    assert.equal(a.getZ(1),4)
    energy.push(g.getAttribute('iEnds').getZ(1))
  }
  assert.ok(energy[0]>energy[1] && energy[1]>energy[2] && energy[2]>0)
  jets.dispose()
})

test('a sweep to the next target cannot stretch one fuel pulse sideways or back to an old contact',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  jets.packet(1,.21,3,.11,3,4,5,1,0,0)
  jets.packet(1,.31,3.2,.11,3.2,4,7,1,0,0)
  jets.contact(1,3.4,4,5.5,1,0)
  jets.flush(0,1)
  const g=jets.mesh.geometry,a=g.getAttribute('iFrom'),b=g.getAttribute('iTo')
  assert.equal(g.instanceCount,2)
  for(let i=0;i<2;i++){
    assert.equal(a.getZ(i),b.getZ(i))
    assert.ok(b.getX(i)>a.getX(i))
    assert.equal(g.getAttribute('iEnds').getY(i),0)
  }
  jets.dispose()
})

test('the first fuel junction rolls into the flow without moving the nozzle or advancing front',()=>{
  // Bastion, seed 5, T303. Two neighbouring packets used to form a
  // 46-degree elbow at the first seam of this light spray.
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const origin=new T.Vector3(78.995,.32,47.309)
  const knee=new T.Vector3(79.495,.3,46.159), head=new T.Vector3(80.705,.28,45.719)
  for(const [i,p] of [knee,head].entries()){
    const dir=p.clone().sub(origin).normalize()
    jets.packet(1,.09+i*.1,p.distanceTo(origin),.025,p.x,p.y,p.z,dir.x,dir.y,dir.z,origin,.36)
  }
  jets.flush(1,1)
  const g=jets.mesh.geometry, a=g.getAttribute('iFrom'), b=g.getAttribute('iTo')
  assert.equal(g.instanceCount,4) // two fuel segments and their reflected light
  const joint=new T.Vector3().fromBufferAttribute(b,0)
  assert.ok(new T.Vector3().fromBufferAttribute(a,0).distanceTo(origin)<1e-5)
  assert.ok(new T.Vector3().fromBufferAttribute(a,1).equals(joint))
  assert.ok(new T.Vector3().fromBufferAttribute(b,1).distanceTo(head)<1e-5)
  assert.ok(joint.clone().sub(origin).angleTo(head.clone().sub(joint))<.4)
  assert.equal(a.getX(3),joint.x)
  assert.equal(b.getZ(2),joint.z)
  jets.dispose()
})

test('a compact plasma bolt clears its bore before the violet wake opens',async()=>{
  const {boltFlight,boltRelease,boltHue}=await import('../src/client/render3d/thermalJets.ts')
  const thermal=new ThermalJets(new T.Texture(),{value:.001})
  const g=thermal.mesh.geometry, from=g.getAttribute('iFrom'), to=g.getAttribute('iTo')
  const ends=g.getAttribute('iEnds')
  const flashes:number[][]=[], lights:number[][]=[]
  const fx={thermal,hdr:1,eye:new T.Vector3(),emitters:{
    add:{emit:()=>{}},
    tongue:(...args:number[])=>flashes.push(args),
    lights:{pulse:(_:T.Vector3,...args:number[])=>lights.push(args)},
  }} as unknown as Parameters<typeof boltFlight>[0]
  const m=new T.Vector3(3,1,2), axis=new T.Vector3(-.8,-.6,0), bore=.12
  boltRelease(fx,m,axis,bore)
  assert.deepEqual(flashes[0].slice(0,6),[...m.toArray(),...axis.toArray()])
  assert.ok(new T.Vector3().fromArray(lights[0]).sub(m).dot(axis)>0)
  assert.equal(lights[0][5],boltHue)
  let aperture=0
  for(const d of [0,.09,.8]){
    const pos=m.clone().addScaledVector(axis,d)
    boltFlight(fx,pos.x,pos.y,pos.z,axis.x,axis.y,axis.z,d,bore,.4,d/27)
    thermal.flush(.4,1)
    const head=d>0?1:0
    assert.equal(g.instanceCount,head+2)
    assert.ok(new T.Vector3().fromBufferAttribute(from,head).distanceTo(pos)<1e-6)
    for(let i=0;i<g.instanceCount;i++)assert.equal(ends.getW(i),1)
    if(!d)aperture=from.getW(0)
    else{
      assert.ok(new T.Vector3().fromBufferAttribute(from,0).sub(m).dot(axis)>0)
      assert.ok(new T.Vector3().fromBufferAttribute(to,0).distanceTo(pos)<1e-6)
      assert.ok(from.getW(head)>aperture)
    }
  }
  thermal.head(1,.2,3,1,0,0,.2,.3)
  thermal.flush(.6,1)
  assert.equal(g.instanceCount,2)
  assert.equal(ends.getW(0),0)
  assert.equal(ends.getW(1),0)
  thermal.dispose()
})

test('EMP channels stay attached in flight and share the low-altitude discharge spectrum',async()=>{
  const {pulseFlight,pulseHue,boltRelease}=await import('../src/client/render3d/thermalJets.ts')
  const thermal=new ThermalJets(new T.Texture(),{value:.001})
  const g=thermal.mesh.geometry,from=g.getAttribute('iFrom'),to=g.getAttribute('iTo')
  const flow=g.getAttribute('iFlow'),ends=g.getAttribute('iEnds')
  const colors:number[]=[]
  const fx={thermal,hdr:1,eye:new T.Vector3(),emitters:{
    add:{emit:()=>{}},
    tongue:()=>assert.fail('electromagnetic release should be cold'),
    lights:{pulse:(_:T.Vector3,...args:number[])=>colors.push(args[5])}
  }} as unknown as Parameters<typeof pulseFlight>[0]
  const direction=new T.Vector3(.8,0,-.6), tip=new T.Vector3(8,1,2)
  boltRelease(fx,tip,direction,.1,true)
  assert.deepEqual(colors,[pulseHue])
  for(const d of [0,.155,.35,.63,2.1]){
    const pos=tip.clone().addScaledVector(direction,d)
    pulseFlight(fx,pos.x,pos.y,pos.z,direction.x,0,direction.z,d,.1,.8,d/7)
    thermal.flush(d/7,1)
    const index=Number(d>0)
    assert.equal(g.instanceCount,index+2)
    for(let i=0;i<g.instanceCount;i++)assert.equal(ends.getW(i),2)
    assert.equal(flow.getW(index),2)
    assert.equal(flow.getW(index+1),-2)
    const core=new T.Vector3().fromBufferAttribute(from,index)
    assert.ok(core.distanceTo(pos)<1e-6)
    if(d){
      assert.equal(flow.getW(0),1)
      assert.equal(core.distanceTo(new T.Vector3().fromBufferAttribute(to,0)),0)
      const rear=new T.Vector3().fromBufferAttribute(from,0)
      assert.ok(rear.sub(tip).dot(direction)>0)
      assert.ok(rear.cross(direction).length()<1e-6)
    }
  }
  thermal.flush(1,1)
  assert.equal(g.instanceCount,0)
  thermal.dispose()
})

test('slower Napalm pulses keep a continuous core until the valve cuts off',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const fx={thermal:jets,emitters:{tongue:()=>{}}} as unknown as Parameters<typeof fuelFlight>[0]
  const muzzle=new T.Vector3(3,4,1)
  const push=(age:number)=>fuelFlight(fx,42,age,11.3*age,.1,3+11.3*age,4,1,1,0,0,false,muzzle,'napalm')
  // A zero-length sample can arrive on the same frame as a new shot.
  // Do not extend the following parcel upstream through the bell.
  push(.30);push(0);push(.15)
  jets.flush(1,1)
  const g=jets.mesh.geometry
  const a=g.getAttribute('iFrom'),b=g.getAttribute('iTo'),e=g.getAttribute('iEnds')
  assert.equal(g.instanceCount,2)
  assert.equal(a.getX(0),3)
  assert.equal(e.getX(0),0)
  assert.equal(e.getZ(0),1)
  assert.equal(e.getW(0),1)
  assert.equal(b.getX(0),a.getX(1))
  assert.equal(b.getW(0),a.getW(1))
  jets.contact(42,7.36,4,1,1,0)
  push(.341);push(.191)
  jets.flush(1.041,1)
  assert.equal(g.instanceCount,3)
  assert.ok(a.getX(0)>3.4)
  assert.equal(e.getZ(0),0)
  assert.equal(e.getW(2),1)
  assert.ok(Math.abs(b.getX(2)-7.36)<1e-5)
  jets.flush(1.22,1)
  assert.equal(g.instanceCount,0)
  jets.dispose()
})

test('a fresh pulse on the hit tick keeps the flame continuous only while aimed into that plate',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const muzzle=new T.Vector3(2,4,3)
  for(const [key,dir] of [[0,1],[1,-1],[2,0]]){
    jets.contact(key,4.4,4,3,1,0)
    jets.packet(key,0,0,.11,2,4,3,dir,0,dir?0:1,muzzle,.66,true)
  }
  jets.flush(0,1)
  const g=jets.mesh.geometry
  assert.equal(g.instanceCount,1)
  assert.equal(g.getAttribute('iFrom').getX(0),2)
  assert.ok(Math.abs(g.getAttribute('iTo').getX(0)-4.4)<1e-6)
  assert.equal(g.getAttribute('iEnds').getX(0),0)
  jets.flush(.04,1)
  assert.equal(g.instanceCount,0)
  jets.dispose()
})

test('fuel spent on launch fills just the live forward gap and shuts off on the next draw',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const g=jets.mesh.geometry,from=g.getAttribute('iFrom'),to=g.getAttribute('iTo')
  const tip=new T.Vector3(4,4,0),axis=new T.Vector3(1,0,0),plate=new T.Vector3(6,4,0)
  jets.pointBlank(0,tip,axis,plate,.1,'inferno')
  jets.pointBlank(0,tip,axis,plate,.1,'inferno')
  jets.pointBlank(1,tip,axis,new T.Vector3(2,4,0),.1,'inferno')
  jets.pointBlank(2,tip,axis,new T.Vector3(7,4,0),.1,'inferno')
  jets.flush(.01,1)
  assert.equal(g.instanceCount,1)
  assert.equal(from.getX(0),tip.x)
  assert.equal(to.getX(0),plate.x)
  jets.flush(.035,1)
  assert.equal(g.instanceCount,0)
  jets.dispose()
})

test('a scattered jet reaches the moving knee between contacts and releases on shutoff',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const g=jets.mesh.geometry, tip=g.getAttribute('iTo'), ends=g.getAttribute('iEnds')
  const knee=new T.Vector3(8,4,1)
  jets.contact(0,8,4,1,1,0,1.8,knee)
  const angle=.31
  const tail=new T.Vector3((5-1.47)*Math.cos(angle),4,(5-1.47)*Math.sin(angle))
  const push=()=>jets.packet(0,.33,5,.1,5*Math.cos(angle),4,5*Math.sin(angle),
    Math.cos(angle),0,Math.sin(angle),null,.36)
  for(const t of [.01,.075,.15]){
    knee.y+=.16
    push()
    jets.flush(t,1)
    assert.equal(g.instanceCount,2)
    // An impact can steer the front. It cannot pull already detached
    // fuel sideways, even if the struck panel is still moving.
    assert.ok(new T.Vector3().fromBufferAttribute(g.getAttribute('iFrom'),0).distanceTo(tail)<1e-6)
    assert.ok(new T.Vector3().fromBufferAttribute(tip,1).distanceTo(knee)<1e-6)
    assert.equal(ends.getY(1),-1)
  }
  push()
  jets.flush(.2,1)
  assert.equal(g.instanceCount,1)
  jets.flush(.3,1)
  assert.equal(g.instanceCount,0)
  jets.dispose()
})

test('a late hit can guide the last two packets without splitting the released tail',()=>{
  const jets=new ThermalJets(new T.Texture(),{value:.002})
  const tip=new T.Vector3(7,4,2.4)
  jets.contact(1,tip.x,tip.y,tip.z,1,0,0,tip)
  for(const [age,d,angle] of [[.35,5.05,0],[.45,7.27,.32]]){
    const x=Math.cos(angle),z=Math.sin(angle)
    jets.packet(1,age,d,.025,x*d,4,z*d,x,0,z,null,.36)
  }
  jets.flush(.05,1)
  const g=jets.mesh.geometry,a=g.getAttribute('iFrom'),b=g.getAttribute('iTo')
  assert.equal(g.instanceCount,3)
  assert.equal(a.getZ(0),0)
  for(let i=1;i<3;i++){
    assert.equal(g.getAttribute('iEnds').getX(i),1)
    assert.deepEqual(new T.Vector3().fromBufferAttribute(a,i),new T.Vector3().fromBufferAttribute(b,i-1))
  }
  assert.ok(new T.Vector3().fromBufferAttribute(b,2).distanceTo(tip)<1e-5)
  jets.dispose()
})

test('simulation contacts survive three complete display ticks at both 20 and 60 Hz',()=>{
  for(const hz of [20,60]){
    const jets=new ThermalJets(new T.Texture(),{value:.002});
    jets.flush(1,1);
    jets.contact(16,7.2,3,2,1,0,0,new T.Vector3(7.2,3,2),1/hz);
    for(let i=0;i<=hz*.2;i++){
      jets.packet(16,.37,5.6,.1,6,3,2,1,0,0);
      jets.flush(1+(1+i)/hz,1);
      assert.equal(jets.mesh.geometry.instanceCount,i/hz<=.163 ? 2 : 1);
    }
    jets.dispose();
  }
});

test('bolt optics brighten with output and widen with fitted glass while the discharge stays forward',async()=>{
  const {boltRelease}=await import('../src/client/render3d/thermalJets.ts')
  const tip=new T.Vector3(4,1.2,3),axis=new T.Vector3(-.6,.64,.48)
  for(const electrical of [false,true]){
    function sample(diameter:number,load:number){
      const add:number[][]=[],lights:number[][]=[]
      const fx={hdr:1,eye:new T.Vector3(),emitters:{
        add:{emit:(...args:number[])=>add.push(args)},tongue:()=>{},
        lights:{pulse:(_:T.Vector3,...args:number[])=>lights.push(args)}
      }} as unknown as Parameters<typeof boltRelease>[0]
      boltRelease(fx,tip,axis,diameter,electrical,load)
      assert.equal(lights.length,1)
      for(const p of [...add,...lights]){
        const pos=new T.Vector3().fromArray(p).sub(tip)
        assert.ok(pos.dot(axis)>diameter)
        assert.ok(pos.cross(axis).length()<1e-8)
      }
      assert.equal(add.length,2)
      for(const p of add){
        assert.ok(new T.Vector3().fromArray(p,3).dot(axis)>=0)
        assert.ok(p[6]>.04&&p[6]<.13&&p[7]>p[8])
      }
      return [lights[0][3],...add.map(p=>p[7]),lights[0][6],...add.map(p=>p[14])]
    }
    const base=sample(.072,.63), boosted=sample(.072,1.1), larger=sample(.116,.63)
    base.forEach((x,i)=>{
      assert.ok(boosted[i]>x)
      assert.ok(i<3?larger[i]>x:larger[i]>=x)
    })
  }
})

test('the siege discharge outlasts a field projector even at the same bore diameter',async()=>{
  const {boltRelease,projectorFlash}=await import('../src/client/render3d/thermalJets.ts')
  const veil:number[][]=[]
  const fx={hdr:1,eye:new T.Vector3(),emitters:{
    add:{emit:(...args:number[])=>{if(args[12]===9)veil.push(args)}},
    lights:{pulse:()=>{}},tongue:()=>{},spill:()=>{},lodN:()=>0
  }} as unknown as Parameters<typeof boltRelease>[0]
  const tip=new T.Vector3(4,1,2),axis=new T.Vector3(.8,-.6,0)
  boltRelease(fx,tip,axis,.123)
  projectorFlash(fx,true,tip.x,tip.y,tip.z,1,0,axis,.123)
  projectorFlash(fx,true,tip.x,tip.y,tip.z,1,0,axis,.123,3.4)
  const [field,siege,charged]=veil
  assert.equal(veil.length,3)
  assert.ok(siege[6]>field[6]&&siege[6]<.17)
  assert.ok(siege[7]>field[7]&&charged[7]>siege[7])
  for(const v of veil){
    assert.ok(new T.Vector3().fromArray(v).sub(tip).dot(axis)>.12)
    assert.ok(new T.Vector3().fromArray(v,3).normalize().dot(axis)>.999)
  }
})
