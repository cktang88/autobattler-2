import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts'
import { recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts'
import { obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts'

test('each Bastion 120 jacket passes through both bearing rings under full recoil',()=>{
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'b',name:'b',chassis:'bastion',mobility:'treads',
      mounts:['twin120','twin120']},0,far,()=>new T.Mesh())
    unit.root.updateMatrixWorld(true)
    for(const [i,t] of unit.turrets.entries()){
      const casing=unit.root.getObjectByName(i+'receiver') as T.Mesh
      const guides=solidsFor(unit,[casing])
      for(const [j,tip] of t.muzzles.entries()){
        const slide=tip.parent!
        const tube=slide.children.find(c=>c instanceof T.Mesh) as T.Mesh
        const p=tube.geometry.attributes.position
        const tag=[i,j,far].join('/')
        recoilKick(t,2,6,j)
        recoilRelax(t,.044)
        assert.ok(slide.position.x<-.15,tag+' slide stationary')
        for(const [a,b,jacketRadius] of [[.562,.733,far ? .081 : .11],[1.374,1.491,.069]]){
          // Sweep the outside of the jacket through its entire stroke.
          for(let k=0;k<p.count;k++){
            if(p.getX(k)<a||p.getX(k)+slide.position.x>b)continue
            assert.ok(Math.hypot(p.getY(k)-tip.position.y,p.getZ(k))<jacketRadius,tag+' jacket hits ring '+a)
          }
          for(let k=0;k<16;k++){
            const angle=k*Math.PI/8
            const pt=(x:number,r:number)=>new T.Vector3(x,tip.position.y+r*Math.cos(angle),
              r*Math.sin(angle)).applyMatrix4(t.pitch.matrixWorld)
            assert.ok(!obstacle(guides,undefined,-2,pt(a-.003,jacketRadius),pt(b+.003,jacketRadius)),tag+' obstructed guide '+a+' at '+k)
            assert.ok(obstacle(guides,undefined,-2,pt((a+b)/2,jacketRadius),pt((a+b)/2,.15)),tag+' missing ring '+a)
          }
        }
        recoilRelax(t,1)
      }
    }
  }
})

test('the Siege Platform collector rides in front of the falling block and leaves rocket pallets open',()=>{
  for(const gun of ['barrage','howitzer','firebomb','mlrs']){
    const unit=buildFoundryUnit({id:gun,name:gun,chassis:'siegeplat',mobility:'treads',mounts:[gun,null]},
      0,false,()=>new T.Mesh())
    const deck=unit.root.getObjectByName('bearing0') as T.Mesh
    const {position:p,machine:m}=deck.geometry.attributes
    const t=unit.turrets[0]
    let rear=Infinity,front=-Infinity,top=0
    for(let i=0;i<m.count;i++){
      if(m.getX(i)!==12||m.getY(i)<=0)continue // positive axial feed
      rear=Math.min(rear,p.getX(i))
      front=Math.max(front,p.getX(i)+m.getY(i)/2048)
      top=Math.max(top,p.getY(i))
    }
    if(gun==='mlrs'){ assert.equal(top,0); continue }
    assert.ok(front-rear>.17 && top>0,gun+' collector stationary or absent')
    const action=unit.root.getObjectByName('0action') as T.Mesh
    const {position:tray,machine:stroke}=action.geometry.attributes
    // Even with the block down, the tray fully extended and the
    // collector at the aft stop their pitch envelopes cannot overlap.
    const stop=Math.hypot(rear,t.pitch.position.y-top)
    for(let i=0;i<tray.count;i++){
      const x=tray.getX(i)+(stroke.getX(i)===4?stroke.getY(i)/8192:0)
      assert.ok(Math.hypot(x,tray.getY(i)+t.travel![1])+.007<stop,gun+' collector fouls block')
    }
  }
})
