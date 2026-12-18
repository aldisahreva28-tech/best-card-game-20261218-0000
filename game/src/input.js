// input.js — mouse and keyboard wiring for Bloom & Bramble.
// Mouse: click a hand card to select it, click a garden row to plant it,
// double-click a card to plant it in its best row, buttons for the rest.
// Keyboard: 1–9 select, Q/W/E plant in a row, Space/Enter end turn,
// H help, R restart after the duel, M mute. All decisions live in main.js;
// this file only translates events into handler calls.

/**
 * Attach delegated listeners to the app root and window.
 * handlers: { onSelectCard(uid), onPlantRow(row), onAutoPlant(uid),
 *             onAction(action), onKeySelect(index), onKeyPlant(row),
 *             onEndTurn(), onToggleHelp(), onRestart(), onToggleMute() }
 */
export function attachInput(root, handlers) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (button && !button.disabled) {
      handlers.onAction(button.dataset.action);
      return;
    }
    const handCard = event.target.closest('.player-hand .card[data-uid]');
    if (handCard) {
      handlers.onSelectCard(Number(handCard.dataset.uid));
      return;
    }
    const row = event.target.closest('.garden-row[data-row]');
    if (row) handlers.onPlantRow(Number(row.dataset.row));
  });

  root.addEventListener('dblclick', (event) => {
    const handCard = event.target.closest('.player-hand .card[data-uid]');
    if (handCard) handlers.onAutoPlant(Number(handCard.dataset.uid));
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '9') {
      handlers.onKeySelect(Number(key) - 1);
    } else if (key === 'q' || key === 'w' || key === 'e') {
      handlers.onKeyPlant({ q: 0, w: 1, e: 2 }[key]);
    } else if (key === ' ' || key === 'enter') {
      event.preventDefault();
      handlers.onEndTurn();
    } else if (key === 'h' || key === 'escape') {
      handlers.onToggleHelp();
    } else if (key === 'r') {
      handlers.onRestart();
    } else if (key === 'm') {
      handlers.onToggleMute();
    }
  });
}
