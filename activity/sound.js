// Everything the room sounds like, made live with the Web Audio API. It listens for cues and answers them;
// nothing else in the game knows it is here. Audio starts on the first tap or key, as browsers insist.

import { GESTURE_SECONDS } from './tuning.js';
import { settings } from './settings.js';
import { onCue } from './scene/cues.js';
import { FLIP_HEAVE, OUTBURSTS, TANTRUM_SLAMS } from './scene/gestures.js';
import { SNORT_AT } from './scene/gestures/ketamine.js';
import * as brawl from './sound/brawl.js';
import * as execution from './sound/execution.js';
import * as foley from './sound/foley.js';
import * as music from './sound/music.js';
import * as scatter from './sound/scatter.js';
import * as voice from './sound/voice.js';
import { startRoom } from './sound/room.js';

// The mix. `level` is how loud each sound plays; `most` is how many of it may ring at once.
const MIX = {
  room: { level: 0.02 },
  cardOut: { level: 0.25, most: 3 },
  cardLand: { level: 0.28, most: 4 },
  cardFlip: { level: 0.3, most: 2 },
  cardsSwept: { level: 0.3, most: 1 },
  deckTap: { level: 0.2, most: 2 },
  bananaLand: { level: 0.22, most: 6 },
  bananasFly: { level: 0.35, most: 2 },
  knock: { level: 0.25, most: 6 },
  slam: { level: 0.75, most: 3 },
  scatter: { level: 0.5, most: 1 },
  woodClatter: { level: 0.3, most: 4 },
  chairScrape: { level: 0.5, most: 3 },
  chairFall: { level: 0.5, most: 2 },
  chairCreak: { level: 0.2, most: 3 },
  step: { level: 0.3, most: 6 },
  thud: { level: 0.5, most: 2 },
  headDown: { level: 0.3, most: 3 },
  lowThud: { level: 0.45, most: 3 },
  clap: { level: 0.3, most: 12 },
  feltBrush: { level: 0.22, most: 4 },
  pat: { level: 0.25, most: 3 },
  rasp: { level: 0.08, most: 3 },
  glassClink: { level: 0.25, most: 3 },
  sip: { level: 0.2, most: 2 },
  gulp: { level: 0.2, most: 3 },
  gag: { level: 0.35, most: 2 },
  slap: { level: 0.3, most: 2 },
  neckCrack: { level: 0.25, most: 2 },
  yawn: { level: 0.25, most: 2 },
  snort: { level: 0.45, most: 4 },
  sniff: { level: 0.2, most: 4 },
  bumpSnort: { level: 0.45, most: 3 },
  gasp: { level: 0.3, most: 3 },
  whinny: { level: 0.5, most: 2 },
  ha: { level: 0.6, most: 8 },
  nicker: { level: 0.5, most: 3 },
  groan: { level: 0.4, most: 3 },
  scream: { level: 0.35, most: 2 },
  bellow: { level: 0.3, most: 3 },
  huff: { level: 0.4, most: 2 },
  whimper: { level: 0.25, most: 2 },
  yelp: { level: 0.25, most: 3 },
  push: { level: 0.53, most: 1 },
  win: { level: 0.6, most: 2 },
  bigWin: { level: 0.5, most: 2 },
  blackjack: { level: 0.6, most: 1 },
  loss: { level: 0.32, most: 2 },
  bigLoss: { level: 0.55, most: 1 },
  broke: { level: 0.45, most: 1 },
  press: { level: 0.12, most: 2 },
  refuse: { level: 0.25, most: 1 },
  timberStrain: { level: 0.55, most: 1 },
  tableFlip: { level: 0.5, most: 1 },
  tableCrash: { level: 1.2, most: 1 },
  tableSet: { level: 0.55, most: 1 },
  blow: { level: 0.7, most: 3 },
  charge: { level: 0.4, most: 4 },
  hoofClap: { level: 0.3, most: 4 },
  squeal: { level: 0.75, most: 2 },
  strain: { level: 0.9, most: 1 },
  effort: { level: 0.9, most: 2 },
  winded: { level: 0.9, most: 2 },
  cutOffWhinny: { level: 0.5, most: 1 },
  startle: { level: 0.5, most: 2 },
  dealerPanic: { level: 1.3, most: 1 },
  gunOut: { level: 0.4, most: 1 },
  gunCock: { level: 0.5, most: 1 },
  gunshot: { level: 1.1, most: 1 },
  bulletHit: { level: 0.8, most: 1 },
  blowSmoke: { level: 0.8, most: 1 },
  katanaGrip: { level: 0.4, most: 1 },
  slash: { level: 0.7, most: 1 },
  sheathe: { level: 1.1, most: 1 },
  sheatheClick: { level: 0.6, most: 1 },
  spurt: { level: 0.8, most: 1 },
  bananaCharge: { level: 0.45, most: 1 },
  sonicBoom: { level: 1.1, most: 1 },
  pierce: { level: 0.9, most: 1 },
  bananaInWall: { level: 0.8, most: 1 },
  trapdoorCreak: { level: 1.2, most: 1 },
  trapdoorOpen: { level: 0.6, most: 1 },
  fallIn: { level: 0.55, most: 1 },
  landIn: { level: 0.8, most: 1 },
  trapdoorShut: { level: 0.45, most: 1 },
  poof: { level: 0.35, most: 2 },
};

