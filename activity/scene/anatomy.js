// The rig: a horse's body as a tree of joints, each an empty group at a joint of the seated pose (see
// skeleton.js) with that part of the body hung on it, so turning a joint moves everything below it.

import { Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildEyes } from './eyes.js';
import { createFinger } from './finger.js';
import { earGeometry, eyeAt, glossGeometry, headGeometry, neckGeometry } from './head.js';
import { hide } from './hide.js';
import { foreFootGeometry, forearmGeometry, shinGeometry, thighGeometry, upperArmGeometry } from './legs.js';
import { createPowder } from './powder.js';
import {
  DOCK, ELBOW, HIP, KNEE, NECK, POLL, SHOULDER, STIFLE, TAIL_END, TAIL_MIDDLE, THIGH, onHead, onSide,
} from './skeleton.js';
import { createSmoke, createSpliff } from './smoke.js';
import { TAIL_HAIR, tailGeometry, torsoGeometry } from './trunk.js';

export { DEALER_LOOKS, PLAYER_LOOKS } from './coats.js';
export { HIP, POLL } from './skeleton.js';

const HAT_SIZE = 1.2;
const HAT_TILT = 0.3;
// Where the joint sits in the right forehoof, and which way it points, in the hoof's own space.
const SPLIFF_GRIP = { at: [0.078, -0.096, 0.519], turn: [-0.587, -0.512, 1.426] };
// Where the opposable digit comes out of the right forehoof, at the front of its toe.
const FINGER_ROOT = [0.01, -0.07, 0.47];
// Where a bump of ketamine is heaped on it, on the back of the pastern.
const POWDER_AT = [0.005, -0.01, 0.36];
// Where a weapon is held in it.
const GRIP = [0.01, -0.09, 0.46];

const gloss = new MeshStandardMaterial({ color: '#0b0908', roughness: 0.1 });

export function buildRig(root, look, hat) {
  const body = joint(root, HIP, [0, 0, 0]);
  const torso = hang(body, torsoGeometry(look));
  const neck = joint(body, NECK, HIP, neckGeometry(look));
  const head = joint(neck, POLL, NECK);
  const eyes = buildEyes(head, look, eyeAt, hide);
  hang(head, mergeGeometries([headGeometry(look), eyes.skin]));
  hang(head, glossGeometry(), gloss);

  const ears = [];
  for (const side of [1, -1]) {
    const base = onHead(0, 0.075, 0.088 * side);
    ears.push(joint(head, base, POLL, earGeometry(look, base, side)));
  }

  // The hat rides in a group of its own, so it can hop and rock without losing the tilt it is worn at.
  const hatAnchor = joint(head, onHead(-0.01, 0.1), POLL);
  hatAnchor.rotation.x = HAT_TILT;
  hatAnchor.scale.setScalar(HAT_SIZE);
  const hatRide = new Group();
  hatRide.add(hat);
  hatAnchor.add(hatRide);

  const tailRoot = joint(body, DOCK, HIP, tailGeometry(look, DOCK, TAIL_HAIR.root));
  const tailMiddle = joint(tailRoot, TAIL_MIDDLE, DOCK, tailGeometry(look, TAIL_MIDDLE, TAIL_HAIR.middle));
  const tailEnd = joint(tailMiddle, TAIL_END, TAIL_MIDDLE, tailGeometry(look, TAIL_END, TAIL_HAIR.end));

  const rig = {
    body, torso, neck, head, ears, hat: hatRide, tail: [tailRoot, tailMiddle, tailEnd],
    shoulders: [], elbows: [], knees: [], hips: [], shins: [], held: new Group(),
    eyes, spliff: createSpliff(), finger: createFinger(), powder: createPowder(), smoke: createSmoke(root), mouth: new Vector3(0, -0.53, 0.3),
  };
  for (const side of [1, -1]) {
    const shoulderAt = onSide(SHOULDER, side);
    const elbowAt = onSide(ELBOW, side);
    const thighAt = onSide(THIGH, side);
    const shoulder = joint(body, shoulderAt, HIP, upperArmGeometry(look, side));
    // Sweep first, then lift, then lean in or out: the order an arm moves in.
    shoulder.rotation.order = 'ZXY';
    const elbow = joint(shoulder, elbowAt, shoulderAt, forearmGeometry(look, side));
    const knee = joint(elbow, onSide(KNEE, side), elbowAt, foreFootGeometry(look, side));
    const hip = joint(body, thighAt, HIP, thighGeometry(look, side));
    const shin = joint(hip, onSide(STIFLE, side), thighAt, shinGeometry(look, side));

    rig.shoulders.push(shoulder);
    rig.elbows.push(elbow);
    rig.knees.push(knee);
    rig.hips.push(hip);
    rig.shins.push(shin);
  }
  rig.spliff.position.set(...SPLIFF_GRIP.at);
  rig.spliff.rotation.set(...SPLIFF_GRIP.turn);
  rig.knees[1].add(rig.spliff);
  rig.finger.position.set(...FINGER_ROOT);
  rig.knees[1].add(rig.finger);
  rig.powder.position.set(...POWDER_AT);
  rig.knees[1].add(rig.powder);
  rig.held.position.set(...GRIP);
  rig.knees[1].add(rig.held);
  return rig;
}

// A joint is an empty group at `at`, placed relative to its parent joint at `parentAt`.
function joint(parent, at, parentAt, geometry) {
  const pivot = new Group();
  pivot.position.set(at[0] - parentAt[0], at[1] - parentAt[1], at[2] - parentAt[2]);
  parent.add(pivot);
  if (geometry) hang(pivot, geometry);
  return pivot;
}

function hang(pivot, geometry, material = hide) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  pivot.add(mesh);
  return mesh;
}
