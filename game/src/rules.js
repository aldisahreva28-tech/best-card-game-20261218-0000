// rules.js — how a played card strikes, and the combos that reward grafting.
// Combat model (one clear rule): a card planted in a garden row strikes the
// opposing duelist immediately for half its power (rounded up), then stays
// planted in the row — so combo bonuses, not raw power, decide the duel.
//   +2 Resonance — the row already holds a friendly card of the same suit.
//   +2 Advantage — its suit beats the foe's telegraphed / last-played suit
//                  (Sun > Bramble > Bloom > Rain > Sun).
//   Bloom Chain  — your three planted cards in a row form a power sequence
//                  (e.g. 3-4-5): burst 4 damage and mend 3 life.
// Abilities (heal / thorn / draw / seeds / dawn / drain) then resolve.

import { suitBeats } from './cards.js';
import { ROW_CAP, drawCards, opponentOf, pushLog } from './state.js';

export const RESONANCE_BONUS = 2;
export const ADVANTAGE_BONUS = 2;
export const CHAIN_DAMAGE = 4;
export const CHAIN_HEAL = 3;

/** The suit a strike is checked against: the Warden's telegraphed intent
 *  for the player, the player's last-played suit for the Warden. */
export function foeSuitToBeat(state, side) {
  if (side === 'player') {
    const intentCard = state.intent
      ? state.warden.hand.find((c) => c.uid === state.intent.cardUid)
      : null;
    return intentCard ? intentCard.suit : state.warden.lastSuit;
  }
  return state.player.lastSuit;
}

/** True when planting `card` would complete a 3-card power sequence. */
export function completesChain(state, side, card, rowIndex) {
  const planted = state.rows[rowIndex][side];
  if (planted.length !== ROW_CAP - 1) return false;
  const powers = [...planted.map((c) => c.power), card.power].sort((a, b) => a - b);
  return powers[1] === powers[0] + 1 && powers[2] === powers[1] + 1;
}

/**
 * Preview a play without mutating state — drives the combo badges the UI
 * shows on each row while a card is selected, and the Warden's choices.
 */
export function previewPlay(state, side, card, rowIndex) {
  const planted = state.rows[rowIndex][side];
  const resonance = planted.some((c) => c.suit === card.suit);
  const advantage = suitBeats(card.suit, foeSuitToBeat(state, side));
  const chain = completesChain(state, side, card, rowIndex);
  const thorn = card.ability === 'thorn' ? card.amount : 0;
  const drain = card.ability === 'drain' ? card.amount : 0;
  const strike = Math.ceil(card.power / 2)
    + (resonance ? RESONANCE_BONUS : 0)
    + (advantage ? ADVANTAGE_BONUS : 0)
    + thorn + drain;
  return {
    strike,
    resonance,
    advantage,
    chain,
    totalDamage: strike + (chain ? CHAIN_DAMAGE : 0),
    tags: [
      ...(resonance ? ['Resonance +2'] : []),
      ...(advantage ? ['Advantage +2'] : []),
      ...(chain ? ['BLOOM CHAIN!'] : []),
    ],
  };
}

/** Best row for a card by previewed damage (double-click / AI helper). */
export function bestRowForCard(state, side, card) {
  let best = 0;
  let bestScore = -1;
  for (let row = 0; row < state.rows.length; row++) {
    const p = previewPlay(state, side, card, row);
    const score = p.totalDamage + (p.chain ? 3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = row;
    }
  }
  return best;
}

function applyDamage(state, target, amount, events, label) {
  target.life = Math.max(0, target.life - amount);
  events.push({ type: 'damage', side: target.side, amount, label });
  if (target.side === 'warden') state.stats.damageDealt += amount;
  else state.stats.damageTaken += amount;
}

function applyHeal(state, duelist, amount, events) {
  const healed = Math.min(amount, duelist.maxLife - duelist.life);
  duelist.life += healed;
  if (healed > 0) events.push({ type: 'heal', side: duelist.side, amount: healed });
  return healed;
}

