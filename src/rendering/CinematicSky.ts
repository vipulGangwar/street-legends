import * as THREE from 'three';

export class CinematicSky {
  public mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor(sunDir = new THREE.Vector3(0.55, 0.34, -0.72).normalize()) {
    const geo = new THREE.SphereGeometry(680, 32, 20);
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDir.clone().normalize() },
        uZenith: { value: new THREE.Color(0x1f64b8) },
        uMid: { value: new THREE.Color(0x6fb6eb) },
        uHorizon: { value: new THREE.Color(0xffcfa0) },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.04;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Rayleigh-inspired North Indian golden-hour gradient
          vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          sky = mix(sky, uZenith, smoothstep(0.24, 0.85, h));

          // Solar disc + Mie atmospheric glow
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          sky += vec3(1.0, 0.92, 0.72) * pow(sunDot, 280.0) * 1.8;
          sky += vec3(1.0, 0.74, 0.46) * pow(sunDot, 9.0) * 0.34;

          // Procedural volumetric-style drifting clouds
          if (dir.y > 0.03) {
            vec2 uv = dir.xz / (dir.y + 0.18) * 1.45;
            uv.x += uTime * 0.012;
            uv.y += uTime * 0.005;
            float c = fbm(uv);
            float cloudMask = smoothstep(0.48, 0.76, c) * smoothstep(0.03, 0.22, dir.y);
            vec3 cloudCol = mix(vec3(0.95, 0.86, 0.78), vec3(1.0, 0.96, 0.90), pow(sunDot, 3.0) * 0.8 + 0.2);
            sky = mix(sky, cloudCol, cloudMask * 0.68);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
  }

  public update(elapsed: number): void {
    this.material.uniforms.uTime.value = elapsed;
  }
}
