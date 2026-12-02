// Still losing after the last dealer was killed for it, and a horse goes for this one: the table heaved over and hurled
// against the north wall with everything on it flying, a charge across the bare floor, a beating that ends with the
// dealer on its back, and the table heaved back onto its feet exactly where it stood.

import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { effects } from '../settings.js';
import { BRAWL, GESTURE_SECONDS, TANTRUM, WALK } from '../tuning.js';
import { cue } from './cues.js';
import { overTheEdge } from './dealing.js';
import { FLIP_HEAVE, FLIP_LIFT, FLIP_STANCE, PUMMEL_BLOWS, PUMMEL_STANCE } from './gestures.js';
import { DEALER, ROOM, TABLE, seatAngle, seatPoint } from './layout.js';
import { TABLE_STANDING, overTable } from './mess.js';
import { TIPPED_OVER, tip } from './seat.js';
import { RAIL_TOP } from './table.js';
import { ease, tween, wait } from './tween.js';

const MIDDLE = new Vector3(0, 0.6, 0.3); // about where the table's weight is, which it tumbles about
const UP = new Vector3(0, 1, 0);
// Where the table stands and how it is turned: tumbled end over end, then spun about the upright.
const STANDING = { at: new Vector3(), tumble: 0, spin: 0 };
const BACK_ON_ITS_FEET = { at: new Vector3(), tumble: -2 * Math.PI, spin: 0 };
// Round the table's outline on the floor, from its middle: the player side's half circle and the dealer's corners.
const FOOTPRINT = [
  ...Array.from({ length: 13 }, (_, i) => new Vector3(0, 0, TABLE.radius).applyAxisAngle(UP, (i / 12 - 0.5) * Math.PI)),
  new Vector3(-TABLE.radius, 0, -TABLE.dealerDepth),
  new Vector3(TABLE.radius, 0, -TABLE.dealerDepth),
];
const AGAINST_THE_WALL = ROOM.north + BRAWL.wallGap + TABLE.dealerDepth;
const FACING_THE_DEALER = Math.PI;
const IN_FRONT_OF_THE_DEALER = DEALER.chair.clone().setZ(DEALER.chair.z + PUMMEL_STANCE);

