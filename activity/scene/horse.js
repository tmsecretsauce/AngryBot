// A horse that sits at the table like a person: upright on a chair, knees out, forelegs up on the felt. It can
// also get up and walk on its hind legs. This file moves its joints from moment to moment; its body is built in
// anatomy.js, what it does with itself is in gestures.js, and how it walks and runs in walk.js.

import { Group, MathUtils, Vector3 } from 'three';
import { FIDGET, GESTURE_SECONDS, HAZE, KETAMINE, POSE } from '../tuning.js';
import { DEALER_LOOKS, HIP, PLAYER_LOOKS, POLL, buildRig } from './anatomy.js';
import { cue } from './cues.js';
import { LIDS_ASLEEP, LIDS_HIGH, setEyes } from './eyes.js';
import { AIMED_GESTURES, DEALER_FIDGETS, ENDS_HELD, FIDGETS, GESTURES, MOODS, SMALL_GESTURES } from './gestures.js';
import { side } from './gestures/body.js';
import { contortion, melted } from './gestures/ketamine.js';
import { stoned } from './gestures/smoking.js';
import { smooth } from './gestures/curves.js';
import { DEALER_HAT, PLAYER_HATS } from './hats.js';
import { createRun, createWalk } from './walk.js';

// How far each joint turns to take the horse from sitting to standing on its hind legs like a person:
// the body rises and straightens, the legs swing down under it, and the forelegs hang as arms.
const STAND = { rise: 0.52, straighten: -0.2, hip: 1.38, hipIn: 0.14, shin: -1.1, shoulder: 0.3, elbow: 0.7, knee: 0.3 };
// How shut a mood keeps the eyes.
const MOOD_LIDS = { asleep: LIDS_ASLEEP, outCold: LIDS_ASLEEP, dazed: 0.4, gutted: 0.25 };
// A blink takes this long, and comes every so often.
const BLINK = { seconds: 0.16, soonest: 2, latest: 7 };
// Each smoke takes a horse this much higher, up to 1, and a horse as high as it gets comes down over this long.
const HIGH_PER_SMOKE = 0.1;
const HIGH_SECONDS = 600;
const scratch = new Vector3();
const upward = new Vector3();
const breath = new Vector3();
const billow = new Vector3();
// Which way, and how fast, smoke leaves the mouth, in the head's own space.
const BREATH = new Vector3(0, -0.3, 0.55);

export function createPlayerHorse(seat, hat = seat) {
  return createHorse(PLAYER_LOOKS[seat], PLAYER_HATS[hat](), FIDGETS);
}

// The `nth` dealer to take the chair, from 0.
export function createDealerHorse(nth = 0) {
  return createHorse(DEALER_LOOKS[nth % DEALER_LOOKS.length], DEALER_HAT(), DEALER_FIDGETS);
}

