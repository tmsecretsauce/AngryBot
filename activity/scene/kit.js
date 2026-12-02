// The kit the room is built with: canvas textures, static geometry batched into one mesh per material,
// every bottle (and its label) instanced, and the small geometry helpers the room's builders share. Things fixed
// to a wall or the ceiling are batched apart, by surface, so the room can hide them from outside.

import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, InstancedMesh, LatheGeometry,
  Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROOM } from './layout.js';
import { createMaterials } from './materials.js';

const UP = new Vector3(0, 1, 0);

// Each wall's own frame: x runs along the wall from `along` (world x or z), z out into the room.
const WALLS = {
  north: (along) => placement(along, 0, ROOM.north),
  south: (along) => placement(along, 0, ROOM.south, Math.PI),
  west: (along) => placement(ROOM.west, 0, along, Math.PI / 2),
  east: (along) => placement(ROOM.east, 0, along, -Math.PI / 2),
};

export function createKit(anisotropy) {
  const surfaces = new Map(); // 'room', 'ceiling' or a wall → { batches: material → geometries, bottles }
  const materials = createMaterials(texture);

  function texture(width, height, paint, { color = true, repeat = false } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d'));
    const map = new CanvasTexture(canvas);
    if (color) map.colorSpace = SRGBColorSpace;
    if (repeat) map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = anisotropy;
    return map;
  }

  // The same kit, adding to what is fixed to `surface`.
  function on(surface) {
    if (!surfaces.has(surface)) surfaces.set(surface, { batches: new Map(), bottles: [] });
    const { batches, bottles } = surfaces.get(surface);
    return {
      anisotropy, materials, texture, on, meshes,
      add(material, geometry) {
        if (material.userData.uvTile) projectUVs(geometry, material.userData.uvTile);
        if (!batches.has(material)) batches.set(material, []);
        // mergeGeometries needs every part indexed or none, and most three.js shapes come indexed.
        batches.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry);
      },
      addBottle(matrix, colour) {
        bottles.push({ matrix, colour });
      },
    };
  }

  // Every batch as one mesh, each marked with the surface it is fixed to.
  function meshes() {
    const glass = new MeshStandardMaterial({ roughness: 0.12 });
    const label = new MeshStandardMaterial({ map: texture(128, 64, paintLabel), roughness: 0.7 });
    return [...surfaces].flatMap(([surface, { batches, bottles }]) => {
      const merged = [...batches].map(([material, geometries]) => {
        const mesh = new Mesh(mergeGeometries(geometries), material);
        mesh.receiveShadow = true;
        return mesh;
      });
      if (bottles.length) merged.push(bottleMesh(bottles, glass), labelMesh(bottles, label));
      for (const mesh of merged) mesh.userData.surface = surface;
      return merged;
    });
  }

  return on('room');
}

function bottleMesh(bottles, glass) {
  const mesh = new InstancedMesh(bottle(), glass, bottles.length);
  bottles.forEach(({ matrix, colour }, i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new Color(colour));
  });
  return mesh;
}

function labelMesh(bottles, label) {
  const mesh = new InstancedMesh(new CylinderGeometry(0.0385, 0.0385, 0.1, 12, 1, true).translate(0, 0.11, 0), label, bottles.length);
  bottles.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
  return mesh;
}

// The Malört label, wordless: cream paper, a navy band round the middle, a thin red rule above and below.
function paintLabel(ctx) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#ece3c8';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#1d2b4f';
  ctx.fillRect(0, height * 0.36, width, height * 0.28);
  ctx.fillStyle = '#a32a22';
  for (const y of [0.24, 0.72]) ctx.fillRect(0, height * y, width, height * 0.04);
}

// Wood grain runs along each face whatever way the part is turned: UVs come from the face's position.
export function projectUVs(geometry, tile) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    const x = position.getX(i) / tile;
    const y = position.getY(i) / tile;
    const z = position.getZ(i) / tile;
    if (ny >= nx && ny >= nz) uv.setXY(i, z, x);
    else if (nx >= nz) uv.setXY(i, z, y);
    else uv.setXY(i, x, y);
  }
}

export function tint(geometry, colour) {
  const { r, g, b } = new Color(colour);
  const count = geometry.attributes.position.count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([r, g, b], i * 3);
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return geometry;
}

export function placement(x, y, z, turn = 0) {
  return new Matrix4().makeRotationY(turn).setPosition(x, y, z);
}

export function wallPlacement(wall, along) {
  return WALLS[wall](along);
}

// Builds a thing in its own frame: `put` adds a part, `bottle` stands a bottle, `child` nests a frame.
export function placer(kit, matrix) {
  return {
    put: (material, geometry) => kit.add(material, geometry.applyMatrix4(matrix)),
    bottle: (x, y, z, colour, scale = 1) => {
      kit.addBottle(new Matrix4().makeScale(scale, scale, scale).setPosition(x, y, z).premultiply(matrix), colour);
    },
    child: (x, y, z, turn) => placer(kit, matrix.clone().multiply(placement(x, y, z, turn))),
  };
}

export function box(width, height, depth, x, y, z) {
  return new BoxGeometry(width, height, depth).translate(x, y, z);
}

export function cylinder(radius, height, x, y, z, segments) {
  return new CylinderGeometry(radius, radius, height, segments).translate(x, y, z);
}

export function rod(from, to, radius, segments = 8) {
  const direction = new Vector3().subVectors(to, from);
  const geometry = new CylinderGeometry(radius, radius, direction.length(), segments, 1, true);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction.normalize()));
  const middle = new Vector3().addVectors(from, to).multiplyScalar(0.5);
  return geometry.translate(middle.x, middle.y, middle.z);
}

// A solid of revolution from [radius, height] pairs.
export function lathe(profile, segments) {
  return new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), segments);
}

// A soft dark patch on the floor under a thing.
export function floorShadow(width, depth, x, z) {
  return new PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(x, 0.004, z);
}

export function tumbler() {
  return lathe([[0, 0], [0.034, 0], [0.04, 0.12], [0.036, 0.12], [0.031, 0.008], [0, 0.008]], 14);
}

function bottle() {
  return lathe([
    [0, 0], [0.034, 0], [0.037, 0.008], [0.037, 0.19], [0.033, 0.22], [0.017, 0.26],
    [0.013, 0.305], [0.016, 0.31], [0.016, 0.322], [0, 0.322],
  ], 12);
}
