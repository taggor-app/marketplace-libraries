/**
 * The two programs of the renderer: the body (its walls, lit, in the content's own colors, and its
 * front) and the floor under it (the shadow it casts and the glow of a vivid object).
 *
 * Both repeat the CSS camera: a point of the scene is drawn at `xy * perspective / (perspective -
 * z)` from the middle of the face, which is what the DOM face gets from CSS `perspective`.
 */

/** Scene depth, px, that maps to the depth buffer's range. */
const DEPTH_RANGE = "4096.0";

export const TA_BODY_VERTEX = `#version 300 es
layout(location = 0) in vec4 aShape;
layout(location = 1) in vec4 aRing;
layout(location = 2) in vec2 aNormal;
layout(location = 3) in float aCorner;
uniform vec2 uHalf;
uniform vec4 uRadii;
uniform vec3 uDepth;
uniform mat3 uRot;
uniform mat3 uTurn;
uniform vec2 uLean;
uniform vec2 uMove;
uniform float uPersp;
uniform vec4 uArea;
uniform float uFront;
out vec3 vNormal;
out vec3 vPlace;
out vec2 vUv;
out float vBack;

void main() {
  float radius = uRadii[int(aCorner + 0.5)];
  float inset = aRing.w * uDepth.z;
  // A corner rounder than the inset keeps its middle; a sharper one moves in along its diagonal.
  vec2 xy = aShape.xy * (uHalf - radius)
    + max(radius - inset, 0.0) * aShape.zw
    - max(inset - radius, 0.0) * aShape.xy;
  float depth = dot(aRing.xyz, uDepth);
  float whole = uDepth.x + uDepth.y + uDepth.z;
  // An object standing on another's face is not turned itself: it is drawn leaning, its face
  // moved off its base the way the face under it is seen, and lit as that face is turned.
  vec3 place = uRot * vec3(xy, -depth)
    + vec3(-uLean * (whole - depth), 0.0)
    + vec3(0.0, uMove.x, uMove.y);
  vPlace = place;
  vNormal = uTurn * vec3(aShape.zw * aNormal.x, aNormal.y);
  vBack = depth / max(whole, 0.001);
  // The walls take the content's color from just inside its edge.
  vec2 inside = xy - aShape.zw * 2.5 * (1.0 - uFront);
  vUv = clamp(inside / (2.0 * uHalf) + 0.5, 0.0, 1.0);
  float w = 1.0 - place.z / uPersp;
  vec2 ndc = (place.xy - uArea.xy * w) / uArea.zw * 2.0 - w;
  gl_Position = vec4(ndc.x, -ndc.y, -place.z / ${DEPTH_RANGE} * w, w);
}
`;

export const TA_BODY_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSwatch;
uniform vec4 uPlain;
uniform vec3 uLight;
uniform vec4 uFinish;
uniform vec3 uBounce;
uniform float uPersp;
uniform float uFront;
in vec3 vNormal;
in vec3 vPlace;
in vec2 vUv;
in float vBack;
out vec4 color;

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 toDisplay(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }

void main() {
  vec3 base = mix(texture(uSwatch, vUv).rgb, uPlain.rgb, uPlain.a);
  if (uFront > 0.5) {
    // The front is the content's own backdrop, unlit: the content is drawn over it by the page.
    color = vec4(base, 1.0);
    return;
  }
  vec3 albedo = toLinear(base);
  // Glass thins out toward its edge: its sides are clearer than its face.
  albedo = mix(albedo, vec3(1.0), uFinish.w * 0.45);
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vec3(-vPlace.xy, uPersp - vPlace.z));
  float lambert = dot(n, uLight);
  float wrap = clamp((lambert + 0.25) / 1.25, 0.0, 1.0);
  // Light from the room: more from above than from below.
  float sky = 0.5 - 0.5 * n.y;
  float ambient = mix(0.19, 0.44, sky);
  // The walls darken toward the floor they stand on.
  float shade = 1.0 - 0.55 * vBack;
  vec3 lit = albedo * (ambient + 0.9 * wrap) * shade;
  // What the floor's glow throws back on the lower part of the walls.
  lit += uBounce * albedo * vBack * vBack * 0.16;
  vec3 h = normalize(uLight + v);
  float glint = pow(max(dot(n, h), 0.0), uFinish.y) * uFinish.x * smoothstep(-0.1, 0.2, lambert);
  // Edges seen at a slant light up, where they face the room's light.
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * uFinish.z * sky * sky;
  lit += glint * mix(albedo, vec3(1.0), 0.6) + rim * mix(albedo, vec3(1.0), 0.5);
  color = vec4(toDisplay(lit), 1.0);
}
`;

export const TA_FLOOR_VERTEX = `#version 300 es
uniform vec4 uArea;
out vec2 vScene;

