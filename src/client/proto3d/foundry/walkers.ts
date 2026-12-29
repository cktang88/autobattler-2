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
    [-.235,.293,-.868,.112,.256,.511,.093],
    [ .216,.278, .916,.149,.245,.481,.104],
  ]},
  // Short, widely separated anchor legs brace the heavy jaw assembly.
  crab:{clearance:.225,stations:[
    [-.313,.337,-.576,.091,.191,.337,.105],
    [ .002,.365,-.06,.126,.224,.359,.101],
    [ .254,.371,.64,.108,.259,.377,.115],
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
  // The mid-hip pair straddles the main gun bearing, clear of the radiators.
  arachne:{clearance:.306,stations:[
    [-.264,.302,-.82,.231,.338,.509,.109],
    [ .016,.346, .02,.267,.373,.569,.119],
    [ .282,.283, .79,.231,.338,.509,.109],
  ]},
  centipede:{clearance:.234,stations:Array.from({length:5},(_,i)=>[(i-2)*.193,.356,(i-2)*.214,.143,.243,.471,.091])},
}

type Biped=[width:number,height:number,stance:number,step:number,kneeX:number,kneeY:number,spread:number,toeOut:number]
export const bipeds:Record<string,Biped>={
  raider:[.117,.428,.155,.106,.131,.39,.108,.14],
  mantis:[.114,.564,.215,.088,-.133,.425,.119,.215],
  hunter:[.128,.446,.154,.148,-.18,.412,.136,.133],
  strider:[.171,.439,.235,.102,.161,.49,.164,.109],
  warlord:[.171,.609,.223,.058,.135,.426,.168,.135],
  titan:[.223,.672,.282,.043,.071,.483,.109,.057],
}
