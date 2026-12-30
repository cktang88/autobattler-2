import * as T from 'three';

// Cantilevered from the port gallery. Horizontal dimensions follow
// the bay. Above the sole plate, fittings are in metres so every bay
// keeps the same rail and guard height as the ground stairs.
export function accessBridge(){
  const root=new T.Group();
  const cube=new T.BoxGeometry();
  function finish(color:number,roughness:number,metalness:number,light=0){
    const m=new T.MeshStandardMaterial({color,roughness,metalness});
    m.userData.luminous=light;
    return m;
  }
  const steel=finish(0x4a555b,.5,.64),rubber=finish(0x1b2128,.59,.28);
  const hazard=finish(0xd98b28,.53,.19),oxide=finish(0x934322,.58,.33);
  const plate=finish(0x333c44,.77,.19),grip=finish(0x191e23,.76,.12);
  const light=finish(0xffda9a,.31,.42,3.5),silver=finish(0x99a9ab,.287,.87);
  function bar(m:T.MeshStandardMaterial,x:number,y:number,z:number,w:number,h:number,d:number){
    const o=new T.Mesh(cube,m);
    o.scale.set(w,h,d);
    o.position.set(x,y,z);
    root.add(o);
    return o;
  }
  // Fixed track, sliding inner deck and shock absorbing edge.
  bar(steel,-1.858,-.037,0,.752,.054,.337);
  bar(grip,-1.756,-.013,0,1.012,.026,.30);
  bar(plate,-1.329,-.01,0,.26,.02,.328);
  bar(hazard,-1.206,-.016,0,.015,.031,.34);
  // Punched walk plates over the base beam with a darker joint.
  for(let i=0;i<7;i++){
    bar(plate,-2.11+i*.101,.012,0,.097,.024,.222);
    bar(grip,-2.089+i*.101,.026,0,.007,.008,.204);
  }
  for(let k=0;k<6;k++)bar(grip,-1.443+k*.044,.006,0,.004,.012,.288);
  for(const x of [-1.485,-1.864])bar(oxide,x,.007,0,.017,.014,.303);
  for(const sign of [-1,1]){
    const z=.158*sign;
    bar(rubber,-1.862,-.116,z,.705,.042,.039);
    bar(oxide,-1.824,-.109,z,.775,.038,.028);
    bar(steel,-1.65,-.069,z,.854,.053,.028);
    bar(steel,-1.4,-.046,z,.374,.031,.023);
    bar(hazard,-1.863,-.03,z+sign*.013,.738,.033,.027);
    bar(oxide,-1.872,-.015,z+sign*.022,.72,.013,.019);
    bar(hazard,-1.362,-.017,z+sign*.003,.32,.018,.017);
    bar(silver,-1.547,-.076,z+sign*.015,.42,.009,.014);
    bar(rubber,-2.13,-.18,sign*.175,.084,.297,.09);
    bar(oxide,-1.89,-.19,z,.55,.056,.061).rotation.z=.35;
    for(let j=0;j<5;j++){
      const x=-2.093+j*.139;
      bar(steel,x,-.087,z,.022,.095,.054);
      bar(hazard,x+.068,-.083,z,.139,.013,.019).rotation.z=.44*(j%2===0?1:-1);
    }
    // Toe plates and two rails. A break in the bright upper strip
    // leaves the forward service gate legible against the dark gallery.
    bar(oxide,-1.692,.074,z,.949,.148,.006);
    for(const y of [.55,1.08])bar(hazard,-1.692,y,z,.958,.067,.005);
    for(let j=0;j<10;j++)bar(hazard,-1.219-j*.104,.54,z,.005,1.08,.005);
    for(const x of [-1.485,-1.864]){
      bar(steel,x,-.048,z+.022*sign,.187,.041,.021);
      bar(light,x,-.046,z+.034*sign,.154,.011,.008);
    }
    for(let j=0;j<6;j++)bar(silver,-1.386+j*.027,-.023,z+sign*.016,.008,.008,.007);
  }
  for(const z of [-.091,.091]){
    bar(rubber,-1.313,-.036,z,.251,.033,.041);
    bar(oxide,-1.214,-.021,z,.075,.049,.064);
    bar(silver,-1.178,-.04,z,.018,.041,.041);
    bar(rubber,-1.168,-.04,z,.009,.043,.045);
    bar(hazard,-1.22,.538,z,.006,1.076,.006);
  }
  for(const y of [.55,1.08])bar(hazard,-1.22,y,0,.006,.067,.323);
  // Cable payout and the local interlock console at the head of the arm.
  bar(rubber,-1.513,.5,-.085,.118,1,.099);
  bar(oxide,-1.513,.66,-.079,.123,.59,.104);
  for(let j=0;j<4;j++)bar(steel,-1.513,.47+j*.091,-.024,.093,.052,.009);
  bar(steel,-1.281,.51,.106,.052,1.02,.041);
  bar(rubber,-1.28,1.07,.106,.064,.132,.052);
  bar(silver,-1.28,1.14,.106,.049,.02,.042);
  return root;
}