// `table` is the table's group, `dealerSeat` the dealer in its chair, hinged on the chair's back feet, and
// `dealer` its hooves and moods: { act(gesture), feel(mood), daze() }. `looseThings(tableStands)` is what lies
// on the table to be sent flying, and `grabPints(seat)` has the horses furthest from `seat` save their pints.
export function createBrawl(scene, { stage, table, dealerSeat, dealer, seats, cards, mess, looseThings, grabPints }) {
  const loose = table.userData.loose;
  const [shoe] = loose;
  const homes = new Map(); // each loose part of the table → where it sits on the table, in the room
  let over = Promise.resolve();
  let tableStands = true;

  // `seat`'s horse goes for the dealer, while the furthest horses snatch up their pints.
  function start(seat) {
    over = new Promise((settled) => {
      seats[seat].attack((horse) => fight(seat, horse, settled).catch((error) => {
        settled();
        throw error;
      }));
    });
    grabPints(seat);
  }

  // Resolves once the horse is free to go back to its chair; `settled` is called once the table is back on its
  // feet with everything on it, and the dealer back in its chair.
  async function fight(seat, horse, settled) {
    const side = seatAngle(seat) < 0 ? 1 : -1; // the table goes to the far side of the room from the horse
    const upturned = { at: new Vector3(side * BRAWL.landingX, RAIL_TOP, AGAINST_THE_WALL), tumble: -Math.PI, spin: side * Math.PI };
    const lying = { x: upturned.at.x, z: upturned.at.z, upturned: true };

    horse.walk(true);
    await travel(horse, seatPoint(seat, FLIP_STANCE, 0), WALK.speed, horse.root.rotation.y);
    horse.walk(false);
    rememberHomes();
    wait(FLIP_LIFT * GESTURE_SECONDS.flipTable).then(() => dealer.act('recoil'));
    await flip(horse, TABLE_STANDING, onTheTable());
    const crashed = throwOver(seat, upturned, lying);
    await followThrough();
    horse.charge(true);
    await travel(horse, IN_FRONT_OF_THE_DEALER, WALK.charge, FACING_THE_DEALER);
    horse.charge(false);
    await beat(horse);

    horse.act('dustOff');
    const stance = backStance(upturned, side);
    await turn(horse, bearing(horse.root.position, stance));
    horse.walk(true);
    await travel(horse, stance, WALK.speed, bearing(stance, upturned.at));
    horse.walk(false);
    await crashed;
    await flip(horse, lying);
    throwBack(upturned).catch(console.error).then(settled);
    await followThrough();
  }

  // Into the flip: the hooves take the near edge of the table, lying as `lying` says, and lift it with them, the
  // table tipping on its far side with whatever is on it, until it leaves them.
  async function flip(horse, lying, riders = []) {
    horse.act('flipTable');
    await wait(FLIP_LIFT * GESTURE_SECONDS.flipTable);
    const facing = new Vector3(Math.sin(horse.root.rotation.y), 0, Math.cos(horse.root.rotation.y));
    const pivot = farSide(horse.root.position, facing, lying);
    const axis = new Vector3().crossVectors(UP, facing);
    const tilt = new Quaternion();
    const moving = [table, ...riders].map((object) => ({ object, at: object.position.clone(), turn: object.quaternion.clone() }));
    await tween({
      seconds: (FLIP_HEAVE - FLIP_LIFT) * GESTURE_SECONDS.flipTable,
      easing: (k) => k ** 1.3,
      update: (k) => {
        tilt.setFromAxisAngle(axis, BRAWL.heaveTilt * k);
        for (const { object, at, turn } of moving) {
          object.position.copy(at).sub(pivot).applyQuaternion(tilt).add(pivot);
          object.quaternion.copy(tilt).multiply(turn);
        }
      },
    });
  }

  // What lies loose on the table and tips with it.
  function onTheTable() {
    const pintsAtLips = seats.filter((seat) => seat.drinking && seat.drink.throwable).map(({ drink }) => drink.glass);
    return [...looseThings().map(({ object }) => object), ...pintsAtLips];
  }

  // Over and away, everything on it flying, the dealer ducking under it and the table recoiling, and down upside
  // down against the north wall. The dealer has already sat back from it as it came up.
  function throwOver(seat, upturned, lying) {
    cue('tableFlip');
    stage.punch(BRAWL.heaveShake);
    dealer.act('cower');
    flinch(seats, 'recoil');
    tableStands = false;
    mess.table = null;
    sendFlying(seatPoint(seat, TABLE.radius));
    return hurl(STANDING, upturned, BRAWL.over).then(() => {
      cue('tableCrash');
      stage.punch(BRAWL.crashShake);
      mess.table = lying;
    });
  }

  // Back over and onto its feet where it stood, and everything that belongs on it put back.
  function throwBack(upturned) {
    mess.table = null;
    return hurl(upturned, BACK_ON_ITS_FEET, BRAWL.back).then(() => {
      table.rotation.set(0, 0, 0);
      cue('tableSet');
      stage.punch(BRAWL.setShake);
      mess.table = TABLE_STANDING;
      tableStands = true;
      shoveOutFromUnder();
      return Promise.all([putBack(), dealerUp()]);
    });
  }

  // The table through the air from pose `from`, as far as the hooves had tipped it from there, to pose `to`, the
  // way `throwing` says: up and level, carried across flat, and turned over and spun only where there is room
  // for it to stand on end, then down where it lands. It goes sideways and along the room sooner or later, so it
  // rises clear of the dealer before going over, passes the dealer's head between its legs, and keeps clear of
  // the dealer on the floor.
  function hurl(from, to, throwing) {
    const tipped = table.quaternion.clone().multiply(turnOf(from).invert());
    const start = MIDDLE.clone().applyQuaternion(table.quaternion).add(table.position);
    const end = MIDDLE.clone().applyQuaternion(turnOf(to)).add(to.at);
    const level = new Quaternion();
    const middle = new Vector3();
    return tween({
      seconds: throwing.seconds,
      easing: ease.linear,
      update: (k) => {
        const turned = MathUtils.smoothstep(k, ...throwing.turning);
        const tumble = MathUtils.lerp(from.tumble, to.tumble, turned);
        const spin = MathUtils.lerp(from.spin, to.spin, turned);
        table.quaternion.slerpQuaternions(tipped, level, ease.out(Math.min(1, k / throwing.up))).multiply(turnOf({ tumble, spin }));
        middle.set(MathUtils.lerp(start.x, end.x, k ** throwing.sideways), 0, MathUtils.lerp(start.z, end.z, k ** throwing.along));
        middle.y = heightAt(k, start.y, end.y, throwing);
        table.position.copy(MIDDLE).applyQuaternion(table.quaternion).negate().add(middle);
      },
    }).then(() => {
      table.position.copy(to.at);
      table.quaternion.copy(turnOf(to));
    });
  }

  function rememberHomes() {
    for (const part of loose) homes.set(part, { parent: part.parent, position: part.getWorldPosition(new Vector3()), quaternion: part.getWorldQuaternion(new Quaternion()) });
  }

  // Everything on the table flies away from the hooves, harder than any tantrum: the cards, the bananas, the
  // pints, the shoe, the discard rack and the bank, and a shower of cards out of the shoe.
  function sendFlying(hooves) {
    for (const part of loose) scene.attach(part);
    const parts = loose.map((object) => ({ object, kind: object.userData.value ? 'banana' : 'box' }));
    mess.scatter([...looseThings(over), ...parts], hooves, BRAWL.reach, BRAWL.speed, BRAWL.lift, BRAWL.spread);
    dropPints();
    burstShoe(hooves);
  }

  // A pint at its horse's lips is not thrown, but the rail goes from under it and it drops.
  function dropPints() {
    for (const { drink } of seats.filter((seat) => seat.drinking && seat.drink.throwable)) {
      drink.knockOver(mess.toss(drink.glass, 'pint', new Vector3(), new Vector3(0, 0, MathUtils.randFloatSpread(4))), over);
    }
  }

  function burstShoe(hooves) {
    const mouth = shoe.localToWorld(new Vector3(0, 0.1, 0.15));
    const away = mouth.clone().sub(hooves).setY(0).normalize();
    for (const card of cards.spill(Math.round(BRAWL.shower * effects()), mouth)) {
      const velocity = new Vector3().randomDirection();
      velocity.y = Math.abs(velocity.y) + 0.6;
      velocity.addScaledVector(away, 0.6).multiplyScalar(BRAWL.showerSpeed * MathUtils.randFloat(0.4, 1.1));
      mess.toss(card, 'card', velocity, new Vector3().randomDirection().multiplyScalar(TANTRUM.spin));
    }
  }

  // Whatever lies on the floor where the table comes down shoots out from under it.
  function shoveOutFromUnder() {
    for (const { object, kind } of looseThings().filter((thing) => thing.kind !== 'pint')) {
      if (object.position.y > TABLE.height / 2 || !overTable(object.position)) continue;
      const out = object.position.clone().setY(0).normalize().multiplyScalar(BRAWL.shove).setY(BRAWL.shove / 4);
      mess.toss(object, kind, out, new Vector3(0, MathUtils.randFloatSpread(8), 0));
    }
  }

  // The shoe, the discard rack and the bank, with its bananas, back where they sat on the table.
  async function putBack() {
    await Promise.all(loose.map((part, n) => {
      mess.still(part);
      return flyHome(part, homes.get(part), n * BRAWL.tidyGap);
    }));
    for (const part of loose) homes.get(part).parent.attach(part);
  }

  function flyHome(part, home, delay) {
    const from = part.position.clone();
    const fromTurn = part.quaternion.clone();
    const lift = 0.3 + Math.max(0, TABLE.height - from.y);
    return tween({
      seconds: BRAWL.tidy,
      delay,
      easing: ease.inOut,
      update: (k) => {
        overTheEdge(part.position, from, home.position, k, lift);
        part.quaternion.slerpQuaternions(fromTurn, home.quaternion, k);
      },
    });
  }

  // The blows land, the table winces, and the last one puts the dealer on its back, chair and all.
  async function beat(horse) {
    horse.act('pummel');
    dealer.act('beaten');
    let done = 0;
    for (const [n, { at, strength }] of PUMMEL_BLOWS.entries()) {
      await wait((at - done) * GESTURE_SECONDS.pummel);
      done = at;
      cue('blow', strength);
      stage.punch(BRAWL.blowShake * strength);
      flinch(seats, 'wince', BRAWL.wincing);
      if (n === PUMMEL_BLOWS.length - 1) floorDealer();
    }
    await wait((1 - done) * GESTURE_SECONDS.pummel);
  }

  async function floorDealer() {
    dealer.feel('outCold');
    cue('chairFall');
    await tip(dealerSeat, TIPPED_OVER, WALK.fall, ease.back);
    cue('thud');
  }

  function dealerUp() {
    dealer.daze();
    return tip(dealerSeat, 0, BRAWL.getUp, ease.inOut);
  }

  return {
    start,
    // Resolves once the table is back on its feet after the latest fight.
    get over() {
      return over;
    },
    get tableStands() {
      return tableStands;
    },
  };
}

