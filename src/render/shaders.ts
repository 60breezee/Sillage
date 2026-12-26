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
  vec3 zenith = vec3(0.004, 0.007, 0.012);
  vec3 horizon = vec3(0.012, 0.02, 0.03);
  vec3 col = mix(horizon, zenith, smoothstep(-0.05, 0.55, h));
  gl_FragColor = vec4(col, 1.0);
}
`

export const floorVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vView;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const floorFragment = /* glsl */ `
varying vec3 vWorld;
varying vec3 vView;
void main() {
  vec2 p = vWorld.xz;
  float fineX = abs(fract(p.x / 1.6) - 0.5);
  float fineZ = abs(fract(p.y / 1.6) - 0.5);
  float fine = 1.0 - smoothstep(0.0, 0.012, min(fineX, fineZ));
  float majorX = abs(fract(p.x / 6.4) - 0.5);
  float majorZ = abs(fract(p.y / 6.4) - 0.5);
  float major = 1.0 - smoothstep(0.0, 0.008, min(majorX, majorZ));
  float fres = pow(1.0 - max(dot(normalize(vec3(0.0, 1.0, 0.0)), normalize(vView)), 0.0), 2.1);
  vec3 base = vec3(0.008, 0.011, 0.016);
  vec3 col = base + vec3(0.09, 0.14, 0.18) * fine * 0.75;
  col += vec3(0.14, 0.22, 0.28) * major * 0.9;
  col += vec3(0.05, 0.08, 0.11) * fres * 0.7;
  float vignette = smoothstep(62.0, 18.0, length(p));
  col *= 0.72 + vignette * 0.28;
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
  float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.35);
  float crest = smoothstep(0.86, 1.0, vLift);
  float body = mix(0.18, 0.48, vLift);
  float fade = smoothstep(0.0, 0.1, vAge) * mix(0.62, 1.0, vAge);
  vec3 col = uColor * (0.7 + body + crest * 3.4 + fres * 0.55 + uBoost * 0.25);
  col = mix(col, uColor * 1.4 + vec3(0.55), crest * 0.55);
  float alpha = fade * mix(0.34, 0.92, vLift);
  if (alpha < 0.03) discard;
  gl_FragColor = vec4(col, alpha);
}
`

export const reflectVertex = /* glsl */ `
attribute float aLift;
attribute float aAge;
varying float vLift;
varying float vAge;
void main() {
  vLift = aLift;
  vAge = aAge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const reflectFragment = /* glsl */ `
uniform vec3 uColor;
varying float vLift;
varying float vAge;
void main() {
  float fade = smoothstep(0.0, 0.14, vAge) * mix(0.35, 1.0, vAge);
  float core = smoothstep(0.0, 0.55, vLift) * (1.0 - smoothstep(0.72, 1.0, vLift));
  float alpha = fade * (0.12 + core * 0.62);
  if (alpha < 0.02) discard;
  vec3 col = mix(uColor * 0.55, uColor * 1.15, core);
  gl_FragColor = vec4(col, alpha);
}
`
