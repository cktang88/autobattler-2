import * as T from 'three';
import type { Design,ModuleDef } from '../../../shared/types.ts';
import type { Unit3D } from '../units3d.ts';
import type { Turret } from '../weapons3d.ts';
import { makeShell,type Frame } from './hulls.ts';
import { cast } from './metal.ts';
import { rotaryTools } from './rotaryTools.ts';
import { petrelFans } from './petrelFans.ts';
import { petrelTrim } from './skirmisherMachinery.ts';
import { fitGun } from './fitGun.ts';
import { buildGun } from './guns.ts';

// The bow is two long independent lifting surfaces. The gap between
// them gives the director an unobstructed view down to the ground.
function skids(tools:ReturnType<typeof makeShell>['tools'],far:boolean,a:number){
  const {loft,disc,block}=tools;
  const {pod,shaft}=rotaryTools(tools,far);
  for(const s of [-1,1]){
    // Continuous torque tube below the leading edges. The broad heels
    // blend into a transverse spar, outside the aperture for the gimbal.
    const spar:Frame[]=[
      [-.077*a,.181,.215,.036,.202],[-.028*a,.174,.257,.052,.281],
      [.059*a,.169,.253,.043,.316],[.193*a,.17,.231,.055,.269],
      [.275*a,.174,.214,.049,.207],[.403*a,.156,.188,.027,.169],
      [.5*a,.144,.154,.009,.147]];
    loft('steel',spar,s,.28);
    loft('armor',[[-.096*a,.212,.279,.055,.155],[-.058*a,.206,.291,.057,.238],
      [.004*a,.198,.278,.051,.314],[.047*a,.196,.266,.043,.321]],s,.24);
    loft('armor',[[.048*a,.194,.266,.043,.321],[.124*a,.19,.256,.056,.304],
      [.187*a,.18,.242,.064,.274],[.207*a,.184,.231,.067,.259]],s,.23);
    loft('armor',[[.209*a,.181,.231,.067,.259],[.287*a,.17,.222,.063,.215],
      [.401*a,.153,.188,.036,.175],[.499*a,.144,.168,.014,.147]],s,.238);
    // One identification panel on the broadest part of each wing.
    loft('team',[[.082*a,.208,.264,.043,.318],[.151*a,.197,.256,.051,.293]],s,.19);
    // The inboard support pivots under the observation head, leaving
    // daylight through the fork as well as between the two blades.
    shaft('steel',[.178*a,.193,.066],[.248*a,.19,.217],.026,s,far?6:16);
    loft('armor',[[.177*a,.193,.221,.024,.091],[.227*a,.19,.226,.021,.154],
      [.25*a,.183,.215,.019,.203]],s,.22);
    loft('steel',[[.206*a,.187,.217,.027,.132],[.23*a,.184,.218,.036,.161],
      [.263*a,.174,.2,.024,.206]],s,.21);
    if(far)continue;
    shaft('trim',[.205*a,.194,.142],[.228*a,.192,.173],.021,s,14);
    shaft('steel',[.153*a,.171,.07],[.246*a,.177,.188],.012,s,10);
    shaft('steel',[-.014*a,.198,.112],[.203*a,.179,.212],.012,s,12);
    shaft('trim',[.058*a,.194,.144],[.137*a,.186,.182],.008,s,12);
    // Pitch flaps are separate pieces below the armor lip.
    loft('recess',[[.086*a,.152,.194,.021,.342],[.167*a,.16,.19,.023,.316],
      [.228*a,.173,.191,.012,.305]],s,.26);
    loft('steel',[[.095*a,.152,.181,.017,.348],[.166*a,.151,.178,.016,.322]],s,.25);
    loft('steel',[[.019*a,.197,.242,.008,.261],[.113*a,.192,.224,.009,.236],
      [.152*a,.19,.216,.006,.221]],s,.22);
    // Replaceable tips with a separate leading edge, trim insulator and
    // two very small, forward facing clearance lights.
    loft('trim',[[.289*a,.171,.181,.007,.278],[.401*a,.155,.164,.004,.209],
      [.496*a,.143,.15,.002,.16]],s,.19);
    loft('recess',[[.429*a,.176,.181,.012,.167],[.481*a,.168,.172,.006,.15]],s,.19);
    block('recess',.499*a,.147,.147,.01,.017,.018,s);
    block('light',.504*a,.152,.147,.003,.005,.008,s);
    const hinge:Frame[]=[[.214*a,.187,.21,.011,.19],[.282*a,.18,.193,.006,.157]];
    pod('steel',hinge,s,.64,12);
    // The leading-edge trim is a separate sacrificial skid. Bridge
    // forward from the service cutout to the terminal on the point.
    loft('steel',[[.236*a,.219,.232,.026,.241],[.28*a,.217,.226,.027,.213],
      [.369*a,.194,.202,.019,.186],[.414*a,.178,.187,.012,.173]],s,.21);
    loft('armor',[[.243*a,.224,.234,.021,.238],[.285*a,.221,.23,.023,.213],
      [.366*a,.198,.205,.017,.186]],s,.16);
    loft('recess',[[.28*a,.224,.23,.004,.237],[.33*a,.208,.216,.003,.22],
      [.368*a,.198,.202,.003,.202]],s,.21);
    for(const x of [.231,.376,.389]){
      const front=x>.3;
      const z=front?.186-(x-.376)*.19:.249;
      const h=front?.201-(x-.376)*.32:.232;
      loft('recess',[[x*a-.004,h-.009,h,front?.019:.033,z],
        [x*a+.004,h-.008,h,front?.019:.033,z]],s,0);
    }
    shaft('recess',[.181*a,.221,.302],[.181*a,.221,.345],.014,s,16);
    shaft('steel',[.181*a,.221,.345],[.181*a,.221,.349],.011,s,12);
    shaft('brass',[.181*a,.221,.349],[.181*a,.221,.351],.005,s,6);
    for(const [x,y,z] of [[.061,.265,.323],[.168,.246,.273],[.22,.23,.237],
      [.22,.23,.284],[.285,.221,.212],[.397,.188,.178]]){
      disc('recess',x*a,y-.003,z,.0042,.005,8,s);
      disc('trim',x*a,y+.001,z,.002,.0018,6,s);
    }
  }
}

