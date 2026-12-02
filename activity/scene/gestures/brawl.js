// A horse that has lost too often in a row goes for the dealer: the table heaved over, the dealer beaten where it
// sits, and what the rest of the table makes of it.

import { arm, arms, crouch, side } from './body.js';
import { keys, smooth, startle, taps } from './curves.js';
import { spreadEagle } from './moods.js';

// The moments in `flipTable` when the hooves start lifting the table's near edge, and when it leaves them.
export const FLIP_LIFT = 0.3;
export const FLIP_HEAVE = 0.5;

// The moments in `pummel` when a blow lands on the dealer, and how hard each is, from 0 to 1: four punches, a
// headbutt and both hind legs, which put the dealer on the floor. `swing` is the hoof a punch comes from, 1 the
// attacker's left and -1 its right, which knocks the dealer's head to its own left or right; 0 is straight on.
export const PUMMEL_BLOWS = [
  { at: 0.13, strength: 0.4, swing: 1 },
  { at: 0.2, strength: 0.5, swing: -1 },
  { at: 0.27, strength: 0.55, swing: 1 },
  { at: 0.35, strength: 0.7, swing: -1 },
  { at: 0.5, strength: 0.8, swing: 0 },
  { at: 0.88, strength: 1, swing: 0 },
];
const PUNCHES = PUMMEL_BLOWS.slice(0, 4);
const HEADBUTT = PUMMEL_BLOWS[4].at;
const KICK = PUMMEL_BLOWS[5].at;

// Where the horse stands for each, in metres: from the table's centre to flip it, and from the dealer to beat it.
export const FLIP_STANCE = 2.3;
export const PUMMEL_STANCE = 1.75;

const HOOKED = [-0.37, -0.1, -0.02, 0.08, 1.79];
const HEAVING = [-0.67, 0.6, 0.1, -0.01, 1.8];
const RAISING = [-0.78, 1.28, 0.13, 0, 1.8];
const LET_GO = [1.32, -0.6, 0, 0.08, 1.8];
const FLUNG = [2.11, -0.4, -0.1, 0.03, 1.76];
const READY = [-0.45, 1.7, 0, 0, 0];

const GUARD = [0.07, 1.8, 0.22, -0.06, 1.6];
const COCKED = [-0.11, 2.32, -0.07, 1.57, 1.78];
const PUNCH = [-0.22, 1.35, 1.4, 0.34, 1.8];
const AT_LAPELS = [0.19, 0.55, 0.06, -0.12, 1.57];
const PULLING = [-0.32, 1.06, 0.05, -0.11, 0.07];
const HEAD_DOWN = [-0.09, 0.63, 0.24, -0.24, 1.23];
const ON_THE_FLOOR = [-0.31, 1.04, 0.08, 0, 0.81];

const SHIELDING = [0.9, -0.02, 0.61, 0.25, 1.38];
const DANGLING = [-0.99, 0.04, 0.34, 0.01, 1.66];

const CLAP = [-0.59, 0.74, 0.03, -0.26, 1.8];
const CLAP_APART = [-0.94, 1.23, 0.15, -0.04, 1.66];
const AT_BRIM = [0.91, 1.22, 1.03, 0.71, 1.16];

const COVERING = [0.89, -0.21, 1.29, 1, 1.2];
const PEERING_OVER = [0.71, 0.27, 0.51, 0.21, 1.5];

// How far forward a horse with its back to the dealer pitches to go down on its forelegs.
const DOWN_ON_FORELEGS = 1.15;

