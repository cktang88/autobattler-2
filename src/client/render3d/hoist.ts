import * as T from 'three';

// Double-girder rolling portal. Dimensions in service deck radii, +Z towards
// the bay. The trolley is parked to port to leave the vehicle outline clear.
// Both the deck reflection and the lens scatter use the real centre
// of each row of work lamps, in coordinates local to the moving portal.
const front = (y:number)=>.319-.12*y;
// On the upper strap, above the line of a parked mech's armament.
// Follow the rake of the trestle so the shoe still bears on its flange.
const lampY=.837;
export const bayLamp = { x:1.199, y:lampY, z:front(lampY)+.044 };

export function hoist(): T.Group {
  const root = new T.Group();
  const oxide=0x754128, orange=0xac6028, lip=0xd78942, yellow=0xd49b37;
  const steel=0x687583, cable=0x353f46, black=0x18202a, alloy=0xacb5ae, amber=0xf49a3f;
  const flood=0xffd697;
  const paints=new Map<number,T.MeshStandardMaterial>();
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,10,1,false,Math.PI/10);
  for(const color of [oxide,orange,lip,yellow,steel,cable,black,alloy,amber,flood]){
    const metal=color===steel||color===alloy;
    const mat=new T.MeshStandardMaterial({
      color,metalness:metal?.86:color===cable?.5:.21,
      roughness:metal?.323:color===orange?.46:.57
    });
    if(color===amber)mat.userData.luminous=1.86;
    if(color===flood)mat.userData.luminous=2.6;
    paints.set(color,mat);
  }
  function piece(geo: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    const mesh = new T.Mesh(geo, paints.get(color)!);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = piece(cube, c, x,y,z);
    mesh.scale.set(w,h,d);
    return mesh;
  }
  function drum(c: number, x: number, y: number, z: number, r: number, width: number) {
    const mesh = piece(round,c,x,y,z);
    mesh.scale.set(r,width,r);
    mesh.rotation.z = Math.PI / 2;
    return mesh;
  }
  function warning(x: number, y: number, z: number) {
    box(yellow,x,y,z,.132,.086,.01);
    for (const dx of [-.041,0,.041]) box(black,x+dx,y,z+.006,.021,.088,.004).rotation.z = -.39;
  }

  for (const side of [-1,1]) {
    const x = side * 1.28;
    // Wide wheelbase, flanged steel legs, transverse ties and knee braces.
    box(black,x,.073,0,.156,.083,.68);
    box(oxide,x,.123,0,.169,.022,.647);
    for (const face of [-1,1]) {
      const z = face * .256;
      drum(black,x,.049,z,.049,.153);
      drum(steel,x,.049,z,.028,.168);
      box(steel,x,.065,.341*face,.117,.066,.043);
      box(orange,x,.807,.169*face,.103,1.39,.071).rotation.x = -.12*face;
      for (const k of [-1,1]) {
        box(k === face ? lip : oxide,x,.807,.169*face+k*.035,.126,1.39,.012).rotation.x = -.12*face;
      }
      box(cable,x,.189,.244*face,.141,.119,.099).rotation.x = -.12*face;
    }
    // Gearmotors sit beside the travelling wheels. Raised bearing
    // caps and an end stop flank the recessed lower buffer.
    for (const dz of [-.256,.256]) {
      drum(black,x+side*.093,.072,dz,.044,.055);
      drum(steel,x+side*.123,.072,dz,.035,.009);
      drum(oxide,x+side*.13,.072,dz,.023,.008);
    }
    box(black,x,.079,.366,.096,.043,.021);
    box(steel,x,.094,.379,.077,.006,.009);
    warning(x,.184,.299);
    // Lower drive enclosure, inspection door and protected travel light.
    box(cable,x,.361,.241,.173,.206,.086);
    box(oxide,x,.364,.277,.156,.19,.032);
    box(orange,x,.376,.294,.134,.146,.018);
    box(black,x,.321,.307,.094,.023,.013);
    box(amber,x,.321,.314,.072,.009,.005);
    for(const u of [-1,1]){
      box(steel,x+u*.069,.358,.29,.014,.113,.031);
      box(steel,x+u*.045,.258,.286,.017,.064,.023);
      box(black,x+u*.029,.132,.332,.03,.027,.028);
    }
    box(steel,x,.449,.296,.082,.009,.026);
    // Vented switchgear with captive lever, latch and door-edge seal.
    for(let i=0;i<5;i++)box(black,x-side*.01,.384+i*.01,.304,.076,.004,.004);
    box(alloy,x+side*.048,.37,.308,.009,.034,.008);
    box(cable,x-side*.016,.362,.306,.064,.022,.006);
    box(alloy,x-side*.016,.362,.31,.052,.012,.003);
    // Service access along the front flange. The two lines bend
    // round the distribution box. The flange straps hold them clear.
    for(const u of [-1,1]){
      const px=x+side*(.039+u*.009);
      box(u>0?cable:steel,px,.966,front(.966),.01,1.02,.011).rotation.x=-.12;
    }
    for(const y of [.482,.721,.951,1.19,1.391]){
      box(oxide,x,y,front(y)-.004,.142,.029,.026).rotation.x=-.12;
      box(lip,x,y+.011,front(y)+.01,.147,.006,.01).rotation.x=-.12;
      for (const u of [-1,1]) {
        drum(steel,x+u*.072,y,front(y)-.008,.012,.012);
      }
    }
    // Corner flood, pitched ahead of the front axle to illuminate
    // the approach. Two banks of warm lamps within a deep eyebrow.
    const lx=side*bayLamp.x, ly=bayLamp.y, lz=bayLamp.z;
    box(oxide,x,ly+.026,lz-.065,.144,.114,.039).rotation.x=-.12;
    box(steel,lx,ly+.013,lz-.047,.204,.033,.049);
    box(black,lx,ly,lz-.021,.217,.08,.052).rotation.x=.491;
    box(orange,lx,ly+.043,lz-.007,.223,.012,.077).rotation.x=.12;
    for(const u of [-1,1]){
      box(steel,lx+u*.05,ly,lz,.096,.043,.011).rotation.x=.491;
      box(flood,lx+u*.05,ly-.004,lz+.007,.081,.029,.008).rotation.x=.491;
      box(cable,lx+u*.107,ly,lz-.011,.011,.085,.073).rotation.x=.491;
    }
    // A separate guide track and bus bar rise inside each channel.
    box(cable,x-side*.058,.832,.161,.019,1.306,.022).rotation.x=-.12;
    box(steel,x-side*.049,.844,.194,.014,1.26,.014).rotation.x=-.12;
    for (const y of [.44,.913,1.392]) {
      box(oxide,x,y,0,.094,.053,.539-.24*y);
      box(lip,x,y+.027,0,.107,.008,.539-.24*y);
    }
    // Braced openings in each trestle, clear of the cable ladder.
    for(let i=0;i<2;i++){
      const y=.68+i*.47, span=.497-.24*y;
      for(const k of [-1,1]){
        box(k===1?orange:oxide,x+k*.019,y,0,.026,Math.hypot(.43,span),.039)
          .rotation.x=k*Math.atan2(span,.43);
      }
    }
    box(orange,side*1.113,1.318,0,.071,.541,.088).rotation.z = side*.748;
    box(steel,x,1.447,0,.18,.075,.347);
    box(black,x,1.41,0,.126,.031,.357);
    box(alloy,x,1.416,.182,.094,.016,.009);

    // Two fabricated plate girders with a dark running surface for the trolley.
    const z = side*.093;
    box(side > 0 ? orange : oxide,0,1.55,z,2.739,.136,.048);
    box(oxide,0,1.48,z,2.76,.021,.092);
    box(lip,0,1.621,z,2.76,.017,.093);
    box(steel,0,1.639,z,2.744,.022,.026);
    for (let i=-5; i<=5; i++) box(oxide,.253*i,1.55,z+side*.034,.014,.123,.024);
    warning(1.128*side,1.55,.122);
  }

  // Guarded rear service walk and the access ladder outside the right leg.
  box(cable,0,1.49,-.187,2.736,.03,.138);
  for (const y of [1.565,1.642]) box(yellow,0,y,-.249,2.766,.008,.009);
  for (let i=-6; i<=6; i++) box(yellow,.23*i,1.565,-.249,.009,.163,.009);
  for (const x of [1.369,1.445]) box(steel,x,.85,-.181,.012,1.589,.013);
  for (let i=0;i<19;i++) box(alloy,1.407,.164+i*.071,-.181,.073,.01,.01);
  for (const y of [.135,.912,1.493]) box(cable,1.371,y,-.181,.151,.03,.045);

  // Trolley chassis, drum, gearbox, guards, end stops and hanging reeving.
  const tx=-.688;
  // A festoon cable pays out as the trolley rolls to starboard. Keep
  // these slack loops clear of the straight, load-bearing falls.
  const stops=[-1.177,-1.068,-.947,-.808];
  for(let j=1;j<stops.length;j++){
    const x=stops[j-1],z=.154;
    const c=new T.CubicBezierCurve3(
      new T.Vector3(x,1.591,z),new T.Vector3(x,1.281,z),
      new T.Vector3(stops[j],1.287,z),new T.Vector3(stops[j],1.594,z)
    );
    piece(new T.TubeGeometry(c,9,.005,4,false),black,0,0,0);
    box(cable,x,1.609,z,.041,.047,.022);
  }
  box(steel,-.943,1.637,.142,.588,.009,.023);
  box(black,tx,1.675,0,.40,.054,.29);
  drum(cable,tx,1.745,0,.059,.233);
  box(steel,tx-.155,1.739,0,.103,.107,.156);
  box(orange,tx+.153,1.742,0,.105,.094,.116);
  for (const side of [-1,1]) {
    drum(oxide,tx+side*.093,1.745,0,.077,.019);
    box(orange,tx+side*.142,1.652,.148,.125,.09,.028);
    box(black,tx+side*.142,1.656,.167,.062,.034,.013);
    box(black,side*1.313,1.659,0,.052,.068,.255);
    for(const dz of [-.034,.034]){
      box(cable,tx+side*.062,1.332,dz,.007,.794,.007).rotation.z=-side*.038;
    }
    box(amber,tx+side*.14,1.659,.175,.044,.011,.006);
  }

  // A clevis covers both return sheaves. A swivel thrust stack carries
  // the stem of the open hook. The spring latch closes against its point.
  const pin=.963;
  box(black,tx,pin,0,.102,.118,.079);
  for(const side of [-1,1]){
    const guard=new T.Shape();
    guard.moveTo(-.076,.041); guard.lineTo(-.056,.068); guard.lineTo(.053,.068);
    guard.lineTo(.076,.04); guard.lineTo(.069,-.032); guard.lineTo(.034,-.086);
    guard.lineTo(-.034,-.086); guard.lineTo(-.069,-.032); guard.closePath();
    piece(new T.ExtrudeGeometry(guard,{depth:.013,bevelEnabled:false}),orange,tx,pin,side*.052-.006);
    const sheave=piece(round,steel,tx,pin,side*.033);
    sheave.rotation.x=Math.PI/2;
    sheave.scale.set(.053,.019,.053);
    const flange=piece(round,cable,tx,pin,side*.061);
    flange.rotation.x=Math.PI/2;
    flange.scale.set(.029,.012,.029);
    const nut=piece(round,alloy,tx,pin,side*.069);
    nut.rotation.x=Math.PI/2;
    nut.scale.set(.017,.009,.017);
  }
  for(const [h,r,w,m] of [[.88,.032,.039,cable],[.867,.038,.011,alloy],[.849,.024,.023,steel]]){
    piece(round,m,tx,h,0).scale.set(r,w,r);
  }
  // Uneven forgings put the most stock at the shoulder and lower bend,
  // tapering the point to take a shackle. The gap is real from both faces.
  const path=new T.CatmullRomCurve3([
    new T.Vector3(0,.848,0),new T.Vector3(-.009,.831,0),
    new T.Vector3(-.044,.795,0),new T.Vector3(-.043,.754,0),
    new T.Vector3(-.008,.733,0),new T.Vector3(.031,.743,0),
    new T.Vector3(.052,.779,0),new T.Vector3(.051,.801,0)
  ]);
  const hook=new T.TubeGeometry(path,18,1,7,false);
  const p=hook.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=Math.floor(i/8)/18;
    const center=path.getPointAt(u);
    const r=.017+.004*Math.sin(Math.PI*u)-.013*Math.pow(u,4);
    p.setXYZ(i,center.x+r*(p.getX(i)-center.x),center.y+r*(p.getY(i)-center.y),.85*r*p.getZ(i));
  }
  hook.computeVertexNormals();
  piece(hook,steel,tx,0,0);
  box(alloy,tx+.027,.813,0,.059,.007,.015).rotation.z=-.586;
  return root;
}
