// The service interlock permits a proof cycle, but no projectile leaves
// the hangar. Use the same recoil, ammunition, optics and feed as battle.
import { MODULE_BY_ID } from '../../shared/parts.ts';
import type { Rig } from './units-adapter.ts';

interface Proof {
  slot:number;
  ignite:number;
  sustain:number;
  heavy:boolean;
  fired:boolean;
}

function smooth(t:number){
  const x=Math.min(1,Math.max(0,t));
  return x*x*(3-2*x);
}

export class ServiceCycle {
  private pending: Proof[]=[];
  private time=0;

  get active(){return this.pending.length>0;}

  reset(){
    this.pending.length=0;
    this.time=0;
  }

  start(rig:Rig,selected:number|null){
    this.reset();
    const moduleAt=(i:number)=>MODULE_BY_ID.get(rig.tpl.design.mounts[i]??'');
    const single=selected!==null && moduleAt(selected)?.kind==='weapon';
    rig.turrets.forEach((gun,slot)=>{
      if(!gun)return;
      if(gun.charge)gun.charge=0;
      const mod=moduleAt(slot);
      if((single && selected!==slot) || mod?.kind!=='weapon')return;
      const optical=gun.shot==='beam'||gun.shot==='orb';
      const fed=gun.shot==='rocket'||gun.shot==='flame';
      const heavy=gun.shot==='shell'||mod.visual==='rail';
      // The slow initial 300 ms include run-up, ignition and recoil.
      // Keep the cutter at full power long enough to see both irises.
      const ignite=optical?.165:fed?.095:.055;
      const sustain=mod.id==='annihilator'?.58:gun.shot==='flame'?.32:optical?.092:fed?.17:0;
      this.pending.push({slot,heavy,ignite,sustain,fired:false});
    });
    rig.dirty=true;
  }

  advance(rig:Rig,dt:number){
    if(!this.active)return dt;
    const step=dt*(this.time<.3?.4:1);
    const time=this.time+=step;
    for(const p of this.pending){
      const {slot,ignite,sustain,heavy}=p;
      const gun=rig.turrets[slot]!;
      if(time>=ignite && !p.fired){
        rig.kick(slot,heavy?2.25:.9,heavy?3.5:9,rig.nextBarrel(slot));
        rig.spent(slot,.76);
        if(heavy)rig.rock(0,.64,slot);
        p.fired=true;
      }
      if(gun.heat!==undefined){
        // The shutter and light source share the same control. Drive it
        // through recoilKick's reset, then let the hot metal cool on its own.
        gun.charge=time<ignite?smooth(time/ignite):1-smooth((time-ignite-sustain)/(sustain?.295:.075));
        if(time>=1.15)gun.heat*=Math.exp(-step*5);
      }
    }
    rig.dirty=true;
    // A long ammunition feed can run for 1.92 s after the trigger.
    if(time>=2.1)this.reset();
    return step;
  }
}
