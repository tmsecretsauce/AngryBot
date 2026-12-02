// Things sent flying off the table: thrown, tumbling through the air, bouncing, and sliding to rest on the
// felt or the floor wherever they come down.

import { MathUtils, Vector3 } from 'three';
import { TANTRUM } from '../tuning.js';
import { PINT_RADIUS } from './drinks.js';
import { ROOM, TABLE } from './layout.js';
import { RAIL_TOP, UNDERSIDE } from './table.js';

export const GRAVITY = 9.8;
const HALF_A_HEAD = 0.13;
const UPTURNED_TOP = RAIL_TOP - UNDERSIDE; // the apron's underside, with the table lying upside down on its rail
const SETTLED = 0.05; // metres a second: slower than this, a thing has come to rest
const BUMPER_BOUNCE = 0.55; // how much of its speed into a bumper a thing keeps coming off it
const offset = new Vector3();

// Where the table is, for what lands on it: standing in its place, or lying upturned somewhere.
export const TABLE_STANDING = { x: 0, z: 0, upturned: false };

// How each kind of thing flies and lies. `lift` is how far its origin sits above what it rests on;
// `lies` turns it, once it has stopped bouncing, into the way it ends up lying.
const KINDS = {
  card: { bounce: 0.2, grip: 3, drag: 2.2, lift: 0.003, lies: (turn) => { turn.x = toHalfTurn(turn.x); turn.z = toHalfTurn(turn.z); } },
  banana: { bounce: 0.35, grip: 5, drag: 0.1, lift: 0, lies: (turn) => { turn.x = 0; turn.z = 0; } },
  pint: { bounce: 0.3, grip: 2.5, drag: 0.05, lift: PINT_RADIUS, lies: (turn) => { turn.x = 0; turn.z = Math.sign(turn.z || 1) * Math.PI / 2; } },
  head: { bounce: 0.35, grip: 4, drag: 0.05, lift: HALF_A_HEAD, lies: (turn) => { turn.x = 0; turn.z = Math.sign(turn.z || 1) * Math.PI / 2; } },
  box: { bounce: 0.15, grip: 6, drag: 0.05, lift: 0, lies: (turn) => { turn.x = 0; turn.z = 0; } },
};

export function createMess() {
  const flying = new Map(); // object → its flight
  let table = TABLE_STANDING;
  let bumpers = [];

  // Throws `object` (a 'card', 'banana', 'pint', 'head' or 'box') with `velocity` and `spin` (radians a second about
  // x, y, z). Resolves once it lies still.
  function toss(object, kind, velocity, spin) {
    still(object);
    return new Promise((landed) => flying.set(object, { kind: KINDS[kind], velocity, spin, landed }));
  }

  // Glances a flying thing off any bumper it has run into.
  function bump(object, { velocity, spin }) {
    for (const bumper of bumpers) {
      const away = offset.subVectors(object.position, bumper.center);
      const gap = away.length();
      if (gap >= bumper.radius || gap === 0) continue;
      away.divideScalar(gap);
      const into = velocity.dot(away);
      if (into >= 0) continue;
      object.position.addScaledVector(away, bumper.radius - gap);
      velocity.addScaledVector(away, -(1 + BUMPER_BOUNCE) * into);
      spin.randomDirection().multiplyScalar(-into * 8);
      bumper.hit?.(-into);
    }
  }

  // Stops a thing where it is, if it is flying.
  function still(object) {
    flying.get(object)?.landed();
    flying.delete(object);
  }

  function update(dt) {
    for (const [object, flight] of flying) {
      if (bumpers.length) bump(object, flight);
      if (move(object, flight, table, dt)) continue;
      flying.delete(object);
      flight.landed();
    }
  }

  // Throws everything in `things` that lies within `reach` of `from` away from it, at up to `speed` across
  // and `lift` up, harder the nearer it is, straying from straight away over `spread` radians.
  function scatter(things, from, reach, speed, lift, spread = TANTRUM.spread) {
    for (const { object, kind, thrown } of things) {
      const away = object.position.clone().sub(from).setY(0);
      const near = 1 - away.length() / reach;
      if (near <= 0) continue;
      const force = (0.35 + 0.65 * near) * MathUtils.randFloat(0.6, 1.2);
      const heading = Math.atan2(away.x, away.z) + MathUtils.randFloatSpread(spread);
      const velocity = new Vector3(Math.sin(heading) * speed * force, lift * force, Math.cos(heading) * speed * force);
      const spin = new Vector3().randomDirection().multiplyScalar(TANTRUM.spin * MathUtils.randFloat(0.3, 1));
      const landed = toss(object, kind, velocity, spin);
      thrown?.(landed);
    }
  }

  return {
    toss,
    still,
    scatter,
    update,
    // Where the table is now: TABLE_STANDING, { x, z, upturned: true } where it lies upside down, or null
    // while it is in the air.
    set table(where) {
      table = where;
    },
    // Spheres that flying things glance off: { center, radius, hit(speed) }, kept up to date by whoever set them.
    set bumpers(list) {
      bumpers = list;
    },
  };
}

