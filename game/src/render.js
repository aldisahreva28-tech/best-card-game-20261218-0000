// render.js — draws the whole garden table as DOM: Warden bar with face-down
// hand, three garden rows, the player's fanned hand, the intent rail with
// suit legend and duel log, and the title / help / victory / defeat
// overlays. Pure presentation: it reads state + ui, never mutates either.

import { SUITS, SUIT_ORDER, suitIcon } from './cards.js';
import { ROW_NAMES, rowPower } from './state.js';
import { previewPlay } from './rules.js';
import { describeIntent, intentCard } from './ai.js';

const seenHandUids = new Set();
const seenRowUids = new Set();

/** Forget animation history (new duel deals a fresh hand). */
export function resetRenderMemory() {
  seenHandUids.clear();
  seenRowUids.clear();
}

/** One face-up card: seed cost pip, huge power, suit icon, name, ability. */
export function cardHtml(card, options = {}) {
  const suit = SUITS[card.suit];
  const classes = ['card', `suit-${card.suit}`];
  if (options.small) classes.push('card-small');
  if (options.selected) classes.push('card-selected');
  if (options.unaffordable) classes.push('card-unaffordable');
  if (options.deal) classes.push('card-deal');
  if (options.pop) classes.push('card-pop');
  const style = options.delay ? ` style="animation-delay:${options.delay}ms"` : '';
  const keyBadge = options.keyLabel ? `<span class="card-key">${options.keyLabel}</span>` : '';
  return `<div class="${classes.join(' ')}" data-uid="${card.uid}"${style}
      title="${card.name} — ${suit.name} ${card.power}, costs ${card.cost} seeds. ${card.text}">
    <div class="card-top">
      <span class="card-cost" title="Seed cost">${card.cost}<span class="seed-dot"></span></span>
      <span class="card-suit">${suitIcon(card.suit, options.small ? 18 : 24)}</span>
    </div>
    <div class="card-power">${card.power}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-text">${card.text}</div>
    ${keyBadge}
  </div>`;
}

/** A face-down card back (the Warden's hidden hand). */
export function cardBackHtml(delay = 0) {
  return `<div class="card card-back" style="animation-delay:${delay}ms">
    <div class="card-back-thorn">${suitIcon('bramble', 30)}</div>
  </div>`;
}

/** Life hearts + bar + big number for one duelist. */
function lifeHtml(duelist) {
  const pct = Math.max(0, Math.round((duelist.life / duelist.maxLife) * 100));
  const low = duelist.life <= 10 ? ' life-low' : '';
  return `<div class="life${low}" data-life="${duelist.side}">
    <span class="life-heart">♥</span>
    <span class="life-num">${duelist.life}</span>
    <span class="life-bar"><span class="life-fill" style="width:${pct}%"></span></span>
    <span class="life-max">/ ${duelist.maxLife}</span>
  </div>`;
}

/** Seed pips: filled = available now, hollow = spent, gold = dawn bonus. */
function seedsHtml(duelist) {
  let pips = '';
  for (let i = 0; i < duelist.maxSeeds; i++) {
    pips += `<span class="seed-pip${i < duelist.seeds ? ' seed-full' : ''}"></span>`;
  }
  const dawn = duelist.dawnSeeds > 0 ? `<span class="seed-dawn">+${duelist.dawnSeeds} dawn</span>` : '';
  return `<div class="seeds" title="Seeds: spend to plant cards, refill each turn">
    <span class="seeds-label">Seeds ${duelist.seeds}/${duelist.maxSeeds}</span>${pips}${dawn}</div>`;
}

function pileHtml(duelist) {
  return `<div class="piles">
    <span title="Cards left in deck">Deck ${duelist.deck.length}</span>
    <span title="Composted / discarded cards">Compost ${duelist.discard.length}</span>
  </div>`;
}

/** Top bar: Warden portrait, life, seeds, face-down hand, piles. */
function wardenBarHtml(state) {
  const backs = state.warden.hand.map((_, i) => cardBackHtml(i * 60)).join('');
  return `<div class="duelist-bar warden-bar">
    <div class="duelist-id">
      <div class="portrait portrait-warden">${suitIcon('bramble', 34)}</div>
      <div>
        <div class="duelist-name">The Bramble Warden</div>
        <div class="duelist-sub">keeper of the hedge · hand of ${state.warden.hand.length}</div>
      </div>
    </div>
    ${lifeHtml(state.warden)}
    ${seedsHtml(state.warden)}
    <div class="warden-hand">${backs}</div>
    ${pileHtml(state.warden)}
  </div>`;
}