const SOUNDS = { ...brawl, ...execution, ...foley, ...music, ...scatter, ...voice };

// What each gesture sounds like: [when, from 0 to 1 through the gesture, sound, its detail].
// The table being hit in a fury is the `slam` cue's, and `deal` and `flip` are the cards' own cues.
const GESTURE_SOUNDS = {
  tap: [[0.35, 'knock', 0.8], [0.75, 'knock', 0.9]],
  knock: [[0.5, 'knock', 1.1]],
  wave: [[0.3, 'feltBrush', 0.6]],
  push: [[0.35, 'feltBrush', 1]],
  spread: [[0.3, 'feltBrush', 0.8], [0.4, 'feltBrush', 0.8]],
  nudge: [[0.45, 'pat', 0.5], [0.5, 'snort', 0.3], [0.6, 'pat', 0.4]],
  pump: [[0.2, 'snort', 0.8]],
  dance: [...beats(12, 'chairCreak', 0, 0.8), [0.05, 'nicker']],
  touchdown: [[0.08, 'whinny', 1.1], [0.32, 'step', 1.5], [0.52, 'step', 1.5], [0.55, 'pat', 0.4]],
  shrug: [[0.3, 'snort', 0.5]],
  facepalm: [[0.22, 'pat', 1], [0.35, 'snort', 0.6]],
  thunk: [[0.18, 'headDown', 1], [0.4, 'headDown', 0.35]],
  despair: [[0.05, 'groan'], [0.62, 'lowThud']],
  applaud: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((k) => [k, 'clap', 1]),
  slowClap: [0.45, 0.65, 0.85].map((k) => [k, 'clap', 1]),
  laugh: [...beats(8, 'ha', 0.5), [0.5, 'knock', 1], [0.65, 'knock', 0.9]],
  gasp: [[0.05, 'gasp'], [0.2, 'pat', 0.4]],
  hatTip: [[0.2, 'nicker']],
  greet: [[0.15, 'nicker']],
  slurp: [
    [0.2, 'glassClink', 0.6], [0.21, 'sip', 0.28 * GESTURE_SECONDS.slurp],
    [0.32, 'gulp'], [0.39, 'gulp'], [0.46, 'gulp'], [0.58, 'glassClink', 1], [0.61, 'gag'],
  ],
  sweep: [[0.15, 'feltBrush', 1], [0.6, 'feltBrush', 0.8]],
  clear: [[0.3, 'feltBrush', 0.6]],
  shuffle: [0.35, 0.5, 0.65].map((k) => [k, 'deckTap', 1]),
  drum: steps(0.25, 0.85, 0.05).map((k, i) => [k, 'knock', i % 2 ? 0.35 : 0.45]),
  scratch: steps(0.2, 0.75, 0.07).map((k) => [k, 'rasp', 1]),
  stretch: [[0.15, 'chairCreak', 1], [0.85, 'chairCreak', 0.7]],
  sniff: beats(5, 'sniff', 0.5).filter(([k]) => k > 0.2),
  checkCards: [[0.74, 'pat', 0.5]],
  yawn: [[0.05, 'yawn'], [0.5, 'pat', 0.4], [0.58, 'pat', 0.4]],
  crackNeck: [[0.3, 'neckCrack'], [0.62, 'neckCrack']],
  hatShake: [[0.78, 'pat', 0.5]],
  swatFly: [[0.55, 'slap']],
  countBananas: [0.29, 0.38, 0.47, 0.56, 0.65].map((k) => [k, 'pat', 0.45]),
  bump: [[SNORT_AT - 0.1, 'bumpSnort'], [0.5, 'gasp'], [0.66, 'snort', 0.8], [0.76, 'snort', 0.4]],
  nodOff: [[0.63, 'snort', 1], [0.63, 'chairCreak', 1]],
  hoofSlam: [[0.05, 'snort', 1], [OUTBURSTS.hoofSlam[0].at + 0.02, 'bellow'], [0.8, 'huff']],
  headSlam: [
    [0.03, 'groan'], [0.2, 'scream'],
    ...OUTBURSTS.headSlam.map(({ at, strength }) => [at, 'headDown', strength]),
    [0.74, 'whimper'], [0.93, 'huff'],
  ],
  tantrum: tantrum(TANTRUM_SLAMS),
  cower: cower(TANTRUM_SLAMS),
  flipTable: flipTable(FLIP_HEAVE),
  pummel: [[0, 'squeal']],
  beaten: [[0.02, 'cutOffWhinny']],
  recoil: [[0.03, 'startle'], [0.1, 'chairScrape', 0.2]],
  wince: [[0.1, 'sniff', 0.4]],
  dropIn: [[0.62, 'snort', 0.6], [0.85, 'huff']],
  dustOff: [[0.2, 'hoofClap', 1], [0.28, 'hoofClap', 0.85], [0.36, 'hoofClap', 0.9], [0.46, 'hoofClap', 0.6], [0.7, 'huff']],
};

