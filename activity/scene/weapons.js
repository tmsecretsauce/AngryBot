// What a horse kills the dealer with: a revolver, a katana with its scabbard, and a banana thrown far too hard.
// The revolver and the katana are held at their origin and point along +Z, +Y up.

import {
  AdditiveBlending, BufferGeometry, CanvasTexture, CapsuleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry, Shape, SRGBColorSpace, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBanana } from './bananas.js';
import { box } from './kit.js';
import { bent, painted } from './sculpt.js';

export const BLADE = 1.1; // metres of it, from the guard
const CURVE = 0.05; // how far the blade's tip bends up
const GUARD_AT = 0.16;

const metal = new MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.3 });
const bright = new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.14, emissive: '#aebdd0', emissiveIntensity: 0.12 });
const dull = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
const lacquer = new MeshStandardMaterial({ color: '#0c0b10', roughness: 0.16 });

function along(radius, length, y, z, segments = 16) {
  return new CylinderGeometry(radius, radius, length, segments).rotateX(Math.PI / 2).translate(0, y, z);
}

function merged(material, ...parts) {
  const mesh = new Mesh(mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part))), material);
  mesh.castShadow = true;
  return mesh;
}

// Far too much gun. `userData.hammer` turns back about its own x to cock it and `userData.drum` about its z, and
// `userData.muzzle` is where the bullet leaves it.
export function createRevolver() {
  const steel = '#8d939c';
  const dark = '#3c4048';
  const gun = new Group();
  gun.add(merged(metal,
    painted(along(0.026, 0.4, 0.105, 0.29), steel),
    painted(along(0.017, 0.404, 0.105, 0.29), '#050506'), // the bore
    painted(along(0.016, 0.3, 0.062, 0.25), steel),
    painted(box(0.014, 0.012, 0.4, 0, 0.134, 0.29), dark),
    painted(box(0.01, 0.032, 0.03, 0, 0.152, 0.465), dark),
    painted(box(0.05, 0.03, 0.17, 0, 0.133, 0.01), steel),
    painted(box(0.044, 0.028, 0.17, 0, 0.036, 0.01), steel),
    painted(box(0.05, 0.12, 0.04, 0, 0.085, -0.085), steel),
    painted(new TorusGeometry(0.036, 0.006, 8, 20).rotateY(Math.PI / 2).translate(0, -0.006, 0.01), dark),
    painted(box(0.008, 0.034, 0.01, 0, 0.004, 0.012), dark),
  ));
  gun.add(merged(dull, painted(bent(new CapsuleGeometry(0.027, 0.13, 4, 12).translate(0, -0.05, 0), (p) => {
    p.z = p.z * 1.25 - 0.105 + p.y * 0.42;
  }), '#5a3018')));

  const drum = merged(metal,
    painted(along(0.05, 0.11, 0, 0, 12), dark),
    ...Array.from({ length: 6 }, (_, n) => painted(along(0.015, 0.114, 0.033, 0, 8).rotateZ((n * Math.PI) / 3), '#b08a3a')),
  );
  drum.position.set(0, 0.085, 0.005);
  const hammer = merged(metal, painted(box(0.014, 0.065, 0.02, 0, 0.03, 0), dark), painted(box(0.02, 0.012, 0.04, 0, 0.062, -0.014), dark));
  hammer.position.set(0, 0.115, -0.1);
  gun.add(drum, hammer);
  Object.assign(gun.userData, { drum, hammer, muzzle: new Vector3(0, 0.105, 0.5) });
  return gun;
}