function bridge(tools:ReturnType<typeof makeShell>['tools'],far:boolean,a:number){
  const {loft,disc,grille,block}=tools;
  const {pod,shaft,lens}=rotaryTools(tools,far);
  // A low keel carries the power stack forward from between the ducts.
  loft('steel',[[-.451*a,.215,.249,.026],[-.34*a,.187,.285,.038],
    [-.208*a,.169,.296,.071],[-.103*a,.152,.264,.134],[-.018*a,.15,.25,.121],
    [.163*a,.154,.243,.082],[.211*a,.178,.228,.064]],1,.26);
  loft('armor',[[-.387*a,.27,.302,.034],[-.284*a,.248,.321,.045],
    [-.218*a,.226,.317,.082],[-.131*a,.221,.313,.113],
    [-.086*a,.213,.299,.106]],1,.235);
  loft('armor',[[-.083*a,.208,.296,.106],[-.026*a,.213,.311,.119],
    [.091*a,.226,.285,.101],[.154*a,.227,.274,.093]],1,.23);
  // An aperture in a fixed chin directly below the moving gun,
  // isolated from its recoil suspension.
  pod('steel',[[.125*a,.149,.234,.065],[.19*a,.142,.238,.077],
    [.228*a,.132,.236,.075],[.251*a,.139,.223,.049]],1,.58,far?8:24);
  lens(.248*a,.181,0,.041,1,true);
  loft('armor',[[.074*a,.188,.287,.102],[.132*a,.185,.297,.128],
    [.19*a,.184,.294,.116],[.227*a,.208,.267,.092],[.25*a,.221,.25,.06]],1,.259);
  disc('recess',.145*a,.266,0,.104,.03,far?12:30);
  disc('steel',.145*a,.292,0,.094,.009,far?12:30);
  if(!far){
    grille(-.15*a,.315,0,.125,.106,1);
    // Shallow strap-down battery cassette and a louvered discharge
    // manifold. Both are below the high traverse of the gun.
    loft('steel',[[-.074*a,.277,.307,.079],[-.048*a,.287,.321,.095],
      [.048*a,.278,.318,.083],[.08*a,.267,.296,.061]],1,.265);
    loft('armor',[[-.068*a,.296,.319,.067],[-.046*a,.312,.333,.081],
      [.004*a,.309,.33,.073],[.023*a,.297,.321,.067]],1,.21);
    grille(.045*a,.32,0,.055,.082,1);
    for(const x of [-.036,-.005]){
      block('steel',x*a,.327,0,.012,.008,.154,1,.24);
      block('trim',x*a,.335,0,.004,.001,.12);
    }
    loft('team',[[-.327*a,.307,.316,.018],[-.25*a,.312,.324,.031]],1,.14);
    loft('steel',[[-.387*a,.256,.302,.012],[-.317*a,.301,.323,.018]],1,.16);
    disc('trim',.145*a,.299,0,.087,.004,30);
    disc('recess',.145*a,.302,0,.08,.005,30);
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6;
      disc('trim',.145*a+.096*Math.cos(t),.29,.096*Math.sin(t),.003,.005,6);
    }
  }
  for(const s of [-1,1]){
    // A wishbone links the shroud to the load path in the keel. The
    // forward fairings cover the joints but leave the rods exposed.
    shaft('steel',[-.206*a,.198,.131],[-.076*a,.179,.302],.023,s,far?6:14);
    shaft('steel',[-.209*a,.192,.318],[-.074*a,.173,.301],.022,s,far?6:14);
    loft('armor',[[-.231*a,.199,.272,.03,.099],[-.184*a,.187,.312,.084,.108],
      [-.131*a,.176,.302,.103,.153],[-.066*a,.184,.285,.091,.207],
      [-.041*a,.205,.274,.049,.22]],s,.21);
    loft('armor',[[-.198*a,.174,.268,.033,.268],[-.176*a,.174,.294,.076,.246],
      [-.108*a,.181,.283,.069,.238],[-.066*a,.193,.269,.037,.229]],s,.25);
    if(far)continue;
    shaft('trim',[-.193*a,.187,.313],[-.114*a,.179,.305],.014,s,12);
    shaft('steel',[-.161*a,.222,.198],[-.152*a,.222,.279],.024,s,16);
    shaft('brass',[-.152*a,.222,.261],[-.152*a,.222,.284],.015,s,16);
    shaft('recess',[-.152*a,.222,.284],[-.152*a,.222,.286],.007,s,12);
    loft('steel',[[-.191*a,.207,.232,.018,.215],[-.143*a,.199,.209,.032,.262],
      [-.073*a,.192,.216,.024,.281]],s,.26);
    shaft('steel',[.223*a,.184,.054],[.223*a,.184,.089],.024,s,16);
    shaft('trim',[.223*a,.184,.089],[.223*a,.184,.095],.016,s,16);
    shaft('recess',[.223*a,.184,.095],[.223*a,.184,.097],.008,s,8);
    lens(.239*a,.18,.06,.01,s);
    loft('steel',[[.073*a,.226,.279,.024,.093],[.115*a,.215,.283,.023,.116],
      [.186*a,.206,.268,.013,.109],[.217*a,.199,.222,.011,.101]],s,.238);
    shaft('trim',[.119*a,.24,.132],[.184*a,.224,.12],.008,s,12);
    loft('armor',[[-.091*a,.254,.296,.018,.121],[-.044*a,.244,.323,.014,.123],
      [.021*a,.232,.311,.012,.115],[.073*a,.238,.28,.009,.1]],s,.214);
    loft('recess',[[-.084*a,.218,.238,.012,.129],[.117*a,.171,.222,.016,.096]],s,.19);
    shaft('steel',[.012*a,.202,.123],[.151*a,.183,.09],.011,s,12);
    shaft('trim',[.063*a,.195,.113],[.108*a,.188,.1],.008,s,12);
    block('steel',-.106*a,.308,.108,.072,.008,.012,s);
    block('steel',-.046*a,.303,.088,.032,.009,.01,s);
  }
}