// Whether a point is over the table, lying as `table` says.
export function overTable({ x, z }, table = TABLE_STANDING) {
  return onTable(x, z, table);
}

// One step of a flight. Returns false once the thing lies still.
function move(object, { kind, velocity, spin }, table, dt) {
  const at = object.position;
  const floor = groundUnder(at, table) + kind.lift; // what was under it before this step, so it cannot fall through the felt
  velocity.y -= GRAVITY * dt;
  velocity.multiplyScalar(1 - kind.drag * dt);
  at.addScaledVector(velocity, dt);
  object.rotation.x += spin.x * dt;
  object.rotation.y += spin.y * dt;
  object.rotation.z += spin.z * dt;
  bounceOffWalls(at, velocity);
  if (at.y > floor) return true;

  at.y = floor;
  if (-velocity.y > 1) {
    velocity.y *= -kind.bounce;
    velocity.x *= 0.6;
    velocity.z *= 0.6;
    spin.multiplyScalar(0.5);
    return true;
  }
  // Down for good: it slides to a stop, settling into the way it lies.
  velocity.y = 0;
  spin.set(0, spin.y * (1 - 6 * dt), 0);
  const speed = Math.hypot(velocity.x, velocity.z);
  const slowed = Math.max(0, speed - kind.grip * dt);
  velocity.multiplyScalar(speed ? slowed / speed : 0);
  const resting = object.rotation.clone();
  kind.lies(resting);
  object.rotation.x = MathUtils.damp(object.rotation.x, resting.x, 14, dt);
  object.rotation.z = MathUtils.damp(object.rotation.z, resting.z, 14, dt);
  if (slowed > SETTLED || Math.abs(object.rotation.x - resting.x) + Math.abs(object.rotation.z - resting.z) > 0.01) return true;
  object.rotation.x = resting.x;
  object.rotation.z = resting.z;
  return false;
}

// What a point at or above the table's top comes down on: the felt or the padded rail, the underside of the
// table lying upturned, or else the floor.
function groundUnder({ x, y, z }, table) {
  if (!table || !onTable(x, z, table)) return 0;
  const top = table.upturned ? UPTURNED_TOP : TABLE.height;
  if (y < top - 0.02) return 0;
  if (table.upturned) return top;
  return Math.hypot(x, z) > TABLE.radius - TABLE.rail && z > 0 ? RAIL_TOP : TABLE.height;
}

// The table's outline, which lying upside down turns over about its own length and so keeps its shape.
function onTable(x, z, table) {
  const across = x - table.x;
  const along = z - table.z;
  const fromMiddle = Math.hypot(across, Math.max(along, 0));
  return along >= -TABLE.dealerDepth && Math.abs(across) <= TABLE.radius && fromMiddle <= TABLE.radius;
}

function bounceOffWalls(at, velocity) {
  if (at.x < ROOM.west + 0.1 || at.x > ROOM.east - 0.1) velocity.x *= -0.4;
  if (at.z < ROOM.north + 0.1 || at.z > ROOM.south - 0.1) velocity.z *= -0.4;
  if (at.y > ROOM.wallHeight - 0.1 && velocity.y > 0) velocity.y *= -0.4;
  at.x = MathUtils.clamp(at.x, ROOM.west + 0.1, ROOM.east - 0.1);
  at.z = MathUtils.clamp(at.z, ROOM.north + 0.1, ROOM.south - 0.1);
  at.y = Math.min(at.y, ROOM.wallHeight - 0.1);
}

function toHalfTurn(angle) {
  return Math.round(angle / Math.PI) * Math.PI;
}
