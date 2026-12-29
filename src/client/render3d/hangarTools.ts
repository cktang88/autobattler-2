// Service equipment in metres, ready for the deck builder to place and batch.
// Front of the tug and the high landing of the steps both face local +X.
import * as THREE from 'three';

type Point = [number, number, number];
type Finish = THREE.MeshStandardMaterial;

export function hangarTools(): THREE.Group {
  const root = new THREE.Group();
  const finish = (color: number, roughness = .54, metalness = .36) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const paint = finish(0xc38c30), frame = finish(0x303a42), steel = finish(0x808c90, .37, .72);
  const tire = finish(0x161b20, .89, .04), glass = finish(0x203948, .17, .52);
  const red = finish(0xa54126), lens = finish(0xd7e3dc, .26), oxide = finish(0x38615f);
  const cube = new THREE.BoxGeometry(), cylinder = new THREE.CylinderGeometry(1, 1, 1, 16);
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
    const data: number[] = [], idx: number[] = [];
    const ring = (height: number, inset: number, slope: number) => {
      const a = l/2-inset, b = w/2-inset, c = chamfer-inset/2, front = a-slope;
      return [[-a+c,-b], [-a,-b+c], [-a,b-c], [-a+c,b], [front-c,b], [front,b-c], [front,-b+c], [front-c,-b]]
        .map(([u,v]) => [u,height,v] as Point);
    };
    const bevel = Math.min(.028, h*.2, chamfer*.5);
    const rings = [ring(-h/2, bevel, 0), ring(-h/2+bevel, 0, 0), ring(h/2-bevel, 0, rake), ring(h/2, bevel, rake)];
    function face(points: Point[]) {
      const j = data.length/3;
      for (const p of points) data.push(...p);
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
    geo.setIndex(idx);
    geo.computeVertexNormals();
    piece(g, geo, mat, x, y, z);
  }

  function wheel(g: THREE.Group, x: number, z: number, r: number, width: number) {
    const s = Math.sign(z);
    const drum = (mat: Finish, radius: number, depth: number, offset: number) =>
      rod(g, mat, [x,r,z+offset*s-depth/2], [x,r,z+offset*s+depth/2], radius);
    drum(tire, r, width, 0);
    drum(steel, .64*r, width+.008, 0);
    drum(frame, .49*r, .018, width/2);
    drum(steel, .23*r, .027, width/2);
    if (r < .2) return;
    for (let i = 0; i < 6; i++) {
      const t = i*Math.PI/3;
      box(g, steel, x+.37*r*Math.cos(t), r+.37*r*Math.sin(t), z+s*(width/2+.012), .02, .02, .018);
    }
  }

  // Electric tow tractor. Rear ballast and hitch, central battery cassette,
  // walk-through side steps and an offset driving cab above the front axle.
  const tug = group('tractor');
  shell(tug, frame, 0, .445, 0, 3.4, .49, 1.25, .13);
  shell(tug, paint, -.02, .806, 0, 3.39, .19, 1.88, .16);
  shell(tug, frame, -.03, .912, 0, 3.21, .064, 1.76, .14);
  shell(tug, paint, -1.08, 1.01, 0, 1.14, .19, 1.73, .13);
  shell(tug, frame, -1.07, 1.119, 0, .86, .047, 1.28, .09);
  shell(tug, paint, .66, 1.015, 0, 1.4, .25, 1.6, .09);
  shell(tug, glass, .66, 1.51, 0, 1.36, .79, 1.54, .075, .19);
  shell(tug, frame, .565, 1.91, 0, 1.34, .103, 1.7, .1);
  shell(tug, paint, .56, 1.975, 0, 1.2, .06, 1.57, .1);
  for (const s of signs) {
    for (const x of [-1.11, 1.11]) wheel(tug, x, s*.769, .353, .29);
    box(tug, frame, -.06, .5, s*.747, 1.12, .46, .22);
    box(tug, paint, -.05, .5, s*.861, 1.01, .384, .038);
    box(tug, steel, .09, .285, s*.829, .89, .052, .233);
    box(tug, frame, -.312, .571, s*.884, .19, .046, .019);
    for (const x of [.028,.422]) box(tug, frame, x, 1.518, s*.76, .071, .804, .062);
    rod(tug, paint, [1.295,1.118,s*.728], [1.106,1.911,s*.728], .077, true);
    box(tug, frame, .673, 1.19, s*.77, 1.197, .055, .039);
    box(tug, frame, .553, 1.036, s*.807, .197, .036, .025);
    rod(tug, frame, [1.13,1.785,s*.732], [1.22,1.72,s*.92], .019);
    box(tug, frame, 1.225, 1.65, s*.921, .07, .167, .064);
    box(tug, frame, s*1.655, .446, 0, .235, .249, 1.676);
    box(tug, tire, s*1.788, .45, .591, .023, .172, .322);
    box(tug, tire, s*1.788, .45, -.591, .023, .172, .322);
    box(tug, frame, 1.668, .811, s*.589, .043, .141, .315);
    box(tug, lens, 1.693, .821, s*.59, .017, .073, .231);
    box(tug, red, -1.719, .806, s*.661, .03, .082, .219);
    box(tug, steel, -1.727, .455+s*.099, 0, .135, .046, .213);
  }
  rod(tug, steel, [-1.762,.295,0], [-1.762,.631,0], .029);
  for (let j = -3; j <= 3; j++) box(tug, frame, 1.676, .812, j*.077, .028, .122, .036);
  rod(tug, frame, [.189,1.99,.435], [.189,2.046,.435], .095);
  rod(tug, paint, [.189,2.046,.435], [.189,2.157,.435], .074);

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
    box(stairs, paint, 1.02,1.805,z,.877,.12,.033);
  }
  for (const x of [-1.395,.614,1.409]) box(stairs, frame, x,.211,0,.084,.082,1);
  for (let i = 0; i < 8; i++) {
    box(stairs, steel, -1.358+i*.253,.266+i*.183,0,.269,.048,.986);
    box(stairs, paint, -1.486+i*.253,.277+i*.183,0,.026,.043,.992);
  }
  box(stairs, frame, 1.007,1.69,0,.976,.087,1.084);
  box(stairs, steel, 1.007,1.747,0,.967,.035,.964);
  return root;
}
