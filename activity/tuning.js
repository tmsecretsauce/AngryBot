// Every number worth tuning by feel lives here: timings in seconds, distances in metres.

export const CAMERA = {
  fov: 30,
  tilt: 18,                 // degrees off straight down, leaning back toward the players, in the camera's own shot
  bottomSpace: 84,          // pixels kept clear for the buttons, until the page says how tall they are
  headHeight: 1.9,          // over each chair: the players' heads stay in the shot of the table with everyone at it
  dealerHead: [0, 2.1, -1.55], // kept in the close shot, so the room still has someone dealing
  tinyWindow: 260,          // pixels: a window with a side shorter than this shows only the table
  stickiness: 1.15,         // how far back past a line a window must go before the shot changes back
  margin: 16,               // pixels kept clear round the edges, and above the buttons
  longestHand: 5,           // cards a hand is framed to have room for
  totalGap: 0.12,          // from a hand's edge to its total, where main.js pins it
  glide: 4,                 // how quickly the camera eases to a new shot
  // The player moving it.
  follow: 16,               // how quickly the camera catches up with the player's hand
  turnSpeed: 0.006,         // radians the camera turns per pixel dragged
  lowestPitch: 7,           // degrees above the table, at the lowest
  eyeLevel: 1.75,           // metres: the camera comes no lower than a seated horse's eyes
  nearest: 2.2,             // metres from the point it circles
  farthest: 15,             // or the camera's own shot, if that stands further back
  wallGap: 0.3,             // how close it comes to a wall
  targetGap: 1.2,           // how close to a wall the point it circles may be slid
  // The horses round the table, as the camera keeps over them: as high as their ears and hats, as far out
  // from the middle of the table as their chairs, coming down to eye level over this much further.
  crowd: { top: 2.95, radius: 3.6, fade: 0.8 },
  wheelZoom: 0.0015,        // per pixel of wheel
  wheelLine: 16,            // pixels in a line of wheel, for mice that count in lines
  keySpeed: 500,            // pixels a second an arrow key drags
  keyZoom: 1.2,             // how quickly + and - zoom
  coast: 10,                // how quickly a drag let go while moving glides to a stop
  flingWithin: 0.08,        // a drag still moving this recently when let go glides on
  flingSpeed: 1500,         // pixels a second, at most, that it glides on at
  tapSlop: 6,               // pixels a press may wander and still be a tap rather than a drag
  doubleTap: 0.35,          // seconds between the taps of a double tap
  drift: 0.0035,            // radians the camera idly sways
  punch: 0.12,              // radians a punch bounces the camera, per unit of strength
  punchRoll: 0.15,          // radians of roll per unit of punch strength
  punchRate: 38,            // radians a second the bounce swings at
  punchFade: 7,             // how quickly the bounce dies away
  // A scene being filmed.
  filmAspect: 1.5,          // the shape of window its shots are framed for, wide over tall
  widestLens: 84,           // degrees a narrower one may open the lens to
};

export const DEAL = {
  gap: 0.08,                // between cards leaving the shoe
  flight: 0.28,
  arc: 0.32,                // how high a card rises on its way
  skew: 0.07,               // how crooked a card may land, in radians
  holeCardHold: 0.08,       // the dealer's hidden card waits this long before it turns
  flip: 0.22,
  slide: 0.22,               // a card moving to a new place in its hand
  sweep: 0.35,              // cards going to the discard rack
  sweepGap: 0.02,
  tapBeforeCard: 0.1,       // a hit: the hoof knocks, then the card comes
};

export const BANANA = {
  flight: 0.3,
  gap: 0.04,
  arc: 0.3,
};

// How big a win or a loss has to be, in bananas, before a horse makes a scene about it.
export const REACTION = {
  danceAt: 100,             // won this much: dances in its chair
  thunkAt: 25,              // lost this much: face down on the table
  tantrumAt: 100,           // lost this much: throws a tantrum and sends everything on the table flying
  shake: 0.07,              // the table punch on a blackjack
  burst: 26,               // bananas thrown in the air on a blackjack
  bigBet: 100,              // a bet this size going down turns heads
  smugFrom: 20,             // stood on this or better: pleased with itself until the results
  tenseBelow: 17,           // still in on less than this while the dealer draws: sweating
  answerGap: 0.3,           // between one horse answering the table and the next
  answerWithin: 1.5,        // a horse busy with its own reaction still answers if it is free this soon
  glance: 1.8,              // how long a horse looks round at something happening elsewhere
  slowClappers: 1,          // at most this many give a tantrum a slow clap once it is over
  hatTips: 2,              // a newcomer gets this many hat tips
  allInGasps: 2,
};

