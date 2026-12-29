import * as THREE from 'three';

type Point = [x: number, y: number, z: number];
type Section = [y: number, halfWidth: number, halfDepth: number, offsetZ?: number];
type Cloth = THREE.MeshStandardMaterial;
const v = (p: Point) => new THREE.Vector3(...p);
const up = new THREE.Vector3(0, 1, 0);

// Elliptical sections let a sleeve taper into its cuff and a boot widen at
// the toe. Duplicate cap rims so the cut ends don't round the side normals.
function shell(rows: Section[], n = 10) {
  const positions: number[] = [], indices: number[] = [], uv: number[] = [];
  function ring([y, w, d, z = 0]: Section, t: number) {
    for (let j = 0; j < n; j++) {
      const a = j * 2 * Math.PI / n;
      positions.push(Math.sin(a) * w, y, z + Math.cos(a) * d);
      uv.push(j / n, t);
    }
  }
  rows.forEach((row, i) => {
    ring(row, i / (rows.length - 1));
    if (!i) return;
    const base = n * (i - 1);
    for (let j = 0; j < n; j++) {
      const a = base + j, b = base + (j + 1) % n;
      indices.push(a, b, a + n, a + n, b, b + n);
    }
  });
  const lo = n * rows.length, hi = lo + n;
  ring(rows[0], 0);
  ring(rows[rows.length - 1], 1);
  for (let j = 1; j < n - 1; j++) indices.push(lo, lo+j+1, lo+j, hi, hi+j, hi+j+1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Three independently placeable, +Z-facing deck crew. Dimensions in metres. */
export function hangarCrew(): THREE.Group {
  const crew = new THREE.Group();
  const paint = (color: number, roughness = .8, metalness = .02) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const suit = paint(0x394047), panels = paint(0x535855), gloves = paint(0x232628);
  const vest = paint(0xc18131), helmet = paint(0xdea346, .47), tape = paint(0xbabcae, .46);
  const visor = paint(0x162a34, .17, .58), edging = paint(0x171a1f), display = paint(0x68b8bc, .32);
  const box = new THREE.BoxGeometry(), ball = new THREE.SphereGeometry(1, 10, 7);
  function part(parent: THREE.Group, geo: THREE.BufferGeometry, cloth: Cloth, p: Point, size?: Point) {
    const m = new THREE.Mesh(geo, cloth);
    m.position.set(...p);
    if (size) m.scale.set(...size);
    parent.add(m);
    return m;
  }
  function section(parent: THREE.Group, cloth: Cloth, rows: Section[], p: Point = [0,0,0], n = 10) {
    return part(parent, shell(rows, n), cloth, p);
  }
  // Local +Y runs along the bone from proximal to distal joint.
  function bone(parent: THREE.Group, a: Point, b: Point) {
    const g = new THREE.Group();
    g.position.set(...a);
    const axis = v(b).sub(g.position), length = axis.length();
    g.quaternion.setFromUnitVectors(up, axis.normalize());
    parent.add(g);
    return { g, length };
  }
  function band(g: THREE.Group, cloth: Cloth, y: number, h: number, w: number, d = w) {
    section(g, cloth, [[y,w,d], [y+h,w,d]]);
  }

  for (const pose of ['marshal', 'inspector', 'mechanic']) {
    const directing = pose === 'marshal', reading = pose === 'inspector', walking = pose === 'mechanic';
    // Static batching works in each figure’s local coordinates. Keep the
    // height correction on an internal node so it survives that conversion.
    const figure = new THREE.Group(), body = new THREE.Group();
    figure.name = pose;
    figure.add(body);
    crew.add(figure);
    const jacket = walking ? panels : vest;
    // Reinforced coveralls, flotation-style collar and short utility vest.
    section(body, suit, [[.82,.15,.10], [.89,.18,.129], [1.01,.162,.119], [1.12,.147,.11]]);
    section(body, jacket, [[1.02,.163,.125], [1.06,.18,.133], [1.14,.164,.128],
      [1.29,.197,.147,.009], [1.4,.206,.124], [1.46,.158,.099], [1.49,.082,.076]]);
    band(body, gloves, .974,.065,.177,.134);
    part(body, box, panels, [0,1.005,.135], [.078,.045,.015]);
    band(body, tape, 1.09,.032,.179,.138);
    band(body, suit, 1.445,.075,.113,.106);
    band(body, gloves, 1.51,.068,.069,.069);
    part(body, box, gloves, [0,1.235,.142], [.012,.34,.017]);
    part(body, box, suit, [-.106,1.307,.14], [.085,.102,.039]).rotation.y = -.28;
    part(body, box, edging, [-.13,1.397,.139], [.01,.093,.01]);
    part(body, box, tape, [.1,1.331,.143], [.075,.023,.01]).rotation.y = .3;

    const head = new THREE.Group();
    body.add(head);
    head.position.set(0,1.535,.02);
    head.rotation.set(reading ? .48 : directing ? -.11 : .04, directing ? .91 : walking ? -.28 : .11, 0, 'YXZ');
    section(head, gloves, [[-.008,.049,.065,.035], [.028,.079,.093,.023],
      [.112,.096,.103,.006], [.173,.082,.088]]);
    part(head, ball, visor, [0,.111,.066], [.099,.054,.066]);
    section(head, helmet, [[.099,.109,.106,-.017], [.166,.116,.133],
      [.219,.096,.108], [.244,.067,.078], [.257,.033,.04]], [0,0,0], 14);
    part(head, ball, helmet, [0,.157,.091], [.113,.015,.085]);
    part(head, box, helmet, [0,.246,0], [.042,.029,.141]);
    for (const s of [-1, 1]) {
      part(head, ball, edging, [s*.105,.092,-.013], [.027,.059,.047]);
      part(head, ball, panels, [s*.118,.094,-.013], [.02,.048,.04]);
      // Front and back reflective braces follow the chest rather than floating vertically.
      for (const face of [-1, 1]) {
        const a: Point = [s*.109,1.122,face*.108], b: Point = [s*.121,1.34,face*.122+.007];
        const c: Point = [s*.122,1.462,face*.07];
        for (const [from,to] of [[a,b],[b,c]]) {
          const {g,length} = bone(body,from,to);
          part(g,box,walking ? vest : tape,[0,length/2,0],[.032,length,.022]);
        }
      }
      part(body, box, gloves, [s*.179,.962,-.031], [.055,.116,.109]);
      part(body, box, panels, [s*.195,.991,-.031], [.034,.04,.114]);

      const step = walking ? s*.243 : s*(reading ? .044 : -.092);
      const width = walking ? .112 : reading ? .145 : .185;
      const hip: Point = [s*.088,.903,0], knee: Point = [s*width*.9,.524,.035 + step*.56];
      const foot: Point = [s*width,.159,step];
      const thigh = bone(body, hip, knee), t = thigh.length;
      section(thigh.g, suit, [[-.036,.083,.092], [.078,.09,.102], [t-.123,.074,.084],
        [t-.08,.08,.086], [t-.035,.071,.073], [t+.026,.066,.066]]);
      part(body, box, panels, [s*(width*.68+.104),.729,step*.28], [.038,.141,.121]).rotation.x = -step;
      const shin = bone(body,knee,foot), l = shin.length;
      section(shin.g, suit, [[-.031,.066,.069], [.104,.079,.087], [l-.067,.061,.064],
        [l-.033,.072,.078], [l+.024,.065,.065]]);
      band(shin.g, tape, l-.107,.03,.073,.078);
      part(body, ball, gloves, [knee[0],.524,knee[2]+.059], [.065,.085,.037]);
      part(body, ball, panels, [knee[0],.524,knee[2]+.08], [.049,.063,.022]);
      const boot = new THREE.Group();
      boot.position.set(foot[0],0,step);
      boot.rotation.y = s*(walking ? .06 : .2);
      if (walking && s < 0) {
        boot.rotation.x = .31;
        boot.position.y = .059;
      }
      body.add(boot);
      section(boot, edging, [[0,.067,.142,.051], [.034,.073,.147,.051]]);
      section(boot, gloves, [[.031,.071,.145,.051], [.072,.069,.139,.047],
        [.103,.063,.097,.018], [.159,.061,.078], [.194,.069,.078]]);

      const signal = directing && s > 0;
      const shoulder: Point = [s*.198,1.382,0];
      const elbow: Point = signal ? [.472,1.468,.105] : reading ? [s*.262,1.087,.073]
        : walking ? [s*.25,1.096,-s*.13] : [-.31,1.106,-.065];
      const wrist: Point = signal ? [.706,1.594,.183] : reading ? [s*.146,1.161,.322]
        : walking ? [s*.246,.847,-s*.235+.09] : [-.206,.981,.151];
      const palm: Point = signal ? [.777,1.636,.205] : reading ? [s*.13,1.177,.358]
        : [wrist[0],wrist[1]-.067,wrist[2]+.034];
      const upper = bone(body, shoulder, elbow), lower = bone(body, elbow, wrist), u = upper.length, f = lower.length;
      part(body,ball,jacket,shoulder,[.079,.085,.093]);
      section(upper.g,jacket,[[-.026,.075,.082],[.094,.078,.084],[u-.063,.061,.07],[u,.055,.06]]);
      band(upper.g,tape,.11,.036,.079,.084);
      part(body,ball,suit,elbow,[.064,.063,.064]);
      section(lower.g,suit,[[0,.06,.061],[.079,.069,.068],[f-.061,.052,.053],
        [f-.046,.059,.058],[f-.021,.048,.048]]);
      band(lower.g,gloves,f-.045,.068,.048);
      const hand = bone(body,wrist,palm);
      part(hand.g,ball,gloves,[0,hand.length,0],[.044,.072,.039]);
      part(hand.g,ball,panels,[-s*.033,hand.length*.8,.015],[.018,.042,.02]);
      if (signal) part(hand.g,ball,gloves,[0,.172,.019],[.016,.064,.017]);
    }
    if (reading) {
      const tablet = new THREE.Group();
      body.add(tablet);
      tablet.position.set(0,1.217,.356);
      tablet.rotation.x = .91;
      part(tablet,box,edging,[0,0,0],[.268,.194,.023]);
      part(tablet,box,display,[0,0,-.012],[.243,.162,.003]);
      part(tablet,box,panels,[0,0,.012],[.078,.067,.007]);
    }
    const bounds = new THREE.Box3().setFromObject(body,true);
    body.scale.setScalar(1.8 / bounds.max.y);
  }
  return crew;
}
