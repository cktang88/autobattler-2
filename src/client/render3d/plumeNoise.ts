import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping } from 'three';

// Filter the octaves once at setup, as in 3d-turret-demo's plume renderer.
// A fixed seed keeps texture synthesis out of the battle's random sequence.
export function plumeNoise(): DataTexture {
  const n = 128;
  const field = new Float32Array(n * n);
  let seed = 0xba5e;
  const smooth = (u: number) => u * u * (3 - 2 * u);
  for (let period = 32, amp = 0.56; period >= 1; period /= 2, amp *= 0.57) {
    const count = n / period;
    const points = Float32Array.from({ length: count * count }, () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    });
    for (let y = 0; y < n; y++) {
      const j = Math.floor(y / period), t = smooth(y / period - j);
      const a = j * count, b = ((j + 1) % count) * count;
      for (let x = 0; x < n; x++) {
        const i = Math.floor(x / period), s = smooth(x / period - i), k = (i + 1) % count;
        const top = points[a + i] * (1 - s) + points[a + k] * s;
        const bottom = points[b + i] * (1 - s) + points[b + k] * s;
        field[y * n + x] += amp * (top + (bottom - top) * t);
      }
    }
  }
  const bytes = Uint8Array.from(field, x => Math.min(255, Math.max(0, 128 + 300 * x)));
  const tex = new DataTexture(bytes, n, n, RedFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
