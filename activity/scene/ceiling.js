// Overhead: smoke-stained boards, the old beams under them, and the small enamel lamp hanging over the
// table on its cord, with the conduit that feeds it.

import { MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { box, lathe, rod, tint } from './kit.js';
import { ROOM, TRAPDOOR } from './layout.js';
import { seededRandom } from './random.js';

export const CEILING_TILE = { width: 2.4, height: 2.4 };
const BOARD_WIDTH = 0.12;
const BEAM = { width: 0.2, depth: 0.26, spacing: 2.0, z: 0.3 }; // one beam runs right over the lamp
// How far under the boards the camera may come before the whole ceiling hides: the beams' depth, plus
// the camera's near plane so it never slices through one.
export const CEILING_DEPTH = BEAM.depth + 0.15;
const LAMP = { x: 0, z: 0.3, bottom: 2.95 };
const SHADE = [[0.215, 0], [0.2, 0.03], [0.13, 0.1], [0.06, 0.2], [0.035, 0.24]]; // bottom to top, so it faces out

export function ceilingMaterial(kit) {
  const map = kit.texture(1024, 1024, paintBoards, { repeat: true });
  return new MeshStandardMaterial({ map, vertexColors: true, roughness: 0.85 });
}

export function addCeiling(kit) {
  const overhead = kit.on('ceiling');
  addBeams(overhead);
  addLamp(overhead);
}

// A beam that would run across the trapdoor stops short of it either side.
function addBeams(kit) {
  const y = ROOM.wallHeight - BEAM.depth / 2;
  const first = BEAM.z - Math.floor((BEAM.z - ROOM.north) / BEAM.spacing) * BEAM.spacing;
  for (let z = first; z < ROOM.south - 0.5; z += BEAM.spacing) {
    if (z - ROOM.north < 0.5) continue;
    const broken = Math.abs(z - TRAPDOOR.z) < TRAPDOOR.depth / 2;
    const stretches = broken ? [[ROOM.west, TRAPDOOR.x - TRAPDOOR.width / 2], [TRAPDOOR.x + TRAPDOOR.width / 2, ROOM.east]] : [[ROOM.west, ROOM.east]];
    for (const [from, to] of stretches) {
      kit.add(kit.materials.wood, tint(box(to - from, BEAM.depth, BEAM.width, (from + to) / 2, y, z), 0x5e4130));
    }
  }
}

function addLamp(kit) {
  const { iron, painted, bulb, lining } = kit.materials;
  const beamBottom = ROOM.wallHeight - BEAM.depth;
  const top = LAMP.bottom + SHADE.at(-1)[1];
  const outside = lathe(SHADE, 24).translate(LAMP.x, LAMP.bottom, LAMP.z);
  const inside = lathe(SHADE.map(([radius, y]) => [radius - 0.006, y]).reverse(), 24).translate(LAMP.x, LAMP.bottom, LAMP.z);
  kit.add(painted, tint(outside, 0x1f3a2b));
  kit.add(lining, inside);
  kit.add(iron, rod(new Vector3(LAMP.x, top, LAMP.z), new Vector3(LAMP.x, beamBottom, LAMP.z), 0.004, 5));
  kit.add(iron, box(0.1, 0.05, 0.1, LAMP.x, beamBottom - 0.025, LAMP.z));
  kit.add(bulb, new SphereGeometry(0.045, 12, 8).translate(LAMP.x, LAMP.bottom + 0.06, LAMP.z));

  // conduit along the beam's side from the east wall to the lamp
  const conduitZ = LAMP.z + BEAM.width / 2 + 0.02;
  const conduitY = beamBottom + 0.06;
  kit.add(iron, rod(new Vector3(LAMP.x, conduitY, conduitZ), new Vector3(ROOM.east, conduitY, conduitZ), 0.012, 6));
  kit.add(iron, box(0.1, 0.1, 0.06, LAMP.x, conduitY, conduitZ));
}

// Boards running across the beams, each its own stain, with water marks and a haze of old smoke.
function paintBoards(ctx) {
  const random = seededRandom(19);
  const size = ctx.canvas.width;
  ctx.scale(size / CEILING_TILE.width, size / CEILING_TILE.height);
  for (let x = 0; x < CEILING_TILE.width - 0.01; x += BOARD_WIDTH) {
    const tone = random();
    ctx.fillStyle = `hsl(${22 + tone * 10}, ${22 + tone * 12}%, ${22 + tone * 12}%)`;
    ctx.fillRect(x, 0, BOARD_WIDTH, CEILING_TILE.height);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = `rgba(10,6,3,${0.08 + random() * 0.2})`;
      ctx.fillRect(x + random() * BOARD_WIDTH, 0, 0.002 + random() * 0.003, CEILING_TILE.height);
    }
    ctx.fillStyle = 'rgba(3,2,1,0.9)';
    ctx.fillRect(x, 0, 0.006, CEILING_TILE.height);
  }
  for (let i = 0; i < 7; i++) {
    const x = 0.4 + random() * (CEILING_TILE.width - 0.8);
    const y = 0.4 + random() * (CEILING_TILE.height - 0.8);
    const radius = 0.1 + random() * 0.25;
    ctx.strokeStyle = `rgba(60,40,20,${0.25 + random() * 0.2})`;
    ctx.lineWidth = 0.008;
    for (const ring of [1, 0.8]) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius * ring * 1.4, radius * ring, random(), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
