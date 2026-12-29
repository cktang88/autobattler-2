// Verify the rendered section through the Matriarch brake. This deliberately
// measures the submitted instance buffers, not the rig's muzzle locators.
import { Matrix4, Vector3 } from 'three';

export function measureExit(view, id) {
  const shell = view.fx.proj.shells.ogive.mesh;
  if (!shell.count) return;
  const rig = view.bu.get(id).rig;
  const slot = rig.tpl.meshes.findIndex(m => m.name === '0slide');
  const pool = [...view.layer.pools.values()].find(p => p.shown && p.tpl === rig.tpl);
  if (!pool || slot < 0 || shell.count !== 1) throw Error('Missing Matriarch slide or ambiguous round');
  const slide = pool.meshes[slot], bar = new Matrix4(), round = new Matrix4();
  slide.getMatrixAt(0, bar);
  shell.getMatrixAt(0, round);
  // The annular end face is the foremost complete circular section. Ignore
  // its protruding fasteners by reading the inner edge in the barrel frame.
  const p = slide.geometry.attributes.position;
  let x = 0, r = Infinity;
  for (let i = 0; i < p.count; i++) {
    const rho = Math.hypot(p.getY(i), p.getZ(i));
    if (rho > .386 / 12) continue;
    if (p.getX(i) > x) { x = p.getX(i); r = rho; }
    else if (p.getX(i) === x) r = Math.min(r, rho);
  }
  if (x < .65 || !Number.isFinite(r)) throw Error('Missing brake lip');
  const mouth = new Vector3(x,0,0).applyMatrix4(bar);
  const axis = new Vector3().setFromMatrixColumn(bar,0).normalize();
  const center = new Vector3().setFromMatrixPosition(round);
  const shot = new Vector3().setFromMatrixColumn(round,0);
  const length = shot.length(), width = new Vector3().setFromMatrixColumn(round,1).length();
  // A flat cap inside the liner can hide behind the opening. Sample
  // the entire section occupied at release for intruding vertices.
  const rear = x - length * .5 / bar.getMaxScaleOnAxis();
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) > rear) r = Math.min(r, Math.hypot(p.getY(i),p.getZ(i)));
  }
  const radius = r * bar.getMaxScaleOnAxis();
  const alignment = shot.normalize().dot(axis);
  const delta = center.clone().sub(mouth);
  const forward = delta.dot(axis);
  const gap = forward - length * .5 * alignment;
  const radial = delta.addScaledVector(shot,-forward / alignment).length();
  const clearance = radius - radial - .5 * width;
  if (gap <= 0 && !(alignment > .9999 && Math.abs(radial) < .001 && clearance > 0)) {
    throw Error('Shell crossed the brake wall: ' + JSON.stringify({radius, width, alignment, forward, radial, clearance}));
  }
  return { radius, width, length, alignment, forward, gap, radial, clearance };
}
