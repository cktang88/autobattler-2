import { bench,type Bench,X,Y,Z } from './equipmentWorks.ts'
import type {Point,Surface} from './hulls.ts'

// Individual swept compressor blades, a recessed shroud and a toothed
// center lock leave real openings between the rotor and stator.
function fan(f:Bench,x:number,y:number,z:number,r:number,n:number){
  const hub=bench()
  hub.disc('recess',[-.41*r,0,0],X,r*.96,r*.17,32)
  hub.collar('steel',[-r*.35,0,0],X,r,r*.826,r*.42)
  hub.collar('trim',[-r*.06,0,0],X,r*.95,r*.83,r*.093)
  for(let i=0;i<n;i++){
    const blade=bench()
    blade.sheet('trim',.077*r,[-r*.18,.53*r,.87*r,.08*r,.014*r],
      [-r*.098,.24*r,.872*r,.05*r,.123*r],[-r*.038,.17*r,.76*r,0,.184*r])
    hub.attach(blade,[0,0,0],[2*Math.PI*i/n,0,0])
  }
  hub.turn('steel',[-.28*r,0,0],[.051*r,0,0],r*.32,r*.226,24)
  hub.disc('brass',[.043*r,0,0],X,r*.219,r*.055,18)
  hub.disc('steel',[.089*r,0,0],X,r*.149,r*.041,6)
  hub.disc('recess',[.12*r,0,0],X,r*.078,r*.024,6)
  f.attach(hub,[x,y,z])
}

function turbo(f:Bench){
  f.casework('steel',-23,54,0,404,108,412)
  f.disc('steel',[-246,284,0],X,174,302,31)
  f.collar('armor',[-221,284,0],X,221,161,132)
  for(const x of [-228,-165,-119])f.collar('steel',[x,284,0],X,229,213,17)
  // A growing scroll runs around one compressor, then leaves tangentially.
  const arc:Point[]=[[126,85,0]]
  for(let j=1;j<=33;j++){
    const a=2*Math.PI*j/38,d=189+j*1.61
    const q:Point=[126,274-d*Math.cos(a),d*Math.sin(a)]
    arc.push(q)
    if(j%8===0){
      const t:Point=[0,Math.sin(a),Math.cos(a)]
      f.collar('steel',q,t,65+j*1.35,56+j*1.35,19,24)
    }
  }
  f.scroll('armor',56,104,arc)
  f.hose('steel',74,arc[arc.length-1],[-35,187,-294],[-249,269,-272],[-342,410,-138],[-218,366,-58])
  f.disc('steel',[42,284,0],X,179,169)
  f.collar('team',[193,284,0],X,172,146,51)
  fan(f,311,284,0,168,19)
  f.hose('brass',15,[-114,301,194],[-77,383,297],[41,451,279],[143,413,188])
  f.disc('steel',[-106,246,211],Z,56,92)
  f.cap(-105,246,264,55)
}

function overclock(f:Bench){
  f.casework('steel',18,69,0,666,128,559)
  f.casework('recess',-115,211,0,367,276,607)
  for(let i=0;i<10;i++)f.casework('steel',-283+i*37,221,0,22,288,662)
  f.casework('armor',203,137,0,227,159,612)
  for(const s of [-1,1]){
    const unit=bench()
    unit.disc('recess',[-92,0,0],X,173,124)
    unit.collar('armor',[-38,0,0],X,182,143,82)
    fan(unit,61,0,0,153,11)
    unit.collar('brass',[47,0,0],X,176,144,11)
    f.attach(unit,[165,295,186*s],[0,0,.82])
    f.hose('brass',23,[-262,336,202*s],[-171,418,s*199],[-38,403,s*276],[16,321,352*s],[158,169,284*s])
    f.hose('steel',18,[-197,347,s*144],[-131,391,s*145],[-28,207,s*346],[43,129,s*312])
    f.casework('team',-138,369,s*95,127,24,74)
  }
  f.casework('recess',314,107,0,26,71,411)
  for(const z of [-123,-41,41,123])f.pad('heat',330,108,z,11,18,62)
}

function afterburner(f:Bench){
  f.disc('steel',[-502,0,0],X,193,608)
  f.collar('trim',[-506,0,0],X,219,185,56)
  f.collar('armor',[-405,0,0],X,218,187,163)
  f.collar('team',[-328,0,0],X,225,206,49)
  for(const x of [-222,-172,-122,-72])f.collar('steel',[x,0,0],X,209,182,22)
  f.collar('brass',[-7,0,0],X,209,170,75)
  f.collar('steel',[48,0,0],X,225,165,136)
  f.collar('recess',[184,0,0],X,185,155,122)
  f.profile('steel',[0,0,0],X,[[121,156],[324,152],[493,197],[499,180],[321,143],[123,144]],48)
  f.collar('heat',[211,0,0],X,163,111,23)
  // Stator webs tie the center cone to the nozzle casing.
  for(let j=0;j<6;j++){
    const vane=bench()
    vane.cast('trim',[152,71,189,11],[231,68,168,15],[302,50,164,8])
    f.attach(vane,[0,0,0],[j*Math.PI/3,0,0])
  }
  f.turn('steel',[131,0,0],[291,0,0],113,79,32)
  f.turn('trim',[287,0,0],[418,0,0],83,17,32)
  f.collar('brass',[286,0,0],X,91,72,19)
  f.collar('heat',[308,0,0],X,146,133,22,36)
  for(let j=0;j<15;j++){
    const petal=bench()
    petal.cast('steel',[147,185,229,42],[247,154,238,43],[409,165,244,41],[498,182,211,33])
    petal.cast('armor',[153,214,231,31],[213,210,246,33],[392,220,251,31],[438,211,243,21])
    petal.turn('trim',[-67,199,0],[225,246,0],13,13,12)
    petal.turn('steel',[-149,201,0],[66,220,0],23,19,12)
    petal.bolt(247,246,0,9)
    f.attach(petal,[0,0,0],[j*2*Math.PI/15,0,0])
  }
  f.casework('steel',-259,204,0,272,97,183)
  f.vent(-267,253,0,154,131)
  f.hose('brass',19,[-397,112,147],[-274,192,174],[-146,136,192],[-79,88,173])
}

