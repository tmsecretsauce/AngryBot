// The director: turns each table state from the server into what happens in the room.
// Cards leave the shoe, bananas change hands, each horse plays and takes its own hand, and the table
// answers what the others do.

import { Group, MathUtils, Vector3 } from 'three';
import { BRAWL, DEALER_IDLE, GESTURE_SECONDS, OUTBURST, PICK_UP, REACTION, TANTRUM } from '../tuning.js';
import { BANANAS } from './bananas.js';
import { createBrawl } from './brawl.js';
import { cue } from './cues.js';
import { createChair } from './chair.js';
import { createDealing } from './dealing.js';
import { WAYS, createExecution } from './execution.js';
import { BANANA_RELEASE, OUTBURSTS, TANTRUM_SLAMS } from './gestures.js';
import { createHaze } from './haze.js';
import { createDealerHorse } from './horse.js';
import { DEALER, REACH, SEATS, TABLE, seatPoint } from './layout.js';
import { GRAVITY, TABLE_STANDING, createMess, overTable } from './mess.js';
import { createPiles, netOf } from './piles.js';
import { createRoom } from './room.js';
import { CHAIR_DEPTH, createSeat } from './seat.js';
import { createStage } from './stage.js';
import { createStrewn } from './strewn.js';
import { createTable } from './table.js';
import { ease, tween, wait } from './tween.js';

const SMALLEST_BANANA = BANANAS.at(-1).value;
const LOSSES = new Set(['loss', 'bigLoss', 'broke']);
const RESULT_GESTURES = { bigWin: 'dance', win: 'pump', push: 'shrug' };
// This many losses running and a horse kills the dealer; one more, at the hands of the next dealer, and it beats it up.
const LOSSES_BEFORE_AN_EXECUTION = 5;
// What a horse does about a loss that hurts, and about a huge one: the next in the list each round, so that it never
// does the same twice running and everyone at the table sees it do the same thing.
const SORE = ['thunk', 'hoofSlam', 'headSlam'];
const FURIOUS = ['tantrum', 'hoofSlam', 'headSlam'];
// A banana thrown at the dealer: how long it would take to reach the face thrown just right (a little hard), how
// much harder or softer any one throw comes out, how far off the face it is aimed, and how hard it tumbles.
const THROW = { seconds: 0.4, hardness: 0.2, aimOff: 0.12, spin: 16 };
// What a thrown banana bounces off: the dealer's head, chest and lap, in the dealer horse's own space.
const DEALER_BODY = [
  { at: new Vector3(0, 2.3, 0.8), radius: 0.22, head: true },
  { at: new Vector3(0, 1.65, 0.25), radius: 0.34 },
  { at: new Vector3(0, 1.05, 0.3), radius: 0.34 },
];
const DEALER_FACE = DEALER_BODY[0].at;

