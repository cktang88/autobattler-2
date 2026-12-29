import * as T from 'three';

// Double-girder rolling portal. Dimensions in service deck radii, +Z towards
// the bay. The trolley is parked to port to leave the vehicle outline clear.
export function hoist(): T.Group {
  const root = new T.Group();
  const oxide = 0x9f461f, orange = 0xd46927, lip = 0xec9036, yellow = 0xe9ae48;
  const steel = 0x515e67, cable = 0x333e46, black = 0x18202a, alloy = 0x99a7a7;
  const paints = new Map<number, T.MeshBasicMaterial>();
  const cube = new T.BoxGeometry(), round = new T.CylinderGeometry(1, 1, 1, 12);
  function piece(geo: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    if (!paints.has(color)) paints.set(color, new T.MeshBasicMaterial({color}));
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
    warning(x,.184,.299);
    for (const y of [.44,.913,1.392]) {
      box(oxide,x,y,0,.094,.053,.539-.24*y);
      box(lip,x,y+.027,0,.107,.008,.539-.24*y);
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
  const tx = -.839;
  box(black,tx,1.675,0,.40,.054,.29);
  drum(cable,tx,1.745,0,.059,.233);
  box(steel,tx-.155,1.739,0,.103,.107,.156);
  box(orange,tx+.153,1.742,0,.105,.094,.116);
  for (const side of [-1,1]) {
    drum(oxide,tx+side*.093,1.745,0,.077,.019);
    box(orange,tx+side*.142,1.652,.148,.125,.09,.028);
    box(black,tx+side*.142,1.656,.167,.062,.034,.013);
    box(black,side*1.313,1.659,0,.052,.068,.255);
    for (const dz of [-.032,.032]) {
      box(cable,tx+side*.059,1.425,dz,.007,.57,.007).rotation.z = -side*.048;
    }
  }
  // Swivel block with two cheek plates, transverse axle and an open forged hook.
  box(black,tx,1.129,0,.118,.114,.092);
  for (const dz of [-.049,.049]) box(orange,tx,1.129,dz,.136,.118,.022);
  warning(tx,1.128,.062);
  drum(steel,tx,1.144,0,.024,.151);
  box(cable,tx,1.049,0,.043,.064,.043);
  const hook = new T.TorusGeometry(.048,.013,6,16,Math.PI*1.49);
  piece(hook,steel,tx,.981,0).rotation.z = Math.PI*.5;
  box(steel,tx+.047,.994,0,.021,.041,.023).rotation.z = .24;
  box(alloy,tx+.02,1.015,0,.048,.006,.008).rotation.z = -.39;
  return root;
}