// Every horse at the table in a state to, or only some by `chance`, flinching at once at what just happened.
export function flinch(seats, gesture, chance = 1) {
  for (const seat of seats) {
    if (seat.horse && seat.freeIn < Infinity && !seat.drinking && Math.random() < chance) seat.act(gesture);
  }
}

// Where the horse stands to heave the upturned table back: at its edge on the room side, off the line home so
// the table flies past it.
function backStance({ at }, side) {
  const home = new Vector3(-at.x, 0, -at.z).normalize();
  const outward = new Vector3(side * home.z, 0, -side * home.x);
  const off = home.multiplyScalar(Math.cos(BRAWL.besideAngle)).addScaledVector(outward, Math.sin(BRAWL.besideAngle));
  return new Vector3(at.x, 0, at.z).addScaledVector(off, FLIP_STANCE);
}

// Moves a horse straight to `to` at `speed`, turning as it goes to face `facing` when it gets there.
export function travel(horse, to, speed, facing) {
  const { root } = horse;
  const from = root.position.clone();
  const fromTurn = root.rotation.y;
  const turnBy = shortest(facing - fromTurn);
  return tween({
    seconds: from.distanceTo(to) / speed,
    easing: ease.linear,
    update: (k) => {
      root.position.lerpVectors(from, to, k);
      root.rotation.y = fromTurn + turnBy * k;
    },
  });
}

