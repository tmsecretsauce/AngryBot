// The moods a horse settles into, and the pose each holds while it sits in one.
//
// `nod`, `droop` and `ears` set how it carries its head and ears. `hold`, if there is one, poses its whole body
// from the rig and the time in seconds; the horse eases into it and keeps it up until its mood changes.

import { ARMS_FLOPPED, HOOF_UNDER_CHIN, arm, arms, bendOver } from './body.js';
import { smooth } from './curves.js';

const HOOF_IN_TEETH = [0.2, 0.39, 0.29, -0.3, 1.8];
const HOOVES_BEHIND_HEAD = [0.23, 1.1, 1.62, 1.53, 0.82];
const FOLDED_UNDER = [0.42, 1.02, 1.15, -0.97, 1.05];
const FOLDED_OVER = [0.37, 1.64, 1.42, -0.39, 0.51];
const HOOVES_UP = [0.75, 1.15, -0.1, 0.15, 0.3];
const HANGING_DOWN = [-0.75, -0.3, -0.25, 0.1, -0.2];

export const MOODS = {
  idle: { nod: 0, droop: 0, ears: 0 },
  keen: { nod: 0.15, droop: 0, ears: 0.6, hold: rubHooves },
  smug: { nod: -0.15, droop: 0, ears: 0.3, hold: handsBehindHead },
  tense: { nod: 0.2, droop: 0, ears: 0.8, hold: biteHoof },
  happy: { nod: -0.2, droop: 0, ears: 0.5, hold: bopAlong },
  gutted: { nod: 0, droop: 0.2, ears: -1, hold: chinOnHoof },
  angry: { nod: 0.3, droop: 0, ears: -1, hold: armsFolded },
  asleep: { nod: 0, droop: 0, ears: -0.6, hold: headOnArms },
  outCold: { nod: -0.7, droop: 0, ears: -0.5, hold: spreadEagle },
  dazed: { nod: 0.1, droop: 0.3, ears: -0.4, hold: reel },
  terrified: { nod: -0.15, droop: 0, ears: -1, hold: hoovesUp },
  faceDown: { nod: 0, droop: 0, ears: -0.6, hold: faceDown },
  limp: { nod: 0, droop: 0, ears: -0.6, hold: limp },
};

// Its turn: leaning in over its cards, rubbing its hooves together.
function rubHooves(rig, t) {
  bendOver(rig, 0.12);
  rig.neck.rotation.x += 0.1;
  arms(rig, [0.15, 0.2, 0.3, -0.2, 0.2]);
  arm(rig, 0, [0, 0, 0, 0.06 * Math.sin(t * 9)]);
  arm(rig, 1, [0, 0, 0, -0.06 * Math.sin(t * 9)]);
}

// Stood on a hand it likes: leaning back, hooves behind its head, one leg crossed over the other.
function handsBehindHead(rig, t) {
  rig.body.rotation.x -= 0.12;
  arms(rig, HOOVES_BEHIND_HEAD);
  rig.hips[0].rotation.x -= 0.35;
  rig.hips[0].rotation.y -= 0.35;
  rig.shins[0].rotation.x -= 0.5 - 0.08 * Math.max(0, Math.sin(t * 2.2));
  rig.head.rotation.x -= 0.1;
}

// Sweating on the dealer's cards: hunched, a hoof in its teeth, a knee bouncing.
function biteHoof(rig, t) {
  bendOver(rig, 0.16);
  rig.neck.rotation.x += 0.2;
  arm(rig, 0, HOOF_IN_TEETH);
  arm(rig, 0, [0, 0.03 * Math.sin(t * 25), 0, 0, 0]);
  rig.hips[1].rotation.x -= 0.05 * Math.abs(Math.sin(t * 11));
}

// Won: leaning back, hooves spread wide over its winnings, head going to music only it can hear.
function bopAlong(rig, t) {
  rig.body.rotation.x -= 0.08;
  arms(rig, [0.08, -0.1, -0.2, 0.3, -0.1]);
  rig.neck.rotation.z += 0.12 * Math.sin(t * 4.5);
  rig.head.rotation.z += 0.1 * Math.sin(t * 4.5 - 0.6);
  rig.body.position.y += 0.012 * Math.abs(Math.sin(t * 4.5));
}

// Lost: slumped, its chin on a hoof, letting out a long sigh now and then.
function chinOnHoof(rig, t) {
  const sigh = Math.max(0, Math.sin(t * 0.7)) ** 4;
  bendOver(rig, 0.1 - 0.04 * sigh);
  rig.body.rotation.z += 0.06;
  rig.neck.rotation.x += 0.25;
  rig.head.rotation.z += 0.2;
  arm(rig, 1, HOOF_UNDER_CHIN);
}

