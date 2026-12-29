import * as THREE from 'three';
import {
  BEACH_START_X,
  BEACH_WIDTH,
  BLOCK_SIZE,
  CELL_STRIDE,
  CITY_MAX_X,
  CITY_MAX_Z,
  CITY_MIN_X,
  CITY_MIN_Z,
  GRID_BLOCKS,
  HALF_CITY,
  OCEAN_START_X,
  OCEAN_WIDTH,
  PALETTE,
  ROAD_WIDTH,
  SIDEWALK_WIDTH,
  blockCenterCoord,
  roadCenterCoord,
} from './config';
import { AABB, BuildingFootprint, RoadNode } from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class CityBuilder {
  public group = new THREE.Group();
  public colliders: AABB[] = [];
  public footprints: BuildingFootprint[] = [];
  public roadNodes: RoadNode[] = [];
  public waterMesh!: THREE.Mesh;
  private rand = seededRandom(3051986); // Miami area code + '86

  public build(): void {
    this.buildSkyDome();
    this.buildGroundAndRoads();
    this.buildOceanAndBeach();
    this.buildCityBlocks();
    this.buildRoadNodes();
    this.buildOuterBorder();
  }

  public update(elapsed: number): void {
    if (this.waterMesh) {
      // Gentle shimmering tide roll
      this.waterMesh.position.y = -0.35 + Math.sin(elapsed * 1.4) * 0.14;
      this.waterMesh.position.x =
        OCEAN_START_X + OCEAN_WIDTH / 2 + Math.sin(elapsed * 0.65) * 0.8;
    }
  }

  private buildSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(620, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(PALETTE.skyTop) },
        midColor: { value: new THREE.Color(0x7ecbf5) },
        horizonColor: { value: new THREE.Color(PALETTE.skyHorizon) },
        sunDir: { value: new THREE.Vector3(0.55, 0.36, -0.72).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.9, 0.72) * pow(sunDot, 220.0) * 1.3;
          col += vec3(1.0, 0.76, 0.58) * pow(sunDot, 10.0) * 0.24;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.group.add(new THREE.Mesh(skyGeo, skyMat));
  }

  private buildGroundAndRoads(): void {
    const citySize = HALF_CITY * 2;
    const asphaltGeo = new THREE.PlaneGeometry(citySize + 80, citySize + 80);
    const asphaltMat = new THREE.MeshStandardMaterial({
      color: PALETTE.asphalt,
      roughness: 0.88,
      metalness: 0.04,
    });
    const asphalt = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.position.set(-20, 0, 0);
    asphalt.receiveShadow = true;
    this.group.add(asphalt);

    // Subtle yellow center double lines & white crosswalks
    const yellowMat = new THREE.MeshBasicMaterial({ color: PALETTE.yellowLine });
    const whiteMat = new THREE.MeshBasicMaterial({ color: PALETTE.whiteLine });
    this.buildCrispRoadMarkings(yellowMat, whiteMat);
  }

  private buildCrispRoadMarkings(
    yellowMat: THREE.MeshBasicMaterial,
    whiteMat: THREE.MeshBasicMaterial
  ): void {
    const count = GRID_BLOCKS + 1;
    const nsYellow: THREE.Vector3[] = [];
    const ewYellow: THREE.Vector3[] = [];
    const nsCw: THREE.Vector3[] = [];
    const ewCw: THREE.Vector3[] = [];

    for (let ix = 0; ix < count; ix++) {
      const rx = roadCenterCoord(ix);
      for (let bz = 0; bz < GRID_BLOCKS; bz++) {
        const zStart = CITY_MIN_Z + ROAD_WIDTH + bz * CELL_STRIDE;
        const zEnd = zStart + BLOCK_SIZE;
        for (let z = zStart + 4; z < zEnd - 2; z += 7) {
          nsYellow.push(new THREE.Vector3(rx - 0.25, 0.02, z));
          nsYellow.push(new THREE.Vector3(rx + 0.25, 0.02, z));
        }
        for (const cz of [zStart - 1.9, zEnd + 1.9]) {
          for (let ox = -ROAD_WIDTH / 2 + 2; ox <= ROAD_WIDTH / 2 - 2; ox += 2.2) {
            nsCw.push(new THREE.Vector3(rx + ox, 0.025, cz));
          }
        }
      }
    }

    for (let iz = 0; iz < count; iz++) {
      const rz = roadCenterCoord(iz);
      for (let bx = 0; bx < GRID_BLOCKS; bx++) {
        const xStart = CITY_MIN_X + ROAD_WIDTH + bx * CELL_STRIDE;
        const xEnd = xStart + BLOCK_SIZE;
        for (let x = xStart + 4; x < xEnd - 2; x += 7) {
          ewYellow.push(new THREE.Vector3(x, 0.02, rz - 0.25));
          ewYellow.push(new THREE.Vector3(x, 0.02, rz + 0.25));
        }
        for (const cx of [xStart - 1.9, xEnd + 1.9]) {
          for (let oz = -ROAD_WIDTH / 2 + 2; oz <= ROAD_WIDTH / 2 - 2; oz += 2.2) {
            ewCw.push(new THREE.Vector3(cx, 0.025, rz + oz));
          }
        }
      }
    }

    const place = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      positions: THREE.Vector3[]
    ) => {
      if (positions.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, positions.length);
      const dummy = new THREE.Object3D();
      positions.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
    };

    place(new THREE.PlaneGeometry(0.22, 3.8), yellowMat, nsYellow);
    place(new THREE.PlaneGeometry(3.8, 0.22), yellowMat, ewYellow);
    place(new THREE.PlaneGeometry(0.85, 2.8), whiteMat, nsCw);
    place(new THREE.PlaneGeometry(2.8, 0.85), whiteMat, ewCw);
  }

  private buildOceanAndBeach(): void {
    const spanZ = HALF_CITY * 2 + 360;

    // Boardwalk strip right next to Ocean Drive
    const bwMat = new THREE.MeshStandardMaterial({ color: 0xccb89d, roughness: 0.9 });
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(6, 0.22, spanZ), bwMat);
    boardwalk.position.set(BEACH_START_X + 3, 0.11, 0);
    boardwalk.receiveShadow = true;
    this.group.add(boardwalk);

    // Sandy beach
    const sandMat = new THREE.MeshStandardMaterial({ color: PALETTE.sand, roughness: 0.96 });
    const beach = new THREE.Mesh(new THREE.BoxGeometry(BEACH_WIDTH, 0.16, spanZ), sandMat);
    beach.position.set(BEACH_START_X + BEACH_WIDTH / 2 + 3, 0.04, 0);
    beach.receiveShadow = true;
    this.group.add(beach);

    // Turquoise Miami ocean
    const waterGeo = new THREE.PlaneGeometry(OCEAN_WIDTH, spanZ + 200);
    const waterMat = new THREE.MeshStandardMaterial({
      color: PALETTE.waterShallow,
      emissive: 0x05445e,
      emissiveIntensity: 0.2,
      roughness: 0.22,
      metalness: 0.18,
      transparent: true,
      opacity: 0.92,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(OCEAN_START_X + OCEAN_WIDTH / 2, -0.35, 0);
    this.group.add(this.waterMesh);

    // Palm trees along the boardwalk
    for (let z = CITY_MIN_Z + 12; z <= CITY_MAX_Z - 12; z += 18) {
      this.addPalmTree(BEACH_START_X + 5.2, z, 1.0 + this.rand() * 0.28);
    }

    // Colorful beach umbrellas
    const umbColors = [0xff4f9a, 0x22d1cf, 0xffd166, 0xff7043, 0x51cf66];
    for (let z = CITY_MIN_Z + 20; z <= CITY_MAX_Z - 20; z += 22) {
      const ux = BEACH_START_X + 18 + this.rand() * 14;
      const uz = z + (this.rand() - 0.5) * 6;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6),
        new THREE.MeshStandardMaterial({ color: 0xf4f1de })
      );
      pole.position.set(ux, 1.4, uz);
      this.group.add(pole);

      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(2.3, 0.9, 8),
        new THREE.MeshStandardMaterial({
          color: umbColors[Math.floor(this.rand() * umbColors.length)],
          roughness: 0.65,
        })
      );
      canopy.position.set(ux, 2.85, uz);
      canopy.castShadow = true;
      this.group.add(canopy);
    }

    // Iconic pastel lifeguard tower
    const towerX = BEACH_START_X + 26;
    const towerZ = 0;
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xff85a1, roughness: 0.6 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 4.2), legMat);
    deck.position.set(towerX, 2.8, towerZ);
    deck.castShadow = true;
    this.group.add(deck);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.5, 2.9), towerMat);
    cabin.position.set(towerX, 4.1, towerZ);
    cabin.castShadow = true;
    this.group.add(cabin);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.1, 4), legMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(towerX, 5.9, towerZ);
    roof.castShadow = true;
    this.group.add(roof);

    for (const dx of [-1.6, 1.6]) {
      for (const dz of [-1.6, 1.6]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.28), legMat);
        leg.position.set(towerX + dx, 1.4, towerZ + dz);
        this.group.add(leg);
      }
    }

    // Add invisible collider along shoreline edge so player/cars don't drive into deep ocean
    this.colliders.push({
      minX: OCEAN_START_X + 2,
      maxX: OCEAN_START_X + 200,
      minZ: -spanZ / 2,
      maxZ: spanZ / 2,
      height: 10,
      kind: 'water',
    });
  }

  private buildCityBlocks(): void {
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: PALETTE.sidewalk,
      roughness: 0.88,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: PALETTE.grass,
      roughness: 0.92,
    });
    const lampPoleMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.5,
      metalness: 0.5,
    });
    const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

    for (let bx = 0; bx < GRID_BLOCKS; bx++) {
      for (let bz = 0; bz < GRID_BLOCKS; bz++) {
        const cx = blockCenterCoord(bx);
        const cz = blockCenterCoord(bz);

        // Raised sidewalk platform
        const sw = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, 0.22, BLOCK_SIZE), sidewalkMat);
        sw.position.set(cx, 0.11, cz);
        sw.receiveShadow = true;
        this.group.add(sw);

        // Corner streetlights
        const lo = BLOCK_SIZE / 2 - 1.2;
        for (const [lx, lz] of [
          [cx - lo, cz - lo],
          [cx + lo, cz + lo],
        ]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.4, 6), lampPoleMat);
          pole.position.set(lx, 2.7, lz);
          this.group.add(pole);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), lampGlowMat);
          bulb.position.set(lx, 5.5, lz);
          this.group.add(bulb);
        }

        // Corner palm trees
        if (this.rand() > 0.2) {
          this.addPalmTree(cx - lo + 1.2, cz + lo - 1.2, 0.9 + this.rand() * 0.25);
        }
        if (this.rand() > 0.35) {
          this.addPalmTree(cx + lo - 1.2, cz - lo + 1.2, 0.9 + this.rand() * 0.25);
        }

        // Make two blocks lush Miami palm parks for visual variety & open driving space
        const isPark = (bx === 2 && bz === 2) || (bx === 4 && bz === 4);
        if (isPark) {
          const inner = BLOCK_SIZE - SIDEWALK_WIDTH * 2;
          const lawn = new THREE.Mesh(new THREE.BoxGeometry(inner, 0.28, inner), grassMat);
          lawn.position.set(cx, 0.14, cz);
          lawn.receiveShadow = true;
          this.group.add(lawn);

          // Central fountain
          const basin = new THREE.Mesh(
            new THREE.CylinderGeometry(5.5, 6.0, 0.9, 14),
            new THREE.MeshStandardMaterial({ color: 0xf4f1de, roughness: 0.7 })
          );
          basin.position.set(cx, 0.45, cz);
          basin.receiveShadow = true;
          this.group.add(basin);

          const pool = new THREE.Mesh(
            new THREE.CylinderGeometry(4.6, 4.6, 0.94, 14),
            new THREE.MeshStandardMaterial({ color: PALETTE.waterShallow, roughness: 0.2 })
          );
          pool.position.set(cx, 0.48, cz);
          this.group.add(pool);

          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2;
            this.addPalmTree(cx + Math.cos(ang) * 14, cz + Math.sin(ang) * 14, 0.95 + this.rand() * 0.2);
          }

          this.colliders.push({
            minX: cx - 5.5,
            maxX: cx + 5.5,
            minZ: cz - 5.5,
            maxZ: cz + 5.5,
            height: 2,
            kind: 'prop',
          });
          continue;
        }

        // Build 2 to 4 Art Deco buildings inside the block
        const inner = BLOCK_SIZE - SIDEWALK_WIDTH * 2 - 2;
        const isOceanfront = bx === GRID_BLOCKS - 1;
        const subCount = this.rand() > 0.45 ? 2 : 4;

        if (subCount === 2) {
          const splitX = this.rand() > 0.5;
          for (let i = 0; i < 2; i++) {
            const sign = i === 0 ? -1 : 1;
            const w = splitX ? inner / 2 - 2 : inner - 2;
            const d = splitX ? inner - 2 : inner / 2 - 2;
            const x = splitX ? cx + sign * (inner / 4 + 0.5) : cx;
            const z = splitX ? cz : cz + sign * (inner / 4 + 0.5);
            const h = isOceanfront
              ? 18 + this.rand() * 28
              : 10 + this.rand() * 24 + (bx === 2 || bx === 3 ? 12 : 0);
            this.addArtDecoBuilding(x, z, w, d, h, isOceanfront);
          }
        } else {
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const w = inner / 2 - 2.2;
              const d = inner / 2 - 2.2;
              const x = cx + sx * (inner / 4 + 0.4);
              const z = cz + sz * (inner / 4 + 0.4);
              const h = isOceanfront ? 16 + this.rand() * 24 : 9 + this.rand() * 20;
              this.addArtDecoBuilding(x, z, w, d, h, isOceanfront);
            }
          }
        }
      }
    }
  }

  private addArtDecoBuilding(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    isOceanfront: boolean
  ): void {
    const colorHex = PALETTE.buildings[Math.floor(this.rand() * PALETTE.buildings.length)];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.72,
      metalness: 0.04,
    });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    mesh.position.set(x, h / 2 + 0.2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);

    // Rooftop stepped Art Deco crown
    const crownH = 1.6 + this.rand() * 2.2;
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
    });
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, crownH, d * 0.72), crownMat);
    crown.position.set(x, h + crownH / 2 + 0.2, z);
    crown.castShadow = true;
    this.group.add(crown);

    // Stylish neon/pastel trim band near the roofline
    if (isOceanfront || this.rand() > 0.52) {
      const neonColor = PALETTE.neonTrim[Math.floor(this.rand() * PALETTE.neonTrim.length)];
      const trimMat = new THREE.MeshStandardMaterial({
        color: neonColor,
        emissive: neonColor,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      });
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.42, d + 0.28), trimMat);
      trim.position.set(x, h - 0.5, z);
      this.group.add(trim);
    }

    // Horizontal tinted window bands for crisp low-poly architectural rhythm
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x2b4560,
      roughness: 0.2,
      metalness: 0.6,
    });
    const floors = Math.max(2, Math.floor((h - 3) / 4.2));
    for (let f = 1; f <= floors; f++) {
      const wy = 2.6 + f * 3.8;
      if (wy > h - 1.5) break;
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 1.35, d + 0.14), winMat);
      band.position.set(x, wy, z);
      this.group.add(band);
    }

    // Ground floor awning
    const awningColor = PALETTE.awnings[Math.floor(this.rand() * PALETTE.awnings.length)];
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.9, 0.35, d + 0.9),
      new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.6 })
    );
    awning.position.set(x, 3.2, z);
    this.group.add(awning);

    this.colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      height: h,
      kind: 'building',
    });

    this.footprints.push({ x, z, w, d, h, color: colorHex });
  }

  private addPalmTree(x: number, z: number, scale = 1): void {
    const g = new THREE.Group();
    g.position.set(x, 0.2, z);

    const trunkH = 6.5 * scale;
    const leanX = (this.rand() - 0.5) * 0.9;
    const leanZ = (this.rand() - 0.5) * 0.9;

    const trunkMat = new THREE.MeshStandardMaterial({ color: PALETTE.palmTrunk, roughness: 0.95 });
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, trunkH, 6),
      trunkMat
    );
    trunk.position.set(leanX * 0.5, trunkH / 2, leanZ * 0.5);
    trunk.rotation.z = -leanX * 0.08;
    trunk.rotation.x = leanZ * 0.08;
    trunk.castShadow = true;
    g.add(trunk);

    const crownPos = new THREE.Vector3(leanX, trunkH, leanZ);
    const frondCount = 6;
    for (let i = 0; i < frondCount; i++) {
      const ang = (i / frondCount) * Math.PI * 2 + this.rand() * 0.25;
      const frondMat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? PALETTE.palmLeaf : PALETTE.palmLeafAlt,
        roughness: 0.72,
      });
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.75 * scale, 0.14 * scale, 3.3 * scale), frondMat);
      frond.position.set(
        crownPos.x + Math.cos(ang) * 1.35 * scale,
        crownPos.y - 0.25 * scale,
        crownPos.z + Math.sin(ang) * 1.35 * scale
      );
      frond.rotation.y = -ang + Math.PI / 2;
      frond.rotation.x = 0.42;
      frond.castShadow = true;
      g.add(frond);
    }

    this.group.add(g);
  }

  private buildRoadNodes(): void {
    const count = GRID_BLOCKS + 1;
    let id = 0;
    for (let ix = 0; ix < count; ix++) {
      for (let iz = 0; iz < count; iz++) {
        this.roadNodes.push({
          id: id++,
          ix,
          iz,
          x: roadCenterCoord(ix),
          z: roadCenterCoord(iz),
        });
      }
    }
  }

  private buildOuterBorder(): void {
    // Low pastel concrete seawall / city perimeter hedges
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3f9c57, roughness: 0.9 });
    const len = HALF_CITY * 2 + 40;
    const positions = [
      { x: CITY_MIN_X - 20, z: 0, w: 3, d: len },
      { x: -10, z: CITY_MIN_Z - 20, w: len, d: 3 },
      { x: -10, z: CITY_MAX_Z + 20, w: len, d: 3 },
    ];
    for (const p of positions) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, 1.5, p.d), hedgeMat);
      m.position.set(p.x, 0.75, p.z);
      m.receiveShadow = true;
      this.group.add(m);
    }
  }
}
