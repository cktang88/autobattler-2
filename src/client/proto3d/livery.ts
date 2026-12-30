// Factory colours persist through refits and across teams. The recognition
// panel moves with the shape, so the same weapon on two hulls stays legible.
export const ENAMELS = {
  slate: '#59636a', bone: '#a29f92', ochre: '#847760', graphite: '#343d44',
  olive: '#676c50', oxide: '#775f53', ice: '#8fa5ae', spruce: '#50605a',
  sand: '#a28e6c', zinc: '#858885', ink: '#384860', umber: '#655248',
};
const schemes = ['spine', 'flanks', 'bow', 'chevron'] as const;
type Coat = [keyof typeof ENAMELS, typeof schemes[number]];
export const LIVERY: Record<string, Coat> = {
  scout: ['sand','bow'], drone: ['bone','spine'], raider: ['olive','flanks'],
  warden: ['olive','bow'], striker: ['ochre','chevron'], longarm: ['slate','flanks'],
  aegis: ['bone','flanks'], gunship: ['ink','bow'], bastion: ['zinc','bow'],
  colossus: ['graphite','flanks'], mantis: ['oxide','spine'], strider: ['spruce','chevron'],
  arachnid: ['umber','flanks'], crab: ['ice','spine'], saucer: ['zinc','chevron'],
  deltawing: ['graphite','spine'], warlord: ['bone','bow'], scorpion: ['sand','spine'],
  centipede: ['olive','chevron'], carriage: ['umber','bow'], hunter: ['ink','flanks'],
  riot: ['oxide','chevron'], interceptor: ['ice','flanks'], siegeplat: ['ochre','flanks'],
  juggernaut: ['spruce','bow'], bomberhull: ['slate','chevron'], strikejet: ['zinc','spine'],
  stratobomber: ['ink','chevron'], strategic: ['olive','spine'], superfortress: ['bone','chevron'],
  heavyheli: ['sand','flanks'], goliath: ['graphite','bow'], leviathan: ['spruce','flanks'],
  carrier: ['ice','bow'], broodmother: ['oxide','flanks'], dreadnought: ['slate','spine'],
  titan: ['ice','chevron'], citadel: ['umber','chevron'], arachne: ['ink','spine'],
  lance: ['ochre','spine'], monolith: ['spruce','spine'],
  petrel: ['slate','bow'], monitor: ['graphite','chevron'],
  jackal: ['ochre','bow'], mastiff: ['zinc','flanks'],
};

// Lower seven bits of sdv.w are reserved for the existing skin and region.
// The vertex shader unpacks the scheme before interpolation.
export function coatCode(id: string): number {
  const coat = LIVERY[id];
  if (!coat) return 0;
  return 1 + Object.keys(ENAMELS).indexOf(coat[0]) + 16 * schemes.indexOf(coat[1]);
}
