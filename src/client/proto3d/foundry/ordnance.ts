import {CircleGeometry, LatheGeometry, Vector2, type BufferGeometry, type Group, type Mesh} from 'three'

type Metal='blued'|'recess'|'machined'|'titanium'
type Bench={
  gun:Group
  mesh:(tag:Metal,geo:BufferGeometry,x:number,y:number,z:number)=>Mesh
}
type Cut=[number,number]

// Distances run along +X in the local recoil frame. Leave a real hole in
// every machined part the projectile passes, including the distant mesh.
// Dark walls should disappear in shadow while the cut lip catches the sun.
export function crown(t:Bench,id:string,far:boolean,a:number,b:number,y:number,z:number,
                      outer:number,bore:number,throat?:number) {
  t.gun.userData.boreDiameter=bore*2
  const rotor=id==='minigun'||id==='avenger', bell=id==='mortar'||id==='grenade'||id==='firebomb'
  const n=far?8:rotor?16:bell?30:20, length=b-a
  const seat=throat??a+Math.min(length*.33,bell?.017:id==='sniper'?.021:.013)
  const back=throat===undefined?seat:a
  const cut=(tag:Metal,profile:Cut[])=>{
    const shape=profile.map(([x,r])=>new Vector2(r,x))
    t.mesh(tag,new LatheGeometry(shape,n).rotateZ(-Math.PI/2),0,y,z)
  }
  t.mesh('recess',new CircleGeometry(bore*1.012,n).rotateY(Math.PI/2),seat,y,z)
  if(far){
    cut('blued',[[a,outer],[b,outer],[b,bore]])
    cut('recess',[[b,bore],[back,bore]])
    return
  }
  const edge=Math.min((outer-bore)*.23,length*.066)
  const land=b-edge*1.4, rear=b-length*.43
  if(rotor){
    // A registering shoulder, a narrow spanner groove and a rolled lip
    // keep the tube ends individually visible through the nose spider.
    cut('blued',[[a,outer*.873],[rear-edge,outer*.902],[rear,outer],
      [land,outer],[b,outer-edge],[b,bore+edge],[land,bore]])
    cut('recess',[[rear-3*edge,outer*.91],[rear-edge,outer*.91]])
  }else if(bell){
    cut('titanium',[[a,outer*.92],[a+length*.14,outer],[rear,outer],
      [rear+edge,outer*.96],[land,outer*.96],[b,outer*.91],
      [b,bore+edge*1.21],[land,bore]])
    cut('machined',[[rear-3*edge,outer*1.01],[rear-2*edge,outer*1.01]])
  }else{
    const collar=a+length*.29
    cut('blued',[[a,outer*.91],[collar-edge,outer*.92],[collar,outer],
      [rear-edge,outer],[rear,outer-edge*.67],[land,outer-edge*.67],
      [b,outer-1.43*edge],[b,bore+edge*1.35],[land,bore]])
    if(id==='shotgun'||id==='flechette'){
      // A removable choke and its spanner slots. The flechette unit
      // has a longer splined retaining sleeve and a deeper tool relief.
      const teeth=id==='flechette'?8:4
      const profile=[[rear-.5*edge,outer*.94],[rear,outer*1.092],
        [land,outer*1.073],[land+edge,outer*.94],[land,outer*.78]]
      for(let i=0;i<teeth;i++){
        const lip=new LatheGeometry(profile.map(([x,r])=>new Vector2(r,x)),5,
          i*2*Math.PI/teeth,Math.PI*1.608/teeth)
        t.mesh('titanium',lip.rotateZ(-Math.PI/2),0,y,z)
      }
      cut('recess',[[collar+edge,outer*1.015],[collar+edge*1.8,outer*1.015]])
    }else{
      cut('machined',[[collar+.34*edge,outer*1.004],[collar+.75*edge,outer*1.004]])
    }
  }
  cut('recess',[[land,bore],[back,bore]])
}

// A muzzle brake takes load through upper and lower straps. Each port
// connects the bore to a pair of open transverse windows.
export function baffles(t:Bench,far:boolean,a:number,b:number,y:number,z:number,r:number,wide=false) {
  const ports=wide?3:2, pitch=(b-a)/(ports+.34), d=pitch*.34
  const outer=r*(wide?1.36:1.25), bore=r*.78
  const n=far?8:wide?24:16
  for(let i=0;i<=ports;i++){
    const x=a+pitch*i
    const ring:Cut[]=far?[[x,bore],[x,outer],[x+d,outer],[x+d,bore],[x,bore]]:
      [[x,bore],[x,outer*.86],[x+.21*d,outer],[x+.72*d,outer],
       [x+d,outer*.92],[x+d,bore*1.11],[x+.79*d,bore],[x,bore]]
    const geo=new LatheGeometry(ring.map(([a,r])=>new Vector2(r,a)),n).rotateZ(-Math.PI/2)
    // Forge wider cheeks around circular openings, leaving the bore cylindrical.
    const pos=geo.getAttribute('position')
    for(let i=0;i<pos.count;i++){
      const dy=pos.getY(i), dz=pos.getZ(i)
      const f=Math.max(0,(Math.hypot(dy,dz)-bore*1.11)/(outer-bore*1.11))
      pos.setZ(i,dz*(1+f*(wide?.19:.082)))
    }
    geo.computeVertexNormals()
    t.mesh(i===ports?'titanium':'blued',geo,0,y,z)
  }
}
