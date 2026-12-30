import { bench,type Bench,X,Y,Z } from './equipmentWorks.ts'

// Field replacement sleeves ship on the rails carrying the slide. Dark
// inner walls, actual ports and a blind cap distinguish them from a round.
function shortbarrel(f:Bench){
  f.disc('steel',[-371,0,0],X,142,451)
  f.collar('armor',[-321,0,0],X,203,135,218,12)
  f.collar('team',[-207,0,0],X,208,195,51,12)
  f.collar('brass',[-119,0,0],X,182,131,43)
  f.collar('steel',[-79,0,0],X,184,131,139,16)
  f.collar('recess',[16,0,0],X,151,104,61)
  f.collar('steel',[239,0,0],X,171,92,91)
  f.collar('trim',[314,0,0],X,149,106,24)
  for(let j=0;j<8;j++){
    const arm=bench()
    arm.cast('steel',[42,117,169,45],[214,107,181,48],[296,107,154,37])
    arm.cast('armor',[33,152,175,42],[177,151,182,41],[274,169,181,36])
    arm.bolt(81,176,0,14)
    f.attach(arm,[0,0,0],[j*Math.PI/4,0,0])
  }
  f.casework('steel',-142,-166,0,491,83,152)
  f.disc('steel',[-249,0,-264],Z,86,522)
  f.cap(-249,0,229,82)
  f.casework('steel',-208,194,0,247,53,117)
  f.vent(-211,222,0,126,64)
}

function longbarrel(f:Bench){
  f.profile('steel',[0,0,0],X,[[-628,92],[-571,95],[-548,113],[-307,103],[-251,84],
    [258,71],[313,68],[479,60],[556,62],[573,49],[573,34],[328,34]])
  f.disc('recess',[292,0,0],X,51,39)
  for(const x of [-513,-388,-291]){
    f.collar('armor',[x,0,0],X,131,101,74,16)
    f.collar('trim',[x+71,0,0],X,122,101,12,18)
  }
  f.collar('team',[-436,0,0],X,119,104,37)
  for(const x of [-207,-174,-141,-108,-75])f.collar('steel',[x,0,0],X,105,76,21)
  f.collar('brass',[-52,0,0],X,92,73,22)
  f.collar('steel',[277,0,0],X,93,65,58,12)
  f.collar('trim',[469,0,0],X,71,57,41,24)
  for(const s of [-1,1]){
    f.disc('steel',[-482,-79,122*s],X,31,452,14)
    f.disc('trim',[-52,-79,122*s],X,17,337,14)
    f.cast('armor',[250,-108,-44,23,119*s],[298,-108,9,57,91*s],[336,-101,11,29,84*s])
    f.casework('steel',-408,-103,113*s,206,96,89)
  }
  f.cast('armor',[-491,99,135,48],[-421,105,186,48],[-236,98,151,46],[-28,70,105,22])
  f.vent(-378,176,0,74,68)
  f.cap(-362,-56,125,63)
}

function shell(he:boolean){
  const round=bench()
  round.disc('steel',[0,0,0],Y,81,31)
  round.disc('brass',[0,26,0],Y,69,215)
  round.collar('trim',[0,38,0],Y,72,65,18,24)
  round.collar('steel',[0,192,0],Y,74,64,38,20)
  if(he){
    round.turn('steel',[0,207,0],[0,326,0],71,63,24)
    round.collar('heat',[0,271,0],Y,69,63,38)
    round.turn('steel',[0,321,0],[0,386,0],63,34,24)
    round.disc('brass',[0,383,0],Y,26,21,10)
  }else{
    round.turn('steel',[0,201,0],[0,302,0],71,47,24)
    round.collar('team',[0,242,0],Y,64,51,32)
    round.disc('steel',[0,296,0],Y,33,128)
    round.turn('trim',[0,386,0],[0,526,0],36,8,22)
    round.collar('brass',[0,336,0],Y,37,32,21,24)
  }
  return round
}

function heavyrounds(f:Bench){
  f.casework('steel',0,66,0,321,126,571)
  f.casework('armor',-119,132,0,94,251,559)
  for(const s of [-1,0,1]){
    f.disc('recess',[0,119,s*181],Y,88,33,18)
    f.attach(shell(false),[-9,133,s*181],[0,0,-.11])
    f.collar('steel',[0,181,s*181],Y,82,67,44,12)
    f.casework('armor',139,92,s*181,57,87,154)
    f.disc('steel',[164,90,s*181],X,31,11,8)
    f.disc('trim',[174,90,s*181],X,18,9,6)
  }
  f.hose('steel',18,[62,83,255],[0,121,329],[-91,121,329],[-111,91,246])
}

