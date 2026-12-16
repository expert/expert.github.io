uniform vec3 deepColor;
uniform vec3 horizonColor;
uniform vec3 zenithColor;
uniform vec3 moonColor;
uniform vec3 moonDirection;
uniform vec3 cityColor;
uniform vec3 foamColor;
uniform vec2 islandCenter;
uniform vec2 islandHalf;
uniform float shore;
uniform float scale;
uniform float time;
uniform float opacity;

varying vec3 vWorld;

#include <fog_pars_fragment>

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), u.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float waves(vec2 p) {
  float height = 0.0;
  float amplitude = 0.5;
  vec2 drift = vec2(time * 0.35, time * 0.21);
  for (int i = 0; i < 4; i++) {
    height += valueNoise(p + drift) * amplitude;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    drift *= -1.3;
    amplitude *= 0.5;
  }
  return height;
}

vec3 waveNormal(vec2 p, float strength) {
  float delta = 0.08;
  float center = waves(p);
  float dx = waves(p + vec2(delta, 0.0)) - center;
  float dz = waves(p + vec2(0.0, delta)) - center;
  return normalize(vec3(-dx * strength, delta, -dz * strength));
}

float island(vec2 p) {
  vec2 d = abs(p - islandCenter) - islandHalf;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

void main() {
  vec2 local = vWorld.xz / scale;
  vec3 toEye = normalize(cameraPosition - vWorld);
  float range = length(cameraPosition - vWorld) / scale;
  float calm = smoothstep(200.0, 1600.0, range);
  vec3 normal = waveNormal(local * 0.035, mix(0.55, 0.2, calm));

  vec3 reflected = reflect(-toEye, normal);
  float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(normal, toEye), 0.0), 5.0);
  vec3 sky = mix(horizonColor, zenithColor, pow(max(reflected.y, 0.0), 0.55));
  vec3 color = mix(deepColor, sky, fresnel);

  float glint = max(dot(reflected, moonDirection), 0.0);
  color += moonColor * (pow(glint, 900.0) * 5.0 + pow(glint, 90.0) * 0.12);

  float coast = island(local);
  float lap = valueNoise(vec2(atan(local.y - islandCenter.y, local.x - islandCenter.x) * 40.0, time * 0.6));
  float foam = smoothstep(shore + 5.0 + lap * 4.0, shore - 2.0, coast);
  foam *= 0.55 + 0.45 * sin(coast * 0.9 - time * 1.6 + lap * 3.0);
  color += cityColor * exp(-max(coast - shore, 0.0) / 30.0) * fresnel;
  color = mix(color, foamColor, clamp(foam, 0.0, 1.0) * 0.55);

  gl_FragColor = vec4(color, opacity);
  #include <colorspace_fragment>
  #include <fog_fragment>
}
