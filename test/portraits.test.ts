import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { portraits, sheetURL } from '../src/client/render/portraits.generated.ts';

test('the starter portrait sheet covers current loadouts and has no shared or clipped cells',()=>{
  const art=readFileSync(new URL('../public/assets/starters.webp',import.meta.url));
  const version=createHash('sha256').update(art).digest('hex').slice(0,10);
  assert.equal(sheetURL,'/assets/starters.webp?v='+version);
  assert.equal(art.toString('ascii',8,16),'WEBPVP8X');
  const width=art.readUIntLE(24,3)+1, height=art.readUIntLE(27,3)+1;
  const prior:number[][]=[];
  assert.equal(Object.keys(portraits).length,STARTER_DESIGNS.length);
  for(const d of STARTER_DESIGNS){
    const key='0:unit:'+d.chassis+':'+d.mobility+':'+d.mounts.join(',');
    const frame=portraits[key];
    assert.ok(frame,'Run node scripts/3d/portraits.cjs for '+d.name);
    const [x,y,w,h]=frame;
    assert.ok(x>=0 && y>=0 && w>30 && h>30 && x+w<=width && y+h<=height,d.name);
    for(const [a,b,c,e] of prior) assert.ok(x+w<=a || a+c<=x || y+h<=b || b+e<=y,d.name);
    prior.push(frame);
  }
});

test('one late image decode paints the latest selection on each canvas', async t => {
  const { drawUnitPreview } = await import('../src/client/render/icons.ts');
  const images: Array<{ onload(): void; src: string }> = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'Image');
  Object.defineProperty(globalThis, 'Image', { configurable: true, value: class {
    src = '';
    onload!: () => void;
    constructor() { images.push(this); }
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'Image', previous);
    else Reflect.deleteProperty(globalThis, 'Image');
  });
  const calls: number[][] = [];
  const context = { clearRect() {}, drawImage(_image: unknown, ...args: number[]) { calls.push(args); } };
  const make = () => ({ width: 124, height: 68, getContext: () => context } as unknown as HTMLCanvasElement);
  const a = make(), b = make();
  const [first, second] = STARTER_DESIGNS;
  drawUnitPreview(a, first);
  drawUnitPreview(b, first);
  drawUnitPreview(a, second);
  assert.equal(images.length, 1);
  assert.equal(images[0].src, sheetURL);
  images[0].onload();
  await Promise.resolve();
  assert.equal(calls.length, 2);
  for (const [i, d] of [first, second].entries()) {
    const frame = portraits['0:unit:'+d.chassis+':'+d.mobility+':'+d.mounts.join(',')];
    assert.deepEqual(calls[i].slice(0, 4), frame);
    const [x, y, w, h] = calls[i].slice(4);
    assert.ok(x > 0 && y > 0 && x + w < a.width && y + h < a.height);
  }
});
