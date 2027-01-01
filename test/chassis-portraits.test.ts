import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CHASSIS } from '../src/shared/parts.ts';
import { portraits, sheetURL } from '../src/client/render/chassis.generated.ts';

test('each bare frame has an unclipped, high resolution transparent cutout', () => {
  const art = readFileSync(new URL('../public/assets/chassis.webp', import.meta.url));
  const version = createHash('sha256').update(art).digest('hex').slice(0,10);
  assert.equal(sheetURL, '/assets/chassis.webp?v=' + version);
  assert.equal(art.toString('ascii',8,16), 'WEBPVP8X');
  assert.ok(art[20] & 16, 'alpha channel');
  const width = art.readUIntLE(24,3)+1, height = art.readUIntLE(27,3)+1;
  const prior:number[][] = [];
  assert.equal(Object.keys(portraits).length, CHASSIS.length);
  for (const ch of CHASSIS) {
    const frame = portraits['0:chassis:' + ch.id];
    assert.ok(frame, 'Run node scripts/3d/portraits.cjs --chassis for ' + ch.name);
    const [x,y,w,h] = frame;
    assert.ok(x>0 && y>0 && x+w<width && y+h<height, ch.id);
    assert.ok(Math.max(w,h)>=180 && Math.min(w,h)>50, ch.id);
    for (const [a,b,c,d] of prior) assert.ok(x+w<=a || a+c<=x || y+h<=b || b+d<=y, ch.id);
    prior.push(frame);
  }
});

test('the whole frame chooser and inspector paint from a single sheet without WebGL', async t => {
  const { drawPartIcon } = await import('../src/client/render/icons.ts');
  const images: Array<{ onload():void; src:string }> = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis,'Image');
  Object.defineProperty(globalThis,'Image',{configurable:true,value:class {
    src = '';
    onload!: () => void;
    constructor() { images.push(this); }
  }});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,'Image',previous);
    else Reflect.deleteProperty(globalThis,'Image');
  });
  const calls:number[][] = [];
  const context = { clearRect(){}, drawImage(_:unknown, ...rect:number[]) { calls.push(rect); } };
  const tile = () => ({width:112,height:112,getContext:()=>context} as unknown as HTMLCanvasElement);
  const inspector = tile();
  for (const { id } of CHASSIS) {
    drawPartIcon(tile(),'chassis',id);
    drawPartIcon(inspector,'chassis',id);
  }
  assert.equal(images.length,1);
  assert.equal(images[0].src,sheetURL);
  images[0].onload();
  await Promise.resolve();
  assert.equal(calls.length,CHASSIS.length+1);
  for (const [i,rect] of calls.entries()) {
    const id = CHASSIS[Math.min(i,CHASSIS.length-1)].id;
    assert.deepEqual(rect.slice(0,4),portraits['0:chassis:'+id]);
    assert.ok(Math.max(rect[6],rect[7])>104 && Math.max(rect[6],rect[7])<=112);
  }
});
