// The renderer, the scene and the frame loop.

import {
  ACESFilmicToneMapping, Clock, MathUtils, PCFSoftShadowMap, PMREMGenerator, Scene, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createCamera } from './camera.js';
import { addLights } from './lights.js';
import { advanceTweens } from './tween.js';

const SLOW_FRAME = 1 / 40;
const FAST_FRAME = 1 / 55;
const EXPOSURE = 1.05;

export function createStage(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  addLights(scene);

  const view = createCamera(canvas);

  const sharpest = Math.min(devicePixelRatio, 2);
  let pixelRatio = sharpest;
  renderer.setPixelRatio(pixelRatio);
  const resize = () => renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  // Resizing wipes the canvas after this frame was drawn, so it is drawn again or the window blinks black.
  new ResizeObserver(() => {
    resize();
    renderer.render(scene, view.camera);
  }).observe(canvas);
  resize();

  // Discord shares the GPU with us: when frames run slow for a while, render fewer pixels, and when they
  // have run fast for a good while, try a few more. A window that is hidden or not in focus is given
  // fewer frames by the browser, which says nothing about the GPU.
  let slowFor = 0;
  let fastFor = 0;
  function easeLoad(dt) {
    if (document.hidden || !document.hasFocus()) return;
    slowFor = dt > SLOW_FRAME ? slowFor + dt : 0;
    fastFor = dt < FAST_FRAME ? fastFor + dt : 0;
    const step = slowFor > 2 && pixelRatio > 1 ? -0.25 : fastFor > 12 && pixelRatio < sharpest ? 0.25 : 0;
    if (!step) return;
    pixelRatio = MathUtils.clamp(pixelRatio + step, 1, sharpest);
    renderer.setPixelRatio(pixelRatio);
    slowFor = fastFor = 0;
  }

  const clock = new Clock();
  const everyFrame = [];
  let time = 0;
  let cameraTime = 0;
  let pace = 1;

  function playFrame(dt) {
    cameraTime += dt;
    view.update(cameraTime, dt);
    const passed = dt * pace;
    time += passed;
    advanceTweens(passed);
    for (const update of everyFrame) update(time, passed);
    renderer.render(scene, view.camera);
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    easeLoad(dt); // before the frame is drawn: a change of resolution wipes the canvas
    playFrame(dt);
  });

  return {
    renderer,
    scene,
    everyFrame,
    // Plays the room forward by hand, a sixtieth of a second at a time, without waiting for the clock.
    // The preview pages use it to look at a moment of an animation; a hidden tab gets no frames of its own.
    async advance(seconds) {
      for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 60) {
        playFrame(1 / 60);
        for (let turn = 0; turn < 4; turn++) await null;
      }
    },
    punch: view.punch,
    // How fast everything in the room goes, 1 as it should; the camera keeps its own time.
    set pace(rate) {
      pace = rate;
    },
    // How bright the picture is, 1 as it should be.
    set brightness(amount) {
      renderer.toneMappingExposure = EXPOSURE * amount;
    },
    // Films the room in a shot of its own, and goes back to the player's view; see camera.js.
    film: view.film,
    endFilm: view.endFilm,
    get filming() {
      return view.filming;
    },
    // Gets the GPU ready to draw `object`, which is not in the room yet, so that it does not stall when it appears.
    warmUp: (object) => renderer.compileAsync(object, view.camera, scene),
    // `handle(x, y)` is offered every tap on the room first, and returns whether it was for it.
    onTap: view.onTap,
    // Whose end of the table an upright window frames: a seat number, or null for the dealer and the middle.
    focusOn: view.focusOn,
    // How many pixels at the bottom of the window the buttons cover, kept clear of everything that matters.
    reserveBottom: view.reserveBottom,
    // Where a point in the room is on screen, in CSS pixels, and whether it is in the picture at all.
    toScreen: view.toScreen,
    // Where the camera is.
    eye: view.camera.position,
    // Eases back to the shot the camera frames by itself.
    resetView: view.resetView,
    // Whether the player has moved the camera away from that shot.
    get viewMoved() {
      return view.moved;
    },
  };
}
