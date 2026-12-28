// Hull-local subassemblies. Model one side in station coordinates then mirror
// about the keel. The y datum follows the suspension, or the moving torso.
import { geoDetail, type V3 } from '../geo.ts';
import type { MatLike } from '../materials.ts';
import type { ChassisCtx } from './registry.ts';
import { beam, both } from './shapes.ts';
import { frame, piston } from './hs-kit.ts';
import { grille } from './hs-kit-vehicles.ts';
import { weldedPlate, radiator, sight } from './vehicle-fittings.ts';

type Rig = Pick<ChassisCtx, 'b' | 'kit'>;
function flank({b,kit}: Rig, y:number, k:number, s:number) {
  const p = (x:number,h:number,z:number): V3 => [x*k,y+h*k,z*k*s];
  const fine = geoDetail() >= .8;
  return {
    p, fine,
    skin: (m:MatLike, sections:Parameters<typeof weldedPlate>[4]) =>
      weldedPlate(b,m,[0,y,0],[k,k,k*s],sections),
    rail: (a:V3,d:V3,w:number,h:number,m=kit.mech) => beam(b,m,p(...a),p(...d),w*k,h*k),
    ram: (a:V3,d:V3,r:number) => piston(b,kit,p(...a),p(...d),r*k,.61,fine),
    vent: (at:V3,l:number,w:number,pitch=0) =>
      grille(b,kit,frame(p(...at),[pitch,1,0]),l*k,w*k,.09*w*k,fine?6:0),
    axle(at:V3,r:number,len:number) {
      const axis = s>0?'z':'-z';
      const [x,h,z] = at;
      b.cylb(kit.mech,r*k,len*k,.09*r*k,p(...at),axis,16);
      b.cylb(kit.joint,.81*r*k,.14*r*k,.04*r*k,p(x,h,z+len-.02*r),axis,16);
      if(fine) b.cylb(kit.steel,.39*r*k,.12*r*k,.025*r*k,p(x,h,z+len+.09*r),axis,8);
    },
  };
}

// Long-travel wheel pods stand proud of the tub. Leave the step open
// between the two arches, with a tubular slider protecting the sill.
export function scoutCage(c:ChassisCtx,y:number) {
  const {b,kit} = c;
  both(s=>{
    const {skin,rail,vent,p} = flank(c,y,c.L,s);
    skin(kit.armor, [[-.61,.154,.21,.038,.39],[-.49,.17,.322,.104,.4],
      [-.33,.208,.345,.126,.39],[-.21,.175,.302,.107,.368],[-.115,.082,.16,.059,.318]]);
    skin(kit.shell, [[.108,.114,.203,.049,.324],[.215,.183,.261,.084,.383],
      [.35,.197,.266,.128,.396],[.487,.124,.234,.106,.39],[.59,.084,.154,.053,.352]]);
    rail([-.34,.083,.45],[.34,.083,.45],.032,.034,kit.joint);
    rail([.45,.09,.38],[.634,.118,.064],.06,.065);
    rail([-.536,.203,.31],[-.394,.359,.27],.028,.031);
    rail([-.394,.359,.27],[-.13,.277,.237],.029,.029);
    vent([-.368,.34,.396],.152,.127,-.11);
    sight(b,kit,p(.5,.134,.363),.094*c.L,kit.armor2);
  });
}

// Shell cassettes carried between the wheel and the trail. The forked
// front outriggers brace the axle without closing off the loading aisle.
export function carriageStays(c:ChassisCtx,y:number,k:number) {
  const {b,kit}=c;
  both(s=>{
    const {skin,p,rail,axle,ram,vent}=flank(c,y,k,s);
    rail([0,0,.49],[.84,-.116,.86],.112,.127);
    ram([.02,.075,.31],[.76,-.057,.782],.042);
    skin(kit.armor,[[.114,.017,.134,.092,.554],[.322,-.034,.138,.102,.635],
      [.707,-.143,.05,.074,.785],[.846,-.124,-.056,.061,.842]]);
    axle([.844,-.112,.73],.092,.22);
    skin(kit.armor2,[[.757,-.206,-.15,.092,.855],[.838,-.209,-.115,.142,.855],
      [1.032,-.209,-.174,.123,.866]]);
    skin(kit.armor,[[-.84,-.074,.151,.092,.528],[-.71,-.123,.238,.157,.504],
      [-.406,-.084,.238,.159,.449],[-.244,.012,.124,.101,.383]]);
    vent([-.545,.235,.476],.224,.186);
    for(let i=-1;i<=1;i++) {
      b.cylb(kit.joint,.046*k,.15*k,.007*k,p(-.758,.074,.526+i*.102),'-x',12);
      b.cylb(kit.steel,.033*k,.014*k,.004*k,p(-.901,.074,.526+i*.102),'-x',12);
    }
  });
}

