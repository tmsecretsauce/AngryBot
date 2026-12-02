// The dealer killed, with a revolver, a katana or a banana, and the next one dropped in through the ceiling. Each recipe
// plays into `out` at `t` and returns how long it lasts. The bang of a shot rings on through the slow motion after it.

import { crack } from './brawl.js';
import { chairCreak, glassClink, knock, thud, woodClatter } from './foley.js';
import { envelope, filter, noise, noiseSource, tone, vary, wobble } from './kit.js';
import { quieter } from './scatter.js';
import { whimper, whinny, winded, yelp } from './voice.js';

// The dealer, seeing what is coming.
export function dealerPanic(out, t) {
  yelp(out, t);
  whimper(out, t + 0.16);
  whimper(out, t + 0.55);
  return 1.1;
}

// ---------------------------------------------------------------- the gun

export function gunOut(out, t) {
  noise(out, t, { freq: 1500, to: 4200, q: 1.2, peak: 0.6, attack: 0.07, decay: 0.12 });
  steel(out, t + 0.16, 0.5);
  return 0.4;
}

// The hammer drawn back: its two clicks, and the drum coming round between them.
export function gunCock(out, t) {
  steel(out, t, 0.7);
  for (let i = 0; i < 4; i++) noise(out, t + 0.03 + i * 0.018, { type: 'highpass', freq: 3500, peak: 0.25, decay: 0.008 });
  steel(out, t + 0.12, 1);
  knock(quieter(out, 0.5), t + 0.12, 0.8);
  return 0.35;
}

// The crack, the boom under it, the room throwing it back, ears ringing, and the bullet crawling through the air.
export function gunshot(out, t) {
  noise(out, t, { type: 'highpass', freq: 2500, peak: 1, attack: 0.001, decay: 0.05 });
  noise(out, t, { type: 'lowpass', freq: 6000, to: 180, peak: 1, attack: 0.001, decay: 0.55 });
  tone(out, t, { freq: 130, to: 27, peak: 1, attack: 0.002, decay: 1 });
  noise(out, t + 0.09, { freq: 900, to: 160, q: 0.6, peak: 0.45, attack: 0.02, decay: 1.5 });
  tone(out, t + 0.05, { freq: 5200, peak: 0.05, attack: 0.1, decay: 1.6 });
  for (let i = 0; i < 4; i++) glassClink(out, t + 0.08 + Math.random() * 0.4, 0.2);
  approach(out, t + 0.15, 1);
  return 1.8;
}

export function bulletHit(out, t) {
  wet(out, t, 0.8);
  knock(out, t, 1);
  splatter(out, t + 0.12, 9);
  return 0.8;
}

export function blowSmoke(out, t) {
  noise(out, t, { freq: 1500, to: 900, q: 0.9, peak: 0.6, attack: 0.07, decay: 0.32 });
  return 0.4;
}

// ---------------------------------------------------------------- the katana

// A thumb easing the guard off the scabbard.
export function katanaGrip(out, t) {
  noise(out, t, { freq: 700, to: 1100, q: 2, peak: 0.35, attack: 0.05, decay: 0.12 });
  steel(out, t + 0.18, 0.6);
  ring(out, t + 0.18, 0.15, 0.5);
  return 0.7;
}

// Out, through and past in one go, and then nothing but the blade still ringing.
export function slash(out, t) {
  noise(out, t, { freq: 900, to: 6500, q: 0.8, peak: 1, attack: 0.05, decay: 0.16 });
  noise(out, t + 0.04, { type: 'highpass', freq: 5000, peak: 0.5, attack: 0.01, decay: 0.12 });
  tone(out, t + 0.05, { freq: 95, to: 40, peak: 0.7, decay: 0.3 });
  ring(out, t + 0.06, 0.6, 1.6);
  return 1.7;
}

export function sheathe(out, t) {
  const context = out.context;
  const seconds = 0.9;
  const grain = new GainNode(context, { gain: 0.7 });
  wobble(context, grain.gain, t, t + seconds, 31, 0.2);
  grain.connect(out);
  noise(grain, t, { freq: 2600, to: 5200, q: 2.5, peak: 0.6, attack: 0.5, decay: seconds - 0.5 });
  ring(out, t, 0.08, seconds);
  return seconds;
}

