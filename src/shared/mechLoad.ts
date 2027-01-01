// Fitted longitudinal first moment and radius of gyration about the
// payload's own centre. Units are chassis widths, per installed fit.
// A receiver moves aft by its first moment to balance the elevation pin.
export const siegePayloads:Record<string,{setback:number;gyration:number}>={
  massdriver:   {setback:.145,gyration:.262},
  annihilator:  {setback:.135,gyration:.218},
  doomsday:     {setback:.037,gyration:.240},
  avenger:      {setback:.046,gyration:.134},
  siegeplasma:  {setback:.122,gyration:.159},
  cannon:       {setback:.029,gyration:.070},
};
