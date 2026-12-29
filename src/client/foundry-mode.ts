// A URL override is useful for comparing two tabs without changing the saved setting.
function initialMode() {
  try {
    return (new URLSearchParams(location.search).get('foundry') ?? localStorage.getItem('foundry') ?? '1') === '1';
  } catch { return false; }
}
let enabled = initialMode();
export function foundryEnabled() { return enabled; }
export function setFoundryEnabled(on:boolean) {
  enabled = on;
  try { localStorage.setItem('foundry', on ? '1' : '0'); } catch { /* session only */ }
}
