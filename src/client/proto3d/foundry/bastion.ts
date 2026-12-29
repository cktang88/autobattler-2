import type { Tooling } from './platforms.ts'
import type { Point, Surface } from './hulls.ts'

// Split glacis with the driver and recovery machinery recessed between the
// track horns. The two forward bogies end just beneath the sloped end shoes.
export function bastion(h:Tooling, far:boolean) {
  const {loft,block,disc,shell,grille}=h
  const n=far?8:18
  loft('steel',[[-.498,.015,.153,.259],[-.27,-.026,.192,.346],[.092,-.025,.182,.345],[.143,-.012,.147,.244]])
  loft('armor',[[-.324,.139,.202,.263],[.044,.122,.206,.288],[.127,.072,.172,.273],[.177,.014,.122,.195]])
  // Central recovery winch, armored front face, and the open web of the
  // transfer girder. These carry recoil loads into both track housings.
  block('recess',.173,.011,0,.022,.102,.353,1,.12)
  disc('steel',.188,.031,0,.035,.018,n,1,true)
  disc('recess',.203,.031,0,.025,.004,n,1,true)
  block('steel',.103,.161,0,.039,.023,.506,1,.25)
  block('steel',.168,.098,0,.037,.027,.434,1,.22)
  function beam(x:number,y:number,z:number,xx:number,yy:number,zz:number,s:number) {
    loft('steel',[[x,y-.007,y+.007,.009,z],[xx,yy-.007,yy+.007,.009,zz]],s)
  }
  for(const s of [-1,1]){
    function pin(x:number,y:number,z:number,r:number,w:number,tag:Surface) {
      const row=(d:number):Point[]=>Array.from({length:n},(_,i)=>{
        const a=i*Math.PI*2/n
        return [x+r*.602*Math.sin(a),y+r*1.11*Math.cos(a),d]
      })
      shell(tag,[row(z),row(z+w)],s)
    }
    for(const z of [.015,.102,.19]){
      beam(.096,.179,z,.168,.121,z,s)
      if(!far && z<.19)beam(.098,.178,z+.086,.168,.121,z,s)
    }
    block('steel',.183,.018,.163,.054,.063,.118,s,.19)
    block('glass',.209,.028,.163,.008,.035,.104,s)
    if(!far)for(const d of [-1,0,1])block('light',.214,.037,.163+d*.031,.004,.014,.019,s)

    // Continuous armored girder over two independently sprung track runs.
    loft('recess',[[-.501,.029,.106,.086,.417],[-.366,.01,.184,.118,.411],[-.106,.026,.157,.102,.395],[.132,.01,.151,.106,.372],[.434,.019,.111,.101,.372],[.533,.003,.048,.081,.372]],s)
    loft('armor',[[-.493,.054,.174,.103,.414],[-.4,.034,.204,.118,.418],[-.169,.018,.196,.122,.414],[-.109,.043,.166,.103,.393]],s)
    loft('steel',[[-.137,.032,.133,.09,.374],[-.068,.019,.196,.114,.372],[.122,.013,.189,.119,.372],[.212,.043,.12,.091,.372]],s)
    // Sloped applique plates follow the shoulder. The forward access bay
    // reveals the suspension accumulator and its polished piston below.
    for(const [a,b] of [[-.116,-.044],[-.04,.022],[.026,.097]]){
      loft('armor',[[a,.061,.207,.142,.373],[b,.061,.205,.142,.373]],s,.32)
      if(!far){
        for(const x of [a+.009,b-.009])disc('steel',x,.205,.434,.005,.004,6,s)
        block('steel',(a+b)/2,.091,.514,.024,.009,.009,s)
      }
    }
    loft('armor',[[.101,.096,.205,.125,.355],[.149,.089,.183,.109,.342],[.22,.043,.119,.084,.341]],s)
    if(!far){
      for(let i=0;i<3;i++){
        const x=.126+i*.022, y=.196-i*.017
        loft('recess',[[x,y-.012,y,.059,.338],[x+.016,y-.026,y-.012,.059,.338]],s,0)
      }
      disc('steel',.096,.112,.456,.033,.069,n,s,true)
      disc('trim',.165,.112,.456,.014,.064,n,s,true)
      disc('steel',.207,.112,.456,.026,.039,n,s,true)
      pin(.193,.077,.463,.026,.039,'armor')
    }
    // Lower skirt sweeps round the outer roller line, terminating ahead
    // of the front idler so the towing eye stays clear.
    for(const [a,b,top,bottom,z] of [[-.458,-.379,.139,-.052,.542],[-.375,-.27,.149,-.069,.548],[-.266,-.16,.145,-.057,.544],[-.146,-.043,.099,-.078,.511],[-.039,.069,.093,-.089,.511],[.073,.182,.086,-.08,.509],[.186,.274,.077,-.043,.502],[.278,.344,.071,-.018,.495]]){
      loft('armor',[[a,bottom+.026,top-.014,.013,z],[a+.012,bottom,top,.021,z],[b-.011,bottom,top,.021,z],[b,bottom+.024,top-.004,.012,z]],s,.22)
      if(!far){
        block('steel',(a+b)/2,top-.007,z,b-a-.024,.014,.036,s,.18)
        for(const x of [a+.019,b-.019])pin(x,top-.028,z+.019,.006,.004,'trim')
      }
    }
    // The forebody falls into the track contour, with separate replaceable
    // crown panels, bolt-on slope shoes, and a flush recessed tow shackle.
    for(const [a,b,top,end] of [[.202,.273,.146,.14],[.277,.361,.139,.125],[.365,.46,.124,.108],[.464,.512,.106,.073],[.514,.546,.071,.012]]){
      loft('armor',[[a,.014,top,.109,.372],[b,b>.53?-.014:.011,end,.105,.372]],s,.21)
      if(far)continue
      loft('steel',[[a+.004,top-.01,top+.003,.046,.372],[b-.004,end-.009,end+.005,.046,.372]],s,.13)
      if(b<.5){
        block('steel',a+.018,top,.372,.028,.006,.056,s,.19)
        for(const z of [.304,.44])disc('steel',a+.012,top-.004,z,.005,.006,6,s)
      }
    }
    grille(.04,.207,.342,.071,.088,s)
    block('armor',-.041,.207,.359,.076,.036,.094,s,.23)
    block('glass',-.002,.215,.359,.004,.018,.062,s)
    // Rear power buses sit alongside the traverse race. Cable runs descend
    // into the race rather than emerging through the moving trunnions.
    grille(-.336,.205,.431,.133,.114,s)
    block('steel',-.204,.193,.406,.099,.02,.151,s,.17)
    block('armor',-.204,.213,.406,.089,.039,.136,s,.18)
    block('team',-.317,.149,.546,.081,.042,.013,s)
    if(!far){
      for(let j=0;j<3;j++){
        const x=-.347+j*.03
        block('team',x,.044,.57,.019,.083,.006,s)
      }
      disc('steel',-.451,.189,.423,.026,.026,n,s)
      disc('trim',-.451,.215,.423,.008,.044,10,s)
      disc('steel',-.451,.257,.423,.003,.129,8,s)
      for(const z of [.193,.26]){
        disc('steel',-.378,.234,z,.032,.179,n,s,true)
        for(const x of [-.297,-.275,-.224])disc('trim',x,.234,z,.034,.007,12,s,true)
      }
    }
  }
  // Five flanged slide-in capacitor cassettes housed in a common tray.
  block('steel',-.394,.149,0,.21,.118,.617,1,.18)
  for(let i=-2;i<=2;i++){
    const z=.116*i,y=.385-.015*Math.abs(i)
    loft('armor',[[-.498,.234,y-.044,.043,z],[-.459,.234,y,.056,z],[-.353,.251,y,.056,z],[-.318,.253,y-.032,.046,z]],1,.23)
    block('recess',-.501,.258,z,.006,.065,.071)
    if(far)continue
    for(const x of [-.444,-.373]){
      block('steel',x,.261,z,.016,y-.253,.116,1,.18)
      for(const side of [-1,1])disc('trim',x,y+.007,z+side*.033,.005,.005,6)
    }
    block('steel',-.406,y-.003,z,.036,.008,.068,1,.16)
    block('brass',-.406,y+.005,z,.018,.003,.031)
    disc('steel',-.327,.279,z,.026,.026,n,1,true)
    disc('brass',-.303,.279,z,.017,.006,n,1,true)
  }
}
