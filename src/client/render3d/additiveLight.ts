import { CustomBlending, OneFactor, SrcAlphaFactor, ZeroFactor } from 'three';

// The wet deck stores reflection coverage in the HDR target's alpha. Keep
// Three's straight-alpha additive RGB, but leave coverage untouched even
// where a shield or beam draws black with alpha 1. Smoke and fire occlude.
export const additiveLight = {
  blending: CustomBlending, premultipliedAlpha: false,
  blendSrc: SrcAlphaFactor, blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
} as const;
