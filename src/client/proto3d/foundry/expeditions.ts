import { monolithTub } from './monolith.ts'
import { lanceTub } from './lance.ts'
import {aegisCell} from './aegis.ts'
import {gunCarriage} from './gunCarriage.ts'
import {scoutCell} from './scout.ts'
import {skyCarrier} from './skyCarrier.ts'
import {skyCruiser} from './skyCruiser.ts'
import {peregrineCell} from './peregrineCell.ts'
import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'

// Flight decks, field carriages and siege machinery. Local +X is the bow.
export function expedition(h:Tooling,id:string,far:boolean,forwardCoil=false) {
  const {loft,disc,grille,block}=h
  const sides=[-1,1], n=far?12:32
  function optic(x:number,y:number,z:number,s:number){
    block('steel',x,y,z,.057,.039,.086,s,.28)
    block('glass',x+.029,y+.009,z,.009,.022,.071,s)
    block('light',x+.035,y+.011,z,.005,.009,.038,s)
  }
  function mast(x:number,z:number,y:number,s:number){
    if(far)return
    disc('steel',x,y,z,.014,.036,10,s)
    disc('trim',x,y+.036,z,.005,.036,8,s)
    disc('steel',x,y+.072,z,.0025,.121,6,s)
  }
  function bearing(x=0,r=.16){
    disc('recess',x,.13,0,r,.089,n)
    disc('steel',x,.219,0,r*.94,.022,n)
    disc('armor',x,.241,0,r*.9,.026,n)
  }
  switch(id){
    case 'scout':scoutCell(h,far);break
    case 'carriage':gunCarriage(h,far);break
    case 'aegis':aegisCell(h,far);break
    case 'saucer':peregrineCell(h,far,forwardCoil);break
    case 'scorpion':
      loft('steel',[[-.43,-.047,.148,.172],[-.244,-.093,.207,.314],[.131,-.08,.214,.276],[.448,.014,.129,.092]])
      loft('armor',[[-.453,.089,.204,.158],[-.267,.112,.24,.211],[.196,.095,.239,.158],[.445,.048,.153,.092]])
      grille(-.325,.238,0,.139,.234,1)
      for(const s of sides){
        for(let j=0;j<3;j++){
          const x=-.35+j*.095
          block('armor',x,.076,.259,.089,.167,.134,s,.28)
          block('steel',x,.137,.327,.063,.052,.014,s,.2)
        }
        optic(.351,.159,.095,s)
      }
      bearing()
      break
    default:return capital(h,id,far,mast)
  }
  return true
}

