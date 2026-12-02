// A seat at the table: its chair, the horse in it, its pint, and how that horse comes and goes.
// Horses walk in and out on their hind legs, like people, and take their losses like people too.

import { CatmullRomCurve3, Group, MathUtils, Vector3 } from 'three';
import { BRAWL, DRINK, GESTURE_SECONDS, WALK } from '../tuning.js';
import { cue } from './cues.js';
import { createDrink } from './drinks.js';
import { OUTBURSTS, TANTRUM_SLAMS } from './gestures.js';
import { createChair } from './chair.js';
import { PLAYER_HATS } from './hats.js';
import { createPlayerHorse } from './horse.js';
import { DOOR, REACH, ROOM, seatAngle, seatPoint } from './layout.js';
import { ease, tween, wait } from './tween.js';

export const CHAIR_DEPTH = 0.31; // from the chair's back feet to the middle of its seat
export const TIPPED_OVER = -1.5;
const PUSHED_BACK = -0.75; // how far a chair slides when its horse gets up
export const WALKWAY = 4.1; // the way round the table, clear of every chair even pushed back
const ARC_STEP = 0.4;  // radians between points on it
const DOOR_ANGLE = Math.atan2(DOOR.x, ROOM.south);
const THROUGH_DOOR = [ // in at the door, over the threshold, and along the corridor out of sight
  new Vector3(DOOR.x, 0, ROOM.south - 0.9),
  new Vector3(DOOR.x, 0, ROOM.south + 0.5),
  new Vector3(DOOR.x + 2.8, 0, ROOM.south + 1.2),
];
// How far through a hat tip the hat is in the hoof, off the head, to be swapped for another.
const HAT_OFF = 0.52;
const AT_EASE = new Set(['idle', 'keen', 'smug', 'tense', 'happy', 'gutted']); // moods a horse still answers the table in