// A snort and a fighting squeal, then grunts and the timber groaning up to the moment the table leaves the hooves.
function flipTable(heave) {
  const before = (seconds) => heave - seconds / GESTURE_SECONDS.flipTable;
  return [[0, 'snort', 1], [0.04, 'squeal'], [before(0.32), 'strain'], [before(0.42), 'timberStrain']];
}

// Screaming into the first blows, a roar after the second, then a second of thrashing in a banging chair, and a huff.
function tantrum([, second, last]) {
  return [
    [0, 'scream'], [second + 0.03, 'bellow'], [(second + last) / 2, 'snort', 1],
    [last + 0.04, 'scream'],
    ...[0.06, 0.14, 0.2, 0.28].map((after, i) => [last + after, 'woodClatter', 0.9 - 0.15 * i]),
    [last + 0.1, 'chairCreak', 1], [last + 0.24, 'chairCreak', 0.8], [last + 0.18, 'snort', 1], [last + 0.3, 'snort', 0.8],
    [0.93, 'huff'],
  ];
}

// The dealer: a whimper, a yelp at every blow, and a shaky nicker once it is over.
function cower(slams) {
  return [[0.02, 'whimper'], ...slams.map((at) => [at + 0.02, 'yelp']), [slams[2] + 0.12, 'whimper'], [0.88, 'nicker']];
}

// Evenly spaced moments from `first` to `last`.
function steps(first, last, gap) {
  return Array.from({ length: Math.round((last - first) / gap) + 1 }, (_, i) => first + i * gap);
}

// `count` evenly spaced hits through a gesture, offset by `phase` of a beat, loudest in the middle.
function beats(count, sound, phase, loud = 1) {
  return Array.from({ length: count }, (_, i) => {
    const k = (i + phase) / count;
    return [k, sound, loud * (0.35 + 0.65 * Math.sin(Math.PI * k))];
  }).filter(([k]) => k > 0);
}

