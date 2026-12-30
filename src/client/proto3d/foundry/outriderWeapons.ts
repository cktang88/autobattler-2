import * as T from 'three'
import type {Turret} from '../weapons3d.ts'
import {integralHead} from './directorHeads.ts'
import {billet,type Carving,type CastPart} from './outriderMill.ts'

function cradle(a:Carving,id:string) {
  const {far,stock,vent}=a
  const kinetic=id==='flechette',end=kinetic?-412:id==='leech'?-338:-283
  stock('steel',[[end,-38,46,58],[end+81,-85,79,93],[-124,-91,84,109],[6,-76,74,103],[156,-51,54,82]],.19)
  stock('recess',[[end+19,23,76,61],[-163,47,121,86],[-6,57,107,87],[163,47,67,62]],.15)
  stock('armor',[[end-15,-11,47,52],[end+41,29,99,91],[-187,54,114,93],[-104,52,125,88]],.15)
  stock('armor',[[-91,61,128,83],[39,50,111,95],[116,44,108,90],[188,33,71,74]],.14)
  stock('team',[[47,59,112,96],[96,50,110,94]],.12)
  vent(-151,124,0,73,114)
  for(const s of [-1,1]){
    const {stock,rod,panel,lathe}=a.sides(s)
    // The recoil rails pass between two short axles, with no cross-pin
    // through the centre of the receiver.
    rod('recess',[0,0,74],[0,0,132],64,62,far?8:18)
    rod('steel',[0,0,112],[0,0,143],52,46,far?8:16)
    panel('armor',72,39,[[end+21,-21],[end+58,-66],[-157,-75],[-68,-33],[-81,53],[-208,64],[end+29,31]])
    stock('steel',[[64,-54,44,32,78],[158,-66,37,29,82],[235,-47,29,16,72]],.14)
    if(far)continue
    lathe('steel',16,78,[[98,19],[255,21],[292,14]],12)
    lathe('trim',16,78,[[252,21],[263,21]],12)
    rod('recess',[111,-54,79],[242,-40,68],15)
    rod('trim',[224,-42,70],[310,-28,57],8)
    panel('steel',109,13,[[end+79,-18],[end+126,-44],[-107,-13],[-112,31],[end+78,41]])
    panel('recess',117,10,[[end+92,0],[-125,-8],[-127,16],[end+99,28]])
    for(const x of [end+66,-94]){
      rod('steel',[x,8,99],[x,8,121],11)
      rod('trim',[x,8,121],[x,8,125],6,6,6)
    }
    rod('steel',[97,67,78],[127,32,108],13)
    rod('trim',[126,34,107],[147,6,109],7)
    if(kinetic){
      // Removable dart cassettes, their feed throats and locking heels.
      stock('steel',[[-366,-62,-9,26,81],[-302,-106,-22,37,84],[-108,-89,-28,29,78],[-55,-62,-21,24,69]],.12)
      stock('armor',[[-328,-77,-32,29,97],[-256,-117,-29,33,101],[-151,-107,-44,32,98]],.12)
      panel('steel',116,18,[[-292,-75],[-253,-101],[-173,-92],[-156,-64],[-269,-56]])
      rod('brass',[-281,-42,118],[-145,-37,111],8)
    }else{
      rod('steel',[end+56,-64,76],[-187,-79,103],14)
      rod('brass',[-195,-77,101],[-94,-51,104],8)
      rod('steel',[-101,-53,104],[-64,-17,85],11)
    }
  }
  if(!far){
    a.lathe('steel',0,0,[[end-32,37],[end-14,47],[end+24,46]],18)
    a.lathe('recess',0,0,[[end-38,29],[end-28,34]],16)
    a.lathe('trim',0,0,[[end-42,15],[end-32,16]],10)
  }
}

// The lips and the locators use the same drawing dimensions. Each
// return lip runs back into a dark, recessed interior or objective.
type Barrel=Carving & {id:string; optics:T.Group}
function muzzle(a:Barrel,t:Turret,end:number,y:number,inner:number,wall:number) {
  const {far,lathe}=a,n=far?9:24
  if(a.id==='flechette'){
    lathe('blued',y,0,[[end-94,wall-3],[end-72,wall],[end-6,wall],[end,wall-5],[end,inner],[end-43,inner]],n)
    lathe('recess',y,0,[[end-42,inner+1],[end-4,inner+1],[end-3,inner-2],[end-48,inner-2]],n)
  }else integralHead(a.optics,far,a.id,end,y,inner,wall)
  const tip=new T.Object3D()
  tip.position.set(end*.001,y*.001,0)
  t.recoil.add(tip)
  t.muzzles.push(tip)
  t.boreDiameter=inner*.002
}

function darts(a:Barrel,t:Turret) {
  const {stock,far,lathe}=a
  lathe('steel',0,0,[[38,83],[194,86],[251,61],[545,42],[771,36]],far?9:20)
  stock('steel',[[142,-35,29,63],[225,-74,62,78],[466,-61,48,65],[543,-31,41,48]],.18)
  stock('armor',[[165,39,62,65],[251,44,81,77],[395,28,63,61],[451,9,42,49]],.13)
  lathe('recess',0,0,[[523,47],[635,42],[650,38]],far?8:18)
  lathe('steel',0,0,[[605,46],[625,49],[649,41]],far?8:16)
  muzzle(a,t,827,0,26,49)
  if(far)return
  for(const s of [-1,1]){
    const {rod,panel}=a.sides(s)
    panel('steel',54,20,[[243,-32],[267,-51],[467,-25],[463,17],[267,32]])
    panel('recess',72,7,[[284,-21],[420,-22],[443,-3],[284,13]])
    rod('steel',[264,39,51],[461,26,44],9)
    rod('trim',[458,26,44],[524,32,27],5)
    for(let j=0;j<4;j++){
      const x=294+j*33
      panel('trim',78,5,[[x,-21],[x+6,-21],[x+19,8],[x+13,8]])
    }
  }
  lathe('trim',0,0,[[550,46],[568,46]],18)
  lathe('trim',0,0,[[702,40],[713,40]],18)
  for(let j=0;j<3;j++){
    const x=763+j*14
    lathe('recess',0,0,[[x,50],[x+7,50]],20)
  }
}

