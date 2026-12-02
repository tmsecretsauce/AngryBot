// The horses' coats and markings, and the painters that put a coat onto each part of a horse.
// A painter is a loft's `paint(colour, vertex)` (see shape.js).

import { Color, MathUtils, Vector3 } from 'three';
import { hash, smooth } from './sculpt.js';

export const WHITE = '#ece8df';
const HOOF = '#221c18';
const HORN = '#b3a083'; // the pale hoof under a white leg

// `pale` is the belly, `points` the lower legs, `ears` the inside of the ears. `face` lists white markings
// (see FACE_MARKINGS) and `socks` how far white comes up each leg (0 none, 1 a sock, 2 a stocking), in the
// order left fore, right fore, left hind, right hind. `dapples`, `flecks` and `patches` paint a pattern.
// `skiPants` is the colour of the horse's ski pants (see skiPants.js) and `boots` of its snowboard boots (see
// snowboardBoots.js).
export const PLAYER_LOOKS = [
  { // bay
    coat: '#6c3418', pale: '#8f532b', points: '#15100d', mane: '#120e0b', muzzle: '#2b1e18', ears: '#1b1310',
    face: ['star'], socks: [0, 0, 0, 1], skiPants: '#e8402a', boots: '#1b1c20',
  },
  { // dapple grey
    coat: '#56585b', pale: '#8f8e8a', points: '#333335', mane: '#bfbdb6', muzzle: '#2f2a2a', ears: '#262427',
    face: [], socks: [0, 0, 0, 0], skiPants: '#2a7fd4', boots: '#eeeeea', dapples: '#a6a5a0',
  },
  { // chestnut with a flaxen mane
    coat: '#8f4019', pale: '#b0612f', points: '#7c3615', mane: '#d8b273', muzzle: '#6a3925', ears: '#3a1f13',
    face: ['blaze'], socks: [1, 1, 2, 0], skiPants: '#f2c919', boots: '#2c3a2e',
  },
  { // black
    coat: '#1e1a19', pale: '#3a2f2a', points: '#121010', mane: '#0d0c0c', muzzle: '#221d1b', ears: '#0f0d0d',
    face: ['star', 'snip'], socks: [0, 0, 1, 0], skiPants: '#e2207f', boots: '#f1efe9',
  },
  { // palomino
    coat: '#c8984a', pale: '#e2c186', points: '#b88941', mane: '#f2e9d4', muzzle: '#7a5a43', ears: '#48331f',
    face: ['blaze'], socks: [1, 0, 1, 1], skiPants: '#1fae8c', boots: '#5a5d63',
  },
  { // skewbald pinto
    coat: '#5e3119', pale: '#7c4727', points: '#5e3119', mane: '#1b130f', muzzle: '#2c1f19', ears: '#22160f',
    face: ['stripe'], socks: [2, 2, 2, 2], skiPants: '#7a3fc4', boots: '#1b1c20', patches: WHITE,
  },
];
// The dealers, all in a dinner suit. Each is what drops in when the one before it has been killed.
export const DEALER_LOOKS = [
  { // a flea-bitten grey
    coat: '#d9d4ca', pale: '#e9e5dd', points: '#b9b2a7', mane: '#ece9e2', muzzle: '#4d4341', ears: '#5b514d',
    face: [], socks: [0, 0, 0, 0], skiPants: '#c6e12b', boots: '#0d0d10', flecks: '#8b5843',
    suit: { jacket: '#16171c', lapel: '#2b2c33', shirt: '#efebe3', tie: '#7d1420' },
  },
  { // a liver chestnut
    coat: '#5a2a17', pale: '#7d452a', points: '#4a2112', mane: '#8a4a26', muzzle: '#33201a', ears: '#2a1610',
    face: ['blaze'], socks: [0, 0, 0, 0], skiPants: '#f08a24', boots: '#0d0d10',
    suit: { jacket: '#16171c', lapel: '#2b2c33', shirt: '#efebe3', tie: '#1d5a3a' },
  },
  { // a buckskin
    coat: '#b98f55', pale: '#d8ba86', points: '#1c1613', mane: '#15110e', muzzle: '#2e241e', ears: '#1d1612',
    face: ['star'], socks: [0, 0, 0, 0], skiPants: '#2fb5d9', boots: '#0d0d10',
    suit: { jacket: '#16171c', lapel: '#2b2c33', shirt: '#efebe3', tie: '#2a3f8f' },
  },
  { // a blue roan
    coat: '#4c5158', pale: '#7b8087', points: '#15161a', mane: '#121317', muzzle: '#1d1c1e', ears: '#17171a',
    face: ['stripe', 'snip'], socks: [0, 0, 0, 0], skiPants: '#e64b9a', boots: '#0d0d10', flecks: '#b9bcc0',
    suit: { jacket: '#16171c', lapel: '#2b2c33', shirt: '#efebe3', tie: '#b8861c' },
  },
];

// White down the face: from section `from` to section `to` of the head, `width` metres either side of the middle.
const FACE_MARKINGS = {
  star: { from: 1.5, to: 2.3, width: 0.022 },
  stripe: { from: 2.2, to: 6.3, width: 0.012 },
  blaze: { from: 1.3, to: 7.8, width: 0.034 },
  snip: { from: 5.9, to: 7.4, width: 0.02 },
};

