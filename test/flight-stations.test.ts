import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts'
import { flightStation, flightStations } from '../src/client/proto3d/foundry/aviation.ts'
import { buildHull, makeShell } from '../src/client/proto3d/foundry/hulls.ts'
import { rotaryTools } from '../src/client/proto3d/foundry/rotaryTools.ts'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts'

const frames=['drone','gunship','heavyheli','bomberhull','strikejet','interceptor','deltawing','stratobomber','strategic','superfortress']

test('a rolled nacelle lip leaves the inlet and spinner visible through both ends',()=>{
  for(const far of [true,false]){
    const {tools,finish}=makeShell(far)
    rotaryTools(tools,far).jacket('trim',[[0,-.11,.11,.11],[.074,-.1,.1,.1]],
      -2.84,2.83,1,.002,.9)
    const shroud=finish()
    for(const side of [-1,1])for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const start=new T.Vector3(.2*side,.062*Math.sin(a),.062*Math.cos(a))
      const ray=new T.Raycaster(start,new T.Vector3(-side,0,0),0,.4)
      assert.equal(ray.intersectObject(shroud,true).length,0,'wrapped inlet has a false end cap')
    }
  }
})

test('each flight station reaches a structural surface and clears the airframe while training',()=>{
  for(const id of frames)for(const far of [false,true]){
    const ch=CHASSIS_BY_ID.get(id)!
    // Test against the bare airframe. Including the saddle in this probe
    // would let a detached pylon pass by intersecting its own hardware.
    const hull=buildHull('aircraft',0,far,'cannon',id)
    const pairs=Math.floor((ch.maxWeapons??ch.mounts.length)/2)
    for(const top of [false,true])for(let pair=0;pair<=pairs;pair++){
      const {x,y,z,rootY}=flightStation(id,Math.max(0,2*pair-1),Math.max(1,pair*2),top)
      const pivot=new T.Vector3(x,y,z)
      const label=id+' pair '+pair+(top?' upper':' lower')+(far?' far':' near')
      const seat=new T.Raycaster(pivot,new T.Vector3(0,top?-1:1,0),0,Math.abs(rootY-y))
      const hit=seat.intersectObject(hull,true)[0]
      assert.ok(hit && hit.distance>.054,label+' needs a clear seat anchored in the hull')
      for(const yaw of [0,.3,-.3,.8,-.8,Math.PI/2,-Math.PI/2,Math.PI]){
        const dir=new T.Vector3(Math.cos(yaw),top?.13:-.13,Math.sin(yaw)).normalize()
        const ray=new T.Raycaster(pivot,dir,0,.66)
        assert.equal(ray.intersectObject(hull,true).length,0,label+' obstruction at '+yaw)
      }
    }
  }
})

test('air-only and ground weapons form separate mirrored pairs even when their slots alternate',()=>{
  const arms=['flak','cannon','flak','cannon'].map(id=>MODULE_BY_ID.get(id)!)
  const racks=flightStations('strategic',arms)
  for(const i of [0,1]){
    const a=racks[i],b=racks[i+2]
    assert.equal(a.top,i===0)
    assert.equal(a.y>a.rootY,a.top)
    assert.ok(a.z!==0)
    assert.deepEqual({...a,z:-a.z},b)
  }
})

test('a dual-role gun gets a ventral fork, the AA launcher a dorsal fork and the bomb a fixed shoe',()=>{
  const mounts=['ac40','bombs','aamissile']
  const unit=buildFoundryUnit({id:'air',name:'Test',chassis:'strategic',mobility:'jet',mounts},0,true,()=>new T.Mesh())
  const [gun,bomb,aa]=unit.turrets
  assert.ok(gun.yaw.position.y<0 && aa.yaw.position.y>0)
  assert.equal(gun.yaw.getObjectByName('bearing0')?.parent,gun.yaw)
  assert.equal(aa.yaw.getObjectByName('bearing2')?.parent,aa.yaw)
  assert.equal(bomb.yaw.getObjectByName('bearing1'),undefined)
  assert.ok(bomb.fixed && !gun.fixed && !aa.fixed)
})

