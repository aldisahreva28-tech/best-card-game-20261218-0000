// cards.js — the four garden suits and the 28-card pool both duelists draw from.
// Every suit is told apart by colour AND shape: Bloom is a pink flower,
// Bramble a green thorn-diamond, Rain a blue droplet, Sun an amber disc.
// Suit advantage runs in a cycle: Sun > Bramble > Bloom > Rain > Sun.

export const SUITS = {
  bloom: {
    id: 'bloom',
    name: 'Bloom',
    color: '#ff7eb6',
    deep: '#a4133c',
    paper: '#fff0f6',
    beats: 'rain',
    verb: 'heals and grows',
  },
  bramble: {
    id: 'bramble',
    name: 'Bramble',
    color: '#7bd88a',
    deep: '#14532d',
    paper: '#eefbef',
    beats: 'bloom',
    verb: 'thorns bite deep',
  },
  rain: {
    id: 'rain',
    name: 'Rain',
    color: '#5ec8ff',
    deep: '#0b4f7c',
    paper: '#ecf7ff',
    beats: 'sun',
    verb: 'draws and refunds',
  },
  sun: {
    id: 'sun',
    name: 'Sun',
    color: '#ffc53d',
    deep: '#8a5a00',
    paper: '#fff7e0',
    beats: 'bramble',
    verb: 'feeds tomorrow',
  },
};

export const SUIT_ORDER = ['bloom', 'bramble', 'rain', 'sun'];

/** True when suit `a` has advantage over suit `b` in the garden cycle. */
export function suitBeats(a, b) {
  return Boolean(a && b && SUITS[a] && SUITS[a].beats === b);
}

/**
 * Inline SVG icon for a suit — flower, thorn-diamond, droplet, sun disc.
 * Drawn in code, so the game ships zero image assets.
 */
