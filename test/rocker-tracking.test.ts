import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {stationOffsets} from '../src/shared/sim/stations.ts'
import {Battle} from '../src/shared/sim/battle.ts'
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts'
import {UnitLayer} from '../src/client/render3d/units-adapter.ts'
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts'

test('Skywall follows the flight path from both rising cradles before the trigger moves',ctx=>{
  const globals=globalThis as {document?:unknown}
  const old=globals.document, previous=foundryEnabled()
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})})
  globals.document??={createElement:()=>({getContext:()=>canvas})}
  setFoundryEnabled(true)
  const layer=new UnitLayer()
  ctx.after(()=>{
    layer.dispose()
    setFoundryEnabled(previous)
    if(old===undefined)delete globals.document
    else globals.document=old
  })
  const design={id:'wall',name:'Skywall',chassis:'riot',mobility:'treads',mounts:['quad20','quad20']}
  const b=new Battle({seed:1,sides:[{designs:[],units:[]},{designs:[],units:[]}]})
  b.spawnBlock(0,1,design,1,[{x:25,y:36}])
  const u=b.units[0], rig=layer.acquire(design,0)
  u.angle=0
  const actor={rig,posed:false,fireLines:[] as object[]}
  const noop=()=>{}
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    time:1,alpha:1,curU:new Map(),prevU:new Map(),bu:new Map(),ruts:{stamp:noop},layer:{submit:noop},
    cam:{k:48},fx:{lod:1,trackDust:noop},
    battle:{preaimTarget:()=>1,trackingLead:noop},
    offscreen:()=>false,baseHeight:()=>0,unitHeight:()=>2.65,
    trackVis:noop,heat:noop,drawShield:noop,drawBars:noop,farRank:noop
  })
  const pins=stationOffsets(design,u.stats.size)
  for(const [dx,dz] of [[3,.4],[.75,2.65],[-2.65,.4],[.75,-2.65],[2.5,.4]]){
    const target={id:1,alive:true,x:u.x+dx,y:u.y+dz}
    const point=new T.Vector3(target.x,2.65,target.y)
    const pose=()=>view.poseUnit(u,actor,1/60,new Map([[1,target]]))
    actor.fireLines.length=0
    for(let i=0;i<2;i++)u.mounts[i].angle=Math.atan2(dz-pins[i].y,dx-pins[i].x)
    for(let step=0;step<35;step++){
      pose()
      for(const t of rig.turrets){
        if(!t?.rocker)continue
        const a=Math.max(0,t.pitch.rotation.z), {rest,arm}=t.rocker
        assert.ok(Math.abs(t.pitch.position.x-arm*(Math.cos(a)-1))<1e-6)
        assert.ok(Math.abs(t.pitch.position.y-rest-arm*Math.sin(a))<1e-6)
      }
    }
    const before=[0,1].map(i=>rig.muzzleDir(i,new T.Vector3(),0)!)
    for(let i=0;i<2;i++)actor.fireLines[i]={point,tube:0,until:2,arc:false}
    pose()
    for(let i=0;i<2;i++){
      const after=rig.muzzleDir(i,new T.Vector3(),0)!
      const axis=point.clone().sub(rig.muzzleWorld(i,new T.Vector3(),0)!).normalize()
      assert.ok(before[i].angleTo(after)<.001,'swung on release at '+dx+' on side '+i)
      if(dx<0){
        // The rear deck masks this angle. An impossible order
        // holds both barrels instead of teleporting past their stops.
        assert.ok(rig.blocked(i),'unreachable stern target')
        assert.ok(after.angleTo(axis)>.1)
      }else{
        assert.ok(!rig.blocked(i),'clear crossing held')
        assert.ok(after.angleTo(axis)<1e-6,'barrel missed the crossing aircraft')
      }
    }
  }
  layer.release(rig)
})
