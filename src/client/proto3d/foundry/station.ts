import {titanBattery} from './titanBattery.ts'
import { leviathanMount } from './leviathanMount.ts'
import { siegeMount } from './siege-mount.ts';
import { assaultMount } from './assault-mount.ts';
import { monarchMount } from './monarch-mount.ts';
import { trackedBeds } from '../../../shared/mountgeo.ts'
import { fieldMount } from './fieldmount.ts';
import * as T from 'three';

// Bearing and gun must reference the same pivot even on a traversing host.
export function roofPivot(chassis:string,slot:number,paired:boolean):[number,number,number] {
  if(slot>=2)return [-.378,.428,0];
  const side=paired?0:slot===0?1:-1;
  if(chassis==='lance'||chassis==='monolith')return [-.151,.556,side*.424];
  if(chassis==='goliath')return [trackedBeds.goliath.roof,.441,paired?side*.26:0];
  if(chassis==='leviathan')return [-.062,.564,side*.549];
  return [-.231,.367,side*.342];
}

// Forward-set pins on the big forks keep a depressed tube clear of the
// prow. The azimuth race stays directly over its structural bulkhead.
export function axleLead(id:string) {
  switch(id){
    case 'monolith':return .358;
    case 'lance':return .451;
    case 'arachne':return .369;
    case 'titan':return .215;
    case 'leviathan':return .284;
    default:return .082;
  }
}

