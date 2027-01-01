import { makeShell, type Point, type Surface } from './hulls.ts';
import { rotaryTools } from './rotaryTools.ts';
import { slide } from './actuator.ts';

// Centreline train under the swept bomber. The gun hangs between two
// curved cheeks, with the breech free to rise under the thrust race.
// All dimensions are in receiver breadths, measured from the pitch pin.
export function strategicBearing(hang:number,height:number,breadth:number,far:boolean) {
  const {tools,finish}=makeShell(far);
  const {disc,loft,attach}=tools;
  const {pod,shaft}=rotaryTools(tools,far);
  const seat=hang*height/breadth, y=.82*seat;
  disc('steel',0,y,0,.404,seat-y,far?12:28);
  if(!far){
    disc('blued',0,y-.041,0,.325,.046,24);
    disc('recess',0,y-.049,0,.27,.012,24);
    disc('recess',0,y+.018,0,.422,.063,28);
    disc('machined',0,y+.039,0,.426,.016,28);
  }
  for(const s of [-1,1]){
    const hub=(tag:Surface,x:number,v:number,a:number,b:number,r:number,n=14,taper=1)=>
      shaft(tag,[x,v,a],[x,v,b],r,s,far?8:n,r*taper);
    // The wide feed box on the autocannon swings out to .260. Only
    // the two short journals reach beyond the inner faces of the fork.
    hub('steel',0,0,.134,.385,.077,16);
    pod('steel',[[-.362,.528*y,.81*y,.026,.32],[-.278,.214*y,.96*y,.061,.343],
      [-.132,-.064,1.044*y,.067,.35],[-.028,-.137,1.068*y,.071,.353],
      [.093,-.111,1.061*y,.068,.351],[.175,.164*y,.968*y,.056,.342],
      [.243,.547*y,.873*y,.036,.321],[.276,.677*y,.801*y,.017,.307]],s,.55,far?7:14);
    // The glacis steps back above the pitch cap, exposing the feed
    // and the return slide from below even at full depression.
    pod('armor',[[-.15,.702*y,.926*y,.023,.379],[-.054,.288*y,.967*y,.044,.402],
      [.068,.109*y,.943*y,.057,.408],[.173,.247*y,.866*y,.052,.401],
      [.284,.523*y,.783*y,.037,.363],[.331,.595*y,.706*y,.015,.332]],s,.51,far?6:12);
    // Preserve the gun deck's original lower datum through the LOD swap.
    hub('armor',0,0,.312,.457,.139,24,.972);
    if(far)continue;

    // Split retaining collar, recessed hex drive and captive screws.
    hub('blued',0,0,.288,.322,.127,20);
    hub('titanium',0,0,.273,.296,.118,20);
    hub('titanium',0,0,.446,.467,.133,22,.95);
    hub('recess',0,0,.464,.476,.113,22);
    hub('blued',0,0,.475,.491,.091,18,.81);
    hub('machined',0,0,.49,.504,.051,6);
    hub('recess',0,0,.502,.506,.026,6);
    for(let i=0;i<6;i++){
      const a=(i+.5)*Math.PI/3;
      hub('machined',.101*Math.cos(a),.101*Math.sin(a),.474,.482,.01,7);
    }
    // Accumulator pinned between the aft shoulder and the elevation
    // drive. Its polished stem stays engaged under the recoil sleeve.
    const x=-.243,v=.675*y;
    hub('blued',x,v,.321,.455,.119,20,.93);
    hub('steel',x,v,.449,.469,.087,18,.89);
    hub('titanium',x,v,.468,.478,.06,12);
    hub('recess',x,v,.476,.48,.031,8);
    const line=(k:number):Point=>[x+.161*k,v*(1-k)+.101*k,.435];
    shaft('blued',line(.119),line(.475),.065,s,14,.059);
    shaft('machined',line(.413),line(.493),.062,s,14);
    shaft('titanium',line(.446),line(1),.032,s,12);
    const piston=makeShell(false);
    rotaryTools(piston.tools,false).shaft('steel',line(.686),line(.948),.049,s,12,.054);
    attach(slide(piston.finish(),'recoil',-.022,.136*(v-.101),0));

    // A guided shutter opens above the reduction gear. Both runners
    // continue past the slot so the slide never leaves its tracks.
    loft('recess',[[-.041,.473*y,.673*y,.012,.437],[.064,.382*y,.73*y,.018,.457],
      [.137,.438*y,.704*y,.017,.45],[.224,.574*y,.659*y,.011,.404]],s,.22);
    for(const h of [.46,.66]){
      hub('blued',-.078,h*y,.394,.466,.022,10);
      hub('blued',.159,h*y,.401,.481,.022,10);
      shaft('titanium',[-.078,h*y,.453],[.09,h*y,.479],.01,s,8);
      shaft('titanium',[.09,h*y,.479],[.157,h*y,.467],.01,s,8);
    }
    const shutter=makeShell(false);
    shutter.tools.loft('steel',[[-.006,.489*y,.627*y,.013,.466],[.047,.484*y,.632*y,.012,.48],
      [.131,.487*y,.629*y,.011,.476],[.151,.508*y,.607*y,.009,.468]],s,.19);
    attach(slide(shutter.finish(),'vent',-.051,0,0));
    hub('steel',.094,.795*y,.416,.474,.044);
    hub('trim',.094,.795*y,.472,.48,.024,6);
    // Protect the motor feed around the front of the slide. A gland
    // at each end takes the bend clear of the door's full travel.
    const lead:Point[]=[[.109,.793*y,.456],[.198,.762*y,.455],[.236,.639*y,.439],
      [.208,.462*y,.439],[.136,.29*y,.442],[.084,.178*y,.421]];
    for(let j=1;j<lead.length;j++)shaft('blued',lead[j-1],lead[j],.019,s,10);
    shaft('titanium',lead[0],[.154,.779*y,.456],.024,s,10);
    shaft('titanium',lead[4],lead[5],.025,s,10);
  }
  const bearing=finish();
  bearing.scale.setScalar(breadth);
  return bearing;
}
