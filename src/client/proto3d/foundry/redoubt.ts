import type { Tooling } from './platforms.ts'
import type { Point } from './hulls.ts'

// The crest of each octagonal corner tower is the turret's actual yaw seat.
// The two front batteries control the gate, the rear pair protect the flanks.
export const citadelSeats = [
  [.336,.406,-.386], [.336,.406,.386],
  [-.336,.421,-.386], [-.336,.421,.386],
] as const

export function redoubt({loft,disc,block,grille,shell}:Tooling,far:boolean){
  const n=far?12:24
  // Each setback has a gallery, recessed gunmetal lip, slim row of observation
  // ports and a cast cap. Breaches on the centreline carry the vehicle gate.
  function gallery(x:number,y:number,l:number,w:number,rise:number){
    const top=y+rise
    loft('steel',[[x-l,y,top-.029,w*.81],[x-l+.036,y,top-.017,w],[x+l-.016,y,top-.017,w],[x+l,y,top-.031,w*.94]])
    block('glass',x,top-.029,0,l*1.938,.027,w*1.968)
    block('armor',x,top-.006,0,l*1.98,.014,w*1.995,1,.34)
    if(!far)for(const s of [-1,1]){
      for(let j=.017;j<w*.85;j+=.033){
        block('steel',x+l*.972,top-.024,j,.011,.019,.004,s)
        block('brass',x+l*.972,top-.019,j+.016,.006,.011,.018,s)
      }
      for(let j=-l*.73;j<l*.86;j+=.054){
        block('steel',x+j,top-.024,w*.984,.011,.017,.007,s)
        block('brass',x+j+.021,top-.018,w*.984,.021,.008,.005,s)
      }
    }
  }

  // Main keep is offset aft so that the front elevation reads as stairs.
  gallery(0,.009,.433,.45,.193)
  gallery(-.028,.196,.363,.368,.125)
  gallery(-.063,.315,.288,.286,.111)
  gallery(-.109,.422,.193,.211,.092)
  gallery(-.133,.505,.121,.127,.082)
  gallery(-.131,.587,.076,.082,.047)
  disc('steel',-.129,.631,0,.054,.027,n)
  disc('armor',-.129,.658,0,.041,.023,n)
  disc('trim',-.129,.681,0,.006,.114,8)
  block('steel',-.129,.698,0,.013,.013,.089)

  // Reinforced rolling gate and sloped glacis.
  loft('armor',[[.344,-.022,.241,.134],[.405,-.031,.219,.135],[.517,-.068,.109,.097]])
  block('recess',.512,-.069,0,.023,.164,.157)
  for(let j=-3;j<=3;j++)block('steel',.526,-.061,.018*j,.008,.137,.015)
  for(const s of [-1,1]){
    loft('armor',[[.365,-.032,.223,.048,.16],[.456,-.039,.176,.045,.161],[.499,-.071,.087,.041,.161]],s)
    grille(.394,.21,.168,.058,.054,s)
    block('armor',.45,.125,.028,.063,.031,.159,s,.25)
    block('light',.485,.134,.042,.01,.006,.052,s)
    // An uninterrupted armored buttress down the front of each terrace.
    for(const [x,y,z,w] of [[.443,.02,.213,.029],[.339,.177,.17,.03],[.22,.295,.131,.025],[.083,.407,.101,.021]]){
      loft('armor',[[x-.114,y+.016,y+.132,w,z],[x-.074,y,y+.143,w,z],[x+.025,y-.004,y+.021,w,z]],s)
    }
    for(const [y,z,x] of [[.019,.465,.178],[.201,.375,.137],[.318,.287,.099]]){
      for(const sign of [-1,1])loft('armor',[[x*sign-.033,y,y+.027,.06,z-.046],[x*sign-.023,y,y+.119,.044,z-.052],[x*sign+.023,y,y+.119,.044,z-.052],[x*sign+.033,y,y+.029,.06,z-.046]],s)
    }
    for(let j=-1;j<=1;j++)block('team',.337,.229,.038*j+.016,.008,.042,.022,s)
    grille(-.297,.426,.08,.065,.059,s)
    if(!far)for(const [x,y,z] of [[-.126,.588,.107],[-.199,.512,.185],[-.331,.325,.285]]){
      disc('armor',x,y,z,.018,.019,10,s)
      disc('steel',x,y+.019,z,.004,.079,6,s)
    }
  }
  for(const [x,h,w] of citadelSeats){
    const z=Math.abs(w),s=Math.sign(w)
    const section=(y:number,r:number):Point[]=>Array.from({length:10},(_,i)=>{
      const a=(i+.5)*Math.PI/5
      return [x+r*Math.sin(a),y,z+r*Math.cos(a)]
    })
    shell('armor',[section(.015,.142),section(.108,.142),section(.285,.097),section(.314,.092)],s)
    shell('steel',[section(.112,.145),section(.121,.143)],s)
    shell('steel',[section(.28,.103),section(.301,.104)],s)
    shell('glass',[section(.301,.099),section(.326,.098)],s)
    shell('armor',[section(.326,.107),section(h-.022,.088)],s)
    disc('steel',x,h-.022,z,.089,.013,n,s)
    disc('armor',x,h-.009,z,.082,.011,n,s)
    if(!far){
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5
        block('brass',x+.095*Math.sin(a),.307,z+.095*Math.cos(a),.012,.01,.012,s)
      }
      block('team',x,.054,z+.137,.052,.039,.008,s)
      for(const side of [-1,1])block('steel',x+side*.112,.031,z+.059,.041,.103,.065,s,.28)
    }
  }
}

// Two independent casemates flank the command block, two smaller roof guns
// defend the stern. Keep these origins shared with the armor geometry.
export const monarchSeats=[
  [.112,.298,-.331],[.112,.298,.331],
  [-.294,.302,-.377],[-.294,.302,.377],
] as const