test('aircraft fire clear of their actual skids, pylons, engine decks and rotor sweep',()=>{
  // The simplified bare-hull survey above omits the live moving rotors,
  // embedded saddles, landing rails and the second gun's opposite pylon.
  const installations: [string,string,string,number][]=[
    ['drone','rotor','twinmg',1],['gunship','rotor','ac40',2],
    ['heavyheli','rotor','heavyflak',2],['heavyheli','rotor','autocannon',2],
    ['strikejet','jet','aamissile',2],['interceptor','jet','aamissile',2],
    ['superfortress','jet','flak',2],['strategic','jet','flak',1],
    ['stratobomber','jet','cruise',2],['bomberhull','gravlift','firebomb',2],
  ]
  for(const [id,mobility,weapon,count] of installations)for(const far of [true,false]){
    const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>i===0||count===2&&i===(id==='superfortress'?2:1)?weapon:null)
    const u=buildFoundryUnit({id,name:id,chassis:id,mobility,mounts},0,far,()=>new T.Mesh())
    const hull=u.body.getObjectByName('hull')!
    const gear=u.root.getObjectByName('gear')!.parent!
    const top=!MODULE_BY_ID.get(weapon)!.targetsGround
    u.root.updateMatrixWorld(true)
    for(const t of u.turrets)for(const pitch of [0,top?.14:-.14,top?.62:-.62]){
      for(let k=0;k<16;k++){
        t.yaw.rotation.y=k*Math.PI/8
        t.pitch.rotation.z=pitch
        t.yaw.updateMatrixWorld(true)
        const direction=new T.Vector3(1,0,0).transformDirection(t.pitch.matrixWorld)
        for(const tip of t.muzzles){
          const start=tip.getWorldPosition(new T.Vector3()).addScaledVector(direction,-tip.position.x)
          const ray=new T.Raycaster(start,direction,0,1.25*u.L)
          const hit=ray.intersectObjects([hull,gear],true)[0]
          assert.ok(!hit,id+' '+weapon+' at '+k+' / '+pitch+' hit '+hit?.object.name)
        }
      }
    }
  }
})

test('both rows of a suspended rocket cassette clear the wing and their own fork',()=>{
  for(const [id,weapon] of [['gunship','rockets'],['heavyheli','rockets'],['heavyheli','swarm']]){
    for(const far of [true,false]){
      const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>i<2?weapon:null)
      const u=buildFoundryUnit({id,name:id,chassis:id,mobility:'rotor',mounts},0,far,()=>new T.Mesh())
      u.root.updateMatrixWorld(true)
      for(const [i,t] of u.turrets.entries()){
        const fork=t.yaw.getObjectByName('bearing'+i)!
        const meshes:T.Mesh[]=[]
        for(const part of [fork,u.body.getObjectByName('hull')!,u.root.getObjectByName('gear')!.parent!]){
          part.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
        }
        const parts=solidsFor(u,meshes)
        const {length,diameter}=t.store!
        for(const pitch of [0,-.07,-.28,-.62])for(let k=0;k<16;k++){
          t.yaw.rotation.y=k*Math.PI/8
          t.pitch.rotation.z=pitch
          t.yaw.updateMatrixWorld(true)
          const dir=new T.Vector3(1,0,0).transformDirection(t.pitch.matrixWorld)
          // The normal firing check skips a gun's own geometry. Include
          // the fork here, and clear the folded skin as well as its axis.
          for(const tip of t.muzzles)for(const [dy,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
            const origin=tip.localToWorld(new T.Vector3(0,dy*diameter/2,dz*diameter/2))
            const stop=origin.clone().addScaledVector(dir,u.L)
            const hit=obstacle(parts,undefined,-2,origin.addScaledVector(dir,-length),stop)
            assert.ok(!hit,id+' '+weapon+' through '+hit?.name+' at '+k+' / '+pitch)
          }
        }
      }
    }
  }
})

test('suspended breeches remain below the yaw race throughout a straight-down attack',()=>{
  for(const [chassis,weapon] of [
    ['heavyheli','swarm'],['heavyheli','rockets'],['gunship','rockets'],
    ['gunship','ac40'],['gunship','cannon75'],['gunship','tesla'],
    ['drone','rocketL'],['drone','grenade'],['drone','laser'],['drone','twinmg'],
  ]){
    for(const far of [false,true])for(const paired of chassis==='drone'?[false]:[false,true]){
      const mounts=paired?[weapon,weapon]:[weapon]
      const u=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:'rotor',mounts},0,far,()=>new T.Mesh())
      u.root.updateMatrixWorld(true)
      for(const [index,t] of u.turrets.entries()){
        const p=new T.Vector3()
        const inverse=t.pitch.matrixWorld.clone().invert()
        let crown=-Infinity
        t.pitch.traverse(m=>{
          if(!(m instanceof T.Mesh))return
          const local=inverse.clone().multiply(m.matrixWorld)
          const vertices=m.geometry.attributes.position
          for(let i=0;i<vertices.count;i++){
            p.fromBufferAttribute(vertices,i).applyMatrix4(local)
            // max(y cos(a) - x sin(a)), a in [0, pi/2]. Aft upper
            // corners reach their highest point between the stops.
            const rise=p.x<0&&p.y>0?Math.hypot(p.x,p.y):Math.max(-p.x,p.y)
            crown=Math.max(crown,rise+t.pitch.position.y)
          }
        })
        // Some turrets turn on a high central ring with open space
        // above the trunnions. Measure the actual ceiling between the
        // rotating cheeks and include the fixed pylon in the probe.
        const ray=new T.Raycaster(t.yaw.getWorldPosition(p),new T.Vector3(0,1,0))
        const race=ray.intersectObjects([u.body.getObjectByName('hull')!,
          t.yaw.getObjectByName('bearing'+index)!],true)[0]
        const limit=t.pitch.position.y<0?0:race.distance
        assert.ok(crown<limit,chassis+' '+weapon+' clips the race by '+(crown-limit))
      }
    }
  }
})

