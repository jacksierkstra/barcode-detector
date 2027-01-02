// Draws one generated frame, in the order of a camera: the scene, its light, the lens, the encoding and the noise of the
// sensor. The lens works on linear light; that is why bars next to bright paper come out thin.

/** Points per pixel. They lie in a disc as wide as the blur. */
export const SAMPLES = 32

export const VERTEX = `#version 300 es
void main() {
  // One triangle that covers the frame.
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`

export const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;

uniform usampler2D modules;
uniform bool hasLabel;
uniform mat3 toLabel;   // from a pixel to the bars, 0 to 1
uniform vec2 grid;      // modules across and down
uniform float border;   // white modules around them
uniform bool linear;    // 1D: a single row
uniform int surroundings;
uniform uint seed;
uniform vec2 points[${SAMPLES}];
uniform float paper;
uniform float ink;
uniform float light;
uniform float shadow;
uniform vec2 middle;
uniform vec3 glare;     // middle and radius in pixels
uniform float noise;
out vec4 color;

uint hash(uint x, uint y, uint z) {
  uint h = x * 0x9E3779B1u ^ y * 0x85EBCA77u ^ z * 0xC2B2AE3Du;
  h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
  h = (h ^ (h >> 12)) * 0x297A2D39u;
  return h ^ (h >> 15);
}
/** From 0 to 1, the same everywhere in a cell. */
float chance(vec2 cell, uint salt) {
  ivec2 at = ivec2(floor(cell));
  return float(hash(uint(at.x + 4096), uint(at.y + 4096), seed * 16u + salt) >> 8) / 16777216.0;
}

vec3 cardboard(vec2 p) {
  float wave = 0.5 + 0.5 * sin(p.x * 0.42);
  float fibre = chance(p / vec2(9.0, 2.0), 1u);
  bool tape = abs(p.y - 380.0) < 75.0;
  return (tape ? vec3(0.62, 0.48, 0.30) : vec3(0.50, 0.33, 0.18)) * (0.85 + 0.08 * wave + 0.12 * fibre);
}
/** Lines of words: every letter is a few strokes on a grid of 3 by 5. */
float letters(vec2 p, float size) {
  vec2 cell = p / vec2(size * 4.0, size * 9.0);
  vec2 dot_ = fract(cell) * vec2(4.0, 9.0);
  if (dot_.x >= 3.0 || dot_.y >= 5.0 || chance(cell, 2u) < 0.18) return 0.0;
  return step(0.45, chance(floor(cell) * vec2(4.0, 9.0) + dot_, 3u));
}
vec3 page(vec2 p) {
  bool margin = p.x < 70.0 || p.x > 1010.0;
  bool picture = chance(p / vec2(360.0, 320.0), 4u) < 0.15;
  if (picture && !margin) return vec3(0.15, 0.25, 0.35) + 0.4 * chance(p / 24.0, 5u);
  return vec3(margin ? 0.8 : mix(0.8, 0.05, letters(p, 4.0)));
}
vec3 shelf(vec2 p) {
  float row = mod(p.y, 420.0);
  if (row > 350.0) return row < 356.0 ? vec3(0.05) : vec3(0.55) * (0.9 + 0.1 * chance(p / vec2(200.0, 3.0), 6u));
  vec2 box = vec2(p.x / 170.0, p.y / 420.0);
  if (fract(box.x) < 0.03 || row < 40.0 + 90.0 * chance(box, 7u)) return vec3(0.02);
  vec3 tint = vec3(chance(box, 8u), chance(box, 9u), chance(box, 10u));
  bool print = fract(box.x) > 0.2 && fract(box.x) < 0.85 && row > 180.0 && row < 300.0;
  return mix(0.05 + 0.7 * tint, vec3(0.9) - 0.8 * tint, print ? letters(p, 5.0) : 0.0);
}
vec3 desk(vec2 p) {
  float grain = chance(vec2(p.x / 300.0, (p.y + 14.0 * sin(p.x * 0.006)) / 5.0), 11u);
  return vec3(0.060, 0.038, 0.025) * (0.6 + 0.8 * grain);
}
vec3 behind(vec2 p) {
  if (surroundings == 0) return cardboard(p);
  if (surroundings == 1) return shelf(p);
  return surroundings == 2 ? page(p) : desk(p);
}

vec3 scene(vec2 p) {
  if (!hasLabel) return behind(p);
  vec3 q = toLabel * vec3(p, 1.0);
  vec2 module = q.xy / q.z * grid;
  if (any(lessThan(module, vec2(-border))) || any(greaterThan(module, grid + border))) return behind(p);
  if (any(lessThan(module, vec2(0.0))) || any(greaterThanEqual(module, grid))) return vec3(paper);
  ivec2 at = ivec2(module);
  return vec3(texelFetch(modules, ivec2(at.x, linear ? 0 : at.y), 0).r == 1u ? ink : paper);
}

/** The light on a point: brighter at the top left, and less beyond the edge of a shadow across the label. */
float lightAt(vec2 p) {
  float edge = dot(p - middle, normalize(vec2(1.0, 0.45)));
  return light * (1.1 - 0.2 * p.x / 1080.0 - 0.1 * p.y / 1920.0) * mix(1.0, shadow, smoothstep(-6.0, 6.0, edge));
}
float glareAtPoint(vec2 p) {
  return glare.z > 0.0 ? 3.0 * (1.0 - smoothstep(0.7, 1.3, distance(p, glare.xy) / glare.z)) : 0.0;
}

vec3 encoded(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(12.92 * c, 1.055 * pow(max(c, 0.0031308), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${SAMPLES}; i++) {
    vec2 p = gl_FragCoord.xy + points[i];
    sum += scene(p) * lightAt(p) + glareAtPoint(p);
  }
  uint h = hash(uint(gl_FragCoord.x), uint(gl_FragCoord.y), seed ^ 0x5bd1e995u);
  float grain = float(h & 0xffffu) / 65535.0 + float(h >> 16) / 65535.0 - 1.0;
  color = vec4(encoded(sum / float(${SAMPLES})) + grain * noise / 255.0, 1.0);
}`
