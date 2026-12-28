import * as T from 'three';

// The breech rides between the two trunnion housings. The rear overhang
// counterbalances the barrel and encloses the feed drive or capacitor bank.
export function station(system: string, width:number, paired:boolean, far:boolean) {
  const g=new T.Group();
  const launcher=/rocket|missile|sam|pod|bomb|rack|mlrs|swarm/.test(system);
  const electric=/plasma|ion|beam|rail|laser|gauss|tesla|energy/.test(system);
  const end=launcher?-.31:electric?-.52:-.44;
  function piece(geo:T.BufferGeometry,tag:string,x=0,y=0,z=0) {
    const m=new T.Mesh(geo);m.position.set(x,y,z);m.name=tag;g.add(m);return m;
  }
  function ring(y:number,r:number,h:number,tag:string) {
    piece(new T.CylinderGeometry(r,r+.004,h,far?12:40),tag,0,y,0);
  }
  ring(.026,.246,.067,'recess');
  ring(.068,.218,.037,'steel');
  ring(.094,.225,.012,'steel');
  ring(.122,.219,.046,'recess');
  // Stations are defined by successive bulkheads, with raked sidewalls
  // and a cutout along the bore for the gun's recoil stroke.
  function skin(rows:number[][],s:number,tag:string) {
    const p:number[]=[], ix:number[]=[];
    for (const [x,low,top,inner,outer] of rows){
      const b=p.length/3;
      for(const [y,z] of [[low,inner],[low,outer-.025],[low+.042,outer],[top-.034,outer-.027],[top,outer-.075],[top,inner]])p.push(x,y,z*s);
      if(b)for(let i=0;i<6;i++){
        const u=b+i,v=b+(i+1)%6;
        ix.push(u-6,u,v,v,v-6,u-6);
      }
    }
    const last=p.length/3-6;
    for(let i=1;i<5;i++)ix.push(0,i,i+1,last,last+i+1,last+i);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(s===1?ix:ix.reverse());
    const flat=geo.toNonIndexed(); flat.computeVertexNormals();piece(flat,tag);
  }
  const gap=width*.5;
  const span=gap+(paired?.11:.145);
  for (const s of [-1,1]){
    skin([[end,.125,.247,0,span*.74],[-.25,.095,.298,0,span*.97],[-.16,.1,.313,0,span],[.06,.105,.29,0,span*.94],[.234,.147,.234,0,span*.74]],s,'steel');
    skin([[end-.015,.165,.285,0,span*.76],[end+.06,.154,.32,0,span*.96],[-.18,.16,.34,0,span]],s,'armor');
    skin([[-.164,.124,.35,gap,span],[.006,.128,.385,gap,span+.014],[.148,.145,.343,gap,span-.006],[.27,.18,.27,gap,span-.026]],s,'armor');
    piece(new T.CylinderGeometry(.079,.079,.058,far?10:28),'recess',.07,.264,s*(span-.013)).rotation.x=Math.PI/2;
    piece(new T.CylinderGeometry(.06,.062,.019,far?10:28),'steel',.07,.264,s*(span+.021)).rotation.x=Math.PI/2;
    if(far)continue;
    const y=.253;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      piece(new T.CylinderGeometry(.006,.006,.009,6),'trim',.07+.043*Math.cos(a),.264+.043*Math.sin(a),s*(span+.032)).rotation.x=Math.PI/2;
    }
    const n=electric?8:4;
    for(let j=0;j<n;j++){
      const x=end+.071+(-.254-end)*j/n;
      piece(new T.BoxGeometry(.012,.091,.038),electric?'trim':'recess',x,y,s*(span-.025)).rotation.x=-s*.19;
    }
    piece(new T.BoxGeometry(.11,.032,.026),'team',-.096,.281,s*(span-.008)).rotation.x=-s*.19;
    piece(new T.BoxGeometry(.092,.043,.073),'recess',-.085,.366,s*(gap+.032));
    piece(new T.BoxGeometry(.009,.019,.052),'glass',-.037,.37,s*(gap+.032));
  }
  return g;
}