/** Win/lose check after any life change. Returns true when the duel ended. */
export function checkDuelEnd(state, events) {
  if (state.phase !== 'play') return state.phase === 'won' || state.phase === 'lost';
  if (state.warden.life <= 0) {
    state.phase = 'won';
    pushLog(state, 'The Bramble Warden wilts. The garden is yours!');
    events.push({ type: 'won' });
    return true;
  }
  if (state.player.life <= 0) {
    state.phase = 'lost';
    pushLog(state, 'Brambles close over the path. The Warden keeps the garden.');
    events.push({ type: 'lost' });
    return true;
  }
  return false;
}

/**
 * Play a card from a duelist's hand into a row: pay seeds, strike, resolve
 * the ability, plant the card (oldest composts when the row is full), then
 * check the Bloom Chain. Returns animation/sound events for the UI.
 * Caller guarantees the card is in hand and affordable.
 */
export function playCard(state, side, cardUid, rowIndex) {
  const events = [];
  const me = side === 'player' ? state.player : state.warden;
  const foe = opponentOf(state, side);
  const handIndex = me.hand.findIndex((c) => c.uid === cardUid);
  if (handIndex < 0) return events;
  const card = me.hand[handIndex];
  const preview = previewPlay(state, side, card, rowIndex);

  me.hand.splice(handIndex, 1);
  me.seeds -= card.cost;
  me.lastSuit = card.suit;
  if (side === 'player') state.stats.cardsPlayed += 1;

  const planted = state.rows[rowIndex][side];
  planted.push(card);
  if (planted.length > ROW_CAP) {
    const composted = planted.shift();
    me.discard.push(composted);
    pushLog(state, `${composted.name} composts to make room.`);
  }

  const comboScore = (preview.resonance ? RESONANCE_BONUS : 0)
    + (preview.advantage ? ADVANTAGE_BONUS : 0)
    + (preview.chain ? CHAIN_DAMAGE : 0);
  if (side === 'player') state.stats.bestCombo = Math.max(state.stats.bestCombo, comboScore);

  pushLog(state, `${me.name} plants ${card.name} (${card.power}) — strikes for ${preview.strike}.`);
  events.push({ type: 'play', side, card, row: rowIndex, preview });
  applyDamage(state, foe, preview.strike, events, card.name);

  // Ability resolution.
  if (card.ability === 'heal') {
    const healed = applyHeal(state, me, card.amount, events);
    if (healed) pushLog(state, `${card.name} mends ${healed} life.`);
  } else if (card.ability === 'drain') {
    const healed = applyHeal(state, me, card.amount, events);
    if (healed) pushLog(state, `${card.name} drains ${healed} life back.`);
  } else if (card.ability === 'draw') {
    const drawn = drawCards(state, me, card.amount);
    events.push({ type: 'draw', side, count: drawn.length });
    pushLog(state, `${card.name}: drew ${drawn.length} card${drawn.length === 1 ? '' : 's'}.`);
  } else if (card.ability === 'seeds') {
    me.seeds += card.amount;
    events.push({ type: 'seeds', side, amount: card.amount });
    pushLog(state, `${card.name}: +${card.amount} seeds now.`);
  } else if (card.ability === 'dawn') {
    me.dawnSeeds += card.amount;
    events.push({ type: 'dawn', side, amount: card.amount });
    pushLog(state, `${card.name}: +${card.amount} seeds at dawn.`);
  }

  if (checkDuelEnd(state, events)) return events;

  // Bloom Chain burst, after the strike so lethal chains still land.
  if (preview.chain) {
    pushLog(state, `BLOOM CHAIN in the row! Burst ${CHAIN_DAMAGE}, mend ${CHAIN_HEAL}.`);
    events.push({ type: 'chain', side, row: rowIndex });
    applyDamage(state, foe, CHAIN_DAMAGE, events, 'Bloom Chain');
    applyHeal(state, me, CHAIN_HEAL, events);
    checkDuelEnd(state, events);
  }
  return events;
}

/**
 * Start-of-turn upkeep for one duelist: seed cap grows by 1 (to 8), seeds
 * refill plus any banked dawn bonus, and they draw a card.
 */
export function beginTurn(state, duelist) {
  duelist.maxSeeds = Math.min(8, duelist.maxSeeds + (state.turn > 1 ? 1 : 0));
  duelist.seeds = duelist.maxSeeds + duelist.dawnSeeds;
  duelist.dawnSeeds = 0;
  drawCards(state, duelist, 1);
}
