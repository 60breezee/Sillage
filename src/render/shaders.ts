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
  vec3 lifted = pow(max(refl, vec3(0.0)), vec3(0.9));
  float glow = max(refl.r, max(refl.g, refl.b));
  float sat = glow - min(refl.r, min(refl.g, refl.b));
  float ribbon = smoothstep(0.08, 0.28, sat) * smoothstep(0.08, 0.3, glow);
  float accent = smoothstep(0.015, 0.1, glow) * (1.0 - ribbon);
  refl = mix(refl, lifted, accent * 0.28);
  float mirror = 0.012 + 1.12 * accent + 1.0 * ribbon;
  float tile = 0.992 + 0.008 * sin(floor(p.x / 1.35) * 1.7 + floor(p.y / 1.35) * 2.3);
  vec3 base = vec3(0.00025, 0.00045, 0.0007) * tile;
  float spec = pow(max(dot(normalize(vView), normalize(vec3(0.15, 0.92, 0.2))), 0.0), 190.0);
  vec3 col = base + refl * mirror;
  col += vec3(0.016, 0.03, 0.04) * fine * (0.22 + 0.28 * (1.0 - ribbon));
  col += vec3(0.026, 0.05, 0.066) * major * (0.28 + 0.24 * (1.0 - ribbon));
  col += vec3(0.05, 0.1, 0.13) * spec * 0.12 * (1.0 - ribbon);
  col += vec3(0.008, 0.016, 0.022) * fres * 0.08 * (1.0 - ribbon);
  float vignette = smoothstep(64.0, 16.0, length(p));
  col *= mix(0.82 + vignette * 0.18, 1.0, ribbon);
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
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vLift = aLift;
  vAge = aAge;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldY = world.y;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const trailFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uBoost;
uniform float uMirror;
varying float vLift;
varying float vAge;
varying float vWorldY;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  if (uMirror > 0.5 && vWorldY < -0.008) discard;
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float fres = pow(1.0 - facing, 1.35);
  float crest = smoothstep(0.965, 1.0, vLift);
  float fade = smoothstep(0.0, 0.04, vAge);
  float body = 1.38;
  vec3 col = uColor * (body + fres * 0.08 + uBoost * 0.1);
  col += mix(uColor, vec3(1.0), 0.22) * crest * 0.16;
  if (uMirror > 0.5) {
    col *= 1.04;
  }
  if (fade < 0.04) discard;
  gl_FragColor = vec4(col, 1.0);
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
  if (vWorldY < -0.008) discard;
  float fade = smoothstep(0.0, 0.12, vAge) * mix(0.55, 1.0, vAge);
  float core = smoothstep(0.15, 0.7, vLift);
  float alpha = fade * core * 0.42;
  if (alpha < 0.012) discard;
  vec3 col = uColor * 1.2;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