/** One garden row column: Warden's planted cards, power badge, yours. */
function rowHtml(state, ui, rowIndex) {
  const row = state.rows[rowIndex];
  const selected = ui.selectedUid
    ? state.player.hand.find((c) => c.uid === ui.selectedUid)
    : null;
  let preview = '';
  if (selected && state.phase === 'play' && !state.busy) {
    const p = previewPlay(state, 'player', selected, rowIndex);
    const tags = p.tags.length ? ` · ${p.tags.join(' · ')}` : '';
    preview = `<div class="row-preview${p.chain ? ' row-preview-chain' : ''}">Strike ${p.totalDamage}${tags}</div>`;
  }
  const planted = (side) => row[side].map((card) => {
    const pop = !ui.instant && !seenRowUids.has(card.uid);
    seenRowUids.add(card.uid);
    return cardHtml(card, { small: true, pop });
  }).join('') || `<div class="row-empty">empty bed</div>`;
  return `<section class="garden-row${selected ? ' garden-row-target' : ''}" data-row="${rowIndex}"
      title="Plant the selected card in the ${ROW_NAMES[rowIndex]}">
    <div class="row-side row-side-warden">${planted('warden')}</div>
    <div class="row-badge">
      <span class="row-power row-power-warden" title="Warden planted power">${rowPower(state, rowIndex, 'warden')}</span>
      <span class="row-name">${ROW_NAMES[rowIndex]}</span>
      <span class="row-power row-power-player" title="Your planted power">${rowPower(state, rowIndex, 'player')}</span>
    </div>
    ${preview}
    <div class="row-side row-side-player">${planted('player')}</div>
  </section>`;
}

/** Right rail: telegraphed intent, suit legend, log, and the big buttons. */
function railHtml(state, ui) {
  const intent = intentCard(state);
  const intentBlock = intent
    ? `<div class="intent-row">
         <div class="intent-card-wrap">${cardHtml(intent, { small: true })}</div>
         <div>
           <p class="intent-text">${describeIntent(state, ROW_NAMES)}</p>
           <p class="intent-hint">Counter it: a suit that beats ${SUITS[intent.suit].name} strikes +2.</p>
         </div>
       </div>`
    : `<p class="intent-text">${describeIntent(state, ROW_NAMES)}</p>`;
  // Advantage cycle in order: Sun beats Bramble beats Bloom beats Rain.
  const legend = ['sun', 'bramble', 'bloom', 'rain'].map((id) => {
    const s = SUITS[id];
    return `<span class="legend-suit suit-chip-${id}">${suitIcon(id, 16)} ${s.name}</span>`;
  }).join('<span class="legend-arrow">›</span>');
  const logLines = state.log.slice(-3).map((l) => `<div class="log-line">${l}</div>`).join('');
  const endDisabled = state.phase !== 'play' || state.busy ? ' disabled' : '';
  return `<div class="rail-panel intent-panel">
      <h2>Warden's intent</h2>${intentBlock}
    </div>
    <div class="rail-panel legend-panel">
      <h2>Suit advantage +2</h2>
      <div class="legend-cycle">${legend}<span class="legend-arrow">›</span>${suitIcon('sun', 16)}</div>
      <p class="legend-note">Resonance +2: same suit in the row. Bloom Chain (3 powers in sequence): burst 4 + mend 3.</p>
    </div>
    <div class="rail-panel log-panel"><h2>Duel log</h2>${logLines}</div>
    <div class="rail-buttons">
      <button class="btn btn-end" data-action="end-turn"${endDisabled}>End Turn ⏎</button>
      <div class="rail-buttons-row">
        <button class="btn" data-action="help">Help (H)</button>
        <button class="btn" data-action="new-duel">New Duel</button>
        <button class="btn" data-action="mute">${ui.muted ? 'Unmute' : 'Mute'}</button>
      </div>
    </div>`;
}

/** Bottom zone: your bar plus the fanned, clickable hand. */
function playerZoneHtml(state, ui) {
  const hand = state.player.hand.map((card, i) => {
    const deal = !ui.instant && !seenHandUids.has(card.uid);
    seenHandUids.add(card.uid);
    return cardHtml(card, {
      selected: ui.selectedUid === card.uid,
      unaffordable: card.cost > state.player.seeds || state.phase !== 'play' || state.busy,
      deal,
      delay: deal ? i * 70 : 0,
      keyLabel: i < 9 ? String(i + 1) : '',
    });
  }).join('');
  const hint = state.phase === 'play' && !state.busy
    ? (ui.selectedUid
      ? 'Now click a garden row to plant it (Q / W / E), or click the card again to put it back.'
      : 'Click a card, then a row to plant it. Double-click plants in the best row.')
    : state.busy ? 'The Warden is planting…' : '';
  return `<div class="duelist-bar player-bar">
      <div class="duelist-id">
        <div class="portrait portrait-player">${suitIcon('bloom', 34)}</div>
        <div>
          <div class="duelist-name">You, the Gardener</div>
          <div class="duelist-sub">round ${state.turn} · best combo +${state.stats.bestCombo}</div>
        </div>
      </div>
      ${lifeHtml(state.player)}
      ${seedsHtml(state.player)}
      ${pileHtml(state.player)}
      <div class="turn-hint">${hint}</div>
    </div>
    <div class="player-hand">${hand || '<div class="hand-empty">No cards — end the turn to draw.</div>'}</div>`;
}

