import { bench,type Bench,X,Y,Z } from './equipmentWorks.ts'
import type {Surface} from './hulls.ts'

// Ceramic field winding between two compression plates. The plates
// capture all of the windings, with the hot conductor visible between.
function winding(f:Bench,x:number,y:number,z:number,r:number,h:number,turns:number,tag:Surface){
  f.disc('steel',[x,y,z],Y,r*.71,h,24)
  for(const end of [0,h*.86]){
    f.disc('steel',[x,y+end,z],Y,r,h*.14,20)
    f.collar('trim',[x,y+end+h*.053,z],Y,r*1.029,r*.95,h*.038,24)
  }
  const pitch=h*.72/turns
  for(let i=0;i<turns;i++){
    const duty=tag==='light'?.265:.65
    f.disc(tag,[x,y+h*.14+pitch*i,z],Y,r*.88,pitch*duty,24)
    f.disc('glass',[x,y+h*.14+pitch*(i+duty-.02),z],Y,r*.79,pitch*(1.02-duty),24)
  }
}

function shieldL(f:Bench){
  f.casework('steel',0,61,0,345,118,458)
  winding(f,0,92,0,103,317,7,'brass')
  for(const s of [-1,1]){
    f.cast('armor',[-165,95,404,39,s*153],[-119,76,486,41,s*169],
      [32,47,431,47,s*194],[147,94,228,31,s*189])
    f.disc('steel',[0,295,s*202],[0,0,s],68,46,18)
    f.turn('trim',[105,153,s*158],[53,349,s*135],22,22,12)
    f.hose('rubber',12,[-64,118,s*189],[-84,231,s*261],[-96,376,s*213],[-91,425,s*171])
  }
  f.cap(0,287,237,58)
  f.disc('light',[0,406,0],Y,71,18)
  f.disc('glass',[0,418,0],Y,52,23,12)
  f.casework('team',-66,451,165,76,31,86)
}

function shield(f:Bench){
  f.foot(258,112)
  winding(f,0,108,0,126,357,6,'light')
  f.disc('glass',[0,463,0],Y,92,61,18)
  f.disc('steel',[0,518,0],Y,103,26,12)
  f.disc('light',[0,538,0],Y,51,14)
  for(let j=0;j<3;j++){
    const claw=bench()
    claw.cast('steel',[98,89,158,57],[153,73,487,87],[238,212,509,67],[279,322,416,55])
    claw.cast('armor',[109,421,594,36],[138,372,611,59],[219,301,554,99],[281,361,423,48])
    claw.casework('brass',177,256,0,131,87,149)
    claw.disc('steel',[201,211,0],X,72,59,12)
    claw.disc('trim',[252,211,0],X,41,28,8)
    claw.disc('steel',[277,211,0],X,23,14,6)
    claw.hose('steel',17,[196,114,47],[267,201,89],[281,316,73],[213,412,77])
    claw.turn('team',[241,446,-71],[249,471,71],23,23,8)
    claw.turn('light',[122,497,-41],[124,547,41],11,11,8)
    f.attach(claw,[0,0,0],[0,2*Math.PI*j/3-.13,0])
  }
}

function shieldH(f:Bench){
  f.casework('steel',0,79,0,486,151,722)
  for(const s of [-1,1]){
    winding(f,0,148,s*173,151,346,7,'brass')
    f.casework('steel',-163,273,s*167,173,358,229)
    f.casework('recess',66,97,322*s,237,91,113)
    for(const x of [-19,35,89,143])f.disc('trim',[x,95,s*373],[0,0,s],18,16,8)
    f.cast('armor',[-282,124,427,99,s*159],[-201,111,559,129,s*168],
      [-52,407,604,139,s*191],[116,462,563,114,s*215],[191,381,453,71,s*227])
    f.vent(-96,591,s*179,83,145)
    f.disc('trim',[96,107,286*s],Y,23,306,14)
    f.casework('team',-39,546,s*313,103,76,39)
    f.hose('rubber',24,[-182,171,s*251],[-113,250,372*s],[-173,451,s*323],[-112,517,s*204])
  }
  f.casework('recess',115,227,0,94,336,107)
  f.disc('steel',[124,342,0],X,91,104)
  f.optic(236,336,0,81,'light')
  f.collar('trim',[204,333,0],X,103,85,34)
  for(let j=0;j<3;j++)f.casework('steel',196,121+j*43,0,98,28,147)
  f.cap(-169,301,304,87)
}

