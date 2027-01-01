import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { frameDrive } from '../src/shared/frames.ts'
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts'
import { recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts'
import { obstacle } from '../src/client/render3d/bore-clearance.ts'

// A bore ray misses a collision at the heel or at the outside of a tube.
// Test edges of the support against the actual moving mesh. Its local box
// cheaply rejects the thousands of triangles on the far side of the torso.
function strikes(gun:T.Mesh,support:T.Mesh,heelOnly=false,side=0){
  const m=new T.Matrix4().copy(gun.matrixWorld).invert().multiply(support.matrixWorld)
  if(!gun.geometry.boundingBox)gun.geometry.computeBoundingBox()
  const box=gun.geometry.boundingBox!.clone()
  // On its own split fork the centre journal intentionally enters the
  // receiver. Check the rear half of the breech behind that axle.
  if(heelOnly)box.max.x=box.min.x/2
  const tri=new T.Triangle()
  const {a,b,c}=tri, {index,attributes:{position}}=support.geometry
  assert.ok(index)
  const parts={meshes:[gun],owner:[-1]}
  for(let i=0;i<index.count;i+=3){
    a.fromBufferAttribute(position,index.getX(i)).applyMatrix4(m)
    b.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(m)
    c.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(m)
    if(side && side*(a.z+b.z+c.z)<=0)continue
    if(!box.intersectsTriangle(tri))continue
    a.applyMatrix4(gun.matrixWorld)
    b.applyMatrix4(gun.matrixWorld)
    c.applyMatrix4(gun.matrixWorld)
    if(obstacle(parts,undefined,undefined,a,b)||obstacle(parts,undefined,undefined,b,c)||
       obstacle(parts,undefined,undefined,c,a))return true
  }
  return false
}

test('siege gun breeches clear the shoulders and flak forks throughout elevation',()=>{
  for(const chassis of ['lance','monolith']){
    const mounts=[chassis==='lance'?'massdriver':'avenger','heavyflak']
    const design={id:'press',name:chassis,chassis,mobility:frameDrive(chassis),mounts}
    const rig=buildFoundryUnit(design,0,false,()=>new T.Mesh())
    const pieces:Record<string,T.Mesh>={}
    rig.root.traverse(o=>{if(o instanceof T.Mesh)pieces[o.name]=o})
    const [primary,flak]=rig.turrets
    const clear=(moving:string,support:string,angle:number)=>{
      const label=[chassis,moving,support,flak.yaw.rotation.y,angle].join('/')
      assert.equal(strikes(pieces[moving],pieces[support],support==='bearing1'),false,label)
    }
    // The long rifle heel passes the pauldron before the depression stop.
    for(const a of [-1.28,-1.15,-1.05,-.98,-.92,-.85,-.77,-.4,0]){
      primary.pitch.rotation.z=a
      rig.root.updateMatrixWorld(true)
      clear('0receiver','bearing0',a)
    }
    for(const yaw of [-1,0,1]){
      flak.yaw.rotation.y=yaw
      if(yaw===1){
        recoilKick(flak)
        recoilRelax(flak,flak.cycle!.duration*.21)
      }
      for(const pitch of [-flak.depression!(Math.cos(yaw)),-1.05,0,.65,1.49]){
        flak.pitch.rotation.z=pitch
        flak.yaw.updateMatrixWorld(true)
        clear('1receiver','bearing0',pitch)
        clear('1slide','bearing0',pitch)
        // The fork traverses with the gun, so one azimuth covers it.
        if(yaw===0)clear('1receiver','bearing1',pitch)
      }
    }
  }
})

test('a lone cannon seats on both large fork journals while its slide recoils freely',()=>{
  for(const chassis of ['lance','monolith'])for(const far of [false,true]){
    const design={id:'solo',name:chassis,chassis,mobility:frameDrive(chassis),mounts:[null,'cannon']}
    const rig=buildFoundryUnit(design,0,far,()=>new T.Mesh())
    const [gun]=rig.turrets
    const pieces:Record<string,T.Mesh>={}
    rig.root.traverse(o=>{if(o instanceof T.Mesh)pieces[o.name]=o})
    const fork=pieces.crossheadGun
    for(const pitch of [0,-gun.depression!(1),.8]){
      gun.pitch.rotation.z=pitch
      recoilKick(gun,3)
      for(const step of [0,.12,.09,.79]){
        recoilRelax(gun,gun.cycle!.duration*step)
        rig.root.updateMatrixWorld(true)
        const label=[chassis,far,pitch,step].join('/')
        for(const side of [-1,1])assert.ok(strikes(pieces['0receiver'],fork,false,side),label+'/'+side)
        assert.equal(strikes(pieces['0slide'],fork),false,label)
        assert.equal(strikes(pieces['0receiver'],pieces.bearing0),false,label)
      }
    }
  }
})

function mixedTitan(weapon:string){
  const d={id:'mixed',name:'Titan',chassis:'titan',mobility:'titanlegs',mounts:['annihilator',weapon,'cannon',null,null]}
  const rig=buildFoundryUnit(d,0,false,()=>new T.Mesh())
  const [,arm,chin]=rig.turrets
  const mesh:Record<string,T.Mesh>={}
  rig.root.traverse(o=>{
    if(o instanceof T.Mesh)mesh[o.name==='hull' ? o.parent!.userData.torso?'chest':o.parent!.name : o.name]=o
  })
  const clear=(a:string,b:string)=>assert.equal(strikes(mesh[a],mesh[b]),false,
    [weapon,a,b,arm.yaw.rotation.y,arm.pitch.rotation.z,chin.pitch.rotation.z].join('/'))
  return {rig,arm,chin,clear}
}

test('mixed Titan clears both returning breeches and the crossing cannon at full traverse',()=>{
  const {rig,arm,chin,clear}=mixedTitan('siegeplasma')
  for(const side of [-1,1]){
    arm.yaw.rotation.y=side*arm.shoulderArc!
    chin.yaw.rotation.y=-side*chin.shoulderArc!
    // At a shallow tilt the plasma heel passes the sleeve. In
    // depression the near shoulder of the chamber passes the ram.
    for(const pitch of [-1.15,-.86,-.18,0,.17,.67,1.32]){
      arm.pitch.rotation.z=pitch
      rig.root.updateMatrixWorld(true)
      clear('1receiver','sleeve1:'+side)
      clear('1receiver','ram1:'+side)
    }
  }
  // The closest approach of the tubes is not at matching elevations.
  for(const pitch of [0,.065,.12]){
    arm.pitch.rotation.z=pitch
    chin.pitch.rotation.z=-.52
    rig.root.updateMatrixWorld(true)
    clear('2slide','1slide')
  }
  recoilKick(chin,3)
  recoilRelax(chin,chin.cycle!.duration*.36)
  for(const yaw of [-chin.shoulderArc!,0,chin.shoulderArc!]){
    chin.yaw.rotation.y=yaw
    for(const pitch of [-1.34,-.25,0,.25,1.32]){
      chin.pitch.rotation.z=pitch
      rig.root.updateMatrixWorld(true)
      clear('chest','2action')
      clear('chest','2receiver')
      clear('2receiver','bearing2fork')
      clear('2action','bearing2fork')
      clear('2slide','bearing2')
    }
  }
})

test('Titan rotating barrels and loaded missile rack clear the forearm and chin carriage',()=>{
  for(const weapon of ['avenger','missilebattery']){
    const {rig,arm,chin,clear}=mixedTitan(weapon)
    for(const side of [-1,1]){
      arm.yaw.rotation.y=side*arm.shoulderArc!
      for(const pitch of [-1.15,-.75,-.15,.65,1.32]){
        arm.pitch.rotation.z=pitch
        rig.root.updateMatrixWorld(true)
        clear('1receiver','sleeve1:'+side)
        clear('1receiver','ram1:'+side)
      }
    }
    // A level barrel crosses the depressed cannon. The rack instead
    // passes the back of the shoe as the cannon turns away from it.
    if(weapon==='avenger'){
      arm.pitch.rotation.z=0
      chin.pitch.rotation.z=-.495
      chin.yaw.rotation.y=-chin.shoulderArc!
      for(const phase of [0,.44,.88]){
        arm.spin!.rotation.x=phase
        rig.root.updateMatrixWorld(true)
        clear('2slide','1rotary')
      }
    }else{
      arm.pitch.rotation.z=.12
      chin.yaw.rotation.y=chin.shoulderArc!
      rig.root.updateMatrixWorld(true)
      clear('1receiver','bearing2fork')
      clear('1payload','bearing2fork')
    }
  }
})
