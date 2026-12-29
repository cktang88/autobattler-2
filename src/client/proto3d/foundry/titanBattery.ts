import {makeShell} from './hulls.ts'
import {crawler} from './crawlers.ts'

// XL saddle for the tracked Titan. A large hollow ring sits over the
// telescope. Neither the blast cheeks nor the powerpack cross the central
// swept volume. The emitter, the rail and the arc gun need different feeds.
export function titanBattery(far:boolean,id:string,axis:number){
  const {tools,finish}=makeShell(far)
  const mill=(s:number)=>crawler(tools,far,s,1,1,true)
  const {cast,sheet,turn}=mill(1)
  const rail=id==='massdriver',arc=id==='stormcore',y=axis*1000
  turn('steel',[0,-12,0],[0,47,0],343,398,52)
  turn('recess',[0,43,0],[0,71,0],406,404,52)
  turn('steel',[0,67,0],[0,97,0],391,362,52)
  turn('recess',[0,96,0],[0,129,0],287,236,44)
  if(!far)for(let i=0;i<26;i++){
    const a=i*Math.PI/13,c=Math.cos(a),s=Math.sin(a)
    turn('steel',[397*c,31,397*s],[414*c,59,414*s],12,9,6)
  }
  // Heat sink vestibule at the back of the rotating platform. The
  // central armored cover stops before the travelling receiver.
  cast('steel',[-686,122,219,145],[-611,54,326,211],
    [-397,18,289,322],[-283,29,164,304],[-164,48,109,201])
  cast('recess',[-701,147,233,146],[-581,106,306,202],[-438,219,321,144])
  sheet('armor',41,[-601,-139,139,337,337],[-471,-188,188,369,369],[-352,-131,131,278,278])
  tools.grille(-.495,.367,0,.135,.202,1)
  if(far)for(let j=0;j<5;j++){
    const x=-548+j*27
    turn('steel',[x,377,-91],[x,377,91],7,7,6)
  }
  if(!far){
    for(const z of [-162,162]){
      turn('steel',[-628,207,z],[-708,207,z],41,39,16)
      turn('recess',[-705,207,z],[-714,207,z],31,31,16)
      turn('trim',[-718,207,z],[-721,207,z],14,14,8)
    }
    for(let i=0;i<5;i++){
      turn('steel',[-707,146+21*i,-105],[-707,146+21*i,105],8,8,9)
    }
    turn('steel',[-422,262,0],[-275,131,0],54,51,16)
  }
  for(const s of [-1,1]){
    const {cast,sheet,turn,pipe,bolt,pad}=mill(s)
    const z=rail?18:0
    // Triangulated trunnion. The rear diagonal runs all the way to the
    // buttress and a shorter forward web runs under the journal. Keep
    // the leading split open so the muzzle can depress over the glacis.
    cast('steel',[-644,141,228,37,243],[-441,56,191,136,296],
      [-172,33,167,146,274],[136,53,152,117,284],[387,124,201,59,287])
    cast('steel',[-419,117,206,76,283],[-127,98,319,107,291],
      [161,101,397,96,287+z],[293,136,391,102,291+z],[462,206,297,36,257+z])
    cast('armor',[-168,168,287,42,284],[63,184,392,75,309+z],
      [191,197,434,91,301+z],[309,236,408,82,283+z],[455,259,305,26,269+z])
    // The inner shaft enters the gun receiver. The outer shoulder carries a
    // replaceable bearing cap with its own depressor and captive retaining ring.
    turn('steel',[215,y,93],[215,y,379+z],89,121,28)
    turn('recess',[215,y,342+z],[215,y,401+z],142,132,32)
    turn('steel',[215,y,391+z],[215,y,422+z],123,118,30)
    turn('armor',[215,y,416+z],[215,y,437+z],96,87,28)
    turn('recess',[215,y,436+z],[215,y,445+z],61,63,26)
    turn('steel',[215,y,443+z],[215,y,456+z],44,42,18)
    sheet('steel',36,[-137,212,389+z,381,337],[11,207,432+z,448,395],
      [158,209,428+z,476,414],[307,211,391+z,439,385],[456,211,336,342,301])
    sheet('armor',31,[-139,216,329,394,355],[0,215,372+z,456,409],
      [137,203,395+z,489,432],[224,194,384+z,468,416])
    sheet('armor',31,[232,196,382+z,463,415],[322,207,376+z,434,381],[457,211,327,348,308])
    if(!far){
      turn('steel',[213,y,454+z],[213,y,466+z],26,27,8)
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        bolt(215+108*Math.cos(a),y+108*Math.sin(a),422+z,8,true)
      }
      turn('steel',[-201,107,369],[-97,187,394],36,33,18)
      turn('trim',[-108,181,391],[110,271,396+z],19,19,14)
      turn('armor',[126,273,364+z],[126,273,416+z],44,39,16)
      turn('trim',[126,273,413+z],[126,273,434+z],21,20,8)
      pipe(9,[-219,112,347],[-153,94,392],[-35,121,408],[87,201,396+z],[141,233,374+z])
      turn('steel',[341,303,326+z],[424,279,307],21,16,10)
      bolt(14,437,263,8)
      bolt(262,435,245,8)
    }
    if(rail) {
      // Breech-loader. A lateral clamp frame holds three long sabot
      // cartridges each side, partly covered by a single blow-off panel.
      cast('steel',[-786,131,284,54,276],[-649,84,335,125,339],
        [-334,99,401,147,354],[-121,167,344,117,312])
      for(let i=0;i<3;i++){
        const t=i*73,z=401+i*23
        turn('recess',[-713,161+t,z],[-205,196+t,z],46,47,18)
        turn('steel',[-743,158+t,z],[-629,165+t,z],39,41,16)
        turn('trim',[-755,158+t,z],[-741,158+t,z],26,26,14)
        if(!far)turn('brass',[-703,160+t,z],[-678,162+t,z],48,48,16)
      }
      sheet('armor',52,[-751,219,321,309,279],[-572,211,468,434,369],
        [-394,217,503,456,423],[-128,227,421,449,377])
      sheet('team',37,[-459,242,503,457,421],[-357,241,502,465,421])
      tools.grille(-.267,.446,.322,.148,.108,s)
      if(far)for(const x of [-311,-269,-227]){
        turn('steel',[x,454,275],[x,454,367],11,11,6)
      }
      if(!far){
        for(const x of [-544,-328]){
          turn('steel',[x,138,465],[x,361,508],21,19,12)
          turn('trim',[x,139,464],[x,117,469],23,23,10)
        }
        turn('steel',[-667,298,319],[-468,431,342],15,15,10)
      }
    }else if(arc){
      // The induction bank lives in two porcelain insulators between
      // spread cheek fins. Tall copper arcs bridge the separated buses.
      cast('steel',[-671,106,184,56,338],[-483,64,264,133,384],
        [-204,129,275,94,314],[-84,154,297,51,304])
      for(let j=0;j<2;j++) {
        const x=-507+j*214,z=371-j*58
        turn('steel',[x,173,z],[x,392,z],102,78,22)
        turn('armor',[x,251,z],[x,419,z],84,69,18)
        for(let t=0;t<4;t++){
          const y=262+32*t
          turn('recess',[x,y,z],[x,y+25,z],97,88,20)
          if(!far)turn('brass',[x,y+23,z],[x,y+29,z],86,85,20)
        }
        turn('steel',[x,398,z],[x,459,z],74,63,18)
        turn('steel',[x,457,z],[x,468,z],49,49,18)
      }
      turn('steel',[-507,448,371],[-293,448,313],32,32,14)
      turn('brass',[-470,448,361],[-371,448,334],36,36,14)
      cast('armor',[-612,96,208,17,455],[-366,86,213,33,489],
        [-161,119,361,29,461],[-73,231,418,16,388])
      if(!far)pipe(13,[-513,263,387],[-463,265,493],[-181,305,483],[-105,291,376])
    }else{
      // A bank of sloping cold plates dumps heat from each emitter into
      // the return manifold. A vaulted shoulder shields the upper feed.
      cast('steel',[-699,117,214,62,287],[-504,97,311,119,366],
        [-251,107,354,118,369],[-84,136,327,68,311])
      cast('recess',[-621,164,239,37,395],[-514,147,306,62,419],
        [-271,131,364,51,421],[-193,177,332,38,388])
      for(let j=0;j<9;j++){
        const x=-581+j*39,y=269+j*11,z=442+Math.min(j,8-j)*6
        turn('steel',[x,158,z],[x+53,y,z+4],16,16,8)
        if(!far)turn('trim',[x,160,z+11],[x+53,y,z+16],6,6,7)
      }
      turn('steel',[-637,276,292],[-109,387,277],73,56,26)
      turn('armor',[-461,317,288],[-183,374,279],73,63,24)
      for(const x of [-589,-223]){
        const y=285+(x+589)*.207
        turn('steel',[x,y,289],[x+35,y+7,288],81,79,22)
        if(!far)turn('trim',[x+6,y+2,288],[x+14,y+4,288],83,82,20)
      }
      sheet('steel',31,[-721,247,353,284,223],[-521,195,469,362,319],
        [-376,212,495,402,349],[-205,211,486,438,384],[-68,202,395,433,335])
      sheet('armor',28,[-696,249,387,294,252],[-514,251,452,372,327],[-357,244,469,417,361])
      turn('steel',[-645,333,371],[-411,397,422],12,11,10)
      sheet('team',32,[-353,243,471,418,369],[-264,241,474,439,378])
      sheet('armor',34,[-257,235,471,444,386],[-124,219,438,464,383],[-74,211,401,436,354])
      if(!far){
        pipe(12,[-648,177,414],[-606,128,441],[-487,129,476],[-244,127,461],[-162,154,389])
        turn('steel',[-663,262,371],[-411,351,433],12,13,10)
        turn('steel',[-644,189,289],[-725,193,266],61,54,18)
        turn('recess',[-712,193,269],[-738,193,262],43,41,16)
        for(let i=0;i<3;i++)pad('steel',-741,171+i*17,265,9,9,63)
      }
    }
    if(far){
      // Keep the upper rail and journal legible after the captive bolts
      // disappear. A single long highlight defines each shoulder.
      turn('trim',[-118,410,248],[118,487,245],11,10,7)
      turn('steel',[245,462,248],[424,357,248],16,13,8)
    }
    if(s===1) {
      // Panoramic search head with a protected objective. The raised
      // sight sits outside the path of the breech at maximum depression.
      cast('steel',[-188,327,434,54,311],[-58,363,521,107,329],[76,374,492,81,303])
      turn('steel',[-38,447,327],[-38,520,327],99,101,26)
      turn('recess',[-38,514,327],[-38,539,327],104,104,26)
      cast('armor',[-124,507,581,66,327],[-37,514,612,104,327],[81,531,591,72,327])
      turn('steel',[12,568,326],[99,568,326],53,58,20)
      turn('glass',[94,568,326],[108,568,326],47,48,20)
      if(!far){
        turn('light',[105,582,341],[111,582,341],14,12,12)
        pad('steel',-23,608,328,135,13,106)
        turn('steel',[-85,593,348],[-88,649,348],15,13,10)
        turn('trim',[-88,642,348],[-94,719,348],6,4,7)
      }
    }else if(!far){
      // A smaller fixed thermal sight on the other journal.
      cast('steel',[83,397,482,48,282],[188,427,531,58,282],[243,409,487,47,282])
      turn('steel',[192,481,281],[263,481,281],35,35,18)
      turn('glass',[257,481,281],[268,481,281],31,30,16)
    }
  }
  return finish()
}
