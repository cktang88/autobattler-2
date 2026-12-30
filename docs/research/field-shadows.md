# Sun shadows in crowded battles

At 11× on Bastion, roughly 46% of the submitted triangles went to the shadow map. The largest contributors were the detailed hulls, running gear and weapon assemblies close to the camera.

The sunlight pass can skip some faces before vertex processing. For an orthographic light, the cross product of the first two rows of the local projection matrix gives the direction used to test winding. Its dot product with a triangle's local normal gives the signed projected area. The renderer accounts for face selection and mirrored transforms.

Each eligible depth index has at most one smaller copy. A batch can use it only if every caster, including those outside the camera, stays within a cone of cosine 0.94 around the reference direction. The sine of that angle is below 0.342. Rejecting faces only above 0.38 leaves a margin for grazing angles. Surviving triangles stay in their original order to preserve vertex reuse. If one turret or leg swings out of the cone, the whole batch goes back to the complete depth index.

Small meshes, custom depth materials, grouped and partial draws, cutouts, displacement, two-sided surfaces and perspective lights bypass this step. No camera geometry, shadow-map resolution or animation settings changed.

## Matched production frames

The comparison used Chromium with Mesa llvmpipe, Bastion seed 5, 546 deployed units, 1280 × 720 and quality 0. Each pose was drawn twice without advancing simulation or animation. The second pass used the reduced index where eligible. The test fetched the real PCF depth texture with comparison disabled on a separate sampler, wrote the float bits to an R32UI target and read back every texel.

| View | Tick | Shadow triangles before | After | Draw calls in each shadow pass | Reduction across all passes |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1× | 351 | 93,303 | 76,895 | 82 | 1.8% |
| 2.15× | 352 | 737,827 | 611,381 | 221 | 6.7% |
| 11× | 353 | 1,015,316 | 748,646 | 191 | 12.0% |
| Director | 354 | 1,093,422 | 823,122 | 194 | 10.7% |

All 54,525,952 depth samples matched bit for bit. Of those, 6,859,857 held geometry. The figures measure submitted geometry. The benefit varies with orientation and disappears when shadows are disabled. A frame-rate comparison needs measurements on the player's GPU.

Run the winding and index-restoration checks, then record the same views with the battle capture script. The standard capture reports all-pass totals. Use the same game build, camera poses and particle state for comparisons.

```sh
node --test test/unit-indices.test.ts
WIDTH=1280 QUALITY=0 TICK=350 SEED=5 VIEWS=1,2.15,11,director \
  FRAMES=1 OUT=/tmp/sun-study node scripts/3d/battle.cjs bastion
```
