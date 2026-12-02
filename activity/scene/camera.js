// The camera: the shot it frames by itself, where the player moves it, how it sways and bounces, and the shots a scene
// is filmed in.
// A view circles a point on the table: turned `yaw` round it, raised `pitch` above it, `distance` away.

import { Euler, MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { effects } from '../settings.js';
import { CAMERA } from '../tuning.js';
import { createControls } from './controls.js';
import { CARD, DEALER, REACH, ROOM, SEATS, TABLE, seatPoint } from './layout.js';
import { calm, ease, tween } from './tween.js';

// The shot the camera frames by itself never turns: it looks down the same way and slides only across
// and up the screen, and back from the table.
const TILT = MathUtils.degToRad(CAMERA.tilt);
const HOME_PITCH = Math.PI / 2 - TILT;
const LOWEST_PITCH = MathUtils.degToRad(CAMERA.lowestPitch);
const ACROSS = new Vector3(1, 0, 0);
const UP = new Vector3(0, Math.sin(TILT), -Math.cos(TILT));
const BACK = new Vector3(0, Math.cos(TILT), Math.sin(TILT));
const MIDDLE_SEATS = [SEATS / 2 - 1, SEATS / 2];

// The horses' heads, the dealer's first.
const EVERY_SEAT = Array.from({ length: SEATS }, (_, seat) => seat);
const HEADS = [new Vector3(...CAMERA.dealerHead), ...EVERY_SEAT.map((seat) => seatPoint(seat, REACH.chair, CAMERA.headHeight))];

// The shots: the table with everyone at it, the table alone, and one player's end of it.
const TABLE_SHOT = [...dealerSpots(), ...EVERY_SEAT.flatMap(seatSpots)];
const PLAYERS_SHOT = [...TABLE_SHOT, ...HEADS];

export function createCamera(canvas) {
  const camera = new PerspectiveCamera(CAMERA.fov, 1, 0.1, 60);
  camera.rotation.order = 'YXZ';
  const tanHalfFov = Math.tan(MathUtils.degToRad(CAMERA.fov / 2));
  const home = createView(); // the shot the camera frames by itself
  const goal = createView(); // where the player has put it
  const shown = createView(); // where it is, easing toward one or the other
  const direction = new Vector3(); // from the table toward the camera
  const standing = new Vector3();
  const underPointer = new Vector3();
  const facing = new Euler();
  const seen = new Vector3();
  const filmed = { eye: new Vector3(), at: new Vector3(), turn: new Quaternion(), look: new Matrix4(), point: new Vector3() };
  let film = null; // the shot a scene is being filmed in: { from, to, along, share }
  let framed = false;
  let moved = false;
  let held = false;
  let steadiness = 1;
  let bottomSpace = CAMERA.bottomSpace;
  let closeShot = closeShotOf(null);
  let tiny = false;
  let upright = false;
  let now = 0;
  let punchedAt = 0;
  let punchStrength = 0;
  let rollSide = 1;
  let takeTap = () => false;

  const controls = createControls(canvas, { turn, slide, zoom, hold, goHome, tap: (x, y) => takeTap(x, y) });

  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    chooseShot();
  }

  // A tiny window shows the table alone, an upright one the player's end of the table, and any other the
  // table with everyone at it. Each line takes a little more to cross back over than it did to cross, so a
  // window dragged across one settles instead of flicking.
  function chooseShot() {
    const { clientWidth: width, clientHeight: height } = canvas;
    tiny = Math.min(width, height) < CAMERA.tinyWindow * (tiny ? CAMERA.stickiness : 1);
    upright = width / height < (upright ? CAMERA.stickiness : 1 / CAMERA.stickiness);
    frameHome(tiny ? TABLE_SHOT : upright ? closeShot : PLAYERS_SHOT);
  }

  // The nearest place to stand with every point on screen, clear of the edges and the buttons. Each point
  // limits how far across and up the camera may go for a given distance back, and the nearest distance is
  // where those limits meet. Room to spare is shared between the sides, and left at the bottom.
  function frameHome(points) {
    const { clientWidth: width, clientHeight: height } = canvas;
    const sideways = tanHalfFov * camera.aspect * (1 - (2 * CAMERA.margin) / width);
    const above = tanHalfFov * (1 - (2 * CAMERA.margin) / height);
    const below = tanHalfFov * (1 - (2 * (CAMERA.margin + bottomSpace)) / height);
    let leftmost = -Infinity;
    let rightmost = Infinity;
    let lowest = -Infinity;
    let highest = Infinity;
    for (const point of points) {
      const depth = -point.dot(BACK);
      const across = point.dot(ACROSS);
      const up = point.dot(UP);
      leftmost = Math.max(leftmost, across - sideways * depth);
      rightmost = Math.min(rightmost, across + sideways * depth);
      lowest = Math.max(lowest, up - above * depth);
      highest = Math.min(highest, up + below * depth);
    }
    const back = Math.max((leftmost - rightmost) / (2 * sideways), (lowest - highest) / (above + below));
    const position = new Vector3()
      .addScaledVector(ACROSS, (leftmost + rightmost) / 2)
      .addScaledVector(UP, lowest - above * back)
      .addScaledVector(BACK, back);
    // A window with no size yet has no shot. One bad number here would never ease back out of the view, so
    // the camera waits for a real window and starts from its shot.
    if (!Number.isFinite(position.lengthSq())) return;
    home.distance = (position.y - TABLE.height) / BACK.y;
    home.target.copy(position).addScaledVector(BACK, -home.distance);
    if (!framed) copyView(shown, home);
    framed = true;
  }

  // The player takes over from wherever the camera is at that moment.
  function takeOver() {
    cutFilm();
    if (moved) return;
    moved = true;
    copyView(goal, shown);
  }

  // Dragging the pointer `dx`, `dy` pixels: across turns the camera round the table, down raises it.
  function turn(dx, dy) {
    takeOver();
    goal.yaw -= dx * CAMERA.turnSpeed;
    goal.pitch = MathUtils.clamp(goal.pitch + dy * CAMERA.turnSpeed, LOWEST_PITCH, Math.PI / 2);
    settle();
  }

  // Slides the point the camera circles along the floor, the way the drag goes, as far as the pixels span
  // at that distance.
  function slide(dx, dy) {
    takeOver();
    const metres = (2 * goal.distance * tanHalfFov) / canvas.clientHeight;
    const cos = Math.cos(goal.yaw);
    const sin = Math.sin(goal.yaw);
    goal.target.x -= (dx * cos + dy * sin) * metres;
    goal.target.z -= (dy * cos - dx * sin) * metres;
    keepTargetInside(goal.target);
    settle();
  }

  // Moves `factor` times as far from the table, toward or away from whatever lies under (x, y) on screen.
  function zoom(factor, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
    takeOver();
    const reach = place(goal, standing);
    const farthest = Math.min(Math.max(CAMERA.farthest, home.distance), wallReach(goal.target, direction));
    const distance = MathUtils.clamp(reach * factor, Math.min(CAMERA.nearest, reach), farthest);
    const pointsAtFloor = floorUnder(x, y);
    goal.distance = distance;
    if (pointsAtFloor) {
      goal.target.sub(underPointer).multiplyScalar(distance / reach).add(underPointer);
      keepTargetInside(goal.target);
    }
    settle();
  }

  // Finds where the line through (x, y) on screen, from the camera at `standing`, meets the table's height.
  function floorUnder(x, y) {
    underPointer.set(
      ((2 * x) / canvas.clientWidth - 1) * tanHalfFov * camera.aspect,
      (1 - (2 * y) / canvas.clientHeight) * tanHalfFov,
      -1,
    ).applyEuler(facing.set(-pitchFrom(goal.target, standing), goal.yaw, 0, 'YXZ'));
    if (underPointer.y >= 0) return false;
    underPointer.multiplyScalar((TABLE.height - standing.y) / underPointer.y).add(standing);
    return true;
  }

  function hold(holding) {
    held = holding;
  }

  function goHome() {
    cutFilm();
    controls.stop();
    moved = false;
    shown.yaw = MathUtils.euclideanModulo(shown.yaw + Math.PI, 2 * Math.PI) - Math.PI;
  }

  function update(time, dt) {
    now = time;
    controls.update(dt);
    const ease = calm ? 1 : 1 - Math.exp(-(moved ? CAMERA.follow : CAMERA.glide) * dt);
    easeView(shown, moved ? goal : home, ease);
    steadiness += ((held ? 0 : 1) - steadiness) * ease;
    place(shown, camera.position);
    camera.rotation.set(-pitchFrom(shown.target, camera.position), shown.yaw, 0);
    if (film) showFilm();
    if (!calm) shake(time);
    camera.updateMatrixWorld();
  }

  // Cuts to the shot `from` and moves over `seconds` to the shot `to`. A shot is { eye, at, fov, roll }; its two points
  // are fixed, or functions asked every frame. The player's own view comes back when they move it or the film ends.
  function startFilm(from, to = from, seconds = 0) {
    if (calm) return;
    const shot = { from, to, along: 0, share: 1 };
    film = shot;
    tween({ seconds, easing: ease.gentle, update: (k) => { shot.along = k; } });
  }

  // Glides from the last shot back to the player's own view.
  function endFilm(seconds) {
    const shot = film;
    if (!shot) return;
    tween({ seconds, easing: ease.inOut, update: (k) => { shot.share = 1 - k; } }).then(() => film === shot && cutFilm());
  }

  function cutFilm() {
    film = null;
    setLens(CAMERA.fov);
  }

  function showFilm() {
    const { from, to, along, share } = film;
    const { eye, at, turn, look } = filmed;
    between(eye, from.eye, to.eye, along);
    between(at, from.at, to.at, along);
    turn.setFromRotationMatrix(look.lookAt(eye, at, camera.up));
    camera.position.lerp(eye, share);
    camera.quaternion.slerp(turn, share);
    camera.rotateZ(MathUtils.lerp(from.roll ?? 0, to.roll ?? 0, along) * share);
    setLens(MathUtils.lerp(CAMERA.fov, fovOf(MathUtils.lerp(from.fov, to.fov, along)), share));
  }

  function between(point, from, to, along) {
    point.copy(typeof from === 'function' ? from() : from);
    if (to !== from) point.lerp(typeof to === 'function' ? to() : to, along);
  }

  // A shot is framed for a window half as wide again as it is tall; a narrower one opens the lens to fit as much in.
  function fovOf(fov) {
    const wider = Math.max(1, CAMERA.filmAspect / camera.aspect);
    const half = Math.atan(Math.tan(MathUtils.degToRad(fov) / 2) * wider);
    return Math.min(CAMERA.widestLens, MathUtils.radToDeg(half) * 2);
  }

  function setLens(fov) {
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  // Puts the camera for `view` into `position`: drawn in short of a wall rather than through it, and lifted
  // clear of the horses and the table. Returns how far along its line from the table it stands.
  function place(view, position) {
    direction.set(
      Math.sin(view.yaw) * Math.cos(view.pitch),
      Math.sin(view.pitch),
      Math.cos(view.yaw) * Math.cos(view.pitch),
    );
    const reach = Math.min(view.distance, wallReach(view.target, direction));
    position.copy(view.target).addScaledVector(direction, reach);
    position.y = Math.max(position.y, clearHeight(position));
    return reach;
  }

  // Moves the player's view to wherever the camera was lifted to, so that a drag back down moves it at once.
  function settle() {
    place(goal, standing);
    goal.pitch = pitchFrom(goal.target, standing);
    goal.distance = Math.max(goal.distance, standing.distanceTo(goal.target));
  }

  // The camera idles like a hand-held one, held still while the player has it, and bounces when the table
  // is punched. Both turn it a little about its own axes, so they look the same from anywhere.
  function shake(time) {
    const sway = CAMERA.drift * steadiness;
    const age = time - punchedAt;
    const bounce = punchStrength * Math.exp(-CAMERA.punchFade * age) * Math.sin(CAMERA.punchRate * age);
    camera.rotateY(Math.sin(time * 0.21) * sway);
    camera.rotateX(Math.cos(time * 0.17) * sway + bounce * CAMERA.punch);
    camera.rotateZ(bounce * rollSide * CAMERA.punchRoll);
  }

  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    camera,
    update,
    film: startFilm,
    endFilm,
    get filming() {
      return film !== null;
    },
    get moved() {
      return moved;
    },
    resetView: goHome,
    onTap(handle) {
      takeTap = handle;
    },
    punch(strength) {
      punchStrength = strength * effects();
      punchedAt = now;
      rollSide = Math.random() < 0.5 ? -1 : 1;
    },
    focusOn(seat) {
      closeShot = closeShotOf(seat);
      chooseShot();
    },
    reserveBottom(pixels) {
      bottomSpace = pixels;
      chooseShot();
    },
    toScreen(point) {
      seen.copy(point).project(camera);
      return {
        x: ((seen.x + 1) / 2) * canvas.clientWidth,
        y: ((1 - seen.y) / 2) * canvas.clientHeight,
        visible: Math.abs(seen.x) <= 1 && Math.abs(seen.y) <= 1 && Math.abs(seen.z) < 1,
      };
    },
  };
}

