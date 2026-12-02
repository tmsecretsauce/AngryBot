// The dive bar's back room around the table: plank floor, the rug, panelled walls with framed posters
// and a neon banana, a boarded ceiling, the barn door, the windows, the bar, and what stands round the
// walls. Laid out per layout.js. From outside it is a cutaway: every wall and the ceiling face only inward.

import { Float32BufferAttribute, Group, MathUtils, PlaneGeometry, Vector3 } from 'three';
import { addBar } from './bar.js';
import { CEILING_DEPTH, CEILING_TILE, addCeiling, ceilingMaterial } from './ceiling.js';
import { addCorner } from './corner.js';
import { addDoor } from './door.js';
import { box, createKit, tint, wallPlacement } from './kit.js';
import { addFishing } from './fishing.js';
import { DOOR, ROOM } from './layout.js';
import { addMachines } from './machines.js';
import { addNeonSign } from './neon.js';
import { addPatches } from './patches.js';
import { addPosters } from './posters.js';
import { addProps } from './props.js';
import { seededRandom } from './random.js';
import { addRug } from './rug.js';
import { addSnowboard } from './snowboard.js';
import { addTrapdoor } from './trapdoor.js';
import { FLOOR_TILE, PANEL_TILE, PLASTER_TILE, floorMaterial, panellingMaterial, plasterMaterial } from './surfaces.js';
import { addWindows } from './windows.js';

const WIDTH = ROOM.east - ROOM.west;
const DEPTH = ROOM.south - ROOM.north;
const MIDDLE_X = (ROOM.east + ROOM.west) / 2;
const MIDDLE_Z = (ROOM.south + ROOM.north) / 2;
const DADO_HEIGHT = PANEL_TILE.height;
const PANEL_DEPTH = 0.012; // the panelling stands this far proud of the plaster

// Each wall's length, where its middle is along it, and the doorway in it, in the wall's own x.
const WALLS = [
  { surface: 'north', length: WIDTH, middle: MIDDLE_X },
  { surface: 'south', length: WIDTH, middle: MIDDLE_X, doorway: [MIDDLE_X - DOOR.x - DOOR.width / 2, MIDDLE_X - DOOR.x + DOOR.width / 2] },
  { surface: 'west', length: DEPTH, middle: MIDDLE_Z },
  { surface: 'east', length: DEPTH, middle: MIDDLE_Z },
];

// Where the camera is beyond each surface that things are fixed to.
const OUTSIDE = {
  ceiling: ({ y }) => y > ROOM.wallHeight - CEILING_DEPTH,
  north: ({ z }) => z < ROOM.north,
  south: ({ z }) => z > ROOM.south,
  west: ({ x }) => x < ROOM.west,
  east: ({ x }) => x > ROOM.east,
};

export function createRoom(renderer) {
  const kit = createKit(renderer.capabilities.getMaxAnisotropy());
  const group = new Group();
  addFloor(kit);
  addRug(kit);
  addWalls(kit);
  addPatches(kit);
  addCeilingBoards(kit);
  addCeiling(kit);
  const trapdoor = addTrapdoor(kit);
  addDoor(kit, group);
  const snowfall = addWindows(kit);
  addPosters(kit, group);
  addFishing(kit, WALLS);
  const flicker = addNeonSign(kit, group);
  const scatter = seededRandom(41); // one stream for the bar's bottles and the props, in this order
  addBar(kit, group, scatter);
  addProps(kit, group, scatter);
  addCorner(kit);
  addMachines(kit, group);
  addSnowboard(kit);
  const meshes = kit.meshes();
  trapdoor.group.userData.surface = 'ceiling';
  cutaway([...meshes, trapdoor.group]);
  group.add(...meshes, trapdoor.group);
  const update = (seconds) => {
    flicker(seconds);
    snowfall(seconds);
  };
  return { group, trapdoor, update, dispose: () => dispose(group) };
}

function dispose(group) {
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry.dispose();
    for (const value of Object.values(object.material)) {
      if (value?.isTexture) value.dispose();
    }
    object.material.dispose();
    if (object.isInstancedMesh) object.dispose();
  });
}

// What is fixed to a wall or the ceiling hides while the camera is beyond that surface, as the surface
// itself does by facing only inward. The shell checks as it draws, so a change shows from the next frame.
function cutaway(objects) {
  const fixed = objects.filter((object) => OUTSIDE[object.userData.surface]);
  const camera = new Vector3();
  const look = (renderer, scene, viewer) => {
    camera.setFromMatrixPosition(viewer.matrixWorld);
    for (const object of fixed) object.visible = !OUTSIDE[object.userData.surface](camera);
  };
  for (const object of objects) {
    if (!OUTSIDE[object.userData.surface]) object.onBeforeRender = look;
  }
}

