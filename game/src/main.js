// main.js — boot and orchestration for Bloom & Bramble. Owns the live match
// and UI selection, translates input into rules calls, sequences the
// Warden's animated turn, and presents events as floating damage numbers,
// petal bursts, life-bar shakes and generated sounds.

import { createMatch, pushLog } from './state.js';
import { beginTurn, bestRowForCard, playCard } from './rules.js';
import { chooseWardenPlay, intentCard, telegraphIntent } from './ai.js';
import { renderGame, resetRenderMemory } from './render.js';
import { attachInput } from './input.js';
import { buildShotState } from './shots.js';
import {
  isMuted, playCardSound, playClickSound, playComboSound, playDamageSound,
  playDefeatSound, playDrawSound, playHealSound, playVictorySound, setMuted,
} from './audio.js';

const root = document.getElementById('app');
const floaterLayer = document.getElementById('floaters');
const particleLayer = document.getElementById('particles');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const shotName = params.get('shot');

let state;
let ui = { selectedUid: null, showHelp: false, muted: false, instant: Boolean(shotName) };

if (shotName) {
  const preset = buildShotState(shotName, seed);
  state = preset.state;
  ui.selectedUid = preset.selectedUid;
} else {
  state = createMatch(seed);
  telegraphIntent(state);
}

function render() {
  renderGame(root, state, ui);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Floating "-7" / "+3" number over a duelist's life total. */
function spawnFloater(side, text, kind) {
  const anchor = root.querySelector(`[data-life="${side}"]`);
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater floater-${kind}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2 - 20 + (Math.random() * 30 - 15)}px`;
  el.style.top = `${rect.top - 6}px`;
  floaterLayer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
  if (kind === 'damage') {
    anchor.classList.remove('life-shake');
    void anchor.offsetWidth; // restart the shake animation
    anchor.classList.add('life-shake');
  }
}

/** Burst of petals/thorns from a garden row on a combo. */
function spawnParticles(rowIndex, suit) {
  const rowEl = root.querySelector(`.garden-row[data-row="${rowIndex}"]`);
  if (!rowEl) return;
  const rect = rowEl.getBoundingClientRect();
  const glyphs = { bloom: '✿', bramble: '◆', rain: '●', sun: '✦' };
  for (let i = 0; i < 16; i++) {
    const el = document.createElement('div');
    el.className = `particle particle-${suit}`;
    el.textContent = glyphs[suit] || '✿';
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top + rect.height / 2}px`;
    el.style.setProperty('--dx', `${Math.random() * 260 - 130}px`);
    el.style.setProperty('--dy', `${Math.random() * -190 - 30}px`);
    el.style.animationDelay = `${Math.random() * 120}ms`;
    particleLayer.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }
}

/** Victory petal confetti across the whole table. */
function spawnConfetti() {
  const suits = ['bloom', 'sun', 'rain', 'bramble'];
  const glyphs = ['✿', '✦', '●', '◆'];
  for (let i = 0; i < 70; i++) {
    const el = document.createElement('div');
    el.className = `confetti particle-${suits[i % 4]}`;
    el.textContent = glyphs[i % 4];
    el.style.left = `${Math.random() * 100}vw`;
    el.style.animationDelay = `${Math.random() * 900}ms`;
    el.style.animationDuration = `${2200 + Math.random() * 1600}ms`;
    particleLayer.appendChild(el);
    setTimeout(() => el.remove(), 4800);
  }
}

/** Present one batch of rule events: sounds, floaters, particles. */
function presentEvents(events) {
  for (const event of events) {
    if (event.type === 'play') {
      playCardSound(event.card.suit, event.preview.strike);
      if (event.preview.tags.length) {
        playComboSound(event.preview.chain);
        spawnParticles(event.row, event.card.suit);
      }
    } else if (event.type === 'damage') {
      spawnFloater(event.side, `-${event.amount}`, 'damage');
      playDamageSound(event.amount);
    } else if (event.type === 'heal') {
      spawnFloater(event.side, `+${event.amount} ♥`, 'heal');
      playHealSound();
    } else if (event.type === 'draw') {
      playDrawSound();
    } else if (event.type === 'chain') {
      playComboSound(true);
      spawnParticles(event.row, 'bloom');
    } else if (event.type === 'won') {
      playVictorySound();
      spawnConfetti();
    } else if (event.type === 'lost') {
      playDefeatSound();
    }
  }
}

