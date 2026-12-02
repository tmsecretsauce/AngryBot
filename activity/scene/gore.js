// Blood: drops in the air, and the stains they leave on the floor, the walls and the table, which dry up and go after
// a while.

import {
  CanvasTexture, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion,
  SRGBColorSpace, Vector3,
} from 'three';
import { effects } from '../settings.js';
import { GORE } from '../tuning.js';
import { ROOM, TABLE } from './layout.js';
import { GRAVITY, overTable } from './mess.js';
import { seededRandom } from './random.js';

const DROPS = 420;
const STAINS = 260;
const FACING = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const CLEAR_OF_WALL = 0.02; // the panelling stands a little proud of the plaster

export function createGore(scene) {
  const blood = new MeshStandardMaterial({ color: '#a00d12', roughness: 0.18 });
  const drops = instances(new IcosahedronGeometry(1, 1), blood, DROPS);
  drops.castShadow = true;
  const stained = new MeshStandardMaterial({
    map: paintStain(), roughness: 0.22, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const stains = instances(new PlaneGeometry(2, 2), stained, STAINS);
  stains.receiveShadow = true;
  scene.add(drops, stains);

  const flying = Array.from({ length: DROPS }, () => ({ at: new Vector3(), velocity: new Vector3(), size: 0, alive: false }));
  const lying = Array.from({ length: STAINS }, () => ({ at: new Vector3(), turn: new Quaternion(), size: 0, grow: 1, age: 0, lasts: 0, onTable: false }));
  let nextDrop = 0;
  let nextStain = 0;
  let wet = 0; // seconds until there is nothing left to show
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const size = new Vector3();
  const heading = new Vector3();
  const spin = new Quaternion();

  function drop(at, velocity, radius) {
    const d = flying[nextDrop];
    nextDrop = (nextDrop + 1) % DROPS;
    d.at.copy(at);
    d.velocity.copy(velocity);
    d.size = radius;
    d.alive = true;
    wet = Math.max(wet, 5);
  }

  // A stain of `radius` at `at` on a surface facing `normal`, spreading to its full size over `grow` seconds.
  function stain(at, normal, radius, grow = 0.15) {
    const s = lying[nextStain];
    nextStain = (nextStain + 1) % STAINS;
    s.at.copy(at).addScaledVector(normal, 0.0015 + 0.00001 * nextStain);
    s.turn.setFromUnitVectors(FACING, normal).multiply(spin.setFromAxisAngle(FACING, Math.random() * Math.PI * 2));
    s.size = radius;
    s.grow = grow;
    s.age = 0;
    s.onTable = normal.y > 0.5 && at.y > TABLE.height / 2;
    s.lasts = (s.onTable ? GORE.driesOnTable : GORE.dries) * MathUtils.randFloat(0.8, 1.2);
    wet = Math.max(wet, s.lasts + GORE.fades);
  }

  // What a drop going from `from` to `at` has just run into, if anything: where it meets it goes into `at`.
  const normal = new Vector3();
  function surfaceHit(from, at) {
    if (at.x < ROOM.west + CLEAR_OF_WALL) normal.set(1, 0, 0);
    else if (at.x > ROOM.east - CLEAR_OF_WALL) normal.set(-1, 0, 0);
    else if (at.z < ROOM.north + CLEAR_OF_WALL) normal.set(0, 0, 1);
    else if (at.z > ROOM.south - CLEAR_OF_WALL) normal.set(0, 0, -1);
    else if (from.y >= TABLE.height && at.y < TABLE.height && overTable(at)) {
      at.y = TABLE.height;
      return UP;
    } else if (at.y < 0) {
      at.y = 0;
      return UP;
    } else return null;
    at.x = MathUtils.clamp(at.x, ROOM.west + CLEAR_OF_WALL, ROOM.east - CLEAR_OF_WALL);
    at.z = MathUtils.clamp(at.z, ROOM.north + CLEAR_OF_WALL, ROOM.south - CLEAR_OF_WALL);
    return normal;
  }

  const before = new Vector3();
  function fly(d, dt) {
    before.copy(d.at);
    d.velocity.y -= GRAVITY * dt;
    d.at.addScaledVector(d.velocity, dt);
    const hit = surfaceHit(before, d.at);
    if (!hit) return;
    d.alive = false;
    if (Math.random() < GORE.leavesStain) stain(d.at, hit, d.size * MathUtils.randFloat(3, 7));
  }

  // A drop is drawn out along the way it flies.
  function showDrop(n) {
    const d = flying[n];
    if (d.alive) {
      const speed = d.velocity.length();
      turn.setFromUnitVectors(FACING, heading.copy(d.velocity).divideScalar(speed || 1));
      matrix.compose(d.at, turn, size.set(d.size, d.size, d.size * (1 + speed * 0.35)));
    } else matrix.makeScale(0, 0, 0);
    drops.setMatrixAt(n, matrix);
  }

  function showStain(n, dt, tableStands) {
    const s = lying[n];
    if (!tableStands && s.onTable) s.lasts = 0;
    s.age += dt;
    const spread = 1 - (1 - Math.min(1, s.age / s.grow)) ** 3;
    const left = MathUtils.clamp(1 - (s.age - s.lasts) / GORE.fades, 0, 1);
    const radius = s.lasts ? s.size * spread * left : 0;
    matrix.compose(s.at, s.turn, size.set(radius, radius, 1));
    stains.setMatrixAt(n, matrix);
  }

  return {
    // `count` drops from `at`, flying along `direction` (a length of 1) at up to `speed`, straying `spread` from it.
    spray(at, direction, { count, speed, spread, size: largest = 0.016 }) {
      for (let n = 0; n < count * effects(); n++) {
        heading.randomDirection().multiplyScalar(spread * Math.random()).add(direction).multiplyScalar(speed * MathUtils.randFloat(0.25, 1));
        drop(at, heading, largest * MathUtils.randFloat(0.35, 1));
      }
    },
    stain,
    // `tableStands`: with the table in the air or on its back, nothing is left lying on it.
    update(dt, tableStands) {
      if (wet <= 0) return;
      wet -= dt;
      for (const d of flying) if (d.alive) fly(d, dt);
      for (let n = 0; n < DROPS; n++) showDrop(n);
      for (let n = 0; n < STAINS; n++) showStain(n, dt, tableStands);
      drops.instanceMatrix.needsUpdate = stains.instanceMatrix.needsUpdate = true;
      drops.visible = stains.visible = wet > 0;
    },
  };
}

// Hidden until there is something to show, and never culled: it may be anywhere in the room.
function instances(geometry, material, count) {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// A splat: a blob with a ragged edge, thicker and darker toward it, and flecks thrown clear of it.
function paintStain() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(67);
  ctx.translate(size / 2, size / 2);
  const outline = (scale) => {
    ctx.beginPath();
    for (let n = 0; n <= 72; n++) {
      const angle = (n / 72) * Math.PI * 2;
      const ragged = 0.56 + 0.07 * Math.sin(angle * 3 + 1) + 0.06 * Math.sin(angle * 7) + 0.05 * Math.sin(angle * 13 + 2);
      const r = (size / 2) * ragged * scale;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.fill();
  };
  ctx.fillStyle = '#4d0508';
  outline(1);
  ctx.fillStyle = '#7c0a0e';
  outline(0.93);
  ctx.fillStyle = '#8d0d11';
  outline(0.7);
  ctx.fillStyle = '#6d080c';
  for (let n = 0; n < 26; n++) {
    const angle = random() * Math.PI * 2;
    const reach = (size / 2) * (0.66 + 0.3 * random());
    const r = size * (0.006 + 0.02 * random());
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * reach, Math.sin(angle) * reach, r * (1 + random()), r, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