function capital(h:Tooling,id:string,far:boolean,
  mast:(x:number,z:number,y:number,s:number)=>void){
  const {loft,disc,grille,block,shell}=h
  const n=far?12:32
  switch(id){
    case 'carrier':skyCarrier(h,far);break
    case 'broodmother':
      // Vault over an open hangar. Two longerons reach the loading lip,
      // leaving a full-depth cavity between the doorposts.
      loft('steel',[[-.462,.017,.185,.153],[-.302,-.116,.277,.211],[.059,-.137,.314,.192],[.139,-.109,.253,.172]])
      loft('armor',[[-.474,.087,.176,.117],[-.239,.089,.328,.162],[.082,.135,.357,.16],[.289,.188,.322,.186],[.444,.162,.241,.161]])
      block('recess',.143,-.101,0,.009,.291,.32)
      for(const x of [.178,.245,.312,.379]){
        block('steel',x,.14,0,.021,.06,.313)
        block('light',x,.137,0,.013,.005,.064)
      }
      block('steel',.289,-.134,0,.32,.047,.294,1,.18)
      block('recess',.405,.153,0,.087,.041,.286)
      block('light',.45,.166,0,.006,.009,.21)
      for(const s of [-1,1]){
        loft('steel',[[-.322,.01,.141,.115,.291],[-.255,-.056,.165,.157,.304],[.222,-.061,.161,.157,.303],[.308,.016,.15,.095,.301]],s)
        for(const x of [-.102,.081]){
          const ring=(z:number,r:number):Point[]=>Array.from({length:n},(_,i)=>{
            const a=i*Math.PI*2/n
            return [x+r*Math.cos(a),.197+r*Math.sin(a),z]
          })
          shell('steel',[ring(.163,.02),ring(.186,.061),ring(.216,.079),ring(.366,.079),ring(.399,.068),ring(.417,.037),ring(.421,.012)],s)
          for(const z of [.222,.36])shell('trim',[ring(z,.081),ring(z+.009,.081)],s)
          shell('armor',[ring(.28,.08),ring(.305,.08)],s)
          block('armor',x,.081,.432,.163,.068,.055,s,.22)
          if(!far)block('brass',x,.107,.462,.038,.012,.008,s)
        }
        for(const x of [-.282,-.194,.181,.282]){
          const outer=Math.abs(x)>.2
          loft('armor',[[x-.019,.087,outer?.277:.196,.123,.297],[x+.019,.074,outer?.264:.188,.126,.295]],s)
        }
        loft('armor',[[.182,-.065,.297,.031,.158],[.305,-.104,.248,.049,.16],[.44,-.127,.162,.034,.146],[.47,-.092,.191,.024,.168]],s)
        loft('team',[[.335,.172,.238,.04,.191],[.374,.164,.21,.036,.191]],s)
        // Cantilevered hangar cheeks leave the launch aperture open.
        // Each covers a hoist cylinder whose rod enters the door track.
        loft('steel',[[.217,.089,.244,.031,.28],[.296,.074,.287,.071,.293],[.422,.035,.22,.049,.228],[.521,.019,.106,.027,.193]],s)
        loft('armor',[[.233,.174,.221,.035,.283],[.314,.193,.304,.067,.289],[.42,.125,.241,.058,.239],[.492,.079,.191,.04,.21],[.546,.053,.088,.018,.19]],s)
        loft('team',[[.339,.242,.292,.039,.275],[.367,.215,.275,.039,.26]],s)
        loft('steel',[[-.531,.029,.114,.033,.254],[-.398,-.007,.188,.071,.262],[-.284,.076,.221,.075,.302],[-.231,.081,.212,.031,.343]],s)
        loft('armor',[[-.507,.078,.166,.044,.262],[-.419,.132,.247,.051,.269],[-.285,.151,.279,.053,.306]],s)
        if(!far){
          disc('steel',.286,.107,.272,.026,.136,14,s,true)
          disc('trim',.381,.107,.272,.014,.086,12,s,true)
          disc('steel',.455,.107,.272,.023,.022,12,s,true)
          block('armor',.463,.072,.249,.023,.046,.058,s,.18)
          for(const z of [.235,.286]){
            disc('steel',-.539,.102,z,.022,.065,12,s,true)
            disc('recess',-.544,.102,z,.017,.007,12,s,true)
          }
          // A split roll-up door drum and its two external bearings.
          block('steel',.376,.239,.069,.052,.049,.133,s,.21)
          for(const z of [.024,.114])block('trim',.38,.257,z,.042,.013,.012,s,.17)
          loft('steel',[[.207,.257,.34,.018,.148],[.302,.24,.318,.019,.146],[.413,.182,.267,.017,.137]],s)
          for(const x of [.234,.266,.298])block('armor',x,.296,.133,.015,.041-(x-.234)*.18,.055,s,.16)
        }
        // Stow the ramps across the hangar for travel. The two leaves
        // register against the doorposts above the lower hinge beam.
        block('recess',.421,-.103,.072,.043,.258,.144,s)
        loft('armor',[[.429,-.106,.151,.068,.072],[.466,-.089,.127,.065,.072],[.489,-.036,.056,.058,.072]],s)
        block('steel',.442,-.121,.073,.053,.047,.153,s,.23)
        if(!far){
          block('recess',.49,-.025,.072,.005,.072,.095,s)
          for(let j=0;j<5;j++)block('steel',.493,-.021+j*.014,.072,.011,.006,.089,s)
          for(const z of [.024,.118]){
            block('steel',.46,-.107,z,.035,.064,.028,s,.18)
            block('trim',.467,.083,z,.023,.015,.012,s)
            block('brass',.48,-.09,z,.008,.012,.018,s)
          }
          // Armored access doors shield the lower hydraulic bay.
          for(let j=0;j<4;j++){
            const x=-.176+j*.113
            block('recess',x,-.042,.462,.111,.118,.016,s)
            block('armor',x,-.033,.474,.103,.099,.022,s,.16)
            for(const u of [-.027,.027])block('steel',x+u,.046,.486,.019,.029,.009,s)
            block('trim',x,-.019,.486,.04,.006,.005,s)
          }
          // Protective hoops and a handrail along the exposed cylinders.
          for(const x of [-.102,.081]){
            disc('steel',x,.185,.412,.023,.037,12,s)
            block('steel',x,.217,.414,.015,.044,.018,s)
          }
          disc('trim',-.114,.257,.414,.007,.211,8,s,true)
        }
        loft('armor',[[.221,.079,.254,.064,.176],[.349,.022,.223,.073,.176],[.454,-.071,.202,.028,.182]],s)
        for(const x of [.296,.357,.418]){
          block('steel',x,-.091,.128,.017,.194,.014,s)
          block('light',x,.082,.104,.019,.006,.013,s)
        }
        for(let i=0;i<5;i++)block('brass',.26+i*.036,.062,.119,.013,.009,.019,s)
        mast(-.245,.117,.292,s)
        grille(-.274,.312,.067,.096,.071,s)
      }
      disc('steel',0,.314,0,.143,.039,n)
      disc('armor',0,.353,0,.129,.017,n)
      break
    case 'dreadnought':skyCruiser(h,far);break
    case 'lance':lanceTub(h,far);break
    case 'monolith':monolithTub(h,far);break
    default:return false
  }
  return true
}
