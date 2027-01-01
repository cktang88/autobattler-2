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

## Ground-level material

The four `*-detail.webp` files are independent scans for close views. The
shader reads tangent X in red, brightness in green, tangent Y in blue and
height in alpha. These are linear data channels. Alpha must survive decoding.
The shader removes the per-channel mean of each packed image.

| Map | Poly Haven source ([CC0](https://polyhaven.com/license)) | Artist |
| --- | --- | --- |
| Sea Bastion | [Cracked Concrete 02](https://polyhaven.com/a/cracked_concrete_02) | Charlotte Baglioni |
| Dust Basin | [Red Mud Stones](https://polyhaven.com/a/red_mud_stones) | Rob Tuytel |
| Verdant Plains | [Stony Dirt Path](https://polyhaven.com/a/stony_dirt_path) | eye-candy.xyz |
| Frost Steppe | [Snow 03](https://polyhaven.com/a/snow_03) | Rob Tuytel |

Run `bash scripts/pack-ground.sh` with ImageMagick 7 and curl to regenerate
these from the 1K JPEGs. An optional directory caches the source files.

## Distant ranges

The `*-range.webp` and `*-range-hd.webp` panoramas are generated terrain. Run
`python3 scripts/gen-skyline.py` with NumPy, SciPy and Pillow installed to
trace all four mountain belts. Pass a map ID to regenerate one.

Each 8192 × 384 survey stores logarithmic distance in red, sun exposure
and ambient light in green, and surface deposits in blue. Alpha records
the fraction of each ray footprint covered by rock. The 4096 × 192
version for smaller displays averages four samples with coverage
already applied. Keep the data linear and wrap horizontally. The horizon
shader aligns the active panorama to the key light on either side of the board.
