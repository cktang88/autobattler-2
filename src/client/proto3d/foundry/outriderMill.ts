import type {Group} from 'three'
import {makeShell} from './hulls.ts'
import {millShell} from './bipedShell.ts'

export type CastPart = (key:string,source:Group,parent:Group)=>void
export type Carving = ReturnType<typeof billet>

// Each moving part is drawn in thousandths of a model cell, with its pin
// or bore at the origin. Leaving both transverse axes at the same scale
// keeps the mating surfaces round even on a very long forearm.
export function billet(far:boolean) {
  const {tools,finish}=makeShell(far)
  const {sides}=millShell(tools,far)
  return {far,sides,finish,attach:tools.attach,...sides()}
}