export function raiderYoke(c:Rig,u:number) {
  const {b,kit}=c;
  both(s=>{
    const {skin,p,rail,axle,vent}=flank(c,0,u,s);
    // Canted pauldrons sit on the outside of the trunnion and turn with it.
    rail([-.146,.16,.261],[-.199,.285,.487],.091,.104);
    axle([-.162,.203,.383],.079,.16);
    skin(kit.armor,[[-.405,.348,.409,.047,.581],[-.304,.284,.454,.102,.544],
      [-.184,.261,.453,.131,.471],[.019,.227,.372,.111,.408],[.175,.189,.25,.055,.39]]);
    skin(kit.shell,[[-.311,.41,.463,.039,.536],[-.211,.413,.478,.084,.49],
      [.01,.342,.389,.054,.416],[.087,.299,.323,.046,.39]]);
    vent([-.193,.466,.487],.123,.078,.217);
    if(s<0) sight(b,kit,p(.072,.333,.382),u*.104);
  });
}

// Recovery machine. The inner jaws curl up around an open central throat.
export function aegisFork(c:ChassisCtx,y:number,u:number) {
  const {kit}=c;
  both(s=>{
    const {skin,axle,ram,rail}=flank(c,y,u,s);
    axle([.702,.045,.536],.145,.355);
    rail([.694,.02,.732],[1.316,-.153,.617],.156,.138);
    ram([.465,.182,.818],[1.18,-.018,.723],.052);
    skin(kit.armor,[[.693,.042,.208,.131,.682],[.876,-.066,.184,.163,.654],
      [1.207,-.187,.054,.125,.604],[1.329,-.152,-.048,.087,.603]]);
    axle([1.266,-.089,.413],.107,.346);
    skin(kit.joint,[[1.209,-.198,-.054,.112,.58],[1.345,-.215,-.043,.109,.551],
      [1.493,-.149,.063,.079,.442],[1.534,.012,.093,.041,.37]]);
    skin(kit.shell,[[1.356,-.133,-.035,.061,.532],[1.456,-.053,.081,.072,.467],
      [1.539,.084,.134,.046,.372]]);
  });
}

export function hunterPack(c:ChassisCtx,y:number,k:number) {
  const {b,kit}=c;
  both(s=>{
    const {skin,rail,ram,vent,p}=flank(c,y,k,s);
    rail([-.28,.16,.213],[-.87,.238,.528],.113,.138);
    ram([-.316,.212,.332],[-1.04,.354,.574],.033);
    skin(kit.armor2,[[-1.225,.239,.392,.064,.658],[-.964,.127,.424,.132,.566],
      [-.693,.092,.367,.151,.431],[-.253,.141,.24,.073,.276]]);
    skin(kit.armor,[[-1.306,.35,.474,.052,.693],[-1.097,.289,.508,.117,.627],
      [-.886,.281,.456,.152,.539],[-.45,.202,.292,.074,.376]]);
    vent([-.966,.473,.571],.263,.153,.275);
    if(s>0) sight(b,kit,p(-.746,.38,.484),.164*k);
  });
}

// The interceptor's paired intake ducts sweep inward at the tips. The
// dark diagonal tie rods leave open space on either side of the prow.
export function strikerDucts(c:ChassisCtx,y:number) {
  const {kit}=c;
  both(s=>{
    const {skin,rail,ram,vent}=flank(c,y,1,s);
    rail([.412,.012,.193],[1.133,.043,.752],.116,.071);
    ram([.747,.067,.248],[1.214,.094,.68],.029);
    skin(kit.armor2,[[.079,.114,.212,.134,.897],[.429,-.058,.253,.182,.907],
      [.984,-.093,.184,.16,.823],[1.54,-.056,.102,.108,.642],[1.781,.017,.068,.043,.56]]);
    skin(kit.armor,[[.251,.152,.319,.128,.93],[.534,.142,.316,.157,.911],
      [1.124,.043,.208,.136,.788],[1.637,.044,.121,.063,.61]]);
    skin(kit.shell,[[.79,.202,.296,.076,.874],[1.106,.142,.247,.093,.794],
      [1.52,.09,.166,.056,.674],[1.694,.074,.107,.032,.581]]);
    vent([.554,.309,.915],.36,.178,.146);
  });
}