function selectedCard() {
  return state.player.hand.find((c) => c.uid === ui.selectedUid) || null;
}

function selectCard(uid) {
  if (state.phase !== 'play' || state.busy) return;
  const card = state.player.hand.find((c) => c.uid === uid);
  if (!card) return;
  if (card.cost > state.player.seeds) {
    pushLog(state, `${card.name} needs ${card.cost} seeds — you have ${state.player.seeds}.`);
    render();
    return;
  }
  ui.selectedUid = ui.selectedUid === uid ? null : uid;
  playClickSound();
  render();
}

function plantSelectedInRow(rowIndex) {
  if (state.phase !== 'play' || state.busy) return;
  const card = selectedCard();
  if (!card) return;
  ui.selectedUid = null;
  const events = playCard(state, 'player', card.uid, rowIndex);
  render();
  presentEvents(events);
}

function autoPlant(uid) {
  if (state.phase !== 'play' || state.busy) return;
  const card = state.player.hand.find((c) => c.uid === uid);
  if (!card || card.cost > state.player.seeds) return;
  ui.selectedUid = null;
  const events = playCard(state, 'player', uid, bestRowForCard(state, 'player', card));
  render();
  presentEvents(events);
}

/** End the player's turn: Warden upkeep, intent strike, extras, new round. */
async function endTurn() {
  if (state.phase !== 'play' || state.busy) return;
  ui.selectedUid = null;
  state.busy = true;
  render();
  await sleep(450);

  if (state.turn > 1) beginTurn(state, state.warden);
  const planned = intentCard(state);
  if (planned && planned.cost <= state.warden.seeds) {
    const events = playCard(state, 'warden', planned.uid, state.intent.row);
    state.intent = null;
    render();
    presentEvents(events);
    await sleep(850);
  } else {
    state.intent = null;
    pushLog(state, 'The Warden only rustles, saving its seeds.');
    render();
    await sleep(500);
  }

  let extras = 0;
  while (state.phase === 'play' && extras < 2) {
    const extra = chooseWardenPlay(state, state.warden.seeds);
    if (!extra || extra.score < 4) break;
    const events = playCard(state, 'warden', extra.card.uid, extra.row);
    extras += 1;
    render();
    presentEvents(events);
    await sleep(850);
  }

  state.busy = false;
  if (state.phase === 'play') {
    state.turn += 1;
    beginTurn(state, state.player);
    telegraphIntent(state);
    pushLog(state, `— Round ${state.turn}: seeds refill to ${state.player.seeds}.`);
  }
  render();
}

function startNewDuel() {
  resetRenderMemory();
  state = createMatch(Math.floor(Math.random() * 1e9));
  telegraphIntent(state);
  state.phase = 'play';
  ui = { ...ui, selectedUid: null, showHelp: false, instant: false };
  render();
}

function handleAction(action) {
  if (action === 'play') {
    state.phase = 'play';
    playClickSound();
    render();
  } else if (action === 'end-turn') {
    endTurn();
  } else if (action === 'help') {
    ui.showHelp = true;
    render();
  } else if (action === 'close-help') {
    ui.showHelp = false;
    render();
  } else if (action === 'new-duel') {
    startNewDuel();
  } else if (action === 'mute') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
    render();
  }
}

attachInput(root, {
  onSelectCard: selectCard,
  onPlantRow: plantSelectedInRow,
  onAutoPlant: autoPlant,
  onAction: handleAction,
  onKeySelect: (index) => {
    const card = state.player.hand[index];
    if (card) selectCard(card.uid);
  },
  onKeyPlant: plantSelectedInRow,
  onEndTurn: () => {
    if (state.phase === 'title') handleAction('play');
    else if (ui.showHelp) handleAction('close-help');
    else endTurn();
  },
  onToggleHelp: () => {
    ui.showHelp = !ui.showHelp;
    render();
  },
  onRestart: () => {
    if (state.phase === 'won' || state.phase === 'lost') startNewDuel();
  },
  onToggleMute: () => handleAction('mute'),
});

render();
