import {makeShell} from './hulls.ts'
import {crawler} from './crawlers.ts'

// When the depot ships without its XL weapon, the same lifting ring
// takes a smaller turntable. The ammunition trunk stays behind the
// spindle so the launcher can tip up as well as depress over the nose.
export function titanCap(far:boolean,id:string,lead:number){
  const rack=id==='missilebattery',rotary=id==='avenger',plasma=id==='siegeplasma'
  const heavy=rack||rotary||plasma
  const breadth=rack?.316:heavy?.286:.215
  const length=rack?.237:rotary?.354:plasma?.298:id==='heavyflak'?.262:.324
  const x=lead*1000,y=rack?163:heavy?144:131,z=rack?108:heavy?84:73
  const {tools,finish}=makeShell(far)
  const mill=(side:number)=>crawler(tools,far,side,1,1,true)
  const {cast,turn,sheet}=mill(1)
  turn('steel',[0,-8,0],[0,18,0],157,187,48)
  turn('recess',[0,16,0],[0,31,0],191,191,48)
  turn('steel',[0,28,0],[0,53,0],186,152,48)
  turn('recess',[0,51,0],[0,63,0],139,118,38)
  if(!far)for(let i=0;i<24;i++){
    const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a)
    turn('trim',[175*c,34,175*s],[180*c,39,180*s],4,4,6)
  }
  // A broad plenum below the reload hatch, deeper for launch cells.
  const back=rack?-265:heavy?-213:-169
  cast('steel',[back,62,101,75],[back+28,16,141,117],[-88,9,152,132],
    [-21,27,118,106],[59,42,67,59])
  cast('recess',[back-5,93,109,78],[back+29,53,148,125],[-63,66,149,122])
  sheet('armor',19,[back+12,-89,89,142,142],[back+43,-99,99,161,161],
    [-78,-91,91,166,166],[-27,-57,57,132,132])
  if(rack){
    for(const s of [-1,1]) {
      const {sheet,turn}=mill(s)
      sheet('steel',12,[-229,7,86,163,163],[-153,6,94,174,174],[-78,6,84,173,173])
      turn('steel',[-192,167,77],[-112,176,77],9,10,12)
    }
  }else tools.grille((back-27)*.0005,.166,0,heavy?.089:.062,.12,1)
  for(const s of [-1,1]){
    const {cast,sheet,turn,bolt,pipe}=mill(s)
    // The two cheeks carry separate short journals. Leaving the centre
    // open avoids a shaft across the inboard launch cells or rotor.
    cast('steel',[-105,44,141,47,119],[-11,22,116,61,125],
      [77,31,109,46,z+14],[x-26,y-68,y+32,32,z],[x+41,y-21,y+12,24,z])
    sheet('armor',22,[-128,95,138,148,123],[-51,89,192,137,88],
      [37,z-8,194,129,91],[122,z+3,z+65,y+27,y-9],
      [x+34,z+5,z+31,y+12,y-11])
    sheet('team',18,[-37,106,188,133,96],[12,z+14,189,134,99])
    turn('steel',[x,y,z-46],[x,y,z+33],29,47,26)
    turn('recess',[x,y,z+32],[x,y,z+49],47,41,26)
    turn('armor',[x,y,z+48],[x,y,z+58],37,29,24)
    turn('steel',[x,y,z+56],[x,y,z+62],16,14,19)
    turn('steel',[13,72,z+63],[x-116,y-51,z+56],21,18,16)
    turn('trim',[x-117,y-52,z+56],[x-41,y-22,z+41],11,11,16)
    if(s<0){
      // A ranging head on one shoulder. The opposite side carries the
      // ammunition feed or the plasma heat exchanger.
      cast('steel',[-51,95,143,29,144],[-11,82,176,37,154],[46,109,163,32,162])
      turn('steel',[44,137,165],[63,137,165],23,23,21)
      turn('recess',[62,137,165],[69,137,165],20,19,21)
      turn('glass',[67,137,165],[71,137,165],16,14,21)
    }else if(plasma||rotary){
      turn('steel',[-85,109,136],[-85,111,192],58,49,26)
      turn('recess',[-85,111,189],[-85,111,201],46,42,26)
      turn(plasma?'trim':'steel',[-85,111,198],[-85,111,205],39,31,24)
    }
    if(far)continue
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      bolt(x+39*Math.cos(a),y+39*Math.sin(a),z+46,3,true)
    }
    pipe(4,[back+19,102,108],[-121,62,148],[-36,37,174],[38,63,168],[126,y-68,z+51])
    pipe(5,[back+18,67,107],[back+46,59,135],[-111,47,159],[-51,55,174])
    turn('steel',[back+22,97,63],[back-8,97,63],25,22,18)
    turn('recess',[back-6,97,63],[back-13,97,63],17,15,14)
    for(let j=0;j<6;j++){
      const k=back+41+j*11
      turn('steel',[k,145,100],[k+9,115,123],4,5,8)
    }
  }
  return {bearing:finish(),axis:y*.001,length,breadth}
}
