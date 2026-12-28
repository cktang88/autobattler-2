# Surface relief textures

Derived from Rob Tuytel’s [Poly Haven CC0](https://polyhaven.com/license) scans.
Each 1024px WebP is **data**, not sRGB. The R and B channels hold tangent-space
normal X and Y with contrast expanded around 0.5. G carries rock, grass, frost or
asphalt reflectance, so a single sample can drive colour, relief and surface gloss.

| Map | Source |
| --- | --- |
| Sea Bastion | [Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01) |
| Dust Basin | [Aerial Ground Rock](https://polyhaven.com/a/aerial_ground_rock) |
| Verdant Plains | [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) |
| Frost Steppe | [Snow Field Aerial](https://polyhaven.com/a/snow_field_aerial) |

To repack, use the 1K OpenGL normal and diffuse JPEGs, and ImageMagick 7.

```sh
magick \( normal.jpg -channel R -separate +channel -level 25%,75% \) \
       \( diffuse.jpg -colorspace Gray -contrast-stretch 0.2%x0.2% \) \
       \( normal.jpg -channel G -separate +channel -level 25%,75% \) \
       -channel RGB -combine -quality 86 -define webp:method=5 biome.webp
```