function bulwarkshield(f:Bench){
  // Four induction drums under a load ring with an outboard disconnect
  // and four separate conduits to the raised central core.
  f.foot(465,152)
  winding(f,0,117,0,192,598,8,'light')
  f.collar('steel',[0,554,0],Y,446,311,113,32)
  f.collar('trim',[0,621,0],Y,458,329,27,36)
  f.disc('steel',[0,684,0],Y,159,117)
  f.collar('armor',[0,729,0],Y,173,114,98,16)
  f.disc('light',[0,809,0],Y,113,23)
  f.disc('glass',[0,831,0],Y,91,17,12)
  for(let j=0;j<4;j++){
    const drum=bench()
    winding(drum,334,123,0,139,392,6,'brass')
    drum.disc('steel',[334,479,0],Y,141,167,20)
    drum.cast('armor',[221,586,683,65],[303,543,731,117],[438,481,708,113],[507,414,587,81])
    drum.vent(362,722,0,119,164)
    drum.cast('steel',[366,426,569,111],[488,431,521,108],[531,391,442,96])
    drum.disc('steel',[441,267,0],X,91,67,16)
    drum.disc('trim',[493,267,0],X,67,39,8)
    drum.disc('recess',[519,267,0],X,41,26,6)
    drum.casework('team',488,527,0,76,55,154)
    for(const s of [-1,1]){
      drum.hose('steel',19,[386,121,s*103],[432,266,s*129],[473,358,s*104],[453,514,s*77])
      drum.turn('recess',[249,194,s*92],[144,287,s*116],41,38,10)
      drum.turn('brass',[347,637,s*83],[101,687,s*84],24,21,12)
    }
    f.attach(drum,[0,0,0],[0,j*Math.PI/2-.088,0])
  }
}

// The projected field uses a concave reflector and an offset feed.
// Concentric skins leave a narrow illuminated return along the rim.
function dome(f:Bench){
  f.foot(239,121)
  f.cast('steel',[-221,116,261,68],[-121,71,343,121],[33,76,291,107],[147,114,191,76])
  f.cap(-93,219,104,78)
  f.hose('rubber',19,[79,86,143],[2,117,189],[-144,235,191],[-136,325,167])
  const bowl=bench()
  bowl.disc('steel',[0,-74,0],Y,146,112)
  bowl.profile('armor',[0,0,0],Y,[[-57,101],[16,235],[95,329],[142,368],
    [169,374],[186,364],[174,341],[137,308],[73,211],[31,114],[28,72]],56)
  bowl.profile('glass',[0,0,0],Y,[[171,332],[132,298],[83,223],[41,128],[36,71]],52)
  bowl.collar('light',[0,162,0],Y,352,327,17,52)
  bowl.disc('steel',[0,32,0],Y,94,34)
  bowl.disc('brass',[0,61,0],Y,54,161,16)
  bowl.disc('steel',[0,211,0],Y,89,74,18)
  bowl.disc('light',[0,278,0],Y,64,22)
  bowl.disc('glass',[0,293,0],Y,43,16)
  for(let j=0;j<3;j++){
    const a=2*Math.PI*j/3
    bowl.turn('trim',[309*Math.sin(a),139,309*Math.cos(a)],
      [56*Math.sin(a),253,56*Math.cos(a)],13,11,14)
  }
  f.attach(bowl,[-27,357,0],[.43,0,-.48])
}