function laser(a:Barrel,t:Turret) {
  const {far,stock,lathe}=a
  // Two complete, vertically separated projection tubes. Their markers
  // alternate at discharge so neither beam comes out of the centre web.
  stock('steel',[[112,-64,69,67],[216,-97,86,91],[385,-77,78,65],[447,-51,55,51]],.16)
  for(const y of [-42,42]){
    lathe('composite',y,0,[[348,37],[457,40],[587,32]],far?7:16)
    lathe('steel',y,0,[[441,39],[486,39],[504,33]],far?8:16)
    muzzle(a,t,642,y,23,38)
    if(!far){
      lathe('machined',y,0,[[525,36],[540,36]],16)
      lathe('recess',y,0,[[573,39],[593,39]],16)
    }
  }
  for(const s of [-1,1]){
    const {stock,panel,rod}=a.sides(s)
    stock('armor',[[182,-47,45,28,74],[228,-63,79,31,72],[388,-46,64,27,61],[498,-8,29,11,52]],.17)
    if(far)continue
    panel('steel',76,21,[[251,-44],[360,-33],[406,12],[288,48],[239,36]])
    panel('recess',94,9,[[266,-19],[362,-12],[366,6],[265,16]])
    rod('ceramic',[274,0,103],[338,0,103],3,3,8)
    for(const y of [-46,46]){
      rod('steel',[338,y,55],[462,y,44],12)
      rod('trim',[459,y,44],[573,y,33],6)
    }
    rod('steel',[467,0,38],[559,0,36],8)
  }
}

function thermal(a:Barrel,t:Turret) {
  const {stock,lathe,far}=a
  lathe('blued',0,0,[[84,83],[215,99],[302,86],[633,68],[689,59]],far?10:22)
  lathe('recess',0,0,[[292,91],[385,88],[455,74]],far?10:20)
  stock('armor',[[134,52,78,64],[223,64,113,89],[306,65,99,69],[363,42,79,33]],.16)
  muzzle(a,t,728,0,51,72)
  for(const s of [-1,1]){
    const {stock,rod}=a.sides(s)
    stock('steel',[[177,-79,63,19,63],[280,-96,91,29,79],[527,-73,82,28,69],[648,-41,44,19,59]],.22)
    stock('armor',[[251,-33,47,29,92],[340,-49,58,27,99],[462,-44,53,21,92],[558,-7,35,16,81]],.15)
    if(far)continue
    rod('recess',[301,8,119],[467,8,96],13)
    rod('copper',[317,8,124],[425,8,109],5)
    rod('steel',[331,-48,84],[453,-43,96],13)
    rod('brass',[452,-43,96],[557,-39,85],8)
    rod('steel',[543,-39,86],[620,-21,54],14)
  }
  if(!far){
    for(let i=0;i<6;i++){
      const x=418+i*27,r=92-3*i
      lathe('steel',0,0,[[x,r],[x+13,r-1]],16)
    }
    lathe('titanium',0,0,[[621,73],[635,72]],22)
    lathe('recess',0,0,[[659,76],[677,76]],22)
  }
}

function collector(a:Barrel,t:Turret) {
  const {stock,lathe,far}=a
  lathe('blued',0,0,[[74,71],[184,104],[265,103],[346,71],[527,51],[606,41]],far?9:20)
  lathe('recess',0,0,[[251,105],[288,105],[404,74]],far?9:22)
  muzzle(a,t,661,0,39,59)
  // The return leads run outside an open pair of collector jaws.
  for(const s of [-1,1]){
    const {stock,rod}=a.sides(s)
    stock('steel',[[199,-46,53,39,77],[331,-74,74,49,109],[499,-58,51,37,103],[647,-26,29,23,82]],.16)
    stock('armor',[[213,-14,51,38,84],[349,5,93,47,114],[493,12,62,36,107],[606,9,52,25,84]],.16)
    if(far)continue
    rod('steel',[287,-12,92],[333,-33,141],19)
    rod('copper',[329,-33,141],[513,-34,124],9)
    rod('steel',[512,-34,124],[601,-12,91],16)
    rod('trim',[534,21,85],[631,16,78],10)
    rod('titanium',[429,26,75],[581,11,66],5)
  }
  stock('steel',[[282,-82,-43,61],[364,-89,-64,77],[510,-72,-38,48]],.12)
  if(!far)for(const x of [324,351,394,421]){
    const r=93-(x-324)*.21
    lathe('trim',0,0,[[x,r],[x+8,r]],20)
  }
}

export function mountProjector(id:string,t:Turret,index:number,far:boolean,bake:CastPart) {
  const sleeve=billet(far),slide={...billet(far),id,optics:new T.Group()}
  cradle(sleeve,id)
  if(id==='flechette')darts(slide,t)
  else if(id==='twinlaser')laser(slide,t)
  else if(id==='leech')collector(slide,t)
  else thermal(slide,t)
  bake(index+'receiver',sleeve.finish(),t.pitch)
  const body=slide.finish()
  if(slide.optics.children.length)body.add(slide.optics)
  bake(index+'slide',body,t.recoil)
}
