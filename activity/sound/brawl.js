// The fight: the table heaved over and thrown against the back wall, hooves on the dealer, and the table set back
// on its feet. Each recipe plays into `out` at `t` and returns how long it lasts.

import { cardLand, glassClink, knock, woodClatter } from './foley.js';
import { filter, envelope, noise, tone, vary, wobble } from './kit.js';
import { flutter, quieter, shatter } from './scatter.js';

// Old timber taking the weight of a horse heaving on one edge: a low, stuttering groan that swells.
export function timberStrain(out, t) {
  const context = out.context;
  const seconds = 0.45;
  const creak = new OscillatorNode(context, { type: 'sawtooth', frequency: 60 * vary(0.15) });
  wobble(context, creak.frequency, t, t + seconds, 17, 12);
  creak.connect(filter(context, 'bandpass', 480 * vary(0.15), 5)).connect(envelope(context, t, 1, 0.25, seconds - 0.25)).connect(out);
  creak.start(t);
  creak.stop(t + seconds);
  return seconds;
}

// The table leaving the hooves: its feet knock off the boards, the top swings through the air, and everything on
// it slides and goes: the card shoe, a pint, and a shower of loose cards.
export function tableFlip(out, t) {
  woodClatter(out, t, 0.7);
  woodClatter(out, t + 0.06, 0.4);
  noise(out, t, { type: 'lowpass', freq: 180, to: 700, peak: 0.8, attack: 0.08, decay: 0.35 });
  noise(out, t + 0.02, { freq: 1200, to: 600, q: 0.6, peak: 0.5, attack: 0.03, decay: 0.4 });
  knock(out, t + 0.25, 0.7);
  woodClatter(out, t + 0.6, 0.5);
  glassClink(out, t + 0.1, 0.8);
  shatter(quieter(out, 0.5), t + 0.75);
  flutter(out, t + 0.05, 1.3);
  for (let i = 0; i < 18; i++) cardLand(quieter(out, 0.5), t + 0.35 + Math.random() * 1.25);
  return 1.7;
}

// The heaviest thing in the room landing upside down against the back wall: the rim hits the wall, the top comes
// down on the boards, the rim cracks, a pint under it goes, the bottles on the shelves rattle, and it rocks to a stop.
export function tableCrash(out, t) {
  for (const [at, weight] of [[t, 0.8], [t + 0.07, 1]]) {
    tone(out, at, { freq: 62, to: 26, peak: weight, attack: 0.004, decay: 0.9 });
    noise(out, at, { type: 'lowpass', freq: 700, to: 200, peak: weight, decay: 0.45 });
    noise(out, at, { freq: 1000, q: 0.9, peak: 0.6 * weight, decay: 0.12 });
  }
  crack(out, t + 0.012);
  shatter(out, t + 0.03);
  for (const [after, strength] of [[0.07, 0.7], [0.15, 0.5], [0.22, 0.6], [0.31, 0.35], [0.45, 0.3]]) {
    woodClatter(out, t + after * vary(0.15), strength);
  }
  rattle(out, t + 0.05);
  rock(out, t + 0.5);
  return 1.4;
}

// Timber splitting: a burst of dry ticks, the crack itself, and the fibres tearing after it.
export function crack(out, t) {
  for (let i = 0; i < 7; i++) noise(out, t + i * 0.006 * vary(0.5), { type: 'highpass', freq: 1500, peak: 0.8 - 0.1 * i, decay: 0.01 });
  noise(out, t, { freq: 2600, q: 1.5, peak: 0.7, decay: 0.07 });
  noise(out, t + 0.02, { freq: 1800, to: 900, q: 2, peak: 0.35, attack: 0.01, decay: 0.2 });
}

// Everything in the room shaken by it: bottles on the shelves knocking together, a frame buzzing on the wall.
function rattle(out, t) {
  for (let i = 0; i < 6; i++) glassClink(out, t + Math.random() * 0.6, 0.25 * vary(0.4));
  const context = out.context;
  const buzz = new GainNode(context, { gain: 0.5 });
  wobble(context, buzz.gain, t, t + 0.5, 26, 0.45);
  buzz.connect(out);
  noise(buzz, t, { freq: 900, q: 3, peak: 0.6, decay: 0.5 });
}

// The upturned table rocking on its rim, each knock smaller and sooner, and the dust and bits settling.
function rock(out, t) {
  for (const [after, strength] of [[0, 0.5], [0.18, 0.35], [0.31, 0.22], [0.4, 0.12]]) woodClatter(out, t + after, strength);
  noise(out, t, { type: 'lowpass', freq: 250, peak: 0.3, attack: 0.05, decay: 0.6 });
}

// A hoof driven into a horse in a suit: the cloth, then flesh over bone, the chair jolting under the harder ones.
// The hardest is both hind hooves at once.
export function blow(out, t, strength = 0.5) {
  const hooves = strength >= 1 ? [t, t + 0.035] : [t];
  for (const at of hooves) thump(out, at, strength);
  if (strength > 0.6) woodClatter(out, t + 0.03, strength - 0.4);
  noise(out, t + 0.02, { freq: 1600, q: 0.6, peak: 0.12 + 0.1 * strength, attack: 0.02, decay: 0.12 });
  return 0.35;
}

function thump(out, t, strength) {
  const weight = 0.5 + 0.5 * strength;
  tone(out, t, { freq: (120 - 40 * strength) * vary(0.06), to: 45, peak: weight, attack: 0.003, decay: 0.12 + 0.15 * strength });
  noise(out, t, { type: 'lowpass', freq: 500 + 200 * strength, peak: 0.9 * weight, attack: 0.003, decay: 0.06 + 0.04 * strength });
  tone(out, t, { freq: 300 * vary(0.08), to: 200, peak: 0.25 * weight, decay: 0.035 });
}

// The table set down on its feet: four legs on the boards, not quite together, and the top settling on them.
export function tableSet(out, t) {
  tone(out, t, { freq: 80, to: 42, peak: 0.9, attack: 0.003, decay: 0.35 });
  noise(out, t, { type: 'lowpass', freq: 500, peak: 0.7, decay: 0.15 });
  for (const after of [0, 0.018, 0.04, 0.055]) woodClatter(out, t + after * vary(0.3), 0.55);
  woodClatter(out, t + 0.16, 0.3);
  return 0.24 + woodClatter(out, t + 0.24, 0.15);
}
