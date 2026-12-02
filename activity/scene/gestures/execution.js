// A horse killing the dealer, with a revolver, a katana or a banana; the dealer dying of it; and the next dealer
// dropping in. The killer stands; the dealer sits.

import { ARMS_FLOPPED, arm, arms, bendOver, crouch } from './body.js';
import { keys, smooth, startle, taps } from './curves.js';
import { faceDown, limp } from './moods.js';

// The moments in `gunDown` when the revolver comes out from behind its back, when it is cocked, when it goes off, and
// from when to when the smoke is blown off its muzzle, and when it is put away.
export const GUN = { out: 0.15, cocked: 0.56, fired: 0.66, blown: [0.83, 0.9], away: 0.97 };

// The moments in `iai` when the horse goes past the dealer, and has gone; from when to when the blade slides back into
// its scabbard; and when its guard clicks home.
export const IAI = { from: 0.2, to: 0.235, sheathing: [0.66, 0.84], click: 0.84 };

// The moments in `pitch` when the banana catches fire, and when it leaves the hoof.
export const PITCH = { lit: 0.08, thrown: 0.62 };

// The moment in `dropIn` when the new dealer hits the chair.
export const LANDED = 0.4;

const BEHIND_BACK = [-0.28, -0.6, 0.12, -0.01, -0.43];
const BESIDE_HEAD = [-0.38, 2.18, -0.39, 0.66, 1.29];
const AIMING = [0.98, 0.29, 0, -0.14, 0];
const AT_LIPS = [0.36, 0.55, 0.45, -0.26, 1.8];
const ON_HIP = [-0.99, 0.12, 0.55, -0.39, 1.65];

const ON_HILT = [0.54, -0.6, -0.61, 0.04, -0.59];
const DRAWN = [-0.03, -0.06, -0.46, -0.11, 1.11];
const ON_SCABBARD = [-0.57, -0.47, 0.28, 0.06, 1.65];
const SLASHED = [0.44, -0.21, 1.13, -0.01, -0.01];
// How the blade turns in the hoof in the DRAWN pose to line up with the scabbard, as it is worn (see weapons.js).
const LINED_UP = [-0.406, 2.874, 0.563];

const AT_CHEST = [-0.05, 0.33, 0.02, -0.21, 1.8];
const COCKED_BACK = [1.99, 1.74, -0.4, 0.58, 0.86];
const RELEASE = [0.3, 1.58, -0.02, 0.16, 0.53];
const FOLLOWED_THROUGH = [0.05, 0.24, -0.46, 0, 0];
const REACHING_OUT = [0.21, 1.22, -0.12, 0.13, 0.05];

const THROWN_WIDE = [1.2, 0.5, -0.8, 0.3];
const GROPING = [1.35, 0.9, 0.3, 0.1, 0.6];
const FLUNG_UP = [1.9, -0.1, -0.7];
const STILL_UP = [1.75, 0.3, -0.5];

