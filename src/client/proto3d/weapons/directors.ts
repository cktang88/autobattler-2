// Stabilized optical heads. The laser follows a shipboard beam director,
// the twins use a bridge, and the prism carries a triangular optical bench.
import { geoDetail } from '../geo.ts';
import { cable, cbox, detail, drum, jacket, rbox, ring, scope, sloft, type WCtx } from './wkit.ts';

export function lens(C: WCtx) {
  const { r, kit, p, rc, action } = C;
  detail(C);
  const id = C.mod.id, single = id === 'laser', split = id === 'leech', bench = id === 'prism';
  const fine = geoDetail() >= 1, seg = fine ? 24 : 12;
  const h = r * (single ? .74 : bench ? .79 : .61);
  const w = r * (single ? .55 : bench ? .81 : split ? .89 : .83);
  const l = r * (bench ? 1.58 : single ? 1.06 : 1.36);
  C.mh = { l, w, h, lv: single ? 1 : 2 };
  C.acc = true;
  // Axis passes through the optical bench. Rails sit outboard of the
  // drive rather than passing through a common cast gun mantlet.
  const stations = single ? [[0,0,.363,1.12]] : bench ?
    [[-.32,-.125,.218,1.29],[0,.249,.232,1.59],[.32,-.125,.218,1.29]] :
    split ? [[-.552,0,.273,.91],[.552,0,.273,.91]] :
    [[-.424,0,.205,1.87],[.424,0,.205,1.87]];
  const rear = (single ? -.67 : bench ? -.76 : -.55)*l;
  drum(p, kit.trim, 0, 0, -w*.93, h*.39, w*1.86, seg, 'z');
  if (single) {
    // Ball gimbal with the tracking camera carried on the port shoulder.
    p.lathe(kit.hull, [[0,-.67],[.218,-.64],[.367,-.49],[.473,-.25],[.488,.01],
      [.458,.215],[.353,.418],[.31,.453],[0,.453]].map(([a,x]):[number,number]=>[a*r,x*r]), [0,0,0], 'x', seg);
    ring(p, kit.trim, .084*r,0,0,.46*r,.503*r,.049*r,seg);
    jacket(p, kit.panel, -.42*r,.52*r,.217*r,-.393*r,.304*r,.314*r,.71);
    scope(p,kit,.347*r,.301*r,-.446*r,.133*r,.548*r,kit.glass,seg);
    scope(p,kit,.254*r,.391*r,-.226*r,.073*r,.351*r,kit.rail,seg);
  } else {
    // Wide split forks expose the centre channel and rear heat exchangers.
    sloft(p, kit.hull2, [[-.09,.26,.49],[.05,.47,.83],[.24,.49,.91],[.41,.26,.67]]
      .map(([x,a,b])=>rbox(rear+x*l,0,0,a*h,b*w,16,3.4)));
    if (bench) {
      sloft(p,kit.hull,[[-.64,-.08,.19,.49],[-.46,.024,.4,.7],[.09,.019,.424,.682],[.57,-.057,.337,.611]]
        .map(([x,y,a,b])=>rbox(x*r,y*r,0,a*r,b*r,14,2.38)));
    } else {
      jacket(p,kit.trim,rear*.65,.105*r,-.058*r,0,h*.65,w*1.65);
      if (split) scope(p,kit,.23*r,.14*r,0,.129*r,.752*r,kit.glass,seg);
    }
    for (const side of [-1,1]) {
      const z = side*w*.51;
      jacket(p,kit.panel,rear*.97,rear*.42,.27*h,z,.39*h,.59*w,.84);
      if (fine) {
        cbox(p,kit.trim,rear*.72,.456*h,z,.351*l,.064*h,.422*w);
        for (let k=0;k<6;k++) cbox(p,kit.metal,rear*.72+(k-2.5)*.043*l,.494*h,z,.022*l,.075*h,.376*w,.005*r,[0,0,-.36]);
      }
    }
  }
  for (const [offset, rise, radius, reach] of stations) {
    const z=offset*r, y=rise*r, e=radius*r, tip=reach*r;
    const start = single ? .13*r : rear*.63;
    const throat = tip-e*.88;
    drum(rc,kit.joint,start,y,z,e*.84,throat-start+e*.31,seg);
    ring(rc,kit.steel,throat,y,z,e*.78,e*.943,e*.124,seg);
    ring(rc,kit.trim,tip-e*.397,y,z,e*.754,e*.916,e*.801,seg);
    // Coated primary mirror behind a stepped, blackened sunshade.
    drum(rc,kit.glass,tip-e*.63,y,z,e*.784,e*.208,seg);
    ring(rc,kit.plasma,tip-e*.41,y,z,e*.614,e*.653,e*.038,seg);
    ring(rc,kit.panel,tip-e*.082,y,z,e*.783,e*.962,e*.161,seg);
    const end = tip-e*(split ? .93 : 1.28);
    sloft(p,kit.hull,[[0,.96],[.16,1.18],[.66,1.115],[1,.914]]
      .map(([u,a])=>rbox(start+(end-start)*u,y,z,e*a,e*a,16,single?2.18:3.39)));
    ring(action,kit.fitting,end,y,z,.864*e,e*1.02,.29*e,seg);
    // Sloping brow shields the tracking optics. The leech uses paired
    // lateral heat sinks, leaving a clear centreline for its rangefinder.
    const outboard = Math.sign(offset) || 1;
    if (!bench) {
      const side = z + outboard * e * 1.04;
      const length = end - start;
      sloft(p,kit.hull2,[[0,.26,.09],[.15,.72,.26],[.58,.65,.27],[.9,.37,.14]]
        .map(([u,hh,ww])=>rbox(start+u*length,y,side,e*hh,e*ww,10,3.5)));
      if (fine) for(let j=0;j<5;j++) {
        cbox(p,kit.trim,start+length*(.23+j*.073),y,side+outboard*.257*e,
          length*.036,.75*e,.087*e,.011*e,[0,0,-.19]);
      }
    }
    if (!bench || z===0) {
      sloft(p,kit.panel,[[.04,.96,.12,.39],[.24,1.11,.22,.66],[.61,1.06,.195,.59],[.9,.914,.093,.41]]
        .map(([u,cy,hh,ww])=>rbox(start+(tip-start)*u,y+e*cy,z,e*hh,e*ww,12,3.8)));
      jacket(p,kit.trim,start+(tip-start)*.27,start+(tip-start)*.67,y+1.27*e,z,.119*e,.61*e);
    }
    if (fine) for (const sign of [-1,1]) {
      const railZ=z+sign*e*.814;
      p.strut(kit.metal,[start,y+e*.617,railZ],[end,y+e*.526,railZ],e*.074,e*.054,8);
      for (const t of [.24,.62]) {
        const x=start+(end-start)*t;
        cbox(p,kit.trim,x,y+e*.687,railZ,e*.172,e*.231,e*.194,e*.031);
        drum(p,kit.steel,x,y+e*.788,railZ,e*.054,e*.045,6,'y');
      }
    }
    if (split) {
      const sign=Math.sign(z);
      cable(p,kit.trim,[rear*.74,0,z],[end,0,z+sign*e*.65],.048*r,[0,-.03*r,sign*.23*r],10,10);
      ring(p,kit.panel,0,y,z,e*.919,e*1.278,.156*r,seg);
    }
    C.muzzle(tip,y,z);
  }
  C.travel = [-r*.082,0,0];
  C.t.shot='beam';
  C.t.rate = single ? 0.5 : 0.4;
}