test('both armed wing pylons can slew broadside without a tube entering the opposite pod',()=>{
  for(const [id,weapon] of [['gunship','rockets'],['heavyheli','swarm'],['heavyheli','rockets']]){
    for(const far of [true,false]){
      const u=buildFoundryUnit({id,name:id,chassis:id,mobility:'rotor',mounts:[weapon,weapon]},
        0,far,()=>new T.Mesh())
      const meshes:T.Mesh[]=[]
      u.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
      const parts=solidsFor(u,meshes)
      for(const pitch of [0,-.12,-.31])for(const side of [-1,1])for(const offset of [-.086,0,.086]){
        for(const t of u.turrets){
          t.yaw.rotation.y=side*Math.PI/2+offset
          t.pitch.rotation.z=pitch
        }
        u.root.updateMatrixWorld(true)
        for(const [i,t] of u.turrets.entries())for(const tip of t.muzzles){
          const start=tip.localToWorld(new T.Vector3(-tip.position.x,0,0))
          const hit=obstacle(parts,undefined,i,start,tip.getWorldPosition(new T.Vector3()))
          assert.ok(!hit,id+' '+weapon+' crosses '+hit?.name+' at '+[pitch,side,offset])
        }
      }
    }
  }
})

test('dual-role rotorcraft guns stop at the keel when tracking a high crossing pass',()=>{
  for(const [id,weapon,count] of [
    ['drone','twinmg',1],['drone','laser',1],['gunship','ac40',1],['gunship','tesla',2],
  ] as const)for(const far of [false,true]){
    const u=buildFoundryUnit({id,name:id,chassis:id,mobility:'rotor',mounts:Array(count).fill(weapon)},
      0,far,()=>new T.Mesh())
    const meshes:T.Mesh[]=[]
    u.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
    const parts=solidsFor(u,meshes)
    u.root.updateMatrixWorld(true)
    for(const t of u.turrets)for(let k=0;k<24;k++){
      const a=k*Math.PI/12
      const point=new T.Vector3(Math.cos(a),5,Math.sin(a)).add(t.yaw.getWorldPosition(new T.Vector3()))
      for(const [tube,tip] of t.muzzles.entries()){
        layGun(t,t.yaw.parent!.matrixWorld,point,tube)
        t.yaw.updateMatrixWorld(true)
        assert.ok(t.atStop,id+' raised its gun into the keel')
        const start=tip.localToWorld(new T.Vector3(-tip.position.x,0,0))
        const hit=obstacle(parts,undefined,u.turrets.indexOf(t),start,tip.getWorldPosition(new T.Vector3()))
        assert.ok(!hit,id+' bore crosses '+hit?.name+' at '+k)
      }
    }
  }
})

test('a bomber with one gun and one gravity store keeps both on independent centreline stations',()=>{
  for(const id of ['strategic','superfortress']){
    const [bay,gun]=flightStations(id,['heavybomb','cannon'].map(id=>MODULE_BY_ID.get(id)!))
    assert.equal(bay.z,0)
    assert.equal(gun.z,0)
    assert.ok(bay.fixed&&!gun.fixed)
    assert.ok(bay.x+bay.length<gun.x)
  }
  const [left,nose,right]=flightStations('superfortress',['heavybomb','ac40','bombs'].map(id=>MODULE_BY_ID.get(id)!))
  assert.equal(nose.z,0)
  assert.ok(left.z===-right.z&&Math.abs(left.z)>nose.length,'bombers use the outer bays for a pair')
})