// Bastion has a shield on a pair of transverse pins on each side of
// the central glacis. Keep a deep sight channel below the main guns.
export function bastionShields(c:ChassisCtx,y:number,k:number) {
  const {b,kit}=c;
  both(s=>{
    const {skin,rail,ram,axle,p,vent}=flank(c,y,k,s);
    axle([.663,.218,.506],.134,.443);
    rail([.374,.362,.86],[1.217,.002,.741],.153,.188);
    ram([.377,.526,.936],[1.086,.181,.884],.055);
    skin(kit.armor,[[.502,.207,.583,.113,.738],[.657,.026,.607,.196,.799],
      [.923,-.119,.527,.231,.777],[1.177,-.142,.298,.198,.698],[1.292,-.093,.145,.123,.659]]);
    skin(kit.shell,[[.776,.477,.601,.127,.797],[.968,.326,.533,.163,.768],
      [1.173,.157,.348,.151,.706],[1.327,.025,.167,.098,.659]]);
    skin(kit.armor2,[[.889,-.126,.046,.154,.778],[1.191,-.201,.061,.225,.686],
      [1.334,-.199,.041,.169,.638],[1.429,-.161,-.086,.124,.63]]);
    vent([.862,.558,.775],.169,.185,.397);
    sight(b,kit,p(1.296,.012,.639),k*.163,kit.armor2);
  });
}

// Separate running shields protect the idlers and leave the driver's
// horizontal field clear between the two inward-curving daylight lenses.
export function wardenBeak(c:ChassisCtx,y:number,k:number) {
  const {kit}=c;
  both(s=>{
    const {skin,rail,axle,vent}=flank(c,y,k,s);
    skin(kit.armor2,[[.248,-.098,.121,.123,.678],[.771,-.162,.16,.265,.797],
      [1.202,-.167,.112,.219,.839],[1.571,-.098,.036,.117,.754],[1.671,-.051,-.022,.071,.698]]);
    skin(kit.armor,[[.155,.081,.147,.084,.692],[.433,.073,.235,.204,.839],
      [.765,-.03,.239,.258,.817],[1.143,-.063,.17,.216,.834],[1.606,-.039,.061,.099,.744]]);
    skin(kit.shell,[[.618,.196,.244,.069,.76],[.858,.129,.249,.126,.773],
      [1.201,.084,.176,.121,.781],[1.537,.037,.096,.066,.725]]);
    rail([.743,.127,.59],[1.521,.011,.654],.043,.064,kit.joint);
    axle([.447,.007,.787],.116,.244);
    vent([.59,.235,.894],.162,.138);
  });
}

export function longarmCab(c:ChassisCtx,y:number,k:number) {
  const {kit,b}=c;
  // Driver to port, generator & barrel transport shoe to starboard.
  const {skin,p,vent,axle}=flank(c,y,k,-1);
  skin(kit.armor,[[.265,.038,.218,.169,.484],[.495,.012,.447,.234,.538],
    [.842,-.121,.479,.252,.581],[1.171,-.081,.323,.227,.547],
    [1.459,-.019,.187,.135,.439]]);
  skin(kit.glass,[[.767,.31,.442,.247,.584],[.891,.297,.461,.254,.579],
    [1.163,.243,.333,.239,.544],[1.218,.227,.273,.194,.518]]);
  skin(kit.shell,[[.417,.317,.431,.162,.529],[.603,.403,.516,.205,.552],
    [.849,.44,.52,.247,.58],[1.042,.397,.444,.218,.563]]);
  vent([.683,.511,.55],.207,.232);
  axle([.594,.201,.732],.084,.115);
  sight(b,kit,p(1.272,.141,.469),k*.176);
  const gen=flank(c,y,k,1);
  gen.skin(kit.armor2,[[.436,.096,.196,.159,.477],[.703,.001,.361,.232,.516],
    [1.092,-.046,.346,.211,.515],[1.537,-.065,.056,.071,.461]]);
  radiator(b,kit,gen.p(.888,.351,.541),.162*k);
  gen.ram([.711,.19,.73],[1.34,.092,.572],.044);
  gen.rail([1.248,.124,.593],[1.312,.324,.181],.088,.084,kit.joint);
  gen.axle([1.317,.303,.078],.077,.177);
}

