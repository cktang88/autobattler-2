import * as T from 'three';

// Red is stamped depth, green is occlusion, blue is marking coverage.
// All fields are linear. The neutral gutter prevents adjacent tiles bleeding.
let cache:T.CanvasTexture|undefined;
export function plateAtlas(){
  if(cache)return cache;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d')!;
  const skin='#80ff00', cut='#173300', lip='#acf500', steel='#76bc00', ink='#80ffdf';
  c.fillStyle=skin;c.fillRect(0,0,1024,512);
  for(let i=0;i<8;i++){
    c.save();c.translate(512*(i%2),128*Math.floor(i/2));
    c.scale(2,1);
    function panel(x:number,y:number,w:number,h:number,r:number,color:string) {
      c.beginPath();
      c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.lineTo(x+w,y+r);c.lineTo(x+w,y+h-r);
      c.lineTo(x+w-r,y+h);c.lineTo(x+r,y+h);c.lineTo(x,y+h-r);c.lineTo(x,y+r);
      c.closePath();c.fillStyle=color;c.fill();
    }
    function socket(x:number,y:number){
      for(const [r,f] of [[3.1,cut],[2.35,steel],[1.8,lip],[1,'#416900']] as const){
        c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=f;c.fill();
      }
    }
    if(i!==0){
      panel(10,9,236,110,12,cut);panel(12,11,232,106,11,lip);
      panel(13,12,230,104,10,skin);
    }
    for(const x of [21,235])for(const y of [22,106])socket(x,y);
    if(i===7){
      // A second skin nested inside the recessed perimeter. Only the
      // short ends carry fasteners so the highlight stays continuous.
      panel(29,17,198,94,9,steel);panel(31,19,194,90,8,lip);
      panel(32,21,192,86,7,skin);
      for(const x of [20,236])for(const y of [50,78])socket(x,y);
    }else if(i===1||i===6){
      panel(45,36,164,56,6,cut);
      for(let j=0;j<17;j++)panel(49+j*9.4,39,6,50,2,steel);
      if(i===6)panel(76,28,81,73,5,skin);
    }else if(i===2||i===5){
      panel(32,20,131,88,10,cut);panel(34,22,127,84,9,skin);
      panel(147,45,9,38,3,cut);panel(149,49,5,30,2,lip);
      for(const y of [29,87])panel(28,y,13,11,2,steel);
      if(i===2){
        c.font='bold 55px sans-serif';c.fillStyle=ink;c.fillText('27',52,83);
        c.fillStyle=skin;c.fillRect(48,59,79,2);
      }
      for(let j=0;j<4;j++)panel(177,75+j*5,34-j*4,2,0,steel);
    }else if(i===3){
      for(const x of [39,178]){
        panel(x,42,39,41,5,cut);panel(x+4,47,31,31,4,steel);
        panel(x+7,52,25,21,3,lip);
      }
    }else if(i===4){
      for(const y of [32,94]){
        panel(43,y-4,170,8,4,cut);panel(47,y-2,162,4,2,lip);
      }
    }
    c.restore();
  }
  const tex=cache=new T.CanvasTexture(canvas);
  tex.flipY=false;tex.anisotropy=4;
  return tex;
}

// Loft sides are submitted as two consecutive triangles. Match the shared
// diagonal in object space so the stamp wraps a whole plate, including its
// mirror image. Skip caps, curved parts, tiny faces and extreme tapers.
export function stampFaces(p:number[],start:number,end:number,out:Uint16Array){
  const a=new T.Vector3(), b=a.clone(), c=a.clone(), d=a.clone(), u=a.clone(), v=a.clone();
  function same(i:number,j:number){
    return p[i]===p[j]&&p[i+1]===p[j+1]&&p[i+2]===p[j+2];
  }
  for(let i=start*3;i+17<end;i+=18){
    a.fromArray(p,i); b.fromArray(p,i+3); c.fromArray(p,i+6);
    const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ac=a.distanceToSquared(c);
    if(Math.min(ab,bc,ac)<.0025||Math.max(ab,bc,ac)<.011)continue;
    const first=ab>ac&&ab>bc?0:bc>ac?1:2;
    const j=i+first*3,k=i+(first+1)%3*3,l=i+(first+2)%3*3;
    let fourth=-1,shared=0;
    for(let t=i+9;t<i+18;t+=3){
      if(same(j,t)||same(k,t))shared++;else fourth=t;
    }
    if(shared!==2)continue;
    a.fromArray(p,l); b.fromArray(p,j); c.fromArray(p,k); d.fromArray(p,fourth);
    u.subVectors(b,a);v.subVectors(c,a);
    const x=u.length(),y=v.length();
    if(Math.abs(u.dot(v))>.48*x*y||Math.max(x/y,y/x)>4.3)continue;
    if(d.distanceTo(u.add(c))>.52*Math.min(x,y))continue;
    const horizontal=x>=y;
    const long=horizontal?j:k,short=horizontal?k:j;
    const du=(horizontal?b:c).sub(a),dv=(horizontal?c:b).sub(a);
    const flip=du.x<-.001||Math.abs(du.x)<.001&&du.z<0;
    const invert=dv.y<-.001||Math.abs(dv.y)<.001&&dv.z<0;
    // Select hardware by plate function, never by mesh order. Mirrored
    // cheeks should share their hardware even if other weapons are fitted.
    const span=Math.max(x,y),width=Math.min(x,y);
    const deck=Math.abs(du.x*dv.z-du.z*dv.x)>.8*x*y;
    const centerX=(p[j]+p[k])*.5;
    const tile=width<.075||span<.134?0
      :span>width*3.15?4
      :deck&&centerX<-.14&&width>.116?1
      :deck&&span>.236&&width>.139?5
      :span>.19&&width>.112?7:0;
    for(let t=i;t<i+18;t+=3){
      const s=same(t,long)||same(t,fourth),r=same(t,short)||same(t,fourth);
      out[t/3*2]=Math.round(((tile%2)+(s!==flip?.995:.005))*32767);
      out[t/3*2+1]=Math.round((Math.floor(tile/2)+(r!==invert?.985:.015))*16383);
    }
  }
}