// The ends of the mane and tail, sun-bleached toward the belly's colour.
export function hairTip(look) {
  return new Color(look.mane).lerp(new Color(look.pale), 0.3);
}

// The coat's own pattern over its colour.
export function coat(look) {
  const dapple = look.dapples && new Color(look.dapples);
  const fleck = look.flecks && new Color(look.flecks);
  const patch = look.patches && new Color(look.patches);
  return (colour, { point }) => {
    colour.multiplyScalar(0.9 + 0.2 * noise(point, 0.22));
    if (dapple) colour.lerp(dapple, 0.75 * spots(point, 0.12));
    if (fleck && hash(point.x * 90, point.y * 90, point.z * 90) > 0.88) colour.lerp(fleck, 0.5);
    if (patch && point.y < 2.2) colour.lerp(patch, smooth((noise(point, 0.32) - 0.53) / 0.06));
  };
}

// A body's coat: paler under the belly and throat, a shade darker along the back.
export function shaded(look) {
  const pattern = coat(look);
  const pale = new Color(look.pale);
  return (colour, vertex) => {
    const { point, normal } = vertex;
    colour.lerp(pale, 0.75 * smooth(normal.z * 1.4 - 0.1) * smooth((1.6 - point.y) * 3));
    colour.multiplyScalar(1 - 0.28 * smooth(-normal.z * 1.5 - 0.2));
    pattern(colour, vertex);
  };
}

// A neck's coat under its mane.
export function maned(look) {
  const body = shaded(look);
  const mane = new Color(look.mane);
  return (colour, vertex) => {
    body(colour, vertex);
    if (vertex.hair > 0.3) hairy(colour.copy(mane), vertex);
  };
}

// Hair catches the light along each lock and is shadowed between them.
export function hairy(colour, { strand }) {
  colour.multiplyScalar(1 + 0.22 * strand);
}

// The face: the coat, and its white markings down the front.
export function face(look) {
  const pattern = coat(look);
  const white = new Color(WHITE);
  const markings = look.face.map((name) => FACE_MARKINGS[name]);
  return (colour, vertex) => {
    pattern(colour, vertex);
    const { along, sin, point } = vertex;
    const ragged = 0.12 * (hash(point.x * 60, point.y * 60, point.z * 60) - 0.5);
    for (const { from, to, width } of markings) {
      if (along >= from && along <= to && sin > 0.3 && Math.abs(point.x) < width * (1 + ragged)) colour.copy(white);
    }
  };
}

// The outside of an ear in the coat, the inside dark, the tip in the colour of the legs (black on a bay).
export function ear(look) {
  const inside = new Color(look.ears);
  const points = new Color(look.points);
  return (colour, { sin, level }) => {
    if (sin < -0.25 && level > 0.5 && level < 4.5) colour.copy(inside);
    colour.lerp(points, smooth(level - 3.2));
  };
}

// Down a leg, by its `level` (see legs.js): the coat to the knee or hock, the points below (black on a bay), white
// as far up as the `sock` comes, and the hoof, pale horn under a white leg.
export function leg(look, sock) {
  const pattern = coat(look);
  const points = new Color(look.points);
  const white = new Color(WHITE);
  const hoof = new Color(sock ? HORN : HOOF);
  const whiteFrom = [Infinity, 2.75, 1.35][sock];
  return (colour, vertex) => {
    const { level, point } = vertex;
    if (level < 1) pattern(colour, vertex);
    colour.lerp(points, smooth((level - 0.4) * 1.6));
    if (level >= whiteFrom + 0.25 * (hash(point.x * 40, point.y * 40, point.z * 40) - 0.5)) colour.copy(white);
    if (level >= 4.92) colour.copy(hoof).multiplyScalar(level < 5.02 ? 0.75 : 1);
  };
}

// Smooth random hills `size` metres across, between 0 and 1.
function noise(point, size) {
  const x = point.x / size;
  const y = point.y / size;
  const z = point.z / size;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const fz = smooth(z - iz);
  const corner = (dx, dy, dz) => hash(ix + dx, iy + dy, iz + dz);
  const lerp = MathUtils.lerp;
  const near = lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), fx), lerp(corner(0, 1, 0), corner(1, 1, 0), fx), fy);
  const far = lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), fx), lerp(corner(0, 1, 1), corner(1, 1, 1), fx), fy);
  return lerp(near, far, fz);
}

// Round spots about `size` metres apart: 1 in the middle of one, falling to 0 at its edge.
function spots(point, size) {
  const cellX = Math.floor(point.x / size);
  const cellY = Math.floor(point.y / size);
  const cellZ = Math.floor(point.z / size);
  const centre = new Vector3();
  let nearest = Infinity;
  for (let x = cellX - 1; x <= cellX + 1; x++) {
    for (let y = cellY - 1; y <= cellY + 1; y++) {
      for (let z = cellZ - 1; z <= cellZ + 1; z++) {
        centre.set(x + hash(x, y, z), y + hash(y, z, x), z + hash(z, x, y)).multiplyScalar(size);
        nearest = Math.min(nearest, centre.distanceTo(point));
      }
    }
  }
  return smooth(1.4 - nearest / (size * 0.42));
}