export const EXECUTING = {
  // Takes its time: a revolver from behind its back, up beside its head, slowly down until it points at the dealer,
  // cocked, and fired; then the smoke blown off it, and away.
  gunDown(rig, k) {
    const reach = keys(k, [0.04, 0], [0.13, 1], [GUN.out, 1], [0.22, 0]);
    const up = keys(k, [GUN.out, 0], [0.24, 1], [0.35, 1], [0.48, 0]);
    const aim = keys(k, [0.35, 0], [0.48, 1], [0.74, 1], [0.82, 0]);
    const kick = k < GUN.fired ? 0 : Math.exp(-(k - GUN.fired) * 26) * smooth((k - GUN.fired) / 0.008);
    const lips = keys(k, [0.75, 0], [GUN.blown[0], 1], [0.91, 1], [GUN.away, 0]);
    const away = keys(k, [0.91, 0], [GUN.away, 1], [0.98, 1], [1, 0]);
    const blow = keys(k, [GUN.blown[0], 0], [0.86, 1], [0.88, 1], [GUN.blown[1], 0]);
    const squint = keys(k, [0.4, 0], [0.5, 1], [0.7, 1], [0.76, 0]);

    arm(rig, 1, BEHIND_BACK, reach + away);
    arm(rig, 1, BESIDE_HEAD, up);
    arm(rig, 1, AIMING, aim);
    arm(rig, 1, AT_LIPS, lips);
    arm(rig, 1, [0.5, 0.35, 0, 0, 0.5], kick);
    arm(rig, 0, ON_HIP, keys(k, [0.06, 0], [0.16, 1], [0.94, 1], [1, 0]));
    rig.body.rotation.y -= 0.22 * reach - 0.12 * aim + 0.22 * away;
    rig.body.rotation.x -= 0.06 * up + 0.14 * kick;
    rig.neck.rotation.x += 0.22 * aim + 0.12 * reach - 0.15 * kick - 0.12 * blow;
    rig.neck.rotation.z -= 0.16 * up;
    rig.head.rotation.x += 0.08 * aim - 0.1 * lips;
    rig.head.rotation.z += 0.08 * up;
    rig.squint = 0.45 * squint + 0.35 * blow;
    for (const ear of rig.ears) ear.rotation.x -= 0.7 * Math.min(1, reach + up + aim);
    rig.hat.rotation.x -= 0.12 * kick;
  },

  // On its way to the dealer, head down, a hoof on the scabbard at its hip and the other on the hilt.
  stalk(rig, k) {
    const ready = keys(k, [0, 0], [0.08, 1], [1, 1]);
    arm(rig, 0, ON_SCABBARD, ready);
    arm(rig, 1, ON_HILT, ready);
    rig.body.rotation.x += 0.12 * ready;
    rig.neck.rotation.x += 0.22 * ready;
    rig.head.rotation.x -= 0.15 * ready;
    rig.squint = 0.4 * ready;
    for (const ear of rig.ears) ear.rotation.x -= 0.9 * ready;
  },

  // Down into a crouch, hoof on the hilt; past the dealer, faster than anyone can see; still, with the blade out; and
  // then, in no hurry, back into the scabbard.
  iai(rig, k) {
    const coiled = keys(k, [0, 0], [0.1, 1], [IAI.from, 1], [IAI.to, 0]);
    const passed = keys(k, [IAI.from, 0], [IAI.to, 1], [0.42, 1], [0.52, 0]);
    const flick = keys(k, [0.42, 0], [0.47, 1], [0.49, 1], [0.58, 0]);
    const to = keys(k, [0.5, 0], [0.62, 1], [IAI.sheathing[0], 1], [IAI.sheathing[1], 0]);
    const home = keys(k, [IAI.sheathing[0], 0], [IAI.sheathing[1], 1], [0.92, 1], [1, 0]);
    const low = keys(k, [0, 0.2], [0.1, 1], [0.42, 1], [0.6, 0.35], [0.9, 0.25], [1, 0]);

    crouch(rig, 0.75 * low, 0.3 * low);
    rig.body.rotation.y += 0.3 * coiled - 0.35 * passed;
    arm(rig, 0, ON_SCABBARD, keys(k, [0, 0.6], [0.06, 1], [0.94, 1], [1, 0]));
    arm(rig, 1, ON_HILT, Math.max(coiled, home));
    arm(rig, 1, SLASHED, passed);
    arm(rig, 1, [0.1, 0, 0.5, 0.3, 0.2], flick);
    arm(rig, 1, DRAWN, to);
    const turned = keys(k, [0.5, 0], [0.63, 1]);
    rig.held.rotation.set(...LINED_UP.map((turn) => turn * turned));
    rig.neck.rotation.x -= 0.1 * coiled + 0.05 * passed - 0.35 * Math.max(to, home);
    rig.neck.rotation.y += 0.3 * coiled + 0.2 * Math.max(to, home);
    rig.squint = Math.max(0.35 * coiled, keys(k, [IAI.to, 0], [0.32, 1], [0.8, 1], [IAI.click, 0.5], [1, 0]));
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * low;
  },

  // Winds up for the throw of its life: the banana held at its chest while it stares the dealer down, a knee up high,
  // and everything it has behind it.
  pitch(rig, k) {
    const stare = keys(k, [0, 0], [0.08, 1], [0.32, 1], [0.46, 0]);
    const knee = keys(k, [0.3, 0], [0.44, 1], [0.52, 1], [0.6, 0]);
    const cocked = keys(k, [0.34, 0], [0.5, 1], [0.565, 1], [PITCH.thrown, 0]);
    const release = keys(k, [0.565, 0], [PITCH.thrown, 1], [0.66, 0]);
    const through = keys(k, [PITCH.thrown, 0], [0.67, 1], [0.84, 1], [1, 0]);
    const stride = keys(k, [0.54, 0], [0.6, 1], [0.84, 1], [1, 0]);
    const tremble = Math.sin(k * 260) * keys(k, [PITCH.lit, 0], [0.3, 1], [0.34, 1], [0.4, 0]);

    arms(rig, AT_CHEST, stare);
    arms(rig, [0.02 * tremble, 0, 0, 0, 0.04 * tremble]);
    arm(rig, 1, COCKED_BACK, cocked);
    arm(rig, 1, RELEASE, release);
    arm(rig, 1, FOLLOWED_THROUGH, through);
    arm(rig, 0, REACHING_OUT, Math.max(0, cocked - 0.2 * through));
    arm(rig, 0, [-0.5, 0.6, 0.1], through);

    crouch(rig, 0.45 * stride, 0.5 * through);
    rig.body.rotation.y -= 0.75 * cocked - 0.55 * through - 0.2 * release;
    rig.body.rotation.x -= 0.3 * cocked - 0.1 * stare;
    rig.body.rotation.z -= 0.06 * cocked;
    rig.neck.rotation.y += 0.6 * cocked - 0.35 * through;
    rig.neck.rotation.x += 0.25 * stare + 0.1 * cocked - 0.25 * through;
    rig.hips[0].rotation.x -= 1.5 * knee - 0.3 * cocked * (1 - knee);
    rig.shins[0].rotation.x += 1.5 * knee;
    rig.hips[1].rotation.x += 0.3 * cocked + 0.3 * through;
    rig.hips[1].rotation.x += 0.5 * taps(k, PITCH.thrown, 0.82);
    rig.shins[1].rotation.x += 0.9 * taps(k, PITCH.thrown, 0.82);
    rig.squint = 0.4 * stare;
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * Math.max(stare, cocked);
    rig.tail[0].rotation.x -= 0.7 * Math.max(knee, through);
  },

  // Shot between the eyes: the head snaps back, and it rocks, and comes down face first on the felt, as the `faceDown`
  // mood holds it.
  shotDead(rig, k) {
    const snap = keys(k, [0, 0], [0.035, 1], [0.1, 0.8], [0.34, 0.9], [0.52, 0]);
    const fall = k < 0.34 ? 0 : k < 0.56 ? ((k - 0.34) / 0.22) ** 2 : 1 - 0.1 * taps(k, 0.56, 0.68) - 0.03 * taps(k, 0.68, 0.76);
    const sway = Math.sin(k * 26) * keys(k, [0.04, 0], [0.1, 1], [0.34, 0.3], [0.4, 0]);
    rig.body.rotation.x -= 0.42 * snap;
    rig.body.rotation.z += 0.07 * sway;
    rig.neck.rotation.x -= 0.75 * snap;
    rig.head.rotation.x -= 0.55 * snap;
    rig.head.rotation.z += 0.2 * sway;
    arms(rig, THROWN_WIDE, snap);
    for (const i of [0, 1]) rig.hips[i].rotation.x -= 0.35 * snap;
    faceDown(rig, rig.time, fall);
  },

  // Its head gone: the hooves go up to feel for it, pat about where it was, find nothing, and drop, as the `limp` mood
  // holds it.
  beheaded(rig, k) {
    const jolt = startle(k);
    const grope = keys(k, [0.1, 0], [0.26, 1], [0.6, 1], [0.7, 0]);
    const pat = taps(k, 0.28, 0.36, 0.44, 0.52, 0.6);
    const gone = keys(k, [0.6, 0], [0.78, 1]);
    arms(rig, GROPING, grope);
    arm(rig, 0, [0.12 * pat, 0.1 * pat, -0.35 * pat], grope);
    arm(rig, 1, [0.12 * (1 - pat), 0.1 * (1 - pat), -0.35 * (1 - pat)], grope);
    rig.body.rotation.x -= 0.08 * jolt;
    rig.body.rotation.z += 0.06 * Math.sin(k * 40) * grope;
    rig.hips[0].rotation.x -= 0.15 * Math.max(0, Math.sin(k * 60)) * grope;
    limp(rig, rig.time, gone);
  },

  // A banana through the chest: its forelegs fly up, it turns its head to look down at the hole with one eye, looks up
  // again, and gives out.
  holed(rig, k) {
    const jolt = keys(k, [0, 0], [0.03, 1], [0.12, 0.15], [0.18, 0]);
    const flung = keys(k, [0, 0], [0.04, 1], [0.32, 0.9], [0.42, 0]);
    const look = keys(k, [0.32, 0], [0.42, 1], [0.58, 1], [0.66, 0]);
    const up = keys(k, [0.6, 0], [0.66, 1], [0.74, 1], [0.8, 0]);
    const gone = keys(k, [0.74, 0], [0.9, 1]);
    rig.body.rotation.x -= 0.3 * jolt;
    for (const i of [0, 1]) rig.hips[i].rotation.x -= 0.5 * jolt;
    arms(rig, FLUNG_UP, flung);
    arms(rig, STILL_UP, Math.max(look, up));
    rig.neck.rotation.x -= 0.4 * flung - 0.5 * look;
    rig.head.rotation.x -= 0.45 * flung - 0.35 * look;
    rig.neck.rotation.y += 0.75 * look;
    rig.head.rotation.z += 0.3 * up;
    for (const ear of rig.ears) ear.rotation.x += 0.5 * look;
    limp(rig, rig.time, gone);
  },

  // Down through the ceiling, hooves in the air, and into the chair, which knocks the wind out of it.
  dropIn(rig, k) {
    const falling = keys(k, [0, 1], [LANDED - 0.02, 1], [LANDED + 0.06, 0]);
    const squash = k < LANDED ? 0 : startle((k - LANDED) / 3);
    const wobble = Math.sin((k - LANDED) * 34) * keys(k, [LANDED, 0], [LANDED + 0.08, 1], [1, 0]);
    const flail = Math.sin(k * 46);
    arms(rig, [2.2 + 0.2 * flail, 0.3, -0.5], falling);
    rig.neck.rotation.x -= 0.25 * falling - 0.5 * squash;
    for (const i of [0, 1]) {
      rig.hips[i].rotation.x -= (0.25 + 0.2 * flail * (i ? -1 : 1)) * falling + 0.35 * squash;
      rig.shins[i].rotation.x += 0.3 * flail * (i ? -1 : 1) * falling;
    }
    rig.body.position.y -= 0.13 * squash;
    bendOver(rig, 0.2 * squash);
    arms(rig, ARMS_FLOPPED, 0.6 * squash);
    rig.body.rotation.z += 0.07 * wobble;
    rig.head.rotation.z -= 0.2 * wobble;
    rig.hat.position.y += 0.5 * falling + 0.12 * taps(k, LANDED + 0.06, LANDED + 0.2);
    for (const ear of rig.ears) ear.rotation.x += 0.7 * falling;
  },
};
