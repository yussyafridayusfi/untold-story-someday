// The characters someone can walk the island as. Each one recolours the person sprite (sprites.js):
// hair, skin and shirt, with a darker shade of each for the pixel shading.
// The keys are kept in step with PERSONA_KEYS in apps/api/src/lib/validators.js.
export const PERSONAS = [
  { key: 'sprout', label: 'Sprout', hair: ['#6b4430', '#8a5a3c'], skin: ['#f5cfa6', '#dca77f'], shirt: ['#6fb58f', '#4f8f6e'] },
  { key: 'ember', label: 'Ember', hair: ['#a8442a', '#c9633f'], skin: ['#f3c9a0', '#d9a57a'], shirt: ['#f0a07a', '#cf7c58'] },
  { key: 'tide', label: 'Tide', hair: ['#2e2a33', '#4a4452'], skin: ['#d9a37a', '#b98058'], shirt: ['#6fa8dc', '#4f86b8'] },
  { key: 'plum', label: 'Plum', hair: ['#3a2530', '#5a3a48'], skin: ['#a8734f', '#8a5a3c'], shirt: ['#9f8fdc', '#7a6bb8'] },
  { key: 'moss', label: 'Moss', hair: ['#c99a3a', '#e3bd66'], skin: ['#f5cfa6', '#dca77f'], shirt: ['#7aa04a', '#5a7f34'] },
  { key: 'dusk', label: 'Dusk', hair: ['#8e8e9c', '#b8b8c4'], skin: ['#c98f65', '#a8734f'], shirt: ['#e58fa8', '#c06a85'] },
  { key: 'honey', label: 'Honey', hair: ['#1f1a1a', '#3b2f2f'], skin: ['#7a4a2e', '#5e3820'], shirt: ['#e8c45a', '#c09a38'] },
  { key: 'frost', label: 'Frost', hair: ['#d98fab', '#ecb6ca'], skin: ['#f8dcc0', '#e2b996'], shirt: ['#a8cbe0', '#7fa8c2'] },
];

export const DEFAULT_PERSONA = 'sprout';

export const personaOf = (key) => PERSONAS.find((p) => p.key === key) ?? PERSONAS[0];
