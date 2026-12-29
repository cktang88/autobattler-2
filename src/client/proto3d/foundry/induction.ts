import * as T from 'three'

// Curved induction shields leave the contact fingers and live core exposed.
// The short hangar version routes its bus around the hatch. The free-standing
// column has separate feed and return loops climbing to the discharge cap.
export function inductionShield(group:T.Group, tower:boolean){
  function piece(name:string,g:T.BufferGeometry){
    const mesh=new T.Mesh(g)
    mesh.name=name
    group.add(mesh)
    return mesh
  }
  function shoe(a:number,arc:number,tag:string,profile:number[][]){
    piece(tag,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),10,a-arc/2,arc))
  }
  function pin(a:number,d:number,y:number,r:number,h:number,tag:string){
    piece(tag,new T.CylinderGeometry(r*.86,r,h,10)).position.set(d*Math.sin(a),y,d*Math.cos(a))
  }
  for(let j=0;j<6;j++){
    const angle=j*Math.PI/3
    if(tower){
      shoe(angle,.69,'steel',[[.134,.278],[.193,.33],[.181,.406],[.132,.592],[.11,.586],[.134,.278]])
      shoe(angle,.531,'armor',[[.173,.356],[.195,.371],[.182,.433],[.131,.501],[.173,.356]])
      shoe(angle,.814,'steel',[[.116,.774],[.132,.781],[.155,.916],[.14,.944],[.116,.929],[.116,.774]])
      shoe(angle,.727,'armor',[[.107,.957],[.157,.956],[.152,.988],[.112,1.025],[.092,1.014],[.107,.957]])
      pin(angle,.15,.471,.019,.081,'trim')
      const loop=[[.145,.509],[.153,.57],[.142,.746],[.132,.813]].map(([d,y])=>
        new T.Vector3(d*Math.sin(angle),y,d*Math.cos(angle)))
      piece('brass',new T.TubeGeometry(new T.CatmullRomCurve3(loop),9,.009,7,false))
    }else{
      shoe(angle,.902,'steel',[[.34,.025],[.39,.028],[.378,.079],[.334,.129],[.28,.123],[.34,.025]])
      shoe(angle,.778,'armor',[[.336,.071],[.383,.068],[.369,.105],[.324,.137],[.299,.137],[.336,.071]])
      shoe(angle+Math.PI/12,.409,'steel',[[.209,.134],[.28,.128],[.26,.17],[.217,.189],[.209,.134]])
      pin(angle,.184,.191,.019,.037,'brass')
      for(const offset of [-.316,.316]){
        pin(angle+offset,.328,.131,.012,.024,'steel')
        pin(angle+offset,.328,.143,.006,.009,'trim')
      }
    }
  }
}
