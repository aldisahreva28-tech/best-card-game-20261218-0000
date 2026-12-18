// state.js — match state for Bloom & Bramble: two duelists, three garden
// rows, seeded decks, life, seeds (energy), hands and the turn counter.
// Rules that change this state live in rules.js; the Warden's brain in ai.js.

import { createRng, shuffleInPlace } from './rng.js';
import { CARD_DEFS, makeCardInstance, resetCardUids } from './cards.js';

export const START_LIFE = 36;
export const START_SEEDS = 3;
export const MAX_SEEDS = 8;
export const HAND_SIZE = 5;
export const ROW_COUNT = 3;
export const ROW_CAP = 3; // planted cards per side per row; oldest composts

export const ROW_NAMES = ['Rose Row', 'Thorn Row', 'Rain Row'];

/** One duelist: life, seeds, and their deck / hand / discard piles. */
export function createDuelist(rng, side, displayName) {
  const deck = CARD_DEFS.map((d) => makeCardInstance(d.id, side));
  shuffleInPlace(rng, deck);
  return {
    side,
    name: displayName,
    life: START_LIFE,
    maxLife: START_LIFE,
    seeds: START_SEEDS,
    maxSeeds: START_SEEDS,
    dawnSeeds: 0, // bonus seeds banked for next turn (Sun cards)
    deck,
    hand: [],
    discard: [],
    lastSuit: null, // suit of the last card this duelist played
  };
}

/**
 * A fresh duel from a seed. Phase starts at 'title'; main.js flips it to
 * 'play' when the gardener presses Play. The Warden's first intent is
 * telegraphed by ai.js right after creation.
 */
export function createMatch(seed) {
  resetCardUids();
  const rng = createRng(seed);
  const state = {
    seed,
    rng,
    phase: 'title', // title | play | won | lost
    turn: 1,
    busy: false, // true while the Warden is acting (input locked)
    player: createDuelist(rng, 'player', 'You, the Gardener'),
    warden: createDuelist(rng, 'warden', 'The Bramble Warden'),
    rows: Array.from({ length: ROW_COUNT }, () => ({ player: [], warden: [] })),
    intent: null, // { cardUid, row } — the Warden's telegraphed next play
    log: [],
    stats: { cardsPlayed: 0, bestCombo: 0, damageDealt: 0, damageTaken: 0 },
  };
  drawCards(state, state.player, HAND_SIZE);
  drawCards(state, state.warden, HAND_SIZE);
  pushLog(state, 'The Warden rustles in the hedge. Graft well, gardener.');
  return state;
}

/** Append a line to the duel log (newest last, capped for the rail). */
export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

/**
 * Draw `count` cards for a duelist. An empty deck reshuffles the discard
 * pile back in — the garden always regrows, nobody decks out.
 */
export function drawCards(state, duelist, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (duelist.deck.length === 0) {
      if (duelist.discard.length === 0) break;
      duelist.deck = shuffleInPlace(state.rng, duelist.discard.splice(0));
      pushLog(state, `${duelist.name}: discard reshuffled into the deck.`);
    }
    const card = duelist.deck.pop();
    duelist.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

/** Total planted power on one side of one row (shown on the row badge). */
export function rowPower(state, rowIndex, side) {
  return state.rows[rowIndex][side].reduce((sum, c) => sum + c.power, 0);
}

/** The opposing duelist object. */
export function opponentOf(state, side) {
  return side === 'player' ? state.warden : state.player;
}

/** Cards in a hand the duelist can currently afford. */
export function affordableCards(duelist) {
  return duelist.hand.filter((c) => c.cost <= duelist.seeds);
}
