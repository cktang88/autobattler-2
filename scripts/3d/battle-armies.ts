import { smartDeploy } from '../../src/shared/smartdeploy.ts';
import { STARTER_DESIGNS as designs } from '../../src/shared/starters.ts';

// Keep the 546-unit stress case stable when the player roster changes.
export const stress = 'buzzsaw*5,torchbug*5,lancer*5,hunter*5,bulwark*5,tankbuster*5,skyguard*5,thunderhead*5,firestorm*5,hornet*5,strafer*5,juggernaut,warlord,thunderbird';
export function army(lineup = stress) {
  const specs = lineup.split(',').map(block => {
    const [id, qty = '1', ...rest] = block.trim().split('*');
    const d = designs.find(d => d.id === 'starter-' + id), n = Number(qty);
    if (!d || !Number.isInteger(n) || n < 1 || n > 60 || rest.length) throw Error('Invalid formation entry: ' + block);
    return { d, n };
  });
  const units = smartDeploy(specs);
  if (units.length !== specs.reduce((sum, s) => sum + s.n, 0)) throw Error('Formation did not fit');
  return { designs, units };
}
