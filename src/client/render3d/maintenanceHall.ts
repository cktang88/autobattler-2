// The launch door, its returns, the tool galleries and the yard beyond
// occupy separate depths. All of the distant architecture shares one draw.
// The dolly, technicians, lifts and gantry in front are actual moving meshes.
import * as T from 'three';

type Point=[number,number,number];
type Panel=(u:number,v:number,relief?:number)=>Point;
const left=.3145, right=.681, lintel=.566;
const back=-2.54, width=4.52, height=width*.49;

export function maintenanceHall(redraw:()=>void) {
  const group=new T.Group();
  const p:number[]=[],uv:number[]=[],shade:number[]=[],indices:number[]=[];
  function quad(a:Point,b:Point,c:Point,d:Point,u:number,v:number,U:number,V:number,light:number,wall=0){
    const n=p.length/3, offset=2*wall;
    p.push(...a,...b,...c,...d);
    uv.push(u+offset,v,U+offset,v,U+offset,V,u+offset,V);
    shade.push(light,light,light,light);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function face(point:Panel,u:number,v:number,U:number,V:number,depth:number,light=1,side=0){
    const a=point(u,v,depth),b=point(U,v,depth),c=point(U,V,depth),d=point(u,V,depth);
    quad(a,b,c,d,u,v,U,V,light,side);
    if(!depth)return;
    // Sample back along the strip for the thickness, with cool occlusion
    // inside the returns. The edge lights remain part of the lit face.
    const t=Math.min(.009,(U-u)*.29);
    quad(point(u,v),a,d,point(u,V),u+t,v,u,V,light*.48,side);
    quad(b,point(U,v),point(U,V),c,U,v,U-t,V,light*.41,side);
    quad(d,c,point(U,V),point(u,V),u,V,U,V-.009,light*.89,side);
    quad(a,b,point(U,v),point(u,v),u,v,U,v+.009,light*.29,side);
  }
  const rear:Panel=(u,v,d=0)=>[width*(u-.5),height*(v-.029),back+d];
  face(rear,0,.025,left,1,0);
  face(rear,right,.025,1,1,0);
  face(rear,left,lintel,right,1,0);
  // Recess the distant, cloudy shipyard behind the actual portal. It
  // covers the opening for panned and low-angle views as well.
  // The horizon turns under the apron. A vertical card meeting a
  // horizontal floor would leave a dark ambient-occlusion line in the fog.
  const yard=(a:number):[number,number]=>[.37*(1-Math.cos(a))-.003,-5.08-.37*Math.sin(a)];
  function quay([y,z]:[number,number],[Y,Z]:[number,number]){
    const v=(h:number)=>.041+.515*(h+.1)/3.3;
    quad([-3,y,z],[3,y,z],[3,Y,Z],[-3,Y,Z],left+.006,v(y),right-.007,v(Y),1.13);
  }
  for(let i=0;i<12;i++)quay(yard(i*Math.PI/24),yard((i+1)*Math.PI/24));
  quay(yard(Math.PI/2),[3.2,-5.45]);
  for(const sign of [-1,1]){
    const edge=sign<0?left:right;
    const x=width*(edge-.5),z=back-.21;
    quad([x,0,back],[x,0,z],[x,height*(lintel-.029),z],[x,height*(lintel-.029),back],
      edge-sign*.002,.031,edge+sign*.009,lintel,.37);
    // Reinforced piers and protruding electrical boxes on the door plane.
    const jamb=sign<0?.196:.789;
    face(rear,jamb-.014,.029,jamb+.014,.762,.121);
    face(rear,sign<0?.262:.697,.029,sign<0?.296:.735,.563,.061);
    face(rear,sign<0?.093:.833,.03,sign<0?.156:.871,.147,.083);
    // Walls are parallel to the service aisle. The first station of
    // each gallery turns inward to meet the side of the blast door.
    const front=2.25;
    const side:Panel=(u,v,d=0)=>[sign*(width*.5-d),height*(v-.029),back+(front-back)*u];
    face(side,0,.02,1,1,0,.86,1);
    for(const u of [.19,.406,.617,.817])face(side,u-.013,.029,u+.013,.71,.059,.95,1);
    face(side,.005,.289,.925,.348,.166,.82,1);
    if(sign>0)face(side,.043,.39,.321,.663,.277,.81,1);
    face(side,.007,.846,.989,.895,.198,.86,1);
  }
  face(rear,.198,lintel,.783,lintel+.036,.09);
  face(rear,0,.855,1,.915,.179);
  // Keep the ceiling last in the batch. Above it, omit just those
  // triangles from both the colour and ambient occlusion passes.
  const roofY=2.141, walls=indices.length;
  quad([-2.28,roofY,back],[2.28,roofY,back],[2.28,roofY,2.3],[-2.28,roofY,2.3],0,.718,1,.854,.4,1);
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.computeVertexNormals(); // Also needed by the normal override in the ambient occlusion pass.
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('exposure',new T.Float32BufferAttribute(shade,1));
  const ready={value:new T.Vector2()};
  function load(id:number,path:string){
    if(typeof document==='undefined' || typeof document.createElementNS!=='function')return null;
    const map=new T.TextureLoader().load('/assets/'+path+'.webp',()=>{
      ready.value.setComponent(id,1);
      redraw();
    });
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }
  const maps={rear:{value:load(0,'maintenance-hall')},wing:{value:load(1,'maintenance-gallery')},ready};
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:maps,
    vertexShader:`
      attribute float exposure;
      varying vec2 panel;
      varying vec3 bay;
      varying float light;
      void main(){
        panel=uv;
        light=exposure;
        bay=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D rear,wing;
      uniform vec2 ready;
      varying vec2 panel;
      varying vec3 bay;
      varying float light;
      void main(){
        bool side=panel.x>1.5;
        vec3 rgb=side?texture2D(wing,panel-vec2(2.,0.)).rgb:texture2D(rear,panel).rgb;
        float loaded=side?ready.y:ready.x;
        bool exterior=bay.z< -4.;
        float opening=(1.-smoothstep(.35,1.29,abs(bay.x)))*smoothstep(1.,2.7,-bay.z);
        vec3 air=vec3(.117,.177,.235);
        vec3 base=mix(vec3(.019,.031,.041),air,opening);
        rgb=mix(base,rgb,loaded);
        float lamp=exterior?0.:smoothstep(.43,.86,rgb.r)*smoothstep(.07,.35,rgb.r-rgb.b);
        rgb=rgb*vec3(.89,1.,1.082)*light*(exterior?.83:.91);
        rgb+=vec3(1.,.53,.17)*3.8*lamp;
        rgb=mix(rgb,air,.043+.095*opening);
        if(exterior){
          // Merge the low cloud layer with the air over the apron.
          rgb=mix(vec3(.225,.281,.324),rgb,smoothstep(.045,.39,bay.y));
        }else rgb*=mix(.48,1.,smoothstep(0.,.144,bay.y));
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const shell=new T.Mesh(geo,material);
  shell.name='Maintenance galleries';
  group.add(shell);
  function setEyeHeight(y:number) {
    geo.setDrawRange(0,y >= roofY * group.scale.y ? walls : indices.length);
  }
  return {group,maps,setEyeHeight};
}
