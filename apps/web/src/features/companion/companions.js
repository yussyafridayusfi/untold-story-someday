// The three companions someone can choose on their first visit.
export const COMPANIONS = {
  cat: { kind: 'cat', defaultName: 'Mochi', species: 'cat', blurb: 'Curious, cosy, always by the fire.' },
  fox: { kind: 'fox', defaultName: 'Biscuit', species: 'fox', blurb: 'Gentle and a little shy. A good listener.' },
  spirit: { kind: 'spirit', defaultName: 'Puff', species: 'house spirit', blurb: 'A small glow that keeps the island warm.' },
};

export const companionOf = (settings) => {
  const base = COMPANIONS[settings?.companionKind] ?? COMPANIONS.cat;
  return { ...base, name: settings?.companionName || base.defaultName };
};
