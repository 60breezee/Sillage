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
  vec3 zenith = vec3(0.0015, 0.003, 0.006);
  vec3 horizon = vec3(0.01, 0.018, 0.028);
  vec3 col = mix(horizon, zenith, smoothstep(-0.08, 0.62, h));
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
uniform vec2 uTexel;
varying vec3 vWorld;
varying vec3 vView;
varying vec4 vReflectUv;
void main() {
  vec2 p = vWorld.xz;
  float fineX = abs(fract(p.x / 1.55) - 0.5);
  float fineZ = abs(fract(p.y / 1.55) - 0.5);
  float fine = 1.0 - smoothstep(0.0, 0.012, min(fineX, fineZ));
  float majorX = abs(fract(p.x / 6.2) - 0.5);
  float majorZ = abs(fract(p.y / 6.2) - 0.5);
  float major = 1.0 - smoothstep(0.0, 0.008, min(majorX, majorZ));
  float fres = pow(1.0 - max(dot(vec3(0.0, 1.0, 0.0), normalize(vView)), 0.0), 2.4);
  vec2 uv = vReflectUv.xy / max(vReflectUv.w, 0.0001);
  vec3 refl = texture2D(uReflect, uv).rgb * 0.36;
  refl += texture2D(uReflect, uv + vec2(uTexel.x, 0.0)).rgb * 0.12;
  refl += texture2D(uReflect, uv - vec2(uTexel.x, 0.0)).rgb * 0.12;
  refl += texture2D(uReflect, uv + vec2(0.0, uTexel.y)).rgb * 0.12;
  refl += texture2D(uReflect, uv - vec2(0.0, uTexel.y)).rgb * 0.12;
  refl += texture2D(uReflect, uv + uTexel).rgb * 0.08;
  refl += texture2D(uReflect, uv - uTexel).rgb * 0.08;
  refl = refl / (vec3(1.0) + refl * 0.55);
  float glow = max(refl.r, max(refl.g, refl.b));
  float sat = glow - min(refl.r, min(refl.g, refl.b));
  float ribbon = smoothstep(0.04, 0.2, sat) * smoothstep(0.04, 0.22, glow);
  float accent = smoothstep(0.02, 0.14, glow) * (1.0 - ribbon);
  float mirror = 0.012 + 0.28 * accent + 0.42 * ribbon;
  float tile = 0.992 + 0.008 * sin(floor(p.x / 1.55) * 1.7 + floor(p.y / 1.55) * 2.3);
  vec3 base = vec3(0.0035, 0.005, 0.007) * tile;
  float spec = pow(max(dot(normalize(vView), normalize(vec3(0.12, 0.94, 0.18))), 0.0), 90.0);
  vec3 col = base + refl * mirror;
  col += vec3(0.018, 0.026, 0.032) * fine * 0.55;
  col += vec3(0.024, 0.034, 0.042) * major * 0.42;
  col += vec3(0.02, 0.03, 0.038) * spec * 0.07 * (1.0 - ribbon);
  col += vec3(0.008, 0.012, 0.016) * fres * 0.08;
  float vignette = smoothstep(68.0, 18.0, length(p));
  col *= mix(0.86 + vignette * 0.14, 1.0, ribbon);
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
  float fres = pow(1.0 - facing, 1.35);
  float crest = smoothstep(0.9, 0.995, vLift);
  float foot = 1.0 - smoothstep(0.0, 0.1, vLift);
  float rise = smoothstep(0.0, 0.72, vLift);
  float fade = smoothstep(0.0, 0.06, vAge);
  float nearFade = mix(smoothstep(6.4, 9.6, vViewDepth), 1.0, step(0.5, uMirror));
  float screenV = gl_FragCoord.y / max(uResolution.y, 1.0);
  float hudFade = mix(smoothstep(0.22, 0.46, screenV), 1.0, step(0.5, uMirror));
  vec3 body = uColor * (0.55 + rise * 0.32 + fres * 0.14 + uBoost * 0.1);
  vec3 crestCol = mix(uColor, vec3(1.0), 0.82) * (1.95 + uBoost * 0.22);
  vec3 footCol = mix(uColor, vec3(1.0), 0.3) * 1.18;
  vec3 col = mix(body, crestCol, crest);
  col = mix(col, footCol, foot * 0.7);
  float alpha = fade * mix(0.08, 0.22, rise);
  alpha = max(alpha, crest * fade * 0.9);
  alpha = max(alpha, foot * fade * 0.48);
  alpha *= nearFade * hudFade;
  if (uMirror > 0.5) alpha *= 0.7;
  if (alpha < 0.02 || fade < 0.03) discard;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const haloVertex = /* glsl */ `
attribute float aSide;
attribute float aAge;
varying float vSide;
varying float vAge;
varying float vWorldY;
void main() {
  vSide = aSide;
  vAge = aAge;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldY = world.y;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const haloFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uMirror;
uniform vec2 uResolution;
varying float vSide;
varying float vAge;
varying float vWorldY;
void main() {
  if (uMirror > 0.5 && vWorldY < 0.0) discard;
  float fade = smoothstep(0.0, 0.08, vAge);
  float radial = 1.0 - smoothstep(0.0, 1.0, abs(vSide));
  float screenV = gl_FragCoord.y / max(uResolution.y, 1.0);
  float hudFade = mix(smoothstep(0.22, 0.46, screenV), 1.0, step(0.5, uMirror));
  float alpha = fade * radial * radial * 0.22 * hudFade;
  if (uMirror > 0.5) alpha *= 0.55;
  if (alpha < 0.012) discard;
  vec3 col = uColor * (0.85 + radial * 0.55);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
