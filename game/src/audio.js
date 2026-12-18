// audio.js — generated WebAudio sounds, no audio assets. Each suit has its
// own pitch family (Bloom bright, Bramble low, Rain soft, Sun warm), combos
// ring a little chord, and the win/lose stingers close the duel.

let audioContext = null;
let muted = false;

const SUIT_NOTES = {
  bloom: [659.25, 783.99, 987.77], // E5 G5 B5
  bramble: [196.0, 233.08, 293.66], // G3 Bb3 D4
  rain: [523.25, 587.33, 739.99], // C5 D5 F#5
  sun: [440.0, 554.37, 659.25], // A4 C#5 E5
};

/** Lazily create the context on first user gesture (autoplay policy). */
function ensureContext() {
  if (!audioContext) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** One soft plucked note with a quick decay envelope. */
function pluck(frequency, delaySeconds = 0, duration = 0.35, volume = 0.12, type = 'triangle') {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delaySeconds;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/** A card lands: suit arpeggio, bigger when the strike was big. */
export function playCardSound(suit, strike) {
  const notes = SUIT_NOTES[suit] || SUIT_NOTES.bloom;
  pluck(notes[0], 0, 0.3, 0.1);
  pluck(notes[1], 0.06, 0.35, 0.1);
  if (strike >= 7) pluck(notes[2], 0.12, 0.5, 0.13);
}

/** Low thud when a duelist takes a heavy hit. */
export function playDamageSound(amount) {
  if (amount >= 6) pluck(98, 0, 0.4, 0.16, 'sine');
}

/** Sparkle chord for Resonance / Advantage / Bloom Chain. */
export function playComboSound(chain) {
  const base = chain ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
  base.forEach((f, i) => pluck(f, i * 0.07, 0.55, 0.11, 'sine'));
}

/** Gentle mend chime. */
export function playHealSound() {
  pluck(783.99, 0, 0.4, 0.08, 'sine');
  pluck(1174.66, 0.09, 0.5, 0.08, 'sine');
}

/** Paper-ish draw tick. */
export function playDrawSound() {
  pluck(1244.5, 0, 0.12, 0.05, 'sine');
}

/** Victory fanfare — rising garden major. */
export function playVictorySound() {
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
    pluck(f, i * 0.13, 0.8, 0.13, 'triangle'));
}

/** Defeat — descending into the hedge. */
export function playDefeatSound() {
  [392.0, 329.63, 261.63, 196.0].forEach((f, i) =>
    pluck(f, i * 0.18, 0.8, 0.12, 'triangle'));
}

/** UI click. */
export function playClickSound() {
  pluck(880, 0, 0.1, 0.05, 'sine');
}
