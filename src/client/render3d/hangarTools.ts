// Service equipment in metres, ready for the deck builder to place and batch.
// Front of the tug and the high landing of the steps both face local +X.
import * as THREE from 'three';

type Point = [number, number, number];
type Finish = THREE.MeshStandardMaterial;

export function hangarTools(): THREE.Group {
  const root = new THREE.Group();
  const finish = (color: number, roughness = .54, metalness = .36) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const paint = finish(0xc38735,.52,.14), frame = finish(0x303942,.53,.32);
  const rim = finish(0x788388,.31,.78), steel = finish(0x818b8f,.35,.74);
  const tire = finish(0x1b1e20,.89,.03), glass = finish(0x273d49,.135,.35);
  const red = finish(0xad4527,.32,.18), oxide = finish(0x3a6662,.59,.16);
  const enamel = finish(0x9b9e94,.38,.09), dark = finish(0x21272a,.43,.42);
  const lens = finish(0xd4e5da,.24,.09), amber = finish(0xe88929,.26,.05);
  lens.userData.luminous = .67;
  amber.userData.luminous = .38;
  const cube = new THREE.BoxGeometry(), cylinder = new THREE.CylinderGeometry(1, 1, 1, 7);
  const vertical = new THREE.Vector3(0, 1, 0);
  const signs = [-1, 1];
  function group(name: string) {
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    return g;
  }
  function piece(g: THREE.Group, geo: THREE.BufferGeometry, mat: Finish, x: number, y: number, z: number) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  }
  function box(g: THREE.Group, mat: Finish, x: number, y: number, z: number, l: number, h: number, w: number) {
    const m = piece(g, cube, mat, x, y, z);
    m.scale.set(l, h, w);
    return m;
  }
  function rod(g: THREE.Group, mat: Finish, a: Point, b: Point, r: number, rectangular = false) {
    const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const m = piece(g, rectangular ? cube : cylinder, mat, (a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2);
    m.scale.set(r, d.length(), r);
    m.quaternion.setFromUnitVectors(vertical, d.normalize());
  }
  // Folded sheet enclosures, including a raked windscreen. Independent face
  // normals keep broad panels planar and the return edges crisp.
  function shell(g: THREE.Group, mat: Finish, x: number, y: number, z: number,
    l: number, h: number, w: number, chamfer: number, rake = 0) {
    const data: number[] = [], idx: number[] = [], tint: number[] = [];
    const ring = (height: number, inset: number, slope: number) => {
      const a = l/2-inset, b = w/2-inset, c = chamfer-inset/2, front = a-slope;
      return [[-a+c,-b], [-a,-b+c], [-a,b-c], [-a+c,b], [front-c,b], [front,b-c], [front,-b+c], [front-c,-b]]
        .map(([u,v]) => [u,height,v] as Point);
    };
    const bevel = Math.min(.028, h*.2, chamfer*.5);
    const rings = [ring(-h/2, bevel, 0), ring(-h/2+bevel, 0, 0), ring(h/2-bevel, 0, rake), ring(h/2, bevel, rake)];
    function face(points: Point[]) {
      const j = data.length/3;
      for (const p of points) {
        data.push(...p);
        // The lower return catches very little sky, especially through
        // the laminated screen. Bright shoulders pick up a narrow rim.
        const t = .5+p[1]/h;
        const f = mat===glass ? .23+1.48*t : t<.01?.41:t>.986?1.12:.66+t*.35;
        tint.push(f,f,f);
      }
      for (let i = 2; i < points.length; i++) idx.push(j, j+i-1, j+i);
    }
    for (let n = 0; n < 3; n++) for (let i = 0; i < 8; i++) {
      const j = (i+1)%8;
      face([rings[n][i], rings[n][j], rings[n+1][j], rings[n+1][i]]);
    }
    face(rings[0].reverse());
    face(rings[3]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(tint,3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    piece(g, geo, mat, x, y, z);
  }

  // A thick shoulder rolls down to the bead. Recess the dished wheel
  // centre and leave the axle proud of the hub rather than the tire.
  function wheel(g: THREE.Group, x: number, z: number, r: number, width: number) {
    const s = Math.sign(z), large = r>.2;
    const turn = (mat: Finish, profile:number[][]) => {
      const shape = profile.map(([u,d]) => new THREE.Vector2(r*u,width*d));
      const wheel = piece(g,new THREE.LatheGeometry(shape,large?18:r>.12?14:10),mat,x,r,z);
      wheel.rotation.x = s*Math.PI/2;
    };
    if(!large) {
      turn(tire,[[.41,-.5],[.96,-.48],[1,.34],[.93,.5],[.36,.5]]);
      turn(steel,[[.42,-.44],[.43,.49],[0,.51]]);
      return;
    }
    turn(tire,[[.62,-.46],[.91,-.49],[1,-.32],[1,.32],[.935,.49],[.78,.529],[.618,.45]]);
    turn(rim,[[.64,.415],[.64,.478],[.58,.488],[.538,.302],[.396,.25],[.31,.387],[0,.387]]);
    rod(g,frame,[x,r,z+s*width*.328],[x,r,z+s*width*.492],r*.241);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3;
      box(g,steel,x+.387*r*Math.cos(a),r+.387*r*Math.sin(a),z+s*width*.316,.035,.035,.031)
        .rotation.z=a;
    }
  }

  // A short wheelbase electric tug. The cab sits over the steering axle,
  // with the battery and air-cooled inverter below the rear counterweight.
  const tug=group('tractor');
  shell(tug,frame,0,.422,0,3.397,.502,1.249,.142);
  shell(tug,dark,-.026,.772,0,3.404,.109,1.809,.143);
  shell(tug,enamel,-.02,.862,0,3.372,.126,1.848,.113);
  shell(tug,frame,-1.113,.961,0,1.105,.086,1.716,.132);
  shell(tug,enamel,-1.132,1.062,0,1.115,.17,1.708,.156,.129);
  box(tug,dark,-1.138,1.147,0,.776,.013,1.252);
  for(const s of signs) {
    box(tug,rim,-1.137,1.16,s*.633,.834,.029,.025);
    box(tug,frame,-1.279,1.161,s*.719,.209,.033,.031);
  }
  for(let j=0;j<11;j++)box(tug,frame,-1.485+j*.069,1.16,0,.032,.016,1.198).rotation.z=-.29;

  // Side glazing reaches the footwell. The glass is a separate raked
  // windscreen, hemmed between the black seals of both A-pillars.
  shell(tug,frame,.535,1.009,0,1.737,.237,1.654,.121,.07);
  shell(tug,glass,.515,1.46,0,1.551,.846,1.625,.082,.231);
  shell(tug,dark,.421,1.889,0,1.485,.105,1.694,.083);
  shell(tug,enamel,.436,1.951,0,1.461,.071,1.69,.106,.035);
  shell(tug,frame,.603,.865,0,1.091,.279,1.8,.1);
  for(const s of signs) {
    for (const x of [-1.115,1.076]) wheel(tug,x,s*.744,.355,.285);
    box(tug,dark,-.029,.454,s*.753,1.248,.584,.227);
    box(tug,enamel,-.074,.553,s*.846,1.185,.291,.11);
    box(tug,frame,-.113,.627,s*.903,.203,.035,.015);
    box(tug,dark,.165,.55,s*.903,.027,.286,.019);
    box(tug,amber,-.538,.617,s*.909,.082,.026,.022);
    box(tug,steel,-.333,.499,s*.907,.086,.043,.019);
    for(let j=0;j<4;j++){
      const x=.216+.063*j;
      box(tug,frame,x,.515,s*.905,.036,.124,.018).rotation.z=-.24;
    }
    box(tug,steel,.106,.236,s*.847,.901,.043,.222);
    box(tug,dark,.125,.26,s*.885,.795,.015,.126);
    box(tug,paint,-1.151,.857,s*.925,.44,.079,.022);
    box(tug,frame,.461,1.094,s*.817,1.4,.041,.045);
    box(tug,frame,-.221,1.432,s*.81,.069,.877,.074);
    box(tug,frame,.098,1.424,s*.815,.039,.841,.034);
    box(tug,steel,-.075,1.088,s*.851,.194,.027,.026);
    box(tug,dark,.613,1.267,s*.806,1.055,.032,.044);
    box(tug,frame,.727,1.536,s*.816,.036,.585,.038);
    box(tug,steel,.651,1.296,s*.829,.133,.023,.023);
    box(tug,frame,.221,1.162,s*.829,.125,.036,.038);
    box(tug,enamel,.567,1.045,s*.894,.921,.039,.027);
    box(tug,paint,.953,1.043,s*.901,.166,.046,.029);
    box(tug,dark,-.344,1.149,s*.716,.091,.391,.091);
    rod(tug,frame,[1.245,1.066,s*.779],[1.025,1.866,s*.779],.091,true);
    rod(tug,enamel,[1.26,1.12,s*.735],[1.068,1.815,s*.735],.082,true);
    // Stand-off mirror, side grab iron and external screen wiper.
    rod(tug,frame,[1.081,1.663,s*.781],[1.143,1.616,s*1.022],.019,true);
    box(tug,dark,1.152,1.586,s*1.012,.046,.186,.114).rotation.y=s*.102;
    rod(tug,steel,[-.328,1.058,s*.817],[-.328,1.462,s*.817],.019);
    for(const y of [1.058,1.462])box(tug,frame,-.338,y,s*.817,.197,.031,.029);
    rod(tug,dark,[1.296,1.108,s*.425],[1.19,1.473,s*.195],.026,true);
    rod(tug,dark,[1.232,1.361,s*.435],[1.165,1.596,s*.038],.021,true);
    // Work lights, tractive coupling pad and replaceable corner buffers.
    for(const end of [-1,1]){
      box(tug,enamel,end*1.568,.654,s*.602,.258,.641,.458);
      box(tug,tire,end*1.726,.431,s*.569,.092,.249,.434);
      box(tug,frame,end*1.702,.855,s*.61,.057,.205,.371);
      box(tug,end===1?lens:red,end*1.737,.881,s*.58,.024,.081,.189);
      box(tug,amber,end*1.737,.876,s*.739,.023,.082,.058);
    }
    box(tug,steel,-1.723,.451+s*.102,0,.143,.047,.226);
    box(tug,paint,1.723,.47,s*.339,.029,.2,.067).rotation.x=-s*.314;
  }
  // Removable grille, windscreen scuttle and an inset steel towing pin.
  box(tug,dark,1.568,.686,0,.25,.635,.902);
  box(tug,enamel,1.438,1.039,0,.472,.12,1.58);
  for(let i=0;i<5;i++)box(tug,rim,1.696,.666+i*.063,0,.047,.026,.741).rotation.z=.216;
  for(const s of signs)box(tug,steel,1.735,.433,s*.104,.168,.166,.044);
  rod(tug,frame,[1.777,.432,-.122],[1.777,.432,.122],.028);
  rod(tug,steel,[-1.762,.293,0],[-1.762,.631,0],.029);
  box(tug,frame,-1.626,.65,0,.216,.459,1.056);
  box(tug,dark,.436,1.99,0,.754,.032,1.055);
  box(tug,frame,.45,2.013,0,.521,.038,1.013);
  for(const s of signs)box(tug,lens,1.158,1.91,s*.508,.034,.032,.201);
  rod(tug,dark,[.096,1.983,.588],[.096,2.03,.588],.077);
  rod(tug,amber,[.096,2.03,.588],[.096,2.124,.588],.061);
  rod(tug,dark,[-.105,1.972,-.644],[-.105,2.045,-.644],.045);
  rod(tug,frame,[-.105,2.045,-.644],[-.172,2.293,-.644],.009,true);

  // Portable arc welder with a gas bottle under restraint and coiled leads.
  const cart = group('cart');
  shell(cart, frame, 0, .263, 0, 1.253, .108, .645, .071);
  shell(cart, paint, .197, .543, 0, .808, .451, .561, .074);
  shell(cart, frame, .188, .791, 0, .826, .075, .579, .046);
  box(cart, frame, .603, .589, 0, .033, .265, .39);
  box(cart, oxide, .625, .638, 0, .021, .078, .265);
  for (const s of signs) {
    wheel(cart, -.417, s*.343, .192, .083);
    wheel(cart, .508, s*.234, .081, .062);
    box(cart, steel, .508, .186, s*.234, .083, .084, .095);
    rod(cart, steel, [.615,.534,s*.111], [.646,.534,s*.111], .032);
    rod(cart, frame, [-.57,.286,s*.184], [-.57,1.028,s*.184], .022);
    for (let j = 0; j < 5; j++) box(cart, frame, .21+j*.059, .528, s*.285, .029, .198, .017);
  }
  rod(cart, steel, [-.57,1.028,-.184], [-.57,1.028,.184], .024);
  rod(cart, oxide, [-.416,.316,0], [-.416,1.113,0], .135);
  piece(cart, new THREE.SphereGeometry(.135, 12, 8), oxide, -.416,1.112,0);
  rod(cart, steel, [-.416,1.23,0], [-.416,1.328,0], .047);
  rod(cart, red, [-.416,1.318,0], [-.416,1.343,0], .066);
  rod(cart, steel, [-.416,.86,0], [-.416,.918,0], .141);
  box(cart, frame, -.558, .887, 0, .054, .065, .376);
  const coil = new THREE.TorusGeometry(.18,.017,6,24);
  for (let j = 0; j < 3; j++) piece(cart, coil, tire, .002,.571,.315+.031*j);
  box(cart, steel, 0,.732,.34,.052,.031,.139);

  // Gas regulator, return line and the canted torch in its own holster.
  rod(cart,frame,[-.416,1.269,0],[-.416,1.269,.177],.034);
  rod(cart,rim,[-.416,1.311,.133],[-.416,1.311,.166],.061);
  rod(cart,enamel,[-.416,1.311,.167],[-.416,1.311,.182],.051);
  rod(cart,dark,[-.416,1.309,.183],[-.438,1.334,.183],.006,true);
  rod(cart,steel,[-.416,1.269,.136],[-.465,1.247,.203],.018);
  const line=new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.459,1.248,.202),new THREE.Vector3(-.587,1.169,.247),
    new THREE.Vector3(-.614,.776,.263),new THREE.Vector3(-.462,.47,.258),
    new THREE.Vector3(-.21,.445,.115)
  ]);
  piece(cart,new THREE.TubeGeometry(line,13,.013,5,false),tire,-.002,0,0);
  for(const s of signs){
    box(cart,frame,-.497,.467,s*.141,.148,.246,.023);
    box(cart,rim,-.514,.533,s*.141,.061,.027,.041);
    box(cart,rim,.43,.589,s*.284,.029,.327,.019);
    box(cart,dark,-.084,.587,s*.284,.053,.251,.032);
  }
  box(cart,dark,.45,.679,.331,.092,.105,.132).rotation.z=-.33;
  rod(cart,frame,[.43,.665,.344],[.489,.849,.344],.03);
  rod(cart,rim,[.489,.849,.344],[.568,.879,.344],.021);
  box(cart,red,.482,.796,.344,.027,.057,.07).rotation.z=-.29;
  box(cart,amber,.639,.721,.074,.018,.029,.059);
  box(cart,steel,.212,.839,0,.413,.033,.088);
  box(cart,dark,.211,.863,0,.297,.046,.052);

  // Mobile service stairs. Open risers, paired stringers and braced uprights
  // for the cantilevered top landing. No rear wall across the exit.
  const stairs = group('stairs');
  for (const s of signs) {
    const z = s*.503;
    box(stairs, frame, 0,.211,z,2.972,.081,.083);
    for (const x of [-1.357,1.357]) {
      wheel(stairs, x, z, .084,.06);
      box(stairs, steel, x,.153,z,.094,.08,.094);
    }
    rod(stairs, frame, [-1.44,.206,z],[.632,1.733,z],.099,true);
    rod(stairs, steel, [-.891,.218,z],[.586,1.65,z],.044,true);
    rod(stairs, steel, [1.409,.228,z],[.635,1.689,z],.043,true);
    for (const x of [.61,1.415]) box(stairs, frame, x,.958,z,.083,1.54,.083);
    for (const [x,y] of [[-1.385,.25],[-.387,.98],[.61,1.71],[1.415,1.71]])
      rod(stairs, paint, [x,y-.06,z],[x,y+1.052,z],.024);
    for (const y of [.56,1.052]) {
      rod(stairs, paint, [-1.385,.25+y,z],[.61,1.71+y,z],.023);
      rod(stairs, paint, [.61,1.71+y,z],[1.415,1.71+y,z],.023);
    }
    box(stairs,paint,1.02,1.805,z,.877,.12,.033);
    // Swaged shoes brace the handrail joints. The upper rail turns
    // back on itself at the foot of the stair, clear of the exit.
    for(const [x,y] of [[-1.385,.25],[-.387,.98],[.61,1.71],[1.415,1.71]]){
      box(stairs,rim,x,y+.064,z,.071,.135,.071);
      box(stairs,frame,x,y+.096,z+s*.035,.028,.028,.018);
    }
    rod(stairs,paint,[-1.38,.805,z],[-1.486,.859,z],.024);
    rod(stairs,paint,[-1.486,.859,z],[-1.486,1.167,z],.024);
    rod(stairs,paint,[-1.486,1.167,z],[-1.385,1.302,z],.024);
    rod(stairs,frame,[.608,.428,z],[1.4,1.391,z],.037,true);
    rod(stairs,steel,[.911,.797,z],[1.222,1.161,z],.057,true);
    box(stairs,dark,1.381,1.79,z,.147,.16,.068);
    box(stairs,frame,-1.364,.188,z,.21,.109,.097);
    box(stairs,red,-1.462,.15,z+s*.058,.095,.043,.049);
    box(stairs,frame,1.342,.188,z,.213,.109,.099);
  }
  for (const x of [-1.395,.614,1.409]) box(stairs, frame, x,.211,0,.084,.082,1);
  for (let i = 0; i < 8; i++) {
    box(stairs, steel, -1.358+i*.253,.266+i*.183,0,.269,.048,.986);
    box(stairs,paint,-1.486+i*.253,.277+i*.183,0,.026,.043,.992);
    box(stairs,frame,-1.396+i*.253,.293+i*.183,0,.112,.009,.912);
  }
  box(stairs, frame, 1.007,1.69,0,.976,.087,1.084);
  box(stairs, steel, 1.007,1.747,0,.967,.035,.964);
  for(let j=0;j<5;j++)box(stairs,frame,.68+.164*j,1.766,0,.106,.008,.9);
  rod(stairs,frame,[.611,.228,.5],[.611,1.661,-.5],.043,true);
  return root;
}
