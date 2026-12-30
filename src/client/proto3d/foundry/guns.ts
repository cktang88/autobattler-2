import {flightCassette} from './flightCassette.ts';
import {payloadBay} from './payloadBay.ts';
import * as THREE from 'three';

type Surface = 'ion'|'brass'|'armor'|'steel'|'recess'|'trim'|'team'|'glass'|'light'|'heat'|'rubber';
const colors = {ion:0x96c8ff, brass:0xc39045, armor:0x536060, steel:0x353c44, recess:0x0b1014, trim:0xadb4ae,
  team:0xb95625, glass:0x175e6e, light:0x89faff, heat:0xff7422, rubber:0x1c2022};

/** Turret attachment in metres. The recoil node translates along the bore (+X). */
export function buildGun(kind:string, seed:number, far:boolean, chassis='', flank=1, aspect=1): THREE.Group {
  const gun=gunGeometry(kind,seed,far,chassis,flank,aspect);
  // The chin forks take the recoil at the breech. Moving the receiver,
  // slide and all launch points as an assembly keeps a steep dive from
  // driving the counterweight up through the aircraft's yaw ring.
  const lead=chassis==='drone'?.219:chassis==='gunship'?.228:
    chassis==='heavyheli'?.185:
    kind==='aamissile'?0:
    chassis==='interceptor'||chassis==='strikejet'?.226:
    chassis==='stratobomber'&&kind==='cruise'?.2:
    (chassis==='superfortress'||chassis==='strategic')&&/^(ac40|flak|cannon)$/.test(kind)?.191:0;
  if(lead)gun.traverse(part=>{
    if(part instanceof THREE.Mesh||part.name==='muzzle')part.position.x+=lead;
  });
  return gun;
}