function addFloor(kit) {
  // Subdivided so the grime shading has vertices to darken toward the walls.
  const geometry = new PlaneGeometry(WIDTH, DEPTH, 48, 40).rotateX(-Math.PI / 2).translate(MIDDLE_X, 0, MIDDLE_Z);
  scaleUVs(geometry, WIDTH / FLOOR_TILE.width, DEPTH / FLOOR_TILE.height);
  kit.add(floorMaterial(kit), shadeGrime(geometry, 'floor'));
}

function addCeilingBoards(kit) {
  const geometry = new PlaneGeometry(WIDTH, DEPTH, 28, 24).rotateX(Math.PI / 2).translate(MIDDLE_X, ROOM.wallHeight, MIDDLE_Z);
  scaleUVs(geometry, WIDTH / CEILING_TILE.width, DEPTH / CEILING_TILE.height);
  kit.on('ceiling').add(ceilingMaterial(kit), shadeGrime(geometry, 'ceiling'));
}

// Panelling up to the dado rail and plaster above it, both broken round the doorway; then the rail, the
// skirting board, and a dark beam along the top, which belong to the wall and hide with it.
function addWalls(kit) {
  const plaster = plasterMaterial(kit);
  const panelling = panellingMaterial(kit);
  const bands = [
    { bottom: 0, top: DADO_HEIGHT, material: panelling, tile: PANEL_TILE, base: 0, depth: PANEL_DEPTH },
    { bottom: DADO_HEIGHT, top: DOOR.height, material: plaster, tile: PLASTER_TILE, base: DADO_HEIGHT, depth: 0 },
    { bottom: DOOR.height, top: ROOM.wallHeight, material: plaster, tile: PLASTER_TILE, base: DADO_HEIGHT, depth: 0 },
  ];
  const { wood, painted } = kit.materials;
  for (const { surface, length, middle, doorway } of WALLS) {
    const matrix = wallPlacement(surface, middle);
    const trim = kit.on(surface);
    for (const { bottom, top, material, tile, base, depth } of bands) {
      for (const [left, right] of spans(length, bottom < DOOR.height && doorway)) {
        const plane = wallPlane(left, right, bottom, top, tile, base, depth);
        kit.add(material, shadeGrime(plane.applyMatrix4(matrix), surface));
      }
    }
    for (const [left, right] of spans(length, doorway)) {
      const middleX = (left + right) / 2;
      trim.add(wood, tint(box(right - left, 0.05, 0.045, middleX, DADO_HEIGHT, 0.0225).applyMatrix4(matrix), 0x3d2a1e));
      trim.add(wood, tint(box(right - left, 0.15, 0.03, middleX, 0.075, 0.015).applyMatrix4(matrix), 0x2a1d15));
    }
    trim.add(painted, tint(box(length, 0.12, 0.08, 0, ROOM.wallHeight - 0.06, 0.04).applyMatrix4(matrix), 0x100d0b));
  }
}

// The stretches of a wall `length` long either side of a doorway, or the whole wall without one.
function spans(length, doorway) {
  if (!doorway) return [[-length / 2, length / 2]];
  return [[-length / 2, doorway[0]], [doorway[1], length / 2]];
}

// A piece of wall facing +Z, subdivided for the grime shading, its texture continuing from piece to piece.
function wallPlane(left, right, bottom, top, tile, base, depth) {
  const width = right - left;
  const height = top - bottom;
  const geometry = new PlaneGeometry(width, height, Math.ceil(width / 0.3), Math.ceil(height / 0.25))
    .translate((left + right) / 2, (bottom + top) / 2, depth);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / tile.width, (position.getY(i) - base) / tile.height);
  return geometry;
}

function scaleUVs(geometry, u, v) {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  return geometry;
}

// Darkens vertices near the other walls, the floor and the ceiling, and under the smoke line at the top of
// the walls. `own` is the surface the geometry lies on, which must not darken itself.
function shadeGrime(geometry, own) {
  const { position } = geometry.attributes;
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const distances = { west: x - ROOM.west, east: ROOM.east - x, north: z - ROOM.north, south: ROOM.south - z, floor: y };
    let shade = 0.8 + 0.2 * MathUtils.smoothstep(ROOM.wallHeight - y, 0, 0.9);
    for (const [surface, distance] of Object.entries(distances)) {
      if (surface !== own) shade *= 0.5 + 0.5 * MathUtils.smoothstep(distance, 0, 1.2);
    }
    colours.fill(shade, i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return geometry;
}
