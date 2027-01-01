import {makeShell, type Point, type Surface} from './hulls.ts';
import {rotaryTools} from './rotaryTools.ts';
import {slide} from './actuator.ts';

// Everything above the pin slews as one piece. The receiver below it
// needs to fold up into the front of the turntable, especially on the
// wider single gun under the chin. Coordinates in receiver breadths.
export function viperBearing(hang:number,height:number,breadth:number,far:boolean) {
  const {tools,finish}=makeShell(far);
  const {pod,shaft}=rotaryTools(tools,far);
  const {shell,loft,attach}=tools;
  const seat=hang*height/breadth, deck=seat*.824;

  // The wing guns have enough room above the swept receiver (.51)
  // for a complete turntable. Cut a rising throat into the lower chin
  // shoe to let the AC40's feed rise between its two cheek webs.
  const clipped=deck<=.51;
  const ring=(level:number,r:number,cut:number):Point[]=>{
    const n=far?14:32;
    return Array.from({length:n},(_,i)=>{
      // Fan the caps from the curved side so even the coarse ring
      // cannot form zero-area triangles along the flat throat.
      const a=(i+.5)*Math.PI*2/n+(clipped?Math.PI:0);
      return [Math.min(clipped?cut:r,r*Math.sin(a)),level*seat,r*Math.cos(a)];
    });
  };
  shell('steel',[ring(.815,.358,.064),ring(.849,.397,.087),ring(.98,.398,.168),ring(1,.36,.183)]);
  if(!far){
    shell('recess',[ring(.904,.405,.117),ring(.967,.403,.158)]);
    shell('machined',[ring(.87,.401,.104),ring(.897,.404,.114)]);
    shell('blued',[ring(.791,.293,.043),ring(.819,.336,.06)]);
  }

  for(const side of [-1,1]) {
    const hub=(tag:Surface,x:number,y:number,root:number,end:number,r:number,n=14,taper=1)=>
      shaft(tag,[x,y,root],[x,y,end],r,side,far?8:n,r*taper);
    // The axle terminates in the pitch bosses. Leave the belt and the
    // entire sliding receiver clear between the two traction cheeks.
    hub('steel',0,0,.134,.398,.123,20);
    const y=deck;
    pod('steel',[[-.374,.57*y,.826*y,.031,.321],[-.298,.237*y,.969*y,.062,.345],
      [-.161,-.018,1.027*y,.074,.351],[-.078,-.125,1.07*y,.079,.353],
      [.018,-.151,1.029*y,.082,.354],[.116,-.091,.985*y,.061,.344],
      [.201,.237*y,.863*y,.045,.334],[.228,.51*y,.779*y,.021,.316]],side,.58,far?7:14);
    // The crowned drive casing narrows into the aft attachment under
    // the race. A continuous shoulder shields the outer pin face.
    pod('armor',[[-.356,.59*y,.85*y,.023,.369],[-.248,.321*y,.951*y,.054,.397],
      [-.123,.086*y,.916*y,.056,.409],[.011,-.096,.701*y,.052,.425],
      [.098,-.061,.537*y,.036,.421],[.15,.061,.347*y,.017,.393]],side,.53,far?7:14);
    hub('armor',0,0,.333,.459,.145,22,.912);
    if(far)continue;
    // Scalloped forward edge, capped by a detachable transmission cover.
    loft('recess',[[.036,.658*y,.925*y,.012,.415],[.115,.345*y,.99*y,.019,.411],
      [.189,.424*y,.945*y,.021,.39],[.226,.578*y,.84*y,.01,.365]],side,.27);
    loft('steel',[[.05,.716*y,.912*y,.011,.423],[.116,.405*y,.961*y,.022,.423],
      [.177,.477*y,.923*y,.024,.411],[.211,.608*y,.797*y,.012,.379]],side,.25);
    for(const [x,v,z] of [[.101,.792,.44],[.159,.616,.433]]){
      hub('blued',x,v*y,z-.012,z+.009,.022,10);
      hub('machined',x,v*y,z+.007,z+.013,.012,6);
    }
    // Matched thrust faces, lock collar, grease port and small keeper
    // bolts. The dark bore through the cap stays readable in direct sun.
    hub('recess',0,0,.447,.467,.116,24);
    hub('blued',0,0,.465,.479,.096,20,.93);
    hub('steel',0,0,.477,.489,.071,14);
    hub('titanium',0,0,.488,.497,.045,6);
    hub('recess',0,0,.496,.5,.02,6);
    for(let j=0;j<5;j++){
      const angle=j*Math.PI*.4+.19;
      hub('machined',.083*Math.cos(angle),.083*Math.sin(angle),.477,.483,.009,7);
    }
    // Removable inspection plate over the reduction gears. The
    // outboard elbow feeds the damper without crossing the door.
    loft('recess',[[-.212,.448*y,.627*y,.009,.45],[-.118,.24*y,.732*y,.013,.463],
      [-.044,.224*y,.588*y,.016,.47],[.02,.327*y,.482*y,.013,.472]],side,.28);
    loft('steel',[[-.189,.469*y,.605*y,.01,.461],[-.111,.298*y,.688*y,.017,.473],
      [-.057,.269*y,.567*y,.014,.482],[.001,.341*y,.456*y,.011,.481]],side,.22);
    shaft('titanium',[-.136,.527*y,.481],[-.071,.409*y,.497],.012,side,8);
    // The accumulator lays back along the rear spar. Its telescoping
    // shoe works inside the jacket, never in the feed opening.
    const x=-.287, v=y*.724;
    hub('steel',x,v,.323,.457,.111,20,.89);
    hub('recess',x,v,.454,.469,.08,18);
    hub('blued',x,v,.465,.479,.067,14,.91);
    hub('titanium',x,v,.476,.49,.031,8);
    const p=(k:number):Point=>[x+.196*k,v*(1-k)+.043*k,.453];
    shaft('steel',p(.08),p(.477),.056,side,14,.05);
    shaft('machined',p(.425),p(.509),.052,side,14);
    shaft('recess',p(.511),p(.54),.047,side,12);
    shaft('machined',p(.44),p(.96),.029,side,12);
    const shoe=makeShell(false);
    rotaryTools(shoe.tools,false).shaft('blued',p(.644),p(.822),.042,side,14);
    attach(slide(shoe.finish(),'recoil',-.018,(v-.043)*.092,0));
    // Hydraulic hardline follows the shoulder back to the regulator.
    shaft('blued',[-.273,v,.397],[-.22,.843*y,.437],.022,side,8);
    shaft('titanium',[-.223,.845*y,.437],[-.12,.823*y,.449],.013,side,8);
    shaft('titanium',[-.12,.823*y,.449],[.067,.623*y,.444],.013,side,8);
    shaft('blued',[.049,.642*y,.445],[.096,.593*y,.443],.021,side,8);
  }
  const part=finish();
  part.scale.setScalar(breadth);
  return part;
}

