// What a weapon does to a horse's body: a neck cut clean through, a hole you can see the wall through, and a bullet's
// way in. All of it is worked out on the body as it is posed at that moment.

import {
  BufferGeometry, CircleGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Plane, Raycaster,
  Vector3,
} from 'three';
import { hide, pierced } from './hide.js';

const flesh = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, side: DoubleSide });

// The neck is cut here, in the neck joint's own space, across the way it runs there, tipped over to one side.
const CUT_AT = new Vector3(0, 0.31, 0.16);
const UP_THE_NECK = new Vector3(0, 0.86, 0.51);
const TIPPED = 0.62;
// What shows in a cut through the neck, from its middle to its edge: bone, then flesh, then skin.
const CUT_NECK = [[0, '#f0e6cc'], [0.26, '#e6d8b8'], [0.3, '#5c0a0d'], [0.7, '#a3181c'], [0.94, '#7c1014'], [1, '#d9a9a0']];
// And down the inside of a hole, from where it goes in to where it comes out.
const HOLE_LINING = [[0, '#d9a9a0'], [0.05, '#8c1216'], [0.4, '#5a0a0d'], [0.6, '#5a0a0d'], [0.95, '#8c1216'], [1, '#d9a9a0']];
const AROUND_HOLE = 28;

const FRONT = new Vector3(0, 0, 1);
const pit = new MeshStandardMaterial({ color: '#1a0304', roughness: 0.4 });
const raycaster = new Raycaster();
const shade = new Color();

// A speck of everything a wound is made of, for the GPU to get ready before the first one.
export function woundSamples() {
  const speck = rings([[[new Vector3(), UP_THE_NECK], [new Vector3(), FRONT]]], CUT_NECK);
  return new Group().add(...[flesh, pit, pierced(new Vector3(), FRONT, 0)].map((material) => new Mesh(speck, material)));
}

// Cuts `rig`'s head off, the cut sloping down to `side` (1 the horse's left, -1 its right). Returns the head as an
// object in `scene`, its origin in the middle of it, which way it slides off and which way the cut faces, and where
// the blood comes from: { head, slide, normal, stump(point) }.
export function behead(scene, rig, side) {
  const { neck, head } = rig;
  const whole = neck.children[0];
  const normal = UP_THE_NECK.clone().setX(side * TIPPED).normalize();
  const { above, below, ends } = sliced(whole.geometry, new Plane().setFromNormalAndCoplanarPoint(normal, CUT_AT));
  whole.geometry.dispose();
  whole.geometry = below;
  const upper = new Mesh(above, whole.material);
  upper.castShadow = upper.receiveShadow = true;
  const stump = new Mesh(ends(normal), flesh);
  const under = new Mesh(ends(normal.clone().negate()), flesh);
  neck.add(upper, stump, under);
  neck.updateWorldMatrix(true, true);

  const severed = new Group();
  head.localToWorld(severed.position.set(0, -0.24, 0.12));
  scene.add(severed);
  severed.updateMatrixWorld();
  for (const part of [upper, under, head]) severed.attach(part);
  rig.head = new Group(); // a gesture that turns the head now turns nothing

  const world = normal.clone().transformDirection(neck.matrixWorld);
  const slide = new Vector3(0, -1, 0).addScaledVector(world, world.y).normalize();
  return { head: severed, slide, normal: world, stump: (point) => neck.localToWorld(point.copy(CUT_AT)) };
}

// Cuts a closed shape in two with `plane`. `ends(normal)` is the cut surface, facing `normal`.
function sliced(geometry, plane) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const names = Object.keys(source.attributes);
  const halves = [1, -1].map(() => Object.fromEntries(names.map((name) => [name, []])));
  const rim = [];
  const at = new Vector3();
  const vertexAt = (i) => {
    const vertex = { far: plane.distanceToPoint(at.fromBufferAttribute(source.attributes.position, i)) };
    for (const name of names) vertex[name] = [source.attributes[name].getX(i), source.attributes[name].getY(i), source.attributes[name].getZ(i)];
    return vertex;
  };
  const between = (a, b) => {
    const t = a.far / (a.far - b.far);
    const vertex = { far: 0 };
    for (const name of names) vertex[name] = a[name].map((v, n) => v + (b[name][n] - v) * t);
    return vertex;
  };

  for (let i = 0; i < source.attributes.position.count; i += 3) {
    const corners = [vertexAt(i), vertexAt(i + 1), vertexAt(i + 2)];
    halves.forEach((half, h) => {
      const sign = h ? -1 : 1;
      const kept = [];
      corners.forEach((corner, n) => {
        const next = corners[(n + 1) % 3];
        if (corner.far * sign >= 0) kept.push(corner);
        if (corner.far * next.far < 0) kept.push(between(corner, next));
      });
      for (let n = 1; n + 1 < kept.length; n++) {
        for (const corner of [kept[0], kept[n], kept[n + 1]]) for (const name of names) half[name].push(...corner[name]);
      }
      const cut = kept.filter((corner) => corner.far === 0);
      if (!h && cut.length === 2) rim.push(cut.map(({ position }) => new Vector3(...position)));
    });
  }

  const [above, below] = halves.map((half) => {
    const part = new BufferGeometry();
    for (const name of names) part.setAttribute(name, new Float32BufferAttribute(half[name], 3));
    return part;
  });
  return { above, below, ends: (normal) => cutEnd(rim, normal) };
}

