import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {solidsFor,obstruction,obstacle} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'

function build(chassis:string,id:string,pair:boolean,far:boolean) {
  const mounts=[id,pair?id:null,null]
  const d={id:'battery',name:'Battery',chassis,mobility:'spider',mounts}
  const u=buildFoundryUnit(d,0,far,()=>new T.Mesh())
  const seats=fireOffsets(d)
  assert.equal(u.turrets.length,pair?2:1)
  const n=id==='minigun'?6:id==='twin30'?2:1
  for(const [i,t] of u.turrets.entries()){
    const p=t.pitch.getWorldPosition(new T.Vector3())
    assert.ok(Math.hypot(p.x-seats[i].x,p.z-seats[i].y)<1e-6,id+' trunnion')
    assert.equal(t.muzzles.length,n,id+' tubes')
    assert.ok(t.boreDiameter && t.boreDiameter>0)
    for(const tip of t.muzzles)assert.equal(tip.parent,t.spin??t.recoil)
    const tip=t.muzzles[0],rest=tip.getWorldPosition(new T.Vector3())
    recoilKick(t);recoilRelax(t,.025)
    assert.ok(rest.x>tip.getWorldPosition(new T.Vector3()).x+.001,id+' recoil')
    recoilRelax(t,1)
    if(!t.spin)assert.ok(rest.distanceTo(tip.getWorldPosition(new T.Vector3()))<1e-6)
  }
  u.root.scale.setScalar(foundryScale(u.S))
  return u
}

function exercise(chassis:string,id:string,pair:boolean,far:boolean) {
  const u=build(chassis,id,pair,far)
  const meshes:T.Mesh[]=[]
  u.root.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.attributes.position)meshes.push(o)})
  const parts=solidsFor(u,meshes),arc=id==='mortar'
  for(const angle of [0,1.57,-1.57,Math.PI])for(const h of [.42,1.66]){
    const r=3.5,p=new T.Vector3(r*Math.cos(angle),h,r*Math.sin(angle))
    for(let tube=0;tube<u.turrets[0].muzzles.length;tube++){
      u.animate(.29*h+.13*tube,.016,1,angle)
      u.root.updateMatrixWorld(true)
      for(const t of u.turrets){
        if(t.spin)t.spin.rotation.x=.44+tube*.6
        if(arc)t.pitch.rotation.z=.66
        layGun(t,t.yaw.parent!.matrixWorld,p,tube,arc,t.spin)
        t.yaw.updateMatrixWorld(true)
      }
      for(const [i,t] of u.turrets.entries()){
        const m=t.muzzles[tube].matrixWorld
        const from=new T.Vector3().setFromMatrixPosition(m)
        const axis=new T.Vector3().setFromMatrixColumn(m,0).normalize()
        const dest=p.clone().sub(from)
        if(arc){axis.y=0;dest.y=0}
        const where=[chassis,id,i,angle,h,tube,far].join('/')
        assert.ok(axis.normalize().dot(dest.normalize())>.999999,where)
        assert.equal(obstruction(parts,undefined,i,t,tube,p,arc),null,where)
      }
    }
  }
}

test('Striker keeps all eight banks clear over moving knees at each bearing',()=>{
  for(const id of ['mortar','minigun','twin30','lightrail'])
    for(const pair of [false,true])for(const far of [true,false])exercise('striker',id,pair,far)
})

function ground(chassis:string,id:string,lane:number){
  for(const far of [false,true]){
    const u=build(chassis,id,false,far)
    const hips=u.root.getObjectsByProperty('name','limb'),knees=u.root.getObjectsByProperty('name','shin')
    const feet=u.root.getObjectsByProperty('name','shoe')
    assert.equal(feet.length,4)
    const bounds=new T.Box3().setFromObject(u.root,true)
    assert.ok(Math.max(-bounds.min.z,bounds.max.z)<=lane*.5,chassis+' lane')
    assert.ok(Math.abs(bounds.min.y)<1e-6)
    const at=(o:T.Object3D)=>new T.Vector3().setFromMatrixPosition(o.matrixWorld)
    const floor=feet.map(f=>at(f).y)
    for(const dir of [0,1.57,Math.PI,-.74,2.41])for(let j=0;j<56;j++){
      u.animate(j/56,.016,1,dir);u.root.updateMatrixWorld(true)
      let down=0
      for(const [i,f] of feet.entries()){
        const hip=at(hips[i]),knee=at(knees[i]),foot=at(f)
        assert.ok(Math.abs(knee.distanceTo(hip)-knees[i].position.x*u.root.scale.x)<1e-6)
        assert.ok(Math.abs(knee.distanceTo(foot)-f.position.x*u.root.scale.x)<1e-6)
        assert.ok(new T.Vector3().setFromMatrixColumn(f.matrixWorld,1).normalize().y>.999999)
        assert.ok(foot.y>=floor[i]-1e-6)
        if(Math.abs(foot.y-floor[i])<1e-6)down|=1<<i
      }
      assert.ok((down&9)===9||(down&6)===6,chassis+' diagonal support')
    }
  }
}

