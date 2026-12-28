import { Color, PointLight, Vector3 } from 'three';

// A fixed light count keeps Three's material programs stable through a barrage.
// Score projected energy so a distant rifle cannot steal a nearby blast.
export class FlashLights {
  readonly lights = [new PointLight(0, 0), new PointLight(0, 0)];
  readonly radiance = this.lights.map(() => new Vector3());
  readonly positions = this.lights.map(l => l.position);
  private slots = this.lights.map(() => ({ age: 0, life: 0, score: 0, peak: 0 }));

  pulse(eye: Vector3, x: number, y: number, z: number, reach: number, life: number, color: Color | number, gain: number): void {
    if (reach <= 0 || gain <= 0 || life <= 0) return;
    const peak = reach * reach * 0.46 * gain;
    const score = peak / (4 + (eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2);
    let i = 0;
    for (let j = 0; j < this.slots.length; j++) {
      const p = this.positions[j];
      if (this.slots[j].life && (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < 0.09) {
        i = j; // bursts from one barrel share a light
        break;
      }
      if (this.slots[j].score < this.slots[i].score) i = j;
    }
    const slot = this.slots[i];
    if (score < slot.score) return;
    slot.age = 0; slot.life = life; slot.peak = peak; slot.score = score;
    const light = this.lights[i];
    light.position.set(x, y, z);
    light.distance = reach;
    light.color.set(color);
    this.set(i, peak);
  }

  private set(i: number, power: number): void {
    const light = this.lights[i], c = light.color;
    light.intensity = power;
    this.radiance[i].set(c.r, c.g, c.b).multiplyScalar(power);
  }

  update(dt: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.life) continue;
      const left = s.life - s.age;
      s.age += dt;
      const k = Math.max(0, 1 - s.age / s.life);
      s.score *= Math.max(0, 1 - dt / left) ** 2;
      this.set(i, s.peak * k * k);
      if (!k) s.life = 0;
    }
  }

  clear(): void {
    this.slots.forEach((s, i) => { s.life = s.score = 0; this.set(i, 0); });
  }
}