export const BRAWLING = {
  // Both hooves under the table's edge, a squat, and the whole horse heaving it up and over.
  flipTable(rig, k) {
    const bend = keys(k, [0, 0], [0.18, 1], [FLIP_LIFT, 1], [0.42, 0.45], [FLIP_HEAVE, 0], [0.62, 0], [0.8, 0.5], [1, 0]);
    const lean = keys(k, [0, 0], [0.18, 0.5], [FLIP_LIFT, 0.5], [0.42, 0.2], [FLIP_HEAVE, 0.15], [0.62, 0.3], [0.8, 0.35], [1, 0]);
    const straining = keys(k, [0.18, 0], [0.22, 1], [FLIP_LIFT, 1], [0.33, 0]);
    const tremble = Math.sin(k * 220) * straining;
    const thrown = keys(k, [FLIP_LIFT, 0], [FLIP_HEAVE, 1], [0.62, 1], [0.75, 0]);
    const ready = keys(k, [0.62, 0], [0.8, 1], [0.9, 1], [1, 0]);
    crouch(rig, bend, lean);
    rig.body.position.y += keys(k, [0.38, 0], [FLIP_HEAVE, 0.06], [0.62, 0.03], [0.72, 0]);
    rig.body.rotation.z += 0.015 * tremble;
    arms(rig, HOOKED, keys(k, [0.04, 0], [0.18, 1], [FLIP_LIFT, 1], [0.38, 0]));
    arms(rig, HEAVING, keys(k, [FLIP_LIFT, 0], [0.38, 1], [0.44, 0]));
    arms(rig, RAISING, keys(k, [0.38, 0], [0.44, 1], [FLIP_HEAVE, 0]));
    arms(rig, LET_GO, keys(k, [0.44, 0], [FLIP_HEAVE, 1], [0.62, 0]));
    arms(rig, FLUNG, keys(k, [FLIP_HEAVE, 0], [0.62, 1], [0.8, 0]));
    arms(rig, READY, ready);
    arms(rig, [0.02 * tremble, 0, 0, 0, 0.03 * tremble]);
    rig.neck.rotation.x -= 0.45 * bend + 0.15 * straining + 0.35 * thrown - 0.4 * ready;
    rig.head.rotation.x -= 0.15 * thrown - 0.2 * ready;
    for (const ear of rig.ears) ear.rotation.x -= 0.9 * keys(k, [0, 0], [0.08, 1], [0.92, 1], [1, 0]);
    rig.tail[0].rotation.x -= 0.7 * thrown;
    rig.hat.position.y += 0.08 * taps(k, 0.47, 0.6);
    rig.hat.rotation.x -= 0.3 * taps(k, 0.47, 0.6);
  },

  // Beating the seated dealer: a flurry of punches, a grab of the lapels and a headbutt, a shake, and then it
  // turns its back, drops onto its forelegs and lets fly with both hind legs.
  pummel(rig, k) {
    const squared = keys(k, [0, 0], [0.07, 1], [0.37, 1], [0.42, 0]);
    const grab = keys(k, [0.37, 0], [0.42, 1], [0.64, 1], [0.68, 0]);
    const reared = keys(k, [0.42, 0], [0.47, 1], [HEADBUTT, 0]);
    const butt = blow(k, 0.47, HEADBUTT, 0.56);
    const shaking = keys(k, [0.52, 0], [0.55, 1], [0.62, 1], [0.65, 0]);
    const shake = Math.sin((k - 0.52) * Math.PI * 40) * shaking;
    const around = keys(k, [0.67, 0], [0.75, 1], [0.93, 1], [1, 0]);
    const down = keys(k, [0.74, 0], [0.82, 1], [0.91, 1], [0.97, 0]);
    const tuck = keys(k, [0.8, 0], [0.85, 1], [KICK, 0]);
    const kick = blow(k, 0.85, KICK, 0.95);
    let thrown = 0;
    let drawn = 0;

    for (const i of [0, 1]) {
      const own = PUNCHES.filter(({ swing }) => swing === side(i));
      const out = own.reduce((sum, { at }) => sum + blow(k, at - 0.035, at, at + 0.05), 0);
      const back = own.reduce((sum, { at }) => sum + keys(k, [at - 0.07, 0], [at - 0.035, 1], [at, 0]), 0);
      arm(rig, i, GUARD, squared * (1 - out - back));
      arm(rig, i, COCKED, squared * back);
      arm(rig, i, PUNCH, squared * out);
      thrown += side(i) * out;
      drawn += side(i) * back;
    }
    crouch(rig, 0.35 * squared + 0.3 * grab + 0.6 * butt, 0.12 * squared + 0.1 * Math.abs(thrown) + 0.2 * grab - 0.45 * reared - 0.3 * butt);
    rig.body.rotation.y += 0.15 * drawn - 0.25 * thrown;
    rig.body.rotation.x += 0.08 * shake;
    arms(rig, AT_LAPELS, grab * (1 - reared - butt));
    arms(rig, PULLING, grab * reared);
    arms(rig, HEAD_DOWN, grab * butt);
    arms(rig, [0.25 * shake, -0.3 * shake, 0, 0, 0], grab);
    rig.neck.rotation.x += 1.0 * butt - 0.5 * reared;
    for (const ear of rig.ears) ear.rotation.x -= 0.9 * Math.min(1, squared + grab + around);

    // Turned round, the body pitches about the room's axis, not its own: the standing lean back would tip it
    // forward, and forward is now negative.
    rig.body.rotation.y += Math.PI * around;
    rig.body.rotation.x += 0.4 * around - DOWN_ON_FORELEGS * down;
    rig.body.position.y += 0.12 * taps(k, 0.67, 0.75) - 0.35 * down;
    rig.body.position.z -= 0.12 * around;
    arms(rig, ON_THE_FLOOR, down);
    rig.neck.rotation.y += 0.6 * keys(k, [0.78, 0], [0.83, 1], [0.9, 1], [0.95, 0]);
    for (const i of [0, 1]) {
      rig.hips[i].rotation.x -= DOWN_ON_FORELEGS * down + 0.5 * tuck - 2.3 * kick;
      rig.shins[i].rotation.x += 1.0 * tuck - 0.3 * kick + 0.8 * taps(k, 0.67, 0.75);
    }
  },

  // Done: claps the dust off its hooves, rolls its shoulders, and sets its hat straight.
  dustOff(rig, k) {
    const up = keys(k, [0, 0], [0.1, 1], [0.38, 1], [0.46, 0]);
    const apart = taps(k, 0.1, 0.18, 0.26, 0.34);
    const roll = keys(k, [0.4, 0], [0.46, 1], [0.6, 1], [0.66, 0]);
    const brim = keys(k, [0.6, 0], [0.7, 1], [0.88, 1], [1, 0]);
    const circling = ((k - 0.46) / 0.14) * Math.PI * 2;
    arms(rig, CLAP, up * (1 - apart));
    arms(rig, CLAP_APART, up * apart);
    rig.neck.rotation.x += 0.35 * up;
    for (const i of [0, 1]) {
      rig.shoulders[i].position.y += 0.04 * Math.sin(circling + i * Math.PI) * roll;
      rig.shoulders[i].rotation.x += 0.15 * Math.cos(circling + i * Math.PI) * roll;
    }
    rig.neck.rotation.z += 0.2 * Math.sin(circling / 2) * roll;
    arm(rig, 1, AT_BRIM, brim);
    rig.hat.rotation.z += 0.12 * Math.sin((k - 0.7) * Math.PI * 10) * keys(k, [0.68, 0], [0.72, 1], [0.8, 1], [0.84, 0]);
    rig.neck.rotation.x -= 0.15 * brim;
    rig.body.rotation.x -= 0.05 * brim;
  },

  // The dealer, beaten in its chair in step with `pummel`, ending flat on its back as the `outCold` mood holds it.
  beaten(rig, k) {
    const braced = keys(k, [0, 0], [0.06, 1], [0.37, 1], [0.42, 0]);
    const pulled = keys(k, [0.4, 0], [0.46, 1], [0.64, 1], [0.68, 0]);
    const shaking = keys(k, [0.52, 0], [0.55, 1], [0.62, 1], [0.65, 0]);
    const slumped = keys(k, [0.64, 0], [0.7, 1], [KICK, 1], [0.92, 0]);
    const flung = keys(k, [KICK - 0.005, 0], [KICK + 0.02, 1], [1, 0]);
    const out = keys(k, [KICK, 0], [1, 1]);
    const phase = (k - 0.52) * Math.PI * 40;

    rig.body.rotation.x -= 0.15 * braced - 0.05 * pulled + 0.1 * slumped + 0.4 * flung;
    rig.neck.rotation.x -= 0.15 * braced;
    arms(rig, SHIELDING, braced);
    arms(rig, DANGLING, slumped + pulled);
    for (const { at, strength, swing } of PUMMEL_BLOWS.slice(0, 5)) {
      const hit = strength * startle(k - at);
      rig.neck.rotation.y += 1.0 * swing * hit;
      rig.head.rotation.z -= 0.5 * swing * hit;
      rig.body.rotation.z -= 0.2 * swing * hit;
      rig.body.rotation.x -= 0.15 * hit;
      rig.neck.rotation.x -= (swing ? 0.1 : 0.6) * hit;
      arms(rig, [0.4 * hit, -0.4 * hit, -0.6 * hit, 0.2 * hit], braced);
    }
    rig.body.rotation.x += 0.12 * Math.sin(phase) * shaking;
    rig.neck.rotation.x += 0.35 * Math.sin(phase - 1.2) * shaking;
    rig.head.rotation.x += 0.25 * Math.sin(phase - 2) * shaking;
    rig.neck.rotation.z += 0.15 * Math.sin(k * 30) * slumped;
    rig.head.rotation.z += 0.2 * Math.sin(k * 30 - 1) * slumped;

    const askew = PUMMEL_BLOWS.slice(0, 4).reduce((sum, { at, strength, swing }) => sum + swing * strength * smooth((k - at) / 0.03), 0);
    rig.hat.rotation.z += 0.3 * askew * (1 - out);
    rig.hat.position.y += 0.3 * taps(k, KICK, 0.98);
    rig.hat.rotation.x -= 2 * taps(k, KICK, 0.98);

    arms(rig, [1.2, 0.5, -0.8, 0.3], flung);
    for (const i of [0, 1]) rig.hips[i].rotation.x -= 0.7 * flung;
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * Math.min(1, braced + pulled + slumped);
    spreadEagle(rig, rig.time, out);
  },

  // Thrown back in its chair as the table goes over, hooves up, and then peering out over them.
  recoil(rig, k) {
    const thrown = keys(k, [0, 0], [0.05, 1], [0.45, 1], [0.9, 0]);
    const cover = keys(k, [0, 0], [0.07, 1], [0.45, 1], [0.55, 0]);
    const peek = keys(k, [0.45, 0], [0.55, 1], [0.8, 1], [0.95, 0]);
    const tremble = Math.sin(k * 150) * cover;
    rig.body.rotation.x -= 0.12 * thrown + 0.1 * startle(k) - 0.06 * peek;
    rig.body.position.y += 0.05 * startle(k);
    rig.neck.rotation.x -= 0.35 * cover - 0.35 * peek;
    rig.neck.rotation.y += 0.4 * rig.turn * peek;
    rig.head.rotation.x -= 0.2 * cover;
    arms(rig, COVERING, cover);
    arms(rig, PEERING_OVER, peek);
    arms(rig, [0.03 * tremble, 0, 0.03 * tremble], cover);
    for (const i of [0, 1]) {
      rig.hips[i].rotation.x -= 0.5 * cover + 0.2 * peek;
      rig.shins[i].rotation.x -= 0.4 * cover;
    }
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * Math.min(1, cover + peek);
  },

  // A flinch at a blow: head turned away, shoulders up.
  wince(rig, k) {
    const flinch = keys(k, [0, 0], [0.12, 1], [0.45, 1], [1, 0]);
    const away = rig.turn < 0 ? 1 : -1;
    rig.body.rotation.x -= 0.05 * flinch;
    rig.body.position.y += 0.02 * startle(k);
    rig.neck.rotation.x += 0.15 * flinch;
    rig.neck.rotation.y += 0.45 * away * flinch;
    rig.head.rotation.z += 0.25 * away * flinch;
    for (const shoulder of rig.shoulders) shoulder.position.y += 0.06 * flinch;
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * flinch;
  },
};

// How far a blow landing at `hit` has gone: thrown from `from`, faster and faster, and taken back by `back`.
function blow(k, from, hit, back) {
  if (k < from || k >= back) return 0;
  if (k < hit) return ((k - from) / (hit - from)) ** 2;
  return 1 - smooth((k - hit) / (back - hit));
}
