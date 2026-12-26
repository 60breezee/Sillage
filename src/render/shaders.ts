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
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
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
  float fres = pow(1.0 - max(dot(vec3(0.0, 1.0, 0.0), normalize(vView)), 0.0), 2.05);
  vec2 uv = vReflectUv.xy / max(vReflectUv.w, 0.0001);
  vec3 refl = texture2D(uReflect, uv).rgb;
  refl = refl / (vec3(1.0) + refl * 0.38);
  float glow = max(refl.r, max(refl.g, refl.b));
  float sat = glow - min(refl.r, min(refl.g, refl.b));
  float ribbon = smoothstep(0.05, 0.22, sat) * smoothstep(0.05, 0.24, glow);
  float accent = smoothstep(0.018, 0.12, glow) * (1.0 - ribbon);
  float mirror = 0.01 + 0.58 * accent + 0.72 * ribbon;
  float tile = 0.994 + 0.006 * sin(floor(p.x / 1.35) * 1.7 + floor(p.y / 1.35) * 2.3);
  vec3 base = vec3(0.0004, 0.0007, 0.001) * tile;
  float spec = pow(max(dot(normalize(vView), normalize(vec3(0.15, 0.92, 0.2))), 0.0), 140.0);
  vec3 col = base + refl * mirror;
  col += vec3(0.014, 0.028, 0.038) * fine * (0.2 + 0.2 * (1.0 - ribbon));
  col += vec3(0.022, 0.044, 0.058) * major * (0.24 + 0.18 * (1.0 - ribbon));
  col += vec3(0.03, 0.06, 0.08) * spec * 0.08 * (1.0 - ribbon);
  col += vec3(0.006, 0.012, 0.016) * fres * 0.06 * (1.0 - ribbon);
  float vignette = smoothstep(64.0, 16.0, length(p));
  col *= mix(0.84 + vignette * 0.16, 1.0, ribbon);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const trailVertex = /* glsl */ `
attribute float aLift;
attribute float aAge;
varying float vLift;
varying float vAge;
varying float vWorldY;
varying float vViewDepth;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vLift = aLift;
  vAge = aAge;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vWorldY = world.y;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  vec4 viewPos = viewMatrix * world;
  vViewDepth = -viewPos.z;
  gl_Position = projectionMatrix * viewPos;
}
`

export const trailFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uBoost;
uniform float uMirror;
uniform vec2 uResolution;
varying float vLift;
varying float vAge;
varying float vWorldY;
varying float vViewDepth;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  if (uMirror > 0.5 && vWorldY < 0.0) discard;
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float fres = pow(1.0 - facing, 1.55);
  float crest = smoothstep(0.935, 0.998, vLift);
  float foot = 1.0 - smoothstep(0.0, 0.085, vLift);
  float rise = smoothstep(0.0, 0.78, vLift);
  float fade = smoothstep(0.0, 0.05, vAge);
  float nearFade = mix(smoothstep(2.15, 4.15, vViewDepth), 1.0, step(0.5, uMirror));
  float screenV = gl_FragCoord.y / max(uResolution.y, 1.0);
  float hudFade = mix(smoothstep(0.13, 0.26, screenV), 1.0, step(0.5, uMirror));
  vec3 body = uColor * (0.7 + rise * 0.36 + fres * 0.16 + uBoost * 0.12);
  vec3 crestCol = mix(uColor, vec3(1.0), 0.66) * (1.48 + uBoost * 0.16);
  vec3 footCol = mix(uColor, vec3(1.0), 0.2) * 1.12;
  vec3 col = mix(body, crestCol, crest);
  col = mix(col, footCol, foot * 0.58);
  float alpha = fade * mix(0.12, 0.28, rise);
  alpha = max(alpha, crest * fade * 0.78);
  alpha = max(alpha, foot * fade * 0.58);
  alpha *= nearFade * hudFade;
  if (uMirror > 0.5) alpha *= 0.78;
  if (alpha < 0.018 || fade < 0.03) discard;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const reflectVertex = /* glsl */ `
attribute float aLift;
attribute float aAge;
varying float vLift;
varying float vAge;
varying float vWorldY;
void main() {
  vLift = aLift;
  vAge = aAge;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldY = world.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const reflectFragment = /* glsl */ `
uniform vec3 uColor;
varying float vLift;
varying float vAge;
varying float vWorldY;
void main() {
  if (vWorldY < 0.0) discard;
  float fade = smoothstep(0.0, 0.12, vAge) * mix(0.55, 1.0, vAge);
  float core = smoothstep(0.08, 0.62, vLift);
  float crest = smoothstep(0.93, 1.0, vLift);
  float foot = 1.0 - smoothstep(0.0, 0.08, vLift);
  float alpha = fade * (0.08 + core * 0.28 + crest * 0.22 + foot * 0.18);
  if (alpha < 0.012) discard;
  vec3 col = mix(uColor, vec3(1.0), crest * 0.45) * 1.15;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
