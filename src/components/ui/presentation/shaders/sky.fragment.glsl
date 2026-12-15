uniform vec3 zenithColor;
uniform vec3 horizonColor;
uniform vec3 moonColor;
uniform vec3 moonDirection;
uniform float time;

varying vec3 vDirection;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float stars(vec3 direction) {
  vec3 grid = direction * 240.0;
  float seed = hash(floor(grid));
  float shape = smoothstep(0.32, 0.0, length(fract(grid) - 0.5));
  float twinkle = 0.65 + 0.35 * sin(time * (0.6 + seed * 2.4) + seed * 60.0);
  return step(0.992, seed) * shape * twinkle;
}

vec3 moon(vec3 direction) {
  float angle = dot(direction, moonDirection);
  float disc = smoothstep(0.99955, 0.99965, angle);
  float limb = smoothstep(0.99955, 0.99995, angle);
  float glow = pow(max(angle, 0.0), 900.0) * 0.6 + pow(max(angle, 0.0), 24.0) * 0.12;
  return moonColor * (disc * mix(1.4, 2.2, limb) + glow);
}

void main() {
  vec3 direction = normalize(vDirection);
  float height = max(direction.y, 0.0);
  vec3 color = mix(horizonColor, zenithColor, pow(height, 0.55));
  color += moon(direction);
  color += stars(direction) * smoothstep(0.03, 0.3, height) * (1.0 - smoothstep(0.996, 0.9996, dot(direction, moonDirection)));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
