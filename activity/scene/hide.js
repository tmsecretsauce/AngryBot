// What every horse is covered in: a short glossy coat over the colours painted into its vertices. The hair is a
// small tiling bump texture laid on from three sides by the shape's own position, so it stays put on the body as it
// moves and needs no texture coordinates.

import { CanvasTexture, MeshPhysicalMaterial, RepeatWrapping } from 'three';
import { seededRandom } from './random.js';

// The hair texture repeats every this many metres, and stands out this strongly.
const TILE = 0.06;
const BUMP = 0.8;

export const hide = new MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.58,
  specularIntensity: 0.45,
  sheen: 0.4,
  sheenRoughness: 0.45,
  sheenColor: '#cdbfae',
});

const hair = { value: null };

// The same hide with a round hole right through it, `radius` wide about the line through `centre` along `axis`, all in
// the shape's own space.
export function pierced(centre, axis, radius) {
  const material = hide.clone();
  material.onBeforeCompile = (shader) => {
    hide.onBeforeCompile(shader);
    Object.assign(shader.uniforms, { holeCentre: { value: centre }, holeAxis: { value: axis }, holeRadius: { value: radius } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', 'uniform vec3 holeCentre;\nuniform vec3 holeAxis;\nuniform float holeRadius;\n#include <common>')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec3 fromHole = vHairAt - holeCentre;
        if (length(fromHole - holeAxis * dot(fromHole, holeAxis)) < holeRadius) discard;`);
  };
  return material;
}

hide.onBeforeCompile = (shader) => {
  hair.value ??= paintHair();
  shader.uniforms.hairMap = hair;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vHairAt;\nvarying vec3 vHairFacing;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairAt = position;\nvHairFacing = normal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform sampler2D hairMap;
      varying vec3 vHairAt;
      varying vec3 vHairFacing;
      float hairHeight() {
        vec3 w = pow(abs(normalize(vHairFacing)), vec3(4.0));
        w /= w.x + w.y + w.z;
        vec3 p = vHairAt * ${(1 / TILE).toFixed(3)};
        return texture2D(hairMap, p.zy).r * w.x + texture2D(hairMap, p.xz).r * w.y + texture2D(hairMap, p.xy).r * w.z;
      }
      vec3 hairNormal(vec3 at, vec3 n, vec2 slope, float facing) {
        vec3 sx = normalize(dFdx(at));
        vec3 sy = normalize(dFdy(at));
        vec3 r1 = cross(sy, n);
        vec3 r2 = cross(n, sx);
        float det = dot(sx, r1) * facing;
        return normalize(abs(det) * n - sign(det) * (slope.x * r1 + slope.y * r2));
      }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float hairLevel = hairHeight();
      diffuseColor.rgb *= 0.86 + 0.28 * hairLevel;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = hairNormal(-vViewPosition, normal, vec2(dFdx(hairLevel), dFdy(hairLevel)) * ${BUMP.toFixed(3)}, faceDirection);`);
};

// Fine hairs lying mostly one way, in light and dark streaks, wrapping at every edge.
function paintHair() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(31);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  for (let n = 0; n < 2600; n++) {
    const x = random() * size;
    const y = random() * size;
    const length = 10 + random() * 26;
    const angle = 1.45 + (random() - 0.5) * 0.5;
    const shade = random() < 0.5 ? 30 + random() * 60 : 170 + random() * 80;
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.5)`;
    ctx.lineWidth = 0.8 + random() * 1.4;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + dy);
        ctx.lineTo(x + dx + Math.cos(angle) * length, y + dy + Math.sin(angle) * length);
        ctx.stroke();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}