void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vScene = uArea.xy + corner * uArea.zw;
  gl_Position = vec4(corner.x * 2.0 - 1.0, 1.0 - corner.y * 2.0, 0.999, 1.0);
}
`;

export const TA_FLOOR_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uArea;
uniform vec2 uHalf;
uniform vec4 uRadii;
uniform float uThick;
uniform mat3 uRot;
uniform vec2 uMove;
uniform float uPersp;
uniform vec3 uFloorUp;
uniform float uFloorAt;
uniform vec3 uKey;
uniform vec4 uShade;
uniform vec4 uGlow;
uniform vec2 uAway;
in vec2 vScene;
out vec4 color;

// The body's outline as a distance, negative inside.
float outline(vec2 p) {
  float radius = p.x > 0.0 ? (p.y > 0.0 ? uRadii.z : uRadii.y) : (p.y > 0.0 ? uRadii.w : uRadii.x);
  vec2 q = abs(p) - uHalf + radius;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - radius;
}

// How much of the light along a direction one slice of the body takes from a point of the floor.
float slice(vec3 from, vec3 toward, float z, float soft, float spread) {
  float along = (z - from.z) / max(toward.z, 0.05);
  float blur = soft + max(along, 0.0) * spread;
  float t = clamp(0.5 - outline(from.xy + toward.xy * along) / (2.0 * blur), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

// The whole body: its face and its back.
float blocked(vec3 from, vec3 toward, float soft, float spread) {
  return max(slice(from, toward, 0.0, soft, spread), slice(from, toward, -uThick, soft, spread));
}

void main() {
  // Where the eye's ray through this pixel meets the floor.
  vec3 eye = vec3(0.0, 0.0, uPersp);
  vec3 ray = vec3(vScene, -uPersp);
  float facing = dot(uFloorUp, ray);
  if (facing > -0.0001) discard;
  vec3 point = eye + ray * ((uFloorAt - dot(uFloorUp, eye)) / facing);
  mat3 back = transpose(uRot);
  vec3 from = back * (point - vec3(0.0, uMove.x, uMove.y));
  vec3 key = back * uKey;
  vec3 up = back * uFloorUp;

  float sharp = blocked(from, key, 1.6, 0.2);
  float contact = blocked(from, up, 2.4, 0.42);
  // However deep the body, its soft shadow and its glow spread no wider than a deep one's.
  float deep = min(uThick, 90.0);
  float room = blocked(from, up, 8.0 + deep * 0.4, 0.5);
  float dark = 1.0 - (1.0 - 0.46 * sharp) * (1.0 - 0.34 * contact) * (1.0 - 0.3 * room * room);
  // The glow of a vivid object: brightest where the body meets the floor, gone a little way off.
  vec2 under = from.xy + up.xy * ((-uThick - from.z) / max(up.z, 0.05));
  float away = max(outline(under), 0.0);
  float span = 10.0 + deep * 0.36;
  float halo = exp(-0.5 * away * away / (span * span));
  // More of the glow lands on the side away from the light than on the side toward it.
  halo *= 0.66 + 0.34 * clamp(dot(under / (uHalf + span), uAway), -1.0, 1.0);

  float shadow = clamp(dark * uShade.a, 0.0, 1.0);
  float glow = halo * uGlow.a;
  // Fade out at the canvas's edge, so nothing ever ends in a cut.
  vec2 edge = min(vScene - uArea.xy, uArea.xy + uArea.zw - vScene);
  float fade = smoothstep(0.0, 12.0, min(edge.x, edge.y));
  shadow *= fade;
  glow *= fade;
  // A little noise hides the steps of 8-bit color in so smooth a gradient.
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  // The glow is light: it lies over the shadow.
  float alpha = glow + shadow * (1.0 - glow);
  vec3 tone = (uGlow.rgb * glow + uShade.rgb * shadow * (1.0 - glow)) / max(alpha, 0.0001);
  alpha = clamp(alpha + grain / 255.0 * step(0.004, alpha), 0.0, 1.0);
  color = vec4(tone * alpha, alpha);
}
`;