test('Striker keeps constant leg lengths and two level pads planted through strafe and reverse',()=>{
  ground('striker','minigun',2)
})

test('Backstop traverses all four channels with a central pivot and an unobstructed release',()=>{
  for(const id of ['railgun','gauss','lightrail','entropy'])
    for(const far of [false,true])exercise('scorpion',id,false,far)
})

test('Backstop loads the ground on opposed pairs through strafe and reverse',()=>{
  ground('scorpion','railgun',3)
})

test('Backstop shots leave the open crown, with a recessed optic or clear path back to the breech',()=>{
  for(const id of ['railgun','gauss','lightrail','entropy'])for(const far of [false,true]){
    const u=build('scorpion',id,false,far)
    u.root.updateMatrixWorld(true)
    const t=u.turrets[0],tip=t.muzzles[0].getWorldPosition(new T.Vector3())
    const slide=u.root.getObjectByName('0slide') as T.Mesh
    const bound=new T.Box3().setFromObject(slide,true)
    assert.ok(Math.abs(bound.max.x-tip.x)<1e-6,id+' crown')
    const ray=new T.Raycaster()
    const radius=t.boreDiameter!*.5*u.root.scale.x
    for(const sign of [-1,0,1]){
      ray.set(tip.clone().add(new T.Vector3(.2,radius*.74*sign,0)),new T.Vector3(-1,0,0))
      const hits=ray.intersectObject(slide)
      assert.ok(hits.length)
      const depth=(tip.x-hits[0].point.x)/u.root.scale.x
      if(id==='entropy'){
        // The insert sits .053 behind the rim. A curved objective and
        // copper retaining ring resolve separately on the near casting.
        const expected=far?.052:sign===0?.0556:.050
        assert.ok(Math.abs(depth-expected)<.0001,id+' optic depth '+depth)
      }else {
        const fraction=depth/t.muzzles[0].position.x
        const expected=id==='gauss'?.708:id==='railgun'?.704:.67
        assert.ok(Math.abs(fraction-expected)<.0001,id+' breech depth '+fraction)
      }
    }
  }
})

test('walking batteries keep their barrels outside the moving leg and adjacent slide even on a held shot',()=>{
  for (const [chassis,gun] of [['striker','lightrail'],['striker','minigun'],['scorpion','railgun']]) {
    const u=build(chassis,gun,chassis==='striker',false)
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    const axis=new T.Vector3(),from=new T.Vector3(),tip=new T.Vector3()
    const seat=u.turrets[0].yaw.position.clone()
    let stopped=false
    for (const r of [1.5,2]) for (let j=0;j<72;j++) {
      const a=j*Math.PI/36,p=new T.Vector3(r*Math.cos(a),.42,r*Math.sin(a))
      u.animate(.18*j,.016,1,a)
      u.root.updateMatrixWorld(true)
      for (const t of u.turrets) {
        if(t.spin)t.spin.rotation.x=j*.37
        layGun(t,t.yaw.parent!.matrixWorld,p,j,false,t.spin)
        t.yaw.updateMatrixWorld(true)
        assert.ok(u.turrets[0].yaw.position.equals(seat))
        stopped ||= !!t.atStop
      }
      for(const [i,t] of u.turrets.entries()){
        const m=t.muzzles[j%t.muzzles.length].matrixWorld
        tip.setFromMatrixPosition(m)
        axis.setFromMatrixColumn(m,0).normalize()
        const length=from.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
        from.copy(tip).addScaledVector(axis,length)
        const saddle=t.host===undefined?undefined:'bearing'+t.host
        const hit=obstacle(parts,undefined,i,from,tip,saddle)
        assert.equal(hit?.name,undefined,[gun,r,i,j].join('/'))
      }
    }
    assert.ok(stopped,gun)
  }
})