// The guard meeting the scabbard: small, dry, and the only sound in the room.
export function sheatheClick(out, t) {
  steel(out, t, 1);
  knock(out, t, 1);
  tone(out, t, { freq: 1150, peak: 0.5, decay: 0.05 });
  return 0.2;
}

// What is left of the neck, pumping.
export function spurt(out, t) {
  wet(out, t, 0.7);
  for (let i = 0; i < 4; i++) {
    const strength = 0.8 - 0.17 * i;
    noise(out, t + 0.2 + 0.5 * i, { freq: 1400, to: 500, q: 0.8, peak: 0.5 * strength, attack: 0.09, decay: 0.28 });
    splatter(quieter(out, strength), t + 0.45 + 0.5 * i, 5);
  }
  return 2.4;
}

// ---------------------------------------------------------------- the banana

// It catches light in the hoof, and then gathers itself for a second and a half.
export function bananaCharge(out, t) {
  const context = out.context;
  const seconds = 1.45;
  noise(out, t, { type: 'lowpass', freq: 300, to: 1200, peak: 0.8, attack: 0.05, decay: 0.35 });
  const whine = new OscillatorNode(context, { type: 'sawtooth', frequency: 55 });
  whine.frequency.exponentialRampToValueAtTime(440, t + seconds);
  wobble(context, whine.frequency, t, t + seconds, 24, 9);
  whine.connect(filter(context, 'lowpass', 1300, 3)).connect(envelope(context, t, 0.55, seconds - 0.1, 0.1)).connect(out);
  whine.start(t);
  whine.stop(t + seconds);
  for (let i = 0; i < 16; i++) noise(out, t + 0.1 + Math.random() * 1.2, { freq: 2500, q: 1, peak: 0.3 * vary(0.5), decay: 0.015 });
  return seconds;
}

// Faster than sound the moment it leaves the hoof: two cracks on top of each other and the air falling in behind it.
export function sonicBoom(out, t) {
  for (const at of [t, t + 0.035]) noise(out, at, { type: 'highpass', freq: 1800, peak: 1, attack: 0.001, decay: 0.06 });
  tone(out, t, { freq: 100, to: 24, peak: 1, attack: 0.002, decay: 1.2 });
  noise(out, t + 0.02, { type: 'lowpass', freq: 4000, to: 120, peak: 1, attack: 0.004, decay: 0.8 });
  for (let i = 0; i < 6; i++) glassClink(out, t + 0.05 + Math.random() * 0.5, 0.25);
  approach(out, t + 0.15, 1.2);
  return 1.6;
}

export function pierce(out, t) {
  wet(out, t, 1);
  crack(out, t + 0.01);
  wet(out, t + 0.05, 0.7);
  tone(out, t, { freq: 90, to: 32, peak: 0.9, attack: 0.002, decay: 0.45 });
  splatter(out, t + 0.15, 14);
  winded(out, t + 0.12, 1);
  return 1;
}

// Half of it through the panelling, and the other half still wagging.
export function bananaInWall(out, t) {
  const context = out.context;
  tone(out, t, { freq: 95, to: 38, peak: 1, attack: 0.002, decay: 0.4 });
  crack(out, t);
  woodClatter(out, t + 0.01, 1);
  const wag = new OscillatorNode(context, { type: 'triangle', frequency: 150 });
  wobble(context, wag.frequency, t, t + 0.8, 19, 34);
  wag.connect(envelope(context, t + 0.03, 0.6, 0.01, 0.7)).connect(out);
  wag.start(t);
  wag.stop(t + 0.8);
  for (let i = 0; i < 4; i++) woodClatter(quieter(out, 0.3), t + 0.25 + Math.random() * 0.4, 0.4);
  return 0.9;
}

// ---------------------------------------------------------------- the next dealer

