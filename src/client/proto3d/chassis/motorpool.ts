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
