import { makeShell, type Frame, type Point, type Surface } from './hulls.ts';
import { rotaryTools } from './rotaryTools.ts';
import { slide } from './actuator.ts';
import { collar, turn, type Bench } from './storeMachining.ts';
import type { AirframeTools } from './aviation.ts';

/** The Gunship's fixed feed pod encloses the two spars above the
 * turntable. Recess the tension links in the lower shoulder, leaving
 * room for the independent rotating fork to pass beneath it. */
export function viperPod(t:AirframeTools,far:boolean,x:number,z:number,top:number,seat:number) {
  const {pod,jacket,shaft}=rotaryTools(t,far);
  const {disc,loft}=t;
  const wing=!!z, w=wing?.077:.063, span=wing?.143:.119;
  const y=(u:number)=>seat+(top-seat)*u;
  const at=(u:number,v:number,h:number,width:number):Frame=>[x+u*span,y(v),y(h),width*w,z];
  const frames=[at(-1,.611,.757,.11),at(-.818,.419,.812,.533),at(-.472,.181,.94,.942),
    at(-.097,.075,.977,1),at(.213,.094,.972,.965),at(.56,.211,.928,.817),
    at(.838,.371,.774,.48),at(1,.508,.622,.158)];
  pod('steel',frames,1,.61,far?8:16);
  for(const s of [-1,1]){
    const band=(tag:Surface,lo:number,hi:number,offset:number,rows:Frame[])=>{
      jacket(tag,rows,s>0?lo:-hi,s>0?hi:-lo,1,offset,.61);
    };
    band('armor',1.24,2.51,.005,frames.slice(1,5));
    band('armor',.734,2.14,.006,frames.slice(4));
    if(far)continue;
    band('team',1.229,1.544,.008,frames.slice(5,7));
    // Feed door on the strap under the spar. A pair of cable glands
    // run back to the removable actuator cover below the trailing edge.
    const lug=(dx:number,v:number,h:number,off:number):Frame=>
      [x+dx*span,y(v),y(h),.005,z+s*(w*off+.004)];
    loft('recess',[lug(-.694,.489,.614,.72),lug(-.411,.366,.641,.971),
      lug(-.029,.292,.684,1),lug(.191,.408,.633,.966)],1,.21);
    loft('steel',[lug(-.606,.477,.58,.814),lug(-.382,.421,.584,1.034),
      lug(-.029,.352,.611,1.072),lug(.13,.435,.558,1.03)],1,.19);
    for (const v of [.43,.541])shaft('trim',[x-.421*span,y(v+.044),z+s*w*1.108],
      [x-.018*span,y(v),z+s*w*1.147],.0022,1,8);
    shaft('steel',[x+.343*span,y(.423),z+s*w*.87],[x+.343*span,y(.423),z+s*w*1.077],.015,1,12);
    shaft('trim',[x+.343*span,y(.423),z+s*w*1.075],[x+.343*span,y(.423),z+s*w*1.096],.009,1,8);
  }
  disc('steel',x,seat-.004,z,w*.931,y(.157)-seat,far?10:24);
  if(!far){
    disc('recess',x,seat-.006,z,w*.897,.005,22);
    disc('trim',x,seat-.005,z,w*.873,.004,22);
  }
}

/** Slotted anti-flash sleeve. The flat edges pick up the horizon when
 * the barrel is dark against concrete. Keep the original hot lip and
 * opening visible through the slots and leave the shot marker untouched. */
export function flightSleeve(t:Bench,id:string,gun:string,y:number,z:number,r:number) {
  if(!['drone','gunship','heavyheli','superfortress','strategic'].includes(id))return;
  if(gun!=='autocannon'&&gun!=='ac40'&&gun!=='twinmg')return;
  const tandem=gun==='twinmg', rear=tandem?.859:.815, reach=r*(tandem?1.38:1.597);
  turn(t,'steel',y,z,14,[rear,.967*r],[rear,1.21*r],[rear+.011,reach],
    [rear+.043,reach],[rear+.047,1.33*r],[rear+.047,.977*r]);
  collar(t,'trim',y,z,14,rear+.016,rear+.031,reach*1.03,reach*1.017,reach*.963);
  const ports=tandem?3:4;
  for(let i=0;i<ports;i++){
    t.cover('steel',rear+.035,.956,y,z,reach*.967,(i+.5)*Math.PI*2/ports,3.9/ports,.919);
  }
  collar(t,'armor',y,z,14,.946,.967,reach*.977,r*1.221,r*1.081);
}

