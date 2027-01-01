// Pickup is fixed in part space. All links pass through the contact
// patch, but the centre of a rotating wheel stays relatively clean.
export const contactVertex = /* glsl */ `
  #ifdef ROLLING_GEAR
    float soilWord=floor(odometer.w);
    float pickup=.15+.55*(1.-smoothstep(-.14,.022,position.y));
    if (drive.z<0.) pickup=.96;
    else if (drive.z>0.) {
      vec2 radial=vec2(position.x*scaleXYZ.x/scaleXYZ.y-drive.x,
        position.y-(drive.y<=-1.?0.:drive.y))/drive.z;
      // A pneumatic tyre makes direct contact. The rollers of a
      // tracked hull ride on the relatively clean inside of the belt.
      pickup=.21+(drive.z>.1?.73:.52)*smoothstep(.24,.96,dot(radial,radial));
    }
  #endif
  // Protect optics, indicators and polished lamp covers.
  vGround=vec3(abs(uv.x)>.25 && uv.y<=1.?pickup:0.,floor(soilWord*.25)/127.,mod(soilWord,4.));
`;

// Reuse the wear map's broad mottling and fine grit. The leading edge
// fills pockets first, exposing isolated scratches through packed snow.
// Taking derivatives of the same relief makes the crust catch side light.
export const contactFragment = /* glsl */ `
  if(vGround.x*vGround.y>0.) {
    float wet=step(2.5,vGround.z);
    float snow=step(1.5,vGround.z)-wet;
    float sand=step(.5,vGround.z)-snow-wet;
    float deposit=(wash.b-.5)*1.31+(grain.b-.5)*.47+(wash.g-.25)*.58+(grain.g-.25)*.21;
    float press=vGround.x*(.46+.38*vGround.y);
    float crust=smoothstep(.54,1.,press+deposit);
    float fade=1.-smoothstep(.004,.013,px);
    dirt=vGround.y*fade*min(1.,vGround.x*2.2)*(.146*press+.78*crust);
    dirt*=1.-.74*scuff;
    float glaze=(1.-snow-sand)*(.31+.13*grain.g);
    vec3 soil=mix(vec3(.115,.063,.028),vec3(.314,.204,.104),sand);
    soil=mix(soil,vec3(.37,.47,.59),snow);
    soil=mix(soil,diffuseColor.rgb*.49,wet);
    soil*=(.65+.32*grain.b+.38*wash.g)*(.68+.32*smoothstep(.006,.09,albedo.g));
    diffuseColor.rgb=mix(diffuseColor.rgb,soil,dirt);
    roughnessFactor=mix(roughnessFactor,.88-glaze-.21*wet,dirt);
    stampHeight+=dirt*(.0009+.0009*snow-.0008*wet)*(.55+grain.b);
  }
`;
