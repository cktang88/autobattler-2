import type { Vector3 } from 'three';
import { DT, type BurnSite } from '../../shared/sim/types.ts';
import { BurnPatch, type Strike } from './burnPatch.ts';
import { ArmorSocket } from './statusPatch.ts';
import type { Rig } from './units-adapter.ts';
import type { Fx3D } from './fx3d.ts';

type Contact = { mesh:number; point:Vector3 };
type Mark = Contact & {
  socket:ArmorSocket; radius:number; burn:boolean; touched:number;
  heat:number; strength:number; etched:boolean;
};

const MAX_MARKS=12;

/** Per-vehicle history. Each wound has its own cooling time and attachment.
 * New perforations on the same piece of armor can expose an old scar again.
 * No particle or damage clock owns the lifetime of this paint layer. */
export class HullDamage {
  readonly marks:Mark[]=[];

  strike(rig:Rig, at:Contact, time:number, radius:number, effect:boolean|'etch'=false) {
    if(at.mesh<0)return;
    const etched=effect==='etch',burn=effect===true;
    const marks=this.marks;
    // Avoid stippling a tank with overlapping decals from a single burst.
    // A foot passing a blackened shin must never inherit its mark.
    const index=marks.findIndex(m=>m.mesh===at.mesh && m.etched===etched &&
      m.socket.pose(rig).distanceToSquared(at.point)<(.56*Math.max(m.radius,radius))**2);
    let mark:Mark;
    if(index<0){
      const socket=new ArmorSocket();
      socket.attach(rig,at);
      mark={socket,mesh:at.mesh,point:socket.point,radius,touched:time,burn,etched,heat:1,strength:1};
      if(marks.length>=MAX_MARKS)marks.pop();
    }else{
      mark=marks[index];
      mark.touched=time;
      mark.burn ||= burn;
      mark.radius=Math.max(mark.radius,radius);
      mark.heat=mark.strength=1;
      if(!index)return;
      marks.splice(index,1);
    }
    marks.unshift(mark);
  }

  pose(rig:Rig,time:number) {
    const marks=this.marks;
    for(let i=0;i<marks.length;i++){
      const m=marks[i], age=time-m.touched;
      // Heat fades quickly. Leave ablated paint readable through the
      // following volleys. Use battle time so pausing freezes the scar.
      if(age>=30 || age<-.001){marks.length=i;break;}
      // Reactive fluid dries after the last pass. Its short-lived
      // footprint must not erase a deeper, older hit on the same plate.
      if(m.etched && age>=5){marks.splice(i--,1);continue;}
      m.heat=Math.exp(-Math.max(0,age)*(m.etched ? 3.4 : m.burn ? 2.6 : 6.4));
      m.strength=m.etched ? Math.min(1,(5-age)*.5) : Math.min(1,(30-age)/5);
      m.socket.pose(rig);
    }
    return marks;
  }
}

interface Fire {
  site:BurnSite;
  patch:BurnPatch;
  provisional:boolean;
  fed:number;
  size:number;
  until:number;
}

/** The simulation owns contact IDs and expiry. The view attaches each
 * observed contact to a posed mesh. Separate streams can converge on the same
 * panel without losing either emitter or doubling the particle density. */
export class HullFires {
  readonly sites=new Map<number,Fire>();
  private arrivals=new Map<number,{hit?:Strike; plate?:ArmorSocket}>();
  private detached=0;

  arrive(parcel:number, hit?:Strike, plate?:ArmorSocket) {
    this.arrivals.set(parcel,{hit,plate});
  }

  skip(){this.arrivals.clear();}

  feed(key:number,tick:number) {
    let selected:Fire|undefined;
    for(const [id,fire] of this.sites){
      if(id<0)continue;
      // fed is stamped before Battle.step increments the tick. Match
      // the jet's three complete display intervals after that step.
      if(fire.patch.fuelKey===key && !fire.site.ground && tick-1-fire.fed<=3 &&
        (!selected || fire.fed>selected.fed))selected=fire;
    }
    return selected?.patch;
  }

  update(rig:Rig,sites:BurnSite[],height:number,tick:number,dt:number,fx:Pick<Fx3D,'burning'|'lod'>,
    damage:HullDamage,time:number) {
    for(const [id,fire] of this.sites){
      if(tick>=fire.until || (id>=0 && !sites.some(s=>s.id===id)))this.sites.delete(id);
      else fire.patch.follow(rig);
    }
    for(const site of sites){
      if(tick>=site.until)continue;
      let fire=this.sites.get(site.id);
      const incoming=site.parcel===undefined ? undefined : this.arrivals.get(site.parcel);
      const contact=incoming?.plate;
      // A camera cut can hide the flight that established this site.
      // Show a temporary flame until we see the impact. Ground fire and
      // splash already have a complete contact in the simulation.
      const provisional=site.parcel!==undefined && !site.ground && !contact && !incoming?.hit;
      if(fire?.provisional && !provisional)fire=undefined;
      // A missed parcel may have hit another limb. Keep the last observed
      // patch on its own timer until we know where the new fuel landed.
      if(fire && !fire.provisional && provisional)continue;
      if(contact){
        contact.pose(rig);
        // The 2D footprint may barely have moved while the leg that
        // caught the fuel has swung behind the other one. Preserve its
        // remaining fuel and start a separate fire at the new contact.
        if(fire && fire.fed!==site.tick && (fire.patch.mesh!==contact.mesh ||
          fire.patch.point.distanceToSquared(contact.point)>.36)){
          this.sites.set(--this.detached,fire);
          fire=undefined;
        }
      }
      if(!fire){
        const patch=new BurnPatch();
        patch.pose(rig,site,height,incoming?.hit,contact);
        fire={site,patch,provisional,fed:-1,size:0,until:site.until};
        this.sites.set(site.id,fire);
      }else{
        fire.site=site;
        fire.until=site.until;
      }
      if(fire.fed!==site.tick){
        fire.fed=site.tick;
        if(!fire.provisional)damage.strike(rig,fire.patch,time,fire.patch.radius*1.46,true);
      }
    }
    // Make room for actual incoming jets before keeping old spills.
    if(this.sites.size>10)for(const id of this.sites.keys()){
      if(id<0)this.sites.delete(id);
      if(this.sites.size<=10)break;
    }
    let total=0, active=0;
    for(const fire of this.sites.values()){
      const r=fire.patch.radius*Math.min(1,.34+Math.max(0,fire.until-tick)*DT*2);
      fire.size=r;
      // Check only the fires already visited this frame.
      for(const other of this.sites.values()){
        if(other===fire)break;
        if(!other.size || other.patch.mesh!==fire.patch.mesh)continue;
        if(other.patch.point.distanceToSquared(fire.patch.point)<(other.size+r)**2){
          total+=45*Math.max(0,r-other.size);
          other.size=Math.max(other.size,r);
          fire.size=0;
          break;
        }
      }
      if(fire.size){total+=14+45*r;active++;}
    }
    this.skip();
    const rate=dt*Math.max(.45,fx.lod)*Math.min(1,88/Math.max(1,total));
    // Several small spills share a plume. Keep each orange base visible
    // through the smoke, particularly on low, closely spaced running gear.
    const soot=Math.min(1,1.65/Math.max(1,active));
    for(const {patch,size} of this.sites.values()){
      if(!size)continue;
      const p=patch.point;
      patch.emission+=rate*(14+45*size);
      while(patch.emission>=1){
        patch.emission--;
        fx.burning(p.x,p.y,p.z,size,size,soot);
      }
    }
  }
}