// The cut surface inside `rim`, which is a loose set of edges in no order.
function cutEnd(rim, normal) {
  const middle = new Vector3();
  for (const [a] of rim) middle.addScaledVector(a, 1 / rim.length);
  const faces = (a, b) => a.clone().sub(middle).cross(b.clone().sub(middle)).dot(normal) > 0;
  const edges = rim.map(([a, b]) => (faces(a, b) ? [a, b] : [b, a]));
  return rings(edges.map(([a, b]) => [[middle, a], [middle, b]]), CUT_NECK);
}

// Strips of flesh, each between two lines, its colours changing at each [how far along the lines, colour] of `bands`.
function rings(strips, bands) {
  const position = [];
  const colour = [];
  const corner = new Vector3();
  const put = ([from, to], [along, paint]) => {
    position.push(...corner.lerpVectors(from, to, along));
    colour.push(...shade.set(paint));
  };
  for (const [a, b] of strips) {
    for (let n = 1; n < bands.length; n++) {
      const [near, far] = [bands[n - 1], bands[n]];
      put(a, near); put(a, far); put(b, far);
      put(a, near); put(b, far); put(b, near);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Puts a hole `radius` wide right through `rig`'s torso along `direction` in the room, through `point`, lined with what
// was inside. Returns where it goes in and comes out, as points that move with the body: { entry(point), exit(point) }.
export function holed(rig, point, direction, radius) {
  const mesh = rig.torso;
  const pierce = (part) => {
    part.updateWorldMatrix(true, false);
    const axis = direction.clone().transformDirection(part.matrixWorld.clone().invert());
    const centre = part.worldToLocal(point.clone());
    part.material = pierced(centre, axis, radius * 0.985);
    return { axis, centre };
  };
  pierce(rig.neck.children.find((part) => part.material === hide)); // its root is inside the chest
  const { axis, centre } = pierce(mesh);
  const across = new Vector3(0, 1, 0).cross(axis).normalize();
  const up = new Vector3().crossVectors(axis, across);
  const rim = [];
  const start = new Vector3();
  const aim = new Vector3();
  const surface = (offset, sign) => {
    mesh.localToWorld(start.copy(offset).addScaledVector(axis, -2 * sign));
    raycaster.set(start, aim.copy(direction).multiplyScalar(sign));
    const [hit] = raycaster.intersectObject(mesh, false);
    return hit && mesh.worldToLocal(hit.point.clone());
  };
  for (let n = 0; n < AROUND_HOLE; n++) {
    const angle = (n / AROUND_HOLE) * Math.PI * 2;
    const offset = centre.clone().addScaledVector(across, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
    rim.push([surface(offset, 1) ?? offset, surface(offset, -1) ?? offset]);
  }
  mesh.add(new Mesh(rings(rim.map((line, n) => [line, rim[(n + 1) % rim.length]]), HOLE_LINING), flesh));

  const middleOf = (end) => rim.reduce((sum, ends) => sum.addScaledVector(ends[end], 1 / rim.length), new Vector3());
  const [entry, exit] = [middleOf(0), middleOf(1)];
  return { entry: (at) => mesh.localToWorld(at.copy(entry)), exit: (at) => mesh.localToWorld(at.copy(exit)) };
}

// A bullet's way into `head`, flying from `from` along `direction`: a hole where it meets the skull. Returns where that
// is, as a point that moves with the head.
export function shot(head, from, direction) {
  const skull = head.children.find((part) => part.material === hide);
  head.updateWorldMatrix(true, true);
  raycaster.set(from, direction);
  const [hit] = raycaster.intersectObject(skull, false);
  const mark = new Mesh(new CircleGeometry(0.024, 14), pit);
  if (hit) {
    mark.position.copy(head.worldToLocal(hit.point.clone())).addScaledVector(hit.normal, 0.003);
    mark.quaternion.setFromUnitVectors(FRONT, hit.normal);
    head.add(mark);
  }
  return (point) => head.localToWorld(point.copy(mark.position));
}
