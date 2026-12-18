// ai.js — the Bramble Warden's brain. Its next play is always telegraphed
// face-up (the INTENT card) so the gardener can read and counter it: play a
// suit that beats the intent for +2 Advantage, or mend before the strike.
// Heuristics, in order: take lethal, mend when hurt, complete a Bloom
// Chain, otherwise the biggest affordable strike. Rows favour Resonance.

import { affordableCards, pushLog } from './state.js';
import { bestRowForCard, playCard, previewPlay } from './rules.js';

/** Score one candidate play from the Warden's point of view. */
export function scoreWardenPlay(state, card, rowIndex) {
  const preview = previewPlay(state, 'warden', card, rowIndex);
  let score = preview.totalDamage * 2 - card.cost;
  if (preview.totalDamage >= state.player.life) score += 100; // lethal
  if (preview.chain) score += 8;
  if (preview.resonance) score += 3;
  if (card.ability === 'heal' || card.ability === 'drain') {
    score += state.warden.life <= 13 ? card.amount * 3 : card.amount;
  }
  if (card.ability === 'draw') score += card.amount * 1.5;
  if (card.ability === 'dawn' || card.ability === 'seeds') score += card.amount;
  return score;
}

/** The Warden's favourite affordable card+row right now, or null. */
export function chooseWardenPlay(state, seedBudget) {
  const options = state.warden.hand.filter((c) => c.cost <= seedBudget);
  let best = null;
  for (const card of options) {
    for (let row = 0; row < state.rows.length; row++) {
      const score = scoreWardenPlay(state, card, row) + state.rng() * 0.6;
      if (!best || score > best.score) best = { card, row, score };
    }
  }
  return best;
}

/**
 * Telegraph the Warden's next play: pick with next turn's seed budget
 * (cap grows by 1, plus banked dawn seeds) and store it as state.intent.
 * The card stays in the Warden's hand until it is actually played.
 */
export function telegraphIntent(state) {
  // Round 1 the Warden plays with its starting seeds; later rounds its cap
  // grows by 1 at upkeep before the intent lands, so budget for that.
  const nextBudget = state.turn === 1
    ? state.warden.seeds + state.warden.dawnSeeds
    : Math.min(8, state.warden.maxSeeds + 1) + state.warden.dawnSeeds;
  const choice = chooseWardenPlay(state, Math.max(nextBudget, state.warden.seeds));
  state.intent = choice ? { cardUid: choice.card.uid, row: choice.row } : null;
  return state.intent;
}

/** The telegraphed card object, or null when the Warden has no play. */
export function intentCard(state) {
  if (!state.intent) return null;
  return state.warden.hand.find((c) => c.uid === state.intent.cardUid) || null;
}

/**
 * Run the Warden's whole turn synchronously, returning a list of event
 * batches (one per card played) so the UI can animate them in sequence:
 * first the telegraphed intent, then extra affordable cards while seeds
 * last. A fresh intent is telegraphed for next round at the end.
 */
export function runWardenTurn(state) {
  const batches = [];
  const planned = intentCard(state);
  if (planned && planned.cost <= state.warden.seeds && state.phase === 'play') {
    batches.push(playCard(state, 'warden', planned.uid, state.intent.row));
  }
  state.intent = null;

  // Spend leftover seeds on one more card when it is clearly worth it.
  while (state.phase === 'play') {
    const extra = chooseWardenPlay(state, state.warden.seeds);
    if (!extra || extra.score < 4) break;
    batches.push(playCard(state, 'warden', extra.card.uid, extra.row));
    if (batches.length >= 3) break;
  }

  if (batches.length === 0) {
    pushLog(state, 'The Warden only rustles, saving its seeds.');
  }
  if (state.phase === 'play') telegraphIntent(state);
  return batches;
}

/** Human-readable intent line for the rail, e.g. "Bramble 6 → Thorn Row". */
export function describeIntent(state, rowNames) {
  const card = intentCard(state);
  if (!card) return 'The Warden gathers seeds…';
  const row = rowNames[state.intent.row];
  const preview = previewPlay(state, 'warden', card, state.intent.row);
  return `${card.name} strikes for ${preview.totalDamage} in the ${row}.`;
}

export { affordableCards, bestRowForCard };