// A horse slamming the table in a tantrum, three times, harder each time. Speeds in metres a second.
export const TANTRUM = {
  shake: 0.2,               // the camera punch at the hardest slam; the first two are smaller
  jump: 0.1,                // how high everything on the table hops at the first slam
  nearReach: 1.0,           // the second slam throws what lies this close to the hooves
  nearSpeed: 1.6,
  nearLift: 2.2,
  farReach: 4.5,            // the third throws everything, hardest nearest the hooves
  farSpeed: 3.2,
  farLift: 3.0,
  spread: 1.6,              // radians either way a throw may stray from straight away from the hooves
  spin: 16,                 // radians a second, at most, that a thrown thing tumbles
  gasps: 2,                 // the nearest horses gasp and recoil at the first slam
  pintGrabbers: 2,          // the furthest snatch up their pints at the second, which saves them from the third
};

// A single hoof, or a head, banged on the table. How hard each bang is, is in gestures/outbursts.js.
export const OUTBURST = {
  gaspAt: 0.6,              // a bang this hard makes the dealer flinch and the nearest horse gasp
  gasps: 1,
};

// A horse that has lost too often in a row going for the dealer. Speeds in metres a second.
export const BRAWL = {
  rise: 0.45,               // up out of the chair, which goes over backward behind it
  heaveTilt: 0.5,           // radians the table has tipped on its far side by the time it leaves the hooves
  tipHeight: 0.9,           // how high above the floor the line it tips about runs, under its far edge
  landingX: 2.8,            // the thrown table comes down upside down this far to the side, away from the horse
  wallGap: 0.06,            // and this close to the north wall
  // The table in the air, thrown over and heaved back. Its middle rises to `height`, levelling out by `up` of
  // the way, is carried across and comes down from `down`; it turns over between the two `turning` fractions.
  // Its way across goes as the way so far to the power of `sideways` east or west, and of `along` north or south.
  over: { seconds: 1.25, height: 2.2, up: 0.3, down: 0.6, turning: [0.78, 1], sideways: 0.55, along: 1.6 },
  back: { seconds: 1.1, height: 2.35, up: 0.3, down: 0.6, turning: [0.3, 0.7], sideways: 1.5, along: 1 },
  besideAngle: 1.2,         // radians off the line home the horse stands to heave it back, so it flies past
  reach: 6,                 // everything on the table flies, hardest nearest the hooves
  speed: 5.5,
  lift: 4.2,
  spread: 2.4,              // radians a throw may stray over, either side of straight away from the hooves
  shower: 30,               // loose cards bursting out of the shoe
  showerSpeed: 4,
  shove: 5,                 // what lies under the table as it comes back down shoots out from under it
  heaveShake: 0.25,
  crashShake: 0.4,
  blowShake: 0.32,          // at the hardest blow; the softer ones less
  setShake: 0.12,
  wincing: 0.5,             // the chance each onlooker winces at a blow
  tidy: 0.55,               // the shoe, the rack and the bank put back on the table
  tidyGap: 0.03,
  getUp: 1.2,               // the dealer hauling itself and its chair upright
  dazed: 25,                // and dealing like that
  rightChair: 0.7,          // the horse back from the fight standing its chair up
};

// A horse killing the dealer, and the next one dropping in. Speeds in metres a second.
export const EXECUTION = {
  dim: 0.62,                // how bright the room is while it happens
  dimming: 0.6,
  slowest: 0.05,            // the room's pace while something deadly is in the air
  bulletSpeed: 34,
  bananaSpeed: 30,
  holeRadius: 0.15,
  flankX: 2.5,              // a horse with a katana starts this far to its own side of the dealer, and ends as far past
  behind: -2.72,            // how far up the room it goes by behind the dealer's chair
  stalkSpeed: 4,
  dropHeight: 4,            // metres over the chair the next dealer starts falling from
  landingShake: 0.5,
  knockedOut: 0.8,          // seconds the body takes to tumble out from under the next dealer
  bodyX: 2.9,               // where it ends up, on the far side from whoever killed the last one
  bodyZ: -2.7,
  bodyStays: 14,            // seconds before it goes up in smoke
  glideHome: 1.3,           // the camera going back to the player's own view
};

export const TRAPDOOR = {
  creak: 0.55,
  open: 1.4,
  close: 0.4,
  glow: 0.3,                // how strong the light pouring down through it is
};

// Blood.
export const GORE = {
  leavesStain: 0.6,         // the chance a drop leaves a stain where it lands
  dries: 45,                // seconds a stain lasts, on the floor or a wall
  driesOnTable: 14,         // and on the table, where there are cards to be read
  fades: 4,
};

// The dealer keeps its hooves busy between rounds and while a player takes their time.
export const DEALER_IDLE = {
  afterRound: 1.2,          // the cards are away: the first bit of business comes this soon
  soonest: 5,
  latest: 12,
  slowPlayer: 9,            // a player has thought this long: the dealer starts to fidget
};

