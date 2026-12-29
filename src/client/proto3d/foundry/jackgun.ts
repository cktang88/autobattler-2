import * as T from 'three';

type Finish='armor'|'ion'|'steel'|'recess'|'trim'|'rubber';
type Point=[number,number,number];
type Profile=[number,number][];

// The pitch pin is the datum. All axial dimensions refer to the fully run-out
// barrel, so the rod ends and breech block can travel on a single slide.
export function jackGun(far:boolean,rail=false):T.Group {
  const housing=new T.Group(),slide=new T.Group();
  slide.name='recoil';
  housing.add(slide);
  const tau=2*Math.PI;
  const quality=far?8:16;
  function add(parent:T.Group,tag:Finish,g:T.BufferGeometry,x=0,y=0,z=0){
    const m=new T.Mesh(g);
    m.name=tag;
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  function turn(p:T.Group,tag:Finish,profile:Profile,y=0,z=0,n=quality){
    const curve=profile.map(([x,r])=>new T.Vector2(r,x));
    return add(p,tag,new T.LatheGeometry(curve,n).rotateZ(-Math.PI/2),0,y,z);
  }
  function band(p:T.Group,tag:Finish,x:number,w:number,r:number,y=0,z=0,n=quality){
    const d=Math.min(.019,w*.24,r*.054);
    const a=x-w*.5,b=x+w*.5;
    const profile:Profile=far?[[a,0],[a,r],[b,r],[b,0]]:
      [[a,0],[a,r-d],[a+d,r],[b-d,r],[b,r-d],[b,0]];
    // Closed ends need only one triangle per spoke. Avoid the duplicate
    // pole triangles produced by revolving a point on the axis.
    const geometry=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),n);
    const stride=profile.length;
    const index:number[]=[];
    for(let i=0;i<n;i++)for(let k=0;k<stride-1;k++){
      const a=i*stride+k,b=a+stride;
      if(k!==0)index.push(a,b,a+1);
      if(k!==stride-2)index.push(b,b+1,a+1);
    }
    geometry.setIndex(index);
    add(p,tag,geometry.rotateZ(-Math.PI/2),0,y,z);
  }
  function pin(p:T.Group,tag:Finish,x:number,y:number,z:number,r:number,w:number,n=far?8:16){
    return add(p,tag,new T.CylinderGeometry(r,r,w,n).rotateX(Math.PI/2),x,y,z);
  }
  function box(p:T.Group,tag:Finish,x:number,y:number,z:number,l:number,h:number,w:number){
    return add(p,tag,new T.BoxGeometry(l,h,w),x,y,z);
  }
  // An eight-sided casting with chamfered ends.
  function casting(p:T.Group,tag:Finish,a:number,b:number,y:number,z:number,h:number,w:number,c:number){
    const v:number[]=[],indices:number[]=[];
    const u=h/2,d=w/2,bevel=Math.min(.032,(b-a)*.15);
    const path=[[u,d-c],[u-c,d],[-u+c,d],[-u,d-c],[-u,-d+c],[-u+c,-d],[u-c,-d],[u,-d+c]];
    const stations=far?[[a,1],[b,1]]:[[a,.93],[a+bevel,1],[b-bevel,1],[b,.93]];
    stations.forEach(([x,k],i)=>{
      path.forEach(([h,w],j)=>{
        v.push(x,k*h,k*w);
        const first=i*8+j,last=i*8+(j+1)%8;
        if(i)indices.push(first-8,last-8,first,last-8,last,first);
      });
    });
    const end=v.length/3-8;
    for(let i=1;i<7;i++)indices.push(0,i+1,i,end,end+i,end+i+1);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geo.setIndex(indices);
    const flat=geo.toNonIndexed();
    flat.computeVertexNormals();
    add(p,tag,flat,0,y,z);
  }

  if(rail){
    casting(housing,'steel',-2.59,2.86,0,0,1.31,1.83,.19)
    // A fork leaves daylight down the rail accelerator. Sliding ties
    // close above and below the bore, never across the projectile path.
    casting(housing,'steel',2.45,2.96,0,0,1.017,1.251,.184)
    casting(housing,'recess',2.92,3.019,0,0,.843,.922,.13)
    for(const s of [-1,1]){
      casting(slide,'steel',1.84,12.2,0,.262*s,.59,.162,.066)
      casting(slide,'trim',2.72,12.16,0,.174*s,.305,.034,.014)
      casting(slide,'steel',2.733,9.526,.007,.351*s,.388,.071,.031)
      casting(slide,'trim',3.06,11.6,.3,s*.237,.033,.051,.012)
      for(const x of [3.18,5.6,8.23,11.57]){
        casting(slide,'steel',x,x+.269,.327*s,0,.096,.838,.038)
        casting(slide,'steel',x,x+.269,0,.39*s,.635,.109,.048)
        if(!far)for(const y of [-.226,.226])pin(slide,'trim',x+.134,y,s*.446,.034,.017,6)
      }
      // Front dampers, hydraulic seal and return rod.
      band(housing,'steel',2.53,.964,.141,0,s*.726,far?8:14)
      band(housing,'recess',3.019,.128,.12,0,s*.726,far?8:14)
      band(slide,'trim',3.145,1.934,.072,0,s*.726,far?8:14)
      casting(slide,'steel',3.912,4.209,.012,s*.539,.208,.48,.069)
      if(far)continue
      // A pair of return headers connects the side feed to flexible
      // loops over the stationary breech; clamps land on solid shoulders.
      casting(housing,'armor',-2.49,1.298,.561,s*.661,.296,.475,.073)
      casting(housing,'recess',-2.269,.956,.706,s*.651,.041,.251,.016)
      for(const x of [-1.996,-.851,.661]){
        casting(housing,'steel',x-.081,x+.081,.738,s*.688,.164,.409,.066)
        pin(housing,'trim',x,.76,s*.902,.037,.041,6)
      }
      for(const offset of [-.073,.073]){
        const feed=new T.CatmullRomCurve3([
          new T.Vector3(-2.31,.627,s*(.659+offset)),new T.Vector3(-1.949,.784,s*(.659+offset)),
          new T.Vector3(.653,.764,s*(.659+offset)),new T.Vector3(1.147,.684,s*(.751+offset)),
          new T.Vector3(1.593,.561,s*(.91+offset)),new T.Vector3(2.011,.061,s*.807)])
        add(housing,offset>0?'trim':'steel',new T.TubeGeometry(feed,19,.039,8,false));
      }
      // Clip-on side shields leave the accelerator slot unobstructed.
      // Their end returns overlap the old cross ties, which carry the
      // assembly when the rail pair retracts through the mantlet.
      for(const [a,b,h,w] of [[3.56,5.53,.556,.19],[5.94,8.13,.481,.152],[8.603,10.63,.422,.131]]){
        casting(slide,'recess',a-.073,b+.044,.008,s*.404,h+.018,w+.044,.051)
        casting(slide,'armor',a,b,.034,s*.433,h,w,.056)
        casting(slide,'steel',a+.083,b-.119,.034,s*(.436+w*.5),h*.498,.038,.017)
        box(slide,'trim',(a+b)*.5,.087,s*(.458+w*.5),b-a-.316,.031,.013)
        for(const x of [a+.097,b-.097])for(const y of [-.121,.168])
          pin(slide,'steel',x,y,s*(.443+w*.5),.036,.048,6)
      }
      // Short ceramic caps and the recessed ion strip inside the tips
      // read as a fork even at a shallow camera angle.
      casting(slide,'steel',10.792,12.139,.002,s*.357,.585,.123,.042)
      casting(slide,'recess',10.961,12.15,.002,s*.414,.202,.046,.017)
      box(slide,'ion',11.577,.007,s*.439,1.083,.054,.017)
      casting(slide,'trim',12.065,12.181,.004,s*.289,.634,.208,.069)
      casting(slide,'recess',12.165,12.193,.004,s*.288,.519,.169,.057)
      box(slide,'ion',12.196,.007,s*.262,.008,.354,.038)
      casting(housing,'recess',1.382,2.641,.637,s*.481,.112,.487,.042)
      for(let i=0;i<6;i++){
        const x=1.493+i*.19
        const blade=box(housing,'steel',x,.697,s*.481,.157,.051,.429)
        blade.rotation.z=-.25
        blade.userData.machine=[3,(x+.077)/12,.679/12,-.83]
      }
      for(const x of [4.02,6.71,9.29]){
        band(slide,'steel',x,1.021,.042,.259,s*.396,10)
        for(const dx of [-.391,.396])box(slide,'steel',x+dx,.217,s*.376,.12,.146,.118)
      }
    }
    return housing
  }

  // The brake is a perforated sleeve. Unwrap each sector into axial and
  // angular coordinates, then loft from the cell boundary through the port
  // to its corresponding opening in the bore. No black decals over the ports.
  function brake(){
    const surfaces={steel:[] as number[],trim:[] as number[],recess:[] as number[]};
    const start=11.119,step=.201;
    const rows=6,cornerSteps=4;
    if(far){
      turn(slide,'steel',[[11.119,.305],[12.124,.305],[12.124,.207],[11.119,.207]],0,0,far?12:24);
      for(let j=0;j<rows;j++)for(let i=0;i<5;i++){
        const a=j*tau/rows;
        box(slide,'recess',start+step*(i+.5),.3*Math.sin(a),.3*Math.cos(a),.135,.179,.016).rotation.x=-a;
      }
    }
    if(!far)for(let i=0;i<5;i++)for(let j=0;j<rows;j++){
      const x=start+step*(i+.5),angle=j*tau/rows;
      function ring(r:number,pad:number,edge=false){
        const pts:Point[]=[];
        for(let q=0;q<4;q++)for(let u=0;u<=cornerSteps;u++){
          const theta=(q+u/cornerSteps)*Math.PI/2;
          const sx=q===0||q===3?1:-1,sy=q<2?1:-1;
          const a=(theta-q*Math.PI/2);
          // Narrow the inner throat and stagger the opposing vents. The
          // diagonal port wall keeps the far opening in shadow.
          const throat=r<.25;
          const offset=(j%2?1:-1)*(throat?.038:.019);
          const radius=(throat?.037:.058)+pad;
          let dx=offset+sx*.002+radius*Math.cos(theta);
          let da=sy*.193+radius/.305*Math.sin(theta);
          if(edge){
            // The adjoining outer cells share their boundary points exactly.
            const f=a*2/Math.PI;
            dx=sx*step*.5*(q%2?Math.min(1,2*f):Math.min(1,2-2*f));
            da=sy*Math.PI/rows*(q%2?Math.min(1,2-2*f):Math.min(1,2*f));
          }
          pts.push([x+dx,r*Math.sin(angle+da),r*Math.cos(angle+da)]);
        }
        return pts;
      }
      function join(tag:keyof typeof surfaces,a:Point[],b:Point[]){
        const out=surfaces[tag];
        for(let k=0;k<a.length;k++){
          const l=(k+1)%a.length;
          // Consecutive corners of the rectangular sector share a midpoint.
          const distinct=(u:Point,v:Point)=>Math.abs(u[0]-v[0])+Math.abs(u[1]-v[1])+Math.abs(u[2]-v[2])>1e-8;
          if(distinct(a[k],a[l]))out.push(...a[k],...a[l],...b[l]);
          if(distinct(b[k],b[l]))out.push(...a[k],...b[l],...b[k]);
        }
      }
      const outer=ring(.305,0,true),lip=ring(.305,.005),inner=ring(.207,0);
      join('steel',outer,lip);
      const shoulder=ring(.298,0);
      join('trim',lip,shoulder);
      join('recess',shoulder,inner);
      join('recess',inner,ring(.207,0,true));
    }
    for(const tag of ['steel','trim','recess'] as const){
      if(!surfaces[tag].length)continue;
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(surfaces[tag],3));
      geometry.computeVertexNormals();
      add(slide,tag,geometry);
    }
    turn(slide,'steel',[[11.058,.273],[11.089,.304],[11.119,.305],[11.119,.207],[11.058,.207]],0,0,far?12:24);
    turn(slide,'steel',[[12.124,.305],[12.184,.305],[12.2,.291],[12.2,.27],[12.192,.261],[12.192,.219]],0,0,far?12:24);
    turn(slide,'recess',[[12.192,.219],[12.182,.207],[12.124,.207]],0,0,far?12:24);
    turn(slide,'recess',[[11.065,.207],[10.994,.205],[10.991,0]]);
  }

  // Forged tube, stepped thermal jacket and retaining collars.
  turn(slide,'steel',[[-2.41,0],[-2.41,.429],[1.804,.429],[2.104,.492],
    [2.35,.492],[2.462,.463],[3.716,.431],[3.981,.38],[4.243,.347],
    [6.562,.331],[6.692,.309],[7.929,.297],[8.021,.278],[10.832,.265],[11.059,.274],[11.059,.207]]);
  brake();
  for(const [x,w,r] of [[2.623,.069,.537],[3.024,.107,.463],[3.914,.11,.418],[6.627,.091,.345],[7.982,.112,.316],[10.856,.084,.291]]){
    band(slide,'steel',x,w,r);
    if(!far){
      band(slide,'trim',x+w*.55,.021,r*.992);
      band(slide,'recess',x-w*.59,.023,r*.989);
    }
  }
  if(!far){
    // A two-piece thermal sleeve sits on the moving tube. Each side
    // has its own top fasteners and a tapering external chase.
    for(const s of [-1,1]){
      for(const [a,b,r] of [[4.3,6.42,.343],[6.772,7.76,.309]]){
        casting(slide,'steel',a,b,.042,s*r,.291,.117,.047)
        casting(slide,'armor',a+.062,b-.064,.072,s*(r+.034),.248,.11,.039)
        box(slide,'recess',(a+b)*.5,.083,s*(r+.09),b-a-.266,.077,.014)
        for(const x of [a+.11,b-.11])pin(slide,'trim',x,.074,s*(r+.096),.031,.027,6)
      }
    }
    // Rolled shield halves around the unsupported forward section.
    for(const side of [-1,1]){
      const curve=[[8.137,.298],[8.179,.321],[8.228,.327],[9.27,.31],[9.423,.292],
        [9.423,.277],[8.212,.294],[8.137,.298]].map(([x,r])=>new T.Vector2(r,x))
      const shield=new T.LatheGeometry(curve,18,side>0?-1.433:Math.PI-1.433,2.866).rotateZ(-Math.PI/2)
      add(slide,'steel',shield)
      casting(slide,'armor',8.212,9.332,.097,side*.301,.194,.084,.034)
      for(const x of [8.346,9.183])pin(slide,'trim',x,.098,side*.347,.027,.025,6)
    }
    casting(slide,'steel',10.56,10.997,.289,0,.19,.195,.039)
    band(slide,'recess',10.548,.043,.066,.315,0,12)
    for(const [x,r] of [[2.657,.479],[2.723,.465],[3.742,.439],[4.126,.378],[6.459,.344],[7.834,.307],[9.501,.279],[9.545,.279],[10.938,.296]])
      band(slide,'steel',x,.027,r,0,0,16);
  }
  casting(slide,'steel',-3.35,-1.423,.014,0,1.02,1.208,.205);
  casting(slide,'recess',-3.253,-3.052,.009,0,1.078,1.247,.165);
  casting(slide,'steel',-3.303,-1.73,.529,0,.263,.907,.096);
  casting(slide,'steel',-1.926,-1.313,.552,0,.262,.452,.058);
  // The locking spindle runs between the recuperators to the forward yoke.
  turn(slide,'steel',[[-1.602,.124],[-1.183,.124],[-1.129,.082],[1.819,.082],[1.949,.099],[2.161,.099]],.542,0,far?6:14);
  band(slide,'steel',-1.212,.208,.158,.542,0,far?6:14);
  band(slide,'recess',1.853,.148,.129,.542,0,far?6:14);
  casting(slide,'steel',1.924,2.289,.547,0,.246,.28,.052);
  box(slide,'recess',-2.553,.652,0,1.036,.024,.481);
  if(!far){
    for(let j=0;j<11;j++)box(slide,'steel',-3.015+j*.093,.672,0,.057,.037,.43);
    casting(slide,'steel',-2.383,-2.101,.697,0,.096,.604,.042);
    casting(slide,'steel',-3.089,-2.866,.687,0,.074,.627,.03);
    for(const s of [-1,1]){
      box(slide,'recess',-2.557,.639,s*.338,1.39,.054,.129);
      box(slide,'steel',-2.579,.673,s*.349,1.327,.044,.062);
      for(const x of [-3.164,-2.817,-2.148,-1.935]){
        casting(slide,'steel',x-.066,x+.066,.665,s*.348,.133,.179,.029);
        add(slide,'trim',new T.CylinderGeometry(.032,.032,.024,6),x,.735,s*.348);
      }
      casting(slide,'steel',-3.344,-2.627,.134,s*.632,.673,.19,.062);
      box(slide,'recess',-3.037,.464,s*.622,.453,.025,.118);
      box(slide,'trim',-3.017,.483,s*.623,.274,.018,.056);
    }
  }
  // Two longitudinal rails suspend the cradle beneath the barrel.
  casting(housing,'steel',-2.941,2.326,-.544,0,.292,1.678,.094);
  casting(housing,'recess',-2.37,-1.096,-.035,0,1.164,1.921,.211);
  casting(housing,'steel',-2.26,-1.147,-.041,0,1.15,1.983,.237);
  band(slide,'steel',2.182,.471,.648,0,0,far?10:28);
  band(slide,'recess',1.926,.103,.596);
  turn(slide,'steel',[[2.386,.634],[2.437,.619],[2.531,.541],[2.667,.514],[2.73,.464]],0,0,far?10:24);
  if(!far){
    band(slide,'steel',2.343,.056,.666,0,0,28);
    for(let i=0;i<12;i++){
      const theta=i*tau/12;
      add(slide,'steel',new T.CylinderGeometry(.029,.029,.043,6).rotateZ(Math.PI/2),2.441,.607*Math.sin(theta),.607*Math.cos(theta));
    }
  }
  for(const s of [-1,1]){
    const y=.43,z=.65*s;
    casting(housing,'steel',-2.806,2.246,-.368,.749*s,.378,.269,.077);
    box(housing,'recess',-.349,-.171,.748*s,4.689,.048,.184);
    casting(housing,'steel',-.407,.397,-.071,s*.818,.842,.461,.119);
    pin(housing,'recess',0,0,s*1.03,.398,.461);
    pin(housing,'steel',0,0,s*1.231,.354,.283);
    pin(housing,'trim',0,0,s*1.368,.308,.054);
    pin(housing,'steel',0,0,s*1.394,.259,.052);
    pin(housing,'recess',0,0,s*1.413,.118,.014,8);
    // Fixed pressure bottles and glands. Only the bright piston rods and
    // forward saddle slide with the tube when the gun fires.
    casting(housing,'steel',-2.57,-1.445,.252,z,.655,.694,.147);
    band(housing,'steel',-1.579,.48,.402,y,z,far?8:16);
    band(housing,'recess',-1.317,.118,.375,y,z,far?8:16);
    turn(housing,'steel',[[-1.336,.303],[-1.159,.303],[-.964,.235],[1.061,.235],[1.123,.206],[1.123,0]],y,z,far?8:16);
    turn(housing,'trim',[[-.879,.226],[-.834,.24],[.951,.24],[.978,.222]],y,z,far?8:16);
    for(const x of [-.992,1.082]){
      band(housing,'steel',x,.197,.296,y,z,far?8:16);
      if(!far){
        band(housing,'recess',x-.109,.034,.272,y,z,12);
        band(housing,'steel',x+.117,.051,.254,y,z,12);
      }
    }
    band(housing,'recess',1.227,.158,.19,y,z,far?8:18);
    turn(slide,'trim',[[.47,.109],[1.609,.109],[1.803,.087],[2.152,.087]],y,z,far?8:16);
    casting(slide,'steel',2.05,2.312,.188,s*.49,.602,.322,.091);
    casting(slide,'steel',2.061,2.31,.408,s*.616,.218,.321,.064);
    band(slide,'steel',2.17,.21,.129,y,z,far?8:14);
    if(far)continue;
    for(let j=0;j<10;j++){
      const angle=j*tau/10;
      pin(housing,'trim',Math.sin(angle)*.211,Math.cos(angle)*.211,s*1.418,.019,.004,6);
      add(housing,'trim',new T.CylinderGeometry(.02,.02,.018,6).rotateZ(Math.PI/2),-1.336,y+Math.cos(angle)*.348,z+.348*Math.sin(angle));
    }
    for(const x of [-2.193,-1.85,-1.504,-1.131,-.708,-.329,.056,.492,.951,1.414,1.933]){
      pin(housing,'trim',x,-.363,s*.891,.022,.021,6);
    }
    box(housing,'recess',-1.968,.28,s*.993,.841,.225,.036);
    for(let j=0;j<9;j++)box(housing,'steel',-2.305+j*.083,.28,s*1.017,.041,.194,.029).rotation.z=-.14;
    for(const x of [-2.178,-1.626]){
      box(housing,'steel',x,.463,s*.998,.085,.129,.092);
      pin(housing,'trim',x,.464,s*1.05,.022,.016,6);
    }
    // Cable conduit clipped to the outside of the stationary bearing,
    // leaving the polished return rod free to move.
    for(const x of [-.811,.632]){
      casting(housing,'steel',x-.116,x+.115,.28,s*.871,.334,.214,.033)
      pin(housing,'trim',x,.347,s*.984,.053,.051,6)
    }
    const loom=new T.CatmullRomCurve3([new T.Vector3(-1.507,.497,s*.904),
      new T.Vector3(-.874,.652,s*.937),new T.Vector3(.651,.611,s*.895),new T.Vector3(1.048,.464,s*.891)]);
    add(housing,'rubber',new T.TubeGeometry(loom,13,.042,7,false));
    for(const x of [-.831,.625])box(housing,'steel',x,.536,s*.924,.096,.337,.127);
    // Feed line tucked below each cylinder, secured at both ends.
    const line=new T.CatmullRomCurve3([new T.Vector3(-1.24,.191,s*.838),new T.Vector3(-.889,.049,s*.849),
      new T.Vector3(.735,.052,s*.814),new T.Vector3(1.098,.211,s*.78)]);
    add(housing,'rubber',new T.TubeGeometry(line,16,.031,7,false));
  }
  return housing;
}
