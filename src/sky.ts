import * as THREE from "three";

export const HORIZON = "#cfdff0";

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const fragment = /* glsl */ `
uniform vec3 sunDir;
uniform vec3 horizon;
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 zenith = vec3(0.22, 0.45, 0.82);
  vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(col, vec3(0.60, 0.68, 0.77), smoothstep(0.0, -0.5, h));

  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += vec3(1.0, 0.85, 0.6) * (pow(s, 6.0) * 0.18 + pow(s, 64.0) * 0.35);
  col = mix(col, vec3(1.0, 0.98, 0.92), smoothstep(0.9993, 0.9997, s));

  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.6;
    float c = fbm(uv + vec2(3.0, 1.0));
    float cover = smoothstep(0.5, 0.78, c) * smoothstep(0.0, 0.18, h);
    float shade = 0.82 + 0.18 * smoothstep(0.5, 0.9, fbm(uv * 1.7 + vec2(5.0)));
    vec3 cloud = vec3(1.0, 0.99, 0.97) * shade + vec3(1.0, 0.9, 0.7) * pow(s, 8.0) * 0.25;
    col = mix(col, cloud, cover * 0.92);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function makeSky(sun: THREE.Vector3): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { sunDir: { value: sun.clone() }, horizon: { value: new THREE.Color(HORIZON).convertLinearToSRGB() } },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  sky.scale.setScalar(450);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  sky.onBeforeRender = (_r, _s, camera) => {
    sky.position.copy(camera.position);
    sky.updateMatrixWorld();
  };
  return sky;
}