// The pint of Malört at every player's right hand.
export const DRINK = {
  soonest: 12,              // between pulls at it
  latest: 35,
  sip: 0.22,                // of a full pint, per pull
  sipAt: 0.38,              // how far into the slurp gesture the Malört goes down
  refill: 2.5,              // an empty glass stands this long before a full one replaces it
  fade: 0.45,               // set down or taken away
  lift: 0.12,               // how far above the rail it fades in or out
  shards: 12,               // a knocked-over pint shatters where it comes down
  burst: 0.35,              // the shards skittering out
  scatter: 0.4,             // as far as the furthest of them
  spread: 0.8,              // what Malört was left in it spreading out among them
  puddle: 0.32,             // the puddle's radius, from a full pint
  replace: 3,               // after which a full one is set down on the rail in its place
};

// Horses coming and going on their hind legs.
export const WALK = {
  speed: 5,                 // metres a second
  charge: 6.5,              // at a run, going for the dealer
  turn: 0.18,
  rise: 0.25,               // getting up out of the chair, or sitting back down
  fall: 0.7,                // fainting over backward, chair and all
  outCold: 4,
};

// Joints smoked one after another: from the third on the smoke comes out thicker and hangs in the room as a fog.
export const HAZE = {
  inARow: 45,               // seconds from one breath out to the next joint's, at most, to count as in a row
  from: 3,                  // the joint in a row that starts it
  first: 0.4,               // how heavy that one's smoke is, from 0 to 1
  more: 0.2,                // and how much heavier each one after it
  fill: 0.3,                // of the room, per second of the heaviest breath out
  clears: 150,              // a room as foggy as it gets is clear again after this long
  thickest: 0.1,            // the fog's density then, per metre
  colour: '#8d9196',
  // At its heaviest a breath out has this much more to it: more puffs, larger, and hanging longer. Each is thinner by
  // this share, and they billow apart at up to this many metres a second.
  puffs: 1,
  grow: 1.2,
  hang: 0.8,
  thin: 0.65,
  billow: 1.6,
};

// Ketamine, counted in lines.
export const KETAMINE = {
  most: 10,
  lasts: 60,                // seconds after its last line before a horse starts to come round
  wearsOff: 30,             // and then for each line to wear off
  melt: 1.6,                // how quickly its body gives way to a new line
  pullTogether: 9,          // how quickly it gathers itself for a gesture that has to land somewhere
  tooFarGone: 4,            // lines from which it no longer fidgets
};

// Picking up a thrown banana: how close to it a press must land, in pixels, and its way to the horse.
export const PICK_UP = { reach: 26, seconds: 0.45, arc: 0.5 };

export const POSE = {
  hold: 0.6,                // easing into, or out of, the pose a mood holds
  cut: 0.2,                 // a gesture interrupted by another fades out over this long
};

// A horse with nothing to do fidgets this often.
export const FIDGET = { soonest: 6, latest: 18 };

export const GESTURE_SECONDS = {
  tap: 0.55, wave: 0.8, push: 0.7, spread: 0.9, nudge: 0.6, knock: 0.35,
  pump: 1.3, dance: 2.4, touchdown: 2.0, shrug: 1.1,
  facepalm: 2.0, thunk: 2.6, hoofSlam: 2.2, headSlam: 3.6, tantrum: 3.2, twitch: 3.5,
  applaud: 2.0, slowClap: 3.0, laugh: 2.4, gasp: 1.4, hatTip: 1.6, greet: 1.4, despair: 2.0, slurp: 3.4,
  deal: 0.34, flip: 0.5, sweep: 0.9, clear: 0.7, adjustTie: 1.8, shuffle: 1.6, cower: 3.2,
  drum: 1.6, scratch: 2.2, stretch: 2.6, peekLeft: 2.4, peekRight: 2.4, sniff: 2.2,
  checkCards: 2.6, yawn: 2.6, crackNeck: 1.8, hatShake: 2.2, swatFly: 2.4, countBananas: 2.8, nodOff: 3.4, smoke: 9, checkWatch: 1.8,
  flipTable: 1.7, pummel: 5, beaten: 5, dustOff: 2.2, recoil: 1.8, wince: 0.5,
  flipOff: 2.6, throwBanana: 0.6, bump: 2.8,
  gunDown: 7, stalk: 6, iai: 5, pitch: 4.2, shotDead: 1.7, beheaded: 2.8, holed: 3.2, dropIn: 1.7,
};

export const INPUT = {
  earlyPress: 1.5,          // a hit or a stand pressed before my turn is kept this long, then dropped
  earlyBet: 7,              // a chip or Deal pressed during the payout waits for the next round to open
  balanceRoll: 0.4,         // my balance counts to its new value over this long
};

// How close the pointer must come to a horse, in pixels, to show whose it is; how long a tap shows it for;
// and how far a touch may move and still count as a tap.
export const PEEK = { reach: 70, seconds: 3, tapSlop: 10 };

// The server's countdowns, which the draining bars follow.
export const BET_SECONDS = 10;
export const TURN_SECONDS = 20;