function createView() {
  return { target: new Vector3(), yaw: 0, pitch: HOME_PITCH, distance: 1 };
}

function copyView(to, from) {
  to.target.copy(from.target);
  to.yaw = from.yaw;
  to.pitch = from.pitch;
  to.distance = from.distance;
}

function easeView(view, toward, share) {
  view.target.lerp(toward.target, share);
  view.yaw += (toward.yaw - view.yaw) * share;
  view.pitch += (toward.pitch - view.pitch) * share;
  view.distance += (toward.distance - view.distance) * share;
}

// How far from `target` the camera can go along `direction` before it comes within reach of a wall. The
// walls are taken to rise for ever: the camera may look down through the ceiling, but never through a wall.
function wallReach(target, direction) {
  const gap = CAMERA.wallGap;
  const acrossRoom = direction.x > 0 ? ROOM.east - gap - target.x : target.x - ROOM.west - gap;
  const alongRoom = direction.z > 0 ? ROOM.south - gap - target.z : target.z - ROOM.north - gap;
  return Math.min(acrossRoom / Math.abs(direction.x), alongRoom / Math.abs(direction.z));
}

function pitchFrom(target, position) {
  return Math.atan2(position.y - target.y, Math.hypot(position.x - target.x, position.z - target.z));
}

// How low the camera may come: over the heads of the horses round the table, and further out no lower
// than their eyes.
function clearHeight({ x, z }) {
  const { top, radius, fade } = CAMERA.crowd;
  return MathUtils.lerp(top, CAMERA.eyeLevel, MathUtils.smoothstep(Math.hypot(x, z), radius, radius + fade));
}