// Hinges that have not been used since the last one.
export function trapdoorCreak(out, t) {
  const context = out.context;
  const seconds = 0.55;
  const hinge = new OscillatorNode(context, { type: 'sawtooth', frequency: 170 });
  hinge.frequency.linearRampToValueAtTime(310, t + seconds);
  wobble(context, hinge.frequency, t, t + seconds, 23, 40);
  hinge.connect(filter(context, 'bandpass', 1300, 5)).connect(envelope(context, t, 1, seconds - 0.12, 0.12)).connect(out);
  hinge.start(t);
  hinge.stop(t + seconds);
  return seconds;
}

// The bolt, and both leaves swinging down as far as they go and back.
export function trapdoorOpen(out, t) {
  steel(out, t, 1);
  noise(out, t + 0.02, { freq: 400, to: 1300, q: 0.6, peak: 0.5, attack: 0.1, decay: 0.25 });
  for (const [after, strength] of [[0.2, 1], [0.24, 0.8], [0.55, 0.35], [0.85, 0.2]]) woodClatter(out, t + after, strength);
  return 1.1;
}

export function fallIn(out, t) {
  whinny(out, t, 0.6);
  noise(out, t, { freq: 350, to: 1500, q: 0.7, peak: 0.6, attack: 0.5, decay: 0.15 });
  return 0.7;
}

// A horse in a suit arriving in a chair from four metres up.
export function landIn(out, t) {
  thud(out, t);
  tone(out, t, { freq: 80, to: 28, peak: 0.8, attack: 0.002, decay: 0.6 });
  woodClatter(out, t + 0.02, 1);
  winded(out, t + 0.03, 1);
  for (const after of [0.15, 0.35, 0.55]) chairCreak(out, t + after, 1.2 - after);
  for (let i = 0; i < 5; i++) glassClink(out, t + 0.05 + Math.random() * 0.4, 0.4);
  return 0.9;
}

export function trapdoorShut(out, t) {
  woodClatter(out, t, 0.9);
  woodClatter(out, t + 0.05, 0.6);
  steel(out, t + 0.12, 0.7);
  return 0.4;
}

export function poof(out, t) {
  noise(out, t, { type: 'lowpass', freq: 1600, to: 250, peak: 1, attack: 0.015, decay: 0.5 });
  tone(out, t, { freq: 240, to: 80, peak: 0.5, attack: 0.01, decay: 0.2 });
  return 0.6;
}

// ---------------------------------------------------------------- what they are made of

// Something dead fast coming on in slow motion: the air in front of it building for `seconds`.
function approach(out, t, seconds) {
  const context = out.context;
  const source = noiseSource(context);
  const air = filter(context, 'bandpass', 140, 1.4);
  air.frequency.setValueAtTime(140, t);
  air.frequency.exponentialRampToValueAtTime(700, t + seconds);
  source.connect(air).connect(envelope(context, t, 0.7, seconds, 0.12)).connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds + 0.12);
}

function steel(out, t, strength) {
  noise(out, t, { type: 'highpass', freq: 3000, peak: 0.8 * strength, attack: 0.001, decay: 0.015 });
  for (const freq of [1900, 2750, 4300]) tone(out, t, { freq: freq * vary(0.03), peak: 0.25 * strength, attack: 0.001, decay: 0.05 });
}

// A long blade left to sing: partials a little out with each other, so that it shimmers.
function ring(out, t, strength, seconds) {
  for (const [freq, share] of [[2350, 1], [2362, 0.8], [3890, 0.6], [3904, 0.5], [6100, 0.35]]) {
    tone(out, t, { freq, peak: 0.3 * share * strength, attack: 0.004, decay: seconds * (0.6 + 0.4 * share) });
  }
}

function wet(out, t, strength) {
  noise(out, t, { type: 'lowpass', freq: 1400, to: 260, peak: strength, attack: 0.002, decay: 0.16 });
  noise(out, t + 0.02, { freq: 750, to: 300, q: 2.5, peak: 0.8 * strength, attack: 0.015, decay: 0.14 });
  tone(out, t, { freq: 190, to: 55, peak: 0.7 * strength, attack: 0.002, decay: 0.14 });
}

// `count` drops coming down on wood.
function splatter(out, t, count) {
  for (let i = 0; i < count; i++) {
    noise(out, t + Math.random() * 0.5, { freq: 1300 * vary(0.4), to: 500, q: 2, peak: 0.3 * vary(0.5), decay: 0.03 });
  }
}