// Protective rails follow the bottom edges of the feed door. Outboard
// skids preserve the receiver's ground clearance when the gun is level.
// They ride the pitch cradle while the gun slides inside it.
export function viperGuard(far:boolean,aspect:number,gun:string) {
  const {tools,finish}=makeShell(far);
  const {pod,shaft}=rotaryTools(tools,far);
  const nose=gun==='tesla'?.62:.46;
  for(const side of [-1,1]){
    const path:Point[]=[[-.083,-.073,.15],[.007,-.141,.191],[.076,-.158,.205],
      [nose-.091,-.154,.196],[nose+.014,-.115,.146],[nose+.031,-.073,.101]];
    for(let i=1;i<path.length;i++)
      shaft('blued',path[i-1],path[i],.018,side,far?5:10);
    if(far)continue;
    for(const a of path.slice(1,5))
      shaft('steel',[a[0]-.012,a[1],a[2]],[a[0]+.012,a[1],a[2]],.021,side,9);
    shaft('steel',[.142,-.11,.101],[.206,-.155,.2],.018,side,9);
    shaft('titanium',[.014,-.142,.193],[.076,-.158,.205],.019,side,10);
    shaft('steel',[nose-.098,-.154,.08],[nose-.098,-.155,.196],.016,side,9);
  }
  if(!far && gun!=='cannon75'){
    // The 75 mm's sliding breechblock occupies this space. The chain
    // and arc guns instead have a sealed service door at the rear.
    const x=-.122*aspect;
    pod('steel',[[x-.014,-.106,.098,.097],[x-.004,-.12,.113,.118],
      [x+.012,-.109,.107,.121]],1,.38,14);
    pod('blued',[[x-.022,-.067,.06,.063],[x-.012,-.086,.078,.081]],1,.35,12);
    for(const side of [-1,1]){
      const z=side*.075;
      shaft('titanium',[x-.014,.073,z],[x-.026,.073,z],.013,1,6);
      shaft('titanium',[x-.014,-.076,z],[x-.026,-.076,z],.013,1,6);
    }
    shaft('machined',[x-.028,.008,-.054],[x-.028,.008,.054],.014,1,8);
  }
  const parts=finish().children.slice();
  for(const part of parts)part.scale.x=1/aspect;
  return parts;
}
