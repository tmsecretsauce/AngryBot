// What is pinned to places in the room: the dealer's total, a quiet total beside each other player's hand,
// the name and bananas of whoever's turn it is or whichever horse is pointed at, and a sit button on each
// empty chair while I have no seat. Each stays over its point as the camera moves, and hides when its point
// cannot be seen.

import { CARD, DEALER, REACH, handPoint, seatPoint } from './scene/layout.js';
import { mySeatIndex } from './session.js';
import { CAMERA, PEEK } from './tuning.js';
import { $, $$, BANANA, esc, fmt, icon, totalKind, totalText } from './view.js';

const ON_THE_TABLE = /^(dealer|total)/; // labels that go when the table is thrown
const anchors = new Map(); // label id -> its point in the room
let game = null;
let shown = null;          // the table the labels were last pinned for
let peeked = null;         // the seat pointed at, if any
let unpeekTimer = 0;

export function setUpLabels(theGame, canvas) {
  game = theGame;
  game.everyFrame.push(placeLabels);
  watchPointing(canvas);
}

export function pinLabels(table) {
  shown = table;
  const mine = mySeatIndex(table);
  const besideDealer = DEALER.cards.clone();
  besideDealer.x += (table.dealer.cards.length * DEALER.cardStep + CARD.width) / 2 + CAMERA.totalGap;

  $('#labels').innerHTML =
    label('dealer', besideDealer, table.dealer.cards.length && totalHtml(table.dealer, 'dealer')) +
    table.seats.map((player, seat) => {
      if (!player) return mine < 0 ? sitLabel(seat) : '';
      return seat === mine ? '' : playerLabels(table, player, seat);
    }).join('');
  showPeek();
}

function label(id, point, html) {
  anchors.set(id, point);
  return html ? `<div class="label" data-at="${id}">${html}</div>` : '';
}

function totalHtml(hand, kind = '') {
  return `<span class="total number ${kind} ${totalKind(hand)}">${totalText(hand)}</span>`;
}

function sitLabel(seat) {
  const button = `<button class="sit" data-action="sit" data-seat="${seat}" aria-label="Sit">${icon('sit')}</button>`;
  return label(`sit${seat}`, seatPoint(seat, REACH.chair, 1), button);
}

function playerLabels(table, player, seat) {
  const hands = player.hands.length;
  const totals = player.hands.map((hand, h) => {
    const middle = (hand.cards.length - 1) / 2;
    const point = handPoint(seat, h, hands, middle, CARD.width / 2 + CAMERA.totalGap);
    return label(`total${seat}-${h}`, point, hand.cards.length && totalHtml(hand, 'theirs'));
  }).join('');

  const turn = table.phase === 'PLAYING' && table.turn?.seat === seat;
  const away = !player.connected || player.leaving;
  const plate = `<div class="plate ${turn ? 'turn' : ''} ${away ? 'away' : ''}" data-seat="${seat}">
    <span class="name">${esc(player.name)}</span>
    <span class="purse number">${BANANA}${fmt(player.balance)}</span>
    <i class="timer"></i>
  </div>`;
  return totals + label(`plate${seat}`, seatPoint(seat, REACH.chair + 0.5, 1.3), plate);
}

function placeLabels() {
  for (const element of $$('[data-at]')) {
    const id = element.dataset.at;
    const { x, y, visible: inShot } = game.toScreen(anchors.get(id));
    const visible = inShot && !game.filming && (game.tableStands || !ON_THE_TABLE.test(id));
    element.hidden = !visible;
    if (visible) element.style.transform = `translate(${x - element.offsetWidth / 2}px, ${y - element.offsetHeight / 2}px)`;
  }
}

// ---------------------------------------------------------------- pointing at a horse

// Listens beside the camera's own dragging on the canvas, never instead of it.
function watchPointing(canvas) {
  let down = null;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') peek(seatNear(e));
  });
  canvas.addEventListener('pointerleave', () => peek(null));
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => {
    const tapped = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < PEEK.tapSlop;
    if (!tapped || e.pointerType === 'mouse') return;
    peek(seatNear(e));
    clearTimeout(unpeekTimer);
    unpeekTimer = setTimeout(() => peek(null), PEEK.seconds * 1000);
  });
}

function seatNear({ clientX, clientY }) {
  const mine = mySeatIndex(shown);
  let nearest = null;
  let best = PEEK.reach;
  shown?.seats.forEach((player, seat) => {
    if (!player || seat === mine) return;
    for (const point of [seatPoint(seat, REACH.chair, 1.5), seatPoint(seat, REACH.firstCard)]) {
      const { x, y, visible } = game.toScreen(point);
      const distance = Math.hypot(x - clientX, y - clientY);
      if (visible && distance < best) [nearest, best] = [seat, distance];
    }
  });
  return nearest;
}

function peek(seat) {
  if (seat === peeked) return;
  peeked = seat;
  showPeek();
}

function showPeek() {
  for (const plate of $$('.plate')) plate.classList.toggle('peek', Number(plate.dataset.seat) === peeked);
}