// `onShown(state)` is called each time the room has finished playing a state out.
export function createGame(canvas, onShown) {
  const stage = createStage(canvas);
  const { scene } = stage;
  const room = createRoom(stage.renderer);
  const table = createTable(stage.renderer);
  scene.add(room.group, table);

  // The dealer in its chair, hinged on the chair's back feet so the two can go over backward together.
  let dealerHorse = createDealerHorse();
  const dealerChair = createChair();
  const dealerSeat = new Group();
  dealerSeat.position.copy(DEALER.chair).setZ(DEALER.chair.z - CHAIR_DEPTH);
  dealerHorse.root.position.z = dealerChair.position.z = CHAIR_DEPTH;
  dealerSeat.add(dealerHorse.root, dealerChair);
  scene.add(dealerSeat);

  let clock = 0;
  let dealerFreeAt = 0;
  let dealerGaze = null;
  let dealerMood = 'idle';
  let dazedUntil = 0;
  let condemned = false; // being killed, and past answering anything else
  const dealer = {
    act(name) {
      if (condemned) return;
      dealerHorse.act(name);
      dealerFreeAt = clock + GESTURE_SECONDS[name];
    },
    look(point) {
      dealerGaze = point;
    },
    feel(name) {
      dealerHorse.setMood(name);
    },
    // Knocked silly: dazed for a while, whatever the cards say.
    daze() {
      dazedUntil = clock + BRAWL.dazed;
      dealerHorse.setMood('dazed');
      wait(BRAWL.dazed).then(() => clock >= dazedUntil && !condemned && dealerHorse.setMood(dealerMood));
    },
    // The horse in the dealer's chair, for an execution to do with as it likes until the next one takes over.
    condemn() {
      condemned = true;
      return dealerHorse;
    },
    succeed(horse) {
      dealerHorse = horse;
      condemned = false;
      dealerMood = 'idle';
      dealerFreeAt = clock + GESTURE_SECONDS.dropIn;
      dazedUntil = 0;
      lastAttacker = null;
    },
  };

  const seats = Array.from({ length: SEATS }, (_, seat) => createSeat(scene, seat, onMoment));
  const occupants = Array(SEATS).fill(null); // the userId in each seat
  const cards = createDealing(scene, stage.renderer, dealer);
  const piles = createPiles(scene);
  const mess = createMess();
  const strewn = createStrewn(scene);
  const haze = createHaze(scene);
  const hopping = new Set(); // what a bang on the table has in the air
  let inFlight = 0; // thrown bananas still in the air
  const dealerBody = DEALER_BODY.map(({ at, radius, head }) => ({
    at,
    radius,
    center: new Vector3(),
    hit: (speed) => bananaHit(speed, head),
  }));
  const brawl = createBrawl(scene, { stage, table, dealerSeat, dealer, seats, cards, mess, looseThings, grabPints });
  const execution = createExecution(scene, { stage, trapdoor: room.trapdoor, dealerSeat, dealer, seats, mess, jump });
  let outcomes = []; // how each seat's last round went, which colours how it takes the others' luck
  const lossesRunning = Array(SEATS).fill(0); // rounds in a row each seat's player has lost
  const fumingOver = Array(SEATS).fill(null); // the round each seat's horse last banged the table about
  let resultsRound = null; // the last round whose results were taken
  let lastAttacker = null; // whose next hit the dazed dealer flinches at
  let current = null;
  let turnSince = 0;
  let nextBusiness = DEALER_IDLE.soonest;

  stage.everyFrame.push((time, dt) => {
    clock = time;
    room.update(time);
    const walker = walkerInRoom();
    dealerHorse.watch(walker ?? dealerGaze);
    dealerHorse.update(time, dt);
    for (const seat of seats) seat.update(time, dt, walker);
    execution.update(time, dt, brawl.tableStands);
    haze.update(dt, seats.reduce((sum, { horse }) => sum + (horse?.fogging ?? 0), dealerHorse.fogging));
    if (inFlight) for (const part of dealerBody) dealerHorse.root.localToWorld(part.center.copy(part.at));
    mess.bumpers = inFlight ? dealerBody : [];
    mess.update(dt);
    keepDealerBusy();
  });

  let shown = null;
  let latest = null;
  let playing = false;

  // Plays the room forward to `state`. States that arrive while it is busy are skipped over, so a window
  // that was hidden for a while comes back to the present instead of replaying everything it missed. A
  // fight holds the next state back until the table is on its feet again, and an execution until there is a dealer.
  async function sync(state) {
    latest = state;
    if (playing) return;
    playing = true;
    while (shown !== latest) {
      const next = latest;
      await play(shown, next).catch(console.error);
      shown = next;
      onShown(shown);
      await Promise.all([brawl.over, execution.over]);
    }
    playing = false;
  }

  async function play(before, state) {
    const quick = !before; // arriving mid-round: put everything in place without replaying it
    const sameRound = before?.round === state.round;
    const paying = state.phase === 'ROUND_OVER';
    noteTurn(state);
    if (before?.phase === 'ROUND_OVER' && state.phase === 'BETTING') nextBusiness = clock + DEALER_IDLE.afterRound;
    fillSeats(state, quick);
    if (sameRound) actOut(before, state);
    lookAround(state);
    if (!paying) piles.move(state, quick);
    const landings = cards.move(before, state, quick);
    if (!quick) answerCards(sameRound ? before : null, state, landings);
    await Promise.all(landings.values());
    dealer.look(turnCards(state));
    setMoods(state);
    if (paying) piles.move(state, quick);
    if (paying && !quick && !(sameRound && before.phase === 'ROUND_OVER')) takeResults(state);
  }

  // ---------------------------------------------------------------- horses coming and going

  function fillSeats(state, quick) {
    state.seats.forEach((player, seat) => {
      const who = player?.userId ?? null;
      if (who === occupants[seat]) {
        if (player) seats[seat].wearHat(player.hat);
        return;
      }
      if (occupants[seat]) seats[seat].leave();
      if (who) seats[seat].sit(quick, player.hat);
      occupants[seat] = who;
      lossesRunning[seat] = 0;
    });
  }

  // What the seats tell the director as their horses' business plays out.
  function onMoment(seat, moment, detail) {
    if (moment === 'slammed') {
      slammed(seat, detail);
    } else if (moment === 'banged') {
      banged(seat, detail);
    } else if (moment === 'calmedDown') {
      answer(seat, 'slowClap', REACTION.slowClappers, { order: nearestTo(seat).reverse() });
    } else if (moment === 'fainted') {
      answer(seat, 'gasp', SEATS);
    } else if (moment === 'arrived') {
      seats[seat].act('greet');
      answer(seat, 'hatTip', REACTION.hatTips);
      if (clock >= dealerFreeAt) dealer.act('hatTip');
    } else if (moment === 'goodbye') {
      answer(seat, 'hatTip', 1);
    }
  }

  // ---------------------------------------------------------------- the hand, as it is played

  // What each player just did, shown by their horse before the cards move.
  function actOut(before, state) {
    state.seats.forEach((player, seat) => {
      const was = before.seats[seat];
      if (!player || player.userId !== was?.userId) return;
      const gesture = gestureOf(before, was, player, seat);
      if (gesture) seats[seat].act(gesture);
      if (gesture === 'tap' && seat === lastAttacker && !seats[seat].away) flinchAtHit();
      else if (player.leaving && !was.leaving) seats[seat].slurp(); // finishes its drink
      if (gesture === 'push' || gesture === 'spread') lookRound(seat, seatPoint(seat, REACH.firstCard));
      if (gesture === 'nudge') answerBet(seat, player, was);
    });
  }

  function gestureOf(before, was, player, seat) {
    if (before.phase === 'BETTING') {
      if (player.ready && !was.ready) return 'knock';
      return player.bet > was.bet ? 'nudge' : null;
    }
    if (before.phase !== 'PLAYING') return null;
    if (player.hands.length > was.hands.length) return 'spread';
    for (let i = 0; i < player.hands.length; i++) {
      const hand = player.hands[i];
      const old = was.hands[i];
      if (hand.doubled && !old.doubled) return 'push';
      if (hand.cards.length > old.cards.length) return 'tap';
      const stoodHere = before.turn?.seat === seat && before.turn.hand === i;
      if (stoodHere && hand.done && !old.done && !hand.bust) return 'wave';
    }
    return null;
  }

  // Everything on the table going down at once makes the others gasp; a big bet just turns their heads.
  function answerBet(seat, player, was) {
    const pile = seatPoint(seat, REACH.bet);
    if (player.balance < SMALLEST_BANANA) answer(seat, 'gasp', REACTION.allInGasps);
    else if (player.bet >= REACTION.bigBet && was.bet < REACTION.bigBet) lookRound(seat, pile);
  }

  // What waits for a card to land: a bust, a blackjack dealt, the dealer going over. `before` is null
  // when the cards are a new round's.
  function answerCards(before, state, landings) {
    state.seats.forEach((player, seat) => player?.hands.forEach((hand, h) => {
      const lands = landings.get(`s${seat}h${h}c${hand.cards.length - 1}`);
      const old = before?.seats[seat]?.hands[h];
      if (!lands) return;
      const cardsAt = seatPoint(seat, REACH.firstCard);
      if (hand.bust && !old?.bust) {
        lands.then(() => {
          seats[seat].act('despair');
          lookRound(seat, cardsAt);
        });
      } else if (hand.blackjack && !old) {
        lands.then(() => lookRound(seat, cardsAt));
      }
    }));
    const dealerLast = landings.get(`d${state.dealer.cards.length - 1}`);
    if (state.dealer.bust && !before?.dealer.bust) dealerLast?.then(() => dealer.act('facepalm'));
  }

  function noteTurn(state) {
    const turn = state.turn && `${state.round}:${state.turn.seat}:${state.turn.hand}`;
    if (turn !== current?.turnKey) turnSince = clock;
    current = { phase: state.phase, turnKey: turn };
  }

  function turnCards(state) {
    return state.phase === 'PLAYING' && state.turn ? seatPoint(state.turn.seat, REACH.firstCard) : null;
  }

  // The dazed dealer, asked for a card by the horse that floored it, flinches before it deals.
  function flinchAtHit() {
    lastAttacker = null;
    if (clock < dazedUntil) dealer.act('wince');
  }

  // Where everyone's eyes rest: on the hand being played, or on the dealer's cards once the dealer plays.
  function lookAround(state) {
    const dealerPlays = state.phase === 'DEALER' || state.phase === 'ROUND_OVER';
    const playing = turnCards(state);
    seats.forEach((seat, n) => seat.look(dealerPlays ? DEALER.cards : n === state.turn?.seat ? null : playing));
  }

  // How each horse feels about where the cards have left it.
  function setMoods(state) {
    state.seats.forEach((player, seat) => player && seats[seat].feel(moodOf(state, player, seat)));
    dealerMood = state.dealer.bust ? 'gutted' : 'idle';
    if (clock >= dazedUntil) dealerHorse.setMood(dealerMood);
  }

  function moodOf(state, player, seat) {
    if (!player.connected) return 'asleep';
    const net = netOf(player);
    if (state.phase === 'ROUND_OVER' && net > 0) return 'happy';
    if (state.phase === 'ROUND_OVER' && net < 0) return throwsATantrum(player) || fumingOver[seat] === state.round ? 'angry' : 'gutted';
    const live = player.hands.filter((hand) => !hand.bust);
    if (player.hands.length && !live.length) return 'gutted';
    if (state.turn?.seat === seat) return 'keen';
    if (!live.length || !live.every((hand) => hand.done) || state.phase === 'ROUND_OVER') return 'idle';
    const best = Math.max(...live.map((hand) => hand.total));
    if (best >= REACTION.smugFrom) return 'smug';
    return state.phase === 'DEALER' && best < REACTION.tenseBelow ? 'tense' : 'idle';
  }

  // ---------------------------------------------------------------- the end of the round

  // Every horse takes its result the way a person would, in proportion, and the table answers the big ones.
  // One that has lost too often in a row takes it out on the dealer instead, unless the room is playing catch-up.
  function takeResults(state) {
    const awake = (player, seat) => player?.connected && player.hands.length && seats[seat].horse;
    outcomes = state.seats.map((player, seat) => (awake(player, seat) ? outcomeOf(player) : null));
    countLosses(state);
    const attacker = state === latest ? attackerOf(state) : null;
    outcomes.forEach((outcome, seat) => {
      if (seat === attacker) attack(state, seat, outcome);
      else if (outcome) takeResult(state, seat, outcome);
    });

    const star = outcomes.indexOf('blackjack');
    if (star >= 0) answer(star, 'applaud', SEATS, { willing: (other) => !LOSSES.has(outcomes[other]) });
    const dancer = outcomes.indexOf('bigWin');
    if (dancer >= 0) lookRound(dancer, headOf(dancer));
    if (outcomes.some((outcome) => LOSSES.has(outcome))) dealer.act('sweep');
  }

  // Only rounds a player had hands in count, and results missed while the window was away break every run.
  function countLosses(state) {
    if (state.round !== resultsRound + 1) lossesRunning.fill(0);
    resultsRound = state.round;
    state.seats.forEach((player, seat) => {
      if (player?.hands.length) lossesRunning[seat] = netOf(player) < 0 ? lossesRunning[seat] + 1 : 0;
    });
  }

  // Of the horses that have just lost too often in a row, the one that lost most this round; the lowest seat
  // on a tie.
  function attackerOf(state) {
    let attacker = null;
    outcomes.forEach((outcome, seat) => {
      if (!LOSSES.has(outcome) || lossesRunning[seat] < LOSSES_BEFORE_AN_EXECUTION) return;
      if (attacker === null || netOf(state.seats[seat]) < netOf(state.seats[attacker])) attacker = seat;
    });
    return attacker;
  }

  // How the dealer is killed goes by the round, so that everyone at the table sees the same.
  function attack(state, seat, outcome) {
    cue(outcome);
    if (lossesRunning[seat] === LOSSES_BEFORE_AN_EXECUTION) {
      execution.start(seat, WAYS[(state.round + seat) % WAYS.length]);
      return;
    }
    lossesRunning[seat] = 0;
    lastAttacker = seat;
    brawl.start(seat);
  }

  function outcomeOf(player) {
    const net = netOf(player);
    if (net > 0 && player.hands.some((hand) => hand.result === 'BLACKJACK')) return 'blackjack';
    if (net >= REACTION.danceAt) return 'bigWin';
    if (net > 0) return 'win';
    if (net === 0) return 'push';
    if (player.balance < SMALLEST_BANANA) return 'broke';
    return throwsATantrum(player) ? 'bigLoss' : 'loss';
  }

  function throwsATantrum(player) {
    return -netOf(player) >= REACTION.tantrumAt && player.balance >= SMALLEST_BANANA;
  }

  function takeResult(state, seat, outcome) {
    cue(outcome);
    if (outcome === 'blackjack') {
      seats[seat].leap();
      stage.punch(REACTION.shake);
      piles.burst(seatPoint(seat, REACH.bet));
    } else if (outcome === 'broke') {
      seats[seat].faint();
    } else if (LOSSES.has(outcome)) {
      takeLoss(state, seat, outcome);
    } else {
      seats[seat].act(RESULT_GESTURES[outcome]);
    }
  }

  // A small loss is shrugged off the first time, and hurts as much as a bigger one when it comes on top of another.
  function takeLoss(state, seat, outcome) {
    const hurts = -netOf(state.seats[seat]) >= REACTION.thunkAt || lossesRunning[seat] > 1;
    const ways = outcome === 'bigLoss' ? FURIOUS : hurts ? SORE : ['facepalm'];
    const gesture = ways[(state.round + seat) % ways.length];
    if (gesture === 'tantrum') {
      seats[seat].tantrum();
    } else if (gesture in OUTBURSTS) {
      fumingOver[seat] = state.round;
      seats[seat].outburst(gesture);
    } else {
      seats[seat].act(gesture);
      return;
    }
    dealer.look(headOf(seat));
  }

  // ---------------------------------------------------------------- the company

  // The others at the table answer something that happened at `seat`: they all look round, and up to `count`
  // of them (only those `willing`, in `order`: the nearest first unless told otherwise) answer with `gesture`,
  // one after another. A horse still busy with its own business answers only if it will be free soon, unless
  // the answer is a `reflex`, which cuts in on whatever it is doing.
  function answer(seat, gesture, count, { willing = () => true, order = nearestTo(seat), reflex = false } = {}) {
    const about = headOf(seat);
    const lagOf = (them) => (reflex && them.freeIn < Infinity ? 0 : them.freeIn);
    let answered = 0;
    for (const other of order) {
      const them = seats[other];
      if (!them.horse) continue;
      them.glance(about, REACTION.glance);
      const lag = lagOf(them);
      if (answered === count || !willing(other) || lag > REACTION.answerWithin) continue;
      answered++;
      wait(lag + answered * REACTION.answerGap).then(() => {
        if (lagOf(them) === 0) them.act(gesture, about);
      });
    }
  }

  function lookRound(seat, point) {
    for (const other of nearestTo(seat)) seats[other].glance(point, REACTION.glance);
  }

  function nearestTo(seat) {
    return [...seats.keys()].filter((other) => other !== seat).sort((a, b) => Math.abs(a - seat) - Math.abs(b - seat));
  }

  function headOf(seat) {
    return seatPoint(seat, REACH.chair - 0.6, 2.3);
  }

  function walkerInRoom() {
    for (const seat of seats) {
      const at = seat.walker;
      if (at) return at;
    }
    return null;
  }

  // The dealer keeps its hooves busy between rounds and while it waits on a slow player.
  function keepDealerBusy() {
    if (!current || clock < nextBusiness || clock < dealerFreeAt) return;
    const between = current.phase === 'BETTING';
    const waiting = current.phase === 'PLAYING' && clock - turnSince > DEALER_IDLE.slowPlayer;
    if (!between && !waiting) return;
    dealer.act(between && Math.random() < 0.5 ? 'shuffle' : 'adjustTie');
    nextBusiness = clock + MathUtils.randFloat(DEALER_IDLE.soonest, DEALER_IDLE.latest);
  }

  // ---------------------------------------------------------------- the table getting hit

  // The first slam makes everything on the table jump and the dealer cower, the second throws what lies near
  // the hooves, and the third sends everything flying.
  function slammed(seat, slam) {
    if (!brawl.tableStands) return;
    const strength = (slam + 1) / TANTRUM_SLAMS.length;
    const hooves = seatPoint(seat, REACH.bet + 0.15);
    cue('slam', strength);
    stage.punch(TANTRUM.shake * strength);
    if (slam === 0) {
      jump();
      dealer.act('cower');
      answer(seat, 'gasp', TANTRUM.gasps, { reflex: true });
    } else if (slam === 1) {
      mess.scatter(looseThings(), hooves, TANTRUM.nearReach, TANTRUM.nearSpeed, TANTRUM.nearLift);
      grabPints(seat);
    } else {
      cue('scatter');
      mess.scatter(looseThings(), hooves, TANTRUM.farReach, TANTRUM.farSpeed, TANTRUM.farLift);
    }
  }

  // One bang, with a hoof or a head: everything on the table hops, and a hard one gets a start out of the company.
  function banged(seat, strength) {
    if (!brawl.tableStands) return;
    cue('slam', strength);
    stage.punch(TANTRUM.shake * strength);
    jump(strength);
    if (strength < OUTBURST.gaspAt) return;
    if (clock >= dealerFreeAt) dealer.act('wince');
    answer(seat, 'gasp', OUTBURST.gasps, { reflex: true });
  }

  // What is still in the air from the last bang is left to come down first.
  function jump(strength = 1) {
    for (const { object } of looseThings()) {
      if (hopping.has(object)) continue;
      hopping.add(object);
      const rest = object.position.y;
      const kick = TANTRUM.jump * strength * MathUtils.randFloat(0.5, 1.2);
      tween({
        seconds: 0.32,
        easing: ease.linear,
        update: (k) => { object.position.y = rest + Math.sin(k * Math.PI) * kick; },
      }).then(() => hopping.delete(object));
    }
  }

  // The horses furthest from the fit snatch up their pints before they go flying, dropping whatever they were doing.
  function grabPints(seat) {
    const far = nearestTo(seat).reverse().filter((other) => seats[other].freeIn < Infinity);
    for (const other of far.slice(0, TANTRUM.pintGrabbers)) seats[other].slurp();
  }

  // Everything on the table that a slam can send flying: a pint at its horse's lips is safe. One knocked over
  // is replaced once `tableStands` resolves.
  function looseThings(tableStands) {
    const pints = seats.filter((seat) => seat.drink.throwable && !seat.drinking);
    const thrown = strewn.pickUpFromTable(TABLE_STANDING).map((object) => ({
      object,
      kind: 'banana',
      thrown: (landed) => strewn.fly(object, landed),
    }));
    return [
      ...thrown,
      ...cards.holders.map((object) => ({ object, kind: 'card' })),
      ...piles.bananas.map((object) => ({ object, kind: 'banana' })),
      ...pints.map(({ drink }) => ({ object: drink.glass, kind: 'pint', thrown: (landed) => drink.knockOver(landed, tableStands) })),
    ];
  }

  // A player pressed one of the horse's buttons. The opposable hoof and a banana in the face get a reaction out of
  // the table. `banana` is the server's name for the one thrown.
  function emote(seat, action, banana) {
    const acted = seats[seat].emote(action);
    // The banana is paid for, so it flies even when the horse is too busy to wind up for it.
    if (action === 'banana' && seats[seat].horse) wait(acted ? GESTURE_SECONDS.throwBanana * BANANA_RELEASE : 0).then(() => throwBanana(seat, banana));
    if (!acted || action !== 'flipOff') return;
    answer(seat, 'gasp', 1, { reflex: true });
    if (clock >= dealerFreeAt) wait(GESTURE_SECONDS.flipOff * 0.4).then(() => dealer.act('shrug'));
  }

  // Out of the thrower's hoof at the dealer's face, some throws harder than others: off the dealer and around the
  // room, to lie wherever it ends up.
  async function throwBanana(seat, id) {
    const banana = strewn.banana(id);
    const from = seatPoint(seat, REACH.chair - 0.45, 1.95, -0.2);
    banana.position.copy(from);
    banana.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const to = dealerHorse.root.localToWorld(DEALER_FACE.clone());
    to.x += MathUtils.randFloatSpread(2 * THROW.aimOff);
    to.y += MathUtils.randFloatSpread(2 * THROW.aimOff);
    const velocity = to.sub(from).divideScalar(THROW.seconds);
    velocity.y += 0.5 * GRAVITY * THROW.seconds;
    velocity.multiplyScalar(1 + MathUtils.randFloatSpread(2 * THROW.hardness));
    const spin = new Vector3().randomDirection().multiplyScalar(THROW.spin);
    inFlight++;
    await strewn.fly(banana, mess.toss(banana, 'banana', velocity, spin));
    inFlight--;
  }

  // The thrown banana lying nearest to (x, y) on screen, within reach of a press there, or null. One on the floor
  // with the table over it is out of reach.
  function bananaAt(x, y) {
    let nearest = null;
    let best = PICK_UP.reach;
    strewn.eachLying((id, at) => {
      const seen = stage.toScreen(at);
      const distance = Math.hypot(seen.x - x, seen.y - y);
      if (seen.visible && distance < best && !underTheTable(at)) [nearest, best] = [id, distance];
    });
    return nearest;
  }

  function underTheTable(at) {
    if (at.y >= TABLE.height || !brawl.tableStands) return false;
    const eye = stage.eye;
    return eye.y > TABLE.height && overTable(eye.clone().lerp(at, (eye.y - TABLE.height) / (eye.y - at.y)));
  }

  // `seat`'s player picked up a thrown banana: it hops from where it lies over to their horse.
  function pickUp(seat, id) {
    const banana = strewn.take(id);
    if (!banana) return;
    const from = banana.position.clone();
    const to = seatPoint(seat, REACH.chair - 0.45, 1.6);
    tween({
      seconds: PICK_UP.seconds,
      easing: ease.inOut,
      update: (k) => {
        banana.position.lerpVectors(from, to, k);
        banana.position.y += Math.sin(k * Math.PI) * PICK_UP.arc;
      },
    }).then(() => {
      scene.remove(banana);
      cue('bananaLand', 0);
    });
  }

  // A banana bouncing off the dealer. One in the face makes it wince.
  function bananaHit(speed, head) {
    cue('slap', Math.min(1, speed / 6));
    if (!head) return;
    if (clock >= dealerFreeAt) dealer.act('wince');
  }

  return {
    sync,
    emote,
    // How far gone on ketamine the horse in `seat` is, 0 to 1.
    numbness: (seat) => seats[seat]?.horse?.numb ?? 0,
    bananaAt,
    pickUp,
    onTap: stage.onTap,
    everyFrame: stage.everyFrame,
    toScreen: stage.toScreen,
    advance: stage.advance,
    focusOn: stage.focusOn,
    reserveBottom: stage.reserveBottom,
    resetView: stage.resetView,
    get viewMoved() {
      return stage.viewMoved;
    },
    get tableStands() {
      return brawl.tableStands;
    },
    get filming() {
      return stage.filming;
    },
  };
}