function herounds(f:Bench){
  f.casework('steel',-39,38,0,422,73,594)
  for(const x of [-138,43])for(const z of [-181,0,181]){
    f.disc('recess',[x,66,z],Y,88,31,20)
    f.attach(shell(true),[x,79,z])
  }
  for(const z of [-269,269]){
    f.casework('armor',-42,137,z,397,224,37)
    f.casework('team',-144,124,z,79,102,44)
  }
  f.casework('armor',135,118,0,56,134,518)
  f.casework('recess',157,162,0,39,93,127)
  f.casework('trim',184,168,0,21,89,66)
  f.hose('steel',16,[-152,172,277],[-112,234,329],[23,234,329],[66,178,279])
}

function ammorack(f:Bench){
  f.cast('steel',[-392,0,77,183],[-293,19,131,228],[288,19,131,226],[354,0,97,206])
  for(let i=0;i<7;i++){
    const x=-302+i*94,y=148+Math.max(0,i-3)*13
    f.disc('brass',[x,y,-186],Z,43,217,22)
    f.disc('steel',[x,y,11],Z,47,72,18)
    f.turn('trim',[x,y,77],[x,y,187],43,9,18)
    f.disc('steel',[x,y,-111],Z,49,53,14)
    f.disc('heat',[x,y,34],Z,48,19,18)
  }
  f.casework('armor',-12,156,-188,698,106,68)
  f.casework('armor',-12,66,209,671,105,67)
  for(const x of [-347,309]){
    f.casework('steel',x,149,0,57,236,426)
    f.hose('steel',17,[x,222,154],[x,311,113],[x,311,-113],[x,222,-154])
    f.cap(x,138,204,42)
  }
  f.casework('team',147,75,231,127,51,37)
  f.casework('steel',-93,79,225,215,66,46)
  for(let j=0;j<6;j++)f.pad('trim',-169+j*31,79,248,12,46,8)
}

function scrapmine(f:Bench){
  f.disc('steel',[0,0,0],Y,276,137,32)
  f.collar('recess',[0,27,0],Y,309,263,91)
  f.turn('armor',[0,126,0],[0,223,0],221,147,24)
  f.disc('steel',[0,221,0],Y,142,37)
  f.disc('heat',[0,253,0],Y,74,14)
  f.disc('recess',[0,261,0],Y,53,19,8)
  for(let j=0;j<9;j++){
    const jaw=bench()
    jaw.cast('steel',[130,91,198,43],[232,38,184,68],[358,24,146,58],[391,37,73,34])
    jaw.cast('armor',[164,173,212,47],[224,156,199,57],[339,124,204,51],[358,116,151,42])
    jaw.bolt(212,201,0,14)
    jaw.disc('steel',[332,103,0],X,37,29,8)
    jaw.disc('brass',[359,103,0],X,19,11,8)
    jaw.disc('steel',[307,53,-61],Z,37,131,12)
    jaw.disc('trim',[307,53,64],Z,22,18,8)
    jaw.turn('steel',[249,168,0],[317,198,0],19,19,8)
    jaw.disc('brass',[311,188,0],Y,13,21,8)
    f.attach(jaw,[0,0,0],[0,2*Math.PI*j/9,0])
  }
}

function selfdestruct(f:Bench){
  f.casework('steel',-17,109,0,568,214,516)
  for(const z of [-159,0,159]){
    f.disc('brass',[-327,218,z],X,84,574,20)
    f.disc('steel',[193,218,z],X,87,111,24)
    f.disc('recess',[293,218,z],X,68,26,16)
    f.disc('heat',[317,218,z],X,46,15,12)
    f.disc('steel',[330,218,z],X,33,21,8)
  }
  for(const x of [-232,74]){
    f.casework('armor',x,238,0,114,219,539)
    f.casework('steel',x,335,0,127,65,193)
    f.hose('rubber',17,[x,352,0],[x,406,116],[x,362,249],[x,176,246])
  }
  f.casework('recess',-67,266,0,193,169,286)
  f.casework('steel',-71,367,0,162,68,247)
  f.casework('heat',-76,397,0,109,24,175)
  f.casework('steel',-76,413,0,62,18,134)
  f.casework('armor',-22,68,249,384,82,59)
  for(const x of [-239,69]){
    f.casework('steel',x,253,267,92,105,36)
    f.disc('trim',[x,253,278],Z,36,19,8)
    f.disc('recess',[x,253,292],Z,19,11,6)
    f.bolt(x,347,179,16)
  }
  f.hose('steel',14,[-109,102,273],[-102,185,281],[43,197,286],[117,74,262])
}

export const storeKits={shortbarrel,longbarrel,heavyrounds,herounds,ammorack,scrapmine,selfdestruct}