function domeG(f:Bench){
  // A field lens opens into six separate radiating sectors.
  f.foot(361,141)
  f.turn('steel',[0,94,0],[0,311,0],305,213,24)
  f.collar('brass',[0,236,0],Y,264,214,36)
  winding(f,0,311,0,141,283,7,'light')
  f.turn('steel',[0,587,0],[0,725,0],119,46,24)
  f.disc('trim',[0,702,0],Y,79,45,20)
  f.disc('light',[0,738,0],Y,65,23)
  for(let j=0;j<6;j++){
    const petal=bench()
    petal.cast('steel',[92,218,322,41],[201,147,348,98],[384,308,426,164],[487,429,514,169])
    petal.cast('armor',[172,276,364,69],[301,265,406,123],[439,388,519,189],[539,453,552,204],[562,502,532,178])
    petal.cast('glass',[204,354,372,65],[401,445,497,137],[493,497,547,168])
    petal.cast('light',[289,412,431,21],[478,514,551,25])
    petal.cap(261,307,109,63)
    petal.turn('steel',[201,181,0],[438,411,0],37,43,18)
    for(const s of [-1,1]){
      petal.turn('trim',[252,349,81*s],[494,519,s*153],11,11,12)
      petal.hose('brass',14,[212,142,s*112],[346,254,s*98],[441,335,s*107],[456,437,s*87])
      petal.bolt(514,549,s*128,11)
    }
    f.attach(petal,[0,0,0],[0,j*Math.PI/3,0])
  }
}

function aegisT(f:Bench){
  // A three-legged support holds the overhead focus hoop off the
  // core. The inner inductors and central lens remain visible through it.
  f.foot(521,151)
  f.disc('steel',[0,117,0],Y,317,224)
  winding(f,0,326,0,244,492,10,'brass')
  f.disc('glass',[0,814,0],Y,199,73,36)
  f.collar('light',[0,855,0],Y,217,179,37)
  f.turn('steel',[0,886,0],[0,1014,0],133,91,32)
  f.disc('light',[0,1001,0],Y,104,34)
  f.collar('steel',[0,926,0],Y,481,389,87,48)
  f.collar('light',[0,979,0],Y,491,418,21,48)
  f.collar('armor',[0,1014,0],Y,488,379,41,36)
  for(let j=0;j<3;j++){
    const tower=bench()
    tower.cast('steel',[233,135,368,154],[385,107,721,142],[522,172,884,148],[611,327,591,107])
    tower.cast('armor',[311,345,594,121],[418,218,951,133],[561,305,847,167],[672,189,566,118])
    tower.cast('steel',[396,812,984,69],[502,721,958,92],[611,529,714,93])
    tower.cast('armor',[322,932,1053,63],[406,885,1094,87],[529,759,1054,119],[647,607,794,77])
    tower.vent(466,1071,0,114,136)
    tower.casework('team',607,513,0,107,87,266)
    tower.disc('recess',[559,351,0],X,109,93,18)
    tower.disc('trim',[638,351,0],X,71,31,14)
    tower.optic(674,351,0,64,'light')
    tower.cap(489,396,137,107)
    tower.cast('steel',[554,398,643,62],[646,420,563,92],[697,469,539,72])
    for(const s of [-1,1]){
      tower.turn('steel',[381,641,s*116],[487,873,s*127],51,41,12)
      tower.turn('trim',[395,693,s*143],[464,841,s*149],26,25,14)
      tower.disc('brass',[469,798,s*132],[0,0,s],46,47,12)
      tower.disc('recess',[469,798,s*167],[0,0,s],27,23,8)
    }
    for(const y of [483,521,559])tower.casework('recess',663-(y-483)*.37,y,0,77,19,116)
    for(const s of [-1,1]){
      tower.hose('steel',29,[462,123,s*151],[432,363,s*248],[474,671,s*208],[488,891,s*73])
      tower.hose('brass',18,[289,223,s*112],[371,417,s*195],[399,652,s*192],[367,712,s*78])
      tower.disc('steel',[335,272,s*145],Y,31,463,16)
      tower.turn('trim',[337,714,s*145],[352,975,s*67],21,21,14)
    }
    f.attach(tower,[0,0,0],[0,j*2*Math.PI/3+.12,0])
  }
}

export const fieldKits={shieldL,shield,shieldH,bulwarkshield,dome,domeG,aegisT}