// The breech rides between the two trunnion housings. The rear overhang
// counterbalances the barrel and encloses the feed drive or capacitor bank.
export function station(system:string, width:number, paired:boolean, far:boolean, auxiliary=0,
    kind='',category='',axis=.287,giant=false,armSpan=0,pairedRoof=false,chassis='') {
  if(chassis==='titan' && system!=='yoke' && system!=='torso' && giant)return titanBattery(far,kind,axis);
  if(chassis==='leviathan' && system!=='yoke')return leviathanMount(far,paired,axis,kind==='missilebattery');
  if(chassis==='siegeplat' && system!=='yoke' && !paired)return siegeMount(far,width*.5,axis);
  if(chassis==='juggernaut' && system!=='yoke' && !paired)return assaultMount(far,width,axis,kind);
  if(chassis==='colossus' && system!=='yoke' && !paired)return monarchMount(far,width,axis,kind);
  const g=new T.Group();
  const torso=system==='torso', launcher=category==='missile'||category==='rocket'||category==='bomb';
  const artillery=category==='artillery'||/siege240|doomsday/.test(kind);
  const energy=category==='energy'||category==='disruption'||/rail|gauss|massdriver/.test(kind);
  const rotary=/minigun|avenger/.test(kind), rapid=category==='machinegun'||category==='autocannon'||category==='antiair';
  const remote=system==='recon'||kind==='sniper';
  function piece(geo:T.BufferGeometry,tag:string,x=0,y=0,z=0) {
    const m=new T.Mesh(geo);m.position.set(x,y,z);m.name=tag;g.add(m);return m;
  }
  function ring(y:number,r:number,h:number,tag:string) {
    piece(new T.CylinderGeometry(r,r+.004,h,far?12:40),tag,0,y,0);
  }
  // Stations are defined by successive bulkheads, with raked sidewalls
  // and a cutout along the bore for the gun's recoil stroke.
  function skin(rows:number[][],s:number,tag:string) {
    const p:number[]=[], ix:number[]=[];
    for (const [x,low,top,inner,outer] of rows){
      const b=p.length/3;
      const h=Math.min(.04,(top-low)*.36),w=Math.min(.03,(outer-inner)*.32);
      for(const [y,z] of [[low,inner],[low,outer-w],[low+h,outer],[top-h,outer-w*.59],[top,outer-w*1.83],[top,inner]])p.push(x,y,z*s);
      if(b)for(let i=0;i<6;i++){
        const u=b+i,v=b+(i+1)%6;
        ix.push(u-6,u,v,v,v-6,u-6);
      }
    }
    const last=p.length/3-6;
    for(let i=1;i<5;i++)ix.push(0,i,i+1,last,last+i+1,last+i);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(s===1?ix:ix.reverse());
    const flat=geo.toNonIndexed(); flat.computeVertexNormals();piece(flat,tag);
  }
  const gap=width*.5;
  if(system==='yoke'){
    if(chassis==='titan'&&kind==='missilebattery'){
      // A deep fork carries all four rows beneath the chin. Its cheeks
      // run outside the cassette so no support crosses a launch cell.
      ring(.007,.265,.031,'steel')
      ring(.029,.224,.018,'recess')
      for(const s of [-1,1]){
        skin([[-.201,.005,.077,.128,.215],[-.052,.002,.089,.148,.291],
          [.119,.008,.087,.164,.292],[.165,.029,.064,.189,.238]],s,'steel')
        skin([[-.131,.033,.127,.214,.263],[.011,.022,axis+.041,.212,.307],
          [.112,.037,axis+.052,.209,.302],[.163,.131,axis+.011,.207,.258]],s,'armor')
        for(const [d,r,w,tag] of [[.256,.094,.134,'steel'],[.326,.067,.021,'armor'],[.339,.041,.013,'recess']] as const){
          piece(new T.CylinderGeometry(r,r,w,far?8:20),tag,.082,axis,s*d).rotation.x=Math.PI/2
        }
      }
      return g
    }
    const split=chassis==='citadel'&&paired;
    ring(.032,split?.217:gap+.019,.078,'steel');
    ring(.08,split?.214:gap,.03,'recess');
    if(chassis==='goliath'||chassis==='leviathan'){
      ring(.029,.237,.082,'armor');
      ring(.073,.216,.026,'steel');
    }
    for(const s of [-1,1]){
      if(split){
        // Split fork around the roof encoder. Leave daylight between the arms.
        skin([[-.211,.076,.136,.042,.112],[-.137,.036,.16,.024,.252],[.078,.034,.139,.08,.195],[.132,.069,.107,.131,.164]],s,'armor');
        skin([[-.201,.086,.124,.112,.229],[-.106,.076,.167,.178,.432],[.081,.052,.128,.357,.503],[.14,.086,.116,.423,.464]],s,'steel');
        skin([[-.174,.13,.154,.247,.341],[-.127,.114,.178,.272,.417],[.06,.107,.145,.381,.476]],s,'armor');
        if(!far)for(let i=0;i<3;i++)piece(new T.BoxGeometry(.056,.016,.013),'recess',-.102+i*.024,.173-i*.004,s*(.301+i*.024)).rotation.y=-s*.65;
      }else skin([[-.26,.04,.115,0,gap*.82],[-.14,.026,.174,0,gap+.046],[.13,.044,.147,0,gap+.057],[.18,.088,.132,0,gap]],s,'steel');
      skin([[-.17,.075,.191,gap-.028,gap+.068],[.018,.053,.264,gap-.012,gap+.092],[.122,.112,.213,gap-.02,gap+.087]],s,'armor');
      piece(new T.CylinderGeometry(.057,.057,.044,far?8:24),'steel',.04,.169,s*(gap+.075)).rotation.x=Math.PI/2;
    }
    return g;
  }
  const direct=chassis==='strider'||(chassis==='warlord'&&paired&&kind==='cannon');
  const base=direct?.072:chassis==='hunter'?.113:giant?.322:remote?.161:torso?.248:paired?.274:.237;
  ring(.013,base*1.135,.081,'steel');
  ring(.034,base*1.053,.059,'recess');
  ring(.053,base*.98,.032,'steel');
  ring(.078,base*.92,.022,'trim');
  ring(.101,base*.96,.034,'recess');
  if(system==='manipulator'){
    // Forked forearms on a turning crossbeam keep the cutting planes
    // outside the cheeks. A single tool uses a central extending ram.
    for(const s of [-1,1]){
      skin([[-.28,.127,.25,0,.161],[-.135,.091,.31,0,.312],[.079,.122,.295,0,.325],[.196,.145,.257,0,.239]],s,'steel');
      skin([[-.217,.173,.305,0,.128],[-.071,.194,.389,0,.167],[.127,.176,.327,0,.13],[.199,.211,.291,0,.101]],s,'armor');
      piece(new T.BoxGeometry(.015,.044,.087),'glass',.198,.255,s*.046);
      piece(new T.BoxGeometry(.013,.012,.077),'light',.206,.261,s*.046);
      const edge=paired?.404:.176;
      if(chassis==='crab'){
        // Armoured slide rails around the extending centre ram. The wrist
        // clears the nose before the hydraulic stroke starts.
        skin([[.242,.064,.185,.062,.208],[.41,.046,.228,.082,.197],
          [.538,.059,.214,.071,.173],[.706,.087,.192,.058,.137]],s,'steel');
        skin([[.291,.121,.203,.122,.211],[.41,.139,.246,.098,.208],
          [.557,.129,.221,.086,.182],[.614,.126,.185,.096,.155]],s,'armor');
        shaft('recess',.69,.146,s*.12,.059,.071);
        shaft('trim',.69,.146,s*.161,.034,.018);
        if(!far){
          strut('trim',[.416,.111,s*.184],[.668,.145,s*.132],.019);
          hose([[.164,.207,s*.218],[.336,.248,s*.161],[.47,.225,s*.134],[.654,.175,s*.082]],.012);
        }
      }
      if(chassis==='mantis'&&!paired){
        // The single working head has two load paths either side of a
        // boxed central knuckle. The twin shanks converge at the same
        // reach as the separate wrists of a two-head machine.
        skin([[.268,.061,.179,.102,.22],[.467,-.045,.183,.13,.246],
          [.669,-.082,.137,.138,.256],[.948,.023,.157,.114,.19],
          [1.118,.105,.185,.083,.136]],s,'steel')
        skin([[.321,.122,.198,.16,.235],[.456,.051,.243,.148,.247],
          [.62,-.041,.226,.146,.272],[.717,-.027,.185,.157,.224],
          [.853,.084,.141,.135,.181]],s,'armor')
        shaft('recess',.617,.057,s*.239,.116,.064)
        shaft('steel',.617,.057,s*.274,.085,.029)
        shaft('trim',.617,.057,s*.29,.05,.009)
        strut('steel',[.544,-.026,s*.093],[.923,.084,s*.074],.05)
        strut('trim',[.87,.069,s*.077],[1.104,.146,s*.057],.029)
        shaft('armor',1.104,.146,s*.125,.094,.081)
        shaft('steel',1.104,.146,s*.169,.071,.025)
        if(!far){
          shaft('recess',.617,.057,s*.296,.034,.014)
          shaft('trim',1.104,.146,s*.185,.033,.01)
          strut('recess',[.736,.159,s*.199],[.949,.172,s*.141],.035)
          strut('trim',[.896,.168,s*.153],[1.079,.18,s*.131],.019)
          hose([[.188,.172,s*.196],[.401,.239,s*.211],[.649,.216,s*.201],[.798,.142,s*.15],[.941,.184,s*.124]],.015)
          for(const a of [0,2.094,4.188])
            shaft('trim',.617+.07*Math.cos(a),.057+.07*Math.sin(a),s*.29,.009,.012)
        }
      }
      if(chassis==='mantis'&&paired){
        // Dropped elbows and paired return cylinders under the saw wrists.
        const z=s*edge
        for(const offset of [-.042,.042]){
          strut('steel',[.295,.121,z+offset],[.554,-.073,z+offset],.041)
          strut('steel',[.554,-.073,z+offset],[.784,.008,z+offset],.032)
          strut('trim',[.761,.001,z+offset],[1.102,.143,z+offset],.019)
          strut('recess',[.754,-.002,z+offset],[.796,.012,z+offset],.038)
        }
        strut('steel',[.376,.141,z],[.594,.016,z],.028)
        strut('trim',[.594,.016,z],[.982,.182,z],.014)
        shaft('steel',.554,-.073,z,.077,.176)
        shaft('recess',.554,-.073,z,.055,.186)
        shaft('trim',.554,-.073,z,.028,.192)
        skin([[.89,.042,.168,edge-.054,edge+.054],[1.049,.052,.249,edge-.091,edge+.091],[1.149,.088,.219,edge-.072,edge+.072]],s,'armor')
        {
          // Flared elbow shell behind the telescopic ram. The wrist guard
          // rides with the cutter itself, clearing the elbow on retraction.
          skin([[.237,.077,.141,edge-.071,edge+.055],[.476,-.123,.145,edge-.103,edge+.162],
            [.573,-.158,.121,edge-.118,edge+.185],[.724,-.05,.103,edge-.076,edge+.147],
            [.826,.035,.086,edge-.027,edge+.066]],s,'armor')
          shaft('steel',.554,-.039,z+s*.174,.088,.068)
          shaft('trim',.554,-.039,z+s*.211,.049,.01)
          if(!far){
            shaft('rubber',.554,-.039,z+s*.218,.036,.008)
            hose([[.21,.147,z+s*.053],[.394,.184,z+s*.137],[.62,.132,z+s*.126],[.794,.057,z+s*.039]],.015)
          }
        }
        shaft('steel',1.104,.146,z,.066,.19)
        shaft('trim',1.104,.146,z,.041,.209)
      }
      skin([[-.161,.167,.318,edge-.183,edge+.019],[.01,.115,.338,edge-.164,edge+.084],[.187,.069,.231,edge-.144,edge+.064]],s,'armor');
      skin([[.072,.097,.201,edge-.11,edge+.054],[.259,.041,.18,edge-.098,edge+.047],[.42,.066,.189,edge-.097,edge+.038]],s,'steel');
      piece(new T.CylinderGeometry(.094,.094,.07,far?10:32),'recess',.106,.163,s*(edge+.045)).rotation.x=Math.PI/2;
      piece(new T.CylinderGeometry(.065,.065,.019,far?10:28),'team',.106,.163,s*(edge+.081)).rotation.x=Math.PI/2;
      if(!far)for(const z of [-.07,.012])
        piece(new T.CylinderGeometry(.017,.017,.292,12),'trim',.281,.189,s*(edge+z)).rotation.z=1.39;
    }
    return g;
  }
  function box(tag:string,x:number,y:number,z:number,l:number,h:number,w:number){
    return piece(new T.BoxGeometry(l,h,w),tag,x,y,z);
  }
  function shaft(tag:string,x:number,y:number,z:number,r:number,w:number,axis:'x'|'y'|'z'='z',n=far?8:18){
    const m=piece(new T.CylinderGeometry(r,r,w,n),tag,x,y,z);
    if(axis==='z')m.rotation.x=Math.PI/2;
    if(axis==='x')m.rotation.z=Math.PI/2;
    return m;
  }
  function strut(tag:string,a:number[],b:number[],r:number){
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const m=shaft(tag,a[0]+v.x/2,a[1]+v.y/2,a[2]+v.z/2,r,v.length(),'y',far?6:10);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  }
  function hose(points:number[][],r:number){
    if(far)return;
    const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    piece(new T.TubeGeometry(spline,12,r,7,false),'rubber');
  }
  function optic(x:number,y:number,z:number,r:number){
    shaft('steel',x,y,z,r,.097,'x');
    shaft('recess',x+.052,y,z,r*.83,.021,'x');
    shaft('glass',x+.065,y,z,r*.69,.01,'x');
    if(!far){
      // The hood and its lip shade the lens while the whole sensor
      // traverses with its mount. Leave the pupil unobstructed.
      shaft('light',x+.071,y+r*.17,z-r*.24,r*.17,.004,'x',8);
      shaft('steel',x-.031,y,z,r*1.112,.018,'x',12);
      box('armor',x+.02,y+r*1.019,z,.136,r*.211,r*1.71);
      for(const sign of [-1,1]){
        box('steel',x-.011,y+r*.69,z+sign*r*.744,.082,r*.635,r*.16);
        shaft('trim',x-.026,y+r*.77,z+sign*r*.832,r*.099,r*.118,'z',6);
      }
    }
  }
  function drive(side:number,z:number,r:number){
    const x=axleLead(chassis);
    if(x>.082){
      skin([[.006,.124,axis+.043,gap-.017,z-.018],
        [x-.061,axis-.117,axis+.081,gap-.019,z+.002],
        [x+.029,axis-.087,axis+.079,gap-.014,z+.003],
        [x+.083,axis-.028,axis+.031,gap+.008,z-.007]],side,'armor');
      shaft('steel',x,axis,side*(z+gap-.126)*.5,r*.63,z-gap+.126);
      if(!far){
        strut('steel',[-.063,.127,side*z],[x-.112,axis-.05,side*z],.029);
        strut('trim',[x-.112,axis-.05,side*z],[x,axis,side*z],.017);
      }
    }
    shaft('steel',x,axis,side*(z-.066),r*.82,.192);
    shaft('recess',x,axis,side*z,r,.053);
    shaft('armor',x,axis,side*(z+.028),r*.806,.023);
    shaft('steel',x,axis,side*(z+.043),r*.49,.022,'z',8);
    if(far)return;
    // Two lips split at the drain. Leave room under the cover for the
    // encoder cable, which runs from its gland back into the servo case.
    const outer=side*(z+.029);
    for(const turn of [0,Math.PI]){
      const lip=new T.LatheGeometry([
        new T.Vector2(.83*r,-.009),new T.Vector2(r,-.009),
        new T.Vector2(r,.004),new T.Vector2(.941*r,.016),
        new T.Vector2(.836*r,.016),new T.Vector2(.83*r,-.009),
      ],16,turn+.124,Math.PI-.248).rotateX(side*Math.PI/2);
      piece(lip,'steel',x,axis,outer);
    }
    shaft('trim',x,axis,side*(z+.057),r*.275,.011,'z',6);
    shaft('recess',x,axis,side*(z+.063),r*.16,.004,'z',6);
    shaft('steel',x-r*.932,axis-r*.657,outer,r*.224,.024,'z',10);
    shaft('trim',x-r*.932,axis-r*.657,side*(z+.044),r*.127,.018,'z',6);
    hose([[x-r*.932,axis-r*.657,side*(z+.044)],
      [x-r*.974,axis-r*.438,side*(z+.056)],
      [x-r*.781,axis-r*.208,side*(z+.059)],
      [x-r*.446,axis-r*.117,side*(z+.041)]],r*.067);
    for(let j=0;j<8;j++){
      const a=Math.PI*j/4;
      shaft('trim',x+Math.cos(a)*r*.654,axis+Math.sin(a)*r*.654,side*(z+.043),r*.068,.012,'z',6);
    }
  }
  const sides=[-1,1];
  if(chassis==='crab' && !paired){
    // A remote weapon head with a fork on the gun side, a sight box
    // beside the breech, and a protected hose loop returning to the swivel.
    for(const s of sides){
      const z=gap+.062;
      skin([[-.235,.108,.174,0,.123],[-.104,.089,.215,0,z+.034],
        [.131,.083,.158,0,z+.015],[.211,.116,.143,.031,z-.041]],s,'steel');
      skin([[-.172,.111,.193,gap-.063,z],[-.019,.106,.322,gap-.011,z+.017],
        [.088,.123,.362,gap,z+.038],[.175,.186,.293,gap+.002,z+.018]],s,'armor');
      drive(s,z+.016,.068);
    }
    const out=gap+.13;
    skin([[-.342,.161,.246,gap-.086,out-.06],[-.254,.114,.313,gap-.069,out+.057],
      [.046,.161,.359,gap+.014,out+.094],[.218,.204,.327,gap+.072,out+.067]],-1,'steel');
    skin([[-.299,.222,.295,gap-.024,out-.028],[-.224,.216,.351,gap+.017,out+.044],
      [.072,.271,.39,gap+.067,out+.077],[.186,.291,.355,gap+.075,out+.061]],-1,'armor');
    optic(.225,.275,-out-.008,.059);
    optic(.214,.269,-out+.081,.027);
    skin([[-.336,.147,.218,gap-.051,out-.031],[-.206,.118,.276,gap-.082,out+.038],
      [-.076,.137,.273,gap-.034,out+.022]],1,'steel');
    shaft('recess',-.259,.206,out-.025,.077,.21,'x');
    shaft('armor',-.285,.206,out-.025,.082,.103,'x');
    shaft('team',-.229,.206,out-.025,.083,.023,'x');
    hose([[-.191,.213,out+.028],[-.121,.269,out+.061],[-.037,.284,out+.041],[.054,.263,out-.021]],.022);
    if(!far){
      shaft('trim',-.371,.206,out-.025,.043,.022,'x',8);
      for(const x of [-.143,-.064,.013]){
        box('steel',x,.323+x*.16,-out-.049,.012,.049,.025).rotation.z=-.34;
      }
      strut('trim',[-.218,.317,-out+.048],[.131,.37,-out+.039],.009);
    }
    return g;
  }
  if(chassis==='aegis' && system!=='yoke'){
    // Sweep the ballistic glass with the trunnions, clear of the radiator.
    for(const s of sides){
      const z=gap+.106
      skin([[-.219,.109,.31,z-.023,z+.018],[-.116,.087,.359,z-.018,z+.019],[.118,.094,.262,z-.037,z+.007],[.212,.107,.147,z-.094,z-.041]],s,'armor')
      skin([[-.173,.161,.307,z+.014,z+.023],[-.118,.155,.337,z+.014,z+.024],[.094,.15,.252,z+.008,z+.013],[.138,.147,.203,z-.01,z-.004]],s,'glass')
      strut('steel',[-.123,.346,s*z],[.139,.233,s*z],.011)
      strut('trim',[-.19,.143,s*z],[-.125,.341,s*z],.009)
      shaft('steel',0,.132,s*(z-.069),.04,.156,'z')
    }
  }
  if(chassis==='carriage'){
    // Two independent open A-frames leave the breech free to sweep down
    // between the arms. A diagonal hydraulic balancer ties into each foot.
    for(const side of sides){
      const z=side*(gap+.03)
      skin([[-.247,.106,.146,0,gap+.032],[-.169,.085,.182,0,gap+.064],
        [.132,.089,.173,0,gap+.063],[.188,.103,.137,0,gap+.043]],side,'steel')
      skin([[-.224,.144,.184,gap,gap+.05],[-.129,.141,.246,gap-.012,gap+.068],
        [.068,axis-.069,axis+.047,gap-.009,gap+.063],[.127,axis-.029,axis+.026,gap,gap+.053]],side,'armor')
      skin([[.054,axis-.089,axis+.026,gap,gap+.047],[.11,.157,axis+.04,gap,gap+.067],
        [.166,.127,.201,gap-.008,gap+.062],[.18,.119,.159,gap,gap+.041]],side,'steel')
      drive(side,gap+.071,.077)
      shaft('steel',-.164,.174,z,.046,.113)
      shaft('trim',-.164,.174,z+side*.06,.027,.018,'z',8)
      strut('trim',[-.11,.154,z],[.099,axis-.032,z],.018)
      strut('steel',[-.11,.154,z],[.006,.154+(axis-.186)*.555,z],.036)
      if(side===1){
        strut('steel',[-.174,.168,z],[-.137,axis+.134,z],.022)
        box('armor',-.124,axis+.158,z,.173,.112,.142)
        optic(-.048,axis+.158,z,.044)
        hose([[-.16,axis+.12,z],[-.227,axis-.046,z],[-.207,.223,z],[-.135,.151,z]],.011)
      }else{
        skin([[-.229,.164,.295,gap+.014,gap+.084],[-.177,.153,.332,gap+.007,gap+.104],
          [-.066,.161,.322,gap+.009,gap+.111],[-.027,.195,.274,gap+.025,gap+.092]],side,'armor')
        box('steel',-.145,.333,z+side*.029,.144,.014,.111)
        hose([[-.16,.339,z],[-.141,axis-.012,z],[-.058,axis+.011,z],[.052,axis,z]],.022)
      }
      if(!far){
        hose([[.082,axis,z+side*.057],[.187,axis-.096,z+side*.071],[.162,.177,z],[.104,.122,z]],.012)
        for(const x of [-.201,-.098,.019,.125])shaft('trim',x,.129,z+side*.035,.009,.018,'z',6)
        strut('trim',[-.21,.147,z+side*.039],[.052,axis-.026,z+side*.037],.009)
        // Damped elevation link with clevis pins at both ends.
        const p=z+side*.078
        strut('steel',[-.192,.165,p],[-.123,.21,p],.026)
        strut('trim',[-.123,.21,p],[.067,axis-.028,p],.011)
        shaft('steel',-.192,.165,p,.032,.083)
        shaft('trim',-.192,.165,p+side*.043,.016,.014,'z',6)
        shaft('steel',.067,axis-.028,p,.025,.074)
        hose([[-.133,.136,z],[-.2,.114,p],[-.217,.153,p],[-.169,.199,p]],.009)
      }
    }
    return g
  }
  if(chassis==='goliath' && kind==='avenger' && !paired){
    // Faceted wedge on a wide race. Both cheek magazines and the
    // articulated feed turn with the gun so the belt cannot wind up.
    ring(.104,.405,.071,'steel');
    ring(.146,.378,.038,'recess');
    for(const s of sides){
      skin([[-.664,.154,.296,0,.249],[-.474,.113,.397,0,.486],[-.184,.107,.428,0,.589],
        [.062,.099,.404,.106,.594],[.378,.13,.341,.153,.41],[.563,.191,.266,.139,.237]],s,'armor');
      skin([[-.58,.109,.262,.216,.352],[-.398,.091,.352,.322,.549],[-.063,.112,.367,.421,.619],
        [.234,.152,.281,.381,.51],[.319,.181,.24,.316,.421]],s,'steel');
      skin([[-.535,.186,.303,.303,.391],[-.356,.134,.389,.38,.582],[-.051,.154,.377,.47,.628],
        [.141,.193,.328,.451,.573]],s,'armor');
      skin([[-.22,.148,.39,.485,.618],[-.175,.151,.388,.488,.627]],s,'team');
      skin([[-.419,.342,.417,.076,.332],[-.171,.36,.459,.117,.349],[.062,.345,.42,.151,.304],
        [.315,.276,.366,.15,.25],[.41,.227,.321,.14,.203]],s,'steel');
      skin([[-.241,.394,.464,.166,.315],[.033,.374,.437,.161,.311],[.261,.319,.395,.171,.253]],s,'armor');
      // Split magazine shoulders. The upper lids hinge at the front of
      // the bustle and rake outwards, exposing a narrow side service bay.
      skin([[-.526,.223,.308,.309,.406],[-.364,.196,.38,.442,.591],[-.253,.203,.352,.492,.647]],s,'steel');
      skin([[-.471,.311,.373,.324,.48],[-.364,.336,.411,.391,.582],[-.254,.328,.398,.431,.613]],s,'armor');
      // The trailing face is the side seen by the player for most of
      // an advance. Two separate return housings wrap around the rear
      // plate with a gap between them for the gun's service umbilical.
      skin([[-.708,.18,.276,.042,.221],[-.648,.137,.332,.029,.278],
        [-.476,.171,.406,.045,.349]],s,'steel');
      skin([[-.701,.26,.30,.034,.221],[-.608,.301,.37,.028,.267],
        [-.506,.348,.42,.041,.304],[-.455,.364,.414,.061,.27]],s,'armor');
      box('recess',-.708,.225,s*.131,.014,.081,.157);
      if(far)continue;
      for(let j=0;j<4;j++)
        box('steel',-.715,.195+j*.019,s*.131,.016,.009,.146).rotation.z=-.36;
      shaft('steel',-.66,.266,s*.274,.036,.065,'z',16);
      shaft('trim',-.66,.266,s*.304,.021,.012,'z',8);
      for(const z of [.07,.196]){
        box('steel',-.599,.372,s*z,.089,.021,.019).rotation.z=.54;
        shaft('trim',-.553,.406,s*z,.009,.01,'y',6);
      }
      strut('steel',[-.68,.31,s*.231],[-.523,.426,s*.298],.013);
      strut('steel',[-.523,.426,s*.298],[-.47,.391,s*.315],.013);
      skin([[-.247,.295,.373,.423,.611],[-.126,.314,.398,.398,.622],[-.087,.31,.377,.427,.608]],s,'steel');
      skin([[-.239,.341,.39,.434,.591],[-.128,.328,.407,.415,.615],[-.094,.309,.39,.428,.602]],s,'armor');
      for(const d of [-1,1]){
        shaft('steel',-.249,.398,s*(.498+.047*d),.017,.059,'z',12);
        shaft('trim',-.249,.398,s*(.501+.047*d),.01,.07,'z',8);
      }
      // Port access hatch. The other shoulder carries the feed roller.
      if(s<0){
        box('recess',-.35,.408,s*.459,.079,.013,.114).rotation.y=-s*.286;
        box('steel',-.35,.417,s*.459,.019,.011,.095).rotation.y=-s*.286;
        for(const z of [.412,.521]){
          shaft('steel',-.334,.408,s*z,.013,.013,'y',10);
          shaft('trim',-.334,.417,s*z,.007,.005,'y',6);
        }
      }
      // Bent handrail around each service opening and a paired latch
      // tied directly to the crown. Keep the roof bearing lane clear.
      for(const x of [-.45,-.165])shaft('steel',x,.405,s*.341,.015,.118,'y',10);
      strut('steel',[-.45,.461,s*.341],[-.165,.461,s*.341],.011);
      shaft('steel',-.309,.436,s*.214,.091,.027,'y');
      shaft('armor',-.309,.454,s*.214,.078,.014,'y');
      for(let i=0;i<7;i++)box('recess',-.567+i*.023,.398+i*.003,s*.204,.013,.009,.204);
      strut('steel',[-.461,.355,s*.34],[-.461,.485,s*.34],.021);
      strut('trim',[-.461,.485,s*.34],[-.461,.77,s*.34],.005);
      for(const x of [-.35,.015])box('steel',x,.277,s*.558,.082,.042,.066);
    }
    // Port trunnion gearbox. The bearing races break the side shield
    // directly on the axis of the receiver. The split front apron bolts
    // to the casting with room for the two optical heads above it.
    skin([[-.157,.16,.364,.529,.62],[-.043,.121,.401,.523,.664],
      [.136,.119,.403,.453,.644],[.264,.145,.344,.361,.541],
      [.448,.172,.299,.268,.401],[.526,.201,.264,.183,.296]],-1,'steel');
    skin([[.175,.139,.341,.473,.607],[.268,.158,.316,.371,.557],
      [.439,.18,.281,.263,.427],[.512,.199,.253,.211,.331]],-1,'armor');
    shaft('steel',.082,axis,-.614,.138,.116,'z',far?10:28);
    shaft('recess',.082,axis,-.675,.112,.021,'z',far?10:24);
    shaft('armor',.082,axis,-.693,.084,.028,'z',far?10:24);
    if(!far){
      shaft('steel',.082,axis,-.709,.048,.018,'z',16);
      shaft('trim',.082,axis,-.724,.027,.012,'z',8);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        shaft('trim',.082+.096*Math.cos(a),axis+.096*Math.sin(a),-.691,.009,.016,'z',6);
      }
      strut('steel',[.212,.24,-.594],[.421,.227,-.455],.014);
      strut('trim',[.395,.227,-.474],[.489,.213,-.386],.009);
      skin([[-.132,.21,.407,.499,.628],[-.059,.219,.422,.491,.656],[-.036,.237,.333,.486,.662]],-1,'armor');
      skin([[.208,.309,.362,.277,.479],[.252,.313,.397,.286,.48],
        [.358,.289,.352,.278,.443],[.411,.273,.29,.262,.391]],-1,'recess');
    }
    optic(.271,.345,-.324,.048);
    optic(.271,.345,-.411,.027);
    // A removable magazine to starboard, with a visible feed curving
    // around the shield. The whole loop slews beneath the dorsal AA gun.
    skin([[-.802,.193,.291,.234,.403],[-.693,.167,.386,.231,.517],
      [-.449,.173,.426,.308,.62],[-.222,.157,.367,.41,.64]],1,'steel');
    skin([[-.816,.218,.312,.268,.389],[-.715,.237,.392,.252,.527],
      [-.486,.248,.448,.336,.638],[-.398,.24,.419,.388,.634]],1,'armor');
    skin([[-.693,.386,.404,.276,.517],[-.63,.394,.42,.301,.548]],1,'team');
    shaft('steel',-.396,.382,.512,.092,.234,'z');
    shaft('recess',-.396,.382,.637,.074,.022,'z');
    shaft('trim',-.396,.382,.653,.048,.017,'z',10);
    // Keep the field outline open at the feed throat, with an external
    // rail stopping the links from rubbing against a raised trunnion.
    skin([[-.388,.284,.342,.581,.649],[-.196,.221,.336,.603,.707],
      [.117,.21,.319,.577,.694],[.308,.189,.299,.431,.577]],1,'steel');
    skin([[-.314,.253,.388,.649,.681],[-.167,.236,.425,.66,.727],
      [.076,.224,.394,.64,.709],[.302,.232,.325,.508,.598]],1,'armor');
    const path=new T.CatmullRomCurve3([
      new T.Vector3(-.449,.413,.509),new T.Vector3(-.29,.446,.531),
      new T.Vector3(-.048,.43,.542),new T.Vector3(.164,.39,.508),
      new T.Vector3(.348,.342,.425),new T.Vector3(.4,.293,.277),
      new T.Vector3(.246,.282,.134)
    ]);
    piece(new T.TubeGeometry(path,far?12:34,.065,far?6:12,false),'recess');
    const links=far?10:32;
    for(let i=0;i<links;i++){
      const t=i/links,p=path.getPointAt(t),d=path.getTangentAt(t);
      // Interlocked steel skins, with only the roller pin and the
      // latch on every fourth link visible outside the flexible chute.
      const yaw=-Math.atan2(d.z,d.x);
      const cover=box('steel',p.x,p.y+.012,p.z,far?.101:.034,.106,.137);
      cover.rotation.y=yaw;
      if(far)continue;
      const lip=box('armor',p.x,p.y+.066,p.z,.012,.012,.116);
      lip.rotation.y=yaw;
      const nx=Math.sin(yaw),nz=Math.cos(yaw);
      shaft('trim',p.x+nx*.072,p.y+.014,p.z+nz*.072,.008,.012,'z',8)
        .rotation.set(Math.PI/2,yaw,0,'YXZ');
      if(i%4===0)box('brass',p.x+nx*.067,p.y+.057,p.z+nz*.067,.013,.018,.012).rotation.y=yaw;
    }
    // The articulated chute wraps around an idler, with a curved
    // outboard keeper and a lift-off dust cover over the return bend.
    shaft('steel',.235,.318,.34,.104,.206,'y',far?10:24);
    shaft('recess',.235,.418,.34,.079,.022,'y',far?10:20);
    shaft('armor',.235,.431,.34,.064,.019,'y',far?10:20);
    skin([[.31,.317,.428,.444,.543],[.425,.275,.392,.334,.505],
      [.491,.238,.366,.264,.401],[.504,.237,.33,.234,.327]],1,'steel');
    skin([[.335,.376,.429,.457,.56],[.425,.344,.399,.366,.512],
      [.485,.309,.371,.307,.411]],1,'armor');
    if(!far){
      shaft('trim',.235,.448,.34,.023,.022,'y',8);
      const keeper=new T.CatmullRomCurve3([
        new T.Vector3(-.304,.478,.628),new T.Vector3(-.046,.452,.644),
        new T.Vector3(.2,.406,.587),new T.Vector3(.389,.344,.521),
        new T.Vector3(.474,.29,.438),new T.Vector3(.498,.263,.317)
      ]);
      piece(new T.TubeGeometry(keeper,24,.018,8,false),'steel');
      for(const u of [.033,.32,.573,.92]){
        const p=keeper.getPointAt(u);
        shaft('steel',p.x,p.y-.05,p.z,.023,.122,'y',8);
        shaft('trim',p.x,p.y+.019,p.z,.014,.015,'y',6);
      }
      // Outer return rollers are visible between the skirt and chute.
      for(const [x,y,z] of [[-.156,.424,.65],[.053,.391,.643],[.258,.362,.55]]){
        shaft('recess',x,y,z,.047,.088,'y',14);
        shaft('steel',x,y+.044,z,.039,.012,'y',12);
        shaft('trim',x,y+.058,z,.013,.019,'y',8);
      }
    }
    return g;
  }
  if(chassis==='scout'){
    // A small unmanned saddle. Thermal and daylight lenses sit *beside*
    // the recoiling receiver, with the feed box balancing them to port.
    ring(.109,.196,.047,'recess')
    ring(.142,.186,.032,'steel')
    ring(.157,.171,.021,'armor')
    const cheek=gap+.077
    for(const s of sides){
      skin([[-.186,.156,.23,gap*.49,cheek-.028],
        [-.123,.126,.26,gap*.64,cheek+.022],[.041,.138,.312,gap-.004,cheek+.019],
        [.114,.174,.301,gap-.004,cheek+.011],[.158,.22,.263,gap+.012,cheek-.001]],s,'steel')
      drive(s,cheek+.017,.065)
      if(!far){
        strut('steel',[-.138,.149,s*(cheek-.004)],[.046,.237,s*(cheek+.025)],.022)
        strut('trim',[-.029,.205,s*(cheek+.014)],[.071,.252,s*(cheek+.034)],.011)
      }
    }
    const z=gap+.104
    skin([[-.223,.252,.341,gap+.011,z+.069],[-.172,.224,.412,gap+.009,z+.074],
      [-.066,.236,.426,gap+.007,z+.075],[.019,.292,.419,gap+.01,z+.058]],1,'armor')
    optic(.006,.354,z-.049,.045)
    optic(.003,.351,z+.027,.028)
    skin([[-.209,.157,.285,gap+.019,z+.083],[-.15,.143,.334,gap+.009,z+.101],
      [-.059,.145,.321,gap+.009,z+.099],[.011,.189,.294,gap+.013,z+.072]],-1,'armor')
    if(!far){
      box('steel',-.114,.321,-z,.134,.014,.191)
      box('team',-.102,.247,-z-.098,.059,.092,.009)
      for(const s of sides){
        hose([[-.097,.202,s*cheek],[-.209,.159,s*z],[-.243,.245,s*z],[-.164,.293,s*z]],.009)
        shaft('steel',-.154,.25,s*(z+.049),.042,.057)
      }
      box('steel',-.088,.313,z+.066,.112,.074,.016)
      for(let i=0;i<5;i++)box('recess',-.126+i*.018,.313,z+.075,.008,.061,.004)
      shaft('steel',-.189,.341,z+.064,.032,.025)
      shaft('trim',-.189,.341,z+.078,.014,.006,'z',6)
    }
    return g
  }
  const back=artillery?-.52:energy?-.475:remote?-.261:launcher?-.242:-.401;
  const edge=gap+(launcher?.09:remote?.095:energy?.156:artillery?.135:giant?.207:.165);
  // Low common slew bed. Keep a well through the centre for the moving breech.
  if(!direct)for(const s of sides){
    const outer=torso?.272:edge;
    skin([[back,.107,.171,0,outer*.63],[-.17,.076,.165,0,outer],[.139,.087,.167,0,outer],[.232,.111,.148,0,outer*.65]],s,'steel');
    if(!far)for(let j=0;j<6;j++){
      const a=(j+.5)*Math.PI/6;
      box('steel',base*.968*Math.cos(a),.089,s*base*.968*Math.sin(a),.021,.034,.036).rotation.y=-a*s;
    }
  }
  // Armour overlaps the exposed traverse race. Segmented jambs leave the
  // actuator teeth visible through narrow gaps above the hull roof.
  if(!remote&&!torso){
    for(const s of sides){
      const r=base;
      skin([[-r*1.19,.041,.106,r*.25,r*.63],[-r*.57,.018,.136,r*.49,r*1.12],[r*.51,.018,.127,r*.51,r*1.119],[r*1.13,.057,.109,r*.18,r*.668]],s,'steel');
      if(!far){
        for(let i=0;i<3;i++){
          const x=(i-1)*r*.34;
          box('armor',x,.074,s*r*1.088,r*.308,.065,.035).rotation.x=-s*.13;
          box('recess',x,.073,s*(r*1.088+.018),r*.176,.015,.006);
        }
      }
    }
  }
  if(auxiliary){
    // A common backbone ties independently traversing secondary guns to the main drive.
    for(const s of sides)skin([[-.404,.169,.299,0,.153],[-.346,.13,.377,0,.218],[-.154,.134,.375,0,.21],[-.087,.165,.269,0,.132]],s,'steel');
    for(let i=0;i<(pairedRoof?1:Math.min(3,auxiliary));i++){
      const [x,y,z]=roofPivot(chassis,i,pairedRoof);
      box('steel',x,y-.056,z*.59,.181,.087,.331);
      shaft('recess',x,y-.037,z,.119,.088,'y');
      shaft('trim',x,y+.004,z,.11,.012,'y');
      if(Math.abs(z)>.4){
        const side=Math.sign(z);
        skin([[x-.158,.164,.211,.289,.429],[x-.086,.119,y,.249,.529],[x+.079,.127,y,.266,.546],[x+.171,.181,.218,.284,.416]],side,'armor');
      }
      if(z!==0){
        strut('armor',[x+.049,.152,z*.74],[x+.049,y-.045,z*1.148],.038);
        strut('steel',[x-.068,.152,z*.74],[x-.068,y-.045,z*1.148],.033);
      }
    }
  }
  if(chassis==='goliath' && kind==='skyfortress' && !paired){
    for(const s of sides){
      skin([[-.593,.171,.236,.11,.26],[-.358,.127,.337,.128,.493],
        [-.136,.094,.371,gap,.516],[.16,.122,.345,gap,.389],[.243,.172,.248,gap,.312]],s,'steel');
      skin([[-.57,.214,.329,.238,.324],[-.389,.203,.428,.268,.585],
        [-.17,.192,.406,.291,.547],[.031,.176,.276,.327,.388]],s,'armor');
      // Recessed phased arrays look across both flanks, outside the
      // launch path. Their backplanes tie into the power bus at the rear.
      skin([[-.471,.341,.375,.29,.421],[-.383,.405,.443,.321,.556],
        [-.188,.39,.426,.343,.517],[-.134,.358,.39,.352,.447]],s,'glass');
      drive(s,gap+.171,.084);
      if(far)continue;
      for(const x of [-.36,-.268]){
        strut('steel',[x,.439,.328*s],[x,.434,.542*s],.009);
        shaft('trim',x,.373,.54*s,.016,.025,'z',8);
      }
      hose([[-.513,.322,s*.314],[-.457,.407,s*.251],[-.306,.397,s*.227],[-.217,.304,s*.176]],.017);
    }
    return g;
  }
  if(chassis==='strider'){
    // Stub axles bear against the two *outside* faces of each case.
    // A single cross-pin would enter the through path of the inner tubes.
    const cheek=gap-armSpan+.012;
    for(const s of paired?sides:[-1]){
      const z=s*armSpan;
      skin([[-.19,.106,.153,armSpan-.099,armSpan+.097],
        [.048,.085,.141,armSpan-.137,armSpan+.094],[.201,.077,.122,armSpan-.147,armSpan+.064]],s,'steel');
      for(const d of [-1,1]){
        const side=z+d*cheek;
        strut('steel',[-.145,.08,z+d*.055],[.082,axis,side],.027);
        strut('armor',[.016,.113,z+d*.091],[.082,axis,side],.031);
        shaft('steel',.082,axis,side,.051,.069);
        if(!far){
          shaft('recess',.082,axis,side+d*.037,.042,.012);
          shaft('trim',.082,axis,side+d*.047,.023,.009);
        }
      }
      hose([[-.143,.123,z],[-.179,.197,z],[-.127,.207,z*.696],[.012,.169,z*.676]],.017);
    }
    return g;
  }
  if(chassis==='hunter' && kind==='sniper'){
    for(const s of sides){
      skin([[-.24,.068,.134,.041,.124],[-.051,.073,.235,.077,.166],
        [.096,.071,.243,.083,.151],[.213,.089,.119,.072,.124]],s,'steel');
      drive(s,.144,.047);
      strut('trim',[-.183,.105,s*.114],[.079,axis,s*.114],.012);
    }
    return g;
  }
  if(chassis==='warden' && kind==='twin120'){
    // Low arrow-shaped mantlet wraps both recoil cylinders.
    for(const s of sides){
      skin([[-.55,.153,.287,0,.272],[-.383,.097,.398,0,.358],[-.024,.066,.416,.092,.581],
        [.262,.116,.303,.129,.418],[.506,.182,.222,.133,.219]],s,'armor');
      skin([[-.482,.134,.203,.22,.288],[-.136,.087,.342,.288,.559],[.087,.123,.296,.359,.534],
        [.281,.137,.219,.249,.361]],s,'steel');
      skin([[-.337,.328,.404,.031,.246],[-.108,.349,.447,.078,.314],[.172,.289,.371,.129,.284],
        [.428,.202,.26,.128,.181]],s,'armor');
      // Warden's paired cheek blisters wrap the sight looms, with a
      // clipped leading edge and a visible rear aperture. Both halves
      // remain on the turning ring clear of the gun slides.
      skin([[-.334,.213,.324,.23,.398],[-.202,.196,.386,.315,.516],
        [-.013,.145,.38,.36,.606],[.151,.157,.261,.31,.48]],s,'steel');
      skin([[-.314,.282,.339,.253,.393],[-.21,.31,.398,.277,.511],[-.109,.267,.389,.313,.56]],s,'armor');
      skin([[-.1,.252,.39,.315,.565],[-.019,.252,.399,.32,.598],[.127,.19,.295,.323,.499],[.159,.189,.243,.367,.45]],s,'armor');
      if(!far){
        shaft('steel',-.099,.388,s*.411,.015,.134,'z',10);
        shaft('trim',-.099,.388,s*.411,.009,.157,'z',8);
        for(const z of [.369,.458])box('armor',-.112,.384,s*z,.071,.032,.029);
        skin([[-.297,.299,.36,.159,.291],[-.219,.359,.419,.24,.369],[-.149,.338,.415,.283,.386]],s,'steel');
        // Recessed intake in each outboard fairing.
        box('recess',-.19,.396,s*.392,.088,.012,.088).rotation.y=-s*.315;
        for(let i=0;i<4;i++)box('steel',-.221+i*.019,.407,s*(.383+i*.006),.009,.016,.082).rotation.y=-s*.315;
        shaft('steel',-.039,.401,s*.456,.048,.027,'y',20);
        shaft('recess',-.039,.416,s*.456,.042,.009,'y',20);
        shaft('armor',-.039,.423,s*.456,.034,.009,'y',16);
        box('steel',-.039,.43,s*.456,.048,.009,.013);
        hose([[-.296,.313,s*.285],[-.331,.413,s*.313],[-.276,.425,s*.336],[-.249,.393,s*.363]],.011);
      }
      shaft('steel',-.372,.247,.255*s,.066,.464,'x');
      shaft('trim',-.566,.247,.255*s,.067,.027,'x');
      shaft('recess',-.368,.38,s*.211,.076,.018,'y');
      if(!far)for(let j=0;j<5;j++)box('steel',-.419+j*.023,.394,s*.211,.013,.018,.127);
      strut('steel',[-.272,.343,s*.341],[-.245,.477,s*.346],.009);
      strut('trim',[-.245,.477,s*.346],[-.206,.724,s*.351],.003);
    }
    ring(.415,.149,.049,'steel');
    box('armor',-.026,.484,0,.186,.091,.202);
    optic(.052,.485,-.046,.037);optic(.052,.485,.046,.037);
    return g;
  }
  if(chassis==='warlord' && paired && kind==='cannon'){
    // The two guns share waist traverse. Each saddle bolts directly into
    // its own shoulder, leaving the triangular armored snout unobstructed.
    for(const s of sides){
      skin([[-.301,.069,.153,0,.041],[-.137,.053,.209,0,.113],[.119,.037,.213,0,.131],
        [.343,.008,.161,0,.089],[.493,-.051,.067,0,.024]],s,'armor');
      skin([[-.099,.183,.228,0,.067],[.089,.181,.244,0,.083],[.294,.131,.188,0,.047],
        [.417,.058,.11,0,.011]],s,'steel');
      if(!far)for(let i=0;i<7;i++)box('steel',-.249+i*.021,.177+i*.005,s*.046,.012,.021,.076);
    }
    optic(.346,.076,0,.029);
    for(const s of sides){
      const z=s*armSpan;
      shaft('steel',0,.108,z,.115,.042,'y');
      shaft('recess',0,.134,z,.108,.022,'y');
      shaft('steel',.082,axis,z,.048,.192);
      for(const d of [-1,1]){
        const c=armSpan+d*.084;
        skin([[-.144,.117,.192,c-.026,c+.023],[-.077,.103,.251,c-.027,c+.026],
          [.102,.127,.285,c-.024,c+.029],[.166,.177,.236,c-.019,c+.018]],s,'armor');
        if(!far){
          shaft('steel',.082,axis,s*(c+.028*d),.049,.019);
          shaft('trim',.082,axis,s*(c+.039*d),.021,.009,'z',8);
          strut('steel',[-.154,.136,s*c],[-.056,.186,s*c],.019);
          strut('trim',[-.066,.181,s*c],[.061,.22,s*c],.011);
        }
      }
      hose([[-.239,.165,z],[-.185,.226,z*.88],[-.169,.155,z*.67],[-.036,.13,z*.62]],.014);
    }
    return g;
  }
  if(torso&&['hunter','raider','strider','warlord','titan','mantis'].includes(chassis)){
    // The cockpit and radiator banks stay with the redesigned body. Only
    // the crosshead, feed hoses and trunnions ride the slew ring.
    const light=chassis==='hunter'||chassis==='raider'
    const reach=paired?armSpan:gap
    const r=light?.058:giant?.103:.081
    for(const s of sides){
      shaft('steel',.082,axis,s*reach*.5,r*.79,reach+.051)
      skin([[-.181,.123,.186,.016,.118],[-.073,.116,.229,.017,reach*.87],[.109,.119,.216,.016,reach*.96],[.161,.139,.172,.016,.116]],s,'armor')
      const z=paired?reach-r:reach+.027
      skin([[-.183,.143,.198,z-r*.76,z+r*.22],[-.067,.119,axis+.021,z-r,z+r*.84],[.057,.127,axis+r,z-r,z+r],[.118,.184,axis+r*.67,z-r,z+r*.78]],s,'steel')
      drive(s,z,r)
      if(!far){
        hose([[-.132,.159,s*.093],[-.185,.18,s*z*.85],[-.131,.206,s*(z+r)],[.044,axis-.042,s*(z+r)]],.012)
        strut('trim',[-.108,.168,s*z],[.071,axis-.018,s*z],r*.17)
      }
    }
    if(paired){
      const top=light?.289:.327
      for(const s of sides)
        skin([[-.181,.145,.213,0,.061],[-.11,.147,top,0,.098],[.036,.152,top,0,.102],[.151,.177,top-.056,0,.061]],s,'armor')
      optic(.097,top-.069,0,.031)
    }
    return g
  }
  if(torso){
    // Separate shoulder motors carry the weapons. The pilot capsule, sensor
    // brow and armour collar occupy the space between the arm pivots.
    const shoulders=paired?armSpan:.271;
    const crown=giant?.48:.432;
    for(const s of sides){
      skin([[-.317,.152,.254,0,.136],[-.219,.111,.356,0,.238],[-.012,.089,.394,0,.257],[.164,.129,.323,0,.198],[.252,.176,.258,0,.089]],s,'armor');
      skin([[-.231,.155,.389,.165,.248],[-.109,.152,.435,.166,.299],[.065,.187,.378,.153,.284],[.211,.20,.307,.101,.198]],s,'steel');
      shaft('steel',.082,axis,s*shoulders*.59,.092,shoulders*1.18);
      const z=paired?shoulders+.117:.337;
      skin([[-.197,.198,.358,z-.273,z-.024],[-.126,.197,.431,z-.25,z+.047],[.029,.23,.449,z-.238,z+.079],[.198,.208,.394,z-.214,z+.053],[.268,.233,.312,z-.186,z-.008]],s,'armor');
      skin([[-.113,.396,.434,z-.184,z+.012],[.026,.413,.453,z-.18,z+.04],[.184,.369,.403,z-.16,z+.021]],s,'team');
      drive(s,z+.044,giant?.123:.093);
      hose([[-.19,.19,s*.184],[-.221,.145,s*z],[-.122,.14,s*(z+.026)],[.026,axis-.036,s*z]],.017);
      if(!far){
        for(let i=0;i<4;i++)box('recess',-.117+i*.027,.328,s*(z+.04+i*.005),.014,.087,.029).rotation.z=.19;
        shaft('recess',-.209,.335,s*.196,.037,.172,'y');
        shaft('steel',-.209,.414,s*.196,.041,.027,'y');
      }
      if(paired){
        skin([[-.128,.334,crown-.054,0,.076],[-.048,.339,crown,0,.115],[.102,.345,crown-.009,0,.116],[.173,.367,crown-.038,0,.079]],s,'armor');
        box('recess',.17,crown-.076,s*.047,.041,.064,.093);
        if(!far)for(let i=0;i<4;i++)box('steel',.19,crown-.097+i*.015,s*.041,.015,.007,.081);
        skin([[.066,.187,.271,0,.132],[.224,.149,.281,0,.132],[.294,.201,.253,0,.063]],s,'team');
      }
    }
    if(!paired){
      box('steel',-.147,.382,0,.178,.105,.312);
      optic(-.065,.416,.101,.036);
      optic(-.065,.416,-.101,.036);
    }
    return g;
  }
  const feed=rotary||kind==='flamer'?'drum':energy?'charge':'slide';
  if(fieldMount(chassis,far,gap,axis,feed,{skin,shaft,strut,hose,drive,optic}))return g;
  for(const s of sides){
    const e=edge;
    if(launcher||artillery||remote||rotary){
      // Open elevating fork. A diagonal ram sits outside each inclined web.
      skin([[-.154,.108,.187,gap-.027,e-.014],[.023,.114,axis+.078,gap-.016,e],[.123,.133,axis+.089,gap-.018,e+.024],[.206,.149,axis+.011,gap-.008,e-.004]],s,'armor');
      const z=s*(e+.026);
      strut('trim',[-.21,.132,z],[.061,axis+.008,z],.014);
      strut('steel',[-.21,.132,z],[-.058,axis*.56+.047,z],.026);
      shaft('steel',-.209,.144,s*(e-.017),.039,.11);
      if(artillery){
        skin([[-.55,.136,.261,.04,e-.046],[-.453,.114,.32,.054,e+.031],[-.258,.121,.32,.048,e+.031],[-.177,.13,.228,.059,e-.007]],s,'armor');
        for(let j=0;j<3;j++){
          const z=s*(.102+j*.07);
          shaft('steel',-.357,.327,z,.029,.253,'x');
          shaft('team',-.433,.327,z,.03,.032,'x');
          shaft('trim',-.228,.327,z,.022,.031,'x');
        }
      }
      if(launcher){
        box('recess',-.166,.174,s*(e-.064),.199,.072,.133);
        box('team',-.167,.211,s*(e-.053),.158,.023,.105);
      }
    }else if(category==='disruption'){
      // Vertical accumulator stacks and a high bridge leave the coil tips clear.
      const height=kind==='stormtower'?.526:giant?.501:.388;
      skin([[-.368,.117,.202,.027,e-.048],[-.194,.108,.244,.027,e+.029],[.142,.127,axis+.064,gap-.035,e+.023],[.238,.167,axis+.017,gap-.016,e-.043]],s,'steel');
      for(const x of [-.252,-.116]){
        const z=s*(e-.042),h=height+(x<-.2?0:-.045);
        shaft('recess',x,h*.5+.073,z,.074,h-.146,'y');
        shaft('armor',x,.214,z,.083,.124,'y');
        shaft('team',x,h-.046,z,.075,.076,'y');
        shaft('steel',x,h,z,.075,.028,'y');
        shaft('glass',x,h+.018,z,.044,.016,'y');
        if(!far)for(let i=0;i<4;i++)shaft('trim',x,.28+(h-.356)*i/4,z,.078,.009,'y');
      }
      hose([[-.251,height,s*(e-.03)],[-.218,height+.025,s*(e+.051)],[-.144,.242,s*(e+.08)],[.084,axis,s*(e+.014)]],.02);
    }else if(energy){
      // Laminated capacitor banks run longitudinally beyond the pivot bearings.
      skin([[back,.108,.217,.01,e-.057],[-.285,.111,.342,.031,e+.03],[-.133,.111,axis+.057,gap-.024,e+.016],[.152,.106,axis+.059,gap-.013,e],[.394,.161,.22,gap,e-.057]],s,'steel');
      skin([[-.424,.199,.253,gap-.026,e+.014],[-.315,.257,.379,gap-.049,e+.04],[-.131,.253,.368,gap-.018,e+.024],[.005,.232,.327,gap-.01,e]],s,'armor');
      box('recess',-.248,.254,s*(e+.025),.231,.099,.046);
      box('light',-.248,.265,s*(e+.051),.214,.016,.008);
      if(!far)for(let j=0;j<8;j++)box('steel',-.343+j*.027,.257,s*(e+.058),.012,.111,.015).rotation.z=-.21;
      for(let j=0;j<(giant?3:2);j++){
        const z=s*(gap-.005+j*.053);
        shaft('recess',-.283,.357,z,.029,.245,'x');
        shaft(j===1?'team':'steel',-.263,.36,z,.03,.192,'x');
      }
      hose([[-.41,.217,s*e],[-.412,.12,s*(e+.032)],[-.208,.136,s*(e+.066)],[.054,axis-.036,s*e]],.017);
    }else{
      // Low, swept cheek armour with independent outer applique and an aft bustle.
      const prow=giant?.412:rapid?.228:.328;
      skin([[back,.131,.247,0,e*.79],[-.306,.115,.321,0,e],[-.166,.103,.336,gap-.039,e+.013],[.079,.089,axis+.067,gap-.013,e+.017],[prow,.144,.232,gap,e-.073]],s,'armor');
      skin([[-.298,.166,.257,e-.058,e+.017],[-.132,.134,.313,e-.05,e+.068],[.106,.144,.296,e-.034,e+.034],[prow-.025,.167,.224,e-.094,e-.03]],s,'steel');
      skin([[-.338,.235,.301,e-.169,e-.033],[-.232,.273,.346,e-.157,e-.008],[-.05,.274,.356,e-.146,e+.014],[.075,.289,.342,e-.125,e-.004]],s,'team');
      if(!far){
        box('recess',-.212,.231,s*(e+.047),.123,.093,.029).rotation.y=-s*.245;
        for(let j=0;j<5;j++)box('armor',-.259+j*.023,.231,s*(e+.051+j*.006),.011,.097,.018).rotation.z=-.19;
        box('steel',-.15,.344,s*(e-.092),.116,.028,.081);
      }
    }
    drive(s,e+.025,giant?.106:remote?.063:.082);
    if(rapid||rotary||category==='flame'){
      const r=rotary?.123:remote?.072:.092;
      const x=remote?-.117:-.226,z=e+.022;
      if(s<0||rotary||category==='flame'){
        shaft('recess',x,.224,s*(z-.05),r,.157);
        shaft('armor',x,.224,s*(z+.018),r*.943,.063);
        shaft('steel',x,.224,s*(z+.054),r*.68,.017);
        shaft('team',x,.224,s*(z+.066),r*.34,.014);
        hose([[x,.209,s*(z+.027)],[x-.086,.228,s*(z+.076)],[x-.107,.117,s*(z-.069)],[x+.06,.117,s*(z-.104)]],.014);
      }
    }
  }
  if(!auxiliary&&category!=='disruption'){
    const x=remote?-.112:launcher?-.149:artillery?-.303:-.189;
    const y=remote?.237:launcher?.211:artillery?.342:.35;
    const z=launcher?edge-.059:remote?edge-.018:edge-.097;
    box('steel',x,y,z,.153,.101,.109);
    box('armor',x-.011,y+.045,z,.143,.033,.139);
    optic(x+.058,y,z,.044);
    if(!far){
      optic(x+.046,y+.018,z+.061,.022);
      shaft('rubber',x-.044,y+.073,z,.016,.049,'y');
      shaft('steel',x-.044,y+.132,z,.004,.103,'y',6);
    }
  }
  return g;
}
