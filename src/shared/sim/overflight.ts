import { MAX_FIELD_H, MAX_FIELD_W } from '../grid.ts';
import { flyHeight } from './flightBank.ts';
import { DT, type SimUnit } from './types.ts';

// Enclose the fitted roof and the horizontal sweep of its shoulders,
// including gun overhang. A tug castle only borrows the Monolith's stats.
const roofs: Record<string, readonly [height:number,radius:number]> = {
  titan:[12.6,7], monolith:[13.3,5], lance:[11.2,6.4], citadel:[9.9,7.5], arachne:[7.6,5.5],
  warlord:[3.9,2.5], broodmother:[3.4,3.9], siegeplat:[3,2.6], goliath:[2.9,3.8], leviathan:[2.5,4.1],
  anchor:[7.2,6.2],
};

type Roof = { unit:SimUnit; height:number; radius:number };
type Aircraft = { unit:SimUnit; floor:number; radius:number };
const cell=16, cols=Math.floor(MAX_FIELD_W/cell)+1, rows=Math.floor(MAX_FIELD_H/cell)+1;

/** Aircraft keep the horizontal pass, including its release point.
 * Index only tall silhouettes, on either side. Each samples a smooth
 * climb and descent around the highest overlapping obstacle. */
export class Overflight {
  private readonly obstacles:Roof[]=[];
  private readonly aircraft:Aircraft[]=[];
  private readonly grid:Roof[][]=[];
  private reach=0;

  add(unit:SimUnit,bomber:boolean) {
    const jet=unit.design.mobility==='jet';
    if(jet || bomber){
      // Clearance to the lower wing at full bank, stores included.
      const {size,fw,fh}=unit.stats;
      // Wingspan contributes its half-width times sin(bank). A gravlift
      // bay instead sits below its hull and opens downward.
      const floor=flyHeight(size,jet)+.4-(jet ? .24+.12*size+.27*fw : .95);
      this.aircraft.push({unit,floor,radius:.55*Math.max(fw,fh)});
    } else if(!unit.flying){
      const roof=roofs[unit.design.mobility==='anchor' ? 'anchor' : unit.design.chassis];
      if(!roof)return;
      const [height,radius]=roof;
      this.obstacles.push({unit,height,radius});
      this.reach=Math.max(this.reach,radius+7+height);
    }
  }

  update(elapsed=DT) {
    if(!this.aircraft.length || !this.obstacles.length)return;
    for(const bucket of this.grid)if(bucket)bucket.length=0;
    for(const roof of this.obstacles){
      const u=roof.unit;
      if(!u.alive)continue;
      const k=Math.floor(u.x/cell)+cols*Math.floor(u.y/cell);
      (this.grid[k]??=[]).push(roof);
    }
    for(const {unit,floor,radius} of this.aircraft){
      if(!unit.alive)continue;
      const r=this.reach+radius;
      const x0=Math.max(0,Math.floor((unit.x-r)/cell)), x1=Math.min(cols-1,Math.floor((unit.x+r)/cell));
      const y0=Math.max(0,Math.floor((unit.y-r)/cell)), y1=Math.min(rows-1,Math.floor((unit.y+r)/cell));
      let lift=0;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const bucket=this.grid[y*cols+x];
        if(!bucket)continue;
        for(const roof of bucket){
          const rise=roof.height-floor;
          if(rise<=lift)continue;
          const width=7+rise, outer=roof.radius+radius+width;
          const d2=(unit.x-roof.unit.x)**2+(unit.y-roof.unit.y)**2;
          if(d2>=outer*outer)continue;
          const t=Math.min(1,(outer-Math.sqrt(d2))/width);
          lift=Math.max(lift,rise*t*t*(3-2*t));
        }
      }
      // Hold through a gap in the line and glide down if a tower dies.
      if(lift || unit.flightLift)unit.flightLift=Math.max(lift,(unit.flightLift??0)-5*elapsed);
    }
  }
}