// Furious: arms folded tight, glaring, huffing.
export function armsFolded(rig, t, amount = 1) {
  arm(rig, 0, FOLDED_UNDER, amount);
  arm(rig, 1, FOLDED_OVER, amount);
  rig.body.rotation.x += (0.05 + 0.02 * Math.sin(t * 3)) * amount;
  rig.neck.rotation.x += 0.15 * amount;
  rig.head.rotation.x -= 0.15 * amount;
}

// Gone from the table: asleep with its head down on its folded arms.
function headOnArms(rig, t) {
  rig.body.rotation.x += 0.38 + 0.015 * Math.sin(t * 1.2);
  rig.neck.rotation.x += 0.5;
  rig.head.rotation.x -= 0.3;
  rig.head.rotation.z += 0.25;
  arms(rig, [0.25, 0.9, 0.75, -0.3, 0.5]);
}

// Beaten senseless and back at work: swaying, the head drooping and jerking up again, one ear up and one flopped,
// the kippah askew, and now and then a shudder.
function reel(rig, t) {
  const nodding = (t / 4.2) % 1;
  const droop = nodding < 0.85 ? smooth(nodding / 0.85) : 1 - smooth((nodding - 0.85) / 0.15);
  const shudder = Math.max(0, Math.sin(t * 0.45)) ** 60 * Math.sin(t * 55);
  rig.body.rotation.z += 0.05 * Math.sin(t * 0.9) + 0.02 * shudder;
  rig.body.rotation.x += 0.03 * Math.sin(t * 0.6) + 0.03 * shudder;
  rig.neck.rotation.z -= 0.1 * Math.sin(t * 0.9 - 0.6);
  rig.neck.rotation.x += 0.3 * droop;
  rig.head.rotation.z += 0.18 * Math.sin(t * 0.9 - 1.2) + 0.06 * shudder;
  rig.ears[0].rotation.x -= 0.5;
  rig.ears[1].rotation.z -= 0.6;
  rig.hat.rotation.z += 0.2;
}

// Looking down the barrel of something: pressed back in its chair, hooves up, shaking all over.
function hoovesUp(rig, t) {
  const shake = Math.sin(t * 47);
  rig.body.rotation.x -= 0.14;
  rig.body.rotation.z += 0.008 * shake;
  arms(rig, HOOVES_UP);
  arm(rig, 0, [0.03 * shake, 0, 0.03 * Math.sin(t * 39)]);
  arm(rig, 1, [0.03 * Math.sin(t * 43), 0, 0.03 * shake]);
  rig.head.rotation.z += 0.02 * Math.sin(t * 51);
  rig.hips[0].rotation.x -= 0.03 * Math.abs(Math.sin(t * 21));
  rig.hips[1].rotation.x -= 0.03 * Math.abs(Math.sin(t * 19));
}

// Dead on the table, its cheek on the felt.
export function faceDown(rig, t, amount = 1) {
  bendOver(rig, 0.42 * amount);
  arms(rig, ARMS_FLOPPED, amount);
  arm(rig, 1, [0.1, 0, 0.5, 0.35], amount);
  rig.neck.rotation.x += 0.5 * amount;
  rig.neck.rotation.z -= 0.12 * amount;
  rig.head.rotation.x -= 0.3 * amount;
  rig.head.rotation.z += 0.35 * amount;
}

// Dead in its chair: sunk back in it, arms hanging, its head rolled back on the chair's top.
export function limp(rig, t, amount = 1) {
  rig.body.rotation.x -= 0.2 * amount;
  rig.body.rotation.z += 0.1 * amount;
  arms(rig, HANGING_DOWN, amount);
  rig.neck.rotation.x -= 0.55 * amount;
  rig.neck.rotation.z += 0.25 * amount;
  rig.head.rotation.x -= 0.5 * amount;
  for (const i of [0, 1]) rig.hips[i].rotation.y -= (i ? -0.25 : 0.25) * amount;
  for (const i of [0, 1]) rig.shins[i].rotation.x -= 0.25 * amount;
}

// Flat on its back, chair and all: arms flung out and legs in the air.
export function spreadEagle(rig, t, amount = 1) {
  arms(rig, [-0.2, -0.3, -1.3, 0.2, -0.3], amount);
  rig.hips[0].rotation.y -= 0.3 * amount;
  rig.hips[1].rotation.y += 0.3 * amount;
  rig.shins[0].rotation.x -= 0.4 * amount;
  rig.shins[1].rotation.x -= 0.3 * amount;
  rig.neck.rotation.y += 0.35 * amount;
  rig.head.rotation.z += 0.3 * amount;
}