test('aircraft clear their own trunnion stubs, bomb doors and engine decks while aiming',()=>{
  for(const [id,mounts] of [
    ['interceptor',['aamissile','aamissile']],['interceptor',['laser','laser']],
    ['strikejet',['guidedrocket','guidedrocket']],['strikejet',['aamissile','aamissile']],
    ['strategic',['flak',null,'heavybomb']],['superfortress',['ac40','heavybomb',null,'bombs']],
    ['superfortress',['flak','heavybomb','flak','bombs']],
  ] as [string,(string|null)[]][])for(const far of [true,false]){
    const u=buildFoundryUnit({id,name:id,chassis:id,mobility:'jet',mounts},0,far,()=>new T.Mesh())
    u.root.updateMatrixWorld(true)
    const meshes:T.Mesh[]=[]
    u.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
    const parts=solidsFor(u,meshes)
    // Only the moving receiver is excluded. A through-shaft hidden
    // inside that receiver is an obstruction, even in the distant mesh.
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    for(let k=0;k<24;k++)for(const rise of [-2,-.18,.12,2]){
      const a=k*Math.PI/12
      const point=new T.Vector3(Math.cos(a),rise,Math.sin(a)).multiplyScalar(2*u.L)
      for(const t of u.turrets)if(!t.fixed){
        layGun(t,t.yaw.parent!.matrixWorld,point,0)
        t.yaw.updateMatrixWorld(true)
      }
      for(const [i,t] of u.turrets.entries())if(!t.fixed)for(const [tube,tip] of t.muzzles.entries()){
        layGun(t,t.yaw.parent!.matrixWorld,point,tube)
        t.yaw.updateMatrixWorld(true)
        const start=tip.localToWorld(new T.Vector3(-tip.position.x,0,0))
        const hit=obstacle(parts,undefined,i,start,tip.getWorldPosition(new T.Vector3()))
        assert.ok(!hit,id+' '+mounts+' crosses '+hit?.name+' at '+[k,rise,i,tube])
      }
    }
  }
})

test('wing tips and duct rings fit the assigned deployment lane at both detail levels',()=>{
  for(const id of ['deltawing','bomberhull','interceptor','strikejet','stratobomber','strategic','superfortress']){
    const ch=CHASSIS_BY_ID.get(id)!
    for(const far of [true,false]){
      const u=buildFoundryUnit({id,name:id,chassis:id,mobility:id==='bomberhull'?'gravlift':'jet',
        mounts:ch.mounts.map(()=>null)},0,far,()=>new T.Mesh())
      const box=new T.Box3().setFromObject(u.root,true)
      const width=2*Math.max(-box.min.z,box.max.z)*foundryScale(u.S)
      assert.ok(width<=ch.footprint![0],id+' intrudes into the next lane at '+width)
    }
  }
})

test('fixed stores separate from the belly at the centre of the moving payload',()=>{
  for(const [id,mobility,weapon] of [
    ['deltawing','jet','clusterbombs'],['bomberhull','gravlift','heavybomb'],
    ['stratobomber','jet','empbomb'],['strategic','jet','bombs'],['superfortress','jet','heavybomb'],
  ])for(const far of [true,false]){
    const slot=id==='superfortress'?1:0
    const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>i===slot?weapon:null)
    const u=buildFoundryUnit({id,name:id,chassis:id,mobility,mounts},0,far,()=>new T.Mesh())
    u.root.updateMatrixWorld(true)
    const t=u.turrets[0]
    assert.ok(t.fixed && t.ammo && t.muzzles.length)
    const store=new T.Box3().setFromObject(t.ammo,true)
    const pivot=t.yaw.getWorldPosition(new T.Vector3())
    assert.ok(store.max.y<pivot.y,id+' release rail cuts through the store')
    // Also clear the ends of the casing and folded fins. A single ray
    // through the release marker misses an overhanging belly fairing.
    const hull=u.body.getObjectByName('hull')!
    for(const x of [.03,.25,.67,.93])for(const z of [.03,.5,.97]){
      const point=store.min.clone().lerp(store.max,x)
      point.setY(-u.W).setZ(T.MathUtils.lerp(store.min.z,store.max.z,z))
      const path=new T.Raycaster(point,new T.Vector3(0,1,0),0,u.W+store.max.y)
      assert.equal(path.intersectObject(hull,false).length,0,id+' blocked at '+[x,z])
    }
    for(const tip of t.muzzles){
      const release=tip.getWorldPosition(new T.Vector3())
      assert.ok(store.containsPoint(release))
      assert.ok(Math.abs(release.x-store.getCenter(new T.Vector3()).x)<store.getSize(new T.Vector3()).x*.06)
      const fall=new T.Raycaster(release,new T.Vector3(0,-1,0))
      assert.equal(fall.intersectObject(u.body.getObjectByName('hull')!,false).length,0)
    }
  }
})