// `tell(seat, moment, detail)` lets the table know what happened: 'slammed' (and which slam, from 0),
// 'banged' (and how hard, from 0 to 1), 'calmedDown' (after a tantrum, or back in its chair after a fight), 'fainted',
// 'arrived' or 'goodbye'.
export function createSeat(scene, seat, tell) {
  // The seat's origin is on the chair's back feet and it faces the table, so tipping it over backward
  // takes chair and horse together.
  const place = new Group();
  place.rotation.order = 'YXZ';
  place.rotation.y = seatAngle(seat) + Math.PI;
  place.position.copy(seatPoint(seat, REACH.chair + CHAIR_DEPTH, 0));
  const chair = new Group();
  chair.add(createChair());
  chair.children[0].position.z = CHAIR_DEPTH;
  place.add(chair);
  scene.add(place);
  place.updateWorldMatrix(true, false);
  const drink = createDrink(scene, seat);

  // The way out: up from the chair, a step to the side of it toward the door, back past it, round the table
  // clear of the other chairs as far as the door's bearing, and out through the barn door. Clear of the
  // chair pushed back behind it and of the neighbours either side.
  const sat = new Vector3(0, 0, CHAIR_DEPTH);
  const side = Math.sign(seatAngle(seat) - DOOR_ANGLE); // the seat's +x points the way round away from the door
  const behind = new Vector3(side * 0.78, 0, -1);
  const behindAt = place.localToWorld(behind.clone());
  const from = Math.atan2(behindAt.x, behindAt.z);
  const steps = Math.round(Math.max(0, DOOR_ANGLE - from) / ARC_STEP);
  const around = Array.from({ length: steps }, (_, i) => {
    const angle = MathUtils.lerp(from, DOOR_ANGLE, (i + 1) / steps);
    return new Vector3(Math.sin(angle) * WALKWAY, 0, Math.cos(angle) * WALKWAY);
  });
  const toDoor = [...around, ...THROUGH_DOOR].map((point) => place.worldToLocal(point.clone()));
  const wayOut = new CatmullRomCurve3([sat, new Vector3(side * 0.68, 0, 0.2), behind, ...toDoor]);
  const lengths = wayOut.getLengths();
  const behindChair = lengths[Math.round((lengths.length - 1) * 2 / (wayOut.points.length - 1))] / lengths.at(-1);

  const horses = new Set(); // the sitter, and any horse still on its way out
  const walking = new Set();
  const walkerAt = new Vector3();
  let sitter = null;
  let hat = seat; // which of PLAYER_HATS the sitter wears
  let hatSwap = null;
  let mood = 'idle';
  let script = Promise.resolve();
  let scripted = 0;
  let time = 0;
  let idleAt = 0;
  let gaze = null;
  let glancing = null;
  let glanceUntil = 0;
  let nextSlurp = Infinity;
  let drinkingUntil = 0;
  let away = false; // its horse is out of its chair, going for the dealer

  // One thing at a time: a horse in a tantrum finishes it before anything else happens in its seat. Moods
  // the table asks for meanwhile wait until it is done.
  function then(step) {
    scripted++;
    script = script.then(step).catch(console.error).then(() => {
      if (!--scripted) sitter?.setMood(mood);
    });
  }

  function heading(path, along, backward) {
    const direction = path.getTangentAt(along);
    return backward ? Math.atan2(-direction.x, -direction.z) : Math.atan2(direction.x, direction.z);
  }

  function turn(horse, to) {
    const from = horse.root.rotation.y;
    const shortWay = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return tween({ seconds: WALK.turn, easing: ease.inOut, update: (k) => { horse.root.rotation.y = from + shortWay * k; } });
  }

  // Walks `path` from one end to the other: the way out runs from the chair (0) to the door (1).
  async function walk(horse, path, from, to) {
    const backward = to < from;
    await turn(horse, heading(path, from, backward));
    horse.walk(true);
    walking.add(horse);
    await tween({
      seconds: path.getLength() / WALK.speed,
      easing: ease.linear,
      update: (k) => {
        const along = MathUtils.lerp(from, to, k);
        path.getPointAt(along, horse.root.position);
        horse.root.rotation.y = heading(path, along, backward);
      },
    });
    walking.delete(horse);
    horse.walk(false);
  }

  function moveChair(slide, delay = 0) {
    const from = chair.position.z;
    wait(delay).then(() => cue('chairScrape'));
    return tween({ seconds: WALK.rise, delay, update: (k) => { chair.position.z = MathUtils.lerp(from, slide, k); } });
  }

  async function goOut(horse) {
    horse.stand(true);
    await moveChair(PUSHED_BACK);
    await walk(horse, wayOut, 0, 1);
    horse.root.visible = false;
  }

  // In from the door; the chair comes out as the horse reaches it.
  async function comeIn(horse) {
    wayOut.getPointAt(1, horse.root.position);
    horse.root.rotation.y = heading(wayOut, 1, true);
    horse.root.visible = true;
    horse.stand(true);
    horse.settle();
    moveChair(PUSHED_BACK, WALK.turn + (1 - behindChair) * wayOut.getLength() / WALK.speed);
    await walk(horse, wayOut, 1, 0);
    await turn(horse, 0);
    horse.stand(false);
    await moveChair(0);
    if (horse !== sitter) return; // its player left while it was on its way in
    drink.arrive(false);
    tell(seat, 'arrived');
  }

  // From where the horse stands in the room (in the seat's own frame), round the outside of the table the
  // shorter way to beside its chair lying on its back: the path, where it ends, and which side of the chair
  // that is. The seat's +x is the way round toward lower seat angles.
  function wayBack(start) {
    const from = bearing(place.localToWorld(start.clone()));
    const sweep = (side) => shortest(bearing(place.localToWorld(besideChair(side))) - from);
    const side = sweep(1) > 0 ? 1 : -1;
    const to = from + sweep(side);
    const steps = Math.max(2, Math.round(Math.abs(to - from) / ARC_STEP));
    const around = Array.from({ length: steps - 1 }, (_, i) => {
      const angle = MathUtils.lerp(from, to, (i + 1) / steps);
      return place.worldToLocal(new Vector3(Math.sin(angle) * WALKWAY, 0, Math.cos(angle) * WALKWAY));
    });
    return { side, path: new CatmullRomCurve3([start.clone(), ...around, besideChair(side)]) };
  }

  // Back from a fight: round the table, the chair stood back up, and down into it.
  async function comeHome(horse) {
    const { side, path } = wayBack(horse.root.position);
    await walk(horse, path, 0, 1);
    await turn(horse, -side * Math.PI / 2);
    cue('chairScrape');
    await tip(chair, 0, BRAWL.rightChair, ease.inOut);
    await walk(horse, new CatmullRomCurve3([besideChair(side), new Vector3(side * 0.68, 0, 0.2), sat]), 0, 1);
    await turn(horse, 0);
    horse.stand(false);
    await moveChair(0);
  }

  // Plays a furious gesture that hits the table at each of `moments`, telling `hit` which one as it lands.
  async function hitTable(horse, gesture, moments, hit) {
    horse.setMood('angry'); // the tantrum ends in the angry mood's pose, and hands over to it only from inside it
    horse.act(gesture);
    let done = 0;
    for (const [n, at] of moments.entries()) {
      await wait((at - done) * GESTURE_SECONDS[gesture]);
      done = at;
      hit(n);
    }
    await wait((1 - done) * GESTURE_SECONDS[gesture]);
  }

  // Seconds until the horse in the chair is free to answer the table; Infinity if it is in no state to.
  function freeIn() {
    if (!sitter || scripted || !AT_EASE.has(mood)) return Infinity;
    return Math.max(0, idleAt - time);
  }

  function act(name, about) {
    if (away) return;
    sitter.act(name);
    idleAt = time + GESTURE_SECONDS[name];
    if (about) glance(about, GESTURE_SECONDS[name]);
  }

  function glance(point, seconds) {
    glancing = point;
    glanceUntil = time + seconds;
  }

  // `anyway` has the horse go for its pint even when there is nothing in it to drink.
  function slurp(anyway) {
    if (!drink.full && !anyway) return;
    const full = drink.full;
    act('slurp');
    drinkingUntil = idleAt;
    if (full) wait(GESTURE_SECONDS.slurp * DRINK.sipAt).then(drink.sip);
  }

  // Off with the old hat in a hat tip, and the new one on as it comes back down. A horse busy with something
  // else just has the new hat on its head.
  function wearHat(next) {
    const horse = sitter;
    hat = next;
    if (scripted || away || walking.has(horse)) {
      horse.wearHat(PLAYER_HATS[next]());
      return;
    }
    act('hatTip');
    const swap = (hatSwap = wait(GESTURE_SECONDS.hatTip * HAT_OFF));
    swap.then(() => {
      if (hatSwap === swap && sitter === horse && hat === next) horse.wearHat(PLAYER_HATS[next]());
    });
  }

  function slurpLater() {
    nextSlurp = time + MathUtils.randFloat(DRINK.soonest, DRINK.latest);
  }

  return {
    drink,
    get horse() {
      return sitter;
    },
    // The pint is at the horse's lips, out of harm's way.
    get drinking() {
      return time < drinkingUntil;
    },
    get freeIn() {
      return freeIn();
    },
    // Its horse is out of its chair, going for the dealer or on its way back.
    get away() {
      return away;
    },
    // Where a horse of this seat is walking, if one is on its feet and on the move.
    get walker() {
      for (const horse of walking) return horse.root.getWorldPosition(walkerAt);
      return null;
    },
    act,
    glance,
    slurp,
    // Where the horse looks when nothing else catches its eye: a point, or its own cards with null.
    look(point) {
      gaze = point;
    },
    feel(name) {
      mood = name;
      if (!scripted) sitter.setMood(name);
    },
    // A player takes the seat, wearing hat number `wearing`. `already` puts the horse straight in the chair, for
    // a table joined mid-game.
    sit(already, wearing = seat) {
      const horse = createPlayerHorse(seat, wearing);
      hat = wearing;
      horse.root.position.copy(sat);
      horse.root.visible = already;
      place.add(horse.root);
      horses.add(horse);
      sitter = horse;
      mood = 'idle';
      slurpLater();
      if (already) drink.arrive(true);
      else then(() => comeIn(horse));
    },
    get hat() {
      return hat;
    },
    wearHat(next) {
      if (sitter && next !== hat && PLAYER_HATS[next]) wearHat(next);
    },
    // What its player asked of it from the buttons: a pull at the Malört, a joint, a bump, or the opposable hoof at the
    // dealer, or a banana thrown at it. A horse that is out of its chair or in the middle of a fit has more pressing business.
    emote(action) {
      if (!sitter || scripted || away) return false;
      if (action === 'malort') slurp(true);
      else if (action === 'smoke') {
        if (!sitter.smoking) act('smoke'); // pressed again, it finishes the one it has lit
      } else if (action === 'ketamine') act('bump');
      else if (action === 'flipOff') act('flipOff');
      else if (action === 'banana') act('throwBanana');
      else return false;
      return true;
    },
    // A wave goodbye to the table, and off.
    leave() {
      const horse = sitter;
      const parting = mood;
      sitter = null;
      then(async () => {
        if (parting === 'asleep') horse.setMood('idle');
        horse.act('greet');
        tell(seat, 'goodbye');
        await wait(GESTURE_SECONDS.greet);
        drink.leave();
        await goOut(horse);
        place.remove(horse.root);
        horses.delete(horse);
        await moveChair(0);
      });
    },
    // A big loss: three slams on the table, each harder than the last, and a fit, in the chair.
    tantrum() {
      const horse = sitter;
      mood = 'angry';
      then(async () => {
        await hitTable(horse, 'tantrum', TANTRUM_SLAMS, (slam) => tell(seat, 'slammed', slam));
        tell(seat, 'calmedDown');
      });
    },
    // A loss taken out on the table, in the chair, by one of the OUTBURSTS.
    outburst(gesture) {
      const horse = sitter;
      const bangs = OUTBURSTS[gesture];
      mood = 'angry';
      then(() => hitTable(horse, gesture, bangs.map(({ at }) => at), (n) => tell(seat, 'banged', bangs[n].strength)));
    },
    // Lost everything: over backward, chair and all.
    faint() {
      const horse = sitter;
      then(async () => {
        horse.setMood('outCold');
        horse.act('twitch');
        cue('chairFall');
        await tip(place, TIPPED_OVER, WALK.fall, ease.back);
        cue('thud');
        tell(seat, 'fainted');
        await wait(WALK.outCold);
        horse.setMood('idle');
        await tip(place, 0, WALK.rise * 2, ease.inOut);
      });
    },
    // Lost too often in a row: up out of the chair, which goes over backward, and `fight(horse)` plays out going for
    // the dealer, resolving once the horse is free to come back to its chair. Whatever the table asks of the
    // seat meanwhile, its bets and its cards included, goes on without it.
    attack(fight) {
      const horse = sitter;
      mood = 'angry';
      away = true;
      then(async () => {
        horse.setMood('angry');
        horse.stand(true);
        walking.add(horse);
        moveChair(PUSHED_BACK);
        cue('chairFall');
        tip(chair, TIPPED_OVER, WALK.fall, ease.back);
        await wait(BRAWL.rise);
        moveInto(scene, horse.root);
        await fight(horse);
        moveInto(place, horse.root);
        await comeHome(horse);
        away = false;
        tell(seat, 'calmedDown');
      });
    },
    // The same, but it goes for the dealer from where it stands: up in front of its chair, where `fight(horse)` plays
    // out, and back down into it.
    standUp(fight) {
      const horse = sitter;
      mood = 'angry';
      away = true;
      then(async () => {
        horse.setMood('angry');
        horse.stand(true);
        walking.add(horse);
        await moveChair(PUSHED_BACK / 2);
        await fight(horse);
        walking.delete(horse);
        await turn(horse, 0);
        horse.stand(false);
        await moveChair(0);
        away = false;
        tell(seat, 'calmedDown');
      });
    },
    // Blackjack: up out of the chair with both arms in the air.
    leap() {
      const horse = sitter;
      then(async () => {
        horse.stand(true);
        horse.act('touchdown');
        await moveChair(PUSHED_BACK / 2, 0);
        await wait(GESTURE_SECONDS.touchdown - 2 * WALK.rise);
        horse.stand(false);
        await moveChair(0, 0);
      });
    },
    // `walker` is any horse on the move in the room, which every head turns to follow.
    update(now, dt, walker) {
      time = now;
      for (const horse of horses) horse.update(now, dt);
      if (!sitter || scripted) return;
      sitter.watch(walker ?? (time < glanceUntil ? glancing : gaze));
      if (time < nextSlurp) return;
      if (freeIn() === 0 && !sitter.acting) slurp();
      slurpLater();
    },
  };
}

// Where a horse coming round the table on `side` stands beside its chair lying on its back, in the seat's frame.
function besideChair(side) {
  return new Vector3(side * 0.78, 0, -1);
}

// Hands a horse standing upright over to another frame, keeping where it is and which way it faces.
function moveInto(frame, root) {
  frame.attach(root);
  const facing = new Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  root.rotation.set(0, Math.atan2(facing.x, facing.z), 0);
}

// Tips a chair, or a chair with its horse, about its back feet.
export function tip(group, to, seconds, easing) {
  const from = group.rotation.x;
  return tween({ seconds, easing, update: (k) => { group.rotation.x = MathUtils.lerp(from, to, k); } });
}

function shortest(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// The angle round the room from +Z toward +X.
function bearing({ x, z }) {
  return Math.atan2(x, z);
}