function petrelSaddle(far:boolean,armed:boolean){
  const {tools,finish}=makeShell(far);
  const {loft,disc}=tools;
  const {shaft,lens}=rotaryTools(tools,far);
  // The moving collar telescopes over a fixed piston. The cross-pin is
  // above it, so the barrel can depress between the forks without lift.
  // The piston seats inside its collar, below the laser's return arc.
  disc('steel',0,-.165,0,.049,.094,far?10:22);
  disc('recess',0,-.085,0,.078,.031,far?12:26);
  disc('armor',0,-.067,0,.09,.021,far?12:26);
  if(!far){
    disc('trim',0,-.093,0,.056,.008,26);
    disc('trim',0,-.137,0,.057,.007,26);
  }
  loft('steel',[[-.125,-.053,.019,.047],[-.089,-.062,.058,.091],
    [-.049,-.054,.044,.093]],1,.27);
  for(const s of [-1,1]){
    loft('armor',[[-.114,-.041,.019,.024,.055],[-.087,-.052,.061,.031,.071],
      [-.034,-.064,.069,.023,.082],[.024,-.051,.05,.022,.081],
      [.061,-.032,.017,.014,.073]],s,.23);
    shaft('steel',[0,0,.038],[0,0,.112],.034,s,far?8:18);
    if(!far){
      shaft('trim',[0,0,.112],[0,0,.115],.027,s,20);
      shaft('armor',[0,0,.115],[0,0,.121],.021,s,16);
      shaft('steel',[0,0,.121],[0,0,.123],.011,s,8);
      loft('steel',[[-.102,-.025,.024,.014,.079],[-.081,-.036,.044,.013,.097],
        [-.045,-.032,.045,.011,.109],[.01,-.024,.039,.008,.102]],s,.242);
      for(let k=0;k<5;k++){
        const u=-.082+k*.009;
        loft('recess',[[u,-.015,.023,.006,.099+k*.003],
          [u+.004,-.017,.024,.006,.101+k*.003]],s,.13);
      }
      loft('armor',[[-.061,.026,.065,.012,.092],[.014,.024,.057,.013,.092],
        [.055,.007,.026,.015,.074]],s,.171);
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3;
        const x=.025*Math.cos(a),y=.025*Math.sin(a);
        shaft('recess',[x,y,.115],[x,y,.118],.003,s,6);
      }
      loft('team',[[-.092,.053,.061,.015,.067],[-.052,.06,.071,.013,.078]],s,.18);
    }
  }
  if(!armed)lens(.008,0,0,.058,1,true);
  return finish();
}

