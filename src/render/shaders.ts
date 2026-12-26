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
  vec3 zenith = vec3(0.002, 0.004, 0.008);
  vec3 horizon = vec3(0.008, 0.014, 0.022);
  vec3 col = mix(horizon, zenith, smoothstep(-0.05, 0.55, h));
  gl_FragColor = vec4(col, 1.0);
}
`

export const floorVertex = /* glsl */ `
uniform mat4 uTexMatrix;
varying vec3 vWorld;
varying vec3 vView;
varying vec4 vReflectUv;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vView = normalize(cameraPosition - world.xyz);
  vReflectUv = uTexMatrix * world;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const floorFragment = /* glsl */ `
uniform sampler2D uReflect;
varying vec3 vWorld;
varying vec3 vView;
varying vec4 vReflectUv;
void main() {
  vec2 p = vWorld.xz;
  float fineX = abs(fract(p.x / 1.35) - 0.5);
  float fineZ = abs(fract(p.y / 1.35) - 0.5);
  float fine = 1.0 - smoothstep(0.0, 0.01, min(fineX, fineZ));
  float majorX = abs(fract(p.x / 5.4) - 0.5);
  float majorZ = abs(fract(p.y / 5.4) - 0.5);
  float major = 1.0 - smoothstep(0.0, 0.007, min(majorX, majorZ));
  float fres = pow(1.0 - max(dot(vec3(0.0, 1.0, 0.0), normalize(vView)), 0.0), 1.85);
  vec2 uv = vReflectUv.xy / max(vReflectUv.w, 0.0001);
  vec3 refl = texture2D(uReflect, uv).rgb;
  vec3 base = vec3(0.003, 0.004, 0.007);
  vec3 col = mix(base, refl * 0.7, 0.34 + fres * 0.32);
  col += vec3(0.06, 0.09, 0.12) * fine * 0.85;
  col += vec3(0.09, 0.14, 0.18) * major * 0.95;
  col += vec3(0.04, 0.07, 0.09) * fres * 0.35;
  float vignette = smoothstep(64.0, 16.0, length(p));
  col *= 0.82 + vignette * 0.18;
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
  float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.2);
  float crest = smoothstep(0.9, 1.0, vLift);
  float body = mix(0.35, 0.85, smoothstep(0.0, 0.85, vLift));
  float fade = smoothstep(0.0, 0.08, vAge) * mix(0.55, 1.0, vAge);
  vec3 col = uColor * (1.05 + body * 1.35 + fres * 0.7 + uBoost * 0.3);
  col += vec3(0.9, 0.97, 1.0) * crest * 1.35;
  float alpha = fade * mix(0.16, 0.42, vLift);
  alpha = max(alpha, crest * fade * 1.0);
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
  float fade = smoothstep(0.0, 0.12, vAge) * mix(0.4, 1.0, vAge);
  float core = smoothstep(0.15, 0.7, vLift);
  float edge = 1.0 - smoothstep(0.78, 1.0, vLift);
  float alpha = fade * (0.08 + core * edge * 0.55);
  if (alpha < 0.015) discard;
  vec3 col = mix(uColor * 0.4, uColor * 1.05, core);
  gl_FragColor = vec4(col, alpha);
}
`