function gunGeometry(kind:string, seed:number, far:boolean, chassis:string, flank:number, aspect:number): THREE.Group {
  const gun = new THREE.Group(), recoil = new THREE.Group();
  gun.name = kind;
  recoil.name = 'recoil';
  gun.add(recoil);
  let parent = gun;
  function markMuzzle(x:number,y:number,z:number) {
    const marker=new THREE.Object3D();
    marker.name='muzzle';
    marker.position.set(x,y,z);
    parent.add(marker);
  }
  const mats: Partial<Record<Surface,THREE.MeshStandardMaterial>> = {};
  const mesh = (tag:Surface, geometry:THREE.BufferGeometry, x:number,y:number,z:number) => {
    const mat = mats[tag] ??= new THREE.MeshStandardMaterial({color:colors[tag],
      roughness:tag==='rubber'?.89:.43,metalness:tag==='steel'?.85:.52,
      emissive:tag==='light'||tag==='heat'||tag==='ion'?colors[tag]:0});
    const m = new THREE.Mesh(geometry,mat);
    m.position.set(x,y,z);
    m.name = tag;
    parent.add(m);
    return m;
  };
  const box = (t:Surface,a:number,b:number,y:number,z:number,h:number,w:number) =>
    mesh(t,new THREE.BoxGeometry(b-a,h,w),(a+b)*.5,y,z);
  const sides = [-1,1];
  // Linkage coordinates are in the baked weapon frame. Slaves share the
  // same travel so pins, covers and lamps stay attached during a stroke.
  function feed(part:THREE.Mesh,x:number) {
    part.userData.machine=[4,x,0,0];
    return part;
  }
  function focus(part:THREE.Mesh,x:number,y:number,z:number) {
    part.userData.machine=[5,x,y,z];
    return part;
  }
  // Faceted loft with independent end rake and a narrow machined edge break.
  function plate(t:Surface,a:number,b:number,y:number,z:number,h:number,w:number,
                 taper=1,rake=0,cut=.21) {
    const H=h/2,W=w/2,c=Math.min(h,w)*cut;
    const ring = [[H,W-c],[H-c,W],[-H+c,W],[-H,W-c],[-H,-W+c],[-H+c,-W],[H-c,-W],[H,-W+c]];
    const points:number[]=[], idx:number[]=[];
    const d = Math.min(.004,(b-a)*.18,h*.09,w*.09);
    const f = 1-d/Math.min(H,W);
    const stations=far?[[a,1],[b,taper]]:[[a,f],[a+d,1],[b-d,taper],[b,taper*f]];
    stations.forEach(([x,s],i)=>{
      const k=i*8;
      ring.forEach(([u,v],j)=>{
        points.push(x+rake*u*s,u*s,v*s);
        if (i) {
          const p=k+j,q=k+(j+1)%8;
          idx.push(p-8,q-8,p,q-8,q,p);
        }
      });
    });
    const end=points.length/3-8;
    for(let j=1;j<7;j++)idx.push(0,j+1,j,end,end+j,end+j+1);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.setIndex(idx);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    const pos=flat.getAttribute('position'),uv:number[]=[];
    for(let i=0;i<pos.count;i++) uv.push(pos.getX(i)+pos.getZ(i), pos.getY(i)+pos.getZ(i));
    flat.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    return mesh(t,flat,0,y,z);
  }
  const n = far?8:18;
  function tube(t:Surface,a:number,b:number,y:number,z:number,r:number,front=r,segments=n){
    const geo = new THREE.CylinderGeometry(front,r,b-a,segments,1,false);
    return mesh(t,geo.rotateZ(-Math.PI/2),(a+b)/2,y,z);
  }
  // Rolled, split covers leave a continuous strip of the inner tube
  // exposed. Sweep a folded rim around X, with separate normals along
  // the return lips. All parts merge into the existing slide or spindle.
  function cover(tag:Surface,a:number,b:number,y:number,z:number,r:number,
                 angle:number,sweep:number,taper=1){
    if(far)return;
    const arc=Math.max(4,Math.ceil(sweep*4)),v:number[]=[],idx:number[]=[];
    const fold=Math.min((b-a)*.16,r*.066);
    const path=[[a,r*.85],[a,r-fold],[a+fold,r],[b-fold,r*taper],
      [b,r*taper-fold],[b,r*taper*.85]];
    const emit=(i:number,j:number)=>{
      const theta=angle+(i/arc-.5)*sweep;
      const [x,d]=path[j];
      v.push(x,y+Math.cos(theta)*d,z+Math.sin(theta)*d);
    };
    for(let j=0;j<path.length;j++){
      const start=v.length/3;
      for(let i=0;i<=arc;i++){
        emit(i,j);emit(i,(j+1)%path.length);
        if(!i)continue;
        const k=start+i*2;
        idx.push(k-2,k,k-1,k-1,k,k+1);
      }
    }
    for(const i of [0,arc]){
      const k=v.length/3;
      for(let j=0;j<path.length;j++)emit(i,j);
      for(let j=1;j<path.length-1;j++)
        if(i===0)idx.push(k,k+j,k+j+1);else idx.push(k,k+j+1,k+j);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    mesh(tag,geo,0,0,0);
  }
  // The clamp arms end in split bosses around the bores. A thin tie hoop
  // holds the tips, leaving daylight between the arms on oblique views.
  function spider(x:number,w:number,count:number,pitch:number,r:number){
    if(far){tube('steel',x,x+w,0,0,r);return;}
    tube('steel',x,x+w,0,0,r*.454,r*.451,14);
    const path=[[x,r*.936],[x,r*.97],[x+.004,r],[x+w-.004,r],[x+w,r*.967],[x+w,r*.936],[x,r*.936]];
    mesh('steel',new THREE.LatheGeometry(path.map(([p,q])=>new THREE.Vector2(q,p)),count*4)
      .rotateZ(-Math.PI/2),0,0,0);
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count,sy=Math.sin(a),cz=Math.cos(a);
      box('steel',x+.002,x+w-.002,sy*pitch*.584,cz*pitch*.584,.026,pitch*.66).rotation.x=-a;
      tube('steel',x-.003,x+w+.003,sy*pitch,cz*pitch,r-pitch,r-pitch,12);
      tube('trim',x+w,x+w+.006,sy*pitch,cz*pitch,.034,.032,10);
      tube('trim',x+w-.003,x+w+.004,sy*.047,cz*.047,.007,.007,6);
    }
  }
  // A service line must terminate inside its two fittings, both on the
  // same articulated part. Use a shallow arc with swaged ferrules.
  function loom(tag:Surface,r:number,...points:number[][]){
    if(far)return;
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    mesh(tag,new THREE.TubeGeometry(path,points.length*2,r,7,false),0,0,0);
    for(const t of [.064,.936]){
      const p=path.getPointAt(t);
      const fitting=mesh('steel',new THREE.CylinderGeometry(r*1.53,r*1.53,r*3.8,8),p.x,p.y,p.z);
      fitting.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),path.getTangentAt(t));
    }
  }
  // The access panels stop each side of the top seam. Keeping the two
  // halves separate gives the jacket an undercut in profile and a spine
  // from directly overhead. Retaining clips bridge that seam.
  function sleeve(a:number,b:number,y:number,z:number,r:number,insulated:boolean){
    if(far)return;
    const run=b-a;
    for(const s of sides){
      cover(insulated?'armor':'steel',a,b,y,z,r,s*1.36,2.402,.92);
      const edge=z+s*r*.27;
      tube('steel',a+.005,b-.007,y+r*.92,edge,.009,.006,8);
      if(insulated)for(const t of [.26,.71]){
        const x=a+run*t;
        box('steel',x-.013,x+.013,y,z+s*r*.951,r*.97,.013).rotation.z=-.25;
        tube('trim',x-.005,x+.005,y,z+s*r*1.04,.008,.008,6).rotation.y=Math.PI/2;
      }
    }
    for(const t of [.114,.891]){
      const x=a+run*t;
      box('steel',x-.009,x+.009,y+r*(.983-t*.08),z,.014,r*.961);
      for(const sign of sides)tube('trim',x-.005,x+.005,y+r*(1.079-t*.08),z+sign*r*.33,.006,.006,6).rotation.z=Math.PI/2;
    }
  }
  // Hollow muzzle with a rifling shadow set back from the bright crown.
  function muzzle(a:number,b:number,y:number,z:number,r:number,bore:number){
    gun.userData.boreDiameter = bore * 2;
    if(far) {
      tube('steel',a,b-.001,y,z,r,r,6);
      tube('recess',b-.002,b,y,z,bore,bore,6);
      return;
    }
    const depth=(b-a)*.58;
    tube('steel',a,b-depth,y,z,r);
    tube('recess',b-depth-.001,b-depth+.001,y,z,bore);
    const profile = [new THREE.Vector2(r,-depth), new THREE.Vector2(r,-.004),
      new THREE.Vector2(r*.94,0),new THREE.Vector2(bore*1.06,0),
      new THREE.Vector2(bore,-.004),new THREE.Vector2(bore,-depth)];
    mesh('steel',new THREE.LatheGeometry(profile,n).rotateZ(-Math.PI/2),b,y,z);
  }
  // The trunnion width and usable rack length scale independently. A short
  // shoulder station needs a smaller motor inside its original mounting.
  // Use the same casing for the loaded store, the bore and the fired round.
  function motorRadius(r:number,length:number,slenderness:number) {
    return Math.min(r, length*aspect/(2*slenderness));
  }
  function launchCell(exit:number,y:number,z:number,outer:number,radius:number) {
    // The liner stays open even on distant racks. Eight flat sides at low
    // detail still have clearance between the inside flats and the round.
    const bore=radius*1.13, seat=exit-.046;
    const lip=far?[[seat,outer],[exit,outer],[exit,bore],[seat,bore]]:
      [[seat,outer],[exit-.014,outer],[exit-.012,outer*1.02],[exit-.006,outer*1.02],
       [exit,outer*.94],[exit,bore*1.04],[exit-.004,bore],[seat,bore]];
    const liner=new THREE.LatheGeometry(lip.map(([x,r])=>new THREE.Vector2(r,x)),far?8:16);
    mesh('steel',liner.rotateZ(-Math.PI/2),0,y,z);
    tube('recess',seat-.003,seat+.001,y,z,outer*.96,outer*.96,far?8:16);
    markMuzzle(exit,y,z);
  }
  const id = kind.toLowerCase().replace(/[^a-z0-9]/g,'');
  const v = (Math.imul((seed>>>0)^0x5bd1e995,0x45d9f3b)>>>0);
  const variant = (v>>>7)%3;
  const cells:Record<string,number>={rocketl:2,rockets:4,incendiary:4,mlrs:12,atgm:1,
    guidedrocket:1,aamissile:2,sam:4,swarm:8,cruise:1,missilebattery:16,tactnuke:1};
  const bomb=/bomb|stuncluster/.test(id)&&id!=='firebomb';
  const pod = bomb||!!cells[id]||/miss|rocket|torped|launcher/.test(id);
  const blade = /saw|blade|melee|sword|claw|ram$|axe|drill|hammer|fist|prod|grinder/.test(id);
  const rotor = /mini|gatl|vulcan|rotary|chaingun|ciws|avenger/.test(id);
  const rail=/rail|gauss|coil|massdriver/.test(id);
  const electric=/tesla|storm|stun|emp|arclance|disarm/.test(id);
  const arc = rail||electric||/plasm|laser|beam|iongun|electr|pulse|particle|photon|heatray|leech|prism|voidlance|entropy|sonic|gravity|annihilator/.test(id);
  const flame = /flam|napalm|acid|spray|inferno/.test(id);
  const heavy = /heavy|how|artill|siege|tank|big|large|massive|destroyer|doomsday|barrage/.test(id);
  const small = /mg|machine|rifle|snip|auto|pistol|smg|light|ac20|ac40|twin30|quad20/.test(id);
  const twin = /dual|double|twin|clusterhow|doomsday/.test(id);
  const ballistic=!(pod||blade||rotor||arc||flame);
  const rear=.18+.025*variant;
  // Split the breech into the stationary receiver guides and the block
  // that drops after firing. The action stays on the pitch cradle.
  function breech(x:number){
    if(far)return;
    plate('recess',x-.022,x+.008,0,0,.208,.222,1,0,.13);
    for(const side of sides){
      plate('steel',x-.048,x+.024,-.022,side*.117,.249,.039,1,0,.14);
      box('trim',x-.052,x-.046,-.021,side*.111,.184,.011);
    }
    // The side dogs slide along the two guides after the block drops.
    for(const side of sides){
      const z=side*.142;
      box('recess',x-.052,x+.107,.038,z,.064,.014);
      box('trim',x-.043,x+.101,.038,z+side*.008,.019,.007);
      feed(plate('steel',x-.049,x+.011,.038,z+side*.018,.071,.022,.84,-.23),.087);
      feed(box('trim',x-.043,x-.031,.038,z+side*.031,.036,.006),.087);
    }
    const action=new THREE.Group();
    action.name='action';
    gun.add(action);
    parent=action;
    plate('steel',x-.055,x-.021,.009,0,.188,.179,1,0,.14);
    tube('recess',x-.06,x-.052,.009,0,.069,.069,12);
    tube('trim',x-.065,x-.058,.009,0,.053,.052,12);
    tube('steel',x-.074,x-.062,.009,0,.041,.043,8);
    for(const side of sides){
      box('steel',x-.064,x-.047,-.061,side*.064,.042,.023);
      tube('trim',x-.07,x-.063,.079,side*.068,.008,.008,6);
    }
    parent=gun;
  }
  // A protected direct-view objective on the non-recoiling side of the
  // sight rail. Keep the paired guns' optics on opposite shoulders.
  function sight(x:number,y:number,z:number){
    if(far)return;
    plate('steel',x-.157,x-.038,y-.031,z,.079,.083,.89,-.24);
    tube('steel',x-.149,x-.009,y,z,.036,.041,12);
    tube('recess',x-.012,x+.009,y,z,.043,.044,12);
    tube('glass',x+.009,x+.013,y,z,.033,.032,12);
    tube('trim',x-.081,x-.068,y,z,.042,.042,12);
    plate('armor',x-.122,x+.034,y+.04,z,.026,.099,.759,.17);
    box('steel',x-.11,x-.097,y+.005,z+.038,.06,.014);
  }
  // Ribbed motor over the rear bearing and a linkless transfer drum.
  // The feed elbow and motor stay clear of the spinning barrel cluster.
  function rotorDrive(x:number){
    tube('steel',x-.22,x+.021,.178,0,.058,.05,far?8:14);
    plate('steel',x-.194,x-.119,.145,0,.055,.174);
    tube('recess',x-.025,x+.033,.178,0,.052,.045,10);
    tube('trim',x+.031,x+.045,.178,0,.034,.029,10);
    tube('steel',x-.22,x-.078,.015,flank*.18,.074,.074,far?8:16);
    if(far)return;
    tube('recess',x-.231,x-.219,.015,flank*.18,.057,.057,10);
    tube('trim',x-.234,x-.231,.015,flank*.18,.039,.039,8);
    for(let i=-2;i<=2;i++){
      const a=i*.58;
      box('steel',x-.191,x-.053,.178+.052*Math.cos(a),.052*Math.sin(a),.022,.012).rotation.x=a;
    }
    for(const q of [-.213,-.123,-.072]){
      tube('steel',x+q,x+q+.013,.178,0,.063,.062,12);
    }
    const lead=new THREE.CatmullRomCurve3([new THREE.Vector3(x-.197,.178,.039*flank),
      new THREE.Vector3(x-.153,.174,.142*flank),new THREE.Vector3(x-.143,.096,.197*flank),
      new THREE.Vector3(x-.129,.067,.209*flank)]);
    mesh('rubber',new THREE.TubeGeometry(lead,9,.011,6,false),0,0,0);
  }
  if(chassis==='bastion'&&id==='railgun'){
    // Each ion tube steps down from an arched mantlet to a narrow emitter.
    // The upper fairing is split down its centre line. Shutters cover the
    // outboard banks but leave their return ducts and copper vanes visible.
    plate('steel',-.212,.181,.024,0,.522,.612,.89,-.114,.224);
    plate('recess',-.156,.145,.092,0,.59,.711,.94,-.12,.248);
    plate('armor',-.127,.121,.116,0,.586,.746,.949,-.119,.289);
    plate('steel',.104,.169,.083,0,.538,.586,.933,-.107,.241);
    plate('trim',.156,.172,.081,0,.477,.534,.96,-.137,.241);
    plate('recess',.163,.184,.071,0,.456,.517,.926,-.14,.218);
    for(const s of sides){
      // The inner saddle continues below the conductors to the waist.
      plate('steel',-.17,.127,-.098,s*.254,.248,.174,.738,-.19);
      plate('steel',-.08,.196,-.069,s*.244,.176,.105,.815,-.366);
      if(far)continue;
      cover('armor',-.117,-.061,.032,0,.406,s*.635,.94,.985);
      cover('steel',-.056,.073,.032,0,.397,s*.635,.94,.953);
      plate('steel',-.129,.082,.409,s*.111,.037,.19,.964,-.367);
      plate('armor',-.113,.084,.431,s*.112,.03,.166,.94,-.087);
      tube('steel',-.063,.046,.45,s*.129,.011,.01,8);
      for(const x of [-.073,.032]){
        plate('steel',x,x+.021,.449,s*.129,.027,.057);
        tube('trim',x+.004,x+.017,.465,s*.13,.01,.01,6).rotation.z=Math.PI/2;
      }
      const z=s*.361;
      plate('recess',-.123,.104,.081,z,.267,.049,.96,-.156);
      for(let i=0;i<8;i++){
        const x=-.112+i*.024;
        box('brass',x,x+.012,.062,z*1.075,.204,.017).rotation.z=-.112;
      }
      for(const x of [-.151,.056]){
        plate('armor',x,x+.052,.075,z*1.048,.303,.064,.914,-.155);
        tube('trim',x+.014,x+.031,.048,z*1.144,.019,.019,8).rotation.y=Math.PI/2;
      }
      loom('rubber',.019,[-.191,-.032,s*.251],[-.17,-.117,s*.353],
        [.064,-.143,s*.363],[.163,-.104,s*.258]);
    }
    parent=recoil;
    // Independent floating slide, interrupted shield panels, and a
    // tapered flat-sided rail. The exposed waist separates the masses.
    plate('recess',.074,.545,.01,0,.287,.316,.74,-.064);
    plate('steel',.493,.978,0,0,.25,.229,.865,-.036,.168);
    for(const s of sides){
      const z=s*.14;
      plate('armor',.179,.346,.003,z,.243,.112,.902,-.279);
      plate('armor',.354,.473,.007,z*.946,.222,.111,.741,-.196);
      plate('steel',.497,.704,.003,z*.773,.209,.082,.921,-.028);
      plate('armor',.709,.926,.007,z*.706,.18,.076,.795,-.178);
      plate('recess',.752,.974,-.022,s*.129,.11,.027,.956,-.037);
      box('ion',.775,.985,-.024,s*.145,.029,.008);
      if(far)continue;
      // Machined steps below the upper guide and exposed dog-leg lines.
      plate('steel',.169,.404,.109,s*.151,.049,.052,.836,-.294);
      tube('trim',.213,.437,-.105,s*.154,.013,.014,10);
      plate('steel',.331,.37,-.093,s*.156,.068,.066,.81,-.061);
      tube('steel',.419,.512,-.081,s*.125,.025,.019,10);
      plate('steel',.417,.503,.041,s*.128,.124,.089,.629,-.23);
      tube('brass',.38,.574,.067,s*.097,.014,.014,10);
      plate('armor',.541,.648,.117,s*.054,.044,.104,.925,-.146);
      plate('armor',.654,.808,.112,s*.051,.043,.102,.854,-.114);
      plate('armor',.813,.904,.106,s*.046,.039,.095,.876,-.132);
      tube('trim',.556,.834,-.118,s*.069,.009,.008,8);
      for(const x of [.303,.421,.517,.692,.89])
        tube('steel',x,x+.018,.026,s*(x<.47?.186:.143),.012,.012,6).rotation.y=Math.PI/2;
    }
    plate('steel',.165,.535,.165,0,.117,.134,.725,-.235);
    plate('armor',.182,.346,.211,0,.057,.142,.877,-.146);
    plate('armor',.358,.501,.184,0,.059,.116,.748,-.137);
    plate('steel',.514,.706,.141,0,.052,.104,.572,-.127);
    if(!far){
      plate('recess',.202,.302,.238,0,.012,.068,.91);
      for(let i=0;i<5;i++)box('steel',.212+i*.018,.221+i*.018,.247,0,.013,.057);
      box('trim',.532,.649,.164,0,.007,.033);
      // Bastion's terminal bus follows the step in the shield. The
      // ceramic eye under the nose is visible between the tie-downs.
      for(const side of sides){
        loom('steel',.012,[.619,.126,side*.084],[.667,.154,side*.079],
          [.812,.144,side*.069],[.911,.122,side*.065]);
        for(const x of [.694,.835]){
          plate('steel',x,x+.024,.14,side*.071,.047,.071,.772,-.221);
          tube('trim',x+.005,x+.021,.164,side*.071,.011,.01,8).rotation.z=Math.PI/2;
        }
        plate('steel',.823,.914,.061,side*.141,.081,.034,.869,-.373);
        tube('ion',.892,.925,.076,side*.148,.016,.012,10);
      }
    }
    // Rectangular ion aperture surrounded by a rolled lip and two
    // separate cheeks. No solid barrel plug at the tip.
    plate('steel',.913,.978,0,0,.286,.241,.985,0,.19);
    plate('trim',.967,.98,0,0,.264,.211,.985,0,.196);
    plate('recess',.978,.986,0,0,.246,.183,.973,0,.185);
    for(const s of sides){
      plate('steel',.957,.997,.003,s*.084,.209,.049,.855,.016);
      plate('armor',.922,.991,s*.132,0,.024,.171,.869,-.061);
    }
    plate('glass',.983,.988,0,0,.201,.083);
    plate('ion',.987,.991,0,0,.167,.039);
    markMuzzle(1,0,0);
    return gun;
  }
  // Warlord's upper and lower jackets ride a common shoulder slide.
  if (chassis==='warlord' && id==='cannon') {
    breech(-.348);
    sight(.008,.204,flank*.107);
    plate('steel',-.29,.164,0,0,.281,.272,.92,-.12);
    plate('armor',-.276,-.114,.009,0,.331,.323,.97,.14);
    plate('steel',-.338,-.274,0,0,.224,.246,1.18,.08);
    plate('recess',-.348,-.335,0,0,.182,.213);
    for(const x of [-.293,-.096,.086]){
      plate('steel',x,x+.024,0,0,.342,.336,.985);
      if(!far)for(const s of sides){
        plate('trim',x+.003,x+.019,.173,s*.095,.009,.041);
        tube('steel',x+.005,x+.017,.046,s*.177,.016,.016,6).rotation.y=Math.PI/2;
      }
    }
    plate('armor',-.109,.115,.016,0,.306,.284,.87,-.21);
    plate('steel',-.201,.003,.167,0,.054,.126,.78,-.17);
    for(const s of sides){
      const z=s*.148;
      tube('steel',-.16,.346,-.087,z,.044,.033);
      tube('rubber',.316,.35,-.087,z,.037);
      parent=recoil;
      tube('trim',.221,.47,-.087,z,.02);
      tube('steel',.437,.473,-.087,z,.031);
      parent=gun;
      plate('armor',-.149,.05,.029,z,.168,.055,.86,-.26);
      plate('steel',.086,.311,.061,z*.68,.109,.067,.75,-.21);
      if(!far){
        for(let j=0;j<5;j++){
          const x=-.257+j*.024;
          box('recess',x,x+.013,.175,s*.086,.008,.08);
        }
        for(const x of [-.12,.017])
          tube('trim',x-.006,x+.006,.025,z*1.18,.014,.014,6).rotation.y=Math.PI/2;
        tube('steel',-.233,.094,-.144,s*.091,.019);
      }
    }
    parent=recoil;
    tube('steel',.1,.957,0,0,.074,.047);
    muzzle(.882,1,0,0,.064,.043);
    for(const s of sides){
      // Separate end blocks form the rectangular blast aperture.
      const y=s*.083;
      plate('steel',.109,.958,y,0,.077,.178,.75,.07*s);
      plate('armor',.202,.619,s*.118,0,.052,.193,.79,-.19*s);
      plate('steel',.626,.903,s*.112,0,.037,.141,.73,.08*s);
      plate('armor',.871,.995,y*1.24,0,.086,.223,.91,-.06*s);
      // Pierced brake. Three narrow webs join the cap to the barrel,
      // leaving two real side ports and an open front for the projectile.
      for(const x of [.869,.915,.972])
        plate('steel',x,x+(x===.972?.028:.016),0,s*.094,.19,.046,.95);
      if(!far){
        plate('trim',.988,1,s*.111,0,.064,.22,.98);
        for(const x of [.877,.924,.982])
          tube('trim',x-.004,x+.004,.019,s*.118,.012,.012,6).rotation.y=Math.PI/2;
      }
      plate('steel',.175,.489,-.085,s*.121,.064,.075,.76,.12);
      const z=s*.098;
      plate('recess',.198,.882,0,z*.8,.092,.024,.59);
      tube('trim',.286,.905,.039,z,.009);
      plate('armor',.5,.89,.006,z,.095,.041,.69,-.23);
      if(far)continue;
      // Return conduit under a removable two-piece armoured rail.
      loom('steel',.013,[.155,.032,z*1.447],[.212,.073,z*1.215],
        [.397,.073,z*1.161],[.482,.063,z],[.547,.056,z*.92]);
      for(const [x,end] of [[.189,.352],[.364,.519]]){
        plate('steel',x,end,s*.148,0,.029,.109,.911,-s*.29);
        plate('armor',x+.008,end-.011,s*.159,0,.017,.089,.91,-s*.31);
        for(const v of sides)box('steel',x+.027,end-.032,s*.169,v*.034,.008,.011);
      }
      tube('steel',.576,.797,.042,z*.99,.013,.011,8);
      for(const x of [.253,.443,.625,.85]){
        plate('steel',x,x+.017,.002,z,.177,.031,.98,-.04);
        for(const v of sides)tube('trim',x+.006,x+.012,v*.061,z*1.17,.008,.008,6).rotation.y=Math.PI/2;
      }
      for(let j=0;j<7;j++){
        const x=.27+.046*j;
        box('recess',x,x+.024,s*(.144-.0009*j),0,.007,.092);
      }
      for(const x of [.915,.973])plate('trim',x,x+.008,y,z,.056,.009);
      // Deep relief down the top of the brake and the two forward
      // temperature pickups on the sliding jacket.
      plate('steel',.882,.971,s*.147,0,.019,.159,.941,-.079*s);
      box('recess',.897,.956,s*.157,0,.007,.119);
      for(const v of sides){
        tube('trim',.722,.859,s*.127,v*.054,.009,.008,8);
        for(const x of [.698,.841])plate('steel',x,x+.03,s*.123,v*.051,.048,.035,.861);
        tube('steel',.663,.712,s*.13,v*.052,.017,.016,10);
      }
    }
    markMuzzle(1,0,0);
    return gun;
  }
  if(chassis==='goliath' && id==='avenger'){
    // The perforated guide rails stay fixed to the trunnion. Only the
    // cluster inside the recuperator turns, including all seven exits.
    plate('steel',-.215,.227,0,0,.299,.357,.78,-.15);
    plate('armor',-.182,.107,.048,0,.242,.398,.83,-.22);
    tube('recess',.138,.273,0,0,.155,.147);
    tube('steel',.197,.242,0,0,.163,.156);
    for(const side of sides){
      const y=side*.139;
      plate('steel',.211,.529,y*1.073,0,.042,.151,.78,side*.23);
      plate('armor',.112,.29,y,0,.074,.185,.61,side*.13);
      if(!far){
        cover('armor',.231,.363,0,0,.196,side<0?Math.PI:0,1.87,.91);
        cover('steel',.365,.443,0,0,.177,side<0?Math.PI:0,1.14,.983);
        tube('trim',.214,.523,.113,side*.146,.011,.011,10);
        plate('armor',.442,.522,.113,side*.14,.057,.048,.76,-.24);
        plate('steel',.284,.336,.117,side*.142,.063,.049,.97,-.13);
        for(let j=0;j<5;j++){
          const x=.249+j*.021;
          box('recess',x,x+.011,side*(.19-j*.0026),0,.011,.089);
        }
        // Protected motor cable routed outside the rotary cage.
        cover('steel',.029,.197,0,0,.211,side*1.111,1.037,.878);
        loom('rubber',.014,[-.089,.136,side*.14],[.013,.162,side*.154],
          [.178,.142,side*.151],[.277,.093,side*.134]);
        for(const x of [.039,.147]){
          plate('steel',x,x+.039,.134,side*.147,.081,.053,.816,-.418);
          tube('trim',x+.009,x+.027,.135,side*.176,.013,.011,6).rotation.y=Math.PI/2;
        }
        tube('steel',.253,.476,-.071,side*.143,.024,.018);
        tube('trim',.472,.497,-.071,side*.143,.015,.014,8);
        plate('steel',.247,.281,-.083,side*.133,.09,.057,.91,-.16);
      }
    }
    rotorDrive(.046);
    const spindle=new THREE.Group();
    spindle.name='spin';
    recoil.add(spindle);
    parent=spindle;
    tube('steel',.214,.975,0,0,.035);
    for(const x of [.269,.546,.941])spider(x,.024,7,.086,.125);
    for(let j=0;j<7;j++){
      const a=j*Math.PI*2/7,y=.086*Math.sin(a),z=.086*Math.cos(a);
      tube('steel',.226,.979,y,z,.029,.025,far?6:14);
      if(!far){
        tube('recess',.287,.513,y,z,.032,.031);
        tube('steel',.571,.599,y,z,.032,.028);
        tube('trim',.964,.973,y,z,.032);
      }
      muzzle(.973,1,y,z,.034,.023);
      markMuzzle(1,y,z);
    }
    return gun;
  }
  if(chassis==='strider' && id==='atgm'){
    // Twin sealed cassettes on an open crash cage. Each cassette slides
    // out aft, leaving the sight line and the rear exhausts unobstructed.
    const rounds=new THREE.Group();
    rounds.name='payload';
    rounds.userData.ram=.255;
    recoil.add(rounds);
    plate('steel',-.58,.54,-.115,0,.095,.323,.89,.23);
    plate('recess',-.74,.794,0,0,.236,.424,1,0,.241);
    for(const sign of sides){
      const z=sign*.219;
      if(!far&&sign===flank){
        // Removable side access cover between the two bands.
        plate('steel',-.496,.415,0,sign*.239,.169,.018,.83,-.47);
        plate('armor',-.411,.339,-.013,sign*.249,.112,.011,.75,-.91);
        box('recess',-.186,.231,0,sign*.256,.043,.006);
        tube('trim',-.382,.243,-.074,sign*.256,.008,.008,8)
        for(const x of [-.401,.298])tube('steel',x,x+.055,-.073,sign*.254,.015,.015,8);
      }
      plate('steel',-.704,.711,0,z,.244,.041,.79,-.57);
      plate('armor',-.494,.311,.074,z,.112,.055,.72,-.89);
      plate('armor',.371,.662,.018,z,.192,.043,.51,-.92);
      plate('steel',-.79,.811,sign*.122,0,.032,.407);
      for(const x of [-.603,.437]){
        plate('steel',x,x+.089,0,z,.314,.066);
        if(sign===1)plate('armor',x,x+.089,.143,0,.043,.456);
        if(!far)tube('trim',x+.088,x+.096,.132,z,.009,.009,6);
      }
      for(const d of sides){
        tube('steel',-.768,.822,.144*d,z,.018,.018,far?6:12);
        if(!far)tube('trim',.806,.827,.144*d,z,.019,.019,8);
      }
      plate('armor',-.498,.419,.142,sign*.11,.046,.165,.92);
      if(!far){
        box('recess',-.374,.293,.165,sign*.11,.005,.098);
        // Flush sliding panels with a bevelled grab rail and two roller
        // catches, readable from above without a broad rectangular decal.
        plate('steel',-.338,.263,.17,sign*.11,.016,.076,.85,-.13);
        plate('armor',-.328,.184,.181,sign*.109,.022,.061,.762,-.41);
        tube('trim',-.322,.173,.19,sign*.087,.009,.008,8);
        for(const x of [-.429,.291]){
          plate('steel',x,x+.084,.174,sign*.109,.034,.123,.754,-.31);
          tube('steel',x+.008,x+.069,.196,sign*.111,.019,.017,8).rotation.y=Math.PI/2;
          tube('trim',x+.032,x+.045,.216,sign*.111,.011,.01,8).rotation.z=Math.PI/2;
        }
        plate('team',.541,.679,.141,sign*.134,.018,.086,.78,-.62);
        plate('steel',.747,.815,0,z,.29,.03);
      }
    }
    // The cassette has eight offset cells. A centerline locator would
    // eject through a solid divider between the four inner rounds.
    const radius=motorRadius(.032,1.46,10);
    gun.userData.store={length:1.46,diameter:2*radius,exposed:false};
    for(let i=0;i<8;i++){
      const y=i<4?.051:-.051,z=(i%4-1.5)*.098;
      parent=gun;
      tube('steel',.774,.824,y,z,.047);
      launchCell(.87,y,z,.047,radius);
      if(!far)tube('steel',-.783,-.717,y,z,.042,.046,12);
      if(!far)tube('recess',-.788,-.781,y,z,.034,.034,10);
      parent=rounds;
      tube('steel',.823,.852,y,z,radius,.79*radius);
      tube('glass',.852,.866,y,z,.79*radius,.36*radius);
    }
    return gun;
  }
  if(id==='aamissile'){
    // Two cold-launch canisters. Their heel sits just behind the
    // trunnion so pitching up cannot drive a long breech into the wing.
    // The loaded seekers disappear with the round. Split cowlings,
    // liners and the actuator spine stay on the aircraft.
    const rounds=new THREE.Group()
    rounds.name='payload'
    recoil.add(rounds)
    const exit=.676, radius=motorRadius(.072,exit-.107,10), pitch=.128, bore=radius*1.2
    rounds.userData.ram=.19
    gun.userData.store={length:exit-.107,diameter:2*radius,exposed:false}
    plate('steel',-.114,.217,0,0,.23,.496,.91,-.12)
    plate('armor',-.086,.154,.019,0,.218,.531,.924,-.216)
    plate('recess',-.128,-.099,0,0,.193,.437,.91)
    plate('steel',-.077,.572,.041,0,.106,.077,.58,-.3)
    plate('armor',-.055,.368,.123,0,.082,.201,.74,-.425)
    plate('team',.178,.361,.151,0,.037,.113,.82,-.31)
    if(!far){
      plate('steel',.351,.498,.113,0,.049,.073,.84,-.6)
      plate('glass',.495,.501,.113,0,.034,.052,.91,-.6)
      for(let i=0;i<4;i++)box('recess',-.032+i*.034,-.017+i*.034,.165,0,.005,.118)
    }
    for(const side of sides){
      const z=pitch*side
      parent=gun
      // Recessed quick-disconnect and gas generator behind each sleeve.
      tube('steel',-.146,-.106,0,z,.081,.10)
      tube('recess',-.148,-.145,0,z,.062)
      tube('armor',-.151,-.147,0,z,.045)
      tube('steel',.072,.462,0,z,.106)
      if(!far){
        cover('armor',.12,.458,0,z,.117,.32*side,2.71,.97)
        cover('armor',.104,.412,0,z,.114,Math.PI-.334*side,2.53,.99)
        tube('trim',.19,.427,.008,side*.24,.007)
        plate('steel',.159,.272,.007,side*.244,.05,.023,.818,-.34)
        for(const x of [.109,.362]){
          tube('steel',x,x+.032,0,z,.121)
          box('trim',x+.006,x+.026,.118,z,.013,.045)
        }
        for(const x of [-.044,.076]){
          tube('steel',x-.023,x+.023,.012,.266*side,.045,.045,16).rotation.y=Math.PI/2
          tube('trim',x-.007,x+.007,.012,.291*side,.019,.019,10).rotation.y=Math.PI/2
        }
        plate('armor',.388,.527,-.031,.23*side,.074,.041,.41,-.54)
      }
      // A real annulus instead of a solid capped cylinder across the
      // forward seeker. The liner continues into the shadowed sleeve.
      const lip=[[.421,.103],[.443,.116],[.476,.116],[.49,.109],
        [.598,.106],[.614,.113],[.647,.113],[exit,.1],[exit,bore+.004],
        [exit-.012,bore],[.427,bore],[.421,.103]]
      const lod=[[.42,.11],[exit,.103],[exit,bore],[.42,bore],[.42,.11]]
      const ring=new THREE.LatheGeometry((far?lod:lip).map(([x,r])=>new THREE.Vector2(r,x)),far?9:24)
      mesh('steel',ring.rotateZ(-Math.PI/2),0,0,z)
      tube('recess',.46,.464,0,z,bore)
      markMuzzle(exit,0,z)
      parent=rounds
      tube('steel',.441,.544,0,z,radius)
      tube('armor',.544,.614,0,z,radius,radius*.72)
      const nose=exit-.3*radius
      tube('glass',.614,nose-.007,0,z,radius*.72,radius*.35)
      tube('glass',nose-.007,nose,0,z,radius*.35,radius*.18)
      if(!far)tube('brass',.531,.544,0,z,radius*1.019)
    }
    return gun
  }
  // Exposed stores hang under a slipper with separate fore and aft
  // stations. Everything below the shoes leaves with the payload.
  if(bomb||cells[id]===1){
    const cluster=id.includes('cluster'),heavy=id==='heavybomb'||id==='tactnuke'
    const long=id==='cruise'||id==='tactnuke',guided=!bomb
    const stun=id.includes('stun'),emp=id==='empbomb',nuclear=id==='tactnuke'
    // Keep both contact stations on the cylindrical body, inboard of
    // the nose fairing and ahead of the folding tail.
    const tip=nuclear?.736:long?.618:guided?.752:cluster?.866:emp?.772:heavy?.816:stun?.697:.676
    const tail=long||heavy?.024:guided?.145:cluster?.164:stun?.117:.086
    const r=guided?motorRadius(nuclear?.166:long?.119:.092,1-tail+.163,nuclear?7.7:long?9:10.8):
      cluster?.092:heavy?.166:emp?.15:stun?.105:.121
    const round=new THREE.Group()
    round.name='payload'
    recoil.add(round)
    if(bomb&&/^(deltawing|bomberhull|stratobomber|strategic|superfortress)$/.test(chassis))
      payloadBay({plate,tube,mesh},far,r,tail,cluster)
    plate('steel',-.326,.662,r+.042,0,.091,cluster?.378:.226,.78,-.37)
    const guidedArm=chassis==='strider'&&id==='guidedrocket'
    if(!guidedArm){
      plate('steel',-.297,-.202,r*.52,0,r+.096,.14,.93,-.12)
      plate('steel',-.238,.149,r+.021,0,.052,.152,.79,-.17)
    }
    plate('armor',-.113,.279,r+.068,0,.112,.148,.65,-.77)
    if(!guidedArm)for(const sign of sides){
      const z=sign*(cluster?.144:.068)
      plate('steel',-.213,.603,r+.028,z,.049,.038,.86,-.22)
      if(!far){
        tube('trim',-.171,.564,r+.052,z,.009)
        for(const x of [.409,.562]){
          plate('steel',x,x+.061,r+.01,z,.071,.061,.9,.33)
          tube('trim',x+.015,x+.045,r+.012,z+sign*.028,.011,.011,8).rotation.y=Math.PI/2
        }
      }
    }
    // Stationary ejector mechanism. Leave the lower round independent
    // so releasing a store never removes the sway braces with it.
    const spread=cluster?.149:heavy?.104:.076
    const mountY=r+.091
    // The ejector foot mates to the top of the shoe, above the casing.
    if(bomb)gun.userData.shoeHeight=mountY+.018
    gun.userData.store={length:1-tail+.163,diameter:r*2,exposed:true}
    if(id==='atgm'){
      plate('recess',.217,.612,mountY,0,.045,.151,.9)
      plate('armor',.241,.416,mountY+.021,0,.058,.144,.8,-.39)
      tube('steel',.39,.642,mountY+.016,0,.048,.042)
      tube('glass',.642,.652,mountY+.016,0,.034)
      if(!far)for(const s of sides)tube('trim',.355,.579,mountY+.014,s*.058,.009)
    }else if(guidedArm){
      // Split weather covers carry the rail into the elevation journals.
      // Keep their inner flanges outside the departing round and fins.
      for(const s of sides){
        plate('steel',-.257,.402,.061,s*.112,.141,.076,.78,-.57)
        plate('armor',-.218,.291,.079,s*.134,.117,.068,.69,-.68)
        tube('steel',-.031,.031,0,s*.163,.071,.071,far?8:14).rotation.y=Math.PI/2
        plate('armor',.249,.582,.091,s*.109,.087,.066,.57,-.41)
        if(far)continue
        box('team',.302,.382,.122,s*.116,.019,.051)
        tube('trim',.068,.419,.069,s*.147,.011,.009,8)
        for(const x of [-.173,.181])box('steel',x,x+.027,.111,s*.079,.08,.175)
      }
      plate('armor',.267,.531,.143,0,.074,.147,.76,-.51)
      if(!far){
        box('recess',.289,.486,.179,0,.008,.078)
        for(const x of [.328,.386,.444])box('steel',x,x+.018,.184,0,.009,.084)
      }
    }else if(guided){
      if(chassis==='strikejet'||chassis==='stratobomber'){
        // The aircraft's trunnions grip the ejector rail, never the
        // disposable motor. An open bottom lets the folded fins clear.
        const pin=chassis==='strikejet'?-.226:-.2
        for(const sign of sides){
          plate('steel',pin-.067,pin+.142,.068,sign*.14,.259,.047,.917,-.23)
          plate('armor',pin-.059,pin+.084,.057,sign*.166,.216,.031,.79,-.27)
          tube('steel',pin-.031,pin+.031,0,sign*.173,.074,.069,12).rotation.y=Math.PI/2
        }
      }
      const end=long?.376:.522
      for(const s of sides){
        plate('steel',-.191,end,mountY-.012,s*spread,.062,.059,.86,-.42)
        plate('armor',-.168,end-.167,mountY+.015,s*spread,.043,.053,.68,-.22)
        if(!far)tube('steel',end-.19,end+.051,mountY+.008,s*spread,.014)
      }
    }else{
      for(const s of sides)plate('steel',-.201,.514,mountY-.019,s*spread,.045,.056,.93)
      if(cluster){
        // Separate crossheads and outboard trunnions for the twin packs.
        for(const x of [.213,.506]){
          plate('steel',x-.059,x+.062,mountY-.035,0,.056,.426,.94,-.28)
          plate('armor',x-.048,x+.039,mountY-.009,0,.044,.379,.91)
          if(!far)for(const s of sides)tube('steel',x-.034,x+.021,mountY+.007,s*.116,.013)
        }
      }
      if(heavy||id==='empbomb'||id==='stuncluster'){
        plate('steel',-.172,.31,mountY+.011,0,.079,.112,.94)
        plate('armor',-.159,.129,mountY+.046,0,.049,.108,.72,-.47)
        if(!far)for(let j=0;j<5;j++)box('steel',.136+.031*j,.15+.031*j,mountY+.047,0,.024,.083)
      }
    }
    for(const sign of cluster?sides:[0]){
      const z=sign*.115
      // Each ejector bears on its own store. The lower shoe terminates
      // just inside the circular skin at 39 degrees from the vertical.
      parent=gun
      if(!guidedArm||!far)for(const x of [.213,.506])for(const d of sides){
        const u=z+d*.63*r,h=.77*r
        plate('steel',x-.041,x+.048,(r+.045+h)/2,u,r+.053-h,.036,.93,-.17)
        plate('armor',x-.035,x+.038,r+.047,u,.063,.058,.86,-.27)
        if(!far){
          plate('rubber',x-.036,x+.036,h+.005,u,.026,.036).rotation.x=d*.68
          tube('steel',x-.031,x+.029,r+.034,u+d*.022,.016,.016,12).rotation.y=Math.PI/2
          tube('trim',x-.012,x+.01,r+.034,u+d*.051,.009,.009,8).rotation.y=Math.PI/2
        }
      }
      if(nuclear)for(const d of sides){
        plate('steel',-.248,.603,r+.057,d*.129,.094,.083,.72,-.44)
        plate('armor',-.186,.378,r+.102,d*.133,.042,.072,.65,-.47)
        if(!far){
          tube('steel',.351,.594,r+.073,d*.135,.023,.015)
          tube('glass',.594,.605,r+.073,d*.135,.013)
        }
      }
      parent=recoil
      // Dropped stores separate along their full length. Launch tubes and
      // guided rails still use the forward exit as their muzzle origin.
      markMuzzle(bomb?(tail-.163+1)*.5:1,0,z)
      parent=round
      if(guided){
        // Restrained fins stay inside their longitudinal pockets while the
        // store rides under the shoe. Keep the flight model's axial stations.
        const aft=tail-.163, x=(u:number)=>aft+(1-aft)*u
        tube('steel',aft,x(.054),0,z,r*.71,r*.96)
        tube('steel',x(.054),x(.773),0,z,r)
        tube('steel',x(.773),x(.878),0,z,r,r*.84)
        tube('glass',x(.878),x(.962),0,z,r*.84,r*.57)
        tube('glass',x(.962),1,0,z,r*.57,r*.17)
        tube('brass',x(.676),x(.701),0,z,r*1.012)
        if(!far){
          tube('recess',aft-.001,aft+.005,0,z,r*.54)
          for(const u of [.067,.22,.75])tube('trim',x(u),x(u+.007),0,z,r*1.01)
          for(let i=0;i<4;i++){
            const a=i*Math.PI/2+Math.PI/4
            for(const [start,end] of [[.071,.234],[.449,.591]]){
              tube('recess',x(start),x(end),-r*.96*Math.sin(a),z+r*.96*Math.cos(a),r*.103,r*.084,8)
              tube('steel',x(start+.01),x(end-.01),-r*1.018*Math.sin(a),z+r*1.018*Math.cos(a),r*.05,r*.045,8)
            }
          }
        }
        continue
      }
      tube('steel',tail-.163,tail,0,z,r*.63,r)
      tube('armor',tail,tip,0,z,r)
      // A blunt petalled dispenser, ogival penetrator, or stepped
      // seeker changes both the nose profile and the visible shoulder.
      const blunt=cluster||emp
      const shoulder=blunt?.956:heavy?.873:.808
      const rim=blunt?.946:heavy?.831:stun?.712:.74
      const cap=blunt?.68:stun?.365:.202
      tube('armor',tip,shoulder,0,z,r,r*rim)
      tube('steel',shoulder,.984,0,z,r*rim,r*cap)
      tube(stun?'ion':'steel',.984,1,0,z,r*cap,r*cap*.71)
      if(heavy){
        // Armored reinforcing belt and two offset chutes for folded
        // control surfaces. Keep the upper arc clear of the rack.
        tube('steel',tail+.029,tail+.084,0,z,r*1.08,r*1.024)
        for(const d of sides){
          plate('steel',tail+.043,tip-.182,-.019,d*r,.061,.068,.6,-.4)
          plate('armor',tail+.067,tip-.293,-.015,d*(r+.029),.049,.062,.55,-.48)
          if(!far)tube('trim',tail+.099,tip-.336,-.013,d*(r+.056),.008,.004)
        }
      }else if(emp||stun){
        // The flux ring, insulator gaps and field shoes travel with
        // the warhead. Leave daylight around the release pistons.
        tube('steel',tip-.046,tip+.022,0,z,r*1.087)
        for(let i=0;i<(emp?3:2);i++){
          const x=.305+i*.055
          tube('steel',x,x+.029,0,z,r*1.087)
          if(!far)tube('trim',x+.007,x+.014,0,z,r*1.097)
        }
      }
      if(cluster){
        tube('steel',tip+.019,tip+.048,0,z,r*1.055)
        plate('steel',tail+.031,tip-.127,0,z+sign*r,.061,.049,.67,-.21)
        if(!far)for(let i=0;i<3;i++)
          plate('armor',tail+.053+.153*i,tail+.196+.153*i,0,z+sign*(r+.022),.052,.021,.86)
      }
      const band=id==='empbomb'||id.includes('stun')?'ion':'team'
      tube(band,tip-.091,tip-.056,0,z,r*1.018)
      // Raked cruciform tail vanes on free-fall stores.
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+Math.PI/4
        const vane=plate('steel',tail-.132,tail+.045,-r*Math.sin(a),z+r*Math.cos(a),.019,r*.93,.18)
        vane.rotation.x=a
        if(!far){
          tube('steel',tail-.12,tail+.018,-r*.887*Math.sin(a),z+r*.887*Math.cos(a),.013,.009,8)
        }
      }
      if(!far){
        tube('steel',tail-.189,tail-.151,0,z,r*.592,r*.706)
        tube('recess',tail-.191,tail-.187,0,z,r*.479)
        for(const x of [tail+.012,tip-.136])tube('steel',x,x+.014,0,z,r*1.024)
        if(cluster||id==='empbomb')for(let i=0;i<6;i++){
          const a=i*Math.PI/3
          cover('steel',tail+.031,tip-.153,0,z,r*1.038,a,.95)
        }
      }
    }
    return gun
  }
  const wingCassette=(chassis==='heavyheli'||chassis==='gunship')&&(id==='rockets'||id==='swarm');
  // Isolated cradle, rear locking cap and replaceable cheek plates.
  if(!wingCassette){
    plate('rubber',-.304,.235,-.145,0,.07,.28,1,0,.16);
    plate('steel',-.322,.265,0,0,.317,.332,.96);
    plate('recess',-.35,-.313,0,0,.251,.284);
    plate('armor',-.317,-.159,.01,0,.322,.361,1,.12);
    plate('armor',-.149,rear,.013,0,.32,.354,heavy?1:.89,-.12);
    plate('team',-.145,-.106,.013,0,.324,.358,1,-.12);
    if(!pod) {
      plate('steel',-.245,.127,.178,0,.044,.154,.85,-.32);
      plate('armor',-.195,-.005,.203,0,.049,.121,.84,-.45);
      box('glass',-.005,.009,.201,0,.027,.074);
    }
    for(const s of sides){
      const z=s*.177;
      plate('steel',-.099,.18,-.011,z,.158,.041,.81,-.32);
      box('recess',-.062,.119,.004,s*.197,.059,.009);
      box(arc?'light':'trim',-.054,.005,.004,s*.202,.014,.004);
      if(far)continue;
      for(let j=0;j<6;j++){
        const x=-.295+j*.021;
        box('recess',x,x+.011,.022,s*.181,.118,.006).rotation.z=-.23;
      }
      for(const x of [-.071,.128])for(const y of [-.055,.058]){
        const bolt=tube('trim',x-.004,x+.004,y,s*.197,.011,.011,6);
        bolt.rotation.y=Math.PI/2;
      }
      for(let j=0;j<4;j++) {
        const x=.022+j*.022;
        box('rubber',x,x+.012,.193,s*.042,.018,.065);
      }
      tube('steel',-.349,-.318,.076,s*.092,.025,.025,8);
      tube('trim',-.35,-.345,.076,s*.092,.014,.014,6);
      box('trim',-.273,.132,-.15,s*.139,.017,.012);
    }
  }
  // Keep the breech inside the trunnion and expose most of the tube.
  if(ballistic||rotor)for(const child of gun.children){
    if(child===recoil)continue;
    const sx=small?.67:.72;
    child.position.x=(child.position.x+.35)*sx-.35;
    child.scale.x=sx;
  }
  if(pod){
    const rounds=new THREE.Group();
    rounds.name='payload';
    rounds.userData.ram=.255;
    recoil.add(rounds);

    const count=cells[id]??4;
    const rows=count>12?4:count===12?3:count>=4?2:1;
    const cols=count/rows;
    const step=Math.min(.414/cols,.412/rows,.29);
    const r=step*.452;
    const guided=/miss|atgm|guided|sam|cruise|tactnuke|swarm/.test(id);
    const end=guided?.748:.846;
    // Dimensions are in the same model axes as the cell and its liner.
    // The missile fits the bore even on narrow paired installations.
    const radius=motorRadius(r*.706,end+.13,guided?10.5:12.5);
    gun.userData.store={length:end+.13,diameter:2*radius,exposed:false};
    const cy=rows===1?0:.062;
    const h=rows*step+.045,w=cols*step+.044;
    const openRoof=!far&&(id==='mlrs'||id==='swarm'||id==='rocketl');
    const lip=id==='mlrs'?.231:id==='swarm'?.287:.173;
    const striderAA=chassis==='strider'&&id==='sam';
    if(wingCassette){
      flightCassette({mesh,plate,tube,loom},chassis==='heavyheli',far,cy,cols,step,r,end);
    }else if(striderAA){
      // Four independent pressure sleeves on a common elevation frame.
      // The search array on the back already serves this bank, so the
      // sight between the upper tubes only has to follow the target.
      plate('steel',-.427,.583,cy,0,.045,.431,.88,-.58)
      plate('steel',-.337,.194,cy,0,.437,.047,.87,-.42)
      plate('armor',-.364,.308,cy+.192,0,.092,.144,.71,-.66)
      tube('steel',.215,.422,cy+.219,0,.053,.039,far?7:14)
      tube('glass',.421,.439,cy+.219,0,.036,.032,far?7:14)
      for(const s of sides){
        const z=s*step*.5
        plate('steel',-.239,.164,cy,s*.193,.272,.068,.74,-.61)
        plate('armor',-.162,.156,cy+.041,s*.216,.182,.043,.83,-.58)
        tube('steel',-.038,.038,0,s*.226,.072,.072,far?8:14).rotation.y=Math.PI*.5
        for(const d of sides){
          const y=cy+d*step*.5
          tube('steel',-.482,end,y,z,r,r,far?8:16)
          tube('armor',-.357,.421,y,z,r*1.086,r*1.032,far?8:16)
          if(far)continue
          tube('recess',-.486,-.475,y,z,r*.78,r*.78,12)
          for(const x of [-.39,.348,.628])tube('steel',x,x+.045,y,z,r*1.115,r*1.115,14)
          tube('trim',.668,.682,y,z,r*1.02,r*1.068,14)
          tube('steel',-.419,.575,y+d*.08,z+s*.062,.014,.009,8)
        }
        plate('team',.229,.328,cy+.192,z,.045,.143,.93,-.24)
        if(far)continue
        tube('steel',-.381,.256,cy+.164,s*.184,.019,.016,8)
        for(const x of [-.359,.223]){
          box('steel',x,x+.042,cy,z+s*.081,.308,.043)
          tube('trim',x+.01,x+.031,cy+.141,z+s*.102,.018,.018,8).rotation.y=Math.PI*.5
        }
      }
    }else{
      // A thick breech profile identifies battery racks even with all
      // cells empty. The rear exhaust grid stays on the launcher.
      const hood=count>8?.351:guided?.205:count>2?.133:.062;
      for(const sign of sides){
        plate('steel',-.339,.062,cy,sign*w*.399,h*.82,w*.287,.87,-.29);
        plate('armor',-.238,hood,cy+h*.476,sign*w*.357,.095,w*.323,.451,-.381);
        if(far)continue;
        const edge=sign*(w*.5+.012);
        if(id==='incendiary')tube('brass',-.145,.392,cy-.061,edge,.027,.022,12);
        if(guided)sight(.249,cy+.044,edge);
        if(count>8){
          plate('steel',-.266,.239,cy-h*.41,edge,.086,.074,.84,-.324);
          loom('rubber',.011,[-.256,cy-h*.37,edge],[-.129,cy-h*.478,edge*1.17],
            [.196,cy-h*.46,edge*1.16],[.341,cy-h*.282,edge*.91]);
        }
        for(let k=0;k<rows;k++){
          const y=cy+(k-(rows-1)/2)*step;
          tube('steel',-.381,-.272,y,sign*w*.251,step*.335,step*.43,10);
          tube('recess',-.384,-.38,y,sign*w*.251,step*.252,step*.27,10);
        }
      }
      const roof=cy+h/2;
      if(id==='sam'){
        // Seeker sits behind the face, above the sight line of the upper row.
        plate('steel',-.177,.29,roof+.033,0,.089,.176,.719,-.13);
        tube('steel',-.127,.21,roof+.088,0,.093,.076);
        tube('armor',.198,.259,roof+.088,0,.079,.06);
        tube('glass',.259,.282,roof+.088,0,.053,.044);
        if(!far)sight(.217,roof+.07,flank*.126);
      }
      for(const side of sides){
        if(id==='mlrs'||id==='missilebattery'){
          const z=side*(id==='mlrs'?.159:.088);
          const rise=id==='mlrs'?.094:.058;
          plate('steel',-.317,end-.127,roof+.011,z,rise*1.53,.137,.694,-.18);
          plate('armor',-.182,end-.303,roof+rise*.631,z,rise,.104,.725,-.222);
          if(!far)for(const x of [-.16,.112,end-.417]){
            plate('steel',x,x+.042,roof+rise*.847,z,.053,.111,.982);
            tube('trim',x+.012,x+.03,roof+rise*1.145,z,.011,.011,8).rotation.z=Math.PI/2;
          }
        }else if(id==='incendiary'){
          const z=side*.222,y=cy+.071;
          tube('steel',-.283,.478,y,z,.076,.069,far?8:20);
          tube('armor',-.17,.37,y,z,.079,.072);
          tube('steel',.461,.524,y,z,.069,.034);
          if(!far){
            for(const x of [-.195,.326])tube('recess',x,x+.035,y,z,.082);
            loom('brass',.015,[.484,y,z],[.553,y,z*1.059],[.561,cy-.044,z*1.069],[.492,cy-.061,z]);
          }
        }else if(id==='rockets'||id==='swarm'){
          const z=side*(id==='swarm'?.137:.217);
          plate('steel',-.264,.316,roof,z,.146,.129,.491,-.328);
          tube('steel',-.195,.286,roof+.049,z,.044,.032,12);
          if(!far){
            loom('trim',.013,[-.196,roof+.039,z],[-.119,roof+.103,z],[.17,roof+.085,z],[.236,roof+.03,z]);
            for(const x of [-.106,.128])plate('steel',x,x+.03,roof+.078,z,.083,.051);
          }
        }
      }
      // Leave the launch tubes and longitudinal ties exposed between
      // the magazine body and the face plate at inspection distance.
      plate('steel',-.303,openRoof?lip:end-(far?.064:.196),cy,0,h,w,1,0,.104);
      plate('armor',-.26,openRoof?lip-.012:end-.197,cy,0,h+.014,w+.016,1,0,.1);
      if(openRoof){
        // Expose the top row between the breech and the forward tie. The
        // other rows still sit in an armoured trough below the tubes.
        const depth=h-step;
        plate('steel',lip-.048,end-.184,cy-step/2,0,depth,w,.967,0,.098);
        for(const side of sides){
          plate('armor',lip-.029,end-.081,cy-step*.177,side*w*.486,h*.789,.048,.874,-.136);
          tube('steel',lip-.039,end-.092,roof-.031,side*w*.479,.019,.014,10);
          tube('trim',lip-.027,end-.132,roof-.041,side*w*.496,.009,.008,8);
          for(const x of [lip-.044,end-.248])
            plate('steel',x,x+.046,roof-.055,side*w*.465,.111,.059,.86,-.176);
        }
      }
      plate('recess',end-.042,end,cy,0,h-.012,w-.012,1,0,.1);
      for(const x of [-.21,end-.163,end-.082]){
        plate(x<0?'steel':x===end-.163?'team':'armor',x,x+.045,cy,0,h+.024,w+.023,1,0,.1);
      }
      for(const sign of sides){
        const z=sign*(w/2+.013);
        if(!far)for(const s of sides){
          const y=cy+s*h*.398;
          box('steel',end-.253,end-.036,y,z-sign*.025,.026,.024);
          tube('trim',end-.076,end-.028,y,z-sign*.025,.009,.009,6);
        }
        plate('rubber',.057,end-.215,cy,z,h*.52,.022);
        plate('armor',.084,end-.237,cy,z*1.026,h*.41,.022);
        if(openRoof){
          plate('steel',-.154,lip-.031,roof+.011,sign*w*.112,.039,w*.203,.863,-.142);
          plate('armor',-.131,lip-.069,roof+.032,sign*w*.112,.022,w*.177,.806,-.18);
          for(const x of [-.106,lip-.107])tube('trim',x,x+.017,roof+.043,sign*w*.121,.011,.011,8).rotation.z=Math.PI/2;
          continue;
        }
        box('steel',-.128,end-.217,cy+h/2+.015,sign*w*.28,.02,.039);
        if(!far){
          // Separate top-opening service doors and a transverse release
          // bar keep the cassette recognisable from a vertical camera.
          const top=cy+h/2;
          const edge=w*sign;
          plate('steel',-.144,end-.238,top+.016,edge*.123,.022,w*.221,.898);
          plate('armor',-.132,end-.256,top+.031,edge*.123,.019,w*.184,.895,.18);
          tube('steel',-.081,end-.301,top+.043,edge*.202,.009,.009,8);
          for(const x of [-.066,end-.36]){
            box('steel',x,x+.041,top+.046,edge*.145,.018,w*.194);
            tube('trim',x+.013,x+.026,top+.055,edge*.121,.008,.008,6).rotation.z=Math.PI/2;
          }
          for(let j=0;j<9;j++){
            const x=.117+j*(end-.392)/9;
            box('steel',x,x+.018,cy,z*1.026+sign*.012,h*.33,.009).rotation.z=-.27;
          }
          for(const x of [-.139,.065,end-.256]){
            plate('steel',x,x+.059,cy+h/2+.024,sign*w*.28,.026,.062);
            box('trim',x+.019,x+.04,cy+h/2+.039,sign*w*.28,.007,.02);
          }
        }
      }
    }
    for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
      const y=cy+(j-(rows-1)/2)*step,z=(k-(cols-1)/2)*step;
      const nose=end+.036,tip=end+.016;
      parent=gun;
      if(!wingCassette&&openRoof&&j===rows-1){
        tube('steel',lip-.041,end-.033,y,z,r,r,16);
        tube('trim',lip+.037,end-.274,y,z,r*1.035,r*.974,16);
        for(const x of [lip+.014,end-.269])tube('recess',x,x+.028,y,z,r*1.078,r*1.061,16);
      }else if(!wingCassette&&!striderAA&&!far)tube('steel',end-.204,end-.033,y,z,r,r,10);
      launchCell(end+.044,y,z,r,radius);
      parent=rounds;
      tube('armor',end-.004,tip,y,z,radius,radius,far?6:16);
      tube(id==='incendiary'?'brass':'steel',tip,nose,y,z,radius,radius*(guided?.19:.08),far?6:16);
      if(!far)tube(guided?'glass':'trim',nose-.009,nose,y,z,radius*(guided?.35:.43),radius*.13,12);
    }
  }else if(blade){
    // A replaceable output socket transmits torque through two external
    // ribs rather than a solid rectangular cuff.
    plate('steel',.164,.325,0,0,.313,.337,.719,-.15);
    tube('recess',.214,.337,0,0,.164,.148);
    tube('team',.263,.281,0,0,.166,.161);
    for(const sign of sides){
      const impact=/hammer|ram|fist/.test(id);
      plate('armor',-.008,.273,.026,sign*.171,.227,.072,.61,-.368);
      cover('steel',.184,.313,0,0,.181,sign*1.366,1.579,.916);
      if(!far){
        tube('steel',.043,.13,.032,sign*.19,.08,.069,16).rotation.y=Math.PI/2;
        tube('trim',.07,.097,.032,sign*.232,.046,.046,8).rotation.y=Math.PI/2;
        loom('rubber',.013,[-.153,-.05,sign*.154],[-.072,-.083,sign*.193],
          [.048,-.084,sign*.201],[.247,-.06,sign*.139]);
        if(impact){
          plate('steel',-.248,.162,.152,sign*.122,.095,.091,.89,-.25);
          tube('trim',-.195,.113,.195,sign*.117,.013,.013,10);
        }
      }
    }
    if(chassis==='mantis'&&(id==='ram'||id==='shockprod')){
      // The glow shoes and breaker punches need to meet the sloped
      // glacis at first contact. A second gland provides the full reach
      // while retaining each stage inside its predecessor at the stop.
      const sleeve=new THREE.Group()
      sleeve.name='second'
      gun.add(sleeve)
      for(const d of sides){
        const z=d*.103
        tube('steel',-.829,.231,0,z,.079,.069,12)
        tube('recess',.174,.247,0,z,.084,.079,12)
        tube('recess',-.859,-.804,0,z,.071,.082,12)
        if(!far){
          tube('trim',-.843,-.819,0,z,.084,.085,12)
          tube('steel',-.881,-.847,0,z,.037,.061,12)
          tube('trim',.202,.221,0,z,.087,.084,12)
          loom('steel',.017,[-.793,.009,z],[-.712,.084,z],[-.511,.099,z],[-.208,.117,z])
        }
        parent=sleeve
        tube('steel',-.813,.247,0,z,.057,.057,12)
        tube('recess',.204,.301,0,z,.067,.061,12)
        if(!far)tube('trim',.219,.259,0,z,.069,.069,12)
        parent=recoil
        tube('trim',-.801,.47,0,z,.037,.037,12)
        if(!far)tube('steel',.311,.379,0,z,.059,.07,12)
        parent=gun
      }
    }
    if(chassis==='crab'){
      tube('steel',-.264,.193,0,0,.123,.113);
      tube('recess',.084,.126,0,0,.129);
      parent=recoil;
      tube('trim',-.31,.362,0,0,.08);
      tube('steel',.26,.324,0,0,.116);
    }
    parent=recoil;
    markMuzzle(1,0,0);
    if(/hammer|fist|ram$/.test(id)){
      const knuckles=id==='titanfist'?4:id==='ram'?3:1
      tube('steel',.269,.772,0,0,.128,.081)
      tube('trim',.488,.764,0,0,.111)
      plate('steel',.686,.829,0,0,.272,.362,1.2)
      plate('armor',.735,.851,0,0,.346,.427,.89)
      for(let i=0;i<knuckles;i++){
        const z=.102*(i-(knuckles-1)/2)
        if(id==='ram'){
          tube('steel',.8,.89,0,z,.063,.053,8)
          tube('trim',.88,1,0,z,.051,.005,8)
        }else{
          const w=knuckles===1?.407:.093
          plate('steel',.801,.969,.02,z,.324,w,.93,-.19)
          plate('armor',.852,.986,.055,z,.292,w*.93,.82,-.17)
          if(!far)for(let j=0;j<3;j++)
            box('trim',.964,.998,-.071+j*.098,z,.03,w*.84)
        }
      }
      for(const s of sides){
        tube('steel',.263,.539,0,s*.157,.048,.042,10)
        tube('trim',.518,.749,0,s*.157,.023,.023,10)
        if(!far){
          tube('brass',.533,.551,0,s*.157,.039,.039,10)
          plate('steel',.412,.487,0,s*.12,.126,.148,.88,-.16)
          cover('armor',.328,.521,0,0,.158,s*.791,.997,.91)
          loom('rubber',.013,[.285,-.041,s*.109],[.364,-.096,s*.132],[.448,-.047,s*.167])
        }
      }
    }else if(/buzzsaw|grinder/.test(id)){
      if(chassis==='mantis'){
        // Rotor frame is rolled 90 degrees: local -Z is up. Outboard
        // rams span the full contact stroke even at maximum extension.
        parent=gun;
        plate('steel',-.404,.253,0,0,.242,.306,.84,-.28);
        plate('armor',-.286,.163,.061,0,.255,.372,.83,-.19);
        const sleeve=new THREE.Group();
        sleeve.name='second';
        gun.add(sleeve);
        for(const sign of sides){
          // Close the full return stroke inside a gland. The rear plug,
          // retaining ring and pressure line stay on the stationary half.
          const z=sign*.113;
          tube('steel',-.811,.231,.007,z,.074,.062);
          tube('recess',-.837,-.76,.007,z,.071,.086);
          if(!far){
            tube('trim',-.786,-.768,.007,z,.088);
            tube('steel',-.849,-.831,.007,z,.058,.067);
            tube('recess',-.854,-.847,.007,z,.042);
            tube('trim',-.863,-.853,.007,z,.026,.028,6);
            tube('steel',-.524,-.462,.007,z,.081,.077);
            loom('steel',.019,[-.808,.009,z],[-.779,.089,z],[-.697,.113,z],[-.258,.114,z]);
            tube('trim',-.67,-.564,.113,z,.021);
          }
          tube('trim',.178,.212,.007,sign*.113,.069);
          tube('rubber',.214,.24,.007,sign*.113,.058);
          parent=sleeve;
          tube('steel',-.808,.251,.007,z,.053,.053,12);
          tube('recess',.204,.289,.007,z,.064,.062,12);
          if(!far)tube('trim',.227,.257,.007,z,.067,.066,12);
          parent=recoil;
          tube('trim',-.812,.341,sign*.113,-.007,.038);
          tube('steel',.195,.339,sign*.113,-.007,.057,.069);
          parent=gun;
        }
        parent=recoil;
        plate('steel',.217,.405,0,-.021,.336,.264,.82);
        // A segmented kickback shield covers just the returning teeth.
        // The twin discs straddle the narrow centre web, leaving the
        // leading half of each rim visible even directly overhead.
        plate('steel',.32,.762,0,0,.084,.145,.87);
        plate('armor',.287,.411,0,-.145,.304,.245,.86,-.41);
        const count=far?4:8;
        for(let i=0;i<count;i++){
          const a=(.489+(i+.5)*.369/count)*Math.PI;
          const x=.746+.382*Math.cos(a),z=-.382*Math.sin(a);
          const half=.232/count;
          box(i===count-2?'team':'armor',x-half,x+half,0,z,.256,.042).rotation.y=a-Math.PI/2;
          if(!far)for(const sign of sides){
            box('steel',x-half,x+half,.132*sign,z,.022,.086).rotation.y=a-Math.PI/2;
          }
        }
        for(const sign of sides){
          plate('steel',.31,.62,.149*sign,-.139,.033,.092,.64,-.46);
          tube('trim',.374,.627,.15*sign,-.153,.016);
          if(!far){
            // Capture the saw guard against the root of the sliding yoke.
            plate('steel',.296,.492,.166*sign,-.189,.044,.117,.736,-.361);
            loom('steel',.012,[.342,.168*sign,-.174],[.382,.172*sign,-.219],
              [.525,.131*sign,-.322],[.626,.131*sign,-.357]);
            for(const x of [.323,.412]){
              tube('trim',x-.014,x+.014,.19*sign,-.187,.022,.021,8).rotation.z=Math.PI/2;
            }
          }
        }
      }else{
        plate('steel',.246,.737,0,0,.167,.205,.66);
        plate('armor',.215,.566,0,0,.212,.285,.7);
        plate('team',.421,.478,0,0,.205,.249,.9);
      }
      const axle=tube('steel',.62,.87,0,0,.079);
      axle.rotation.z=Math.PI/2;
      parent=new THREE.Group();
      parent.name='cutter';
      recoil.add(parent);
      for(const sign of sides){
        const y=sign*.069;
        // A relieved web, swept arms and interrupted carbide inserts make
        // the spin legible. The two rims share the axle, offset half a tooth.
        const rim = new THREE.LatheGeometry([.152,.207,.207,.152,.152].map(
          (r,i)=>new THREE.Vector2(r,i===2||i===3?.017:-.017)),far?16:32);
        mesh('steel',rim,.746,y,0);
        tube('armor',.708,.784,y,0,.081).rotation.z=Math.PI/2;
        tube('trim',.703,.789,y,0,.049).rotation.z=Math.PI/2;
        const teeth=id==='grinder'?18:12;
        if(!far){
          for(const d of [-1,1]){
            tube('steel',.691,.801,y+d*.014,0,.037,.037,10).rotation.z=Math.PI/2;
            const rim=mesh(id==='grinder'?'brass':'steel',new THREE.TorusGeometry(.197,.007,5,36),.746,y+.017*d,0);
            rim.rotation.x=Math.PI/2;
          }
        }
        for(let j=0;j<teeth;j++){
          const a=(j+sign*.25)*Math.PI*2/teeth;
          const c=Math.cos(a),s=Math.sin(a);
          if(j%2===0){
            const arm=box('armor',-.064,.064,y,0,.035,.033);
            arm.position.set(.746+.113*c,y,.113*s);
            arm.rotation.y=-a+.32;
          }
          const tooth=box('trim',-.033,.033,y,0,.039,.042);
          tooth.position.set(.746+.214*c,y,.214*s);
          tooth.rotation.y=-a+.61;
          if(!far){
            const bolt=tube('recess',.724,.768,y,.178*s,.01,.01,6);
            bolt.position.x+=.178*c;
            bolt.rotation.z=Math.PI/2;
          }
        }
      }
    }else if(id==='shockprod'){
      // Ceramic insulator stacks in open load forks. The two copper
      // shoes are the only bare contacts, protected by an upper bridge.
      plate('steel',.296,.548,0,0,.197,.401,.841,-.18)
      plate('armor',.278,.641,.074,0,.133,.337,.724,-.33)
      for(const sign of sides){
        const z=sign*.105
        tube('steel',.264,.633,0,z,.073,.077)
        tube('brass',.56,.871,0,z,.044,.028)
        plate('recess',.357,.588,0,sign*.168,.144,.071,.62,-.12)
        tube('steel',.856,.931,0,z,.046,.058)
        tube('brass',.923,.983,0,z,.058,.037)
        tube('trim',.971,1,0,z,.036,.021)
        if(!far){
          tube('light',.899,.911,0,z,.056)
          for(let j=0;j<4;j++){
            const x=.62+j*.053
            tube('trim',x,x+.037,0,z,.052-j*.003,.044-j*.004,12)
            tube('recess',x+.019,x+.029,0,z,.055-j*.003,.055-j*.003,12)
          }
          loom('brass',.012,[.338,.092,sign*.161],[.48,.12,sign*.166],[.63,.062,sign*.111],[.662,.022,z])
          plate('steel',.552,.809,.067,z,.055,.098,.42,-.19)
        }
      }
    }else if(/drill/.test(id)){
      parent=new THREE.Group();
      parent.name='spin';
      recoil.add(parent);
      tube('steel',.27,1,0,0,.168,.004);
      if(!far)for(const d of sides){
        const helix=Array.from({length:38},(_,i)=>{
          const x=.313+i*.017,r=(1-x)*.226
          return new THREE.Vector3(x,r*Math.cos(i*.36)*d,r*Math.sin(i*.36)*d)
        })
        mesh('trim',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix),56,.017,7,false),0,0,0)
      }
      for(let i=0;i<7;i++){
        const x=.31+i*.089,r=(1-x)*.255;
        tube(i%2?'trim':'armor',x,x+.068,0,0,r*.78,r);
      }
    }else{
      if(id==='chainsaw'){
        plate('steel',.233,.884,0,0,.292,.111,.76)
        tube('steel',.808,.948,0,0,.111,.111,far?8:24).rotation.y=Math.PI/2
        if(!far){
          // The return teeth follow a half circle around the nose sprocket
          // at the same pitch as the two runs along the guide bar.
          for(let j=0;j<9;j++){
            const a=(j+1)*Math.PI/10;
            const tooth=plate('trim',-.016,.016,.118*Math.cos(a),0,.038,.086,.53,-.48)
            tooth.position.x=.878+.118*Math.sin(a)
            tooth.rotation.z=-a
          }
        }
        for(const d of sides){
          plate('armor',.305,.885,0,d*.052,.199,.025,.61)
          tube('trim',.861,.895,0,d*.073,.043,.041,10).rotation.y=Math.PI/2
          if(!far)for(let j=0;j<15;j++){
            const x=.291+.041*j
            plate('trim',x,x+.032,d*(.149-j*.002),0,.039,.086,.53,-d*.48)
          }
        }
        return gun
      }
      const count=/claw/.test(id)?3:1;
      for(const sign of sides){
        const z=sign*(count===3?.167:.067)
        plate('steel',.23,.541,.034,z,.233,.089,.39,-.37)
        if(!far){
          tube('trim',.311,.351,.042,z*1.17,.061,.059,12).rotation.y=Math.PI/2
          loom('steel',.012,[.299,.09,z],[.346,.15,z*.796],[.528,.103,z*.601],[.578,.079,z*.538])
        }
      }
      if(count===3){
        // Form the outer jaws around a workpiece instead of three parallel
        // tines. A short cutting face turns inward at each knuckle.
        for(const side of sides){
          const jaw=(a:number,b:number,h:number,start:number,finish:number,w:number,tag:Surface,taper:number)=>{
            const angle=Math.atan2(start-finish,b-a);
            const part=plate(tag,0,Math.hypot(b-a,start-finish),0,side*start,h,w,taper,-.124);
            part.position.x=a;
            part.rotation.y=angle*side;
          }
          jaw(.311,.625,.207,.141,.217,.102,'steel',.79);
          jaw(.38,.589,.156,.175,.233,.082,'armor',.77);
          jaw(.596,.832,.166,.213,.178,.086,'steel',.764);
          jaw(.789,.969,.133,.184,.051,.078,'trim',.046);
          if(!far){
            jaw(.63,.814,.141,.179,.136,.029,'trim',.78);
            for(const [x,z] of [[.61,.214],[.813,.179]]){
              tube('steel',x-.086,x+.086,0,side*z,.055,.055,14).rotation.z=Math.PI/2;
              tube('trim',x-.096,x+.096,0,side*z,.026,.026,6).rotation.z=Math.PI/2;
            }
          }
        }
        plate('steel',.239,.713,-.019,0,.229,.113,.646,-.279);
        plate('trim',.643,1,-.016,0,.143,.079,.024,-.076);
      }else{
        // Cant the plasma cutting plane around its root. The spine and
        // teeth follow the same roll, preserving the central contact tip.
        const start=recoil.children.length;
        plate('light',.26,.999,0,0,.31,.058,.012,-.38,.42);
        plate('steel',.256,.913,.023,0,.203,.073,.05,-.35);
        plate('team',.302,.696,.049,0,.057,.077,.03,-.4);
        if(!far)for(let j=0;j<12;j++){
          const x=.32+j*.043;
          plate('trim',x,x+.029,-.144+j*.008,0,.036,.032,.49,-.63);
        }
        const cant=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-flank*.73);
        for(const part of recoil.children.slice(start)){
          part.position.applyQuaternion(cant);
          part.quaternion.premultiply(cant);
        }
      }
    }
  }else if(rotor){
    const count=id==='avenger'?7:6;
    tube('armor',.016,.191,0,0,.174,.148);
    rotorDrive(-.012);
    const spin=new THREE.Group();
    spin.name='spin';
    recoil.add(spin);
    parent=spin;
    tube('recess',.15,.923,0,0,.047);
    for(const x of [.182,.58,.857])spider(x,.041,count,.103,.143);
    if(!far){
      parent=gun;
      for(const side of sides){
        const stop=id==='avenger'?.474:id==='ciws'?.532:.285;
        cover('armor',.092,stop,0,0,.188,side*Math.PI/2,1.99,.956);
        cover('steel',stop-.026,stop+.011,0,0,.192,side*Math.PI/2,1.86,.979);
        loom('trim',.009,[.046,.063,side*.152],[.082,.115,side*.172],
          [stop-.037,.12,side*.156],[stop-.012,.083,side*.144]);
        for(const x of [.103,stop-.091])plate('steel',x,x+.023,.101,side*.159,.067,.055,.903,-.17);
        plate('steel',.099,stop-.036,-.029,side*.184,.058,.027,.759,-.49);
        plate('steel',.236,.394,0,side*.169,.118,.034,.66,-.313);
        tube('trim',.148,.356,.061,side*.157,.01,.009,8);
        plate('armor',.179,.231,.012,side*.179,.097,.033,.954,-.33);
        plate('steel',.325,.37,.041,side*.16,.056,.039,.899);
      }
      parent=spin;
    }
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count, y=.103*Math.sin(angle),z=.103*Math.cos(angle);
      tube('steel',.146,.944,y,z,.03,.03,far?6:12);
      muzzle(.927,1,y,z,.04,.024);
      markMuzzle(1,y,z);
      if(!far)for(const x of [.456,.811])tube('trim',x,x+.024,y,z,.037,.037,10);
    }
  }else if(arc){
    // A capacitor tray sits under twin return lines. Coils and emitters
    // slide under the connection rack without flexing the rear fittings.
    if(!far)for(const side of sides){
      const z=side*.117;
      plate('steel',-.291,.121,.148,z,.069,.073,.919,-.16);
      for(let i=0;i<4;i++){
        const x=-.243+i*.065;
        tube('steel',x-.027,x+.027,.186,z,.028,.028,10).rotation.z=Math.PI/2;
        tube('trim',x-.008,x+.008,.214,z,.016,.016,8).rotation.z=Math.PI/2;
      }
      box('steel',-.257,-.024,.217,z,.011,.021);
      const arc=new THREE.CatmullRomCurve3([
        new THREE.Vector3(-.042,.217,z),new THREE.Vector3(.006,.234,z),
        new THREE.Vector3(.156,.203,z*.82),new THREE.Vector3(.205,.118,z*.51)]);
      mesh('rubber',new THREE.TubeGeometry(arc,10,.014,6,false),0,0,0);
      tube('trim',.084,.108,.223,z*.913,.019,.019,8);
    }
    if(electric||id==='sonic'||id==='gravity'){
      const coils=id==='stormcore'?3:id==='stormtower'?4:id==='sonic'?1:2;
      tube('steel',.131,.441,0,0,.151,.089);
      tube('recess',.232,.437,0,0,.157,.128);
      tube('trim',.288,.327,0,0,.155,.147);
      tube('ion',.421,.429,0,0,.131);
      const span=id==='gravity'?.151:id==='disarm'?.13:id==='stungun'?.075:.102;
      const guard=id==='arclance'?.52:id==='empcannon'?.878:id==='gravity'?.784:.665;
      for(const side of sides){
        plate('steel',.152,guard-.066,0,side*.123,.195,.107,span/.147,-.35);
        cover('armor',.25,.452,0,0,.184,side*1.24,1.624,.91);
        if(!far){
          loom('trim',.012,[.154,.106,side*.115],[.275,.133,side*.131],
            [.424,.115,side*.123],[.489,.064,side*span]);
          plate('steel',.321,.353,.112,side*.132,.063,.045,.97);
        }
      }
      parent=recoil;
      // Shape the insulation around the electrodes. Keep these collars
      // on the moving part of the assembly and clear of the arc tips.
      if(id==='empcannon'||id==='stormtower'){
        const tower=id==='stormtower'
        const radius=tower?.222:.209
        for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
          cover('steel',.424,.69,0,0,radius,a,1.49,.94)
          cover('armor',.442,tower?.531:.632,0,0,radius+.016,a,1.368,.98)
          if(!far){
            cover('trim',.645,.658,0,0,radius,a,1.341,.99)
            if(tower)cover('armor',.68,.86,0,0,radius*.94,a,.64,.81)
          }
        }
      }else if(id==='stormcore'){
        for(let i=0;i<3;i++){
          const a=i*Math.PI*2/3
          plate('steel',.221,.692,.149*Math.sin(a),.149*Math.cos(a),.141,.091,.81,-.21).rotation.x=-a
          plate('armor',.298,.537,.185*Math.sin(a),.185*Math.cos(a),.127,.061,.81,-.31).rotation.x=-a
        }
      }else if(id==='stungun'){
        for(const side of sides){
          const plateArm=plate('steel',0,.391,.041,side*.086,.141,.092,.496,-.355);
          plateArm.position.x=.352;
          plateArm.rotation.y=-side*.325;
          const guard=plate('armor',0,.244,.067,side*.133,.131,.079,.621,-.479);
          guard.position.x=.426;
          guard.rotation.y=-side*.334;
          if(!far){
            tube('steel',.643,.697,.058,side*.188,.039,.033,12).rotation.y=Math.PI/2;
            tube('trim',.659,.681,.058,side*.216,.019,.016,8).rotation.y=Math.PI/2;
          }
        }
      }else if(id==='tesla'){
        for(const side of sides){
          tube('steel',.144,.254,.028,.159*side,.044,.078)
          tube('armor',.254,.429,.028,.159*side,.078,.062)
          tube('steel',.429,.484,.028,.159*side,.062,.027)
          if(!far)for(const x of [.277,.344,.411])
            tube('steel',x,x+.012,.028,.159*side,.078-(x-.254)*.09)
        }
      }
      if(id!=='stormcore')markMuzzle(1,0,0);
      for(let i=0;i<coils;i++){
        const theta=i*Math.PI*2/coils;
        const y=span*Math.sin(theta),z=coils===1?0:span*Math.cos(theta);
        if(id==='stormcore')markMuzzle(1,y,z);
        else if(id==='stungun'||id==='tesla'||id==='arclance'||id==='stormtower')
          (gun.userData.electrodes??=[]).push([y,z]);
        if(id==='sonic'){
          // Exponential acoustic horn with a recessed diaphragm, rim brace
          // and short flexure ring where the mouth meets its throat.
          tube('steel',.364,.744,0,0,.126,.069);
          tube('recess',.676,.729,0,0,.078);
          tube('glass',.728,.739,0,0,.045);
          const horn=[[.621,.087],[.738,.093],[.839,.112],[.917,.15],[.976,.206],
            [.997,.206],[1,.193],[.934,.143],[.839,.098],[.738,.078],[.678,.076]];
          mesh('steel',new THREE.LatheGeometry(horn.map(([x,r])=>new THREE.Vector2(r,x)),far?10:36).rotateZ(-Math.PI/2),0,0,0);
          for(const side of sides){
            cover('armor',.563,.799,0,0,.12,side*Math.PI/2,1.611,.971);
            plate('steel',.519,.694,0,.119*side,.063,.042,.8,-.355);
          }
          continue;
        }
        const r=id==='arclance'?.045:id==='gravity'?.057:id==='empcannon'?.084:.069;
        tube('steel',.365,.93,y,z,r*.76,r*.47);
        tube('glass',.442,.814,y,z,r*.912,r*.552);
        if(!far)for(let j=0;j<5;j++){
          const x=.47+j*.068;
          tube('steel',x,x+.036,y,z,r*(1.2-j*.102),r*.737,16);
          tube('trim',x,x+.008,y,z,r*(1.211-j*.102),r*(1.211-j*.102),16);
        }
        const axis=Math.PI/2-theta;
        cover('armor',.413,guard,y,z,r*1.27,axis,2.21,.813);
        if(id==='gravity'||id==='tesla'||id==='disarm'){
          const h=id==='gravity'?.276:id==='tesla'?.118:.166;
          plate('steel',guard-.164,guard,0,z*1.36,h,.043,.76,-.213);
          plate('armor',guard-.183,guard-.041,0,z*1.47,h*.88,.039,.79,-.38);
          tube('trim',guard-.175,guard+.019,0,z*1.56,.016,.012,10);
        }
        tube('glass',.791,.94,y,z,r*.56,r);
        tube('trim',.924,.954,y,z,r*1.054);
        tube('glass',.954,.989,y,z,r*.91,r*.48);
        tube('light',.989,1,y,z,r*.425,r*.293);
      }
      return gun;
    }
    if(/laser|prism|leech|heatray|entropy|slowbeam/.test(id)){
      // Discrete beam directors, each with its own objective and split sunshade.
      if(id==='prism'){
        // Three mirrors share an angular support with radial locking
        // shoes, leaving an open space between the directors.
        for(let k=0;k<3;k++){
          const a=k*Math.PI*2/3;
          cover('armor',.196,.598,0,0,.214,Math.PI/2+a,1.507,.844);
          plate('steel',.262,.712,-.184*Math.sin(a),.184*Math.cos(a),.091,.046,.674,-.471).rotation.x=a;
          if(!far)box('trim',.313,.559,-.209*Math.sin(a),.209*Math.cos(a),.032,.014).rotation.x=a;
        }
      }
      if(id==='leech'||id==='entropy'||id==='slowbeam'){
        const hot=id==='entropy',dual=id==='leech';
        const peak=hot?.227:.181,stop=dual?.768:hot?.539:.417;
        for(const side of sides){
          const z=side*(dual?.173:hot?.194:.149);
          plate('steel',-.185,stop,.017,z,peak,.097,.721,-.419);
          plate('armor',-.096,stop-.029,.042,z+side*.023,peak*.935,.089,.69,-.316);
          if(!far){
            tube('steel',-.151,stop-.121,.069,z+side*.044,.037,.019,12);
            tube('trim',-.117,stop-.081,.072,z+side*.066,.011,.009,8);
            if(hot)for(let i=0;i<6;i++){
              const x=.183+i*.044;
              plate('steel',x,x+.024,.132,z,.161,.084,.87,-.413);
            }
            if(dual)loom('steel',.014,[.093,.084,z],[.241,.141,z],
              [.488,.136,z],[.571,.092,z],[.618,.072,z*.686]);
          }
        }
      }
      if(chassis==='raider'){
        // A forearm shell wraps the optical bench with a recessed coolant rail.
        plate('steel',.21,.804,0,0,.286,.272,.76,-.29);
        for(const sign of sides){
          plate('armor',.283,.858,.132*sign,0,.121,.308,.58,sign*-.48);
          plate('armor',.177,.398,0,.149*sign,.283,.062,.81,-.19);
          if(!far){
            box('recess',.399,.759,0,.131*sign,.118,.016);
            tube('trim',.364,.771,-.03,.142*sign,.012);
            tube('steel',.356,.796,.038,.14*sign,.024);
            plate('team',.751,.8,0,.118*sign,.176,.032);
          }
        }
      }
      const count=id==='prism'?3:/twin|leech/.test(id)?2:1;
      const lens=/heatray|entropy/.test(id)?'heat':'light';
      plate('steel',.177,.452,0,0,.268,.337,.786,-.32);
      parent=recoil;
      for(let j=0;j<count;j++){
        const angle=j*2*Math.PI/count;
        const z=count===1?0:Math.cos(angle)*.092,y=-Math.sin(angle)*.092;
        const r=count===1?(id==='laser'?.087:.12):.063;
        tube('recess',.36,.926,y,z,r*.88,r*.66);
        tube('steel',.381,.564,y,z,r*1.18,r);
        for(const sign of sides){
          const travel=sign*r*.24;
          focus(plate('armor',.427,.793,y+r*.772*sign,z,r*.71,r*1.24,.58,sign*-.28),-.042,travel,0);
          focus(box(lens,.504,.727,y+sign*r*1.079,z,.016,r*.21),-.042,travel,0);
        }
        // Split baffles protect the objectives. Leave the central gap
        // open for the focus rack and route its line around the heatsink.
        if(!far){
          const hot=id==='heatray'||id==='entropy';
          for(const side of sides){
            if(count>1&&side*Math.cos(angle)<-.01)continue;
            const reach=id==='leech'?.964:id==='slowbeam'?.914:hot?.689:.79;
            cover('steel',.45,reach,y,z,r*1.164,side*Math.PI/2,1.249,.943);
            cover('armor',.493,reach-.036,y,z,r*1.23,side*1.298,.734,.964);
            const outer=z+side*r*1.152;
            loom(hot?'brass':'trim',r*.077,[.431,y,z+r*side*.97],[.469,y-r*.484,outer],
              [.713,y-r*.431,outer],[.788,y-r*.243,z+r*side*.867]);
            for(const x of [.503,.674])plate('steel',x,x+.019,y-r*.421,outer,r*.413,r*.261);
            if(hot)for(let k=0;k<5;k++){
              const x=.506+k*.043;
              plate('steel',x,x+.021,y+r*.162,outer,r*(id==='entropy'?1.687:1.122),r*.328,.79,-.182);
            }
          }
        }
        tube('team',.78,.813,y,z,r*.94);
        tube('steel',.813,.945,y,z,r*.94,r*1.17);
        muzzle(.903,1,y,z,r*1.18,r*.934);
        tube('glass',.951,.985,y,z,r*.916,r*.844);
        tube(lens,.983,.989,y,z,r*.556,r*.437);
        if(!far)for(let k=0;k<6;k++){
          const a=k*Math.PI/3;
          box('steel',.816,.941,y+Math.sin(a)*r,z+Math.cos(a)*r,.012,.023).rotation.x=-a;
        }
        markMuzzle(1,y,z);
      }
      return gun;
    }
    if(chassis==='titan'&&id==='annihilator'){
      // The two emitters share one tapered focusing jacket. Keep both
      // muzzle locators on the slide so the firing sequence still alternates.
      tube('steel',.101,.366,0,0,.148,.124)
      parent=recoil
      tube('recess',.283,.962,0,0,.123,.085,24)
      for(const [a,b,r] of [[.315,.368,.149],[.438,.651,.115],[.651,.682,.12],[.69,.895,.1],[.893,.95,.106]]){
        tube('steel',a,b,0,0,r,r*.94,far?10:24)
        tube('trim',a,a+.009,0,0,r*1.015)
      }
      for(const side of [-1,1]){
        plate('armor',.24,.47,.031,side*.114,.175,.077,.69,-.19)
        box('trim',.372,.827,.06,side*.093,.022,.019)
        if(!far)for(let i=0;i<5;i++)box('recess',.278+i*.028,.29+i*.028,.059,side*.154,.059,.01)
      }
      if(!far)for(const s of sides){
        // Twin tapered side casings span an open waist. Their pipes run
        // in the shadow below the shoulder of each condenser.
        cover('armor',.354,.554,0,0,.156,s*1.244,1.862,.903);
        cover('steel',.568,.667,0,0,.14,s*1.244,1.362,.914);
        cover('armor',.798,.929,0,0,.123,s*1.37,1.754,.964);
        // Scalloped focusing head with clamped leads, one per aperture.
        cover('steel',.914,.979,0,0,.122,s*1.221,1.347,.889);
        plate('steel',.763,.922,.083,s*.082,.042,.046,.794,-.456);
        loom('trim',.008,[.714,.051,s*.103],[.779,.087,s*.098],
          [.882,.091,s*.087],[.918,.065,s*.071]);
        for(const x of [.797,.866]){
          plate('steel',x,x+.022,.09,s*.087,.051,.042,.912,-.16);
          tube('trim',x+.003,x+.018,.116,s*.087,.008,.008,6).rotation.z=Math.PI/2;
        }
        plate('steel',.413,.593,.063,s*.125,.039,.051,.78,-.62);
        plate('armor',.596,.753,.043,s*.116,.089,.038,.672,-.42);
        loom('trim',.009,[.374,-.042,s*.133],[.405,-.068,s*.132],[.642,-.068,s*.119],
          [.72,-.054,s*.11],[.788,-.043,s*.11],[.819,-.035,s*.099]);
        for(const x of [.456,.514,.637]){
          tube('steel',x-.012,x+.012,-.068,s*(.158-.059*x),.015,.015,8);
          plate('steel',x-.01,x+.01,-.055,s*.107,.063,.045,.928);
        }
        for(let i=0;i<6;i++){
          const x=.409+i*.018;
          box('recess',x,x+.009,.118-i*.002,s*.079,.023,.049).rotation.x=s*.528;
        }
      }
      tube('steel',.93,.994,0,0,.104,.095,20)
      for(const z of [-.042,.042]){
        muzzle(.985,1,0,z,.041,.032)
        tube('light',.993,.996,0,z,.026)
        markMuzzle(1,0,z)
      }
      return gun
    }
    if(/plasma|annihilator|voidlance/.test(id)){
      // A visible reaction chamber runs through the cage. Magnetic vanes
      // converge on a separate ceramic throat, with two throats on the titan.
      const split=id==='annihilator',heavy=split||id==='siegeplasma';
      if(id==='plasmaorb'){
        // A capacitive drum across the breech gives the short pulse
        // weapon a very different shoulder from the long beam emitters.
        tube('steel',-.198,.306,.033,0,.115,.115,far?10:24).rotation.y=Math.PI/2
        for(const side of sides){
          const z=.212*side
          tube('armor',.007,.101,.033,z,.141,.141,far?10:24).rotation.y=Math.PI/2
          tube('steel',.04,.068,.033,side*.258,.101).rotation.y=Math.PI/2
          if(!far){
            tube('recess',.047,.061,.033,side*.276,.081).rotation.y=Math.PI/2
            tube('trim',.046,.062,.033,side*.282,.04).rotation.y=Math.PI/2
          }
        }
      }
      if(split)for(const side of sides){
        plate('steel',.089,.554,.038,side*.176,.214,.118,.89,-.48)
        plate('armor',.135,.421,.079,side*.209,.196,.098,.75,-.54)
        if(!far)tube('steel',.166,.416,.158,side*.196,.036,.024)
      }
      const fins=id==='plasmaorb'?3:heavy?6:4;
      if(id==='voidlance'){
        // Long split saddle ending in braced tips, in contrast to the
        // compact cylindrical plasma chamber.
        for(const side of sides){
          plate('steel',.063,.829,.014,side*.17,.119,.079,.633,-.537);
          plate('armor',.116,.754,.047,side*.19,.138,.081,.523,-.418);
          if(!far){
            tube('trim',.227,.704,.071,side*.222,.013,.009,8);
            for(const x of [.216,.647])plate('steel',x,x+.041,.066,side*.213,.072,.054,.705,-.27);
          }
        }
      }
      tube('steel',.139,.314,0,0,.161,.133);
      tube('team',.272,.33,0,0,.166);
      parent=recoil;
      tube('glass',.277,.687,0,0,.119,.088);
      for(const x of [.333,.609]){
        tube('steel',x,x+.044,0,0,.174);
        tube('light',x+.031,x+.039,0,0,.177);
      }
      for(let j=0;j<fins;j++){
        const a=Math.PI*2*(j+.5)/fins,y=Math.sin(a),z=Math.cos(a);
        const r=heavy?.161:.139;
        plate('steel',.292,.794,y*r,z*r,.099,.072,.626,.15).rotation.x=-a;
        const cowl=plate(j%3===1?'team':'armor',.365,.59,y*r*1.19,z*r*1.19,.097,.061,.677,-.47);
        focus(cowl,.055,y*.019,z*.019).rotation.x=-a;
        if(!far)box('trim',.318,.591,y*r*.74,z*r*.74,.037,.043).rotation.x=-a;
      }
      if(!far)for(const side of sides){
        cover('steel',.361,.563,0,0,heavy?.219:.197,side*Math.PI/2,1.174,.902);
        cover('armor',.385,.494,0,0,heavy?.233:.212,side*Math.PI/2,.894,.946);
        const w=side*(heavy?.186:.169);
        loom('steel',.012,[.245,.035,side*.133],[.283,.094,w],[.508,.106,w],[.648,.091,w*.877],[.698,.053,w*.566]);
        for(const x of [.321,.535])plate('steel',x,x+.022,.096,w,.042,.066,.94,-.174);
      }
      if(!far)for(let j=0;j<5;j++)tube(j===2?'light':'trim',.397+j*.041,.411+j*.041,0,0,.12-j*.005);
      for(const z of split?[-.089,.089]:[0]){
        const radius=split?.083:id==='voidlance'?.071:.113;
        tube('recess',.638,.938,0,z,radius*1.056,radius*.816);
        tube('armor',.724,.824,0,z,radius*1.12,radius);
        for(const side of sides){
          cover('steel',.672,.805,0,z,radius*1.206,side>0?0:Math.PI,1.452,.963);
          plate('steel',.72,.921,side*radius, z,radius*.344,radius*.522,.722,-.253);
          if(!far)box('trim',.734,.88,side*radius*1.164,z,radius*.094,radius*.173);
        }
        tube('trim',.855,.88,0,z,radius);
        muzzle(.896,1,0,z,radius,radius*.732);
        if(split&&(chassis==='arachne'||chassis==='citadel')){
          // Recess the beam source behind a dark, stepped lens. The
          // emissive pin leaves the glass and return flange discernible
          // even with bloom enabled, including in the charged state.
          tube('glass',.941,.947,0,z,.057,.052,far?8:24);
          tube('recess',.945,.954,0,z,.037,.031,far?8:22);
          tube('ion',.953,.959,0,z,.019,.014,far?8:20);
          if(!far) {
            for(const s of sides){
              cover('trim',.966,.993,0,z,.087,s>0?0:Math.PI,1.13,.986);
              cover('steel',.882,.947,0,z,.087,s>0?0:Math.PI,1.56,1.053);
              tube('steel',.878,.996,.075*s,z,.013,.009,9);
            }
            const out=Math.sign(z);
            plate('armor',.662,.849,0,z+out*.083,.071,.044,.718,-.527);
            loom('steel',.008,[.61,.016,z+out*.055],[.69,.032,z+out*.117],
              [.767,.037,z+out*.112],[.839,.039,z+out*.077],[.892,.042,z+out*.064]);
          }
        }else tube('light',.941,.953,0,z,radius*.72,radius*.57);
        markMuzzle(1,0,z);
      }
      return gun;
    }
    if(id==='railgun'){
      // Outboard capacitor cassettes and high-current straps break the
      // heavy gun's shoulder clear of the light rail rifle profile.
      for(const sign of sides){
        plate('steel',-.186,.587,.026,sign*.183,.192,.097,.493,-.373);
        plate('armor',-.134,.412,.061,sign*.203,.191,.087,.69,-.354);
        if(!far){
          tube('steel',.138,.56,.066,sign*.218,.025,.018,10);
          loom('trim',.012,[-.093,.116,sign*.192],[.061,.172,sign*.208],
            [.319,.161,sign*.198],[.456,.109,sign*.179]);
          for(const x of [.083,.279]){
            plate('steel',x,x+.031,.139,sign*.192,.077,.067);
            tube('trim',x+.006,x+.026,.144,sign*.227,.011,.011,8).rotation.y=Math.PI/2;
          }
        }
      }
    }
    const count=rail?2:3+variant%2;
    tube('steel',.17,.439,0,0,.151,.113);
    parent=recoil;
    const emitters=id==='massdriver'?2:1;
    for(let i=0;i<emitters;i++){
      const theta=i*2*Math.PI/emitters,r=emitters===1?0:.093;
      markMuzzle(1,-r*Math.sin(theta),r*Math.cos(theta));
    }
    tube('recess',.39,.836,0,0,.081,.051);
    tube('light',.812,.864,0,0,.052,.036);
    if(id==='massdriver'||id==='gauss'){
      for(const sign of sides){
        const h=id==='massdriver'?.147:.107;
        plate('steel',.21,.864,h*sign,0,.069,.249,.59,-sign*.52);
        plate('armor',.275,.51,h*sign,0,.084,.309,.93,-sign*.514);
        plate('team',.271,.313,h*sign,0,.087,.311,.979,-sign*.514);
        if(id==='massdriver'){
          plate('steel',.117,.749,.049,sign*.173,.202,.106,.662,-.471);
          plate('armor',.169,.552,.092,sign*.205,.177,.079,.863,-.277);
          if(!far){
            plate('steel',.312,.493,h*sign,sign*.122,.161,.074,.71,-.189);
            tube('trim',.213,.643,.086,sign*.237,.015,.011,10);
            for(const x of [.261,.477])plate('steel',x,x+.043,.087,sign*.232,.073,.051,.825,-.14);
            loom('steel',.014,[.222,h*sign,sign*.11],[.308,.227*sign,sign*.122],
              [.479,.209*sign,sign*.106],[.583,h*sign,sign*.095]);
          }
        }
        if(!far)for(let j=0;j<4;j++){
          const x=.526+j*.064;
          box('trim',x,x+.024,h*sign,0,.062,.214);
        }
      }
    }
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count, radius=rail?.129:.107, y=-radius*Math.sin(angle),z=radius*Math.cos(angle);
      const fin=(m:THREE.Mesh)=>{m.rotation.x=angle;};
      fin(plate('steel',.166,.989,y,z,rail?.22:.126,.106,.68,-.08));
      fin(plate('armor',.206,.661,y*1.18,z*1.18,rail?.24:.154,.097,.81,-.27));
      fin(plate('team',.661,.705,y*1.12,z*1.12,.131,.095,1,-.21));
      fin(box('light',.417,.961,y*.66,z*.66,.047,.023));
      fin(box('trim',.769,1,y*1.28,z*1.28,.061,.018));
      if(!far){
        cover('steel',.691,.886,0,0,.17,Math.PI/2+angle,.481,.902);
        fin(plate('armor',.747,.964,y*1.376,z*1.376,.083,.031,.732,-.273));
        fin(box('trim',.789,.939,y*1.493,z*1.493,.019,.011));
      }
      if(!far)for(let j=0;j<8;j++){
        const x=.27+.044*j;
        fin(box('recess',x,x+.025,y*1.54,z*1.54,.086,.011));
        fin(box('steel',x,x+.008,y*1.59,z*1.59,.061,.006));
      }
    }
    if(!far)for(let j=0;j<7;j++){
      const x=.426+.052*j;
      tube(j%2?'light':'trim',x,x+.025,0,0,.094-.005*j);
    }
  }else if(flame){
    for(const s of sides) {
      tube('armor',-.252,.384,0,s*.151,.083);
      tube('team',.204,.24,0,s*.151,.085);
      tube('steel',.384,.462,0,s*.151,.082,.038);
      for(const x of [-.186,.261])tube('rubber',x,x+.036,0,s*.151,.088);
      tube('steel',.366,.462,-.041,s*.113,.041,.028);
      tube('trim',.417,.792,-.059,s*.086,.019);
      if(!far){
        plate('steel',.537,.557,-.042,s*.082,.079,.046);
        tube('rubber',.709,.773,-.059,s*.086,.026,.024,10);
      }
    }
    parent=recoil;
    tube('steel',.194,.826,0,0,.097,.068);
    tube('armor',.71,.911,0,0,.073,.143);
    muzzle(.89,1,0,0,.141,.12);
    markMuzzle(1,0,0);
    // Recessed injector head. Only the pilot burns at idle, leaving
    // the main orifice dark all the way out to the cut edge of the lip.
    if(!far){
      tube('recess',.938,.946,0,0,.117);
      tube('steel',.945,.955,0,0,.054,.041,16);
      tube('recess',.954,.957,0,0,.026,.026,14);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        tube('brass',.946,.952,.079*Math.sin(a),.079*Math.cos(a),.009,.007,8);
      }
    }
    plate('steel',.764,.833,-.104,0,.096,.067,.81);
    tube('steel',.72,.988,-.138,0,.025);
    tube('heat',.986,1,-.138,0,.018);
    const nozzle=id==='inferno'?.872:id==='napalm'?.747:.625;
    tube('recess',.286,.694,0,0,.098,.078);
    // Flamer carries its pilot line under the barrel. The gel gun has
    // a starboard pressure accumulator, Inferno a mirrored pair behind
    // a split heat shield with the return line visible through each gap.
    if(id==='napalm'){
      // External refill port, heat guard and locking clamp.
      plate('steel',.046,.299,.027,.196,.18,.101,.96,-.36)
      plate('armor',.056,.238,.051,.222,.156,.096,.8,-.26)
      tube('steel',.098,.176,.136,.211,.051,.048).rotation.z=Math.PI/2
      tube('trim',.132,.142,.177,.211,.031,.031,8).rotation.z=Math.PI/2
    }
    const pair=id==='inferno'
    if(pair||id==='napalm'){
      for(const d of pair?sides:[1]){
        const z=d*(pair?.165:.149),x=pair?.574:.441
        plate('steel',.08,x,.004,z*.81,.146,.091,.67,-.38)
        tube('steel',.127,.188,.015,z,.052,.079)
        tube('armor',.188,x,.015,z,.079,.071)
        tube('steel',x,x+.061,.015,z,.071,.04)
        if(!far){
          for(const a of [.216,x-.071])tube('steel',a,a+.018,.015,z,.081)
          tube('trim',x+.054,x+.083,.015,z,.03,.018)
          loom('steel',.014,[x+.076,.015,z],[x+.114,.037,z],[x+.133,.089,z*.75],[x+.144,.063,z*.43])
        }
        if(pair){
          plate('steel',.381,.907,.082,d*.165,.126,.092,.639,-.409)
          plate('armor',.427,.809,.113,d*.183,.122,.091,.671,-.478)
          plate('steel',.786,.96,.063,d*.171,.133,.052,.4,-.553)
          if(!far){
            tube('steel',.467,.839,.141,d*.177,.022,.013,12)
            tube('trim',.541,.801,.16,d*.172,.011,.01,8)
            for(const x of [.496,.683])plate('steel',x,x+.044,.144,d*.183,.067,.065,.832,-.323)
          }
        }
      }
    }else if(!far){
      tube('steel',.271,.493,.113,0,.033,.024)
      tube('trim',.481,.528,.113,0,.026,.019)
    }
    for(const side of sides){
      cover('armor',.279,nozzle,0,0,.121,side*.94,1.774,.914);
      plate('steel',.278,nozzle-.021,.073,side*.089,.072,.05,.753,-.373);
      if(!far){
        loom('brass',.012,[.261,.064,side*.146],[.373,.106,side*.127],
          [.536,.107,side*.084],[.624,.073,side*.072],[.696,.036,side*.061]);
        for(const x of [.401,.55])plate('steel',x,x+.023,.086,side*(.21-.225*x),.077,.056);
        cover('steel',.83,.972,0,0,.149,side*1.263,1.226,1.035);
        for(let i=0;i<4;i++){
          const x=.846+i*.028;
          box('recess',x,x+.014,.044,side*.145,.064,.011).rotation.x=side*.31;
        }
      }
    }
  }else{
    const quad=/quad|skyfortress/.test(id);
    const triple=/heavyflak|barrage/.test(id);
    const barrels=quad?4:triple?3:twin?2:1;
    const mortar=/mortar|grenade|firebomb/.test(id);
    const scatter=/shotgun|flechette/.test(id);
    const sizes:Record<string,number>={mg:.022,hmg:.03,twinmg:.022,sniper:.039,ac20:.026,
      autocannon:.033,twin30:.029,ac40:.036,cannon75:.038,cannon:.047,twin120:.041,
      siege240:.066,howitzer:.058,flak:.037,shotgun:.046,flechette:.06};
    const r=sizes[id]??(mortar?.083:quad?.025:triple?.034:twin?.042:small?.027:heavy?.054:.047);
    const shroud=mortar?.352:scatter?.271:small?.146:.113;
    plate('steel',-.061,shroud,0,0,.293,.33,barrels>1?.92:.69,-.12);
    plate('armor',-.103,shroud-.042,.009,0,.313,.353,barrels>1?.97:.76,-.18);
    if(!small && !scatter){
      breech(-.35);
      sight(-.024,.19,flank*.117);
    }
    if(id==='hmg'||id==='twinmg'){
      // Offset drum on the heavy receiver. Suppressors draw from two
      // shorter, smaller drums above the cradle.
      const twin=id==='twinmg',radius=twin?.081:.113;
      for(const side of twin?sides:[flank]){
        const z=side*.178,y=twin?.071:.036;
        tube('steel',-.299,.037,y,z,radius,radius*.937);
        tube('armor',-.256,-.059,y,z,radius*1.036,radius*1.018);
        tube('steel',.037,.067,y,z,radius*.904,radius*.527);
        if(!far){
          for(const x of [-.263,-.072])tube('recess',x,x+.023,y,z,radius*1.074);
          tube('trim',.061,.075,y,z,radius*.379,radius*.39,10);
          plate('steel',-.177,-.099,.124,z*.72,.119,.118,.741,-.194);
          loom('steel',.013,[-.228,y+radius*.79,z],[-.137,y+radius*1.18,z*.86],
            [-.059,.17,z*.61],[.019,.117,z*.53]);
        }
      }
    }else if(id==='quad20'||id==='twin30'){
      const quad=id==='quad20',top=quad?.139:.081;
      for(const side of sides){
        const z=side*.186;
        plate('steel',-.312,.122,0,z,top*2.29,.102,.73,-.247);
        plate('armor',-.26,.017,.017,z*1.098,top*2.183,.104,.911,-.218);
        plate('recess',-.249,-.021,top+.026,z,.033,.121);
        if(!far)for(let i=0;i<6;i++){
          const x=-.222+.034*i;
          feed(tube('steel',x-.064,x+.064,top+.051,z,.018,.015,9),.026).rotation.y=Math.PI/2;
          feed(box('trim',x-.009,x+.01,top+.065,z,.011,.039),.026);
        }
      }
      if(quad)plate('steel',-.191,.247,.159,0,.114,.129,.418,-.287);
    }else if(id==='ac20'||id==='autocannon'||id==='ac40'){
      const heavy=id==='ac40',belt=id==='autocannon';
      const z=flank*(belt?.218:.177),y=belt?.059:-.029;
      plate('steel',-.333,.123,y,z,.167,.14,.602,-.326);
      plate('armor',-.243,.044,y+.026,z*1.118,.158,.116,.773,-.314);
      if(heavy){
        plate('steel',-.292,.191,.157,0,.172,.276,.638,-.282);
        plate('armor',-.244,.089,.183,0,.132,.206,.871,-.424);
      }else if(belt){
        plate('steel',-.098,.24,.095,-flank*.131,.143,.129,.63,-.328);
        if(!far)sight(.141,.173,-flank*.141);
      }
      if(!far){
        plate('recess',-.227,-.014,y+.108,z,.042,.128);
        for(let j=0;j<6;j++){
          const x=-.209+j*.034;
          feed(tube('trim',x-.083,x+.083,y+.138,z,.016,.013,8),.024).rotation.y=Math.PI/2;
          feed(box('steel',x-.011,x+.013,y+.149,z,.015,.042),.024);
        }
        if(heavy)for(const side of sides){
          tube('steel',-.259,.197,.21,side*.117,.025,.015,12);
          tube('trim',.059,.22,.211,side*.117,.014,.011,10);
        }
      }
    }else if(id==='mg'){
      // Offset ammunition box, feed chute and exposed links.
      plate('rubber',-.283,.016,-.03,flank*.165,.235,.125,1,.1);
      plate('armor',-.268,.004,-.033,flank*.181,.211,.124);
      plate('steel',-.287,.021,.076,flank*.179,.044,.148);
      plate('team',-.238,-.2,-.038,flank*.183,.206,.127);
      box('recess',-.232,-.052,.124,flank*.15,.068,.099);
      if(!far)for(let j=0;j<7;j++){
        const x=-.227+j*.025;
        box('steel',x,x+.012,-.038,flank*.244,.143,.009);
        const link=tube('trim',x-.051,x+.051,.163,flank*.143,.011,.011,8);
        feed(link,.022).rotation.y=Math.PI/2;
        feed(box('steel',x-.01,x+.01,.168,flank*.154,.019,.026),.022);
      }
    }
    if(id==='sniper'){
      plate('steel',.093,.488,0,0,.168,.154,.59);
      plate('armor',.107,.387,0,0,.182,.165,.68,-.36);
      tube('trim',.483,.508,0,0,.061,.051);
      for(const side of sides){
        const hunter=chassis==='hunter';
        const out=side*(hunter?.113:.082);
        plate('steel',.053,.434,.052,out,.121,.054,.669,-.462);
        plate('armor',.118,.385,.083,out,.091,.073,.614,-.428);
        if(!far){
          tube('trim',.153,.411,.094,out*1.21,.009,.008,8);
          for(const x of [.157,.303])plate('steel',x,x+.025,.086,out*1.17,.048,.037,.74,-.11);
          if(side===flank)sight(.315,.126,out);
        }
      }
    }
    if(id==='flak'||id==='heavyflak'){
      // Paired tracker heads look over the gun shields. Keep the
      // slender crossbar behind the forward travel of the breech.
      const wide=id==='heavyflak'
      const z=wide?.219:.176
      plate('steel',-.198,.047,.148,0,.079,z*2,.87,-.21)
      for(const side of sides){
        const end=wide?.186:.113
        plate('steel',-.213,end,.118,z*side,.139,.091,.74,-.36)
        plate('armor',-.19,-.008,.158,z*side,.12,.109,.94,-.19)
        tube('steel',-.041,end+.021,.153,z*side,.044,.053)
        tube('glass',end+.019,end+.027,.153,z*side,.042,.037)
        if(!far)tube('trim',end-.013,end+.005,.153,z*side,.056)
      }
    }else if(id==='grenade'){
      // An offset drum clears the tube as it elevates.
      const z=.176*flank
      tube('steel',-.164,-.058,.031,z,.149,.149,far?10:24).rotation.y=Math.PI/2
      tube('armor',-.146,-.076,.031,z*1.29,.121,.121,far?10:24).rotation.y=Math.PI/2
      tube('steel',-.129,-.093,.031,z*1.49,.067).rotation.y=Math.PI/2
      if(!far)for(let i=0;i<7;i++){
        const a=Math.PI*i/6
        const x=-.111+.12*Math.cos(a)
        tube('steel',x-.038,x+.038,.031+.12*Math.sin(a),z*1.25,.013,.013,8).rotation.y=Math.PI/2
      }
    }else if(id==='siege240'){
      // Split recuperator jackets and a sliding piston on each side
      // follow the bore through elevation and the full recoil stroke.
      for(const side of sides){
        const z=.151*side
        plate('steel',-.083,.373,.043,z,.153,.124,.79,-.33)
        tube('steel',-.03,.417,.075,z,.081,.063)
        tube('armor',.027,.316,.075,z,.088,.074)
        tube('recess',.39,.424,.075,z,.069)
        parent=recoil
        tube('trim',.295,.608,.075,z,.029)
        plate('steel',.562,.623,.042,z*.68,.119,.152,.86,-.37)
        if(!far){
          tube('steel',.53,.606,.075,z,.042)
          plate('armor',.544,.614,.092,z*.69,.052,.134,.87,-.18)
        }
        parent=gun
      }
    }
    if(id==='sniper'||id==='flak'||id==='ac40'){
      tube('rubber',-.26,.253,.227,0,.039);
      tube('steel',.092,.238,.227,0,.043,.063);
      tube('glass',.235,.254,.227,0,.052);
      for(const x of [-.185,-.034])plate('armor',x,x+.036,.211,0,.13,.105);
    }
    if(triple||id==='skyfortress'){
      // The flak bank is clipped together just behind the brake. The
      // barrage tubes run independently above their low feed shoes.
      const sky=id==='skyfortress',barrage=id==='barrage';
      const end=barrage?.323:sky?.517:.429;
      for(const side of sides){
        plate('steel',-.118,end,barrage?-.047:.012,side*.149,.203,.076,.491,-.429);
        plate('armor',-.017,end-.036,barrage?-.056:.043,side*.175,.186,.073,.537,-.283);
        if(!far){
          tube('trim',.019,end-.019,barrage?-.041:.075,side*.192,.012,.009,8);
          for(const x of [.064,end-.111])plate('steel',x,x+.024,barrage?-.057:.054,side*.189,.071,.047,.819,-.193);
          if(sky)sight(.232,.15,side*.151);
          if(!barrage){
            parent=recoil;
            plate('steel',.688,.724,0,side*.116,.196,.029,.905);
            plate('steel',.688,.724,side*.103,0,.024,.244,.902);
            parent=gun;
          }
        }
      }
    }
    if(id==='doomsday'||id==='clusterhow'){
      // Doomsday has two overhung recuperators. Cluster ammunition
      // instead enters through a broad offset loading gate.
      if(id==='doomsday')for(const side of sides){
        const z=side*.157
        plate('steel',-.18,.347,.082,z,.164,.126,.84,-.39)
        tube('steel',-.205,.461,.137,z,.076,.062)
        tube('armor',-.151,.188,.137,z,.084,.078)
        tube('recess',.22,.257,.137,z,.072)
        tube('trim',.458,.603,.137,z,.029)
        plate('steel',.586,.621,.091,z*.81,.137,.112,.8,-.24)
        if(!far)for(const a of [-.16,.175,.41])tube('steel',a,a+.026,.137,z,a<.21?.084:.067)
      }
      else{
        plate('steel',-.213,.049,.038,-.2,.218,.157,.85,-.26)
        plate('armor',-.201,-.042,.068,-.242,.218,.107,.93,-.38)
        plate('steel',-.028,.071,.072,-.217,.171,.098,.83,-.26)
        if(!far)for(let j=0;j<4;j++){
          const x=-.169+.032*j
          tube('steel',x,x+.022,.18,-.213,.058,.058,10).rotation.y=Math.PI/2
        }
      }
    }
    if(heavy||mortar||id==='cannon'){
      for(const sign of sides){
        const y=barrels===1?.034:.113,z=sign*.111;
        tube('steel',.042,.251,y,z,.037,.031);
        tube('rubber',.204,.228,y,z,.036);
        tube('steel',.224,.246,y,z,.041);
        // The yoke travels on the barrel with the polished inner rod.
        // It must overlap the fixed pressure cylinder at full run-out.
        parent=recoil;
        tube('trim',.158,.345,y,z,.018);
        tube('steel',.312,.354,y,z,.029);
        if(!far){
          tube('rubber',.255,.262,y,z,.024,.024,10);
          tube('trim',.343,.36,y,z,.017,.017,8);
        }
        box('steel',.328,.356,y,z*.5,.045,.118);
        if(y>.08)box('steel',.324,.36,.061,0,.127,.047);
        parent=gun;
      }
    }
    parent=recoil;
    for(let i=0;i<barrels;i++){
      const z=triple?.091*Math.cos(i*2*Math.PI/3+Math.PI/2):barrels===1?0:i%2?.088:-.088;
      const y=triple?.091*Math.sin(i*2*Math.PI/3+Math.PI/2):quad?(i>1?.075:-.075):0;
      const brake=small?.904:mortar?.922:heavy?.832:.866;
      const base=shroud+.062;
      if(/siege240|howitzer|doomsday/.test(id)){
        if(id==='howitzer'){
          tube('steel',.156,.328,y,z,r*1.91,r*1.63)
          tube('armor',.301,.478,y,z,r*1.682,r*1.309)
          tube('recess',.452,.472,y,z,r*1.377)
          tube('trim',.473,.505,y,z,r*1.292,r*1.123)
        }
        const sideOffset=barrels===2?.048:.091;
        for(const sign of sides){
          tube('steel',.077,.359,y+.057,z+sideOffset*sign,.027,.024);
          tube('trim',.345,.458,y+.057,z+sideOffset*sign,.016);
          plate('armor',.411,.459,y+.016,z+sideOffset*sign*.68,.141,.086,.868,-.16);
        }
        plate('steel',.146,.217,y,z,r*3.72,r*3.36,.898,-.191);
      }
      tube('steel',shroud-.056,brake+.012,y,z,r*1.17,r*.85);
      tube('rubber',shroud-.033,base,y,z,r*1.55,r*1.36);
      tube('trim',base,base+.017,y,z,r*1.27);
      if(id==='sniper'){
        // Free-floating tapered thermal jacket extends past the Hunter's
        // long nose. Keep the barrel readable against dark ground on turns.
        if(chassis==='hunter'){
          plate('steel',.292,.487,y,z,.194,.209,.81,-.45);
          for(const sign of sides){
            plate('armor',.266,.472,y,z+sign*.1,.234,.051,.71,-.37);
            if(!far)for(let j=0;j<5;j++){
              const x=.309+j*.026;
              box('recess',x,x+.014,y,z+sign*(.126-j*.001),.122,.008).rotation.z=-.26;
            }
          }
          tube('steel',brake-.051,brake+.023,y,z,.053,.082);
          tube('trim',brake-.047,brake-.037,y,z,.059);
          plate('steel',brake,.969,y,z,.148,.145,.9,-.19);
          if(!far)for(const sign of sides)for(let j=0;j<2;j++){
            const x=brake+.012+j*(.951-brake)*.5;
            box('recess',x,x+.017,y,z+sign*.071,.085,.009);
          }
        }
        tube('steel',.409,.696,y,z,.064,.057);
        tube('armor',.519,.669,y,z,.071,.058);
        tube('trim',.666,.68,y,z,.059,.054);
        tube('armor',.681,brake,y,z,.053,.042);
        tube('trim',brake-.01,brake+.018,y,z,.05,.046);
        if(!far)for(const sign of sides){
          plate('armor',.517,.646,y,z+sign*.061,.053,.018,.72);
          box('recess',.536,.626,y,z+sign*.071,.017,.003);
        }
      }else if(chassis==='raider'&&id==='ac20'){
        // A chain gun hung in a fork, with a short cast breech, two
        // return cylinders and a split service cover over the slide.
        // The rods travel with the front yoke, inside fixed guides.
        parent=gun;
        plate('steel',.034,.284,.004,0,.353,.381,.796,-.215);
        plate('steel',.242,.424,.003,0,.247,.281,.78,-.336);
        plate('armor',.06,.228,.138,0,.136,.399,.759,-.39);
        plate('steel',.105,.337,.187,0,.08,.237,.583,-.511);
        for(const s of sides){
          plate('armor',.052,.211,.039,s*.171,.251,.107,.792,-.424);
          plate('steel',.196,.417,-.008,s*.148,.175,.1,.655,-.351);
          tube('steel',.041,.426,-.129,s*.132,.075,.061,far?7:14);
          if(far)continue;
          // The undercut below the front lip exposes the recuperator.
          plate('armor',.206,.384,.089,s*.138,.079,.112,.693,-.496);
          plate('recess',.241,.349,.012,s*.193,.057,.018,.67,-.386);
          tube('trim',.214,.391,.059,s*.189,.013,.012,8);
          tube('recess',.367,.438,-.129,s*.132,.066,.056,12);
          for(const x of [.119,.349,.408])tube('steel',x,x+.023,-.129,s*.132,.079,.078,12);
          tube('trim',.426,.439,-.129,s*.132,.054,.049,12);
          plate('recess',.112,.184,.048,s*.22,.099,.016,.833,-.486);
          for(const x of [.097,.192]){
            tube('steel',x-.018,x+.019,.004,s*.22,.026,.021,10).rotation.y=Math.PI/2;
            tube('trim',x-.011,x+.01,.004,s*.235,.014,.012,6).rotation.y=Math.PI/2;
          }
          plate('steel',.095,.216,.194,s*.124,.061,.055,.639,-.491);
          tube('trim',.112,.384,.148,s*.084,.018,.013,10);
          plate('steel',.354,.394,.106,s*.083,.131,.072,.722,-.476);
        }
        if(!far){
          plate('recess',.142,.273,.222,0,.024,.118,.607,-.49);
          loom('steel',.016,[.076,-.089,flank*.205],[.146,-.137,flank*.237],
            [.233,-.14,flank*.219],[.344,-.124,flank*.162]);
        }
        parent=recoil;
        tube('steel',.218,.58,0,0,.128,.094);
        tube('steel',.566,.776,0,0,.087,.064);
        tube('steel',.772,.828,0,0,.078,.059);
        tube('steel',.823,.909,0,0,.054,.033);
        tube('steel',.498,.559,0,0,.122,.128);
        for(const s of sides){
          tube('trim',.268,.558,-.129,s*.132,.03,.027,far?6:10);
          plate('steel',.512,.577,-.073,s*.094,.209,.129,.663,-.234);
          if(far)continue;
          tube('steel',.512,.556,-.129,s*.132,.047,.044,10);
          cover('armor',.388,.495,0,0,.128,s*1.164,1.911,.929);
          cover('steel',.565,.761,0,0,.092,s*1.418,2.344,.751);
          tube('steel',.548,.738,.071,s*.037,.014,.012,8);
          // The slotted cage stands off from the liner and ends just
          // behind the hollow crown. The flash marker sits on its axis.
          cover('steel',.834,.979,0,0,.064,s>0?0:Math.PI,1.662,.864);
        }
        if(!far){
          tube('trim',.488,.505,0,0,.124,.124);
          tube('brass',.553,.566,0,0,.106,.097);
          tube('recess',.764,.785,0,0,.076,.081,14);
          tube('trim',.784,.799,0,0,.081,.078,14);
          tube('steel',.858,.869,0,0,.063,.061);
          cover('steel',.952,.978,0,0,.057,0,Math.PI*2,.964);
        }
      }else if(small||scatter){
        const jackets:Record<string,number>={mg:.414,twinmg:.454,hmg:chassis==='warden'?.68:.55,ac20:.486,
          twin30:.553,quad20:.537,ac40:.638,shotgun:.733,flechette:.641,autocannon:.572};
        const length=jackets[id]??.495+.022*variant;
        // The guard vehicle fires from directly behind the blade. A
        // fluted blast shield over the gas return clears the close lip.
        if(id==='hmg'&&chassis==='warden'){
          for(const s of sides){
            plate('armor',.197,.516,.015,.082*s,.164,.041,.676,-.5)
            if(far)continue
            for(let i=0;i<5;i++){
              const x=.276+.043*i
              plate('recess',x,x+.023,.019,(.1035-.001*i)*s,.067,.006,.833,-.38)
            }
            tube('steel',.187,.375,.088,.074*s,.016,.011,9)
          }
        }
        // Each barrel rides in its own guide. The recoiling jacket clears
        // the neighbour at full extension on the twin and quad groups.
        const radius=r*(barrels>1?1.871:scatter?1.906:2.249);
        const hood=id==='hmg'||id==='shotgun'||id==='ac40'||id==='twin30';
        plate('steel',shroud-.05,base+.052,y,z,radius*1.97,radius*2.259,.85,-.16);
        if(!far){
          for(const sign of sides){
            const end=hood?length-.037:base+.121;
            cover('armor',base-.019,end,y,z,radius,sign*1.172,1.713,.731);
            plate('steel',base-.034,end+.029,y+radius*.425,z+radius*.76*sign,radius*.627,radius*.482,.524,-.256);
            if(barrels===1){
              tube('trim',base-.011,end+.043,y+radius*.217,z+radius*.907*sign,radius*.117,radius*.101,8);
              tube('steel',end-.017,end+.056,y+radius*.217,z+radius*.907*sign,radius*.197,radius*.173,10);
            }
          }
          // Gas return under the bore, ferruled into the sliding block.
          if(barrels<=2){
            const center=y-1.657*r;
            tube('steel',base-.04,length+.112,center,z,r*.455,r*.323,10);
            for(const x of [base+.034,length+.063]){
              plate('steel',x,x+.023,y-.989*r,z,r*2.506,r*1.249,.903);
              tube('trim',x-.01,x+.029,center,z,r*.598,r*.415,8);
            }
          }
          if(id==='flechette'||id==='ac20'||id==='autocannon'){
            sleeve(length+.047,.838,y,z,r*1.212,false);
          }
          if(id==='shotgun'||id==='hmg'||id==='twin30'||id==='ac40'){
            for(let k=0;k<5;k++)cover('steel',.889,.981,y,z,r*1.385,k*2*Math.PI/5,.849,.878);
          }
        }
        tube('steel',base+.015,length,y,z,r*1.42,r*1.33);
        tube('trim',length,length+.018,y,z,r*1.335);
        if(!far)for(let j=0;j<7;j++){
          const x=base+.029+j*(length-base-.035)/7;
          for(let k=0;k<6;k++){
            const theta=Math.PI*k/3;
            box('recess',x,x+(length-base-.04)/11,y-r*1.35*Math.sin(theta),z+r*1.35*Math.cos(theta),r*.55,.006).rotation.x=theta;
          }
        }
      }else{
        // Stepped fume extractor and retaining bands.
        const mid=mortar?.684:heavy?.467:.433+variant*.035;
        tube('armor',mid-.042,mid,y,z,r*1.12,r*1.385);
        tube('armor',mid,mid+.111,y,z,r*1.385,r*1.32);
        tube('steel',mid+.111,mid+.137,y,z,r*1.32,r*.993);
        tube('team',mid+.079,mid+.096,y,z,r*1.36);
      }
      if(!far){
        if(mortar){
          const end=id==='mortar'?.762:id==='grenade'?.516:.652;
          const angle=id==='firebomb'?.54:1.23;
          for(const side of sides){
            cover('armor',.327,end,y,z,r*1.678,side*angle,1.823,.924);
            plate('steel',.311,end+.022,.035,side*.118,.068,.043,.78,-.3);
            tube('trim',.373,end+.058,.018,side*.13,.01,.009,8);
            for(const x of [.387,end-.039]){
              plate('steel',x,x+.02,.012,side*.12,.054,.052,.96);
              tube('trim',x-.012,x+.026,.012,side*.137,.011,.009,8);
            }
            if(id==='firebomb'){
              tube('steel',.265,.604,-.039,side*.139,.051,.042);
              tube('brass',.59,.628,-.039,side*.139,.042,.035);
              loom('steel',.017,[.613,-.039,side*.139],[.699,-.035,side*.132],[.775,-.025,side*.083]);
            }
          }
          if(id==='grenade'){
            tube('steel',.556,.577,y,z,r*1.372);
            tube('trim',.577,.612,y,z,r*1.358,r*1.13);
          }
          sleeve(.83,.907,y,z,r*1.134,false);
        }
        if(!mortar&&!small&&!scatter&&barrels<=2){
          const extractor=.433+variant*.035;
          if(heavy){
            sleeve(.481,.568,y,z,r*1.556,true);
            sleeve(.61,.672,y,z,r*1.225,false);
            sleeve(.684,brake-.034,y,z,r*1.125,false);
            // A pair of folded guide shields wraps the thick rear jacket
            // and ends in a quick-release catch on each side.
            for(const side of sides){
              const outer=side*r*1.82+z;
              plate('steel',.179,.383,y+.044,outer,.094,.036,.67,-.26);
              plate('armor',.185,.317,y+.083,outer,.052,.064,.77,-.32);
              tube('trim',.282,.377,y+.073,outer+side*.012,.008,.008,8);
              tube('steel',.361,.391,y+.066,outer+side*.016,.018,.016,8);
              tube('trim',.377,.395,y+.066,outer+side*.016,.009,.008,6);
            }
          }else{
            sleeve(.213,extractor-.046,y,z,r*1.362,true);
            sleeve(extractor+.143,brake-.044,y,z,r*1.174,false);
          }
          // Clamshell lock and removable insulation pads on either side
          // of the extractor. Recess the pins below the upper shield.
          const clamp=heavy?.46:extractor;
          for(const sign of sides){
            cover('steel',clamp+.009,clamp+.08,y,z,r*1.457,sign*1.254,1.236,.981);
            plate('armor',clamp-.022,clamp+.069,y+r*.872,z+sign*r*1.11,r*.813,r*.624,.811,-.237);
            tube('trim',clamp-.009,clamp+.053,y+r,z+sign*r*1.395,r*.108,r*.112,8);
          }
          // Low reference head with a hood and recessed objective facing
          // back along the barrel. It rides the recoiling muzzle collar.
          plate('steel',brake-.038,brake+.036,y+r*1.156,z,r*.82,r*.99,.842,-.187);
          tube('steel',brake-.061,brake-.025,y+r*1.277,z,r*.322,r*.363,12);
          tube('glass',brake-.063,brake-.059,y+r*1.277,z,r*.226,r*.238,12);
        }
        for(let j=0;j<4;j++){
          const x=base-.075+.017*j;
          tube('steel',x,x+.011,y,z,r*(1.55-j*.038));
        }
        tube('trim',brake-.028,brake-.018,y,z,r*.985);
        tube('rubber',brake-.018,brake,y,z,r);
      }
      if(/how|siege240|doomsday|barrage/.test(id)){
        if(id==='doomsday'&&i===0)for(const side of sides){
          plate('steel',.18,.703,.039,side*.153,.156,.069,.438,-.412);
          plate('armor',.215,.572,.074,side*.178,.153,.075,.683,-.383);
          if(!far)tube('trim',.268,.647,.094,side*.206,.016,.009,10);
        }
        // A slotted two-baffle brake. The cheek windows stay open
        // through the housing so light can pass across the bore.
        tube('steel',brake-.011,brake+.021,y,z,r*1.19,r*1.38);
        for(const sign of sides){
          plate('steel',brake+.004,.977,y+sign*r*1.138,z,r*.34,r*2.06,.935);
          if(!far)box('trim',brake+.013,.96,y+sign*r*1.315,z,r*.061,r*.58);
        }
        for(const x of [brake,.889,.946]){
          plate('steel',x,x+.015,y,z,r*2.79,r*3.25,1,-.081);
          if(!far)tube('recess',x+.015,x+.018,y,z,r*.928,r*.918,12);
        }
      }else if(!mortar&&!small){
        const extent=r*1.33;
        if(far)plate('steel',brake,.961,y,z,extent*1.86,extent*2,1,-.15);
        else{
          // Windowed muzzle housing with two side ports between three
          // baffles. The openings remain clear at grazing camera angles.
          for(const x of [brake,.907,.946]){
            plate('steel',x,x+.011,y,z,extent*1.82,extent*1.98,1,-.15);
            tube('recess',x+.009,x+.014,y,z,r*.812,r*.824,12);
          }
          for(const sign of sides)plate('steel',brake,.959,y+sign*extent*.771,z,extent*.311,extent*1.56,.942,-.15);
        }
      }
      muzzle(small||mortar?brake:.95,1,y,z,r*1.122,r*.758);
      markMuzzle(1,y,z);
    }
  }
  return gun;
}