function evasion(f:Bench){
  f.disc('steel',[0,23,0],Y,168,325)
  f.collar('armor',[0,61,0],Y,237,141,233,12)
  f.disc('steel',[0,287,0],Y,211,59)
  f.collar('team',[0,319,0],Y,221,178,31)
  f.disc('recess',[0,337,0],Y,165,37)
  f.optic(121,259,0,45,'light')
  for(let j=0;j<4;j++){
    const jet=bench()
    jet.disc('brass',[0,0,0],X,67,145)
    jet.collar('steel',[76,0,0],X,94,59,89)
    jet.profile('steel',[131,0,0],X,[[0,92],[64,88],[217,149],[241,152],[245,136],[54,58],[0,51]])
    jet.collar('trim',[354,0,0],X,155,139,15)
    jet.disc('recess',[126,0,0],X,89,27)
    jet.collar('heat',[177,0,0],X,65,48,13)
    jet.hose('brass',13,[24,78,14],[83,122,0],[145,127,0],[178,63,0])
    jet.casework('armor',76,1,82,137,112,75)
    jet.cap(74,0,111,48)
    const a=j*Math.PI/2-.23
    f.attach(jet,[177*Math.cos(a),159,-177*Math.sin(a)],[0,a,.07])
  }
  f.disc('armor',[0,359,0],Y,108,34,12)
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    f.bolt(139*Math.cos(a),375,139*Math.sin(a),11)
  }
}

// Receiver and refill bottles share the cage, fill port and a sight slit.
function bottle(f:Bench,at:Point,r:number,h:number,color:Surface,angle=0){
  const cell=bench()
  cell.turn('steel',[0,0,0],[0,h,0],r*.77,r*.84,26)
  cell.profile(color,[0,0,0],Y,[[12,.77*r],[h*.137,r],[h*.775,r],[h*.876,.78*r],[h*.93,.47*r]])
  cell.disc('steel',[0,.896*h,0],Y,r*.48,.12*h,8)
  cell.disc('brass',[0,.987*h,0],Y,r*.24,.103*h,10)
  for(const a of [.136,.631])cell.collar('steel',[0,h*a,0],Y,r*1.114,r*.95,.106*h,24)
  cell.casework('steel',0,.439*h,.96*r,.47*r,.347*h,23)
  cell.casework('light',0,.437*h,.96*r+13,.208*r,.219*h,9)
  f.attach(cell,at,[0,0,angle])
}

function nanite(f:Bench){
  f.cast('steel',[-257,0,101,201],[-188,19,138,271],[168,13,132,283],[252,0,91,233])
  for(const z of [-218,218]){
    f.casework('recess',-7,33,z,406,64,123)
    f.casework('steel',23,78,z,367,51,137)
    for(const x of [-72,89])f.disc('trim',[x,67,z*1.25],[0,0,Math.sign(z)],17,32,6)
  }
  f.casework('armor',-154,252,0,207,324,498)
  bottle(f,[-51,85,0],151,488,'glass')
  for(const s of [-1,1]){
    bottle(f,[122,107,s*153],96,282,'trim')
    f.hose('steel',19,[122,404,s*153],[89,476,s*159],[0,494,s*152],[-49,461,s*124])
    f.hose('brass',16,[-197,372,s*159],[-132,518,s*231],[37,398,s*238],[108,296,s*212])
    f.casework('team',-129,198,s*228,115,106,52)
  }
  f.optic(233,107,0,43,'light')
  f.hose('steel',17,[-47,595,0],[-151,629,0],[-219,479,0],[-222,411,0])
}

function killrush(f:Bench){
  f.cast('steel',[-296,0,99,151],[-201,0,143,251],[110,21,106,261],[277,0,79,183])
  f.casework('steel',74,72,0,169,111,468)
  for(const s of [-1,1]){
    f.disc('steel',[91,76,203*s],[0,0,s],67,64,14)
    f.disc('trim',[91,76,252*s],[0,0,s],38,32,8)
    f.disc('recess',[91,76,281*s],[0,0,s],19,12,6)
    f.turn('steel',[74,83,227*s],[67,398,219*s],19,31,14)
    f.turn('trim',[-176,179,225*s],[58,396,221*s],17,17,14)
  }
  f.casework('armor',-189,158,0,222,195,463)
  for(const s of [-1,1]){
    const z=s*131
    bottle(f,[-202,159,z],108,497,'brass',-.81)
    f.hose('rubber',17,[184,524,z],[316,459,z],[337,290,z],[249,224,s*79])
    f.hose('trim',14,[-171,117,s*206],[63,234,s*267],[244,166,s*238],[246,157,s*104])
  }
  f.casework('steel',198,168,0,194,206,244)
  f.casework('team',244,256,0,106,71,244)
  f.optic(291,148,0,68)
  f.cap(216,144,102,69)
}

export const driveKits={turbo,overclock,afterburner,evasion,nanite,killrush}