// The blade runs along +Z with its edge down, bending up toward the tip.
export function createKatana() {
  const katana = new Group();
  const outline = new Shape();
  outline.moveTo(0, -0.022);
  outline.lineTo(BLADE - 0.06, -0.016);
  outline.lineTo(BLADE, 0.013);
  outline.lineTo(0, 0.019);
  const ground = new ExtrudeGeometry(outline, { depth: 0.004, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1, curveSegments: 1 });
  const blade = merged(bright, painted(
    curved(subdivided(ground.deleteAttribute('uv').translate(0, 0, -0.002).rotateY(-Math.PI / 2)), 0),
    (colour, p) => colour.set(p.y - curveAt(p.z) < -0.008 ? '#ffffff' : '#a9b4c2'),
  ));
  blade.position.z = GUARD_AT;

  const hilt = [painted(along(0.021, 0.36, 0, -0.02, 10).scale(0.85, 1.1, 1), '#17131a')];
  for (let n = 0; n < 7; n++) {
    for (const side of [1, -1]) {
      hilt.push(painted(box(0.006, 0.02, 0.02, 0, 0, 0).rotateX(Math.PI / 4).translate(0.017 * side, 0, -0.16 + n * 0.045), '#c9a24a'));
    }
  }
  katana.add(blade, merged(dull, ...hilt), merged(metal,
    painted(along(0.052, 0.01, 0, GUARD_AT - 0.005, 24), '#b98f35'),
    painted(along(0.025, 0.02, 0, -0.2, 12), '#b98f35'),
  ));
  return katana;
}

// Where a horse wears the scabbard, at its left hip: in the space of its body joint.
export const WORN = { at: [0.45, 0.005, 0.43], turn: [3.114, 0.202, -3.095] };
// The katana goes into it, and out, along +Z, this far back from its mouth when it is right home.
export const HOME = -GUARD_AT;

// The scabbard the katana goes into: its mouth at the origin, the rest of it along +Z.
export function createScabbard() {
  const tube = curved(new CylinderGeometry(0.03, 0.026, BLADE + 0.04, 12, 12).rotateX(Math.PI / 2).translate(0, 0, (BLADE + 0.04) / 2).scale(0.7, 1.15, 1), 0);
  const scabbard = new Group();
  const sheath = new Mesh(tube, lacquer);
  sheath.castShadow = true;
  scabbard.add(sheath, merged(dull,
    painted(new TorusGeometry(0.03, 0.009, 6, 16).scale(0.8, 1.2, 1).translate(0, 0, 0.02), '#b98f35'),
    ...[0.2, 0.24, 0.28].map((z) => painted(new TorusGeometry(0.031, 0.008, 6, 16).scale(0.8, 1.2, 1).translate(0, curveAt(z), z), '#8e1c24')),
  ));
  return scabbard;
}

function curveAt(z) {
  return CURVE * Math.max(0, z / BLADE) ** 2;
}

function curved(geometry, from) {
  return bent(geometry, (p) => {
    p.y += curveAt(p.z - from);
  });
}

// Halves every triangle of a long thin shape across its longest side, four times over, so that it can be bent.
function subdivided(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  let points = Array.from({ length: flat.attributes.position.count }, (_, i) => new Vector3().fromBufferAttribute(flat.attributes.position, i));
  for (let round = 0; round < 4; round++) {
    const finer = [];
    for (let i = 0; i < points.length; i += 3) {
      const [a, b, c] = longestFirst(points[i], points[i + 1], points[i + 2]);
      const middle = a.clone().lerp(b, 0.5);
      finer.push(a, middle, c, middle, b, c);
    }
    points = finer;
  }
  const finest = new BufferGeometry().setFromPoints(points);
  finest.computeVertexNormals();
  return finest;
}

function longestFirst(a, b, c) {
  const [ab, bc, ca] = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)];
  if (ab >= bc && ab >= ca) return [a, b, c];
  return bc >= ca ? [b, c, a] : [c, a, b];
}

// ---------------------------------------------------------------- what they do to the air