export function petrel(design:Design,team:0|1,far:boolean,L:number,W:number,S:number,seed:number,
    mods:ModuleDef[],slots:number[],shot:(m:ModuleDef)=>Turret['shot'],
    shadow:(l:number,w:number,base?:T.Group)=>T.Mesh,scale:number):Unit3D{
  const root=new T.Group(),body=new T.Group(),turrets:Turret[]=[];
  root.name='foundry';
  root.add(shadow(L,W),body);
  let tris=0;
  function bake(key:string,src:T.Group,parent:T.Group,x=W,y=W,z=W){
    const mesh=cast(src,team,far,key,team?0x847468:0x777873);
    if(!mesh)return;
    mesh.name=key;
    mesh.scale.set(x,y,z);
    parent.add(mesh);
    tris+=mesh.geometry.index!.count/3;
  }
  const shell=makeShell(far),aspect=L/W;
  const fans=petrelFans(body,aspect,W,far,shell.tools,bake);
  bridge(shell.tools,far,aspect);
  skids(shell.tools,far,aspect);
  bake('hull',petrelTrim(shell.finish(),far,aspect),body);
  // A rising azimuth bearing clears both outboard surfaces as the
  // director traverses aft. The turntable stays down for a strafing run.
  const yaw=new T.Group(),pitch=new T.Group(),recoil=new T.Group();
  body.add(yaw);yaw.add(pitch);pitch.add(recoil);
  yaw.position.set(.145*L,.351*W,0);
  const start=tris;
  bake('bearing0',petrelSaddle(far,!!mods.length),yaw);
  const mod=mods[slots.indexOf(0)];
  if(mod){
    const t:Turret={yaw,pitch,recoil,heat:0,feed:0,charge:0,spinV:0,idleSpin:0,
      shot:shot(mod),fixed:false,rate:mod.cooldown??1,r:.107*W,tris:0,muzzles:[],
      lift:{rest:yaw.position.y,stroke:.143*W,start:.944,end:-.455}};
    const len=mod.id==='ac20'?.419:mod.id==='stungun'?.342:.305;
    fitGun(t,0,buildGun(mod.id,seed,far,design.chassis,1,len/.254),bake,len*W,.254*W,design.chassis);
    t.tris=tris-start;
    turrets.push(t);
  }
  return {root,body,design,team,turrets,L,W,S,flying:false,radius:Math.max(L,W)*.61,tris,
    animate(time,dt,moving,dir=0,_brace=0,fanTime=time){
      const longitudinal=moving*Math.cos(dir),lateral=moving*Math.sin(dir);
      fans(fanTime,longitudinal,lateral);
      // A hover frame banks into its thrust vector, including a
      // sideways pass when the nose remains trained on the enemy.
      body.rotation.x=.081*lateral;
      body.rotation.z=-.038*longitudinal;
      body.position.y=.0055*Math.sin(time*2.31)/scale;
    }};
}
