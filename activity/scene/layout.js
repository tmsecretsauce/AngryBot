// Where everything in the room is. Metres, Y up. The dealer sits toward -Z, the players fan around +Z,
// and the camera looks down from above so that -Z is the top of the screen and +X is the right.
// The table is horse-sized: everything on it (cards, bananas) is scaled up to match.

import { MathUtils, Vector3 } from 'three';

export const TABLE = {
  radius: 1.6,       // the player side is a half circle of this radius around the origin
  dealerDepth: 0.55, // the straight dealer side reaches this far toward -Z
  height: 1.1,       // the felt surface
  rail: 0.16,        // width of the padded rail around the player side
};

export const CARD = { width: 0.25, height: 0.35, thickness: 0.003 };

// A closed room with four walls and a ceiling, big enough to breathe in.
export const ROOM = {
  west: -7,
  east: 7,
  north: -4.4, // the wall behind the dealer, where the posters hang
  south: 7.2,
  wallHeight: 3.8, // the ceiling: a horse on its hind legs stands about 3.1 tall
};

// The way in and out, in the south wall: a barn door wide and tall enough for a horse.
export const DOOR = { x: 3.4, width: 2.2, height: 3.3 };

// The trapdoor over the dealer's chair, boxed in `drop` deep between the ceiling boards and the beams' undersides.
export const TRAPDOOR = { x: 0, z: -1.35, width: 1.9, depth: 1.7, drop: 0.26 };

export const SEATS = 6;
export const SEAT_STEP = MathUtils.degToRad(30);

// Distances from the table's centre along a seat's line of sight.
export const REACH = {
  firstCard: 0.64, // centre of a hand's first card
  cardStep: 0.08,  // each further card lands this much closer to the player
  splitBack: 0.14,   // a split's two hands start this much nearer the player
  splitAcross: 0.15, // and this far either side of the seat's line
  bet: 1.1,        // the banana pile
  chair: 2.65,     // centre of the chair seat
};

export const DEALER = {
  chair: new Vector3(0, 0, -1.6),
  cards: new Vector3(0, TABLE.height, -0.08),
  cardStep: 0.14, // dealer cards lie side by side, half overlapped, growing toward +X
  bank: new Vector3(0, TABLE.height, -0.38),   // the dealer's banana tray
  shoe: new Vector3(1.0, TABLE.height, -0.26),
  discard: new Vector3(-1.0, TABLE.height, -0.26),
};

// Seat 0 is at the left of the screen. The angle is measured from +Z toward +X.
export function seatAngle(seat) {
  return (seat - (SEATS - 1) / 2) * SEAT_STEP;
}

// A point on a seat's line of sight, `reach` metres from the table's centre and `sideways` to the player's right.
export function seatPoint(seat, reach, y = TABLE.height, sideways = 0) {
  const angle = seatAngle(seat);
  return new Vector3(
    Math.sin(angle) * reach + Math.cos(angle) * sideways,
    y,
    Math.cos(angle) * reach - Math.sin(angle) * sideways,
  );
}

// Where a card lies: card number `card` of hand number `hand`, out of `hands` hands at that seat.
export function handPoint(seat, hand, hands, card, sideways = 0) {
  const split = hands > 1;
  const reach = REACH.firstCard + (split ? REACH.splitBack : 0) + card * REACH.cardStep;
  const across = split ? (hand ? 1 : -1) * REACH.splitAcross : 0;
  return seatPoint(seat, reach, TABLE.height, across + sideways);
}
