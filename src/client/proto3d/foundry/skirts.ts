import type {Bogie} from './chassis.ts'
import type {Tooling} from './platforms.ts'
import type {Frame} from './hulls.ts'

// Ridge and shoulder locations in a bogie's own coordinates. The high point
// sits above a particular gearbox, never at the centre of every track run.
type Fender=[peak:number,span:number,rake:number,flare:number,overhang:number]
const sections:Record<string,Fender[]>={
  warden:[[.24,.39,.42,-.24,.04]],
  riot:[[.37,.29,.26,.11,.06]],
  colossus:[[.61,.28,.65,.43,.046]],
  juggernaut:[[.21,.26,.51,.04,.03],[.39,.38,.37,-.32,.09]],
  goliath:[[.34,.29,.67,.38,.056],[.27,.39,.26,-.56,.152]],
  bastion:[[.32,.27,.36,.45,.03],[.21,.45,.51,.05,.116]],
  longarm:[[.26,.36,.48,.26,.028],[.31,.25,.36,.21,.081]],
  siegeplat:[[.41,.27,.65,.41,.04],[.54,.25,.41,.42,.065]],
  lance:[[.27,.27,.43,-.39,.014],[.29,.31,.32,-.47,.148]],
  leviathan:[[.43,.27,.5,-.29,.018],[.31,.26,.29,.19,.153]],
  citadel:[[.302,.327,.41,.13,.02],[.38,.28,.41,.68,.027],[.51,.27,.69,-.26,.067]],
  monolith:[[.32,.38,.32,.04,.063],[.31,.34,.51,-.35,.083]],
}
export function skirt(id:string,j:number,bogie:Bogie,s:number,far:boolean,{loft,block,disc,grille}:Tooling){
  const shape=sections[id]?.[j]
  if(!shape)return false
  const [a,b,z,w,h]=bogie,[peak,span,rake,flare,overhang]=shape
  const l=b-a,x=a+peak*l,k=x+span*l,nose=b+overhang
  // Return belt, cast drive shroud and a separate glacis sheltering the idler.
  loft('steel',[[a-.017,.023,h*.52,w*.73,z],[a+l*.16,-.011,h*.86,w*1.027,z],[k,-.004,h*.74,w,z],[b+.011,.016,h*rake,w*.74,z]],s)
  const tail:Frame[]=[[a-.036,.043,h*.51,w*.62,z-w*.07],[a+l*.068,.018,h*.812,w*.92,z],[x,.016,h,w*1.106,z]]
  loft('armor',tail,s,.31)
  loft('armor',[[x+.004,.024,h,w*1.11,z],[k-.007,.034,h*.94,w*1.072,z+w*flare*.16]],s,.31)
  const toe=z+w*flare
  loft('armor',[[k,.031,h*.93,w*1.068,z+w*flare*.16],[b-.018,.022,h*(.26+.73*rake),w*.869,z+w*flare*.41],[nose,.013,h*rake,w*.401,toe]],s,.37)
  // Enclosed lower guard with the outer face broken around a suspension pivot.
  const pivot=x+span*l*.32
  loft('steel',[[a+l*.07,.024,h*.429,.02,z+w*.94],[pivot,-.054,h*.797,.036,z+w*1.071],[b-.054,.017,h*.396,.023,z+w*.905]],s)
  const cap=j===0&&s>0?'team':'armor'
  loft(cap,[[a+.039,.016,h*.407,.013,z+w*1.06],[x-.013,-.033,h*.661,.027,z+w*1.16],[pivot-.017,-.049,h*.563,.023,z+w*1.17]],s)
  loft('armor',[[pivot+.017,-.049,h*.56,.024,z+w*1.17],[k,-.013,h*.69,.023,z+w*1.16],[b+.01,.013,h*rake*.68,.015,z+w*.858]],s)
  if(j===0){
    // A single broad IFF patch wraps over one shoulder.
    loft(s<0?'team':'steel',[[x+.007,h*.91,h+.003,w*.656,z],[x+span*l*.43,h*.88,h*.976+.003,w*.627,z+w*flare*.077]],s,.07)
  }
  if(j!==0||!['bastion','goliath','leviathan','citadel'].includes(id))
    grille(x+span*l*.693,h*.963,z,span*l*.348,w*.873,s)
  block('recess',nose-.003,h*rake*.529,toe,.017,.041,w*.68,s,.28)
  block('light',nose+.007,h*rake*.565,toe,.005,.011,w*.407,s)
  if(far)return true
  const out=z+w*1.166
  for(const off of [-1,1]){
    block('recess',pivot+off*.026,.016,out,.027,h*.289,.025,s,.23)
    block('trim',pivot+off*.026,.009,out+.016,.014,.016,.013,s,.21)
  }
  for(const t of [.22,.48,.74]){
    const xx=k+(b-.018-k)*t,yy=h*(.93+t*(.26+.73*rake-.93))
    disc('steel',xx,yy-.012,z+w*.351,.009,.017,8,s)
  }
  // Track tensioner at the back, capped hydraulic take-up piston.
  disc('steel',a-.049,h*.358,z,w*.32,.056,14,s,true)
  disc('recess',a-.052,h*.358,z,w*.204,.008,12,s,true)
  disc('trim',a-.056,h*.358,z,w*.139,.012,6,s,true)
  return true
}