/** Ventral cannon suspensions. Work in receiver breadths, with the origin
 * on the elevation pin. Keep the central sweep clear of cheek structure,
 * including the retreat of the breech when the gun looks up. */
export function ventralBearing(id:string, hang:number, height:number, breadth:number, far:boolean) {
  if (!['drone','gunship','heavyheli','strategic','superfortress'].includes(id)) return;
  const {tools,finish}=makeShell(far);
  const {pod,shaft}=rotaryTools(tools,far);
  const {disc,loft,attach}=tools;
  const h=height/breadth, seat=hang*h, y=seat-.018*h;
  const light=id==='drone', swept=id==='strategic', transport=id==='superfortress';
  const n=far?10:20;
  const r=light?.361:swept?.437:.411;
  disc('steel',0,y,0,r,.019*h,n);
  if(!far){
    disc('recess',0,seat-.008*h,0,r*1.038,.009*h,n);
    disc('trim',0,seat-.012*h,0,r*1.018,.004*h,n);
    disc('recess',0,y-.004*h,0,r*.862,.005*h,n);
  }
  // A full axle would cut through the feed. The two stub axles reach
  // into the original side bosses without bridging the barrel centre.
  for(const side of [-1,1]){
    const roller=(tag:Surface,x:number,v:number,z:number,end:number,r:number,sides=12,taper=1)=>
      shaft(tag,[x,v,z],[x,v,end],r,side,far?7:sides,r*taper);
    const pin=light?.099:transport?.158:.128;
    roller('steel',0,0,.134,.398,pin,16,.94);
    const cap=(size:number,z:number)=>{
      roller('recess',0,0,z-.019,z+.016,size,16);
      roller('steel',0,0,z+.015,z+.04,size*.87,12,.89);
      roller('trim',0,0,z+.038,z+.048,size*.42,6);
    };
    const link=(a:Point,b:Point,width:number)=>{
      const p=(u:number):Point=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
      shaft('trim',a,b,width*.58,side,8);
      shaft('steel',p(.02),p(.581),width,side,10,width*.89);
      shaft('trim',p(.51),p(.58),width,side,8);
      roller('steel',a[0],a[1],.33,a[2]+width*.52,width*1.43);
    };
    if(swept){
      // Low chine running back under the bomber's wedge nose. The
      // access panel follows the taper, including a flush trunnion cap.
      const nose=.229+.881*seat;
      const cheek:Frame[]=[[-.471,y*.652,y*.733,.026,.302],[-.307,y*.163,y*.924,.053,.345],
        [-.122,-.096,y*1.012,.064,.361],[.07,-.139,y*1.013,.072,.352],
        [.332*nose,-.091,y*.896,.056,.347],[.738*nose,y*.129,y*.624,.043,.325],
        [nose,y*.282,y*.342,.021,.301]];
      pod('steel',cheek,side,.45,far?6:10);
      loft('armor',[[-.369,y*.644,y*.771,.025,.386],[-.13,.014,y*.937,.052,.414],
        [.134,-.068,y*.913,.064,.409],[.569*nose,-.007,y*.686,.052,.389],
        [.908*nose,y*.256,y*.401,.031,.332]],side,.21);
      if(far)continue;
      // An inclined cold-air slot below the outer inspection panel.
      loft('recess',[[.149,y*.164,y*.407,.017,.465],[.412*nose,y*.176,y*.419,.021,.449],
        [.76*nose,y*.281,y*.347,.012,.393]],side,.19);
      const shutter=makeShell(false);
      shutter.tools.loft('steel',[[.162,y*.176,y*.383,.009,.482],[.437*nose,y*.194,y*.39,.011,.467],
        [.699*nose,y*.284,y*.343,.008,.43]],side,.29);
      attach(slide(shutter.finish(),'vent',-.042,.122*y,side*.008));
      cap(.125,.448);
      // A separate heel plate, a folded rim and a bright inspection
      // pin carry the rake of the airframe down to the pivot.
      loft('steel',[[-.337,.56*y,.733*y,.024,.401],[-.192,.216*y,.887*y,.036,.454],
        [-.121,.258*y,.853*y,.031,.461],[.065,.668*y,.746*y,.016,.467]],side,.234);
      shaft('trim',[-.05,y*.775,.485],[.388*nose,y*.669,.458],.012,side,7);
      shaft('steel',[.135,-.039,.453],[.679*nose,.164*y,.406],.026,side,9,.014);
      roller('recess',-.181,y*.494,.422,.491,.061,12);
      roller('trim',-.181,y*.494,.491,.498,.032,6);
      continue;
    }
    if(id==='gunship'){
      // Viper. A raked inverted A leaves a slot between the traction
      // strut and the aft hydraulic jack. The slide runs in the front leg.
      const foot=.284+.161*y;
      pod('steel',[[-.127,-.037,.094,.054,.331],[.012,-.126,.208,.073,.344],
        [.148,-.048,.689*y,.067,.351],[foot,.621*y,1.054*y,.058,.32],
        [foot+.089,.829*y,y,.029,.293]],side,.56,far?6:10);
      pod('armor',[[-.094,-.068,.093,.026,.394],[.031,-.103,.204,.052,.409],
        [.212,.226*y,.717*y,.05,.397],[foot+.038,.806*y,.97*y,.023,.357]],side,.59,far?6:10);
      shaft('steel',[-.248,y,.311],[-.061,.038,.341],.071,side,far?6:12,.049);
      // The ammunition bend and its outer guard occupy the rear half
      // of each fork. Keep a window open over the hydraulic rod.
      pod('steel',[[-.422,.641*y,.873*y,.039,.27],[-.289,.298*y,.943*y,.088,.316],
        [-.161,.128*y,.992*y,.083,.336],[-.036,.293*y,.951*y,.048,.35],
        [.121,.678*y,.916*y,.027,.343]],side,.49,far?6:12);
      pod('armor',[[-.362,.544*y,.897*y,.023,.34],[-.251,.433*y,.94*y,.058,.379],
        [-.091,.527*y,.931*y,.061,.399],[.132,.802*y,.927*y,.031,.363]],side,.64,far?6:12);
      if(far)continue;
      roller('steel',-.27,y*.71,.411,.461,.101,14,.93);
      roller('recess',-.27,y*.71,.46,.474,.076,12);
      roller('trim',-.27,y*.71,.474,.49,.046,8);
      shaft('trim',[-.149,y*.769,.458],[.099,y*.886,.401],.017,side,8);
      loft('armor',[[-.071,.11*y,.197*y,.022,.442],[.047,.132*y,.508*y,.039,.463],
        [.171,.402*y,.691*y,.034,.439],[.301,.757*y,.84*y,.014,.382]],side,.241);
      cap(.121,.44);
      link([-.239,y*.893,.403],[-.027,.048,.448],.054);
      loft('recess',[[.085,.063,.169,.021,.446],[.175,.225*y,.509*y,.019,.448],
        [.344,.72*y,.78*y,.012,.409]],side,.17);
      const shoe=makeShell(false);
      rotaryTools(shoe.tools,false).shaft('trim',[.16,y*.317,.467],[.279,y*.624,.44],.022,side,8);
      attach(slide(shoe.finish(),'recoil',-.061,-.122*y,side*.009));
      roller('steel',.302,y*.755,.328,.423,.054,10);
      roller('trim',.302,y*.755,.422,.432,.026,6);
      continue;
    }
    if(id==='heavyheli'){
      // Valkyrie. A forked rear casting takes the load out to the two
      // nacelle bearings. The feed drum sits behind a forward bash guard.
      const back=-.358-.214*y;
      pod('steel',[[back,.641*y,.859*y,.032,.295],[-.289,.121*y,y*1.021,.076,.343],
        [-.052,-.129,1.04*y,.081,.346],[.146,-.066,.994*y,.077,.34],
        [.291,.349*y,.949*y,.058,.323],[.426,.692*y,.821*y,.021,.31]],side,.58,far?6:11);
      pod('armor',[[back+.014,.549*y,.82*y,.035,.359],[-.273,.133*y,.982*y,.069,.383],
        [-.097,.074*y,.946*y,.073,.391],[.005,.267*y,.817*y,.048,.415]],side,.72,far?6:13);
      roller('armor',0,0,.309,.435,.165,far?8:18,.919);
      if(far)continue;
      cap(.129,.43);
      link([.273,.727*y,.421],[.086,.035,.426],.057);
      roller('steel',-.217,y*.57,.393,.459,.127,16,.91);
      roller('recess',-.217,y*.57,.453,.466,.097);
      roller('brass',-.217,y*.57,.466,.469,.065);
      const feed=makeShell(false);
      rotaryTools(feed.tools,false).shaft('steel',[-.217,.57*y,.464],[-.217,.57*y,.48],.056,side,9);
      attach(slide(feed.finish(),'feed',0,0,.03*side));
      continue;
    }
    if(light){
      // The scout's split carrier sits inside the duct width. A short
      // telescopic lock braces the wishbone behind the optical head.
      pod('armor',[[-.151,.768*y,1.016*y,.051,.274],[-.079,-.065,1.039*y,.063,.329],
        [.076,-.091,.934*y,.058,.324],[.228,.617*y,.943*y,.039,.29]],side,.52,far?6:10);
      shaft('steel',[.033,.027,.363],[.342,y*.731,.281],.066,side,far?6:10,.053);
      if(far)continue;
      loft('steel',[[-.296,y*.812,y*.953,.036,.312],[-.231,.751*y,y*1.016,.054,.288],
        [-.091,.811*y,y*1.024,.059,.267]],side,.227);
      link([-.261,.892*y,.334],[-.036,.037,.401],.039);
      cap(.088,.392);
      roller('recess',.007,.602*y,.354,.419,.084,10);
      roller('glass',.007,.602*y,.417,.433,.062,12,.88);
      shaft('steel',[.246,.497*y,.328],[.105,.154*y,.395],.023,side,8);
      continue;
    }
    // Superfortress gun deck. A pair of longitudinal recoil cylinders
    // flank the keel saddle and bleed back under the split heat shield.
    const front=.377+.317*y;
    pod('steel',[[-.395,.28*y,.602*y,.038,.299],[-.289,.04*y,.961*y,.052,.349],
      [-.146,-.098,1.025*y,.069,.361],[.078,-.154,1.053*y,.072,.356],
      [.379,-.028,.773*y,.061,.327],[front,.29*y,.533*y,.025,.297]],side,.63,far?6:12);
    pod('armor',[[-.343,.352*y,.573*y,.031,.362],[-.163,.241*y,.929*y,.057,.408],
      [.079,.284*y,.96*y,.052,.41],[.422,.371*y,.707*y,.039,.36]],side,.52,far?6:10);
    if(far)continue;
    cap(.147,.42);
    const damper=makeShell(false);
    for(const v of [.387,.647]){
      shaft('steel',[-.273,y*v,.449],[.057,y*v,.449],.052,side,10);
      shaft('trim',[.019,y*v,.449],[.078,y*v,.449],.057,side,10);
      shaft('steel',[.249,y*v,.412],[.357,y*v,.399],.055,side,10,.048);
      rotaryTools(damper.tools,false).shaft('trim',[-.025,y*v,.449],[.289,y*v,.412],.031,side,8);
    }
    attach(slide(damper.finish(),'recoil',-.047,0,.005*side));
  }
  const result=finish();
  result.scale.setScalar(breadth);
  return result;
}
