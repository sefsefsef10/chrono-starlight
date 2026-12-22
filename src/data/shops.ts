import type { ShopDef } from '../types';

const stock = (ids: string[], flag?: string) => ids.map(itemId => ({ itemId, when: flag ? { all: [flag] } : undefined }));
const food = stock(['potion', 'ether', 'revive', 'bomb']);
const tools = stock(['grasshopper', 'ratchet', 'rainHarp']);
const steel = stock(['meridian', 'flywheel', 'redshift'], 'cinderhornDefeated');
export const shops: Record<string, ShopDef> = {
  bram: {
    id: 'bram', name: 'Bram & Bits', greeting: 'Mind the drawer marked Teeth. It bites.',
    stock: [...food, ...stock(['thimble', 'orchard', 'receipt']), ...tools,
      ...stock(['tonic', 'fireproof', 'knuckle'], 'sunSeedPlanted'), ...steel,
      ...stock(['hush', 'bellMetal', 'firstLight'], 'windmillFixed')],
  },
  eda: {
    id: 'eda', name: 'The Copper Acorn', greeting: 'No refunds after four hundred years.',
    stock: [...food, ...tools, ...stock(['fireproof', 'knuckle']), ...stock(['tonic', 'tuningFork'], 'sunSeedPlanted'),
      ...stock(['bellMetal', 'hush'], 'cinderhornDefeated')],
  },
  q: {
    id: 'q', name: 'Lost Property', greeting: 'Please lose something of equal value.',
    stock: [...food, ...stock(['tonic', 'tuningFork', 'orchard']), ...steel,
      ...stock(['firstLight', 'hush'], 'cinderhornDefeated')],
  },
};