function createHorse(look, hat, fidgets) {
  const root = new Group();
  const rig = buildRig(root, look, hat);
  const joints = [
    rig.body, rig.neck, rig.head, rig.hat, ...rig.ears, ...rig.tail,
    ...rig.shoulders, ...rig.elbows, ...rig.knees, ...rig.hips, ...rig.shins,
  ];
  const before = new Float32Array(joints.length * 6);
  // What hangs on the trunk, and where, when it is not sagging.
  const hung = [rig.neck, rig.tail[0], ...rig.shoulders, ...rig.hips].map((joint) => ({ joint, home: joint.position.clone() }));
  const walk = createWalk(rig);
  const run = createRun(rig);
  const phase = Math.random() * 20;
  const pose = { nod: 0, droop: 0, ears: 0, turn: 0, stand: 0, walk: 0, charge: 0 };
  const goal = { ...pose };
  let mood = 'idle';
  let held = null;  // the held pose showing, which may be the last mood's on its way out
  let holding = 0;  // how far into it, 0 to 1
  let gesture = null;
  let cut = null;   // a gesture cut short by another, fading out
  let nextFidget = fidgetDelay();
  let high = 0;
  let highBefore = 0; // how high it was when it sparked up the joint it is smoking now
  let smokes = 0; // joints in a row, each counted at its first breath out
  let counted = true;
  let blewAt = -Infinity;
  let heavy = 0; // how heavy its smoke is for having smoked so many, 0 to 1
  let lines = 0; // of ketamine in it, wearing off
  let wearsOffIn = 0;
  let snorted = false;
  let numb = 0; // how many of those lines its body has caught up with
  let steady = 0; // how far it has pulled itself together for a gesture, 0 to 1
  let twist = contortion();
  let sleepy = 0;
  let blink = BLINK.soonest * Math.random();
  let diedAt = null; // on its own clock, which stops there
  let deadLids = 0;
  let drift = 0; // puffs owed to the joint's lit end, and to the breath out
  let blown = 0;

  function act(name) {
    if (name === 'smoke') {
      highBefore = high;
      counted = false;
    }
    if (gesture) cut = { move: gesture.move, k: gesture.elapsed / gesture.seconds, left: 1 };
    gesture = { name, move: GESTURES[name], seconds: GESTURE_SECONDS[name], elapsed: 0 };
    cue('act', name);
  }

  // Sets every joint to the horse at rest, sitting or (by `up`) standing: breathing, its ears flicking, its tail
  // swishing, its head carried as its mood and its gaze have it.
  function rest(t, up) {
    const breath = 1 + 0.012 * Math.sin(t * 1.6);
    rig.torso.scale.set(breath, 1, breath);
    rig.body.position.set(0, HIP[1] + up * STAND.rise, 0);
    rig.body.rotation.set(up * STAND.straighten, 0, 0);
    for (const { joint, home } of hung) {
      joint.position.copy(home);
      joint.scale.setScalar(1);
    }

    rig.neck.rotation.set(
      0.04 * Math.sin(t * 0.5) + pose.nod * 0.5 + pose.droop,
      pose.turn * 0.45,
      0.03 * Math.sin(t * 0.37),
    );
    rig.head.rotation.set(
      0.04 * Math.sin(t * 0.73) + pose.nod * 0.5 - pose.droop * 0.5,
      pose.turn * 0.55,
      0.03 * Math.sin(t * 0.61),
    );
    rig.hat.position.set(0, 0, 0);
    rig.hat.rotation.set(0, 0, 0);
    rig.spliff.visible = false;
    rig.finger.visible = false;
    rig.powder.visible = false;
    rig.held.rotation.set(0, 0, 0);
    rig.snorted = false;
    rig.toke = 0;
    rig.ember = 0;
    rig.exhale = 0;
    rig.squint = 0;

    rig.ears.forEach((ear, i) => {
      const flick = Math.max(0, Math.sin(t * 1.3 + i * 2.1)) ** 12;
      ear.rotation.set(pose.ears * 0.5 - flick * 0.5, 0, side(i) * flick * 0.3);
    });
    const swish = Math.max(Math.max(0, Math.sin(t * 0.45)) ** 6, pose.walk);
    rig.tail.forEach((segment, i) => {
      segment.rotation.set(0, 0, (0.08 + 0.3 * swish) * Math.sin(t * (1.1 + 5 * swish) - i * 0.7));
    });

    for (const i of [0, 1]) {
      rig.hips[i].rotation.set(up * STAND.hip, -side(i) * up * STAND.hipIn, 0);
      rig.shins[i].rotation.set(up * STAND.shin, 0, 0);
      rig.shoulders[i].rotation.set(up * STAND.shoulder, 0, 0);
      rig.elbows[i].rotation.set(up * STAND.elbow, 0, 0);
      rig.knees[i].rotation.set(up * STAND.knee, 0, 0);
    }
  }

  // Plays `move(rig, k)` at only `amount` of its full size, by putting every joint part of the way back to where
  // it was.
  function scaled(amount, move, k) {
    for (let n = 0; n < joints.length; n++) {
      const { rotation, position } = joints[n];
      const r = n * 6;
      before[r] = rotation.x;
      before[r + 1] = rotation.y;
      before[r + 2] = rotation.z;
      before[r + 3] = position.x;
      before[r + 4] = position.y;
      before[r + 5] = position.z;
    }
    move(rig, k);
    for (let n = 0; n < joints.length; n++) {
      const { rotation, position } = joints[n];
      const r = n * 6;
      rotation.set(
        MathUtils.lerp(before[r], rotation.x, amount),
        MathUtils.lerp(before[r + 1], rotation.y, amount),
        MathUtils.lerp(before[r + 2], rotation.z, amount),
      );
      position.set(
        MathUtils.lerp(before[r + 3], position.x, amount),
        MathUtils.lerp(before[r + 4], position.y, amount),
        MathUtils.lerp(before[r + 5], position.z, amount),
      );
    }
  }

  // A mood's held pose eases in while the horse sits still in that mood, and eases out for anything else.
  function easeHeldPose(dt) {
    const wanted = MOODS[mood].hold ?? null;
    if (held !== wanted && holding === 0) held = wanted;
    const keeps = held === wanted && goal.stand === 0 && (!gesture || SMALL_GESTURES.has(gesture.name));
    holding = MathUtils.clamp(holding + (keeps ? dt : -dt) / POSE.hold, 0, 1);
  }

  // Fades out a gesture that was cut short, and plays on the one now playing. False once nothing is playing.
  function playGestures(dt) {
    if (cut) {
      cut.left -= dt / POSE.cut;
      if (cut.left <= 0) cut = null;
      else scaled(smooth(cut.left), cut.move, cut.k);
    }
    if (!gesture) return false;
    gesture.elapsed += dt;
    if (gesture.elapsed < gesture.seconds) gesture.move(rig, gesture.elapsed / gesture.seconds);
    else finish(gesture.name);
    return true;
  }

  // A gesture that ends in the pose its horse's mood holds hands straight over to it.
  function finish(name) {
    gesture = null;
    const hold = MOODS[mood].hold;
    if (!hold || ENDS_HELD[name] !== hold) return;
    held = hold;
    holding = 1;
    hold(rig, rig.time);
  }

  // Counts each bump as it goes up the nose, and lets them wear off one by one once it has stopped for a while.
  function ketamine(dt) {
    if (rig.snorted && !snorted) {
      if (lines === 0) twist = contortion();
      lines = Math.min(KETAMINE.most, Math.ceil(lines) + 1);
      wearsOffIn = KETAMINE.lasts;
    }
    snorted = rig.snorted;
    wearsOffIn -= dt;
    if (wearsOffIn < 0) lines = Math.max(0, lines - dt / KETAMINE.wearsOff);
    numb = MathUtils.damp(numb, lines, KETAMINE.melt, dt);
    steady = MathUtils.damp(steady, AIMED_GESTURES.has(gesture?.name) ? 1 : 0, KETAMINE.pullTogether, dt);
  }

  function countSmoke(t) {
    counted = true;
    smokes = t - blewAt < HAZE.inARow ? smokes + 1 : 1;
    blewAt = t;
    heavy = smokes < HAZE.from ? 0 : Math.min(1, HAZE.first + HAZE.more * (smokes - HAZE.from));
  }

  // Blinks, sleep and smoke in the eyes, and the smoke itself: drifting off the lit end of the joint while it is
  // held, and blown out of the mouth on the breath out.
  function eyesAndSmoke(t, dt) {
    high = Math.max(high - dt / HIGH_SECONDS, Math.min(1, highBefore + HIGH_PER_SMOKE * rig.toke) * Math.sign(rig.toke));
    const dead = diedAt !== null;
    sleepy = MathUtils.damp(sleepy, dead ? deadLids : MOOD_LIDS[mood] ?? 0, dead ? 25 : 4, dt);
    if (!dead) blink -= dt;
    if (blink < -BLINK.seconds) blink = BLINK.soonest + Math.random() * (BLINK.latest - BLINK.soonest);
    const blinking = blink < 0 ? Math.sin((-blink / BLINK.seconds) * Math.PI) : 0;
    setEyes(rig.eyes, Math.max(blinking, sleepy, high * LIDS_HIGH, rig.squint), high);

    const { spliff, smoke } = rig;
    if (spliff.visible) {
      spliff.userData.ember.emissiveIntensity = 1.2 + 5 * rig.ember + 0.3 * Math.sin(t * 13);
      drift += dt * (24 + 60 * rig.ember);
      for (; drift >= 1; drift--) {
        root.worldToLocal(spliff.localToWorld(scratch.copy(spliff.userData.tip)));
        smoke.puff(scratch, upward.set(0, 0.08, 0), 0.07, 0.6, 4);
      }
    }
    if (rig.exhale > 0 && !counted) countSmoke(t);
    blown += dt * 90 * rig.exhale * (1 + HAZE.puffs * heavy);
    for (; blown >= 1; blown--) {
      root.worldToLocal(rig.head.localToWorld(scratch.copy(rig.mouth)));
      root.worldToLocal(rig.head.localToWorld(breath.copy(rig.mouth).add(BREATH)));
      breath.sub(scratch).multiplyScalar(rig.exhale).addScaledVector(billow.randomDirection(), HAZE.billow * heavy * Math.random());
      smoke.puff(scratch, breath, 0.16 * (1 + HAZE.grow * heavy), 0.95 * (1 - HAZE.thin * heavy), 7 * (1 + HAZE.hang * heavy));
    }
    smoke.update(dt, t);
  }

  // A horse sitting with nothing to do finds something to do.
  function fidget(dt) {
    const bored = diedAt === null && (mood === 'idle' || mood === 'keen') && goal.stand === 0 && numb < KETAMINE.tooFarGone;
    if (!bored) return;
    nextFidget -= dt;
    if (nextFidget >= 0) return;
    act(fidgets[Math.floor(Math.random() * fidgets.length)]);
    nextFidget = fidgetDelay();
  }

  return {
    root,
    rig,
    act,
    // Puts a different hat on its head, at once.
    wearHat(hat) {
      const old = rig.hat.children[0];
      rig.hat.remove(old);
      old.geometry.dispose();
      rig.hat.add(hat);
    },
    // Whether a gesture (or a fidget) is playing.
    get acting() {
      return gesture !== null;
    },
    get smoking() {
      return gesture?.name === 'smoke';
    },
    // How far gone on ketamine it is, 0 to 1.
    get numb() {
      return numb / KETAMINE.most;
    },
    // How hard it is fogging up the room right now, 0 to 1.
    get fogging() {
      return heavy * rig.exhale;
    },
    setMood(name) {
      mood = name;
      const posture = MOODS[name];
      goal.nod = posture.nod;
      goal.droop = posture.droop;
      goal.ears = posture.ears;
    },
    // Turns the head toward a point in the room, or back to its own cards with null.
    watch(point) {
      if (diedAt !== null) return;
      if (!point) {
        goal.turn = 0;
        return;
      }
      root.updateWorldMatrix(true, false);
      const local = root.worldToLocal(point.clone());
      goal.turn = MathUtils.clamp(Math.atan2(local.x, local.z - POLL[2]), -0.9, 0.9);
    },
    // Dead: no breath, no blink, no looking round and no fidget from now on, only what a gesture or its mood's pose makes
    // of the body. `lids` is how far its eyes are left shut, which can still be changed.
    die(lids) {
      diedAt ??= rig.time;
      deadLids = lids;
    },
    stand(up) {
      goal.stand = up ? 1 : 0;
    },
    walk(going) {
      goal.walk = going ? 1 : 0;
    },
    charge(going) {
      goal.charge = going ? 1 : 0;
    },
    // Jumps straight to the posture it was easing toward.
    settle() {
      Object.assign(pose, goal);
      held = MOODS[mood].hold ?? null;
      holding = held && goal.stand === 0 ? 1 : 0;
    },
    update(time, dt) {
      const t = diedAt ?? time + phase;
      for (const key in pose) pose[key] = MathUtils.damp(pose[key], goal[key], 6, dt);
      rig.turn = pose.turn;
      rig.time = t;
      easeHeldPose(dt);

      rest(t, pose.stand);
      stoned(rig, high * (1 - pose.stand), t);
      melted(rig, numb * (1 - pose.stand) * (1 - steady), twist, t);
      if (pose.walk > 0.001) walk(dt, pose.walk);
      if (pose.charge > 0.001) run(dt, pose.charge);
      if (held && holding > 0) scaled(smooth(holding), held, t);
      if (!playGestures(dt)) fidget(dt);
      ketamine(dt);
      eyesAndSmoke(t, dt);
    },
  };
}

function fidgetDelay() {
  return FIDGET.soonest + Math.random() * (FIDGET.latest - FIDGET.soonest);
}
