// A station locates the slew bearing and specifies one articulated outrigger.
// Mirroring a row along the centre line preserves the order used by the gait.
type Station = [x:number,span:number,yaw:number,kneeHeight:number,kneeSpan:number,footSpan:number,width:number]
interface Spider {
  clearance:number
  stations:Station[]
}
export const walkers:Record<string,Spider>={
  // Four short pylons leave a wide exhaust corridor behind the missile rack.
  striker:{clearance:.233,stations:[
    [-.302,.335,-.54,.135,.351,.525,.133],
    [ .305,.335, .54,.135,.351,.525,.133],
  ]},
  // Narrow waist with long low back legs and a high leading pair.
  arachnid:{clearance:.198,stations:[
    [-.287,.304,-.813,.117,.219,.481,.082],
    [-.091,.347,-.229,.143,.236,.402,.087],
    [ .118,.337, .283,.196,.281,.455,.09],
    [ .295,.297, .918,.249,.235,.416,.1],
  ]},
  // Nearly horizontal leading arms brace the two front claws.
  crab:{clearance:.149,stations:[
    [-.302,.367,-.42,.083,.254,.395,.119],
    [ .012,.389,-.08,.103,.341,.481,.117],
    [ .267,.389, .268,.068,.393,.552,.151],
  ]},
  // Wide recoil stance behind the breech, compact outriggers under the muzzle.
  scorpion:{clearance:.193,stations:[
    [-.334,.298,-.459,.225,.369,.582,.116],
    [-.068,.364, .211,.168,.269,.489,.097],
    [ .264,.328, .85,.132,.212,.353,.086],
  ]},
  // Ten load-bearing legs in closely spaced parallel pairs.
  broodmother:{clearance:.199,stations:[
    [-.396,.365,-.729,.132,.263,.417,.114],
    [-.212,.403,-.33,.165,.286,.495,.109],
    [-.013,.405, .017,.217,.293,.534,.129],
    [ .183,.396, .353,.164,.286,.495,.109],
    [ .36, .365, .716,.132,.263,.417,.114],
  ]},
  // Two distinct pairs at each end bridge the open centre of the gun bed.
  arachne:{clearance:.306,stations:[
    [-.378,.269,-.926,.289,.293,.491,.131],
    [-.168,.341,-.31,.338,.342,.573,.113],
    [ .168,.341, .31,.338,.342,.573,.113],
    [ .378,.269, .926,.289,.293,.491,.131],
  ]},
  centipede:{clearance:.234,stations:Array.from({length:5},(_,i)=>[(i-2)*.193,.356,(i-2)*.214,.143,.243,.471,.091])},
}

type Biped=[width:number,height:number,stance:number,step:number,kneeX:number,kneeY:number,spread:number,toeOut:number]
export const bipeds:Record<string,Biped>={
  raider:[.126,.499,.175,.128,.159,.36,.119,.153],
  mantis:[.111,.376,.237,.054,-.172,.49,.122,.239],
  hunter:[.139,.593,.152,.139,-.148,.412,.191,.127],
  strider:[.162,.553,.209,.064,.135,.49,.101,.087],
  warlord:[.196,.532,.253,.095,.187,.424,.199,.14],
  titan:[.223,.672,.282,.043,.071,.483,.109,.057],
}