test('the Superfortress carries each outboard store under a continuous keel, clear for release',()=>{
  for(const far of [true,false]){
    const mounts=['flak','heavybomb','flak','heavybomb']
    const u=buildFoundryUnit({id:'test',name:'Test',chassis:'superfortress',mobility:'jet',mounts},0,far,()=>new T.Mesh())
    u.root.updateMatrixWorld(true)
    const hull=u.body.getObjectByName('hull')!
    const bays=u.turrets.filter(t=>t.fixed)
    assert.equal(bays.length,2)
    for(const bay of bays){
      const store=new T.Box3().setFromObject(bay.ammo!,true)
      for(const x of [.04,.34,.68,.96]){
        const p=store.getCenter(new T.Vector3())
        p.x=T.MathUtils.lerp(store.min.x,store.max.x,x)
        p.y=-u.L
        const keel=new T.Raycaster(p,new T.Vector3(0,1,0)).intersectObject(hull,false)[0]
        assert.ok(keel,'exposed store protrudes past the engine')
        assert.ok(keel.point.y>store.max.y,'keel obstructs bomb release')
      }
    }
  }
})

test('bay leaves sweep outside every gravity store, including outboard fins, before release',()=>{
  for(const weapon of ['bombs','heavybomb','clusterbombs','stunbomb','empbomb','stuncluster']){
    const u=buildFoundryUnit({id:'test',name:'Bay',chassis:'stratobomber',mobility:'jet',mounts:[weapon]},
      0,false,()=>new T.Mesh())
    u.root.updateMatrixWorld(true)
    const frame=u.root.getObjectByName('0receiver') as T.Mesh
    const {position,machine}=frame.geometry.attributes
    const box=new T.Box3().setFromObject(u.turrets[0].ammo!,true).applyMatrix4(frame.matrixWorld.clone().invert())
    const sides=new Set<number>()
    for(let i=0;i<position.count;i++){
      if(machine.getX(i)!==6)continue
      const y=machine.getY(i)/8192,z=machine.getZ(i)/8192
      const dy=position.getY(i)-y,dz=position.getZ(i)-z
      const angle=machine.getW(i)/8192
      sides.add(Math.sign(z))
      assert.ok(Math.sign(z)===Math.sign(angle))
      // A fully open leaf is clear of the complete downward path.
      assert.ok(Math.abs(position.getZ(i))>box.max.z,weapon+' blocks the falling round')
      for(let k=1;k<=12;k++){
        const a=angle*k/12,c=Math.cos(a),s=Math.sin(a)
        const h=y+dy*c-dz*s,w=z+dy*s+dz*c
        assert.ok(h<box.min.y||Math.abs(w)>box.max.z,weapon+' clips the loaded round')
      }
    }
    assert.equal(sides.size,2)
  }
})

test('paired tiltrotor flak mounts sit on the mast axes with no obstruction in either swept disk',()=>{
  for(const far of [true,false]){
    const u=buildFoundryUnit({id:'aa',name:'AA',chassis:'heavyheli',mobility:'rotor',
      mounts:['heavyflak','heavyflak']},0,far,()=>new T.Mesh())
    u.root.updateMatrixWorld(true)
    const hull=u.body.getObjectByName('hull')!
    const rotors=u.root.getObjectsByProperty('name','rotor')
    assert.equal(rotors.length,2)
    for(const rotor of rotors){
      const at=rotor.getWorldPosition(new T.Vector3())
      const blade=(rotor.children[0] as T.Mesh).geometry.attributes.position
      let radius=0
      for(let i=0;i<blade.count;i++)radius=Math.max(radius,u.W*Math.hypot(blade.getX(i),blade.getZ(i)))
      assert.ok(radius<Math.abs(at.z),'rotor discs overlap')
      assert.ok((radius+Math.abs(at.z))*foundryScale(u.S)<CHASSIS_BY_ID.get('heavyheli')!.footprint![0]/2,
        'rotor intrudes into the next deployment lane')
      const pivot=u.turrets.map(t=>t.yaw.getWorldPosition(new T.Vector3())).find(p=>p.z*at.z>0)!
      assert.ok(Math.hypot(pivot.x-at.x,pivot.z-at.z)<1e-6)
      assert.ok(pivot.y-at.y>.09*u.W)
      for(let k=0;k<48;k++){
        const a=k*Math.PI/24
        const ray=new T.Raycaster(at,new T.Vector3(Math.cos(a),0,Math.sin(a)),.04*u.W,radius)
        assert.equal(ray.intersectObject(hull,true).length,0)
      }
    }
  }
})