function keepTargetInside(target) {
  const gap = CAMERA.targetGap;
  target.x = MathUtils.clamp(target.x, ROOM.west + gap, ROOM.east - gap);
  target.z = MathUtils.clamp(target.z, ROOM.north + gap, ROOM.south - gap);
}

function closeShotOf(seat) {
  const seats = seat === null ? MIDDLE_SEATS : [seat];
  return [HEADS[0], ...dealerSpots(), ...seats.flatMap(seatSpots)];
}

// The corners of what a player needs to read: the longest hand, split either way, its totals beside it, and
// the bet beyond it.
function seatSpots(seat) {
  const near = REACH.firstCard - CARD.height / 2;
  const far = REACH.firstCard + REACH.splitBack + (CAMERA.longestHand - 1) * REACH.cardStep + CARD.height / 2;
  const across = REACH.splitAcross + CARD.width / 2 + CAMERA.totalGap;
  return [[near, -across], [near, across], [far, -across], [far, across]]
    .map(([reach, sideways]) => seatPoint(seat, reach, TABLE.height, sideways));
}

// The corners of the dealer's longest hand, with its total beside it.
function dealerSpots() {
  const halfSpan = (CAMERA.longestHand * DEALER.cardStep + CARD.width) / 2 + CAMERA.totalGap;
  const halfDepth = CARD.height / 2;
  return [[-halfSpan, -halfDepth], [halfSpan, -halfDepth], [-halfSpan, halfDepth], [halfSpan, halfDepth]]
    .map(([x, z]) => DEALER.cards.clone().add(new Vector3(x, 0, z)));
}
