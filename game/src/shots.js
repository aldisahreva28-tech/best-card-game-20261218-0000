// shots.js — deterministic screenshot preset states (?shot=title|table|
// victory|defeat&seed=7). Each preset builds a real match through the game's
// own state functions, then arranges a representative moment: the title over
// a fresh duel, a mid-duel table with a combo teed up, and the two endings.
// Screenshots are honest browser renders of these states.

import { makeCardInstance } from './cards.js';
import { createMatch } from './state.js';
import { telegraphIntent } from './ai.js';

function cards(owner, defIds) {
  return defIds.map((id) => makeCardInstance(id, owner));
}

/** Arrange a believable mid-duel table shared by table/victory/defeat. */
function arrangeMidDuel(state) {
  state.turn = 4;
  state.player.life = 26;
  state.warden.life = 19;
  state.player.maxSeeds = 6;
  state.player.seeds = 5;
  state.warden.maxSeeds = 6;
  state.warden.seeds = 2;
  state.player.hand = cards('player', [
    'peony-knight', 'solar-lancer', 'drizzle-scout', 'briar-hound', 'ember-beekeeper',
  ]);
  state.warden.hand = cards('warden', [
    'storm-herald', 'thorn-sprout', 'noon-priest', 'tulip-twins', 'gorse-ambush',
  ]);
  state.rows = [
    { player: cards('player', ['rose-duelist', 'lotus-saint']), warden: cards('warden', ['blackberry-baron']) },
    { player: cards('player', ['marigold-mason']), warden: cards('warden', ['mist-archer', 'dawn-sparrow']) },
    { player: cards('player', ['river-singer', 'thorn-sprout']), warden: cards('warden', ['hawthorn-guard']) },
  ];
  state.player.deck = state.player.deck.slice(0, 15);
  state.warden.deck = state.warden.deck.slice(0, 14);
  state.player.discard = cards('player', ['petal-squire', 'puddle-pixie']);
  state.warden.discard = cards('warden', ['drizzle-scout']);
  state.player.lastSuit = 'rain';
  state.warden.lastSuit = 'bramble';
  // The Warden telegraphs Storm Herald (Rain 7) into the Rain Row — and the
  // selected Peony Knight (Bloom 6) beats Rain, resonates with the blooms in
  // the Rose Row, and completes a 4-5-6 Bloom Chain there.
  state.intent = { cardUid: state.warden.hand[0].uid, row: 2 };
  state.stats = { cardsPlayed: 7, bestCombo: 4, damageDealt: 17, damageTaken: 10 };
  state.log = [
    'Warden plants Blackberry Baron — strikes 6.',
    'You plant Lotus Saint — strikes 6, drains 3.',
    'Intent: Storm Herald into the Rain Row.',
  ];
  return state;
}

/**
 * Build the preset named by ?shot=. Returns { state, selectedUid }.
 * Unknown names fall back to the title over a fresh duel.
 */
export function buildShotState(shotName, seed) {
  const state = createMatch(seed);
  if (shotName === 'table') {
    arrangeMidDuel(state);
    state.phase = 'play';
    return { state, selectedUid: state.player.hand[0].uid };
  }
  if (shotName === 'victory') {
    arrangeMidDuel(state);
    state.phase = 'won';
    state.turn = 6;
    state.player.life = 17;
    state.warden.life = 0;
    state.intent = null;
    state.stats = { cardsPlayed: 12, bestCombo: 8, damageDealt: 36, damageTaken: 19 };
    state.log.push('BLOOM CHAIN in the Rose Row! Burst 4, mend 3.');
    state.log.push('The Bramble Warden wilts. The garden is yours!');
    return { state, selectedUid: null };
  }
  if (shotName === 'defeat') {
    arrangeMidDuel(state);
    state.phase = 'lost';
    state.turn = 7;
    state.player.life = 0;
    state.warden.life = 14;
    state.intent = null;
    state.stats = { cardsPlayed: 11, bestCombo: 4, damageDealt: 22, damageTaken: 36 };
    state.log.push('The Old Hedge strikes for 9. The hedge closes over you.');
    return { state, selectedUid: null };
  }
  // title (and default): fresh duel, intent telegraphed behind the overlay.
  telegraphIntent(state);
  return { state, selectedUid: null };
}