function glowing(colour, map = null) {
  return new MeshBasicMaterial({ color: colour, map, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
}

// The burst of fire at a gun's muzzle, along +Z.
export function createMuzzleFlash() {
  const map = new CanvasTexture(paintFlash());
  map.colorSpace = SRGBColorSpace;
  const fire = glowing('#ffd9a0', map);
  const flash = new Group();
  for (const turn of [0, Math.PI / 2]) {
    flash.add(new Mesh(new PlaneGeometry(1.1, 0.55).rotateY(-Math.PI / 2).rotateZ(turn).translate(0, 0, 0.42), fire));
  }
  flash.add(new Mesh(new PlaneGeometry(0.8, 0.8).translate(0, 0, 0.05), fire));
  flash.visible = false;
  return flash;
}

function paintFlash() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);
  for (let ray = 0; ray < 14; ray++) {
    const reach = size * (ray % 2 ? 0.28 : 0.48);
    ctx.rotate((Math.PI * 2) / 14);
    const glow = ctx.createLinearGradient(0, 0, reach, 0);
    glow.addColorStop(0, 'rgba(255,240,200,1)');
    glow.addColorStop(0.4, 'rgba(255,170,60,0.7)');
    glow.addColorStop(1, 'rgba(255,80,10,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.07);
    ctx.lineTo(reach, 0);
    ctx.lineTo(0, size * 0.07);
    ctx.fill();
  }
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.2);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = core;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  return canvas;
}

// The bullet, flying along +Z with the air tearing behind it.
export function createBullet() {
  const bullet = new Group();
  const slug = merged(metal, painted(new CapsuleGeometry(0.022, 0.05, 6, 14).rotateX(Math.PI / 2), '#c98a4a'));
  bullet.add(slug, wake('#ffcf9a', 0.03, 0.7));
  return bullet;
}

// A banana thrown so hard that it burns, flying along +Z. `heat(k)` lights it, from 0 to 1.
export function createKillerBanana() {
  const killer = new Group();
  const peel = createBanana(1);
  peel.material = peel.material.clone();
  peel.material.emissive.set('#ff6a12');
  peel.material.emissiveIntensity = 0;
  peel.scale.setScalar(1.7);
  peel.position.y = -0.06;
  const trail = new Group();
  trail.add(wake('#ff7a1c', 0.13, 1.5), wake('#fff0b0', 0.07, 0.8));
  trail.visible = false;
  killer.add(peel, trail);
  killer.userData.peel = peel;
  killer.userData.heat = (k, flying = false) => {
    peel.material.emissiveIntensity = 1.6 * k;
    trail.visible = flying;
  };
  return killer;
}

function wake(colour, radius, length) {
  const cone = new ConeGeometry(radius, length, 20, 6, true).rotateX(-Math.PI / 2).translate(0, 0, -length / 2);
  painted(cone, (shade, p) => shade.setScalar((1 + p.z / length) ** 2));
  const material = glowing(colour);
  material.vertexColors = true;
  material.opacity = 0.6;
  return new Mesh(cone, material);
}

// A ring of air pushed out by something faster than sound, facing +Z; `spread(k)` opens it and fades it out.
export function createShockRing() {
  const material = glowing('#e8f2ff');
  const ring = new Mesh(new RingGeometry(0.8, 1, 40), material);
  ring.userData.spread = (k) => {
    ring.scale.setScalar(0.1 + 0.75 * k);
    material.opacity = 0.5 * (1 - k) ** 2;
  };
  ring.userData.spread(0);
  return ring;
}

// The line a blade leaves in the air: a sliver of light one metre long along X, as bright as `opacity`.
export function createSlashLight() {
  const outline = new Shape();
  outline.moveTo(-0.5, 0);
  outline.quadraticCurveTo(0, 0.02, 0.5, 0);
  outline.quadraticCurveTo(0, -0.02, -0.5, 0);
  const slash = new Mesh(new ExtrudeGeometry(outline, { depth: 0.004, bevelEnabled: false }), glowing('#f4f8ff'));
  slash.visible = false;
  return slash;
}
