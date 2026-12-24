export const skyVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const skyFragment = /* glsl */ `
varying vec3 vWorld;
void main() {
  float h = normalize(vWorld).y;
  vec3 zenith = vec3(0.18, 0.16, 0.38);
  vec3 mid = vec3(0.55, 0.42, 0.62);
  vec3 horizon = vec3(0.98, 0.72, 0.62);
  vec3 col = mix(horizon, mid, smoothstep(-0.05, 0.28, h));
  col = mix(col, zenith, smoothstep(0.22, 0.85, h));
  float sun = pow(max(0.0, 1.0 - length(normalize(vWorld) - normalize(vec3(-0.35, 0.18, -0.8)))), 8.0);
  col += vec3(1.0, 0.78, 0.55) * sun * 0.35;
  gl_FragColor = vec4(col, 1.0);
}
`

export const iceVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const iceFragment = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vec2 p = vWorld.xz;
  float gridX = abs(fract(p.x / 4.0) - 0.5);
  float gridZ = abs(fract(p.y / 4.0) - 0.5);
  float line = 1.0 - smoothstep(0.46, 0.5, min(gridX, gridZ) * 2.0);
  float majorX = abs(fract(p.x / 16.0) - 0.5);
  float majorZ = abs(fract(p.y / 16.0) - 0.5);
  float major = 1.0 - smoothstep(0.475, 0.5, min(majorX, majorZ) * 2.0);
  vec3 ice = vec3(0.78, 0.86, 0.93);
  vec3 shade = vec3(0.62, 0.74, 0.86);
  float fres = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 1.0, 0.0)), 0.0), 1.4);
  vec3 col = mix(ice, shade, 0.18 + fres * 0.2);
  col = mix(col, vec3(0.93, 0.97, 1.0), line * 0.28);
  col = mix(col, vec3(0.55, 0.72, 0.9), major * 0.22);
  float vignette = smoothstep(58.0, 30.0, length(p));
  col *= 0.88 + vignette * 0.12;
  gl_FragColor = vec4(col, 1.0);
}
`

export const trailVertex = /* glsl */ `
attribute float aLift;
attribute float aAge;
varying float vLift;
varying float vAge;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vLift = aLift;
  vAge = aAge;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const trailFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uBoost;
varying float vLift;
varying float vAge;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.6);
  float crest = smoothstep(0.72, 1.0, vLift);
  float body = mix(0.18, 0.72, vLift);
  float fade = smoothstep(0.0, 0.18, vAge) * mix(0.25, 1.0, vAge);
  vec3 col = uColor * (body + crest * 1.35 + fres * 0.55 + uBoost * 0.35);
  float alpha = fade * mix(0.22, 0.92, vLift);
  if (alpha < 0.03) discard;
  gl_FragColor = vec4(col, alpha);
}
`
