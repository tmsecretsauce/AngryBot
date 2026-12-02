// The trapdoor over the dealer's chair, which the next dealer comes down through: a shallow well boxed in under the
// ceiling boards, two leaves hung on either side of it, and the light that pours out when they drop open.

import {
  AdditiveBlending, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TRAPDOOR as TIMES } from '../tuning.js';
import { box, projectUVs, rod, tint } from './kit.js';
import { ROOM, TRAPDOOR } from './layout.js';
import { painted } from './sculpt.js';
import { ease, tween } from './tween.js';

const { x: X, z: Z, width: WIDTH, depth: DEPTH, drop: DROP } = TRAPDOOR;
const UNDERSIDE = ROOM.wallHeight - DROP;
const WALL = 0.08; // how thick the well's sides are
const BOARDS = 4; // in each leaf
const THICK = 0.045;
const HANGING = 1.62; // radians a leaf swings down past level
const SHAFT = { top: 0.8, bottom: 1.35, length: 3.3 };
const DARK = 0x3a271b;
const OLD = 0x6b4a34;
const OLDER = 0x5c3f2c;

// Adds the well to the room `kit` is building. Returns the trapdoor: { group, creak(), open(), close() }, the group
// holding everything that moves, to be hidden from a camera that looks down through the ceiling.
export function addTrapdoor(kit) {
  const { wood, iron } = kit.materials;
  const overhead = kit.on('ceiling');
  for (const side of [1, -1]) {
    const middle = UNDERSIDE + DROP / 2 - 0.01;
    overhead.add(wood, tint(box(WALL, DROP + 0.02, DEPTH + 2 * WALL, X + side * (WIDTH + WALL) / 2, middle, Z), DARK));
    overhead.add(wood, tint(box(WIDTH, DROP + 0.02, WALL, X, middle, Z + side * (DEPTH + WALL) / 2), DARK));
  }

  const group = new Group();
  const leaves = [1, -1].map((side) => {
    const hinge = new Group();
    hinge.position.set(X + side * WIDTH / 2, UNDERSIDE, Z);
    hinge.add(...leafMeshes(side, wood, iron));
    group.add(hinge);
    return { hinge, side };
  });

  const light = new MeshBasicMaterial({ color: '#fff1d0', fog: false });
  const above = new Mesh(new PlaneGeometry(WIDTH, DEPTH).rotateX(Math.PI / 2).translate(X, ROOM.wallHeight - 0.01, Z), light);
  const beam = new MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false,
  });
  const shaft = new Mesh(shaftGeometry(), beam);
  shaft.position.set(X, UNDERSIDE, Z);
  group.add(above, shaft);

  let opened = 0;
  function swing(to) {
    opened = to;
    for (const { hinge, side } of leaves) hinge.rotation.z = side * HANGING * to;
    const lit = MathUtils.smoothstep(to, 0.02, 0.7);
    beam.opacity = TIMES.glow * lit;
    shaft.visible = above.visible = to > 0;
  }
  swing(0);

  return {
    group,
    // The leaves jump on their latch, letting out slivers of light, and drop back.
    creak() {
      return tween({
        seconds: TIMES.creak,
        easing: ease.linear,
        update: (k) => swing(k < 1 ? 0.07 * Math.abs(Math.sin(k * Math.PI * 3)) * (0.4 + k) : 0),
      });
    },
    // Dropped open: the leaves fall, and swing to and fro where they hang.
    open() {
      return tween({
        seconds: TIMES.open,
        easing: ease.linear,
        update: (k) => {
          const t = k / 0.3;
          swing(t < 1 ? t * t : 1 - 0.28 * Math.sin((k - 0.3) * 16) * Math.exp(-(k - 0.3) * 5) * (1 - k));
        },
      });
    },
    close() {
      const from = opened;
      return tween({ seconds: TIMES.close, easing: (k) => k ** 2, update: (k) => swing(from * (1 - k)) });
    },
  };
}

// One leaf, reaching from its hinge at the origin to the middle of the well: planks, two battens across them, and the
// strap hinges.
function leafMeshes(side, wood, iron) {
  const width = WIDTH / 2 - 0.006;
  const across = -side * width / 2;
  const planks = [];
  const plank = DEPTH / BOARDS;
  for (let n = 0; n < BOARDS; n++) {
    const z = (n + 0.5) * plank - DEPTH / 2;
    planks.push(tint(box(width, THICK, plank - 0.012, across, THICK / 2, z), n % 2 ? OLD : OLDER));
  }
  for (const z of [-0.3, 0.3]) planks.push(tint(box(width - 0.1, 0.03, 0.11, across, -0.015, z * DEPTH), DARK));
  const boards = mergeGeometries(planks.map((part) => {
    projectUVs(part, wood.userData.uvTile);
    return part.toNonIndexed();
  }));
  const ironwork = mergeGeometries([-0.3, 0.3].flatMap((z) => [
    box(width * 0.7, 0.008, 0.045, across * 0.72, -0.034, z * DEPTH),
    rod(new Vector3(0, -0.02, z * DEPTH - 0.06), new Vector3(0, -0.02, z * DEPTH + 0.06), 0.016, 8),
  ].map((part) => part.toNonIndexed())));
  return [[boards, wood], [ironwork, iron]].map(([geometry, material]) => {
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  });
}

// Four flat sides of light, spreading as they go down and fading out before the floor.
function shaftGeometry() {
  const sides = [];
  for (let n = 0; n < 4; n++) {
    const pane = new PlaneGeometry(1, SHAFT.length, 1, 12).translate(0, -SHAFT.length / 2, 0);
    const { position } = pane.attributes;
    for (let i = 0; i < position.count; i++) {
      const half = MathUtils.lerp(SHAFT.top, SHAFT.bottom, -position.getY(i) / SHAFT.length);
      position.setXYZ(i, position.getX(i) * 2 * half, position.getY(i), half);
    }
    sides.push(pane.rotateY((n * Math.PI) / 2));
  }
  return painted(mergeGeometries(sides), (colour, p) => colour.set('#ffe2ae').multiplyScalar((1 + p.y / SHAFT.length) ** 1.6));
}
