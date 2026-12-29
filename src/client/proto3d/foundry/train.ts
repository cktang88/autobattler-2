import {CHASSIS_BY_ID} from '../../../shared/parts.ts'
import type {Point,Surface} from './hulls.ts'
import {trainSeats} from '../../../shared/mountgeo.ts'
import type {Tooling} from './platforms.ts'

export function train(h:Tooling,far:boolean) {
  const {loft,block,grille}=h
  const [width,length]=CHASSIS_BY_ID.get('centipede')!.art!
  // In hull coordinates a circular hatch or turret ring has unequal radii.
  function disc(tag:Surface,x:number,y:number,z:number,r:number,depth:number,count:number,side=1,axial=false) {
    if(axial)return h.disc(tag,x,y,z,r,depth*width/length,count,side,true)
    const ring=(height:number):Point[]=>Array.from({length:count},(_,i)=>{
      const a=i*2*Math.PI/count
      return [x+r*width/length*Math.sin(a),height,z+r*Math.cos(a)]
    })
    h.shell(tag,[ring(y),ring(y+depth)],side)
  }
  const n=far?10:24
  // Raised six-wheel tractor, split armored windscreen and sloped bull nose.
  loft('steel',[[.29,-.062,.208,.314],[.4,-.07,.227,.363],[.493,.003,.113,.287]])
  loft('armor',[[.297,.069,.282,.306],[.332,.036,.369,.352],[.411,.025,.364,.356],[.468,.044,.236,.328],[.507,.04,.139,.276]])
  block('armor',.369,.359,0,.101,.028,.64,1,.32)
  grille(.315,.329,0,.026,.391,1)
  block('steel',.503,.019,0,.016,.059,.522,1,.24)
  block('recess',.501,.087,0,.011,.073,.292)
  if(!far)for(let i=-5;i<=5;i++)block('trim',.508,.091,.024*i,.004,.064,.006)
  for(const s of [-1,1]){
    loft('glass',[[.414,.319,.366,.133,.159],[.454,.255,.282,.142,.166]],s)
    loft('armor',[[.301,.053,.232,.051,.358],[.33,.036,.293,.082,.376],[.41,.06,.287,.088,.37],[.49,.031,.117,.059,.353]],s)
    loft('armor',[[.299,.066,.214,.042,.382],[.354,.069,.311,.079,.386],[.441,.049,.236,.084,.373],[.507,.029,.141,.071,.306],[.544,-.046,.064,.063,.249]],s)
    loft('team',[[.317,.228,.247,.003,.453],[.354,.246,.261,.003,.466],[.439,.154,.173,.003,.458]],s)
    loft('armor',[[.487,.017,.144,.123,.121],[.539,-.055,.081,.108,.119]],s)
    block('steel',.539,.031,.209,.023,.055,.166,s,.22)
    block('light',.551,.043,.209,.006,.022,.112,s)
    block('team',.358,.104,.463,.021,.139,.016,s)
    block('light',.496,.099,.23,.017,.028,.109,s)
    disc('steel',.335,.357,.275,.022,.068,10,s)
    if(!far)disc('trim',.335,.419,.275,.004,.176,6,s)
  }
  disc('steel',.377,.387,0,.083,.028,n)
  disc('armor',.377,.415,0,.071,.024,n)
  for(const x of trainSeats){
    loft('steel',[[x-.084,-.038,.139,.244],[x-.07,-.071,.179,.355],[x+.066,-.071,.181,.352],[x+.084,-.027,.122,.294]])
    loft('armor',[[x-.081,.063,.169,.307],[x-.066,.054,.221,.413],[x+.064,.054,.223,.41],[x+.08,.073,.163,.317]])
    block('steel',x+.095,.01,0,.044,.072,.215)
    disc('trim',x+.096,.073,0,.037,.018,n)
    for(const s of [-1,1]){
      // Leave the bogie ends and the coupling visible. A pair of formed
      // shoulders carry each car's individual turret above the wheels.
      loft('steel',[[x-.078,.018,.146,.046,.353],[x-.022,.041,.212,.106,.393],
        [x+.052,.037,.195,.071,.389],[x+.075,.062,.113,.035,.361]],s)
      loft('armor',[[x-.054,.085,.164,.031,.401],[x-.019,.054,.235,.071,.448],
        [x+.028,.066,.213,.062,.417],[x+.051,.086,.142,.029,.397]],s)
      if(!far){
        disc('steel',x-.012,.221,.445,.039,.026,16,s)
        disc('trim',x-.012,.247,.445,.017,.012,8,s)
        for(const u of [-.039,.029])block('steel',x+u,.067,.467,.006,.077,.019,s,.17)
        disc('steel',x+.075,.062,.081,.028,.226,10,s,true)
      }
      for(const j of [-1,0,1]){
        const a=x+.05*j
        block('armor',a,.021,.408,.047,.136,.109,s,.22)
        if(!far)block('steel',a,.058,.464,.029,.033,.009,s)
      }
      grille(x,.222,.299,.097,.081,s)
      block('team',x-.05,.111,.462,.019,.044,.009,s)
      if(!far)for(const d of [-1,1]){
        disc('trim',x+.055*d,.181,.376,.008,.083,6,s)
        disc('trim',x-.055,.264,.376,.006,.11,6,s,true)
      }
    }
    disc('steel',x,.212,0,.179,.024,n)
    disc('armor',x,.236,0,.157,.021,n)
  }
}