export function suitIcon(suit, size = 22) {
  const c = SUITS[suit].deep;
  const fill = SUITS[suit].color;
  if (suit === 'bloom') {
    const petals = [0, 72, 144, 216, 288]
      .map((deg) => `<ellipse cx="12" cy="5.4" rx="3.4" ry="4.6" fill="${fill}" stroke="${c}" stroke-width="1" transform="rotate(${deg} 12 12)"/>`)
      .join('');
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${petals}<circle cx="12" cy="12" r="3.1" fill="#ffe066" stroke="${c}"/></svg>`;
  }
  if (suit === 'bramble') {
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 1.5 L17.5 8 L22.5 12 L17.5 16 L12 22.5 L6.5 16 L1.5 12 L6.5 8 Z" fill="${fill}" stroke="${c}" stroke-width="1.2"/><path d="M12 6 L15 12 L12 18 L9 12 Z" fill="${c}"/></svg>`;
  }
  if (suit === 'rain') {
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2 C12 2 4.5 11 4.5 15.5 a7.5 7.5 0 0 0 15 0 C19.5 11 12 2 12 2 Z" fill="${fill}" stroke="${c}" stroke-width="1.2"/><ellipse cx="9" cy="15" rx="2" ry="3" fill="#ffffff" opacity="0.55"/></svg>`;
  }
  const rays = [0, 45, 90, 135, 180, 225, 270, 315]
    .map((deg) => `<line x1="12" y1="1.6" x2="12" y2="5" stroke="${c}" stroke-width="2.2" stroke-linecap="round" transform="rotate(${deg} 12 12)"/>`)
    .join('');
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${rays}<circle cx="12" cy="12" r="5.6" fill="${fill}" stroke="${c}" stroke-width="1.2"/></svg>`;
}

// Ability kinds: heal (restore own life), thorn (extra damage),
// draw (draw cards), seeds (gain seeds now), dawn (gain seeds next turn),
// drain (damage and heal the same amount).
function def(id, name, suit, power, cost, ability, amount, text) {
  return { id, name, suit, power, cost, ability, amount, text };
}

export const CARD_DEFS = [
  // Bloom — mend while you strike.
  def('petal-squire', 'Petal Squire', 'bloom', 2, 0, 'heal', 1, 'Mend 1 life.'),
  def('rose-duelist', 'Rose Duelist', 'bloom', 4, 1, 'heal', 2, 'Mend 2 life.'),
  def('orchid-oracle', 'Orchid Oracle', 'bloom', 3, 2, 'draw', 1, 'Draw 1 card.'),
  def('peony-knight', 'Peony Knight', 'bloom', 6, 3, 'heal', 3, 'Mend 3 life.'),
  def('lotus-saint', 'Lotus Saint', 'bloom', 5, 3, 'drain', 3, 'Drain 3: wound + mend.'),
  def('tulip-twins', 'Tulip Twins', 'bloom', 3, 1, 'seeds', 1, 'Gain 1 seed.'),
  def('queen-of-dawn', 'Queen of Dawn', 'bloom', 9, 4, 'heal', 4, 'Mend 4 life.'),

  // Bramble — raw thorn damage.
  def('thorn-sprout', 'Thorn Sprout', 'bramble', 3, 1, 'thorn', 1, 'Thorns: +1 damage.'),
  def('briar-hound', 'Briar Hound', 'bramble', 4, 2, 'thorn', 2, 'Thorns: +2 damage.'),
  def('netttle-witch', 'Nettle Witch', 'bramble', 5, 2, 'drain', 2, 'Drain 2: wound + mend.'),
  def('hawthorn-guard', 'Hawthorn Guard', 'bramble', 5, 3, 'heal', 2, 'Mend 2 life.'),
  def('blackberry-baron', 'Blackberry Baron', 'bramble', 7, 3, 'thorn', 2, 'Thorns: +2 damage.'),
  def('gorse-ambush', 'Gorse Ambush', 'bramble', 2, 0, 'thorn', 1, 'Thorns: +1 damage.'),
  def('the-old-hedge', 'The Old Hedge', 'bramble', 8, 4, 'thorn', 3, 'Thorns: +3 damage.'),

  // Rain — card flow and seed refunds.
  def('drizzle-scout', 'Drizzle Scout', 'rain', 2, 0, 'draw', 1, 'Draw 1 card.'),
  def('puddle-pixie', 'Puddle Pixie', 'rain', 3, 1, 'seeds', 1, 'Gain 1 seed.'),
  def('monsoon-monk', 'Monsoon Monk', 'rain', 5, 2, 'draw', 1, 'Draw 1 card.'),
  def('river-singer', 'River Singer', 'rain', 4, 2, 'heal', 2, 'Mend 2 life.'),
  def('storm-herald', 'Storm Herald', 'rain', 7, 3, 'draw', 2, 'Draw 2 cards.'),
  def('mist-archer', 'Mist Archer', 'rain', 6, 3, 'thorn', 1, 'Thorns: +1 damage.'),
  def('the-long-rain', 'The Long Rain', 'rain', 8, 4, 'draw', 2, 'Draw 2 cards.'),

  // Sun — bank seeds for a bigger tomorrow.
  def('dawn-sparrow', 'Dawn Sparrow', 'sun', 2, 0, 'dawn', 1, 'Dawn: +1 seed next turn.'),
  def('marigold-mason', 'Marigold Mason', 'sun', 4, 1, 'dawn', 1, 'Dawn: +1 seed next turn.'),
  def('solar-lancer', 'Solar Lancer', 'sun', 6, 3, 'thorn', 1, 'Thorns: +1 damage.'),
  def('noon-priest', 'Noon Priest', 'sun', 5, 2, 'heal', 2, 'Mend 2 life.'),
  def('ember-beekeeper', 'Ember Beekeeper', 'sun', 3, 1, 'seeds', 1, 'Gain 1 seed.'),
  def('solstice-stag', 'Solstice Stag', 'sun', 7, 3, 'dawn', 2, 'Dawn: +2 seeds next turn.'),
  def('the-noon-crown', 'The Noon Crown', 'sun', 9, 4, 'dawn', 2, 'Dawn: +2 seeds next turn.'),
];

export const CARD_BY_ID = Object.fromEntries(CARD_DEFS.map((d) => [d.id, d]));

let nextUid = 1;

/** A live copy of a card definition for one duelist's deck/hand/row. */
export function makeCardInstance(defId, owner) {
  const base = CARD_BY_ID[defId];
  return { ...base, uid: nextUid++, owner };
}

/** Reset instance numbering so screenshot presets render identically. */
export function resetCardUids() {
  nextUid = 1;
}
