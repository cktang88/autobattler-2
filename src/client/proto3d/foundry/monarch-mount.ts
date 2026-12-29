import * as T from 'three'
import type {Surface} from './hulls.ts'

// A crosshead carried by two long recuperators, open along the entire bore.
// Coordinates are relative to the rotary bearing, as in station(). The fixed
// side rails carry the trunnions, the gun between them owns the moving slide.
export function monarchMount(far:boolean,width:number,axis:number,kind:string){
  const g=new T.Group(), gap=width/2, pin=.082
  function part(tag:Surface,geo:T.BufferGeometry,x:number,y:number,z:number){
    const m=new T.Mesh(geo)
    m.name=tag;m.position.set(x,y,z);g.add(m)
    return m
  }
  function shaft(tag:Surface,x:number,y:number,z:number,r:number,len:number,dir:'x'|'y'|'z'){
    const m=part(tag,new T.CylinderGeometry(r,r,len,far?10:r>.11?36:14),x,y,z)
    if(dir==='x')m.rotation.z=Math.PI/2
    if(dir==='z')m.rotation.x=Math.PI/2
  }
  shaft('steel',0,.065,0,.26,.088,'y')
  shaft('recess',0,.113,0,.245,.022,'y')
  shaft('trim',0,.129,0,.22,.014,'y')
  for(const s of [-1,1]){
    // The recoil buffers terminate in a fork at the pitch axle. The narrowing
    // front fingers leave room for the tube to depress between the guides.
    function plate(tag:Surface,z:number,d:number,xy:[number,number][],bevel=.009){
      const shape=new T.Shape(xy.map(([x,y])=>new T.Vector2(x,y)))
      const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:!far,bevelSegments:1,
        bevelThickness:bevel,bevelSize:bevel})
      part(tag,geo,0,0,z*s-d/2)
    }
    plate('steel',gap+.061,.146,[[-.726,.185],[-.655,.136],[-.217,.121],[-.061,.098],
      [.222,.126],[.579,.166],[.663,.211],[.604,.233],[.18,.235],[.04,.293],[-.61,.251]])
    plate('armor',gap+.08,.151,[[-.203,.137],[.116,.125],[.266,.172],[.218,axis+.014],
      [.132,axis+.085],[.024,axis+.084],[-.076,axis+.018]])
    plate('armor',gap+.072,.106,[[.266,.163],[.582,.188],[.669,.221],[.662,.257],[.314,.286],[.266,.236]])
    plate('recess',gap+.129,.008,[[.312,.213],[.618,.224],[.606,.243],[.328,.258]],.003)
    shaft('steel',pin,axis,s*(gap+.076),.081,.211,'z')
    shaft('recess',pin,axis,s*(gap+.189),.066,.02,'z')
    shaft('trim',pin,axis,s*(gap+.205),.047,.017,'z')
    shaft('armor',pin,axis,s*(gap+.218),.032,.014,'z')
    // Exposed piston between the accumulator and the armoured crosshead.
    const z=s*(gap+.086), h=axis+.001
    shaft('trim',-.308,h,z,.04,.506,'x')
    shaft('steel',-.527,h,z,.077,.41,'x')
    shaft('recess',-.326,h,z,.071,.045,'x')
    shaft('brass',-.288,h,z,.059,.032,'x')
    shaft('steel',-.736,h,z,.057,.033,'x')
    shaft('recess',-.755,h,z,.041,.011,'x')
    plate('armor',gap+.152,.058,[[-.724,.186],[-.602,.164],[-.413,.181],[-.339,h+.01],
      [-.412,h+.057],[-.672,h+.046],[-.724,h+.008]])
    for(const x of [-.651,-.443])shaft('armor',x,h,z,.09,.062,'x')
    if(far)continue
    shaft('trim',.459,.175,s*(gap+.123),.012,.356,'x')
    for(const x of [.339,.544])shaft('steel',x,.175,s*(gap+.123),.021,.025,'x')
    for(const x of [-.677,-.626,-.568,-.511,-.465])shaft('steel',x,h,z,.08,.012,'x')
    for(const x of [-.661,-.428])shaft('steel',x,h-.051,s*(gap+.187),.018,.024,'z')
    // A twin shell feed uses heavy tie rods. The electrical variants
    // expose shielded bus lines alongside the return ram.
    for(const y of [.174,.202])shaft(kind==='twin120'?'steel':'brass',-.248,y,s*(gap+.141),.01,.361,'x')
    for(const x of [-.342,-.214,-.116])
      part('steel',new T.BoxGeometry(.022,.066,.034),x,.187,s*(gap+.135))
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      shaft('trim',pin+Math.sin(a)*.055,axis+Math.cos(a)*.055,s*(gap+.202),.006,.013,'z')
    }
  }
  return g
}
