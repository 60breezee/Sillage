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
  vec3 zenith = vec3(0.749, 0.851, 0.949);
  vec3 horizon = vec3(0.918, 0.953, 0.984);
  vec3 col = mix(horizon, zenith, smoothstep(-0.05, 0.72, h));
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
  float fade = smoothstep(0.0, 0.05, vAge);
  if (fade < 0.04) discard;
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float rim = pow(1.0 - facing, 1.6);
  float foot = 1.0 - smoothstep(0.0, 0.07, vLift);
  float crest = smoothstep(0.92, 1.0, vLift);
  vec3 col = uColor * (0.92 + uBoost * 0.08);
  col = mix(col, vec3(0.08, 0.09, 0.11), foot);
  col = mix(col, uColor * 1.08, crest * 0.35);
  col = mix(col, vec3(0.12, 0.13, 0.15), rim * 0.18);
  gl_FragColor = vec4(col, 1.0);
}
`