// The sounds a cue starts: [seconds from now, sound, detail].
function soundsFor(name, detail) {
  if (name === 'act') {
    return (GESTURE_SOUNDS[detail] ?? []).map(([k, sound, extra]) => [k * GESTURE_SECONDS[detail], sound, extra]);
  }
  // A blow is the hoof landing, the attacker's grunt behind it and the breath knocked out of the dealer.
  if (name === 'blow') return [[0, 'blow', detail], [0, 'effort', detail], [0.04, 'winded', detail]];
  return SOUNDS[name] ? [[0, name, detail]] : [];
}

// A charge and a stroll send the same `step`; only how close together the footfalls come tells them apart.
// A stroll lands one about every 0.35 s.
const CHARGE_GAP = 0.2;

// Returns `pace(name, at)`, which hears a `step` at `at` seconds as a charge when it follows close on the last.
function footfalls() {
  let last = -Infinity;
  return (name, at) => {
    if (name !== 'step') return name;
    const gap = at - last;
    last = at;
    return gap < CHARGE_GAP ? 'charge' : 'step';
  };
}

// Everything plays through here: the master level (which is also the mute) into a compressor that only wakes for a
// pile-up, then a ceiling that leaves anything under 0.7 alone and bends the rest under full scale.
// Chrome's compressor adds its own makeup gain, +2.3 dB at these settings; the master level takes it back out.
const MASTER_LEVEL = 0.6;

function createMaster(context) {
  const master = new GainNode(context, { gain: MASTER_LEVEL });
  const squeeze = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 20, attack: 0.002, release: 0.2 });
  const ceiling = new WaveShaperNode(context, { curve: softCeiling() });
  master.connect(squeeze).connect(ceiling).connect(context.destination);
  return master;
}

function softCeiling() {
  return Float32Array.from({ length: 1025 }, (_, i) => {
    const x = i / 512 - 1;
    const over = Math.max(0, Math.abs(x) - 0.7);
    return Math.sign(x) * (Math.min(Math.abs(x), 0.7) + 0.28 * Math.tanh(over / 0.28));
  });
}

// Plays one sound into `master` at `t`, at its level in the mix. Returns how long it rings.
function playInto(master, t, sound, detail) {
  const voice = new GainNode(master.context, { gain: MIX[sound].level });
  voice.connect(master);
  const seconds = SOUNDS[sound](voice, t, detail);
  return { voice, seconds };
}

// Renders cues, each [name, detail, seconds in], into a buffer, through the same master as the room. They start
// RENDER_LEAD seconds in, because a fresh compressor holds everything down for its first moments.
export const RENDER_LEAD = 0.3;

export async function render(cues, seconds = 3) {
  const context = new OfflineAudioContext(1, Math.ceil(44100 * (RENDER_LEAD + seconds)), 44100);
  const master = createMaster(context);
  const pace = footfalls();
  for (const [name, detail, at = 0] of cues) {
    for (const [delay, sound, extra] of soundsFor(pace(name, at), detail)) playInto(master, RENDER_LEAD + at + delay, sound, extra);
  }
  return context.startRendering();
}

// ---------------------------------------------------------------- the live room

let context = null;
let master = null;
const ringing = {};
const pace = footfalls();

function unlock() {
  if (!context) {
    context = new AudioContext();
    master = createMaster(context);
    hearMute();
    const room = new GainNode(context, { gain: MIX.room.level });
    room.connect(master);
    startRoom(room);
  }
  if (context.state !== 'running') context.resume();
}

function hearMute() {
  master?.gain.setTargetAtTime(settings.muted ? 0 : MASTER_LEVEL, master.context.currentTime, 0.01);
}

function play(sound, detail) {
  if (settings.muted || (ringing[sound] ?? 0) >= MIX[sound].most) return;
  ringing[sound] = (ringing[sound] ?? 0) + 1;
  const { voice, seconds } = playInto(master, context.currentTime, sound, detail);
  setTimeout(() => {
    voice.disconnect();
    ringing[sound]--;
  }, (seconds + 0.1) * 1000);
}

onCue((name, detail) => {
  hearMute();
  if (!context) return;
  for (const [delay, sound, extra] of soundsFor(pace(name, context.currentTime), detail)) {
    setTimeout(() => play(sound, extra), delay * 1000);
  }
});

addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
// The mute button changes the setting on click; this hears it straight after, even with nothing else playing.
addEventListener('click', hearMute);
addEventListener('keyup', hearMute);