export function monarchEngines(c:ChassisCtx,y:number,k:number) {
  const {kit,b}=c;
  both(s=>{
    const {p,skin,rail,vent,ram,axle}=flank(c,y,k,s);
    rail([-.814,.477,1.16],[-2.154,.49,1.585],.198,.25);
    ram([-1.057,.752,1.392],[-2.129,.655,1.719],.072);
    axle([-1.367,.514,1.244],.193,.452);
    skin(kit.armor2,[[-2.523,.413,.762,.155,1.628],[-2.166,.254,.974,.283,1.553],
      [-1.779,.338,1.046,.371,1.462],[-1.342,.43,.954,.241,1.376],[-.728,.595,.782,.098,1.281]]);
    skin(kit.armor,[[-2.486,.773,1.049,.139,1.652],[-2.119,.719,1.131,.277,1.558],
      [-1.674,.806,1.127,.309,1.443],[-1.28,.681,1.034,.231,1.413],[-.94,.649,.753,.116,1.437]]);
    skin(kit.shell,[[-2.119,.61,.771,.066,1.808],[-1.79,.551,.896,.113,1.809],
      [-1.311,.549,.853,.105,1.652],[-.785,.562,.672,.038,1.449]]);
    radiator(b,kit,p(-1.847,1.12,1.491),.207*k);
    vent([-2.251,1.095,1.596],.226,.258,-.206);
    for(const dz of [-.101,.101]){
      b.cylb(kit.joint,.115*k,.259*k,.016*k,p(-2.327,.648,1.615+dz),'-x',18);
      b.cylb(kit.mech,.089*k,.019*k,.006*k,p(-2.58,.648,1.615+dz),'-x',18);
    }
  });
}

// The breacher carries outboard flails on sprung arms, clear of the
// central blade. The cutting discs get a serrated rim only up close.
export function juggernautRollers(c:ChassisCtx,y:number,k:number) {
  const {kit,b}=c;
  both(s=>{
    const {rail,skin,axle,ram,p,fine}=flank(c,y,k,s);
    const h=.26-y/k;
    rail([.698,.041,1.623],[1.645,h,1.679],.159,.177);
    ram([.451,.176,1.637],[1.465,h+.119,1.706],.067);
    skin(kit.armor,[[.465,.045,.251,.156,1.668],[.804,-.083,.209,.22,1.651],
      [1.311,h+.029,h+.241,.187,1.655],[1.617,h-.038,h+.122,.086,1.664]]);
    axle([1.635,h,1.241],.149,.823);
    for(let i=0;i<5;i++){
      const z=1.282+.152*i;
      b.cylb(kit.joint,.231*k,.101*k,.014*k,p(1.635,h,z),s>0?'z':'-z',20);
      if(fine) for(let j=0;j<10;j++){
        const a=j*.62832+i*.296;
        const tooth=(r:number):V3=>[1.635+Math.cos(a)*r,h+Math.sin(a)*r,z+.051];
        rail(tooth(.216),tooth(.257),.113,.047,kit.steel);
      }
    }
  });
}

// Split side galleries leave the naval bow clear. Each armoured pontoon
// hangs off two box girders with open space between the cooling trunks.
export function leviathanGalleries(c:ChassisCtx,y:number,k:number) {
  const {kit,b}=c;
  both(s=>{
    const {rail,skin,axle,ram,vent,p}=flank(c,y,k,s);
    for(const x of [-1.224,.563]){
      rail([x,.162,1.219],[x+.442,.082,2.049],.327,.277);
      ram([x-.148,.393,1.399],[x+.114,.298,1.993],.081);
      axle([x+.29,.166,1.775],.214,.406);
    }
    skin(kit.armor2,[[-1.675,.073,.417,.147,1.95],[-1.105,-.163,.568,.314,2.014],
      [.855,-.152,.447,.299,2.066],[1.728,-.093,.331,.238,1.947],[2.533,.142,.291,.082,1.698]]);
    skin(kit.armor,[[-1.923,.301,.649,.135,2.186],[-1.519,.224,.807,.301,2.149],
      [-.734,.115,.763,.322,2.078],[-.386,.243,.546,.243,2.062],[-.079,.272,.339,.124,2.073]]);
    radiator(b,kit,p(-1.142,.778,2.108),.224*k);
    vent([-.584,.661,2.085],.294,.299,.608);
    skin(kit.shell,[[.173,.303,.468,.145,2.06],[.619,.114,.676,.282,2.094],
      [1.387,.111,.709,.321,2.021],[1.891,.198,.593,.247,1.922],[2.473,.229,.387,.134,1.712]]);
    skin(kit.armor,[[1.479,.377,.601,.174,1.921],[1.903,.239,.651,.226,1.874],
      [2.522,.128,.539,.209,1.699],[3.062,.219,.387,.081,1.419]]);
    vent([1.025,.688,2.059],.503,.336,-.043);
    sight(b,kit,p(2.553,.334,1.686),.287*k,kit.armor2);
    rail([.281,.31,2.298],[1.411,.231,2.346],.087,.124,kit.joint);
  });
}