export function turn(horse, to) {
  const from = horse.root.rotation.y;
  const by = shortest(to - from);
  return tween({ seconds: WALK.turn, easing: ease.inOut, update: (k) => { horse.root.rotation.y = from + by * k; } });
}

// The rest of the flip, after the table has gone.
function followThrough() {
  return wait((1 - FLIP_HEAVE) * GESTURE_SECONDS.flipTable);
}

// The way a horse at `from` faces to look at `to`.
export function bearing(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function shortest(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// The line the table tips about as its near edge is lifted: as far along `facing` as the table, lying as
// `lying` says, reaches, on the horse's own line, and `BRAWL.tipHeight` up, so the far edge barely moves.
function farSide(from, facing, lying) {
  const middle = new Vector3(lying.x, 0, lying.z);
  const reach = Math.max(...FOOTPRINT.map((corner) => corner.clone().add(middle).dot(facing)));
  return from.clone().setY(BRAWL.tipHeight).addScaledVector(facing, reach - from.dot(facing));
}

function turnOf({ tumble, spin }) {
  return new Quaternion().setFromEuler(new Euler(tumble, spin, 0, 'YXZ'));
}

// How high the table's middle is `k` of the way through a throw from `from` to `to`.
function heightAt(k, from, to, { height, up, down }) {
  if (k < up) return MathUtils.lerp(from, height, ease.out(k / up));
  if (k < down) return height;
  const falling = (k - down) / (1 - down);
  return MathUtils.lerp(height, to, falling * falling);
}