/** Title overlay over the live table: big name, legend, rules, Play. */
function titleOverlayHtml() {
  const suits = SUIT_ORDER.map((id) => {
    const s = SUITS[id];
    return `<div class="title-suit suit-chip-${id}">${suitIcon(id, 30)}<b>${s.name}</b><span>${s.verb}</span></div>`;
  }).join('');
  return `<div class="overlay overlay-title">
    <div class="overlay-panel title-panel">
      <div class="title-kicker">a grafting card duel</div>
      <h1 class="game-title">BLOOM <span class="title-amp">&amp;</span> BRAMBLE</h1>
      <p class="title-story">You are the gardener. Across three garden rows, the Bramble
      Warden guards the hedge. Plant cards to strike, graft suits for combos,
      and read its telegraphed intent to counter every blow.</p>
      <div class="title-suits">${suits}</div>
      <div class="title-rules">
        <span>♥ 36 life each</span><span>● seeds grow 3 → 8</span>
        <span>Resonance +2</span><span>Advantage +2</span><span>Bloom Chain burst</span>
      </div>
      <button class="btn btn-play" data-action="play">▶ Play the Duel</button>
      <p class="title-keys">Click card → click row · keys 1–5 select · Q/W/E plant · Space ends turn · H help</p>
    </div>
  </div>`;
}

/** Full rules overlay (H / How to Play). */
function helpOverlayHtml() {
  return `<div class="overlay overlay-help">
    <div class="overlay-panel help-panel">
      <h2>How to play Bloom &amp; Bramble</h2>
      <ul class="help-list">
        <li><b>Goal:</b> bring the Bramble Warden from 36 life to 0 before it does the same to you.</li>
        <li><b>Plant &amp; strike:</b> click a card in your hand, then a garden row. It strikes the Warden immediately for half its big power number (rounded up) plus combo bonuses, then stays planted in that row (max 3 per side; the oldest composts).</li>
        <li><b>Seeds:</b> cards cost seeds (corner pip). Seeds refill each turn and the cap grows 3 → 8, so bigger grafts open up.</li>
        <li><b>Resonance +2:</b> planting where a friendly card of the same suit already grows.</li>
        <li><b>Advantage +2:</b> your suit beats the Warden's telegraphed intent suit — Sun › Bramble › Bloom › Rain › Sun.</li>
        <li><b>Bloom Chain:</b> three planted cards in one row with powers in sequence (3-4-5) burst for 4 more damage and mend 3 life.</li>
        <li><b>Suits:</b> Bloom mends, Bramble thorns bite, Rain draws and refunds, Sun banks dawn seeds.</li>
        <li><b>Intent:</b> the Warden's next card is shown face-up in the rail. Counter it, out-heal it, or race it.</li>
        <li><b>Keys:</b> 1–5 select card, Q/W/E plant in a row, Space/Enter end turn, H help, R new duel after the end.</li>
      </ul>
      <button class="btn btn-play" data-action="close-help">Back to the garden</button>
    </div>
  </div>`;
}

/** Victory / defeat overlay with duel stats and Play Again. */
function endOverlayHtml(state) {
  const won = state.phase === 'won';
  return `<div class="overlay ${won ? 'overlay-won' : 'overlay-lost'}">
    <div class="overlay-panel end-panel">
      <div class="end-icon">${suitIcon(won ? 'bloom' : 'bramble', 64)}</div>
      <h1 class="end-title">${won ? 'THE GARDEN BLOOMS!' : 'THE HEDGE PREVAILS'}</h1>
      <p class="end-story">${won
        ? 'The Bramble Warden wilts into compost. Every row is yours, gardener.'
        : 'Brambles creep over the path and the Warden keeps its garden… this time.'}</p>
      <div class="end-stats">
        <span>Your life <b>${state.player.life}</b></span>
        <span>Warden life <b>${state.warden.life}</b></span>
        <span>Rounds <b>${state.turn}</b></span>
        <span>Cards planted <b>${state.stats.cardsPlayed}</b></span>
        <span>Best combo <b>+${state.stats.bestCombo}</b></span>
        <span>Damage dealt <b>${state.stats.damageDealt}</b></span>
      </div>
      <button class="btn btn-play" data-action="new-duel">↻ Play Again (R)</button>
    </div>
  </div>`;
}

/** Render the full table into the app root. */
export function renderGame(root, state, ui) {
  const rows = state.rows.map((_, i) => rowHtml(state, ui, i)).join('');
  let overlay = '';
  if (ui.showHelp) overlay = helpOverlayHtml();
  else if (state.phase === 'title') overlay = titleOverlayHtml();
  else if (state.phase === 'won' || state.phase === 'lost') overlay = endOverlayHtml(state);
  root.innerHTML = `
    <header>${wardenBarHtml(state)}</header>
    <div class="middle">
      <main class="rows">${rows}</main>
      <aside class="rail">${railHtml(state, ui)}</aside>
    </div>
    <section class="player-zone">${playerZoneHtml(state, ui)}</section>
    ${overlay}`;
}
