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
import { AABB, BuildingFootprint, LandmarkDef, RoadNode } from './types';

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
  public landmarks: LandmarkDef[] = [];
  public roadNodes: RoadNode[] = [];
  public waterMesh!: THREE.Mesh;
  private jhumkaPivot: THREE.Object3D | null = null;
  private trainGroup: THREE.Group | null = null;
  private trainX = -260;
  private rand = seededRandom(243001); // Bareilly PIN code

  public build(): void {
    this.buildSkyDome();
    this.buildGroundAndRoads();
    this.buildRamgangaGhat();
    this.buildRailwayLine();
    this.buildCityBlocks();
    this.buildRoadNodes();
    this.buildOuterBorder();
  }

  public update(elapsed: number): void {
    if (this.waterMesh) {
      this.waterMesh.position.y = -0.35 + Math.sin(elapsed * 1.2) * 0.12;
    }
    if (this.jhumkaPivot) {
      // Gentle breeze sway + slow shimmer rotation on the iconic Bareilly Jhumka!
      this.jhumkaPivot.rotation.y = elapsed * 0.45;
      this.jhumkaPivot.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
    }
    if (this.trainGroup) {
      this.trainX += 0.36; // steady express roll across Bareilly Junction
      if (this.trainX > HALF_CITY + 170) {
        this.trainX = -(HALF_CITY + 210);
      }
      this.trainGroup.position.x = this.trainX;
    }
  }

  private buildSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(620, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(PALETTE.skyTop) },
        midColor: { value: new THREE.Color(0x8ec5f0) },
        horizonColor: { value: new THREE.Color(PALETTE.skyHorizon) },
        sunDir: { value: new THREE.Vector3(0.55, 0.4, -0.68).normalize() },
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
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.3, h));
          col = mix(col, topColor, smoothstep(0.24, 0.88, h));
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.92, 0.72) * pow(sunDot, 220.0) * 1.3;
          col += vec3(1.0, 0.8, 0.56) * pow(sunDot, 11.0) * 0.25;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.group.add(new THREE.Mesh(skyGeo, skyMat));
  }

  private buildGroundAndRoads(): void {
    const citySize = HALF_CITY * 2;
    const asphaltGeo = new THREE.PlaneGeometry(citySize + 90, citySize + 90);
    const asphaltMat = new THREE.MeshStandardMaterial({
      color: PALETTE.asphalt,
      roughness: 0.9,
      metalness: 0.04,
    });
    const asphalt = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.position.set(-20, 0, 0);
    asphalt.receiveShadow = true;
    this.group.add(asphalt);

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
          nsYellow.push(new THREE.Vector3(rx, 0.02, z));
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
          ewYellow.push(new THREE.Vector3(x, 0.02, rz));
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

    place(new THREE.PlaneGeometry(0.28, 3.8), yellowMat, nsYellow);
    place(new THREE.PlaneGeometry(3.8, 0.28), yellowMat, ewYellow);
    place(new THREE.PlaneGeometry(0.85, 2.8), whiteMat, nsCw);
    place(new THREE.PlaneGeometry(2.8, 0.85), whiteMat, ewCw);
  }

  private buildRamgangaGhat(): void {
    const spanZ = HALF_CITY * 2 + 320;

    // Stepped sandstone Ghat promenade along the east edge
    const ghatMat = new THREE.MeshStandardMaterial({ color: 0xd9b08c, roughness: 0.86 });
    const ghat = new THREE.Mesh(new THREE.BoxGeometry(7, 0.34, spanZ), ghatMat);
    ghat.position.set(BEACH_START_X + 3.5, 0.17, 0);
    ghat.receiveShadow = true;
    this.group.add(ghat);

    // Lower step towards water
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.18, spanZ),
      new THREE.MeshStandardMaterial({ color: 0xc99f7c, roughness: 0.88 })
    );
    step.position.set(BEACH_START_X + 8.5, 0.09, 0);
    step.receiveShadow = true;
    this.group.add(step);

    // Sandy Ramganga riverbank
    const sandMat = new THREE.MeshStandardMaterial({ color: PALETTE.sand, roughness: 0.96 });
    const bank = new THREE.Mesh(new THREE.BoxGeometry(BEACH_WIDTH, 0.12, spanZ), sandMat);
    bank.position.set(BEACH_START_X + BEACH_WIDTH / 2 + 3, 0.03, 0);
    bank.receiveShadow = true;
    this.group.add(bank);

    // River water
    const waterGeo = new THREE.PlaneGeometry(OCEAN_WIDTH, spanZ + 200);
    const waterMat = new THREE.MeshStandardMaterial({
      color: PALETTE.waterShallow,
      emissive: 0x0a3d4d,
      emissiveIntensity: 0.18,
      roughness: 0.25,
      metalness: 0.16,
      transparent: true,
      opacity: 0.92,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(OCEAN_START_X + OCEAN_WIDTH / 2, -0.35, 0);
    this.group.add(this.waterMesh);

    // Ghat pavilions (chhatris) & shade trees along Ramganga Ghat
    for (let z = CITY_MIN_Z + 18; z <= CITY_MAX_Z - 18; z += 44) {
      this.addNeemTree(BEACH_START_X + 5, z - 12, 1.05);
      const pavMat = new THREE.MeshStandardMaterial({ color: 0xf4e4cf, roughness: 0.72 });
      const domeMat = new THREE.MeshStandardMaterial({ color: 0xe76f51, roughness: 0.65 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.5, 4.6), pavMat);
      base.position.set(BEACH_START_X + 16, 0.25, z);
      this.group.add(base);
      const dome = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.6, 8), domeMat);
      dome.position.set(BEACH_START_X + 16, 4.2, z);
      dome.castShadow = true;
      this.group.add(dome);
      for (const dx of [-1.7, 1.7]) {
        for (const dz of [-1.7, 1.7]) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 6), pavMat);
          pillar.position.set(BEACH_START_X + 16 + dx, 1.9, z + dz);
          this.group.add(pillar);
        }
      }
    }

    // Wooden riverboats moored near the bank
    for (const bz of [-80, 15, 110]) {
      const boat = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.7, 6.2),
        new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.9 })
      );
      boat.position.set(OCEAN_START_X + 8, 0.05, bz);
      this.group.add(boat);
    }

    this.landmarks.push({
      id: 'ramganga',
      name: 'Ramganga Ghat',
      shortLabel: 'RG',
      x: BEACH_START_X + 16,
      z: 0,
      color: '#2b9eb3',
    });

    this.colliders.push({
      minX: OCEAN_START_X + 2,
      maxX: OCEAN_START_X + 180,
      minZ: -spanZ / 2,
      maxZ: spanZ / 2,
      height: 10,
      kind: 'water',
    });
  }

  private buildRailwayLine(): void {
    // South border railway tracks running behind Bareilly Junction!
    const zTrack = CITY_MAX_Z + 12;
    const spanX = HALF_CITY * 2 + 120;
    const gravel = new THREE.Mesh(
      new THREE.BoxGeometry(spanX, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0x6d6875, roughness: 0.95 })
    );
    gravel.position.set(-10, 0.06, zTrack);
    gravel.receiveShadow = true;
    this.group.add(gravel);

    const railMat = new THREE.MeshStandardMaterial({
      color: 0xb0b7c3,
      metalness: 0.8,
      roughness: 0.25,
    });
    for (const rz of [zTrack - 2.6, zTrack - 1.2, zTrack + 1.2, zTrack + 2.6]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.16, 0.18), railMat);
      rail.position.set(-10, 0.18, rz);
      this.group.add(rail);
    }

    const tieMat = new THREE.MeshStandardMaterial({ color: 0x4a3b32, roughness: 0.95 });
    const tieGeo = new THREE.BoxGeometry(0.45, 0.14, 1.85);
    const count = Math.floor(spanX / 2.2);
    const inst = new THREE.InstancedMesh(tieGeo, tieMat, count * 2);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < count; i++) {
      const tx = -10 - spanX / 2 + i * 2.2;
      for (const tz of [zTrack - 1.9, zTrack + 1.9]) {
        dummy.position.set(tx, 0.13, tz);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);

    // Moving Bareilly Express Train (Indian Railways Locomotive + 4 Coaches)
    const train = new THREE.Group();
    const locoMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4, metalness: 0.3 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf6efe4, roughness: 0.45 });
    const coachBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e6091, roughness: 0.45 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.7 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });

    // Locomotive at front (+X)
    const locoBody = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.2, 2.7), locoMat);
    locoBody.position.set(0, 2.0, 0);
    locoBody.castShadow = true;
    train.add(locoBody);

    const locoStripe = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.75, 2.75), creamMat);
    locoStripe.position.set(0, 1.5, 0);
    train.add(locoStripe);

    const locoRoof = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.35, 2.4), roofMat);
    locoRoof.position.set(0, 3.72, 0);
    train.add(locoRoof);

    // Headlamp glowing at front (+X)
    const headlamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.25, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff8d6 })
    );
    headlamp.rotation.z = Math.PI / 2;
    headlamp.position.set(5.8, 2.5, 0);
    train.add(headlamp);

    // 4 Passenger Express Coaches trailing behind (-X)
    for (let c = 1; c <= 4; c++) {
      const cx = -c * 13.8;
      const coach = new THREE.Mesh(new THREE.BoxGeometry(12.6, 3.05, 2.65), coachBlueMat);
      coach.position.set(cx, 1.95, 0);
      coach.castShadow = true;
      train.add(coach);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(12.7, 0.55, 2.7), creamMat);
      stripe.position.set(cx, 2.15, 0);
      train.add(stripe);

      const cRoof = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.32, 2.5), roofMat);
      cRoof.position.set(cx, 3.6, 0);
      train.add(cRoof);

      // Lit coach windows along both sides
      for (let wi = -4; wi <= 4; wi += 2) {
        const wMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 2.72), winMat);
        wMesh.position.set(cx + wi, 2.25, 0);
        train.add(wMesh);
      }

      // Connector coupler
      const coupler = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.55, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x22262e })
      );
      coupler.position.set(cx + 6.9, 1.2, 0);
      train.add(coupler);
    }

    train.position.set(this.trainX, 0.15, zTrack - 1.9);
    this.trainGroup = train;
    this.group.add(train);
  }

  private buildCityBlocks(): void {
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: PALETTE.sidewalk,
      roughness: 0.88,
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

        // Shade trees on corners
        if (this.rand() > 0.22) {
          this.addNeemTree(cx - lo + 1.4, cz + lo - 1.4, 0.85 + this.rand() * 0.28);
        }
        if (this.rand() > 0.38) {
          this.addNeemTree(cx + lo - 1.4, cz - lo + 1.4, 0.85 + this.rand() * 0.25);
        }

        // --- ICONIC BAREILLY LANDMARKS ---
        // (1,1): Jhumka Tiraha Monument!
        if (bx === 1 && bz === 1) {
          this.buildJhumkaTiraha(cx, cz);
          continue;
        }
        // (2,2): Gandhi Udyan / Civil Lines Park
        if (bx === 2 && bz === 2) {
          this.buildGandhiUdyan(cx, cz);
          continue;
        }
        // (1,4): Alakhnath Temple
        if (bx === 1 && bz === 4) {
          this.buildAlakhnathTemple(cx, cz);
          continue;
        }
        // (4,1): Phoenix United Mall (Pilibhit Bypass)
        if (bx === 4 && bz === 1) {
          this.buildPhoenixMall(cx, cz);
          continue;
        }
        // (3,5): Bareilly Junction Railway Station
        if (bx === 3 && bz === 5) {
          this.buildBareillyJunction(cx, cz);
          continue;
        }
        // (4,4): Bareilly Cantt Parade Lawn
        if (bx === 4 && bz === 4) {
          this.buildCanttGround(cx, cz);
          continue;
        }

        // Build regular Bareilly district blocks (bazaar vs residential vs bungalows)
        const inner = BLOCK_SIZE - SIDEWALK_WIDTH * 2 - 2;
        const isBazaar = bx >= 4 && bz >= 2 && bz <= 3; // Kutubkhana Bazaar
        const isCantt = bx >= 4 && bz >= 4;
        const subCount = isBazaar ? 4 : this.rand() > 0.48 ? 2 : 4;

        if (subCount === 2) {
          const splitX = this.rand() > 0.5;
          for (let i = 0; i < 2; i++) {
            const sign = i === 0 ? -1 : 1;
            const w = splitX ? inner / 2 - 2 : inner - 2;
            const d = splitX ? inner - 2 : inner / 2 - 2;
            const x = splitX ? cx + sign * (inner / 4 + 0.5) : cx;
            const z = splitX ? cz : cz + sign * (inner / 4 + 0.5);
            const h = isCantt
              ? 6 + this.rand() * 4.5
              : 9 + this.rand() * 14 + (bx === 2 || bx === 3 ? 6 : 0);
            this.addBareillyBuilding(x, z, w, d, h, isBazaar);
          }
        } else {
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const w = inner / 2 - 2.1;
              const d = inner / 2 - 2.1;
              const x = cx + sx * (inner / 4 + 0.4);
              const z = cz + sz * (inner / 4 + 0.4);
              const h = isCantt
                ? 5.5 + this.rand() * 3.5
                : isBazaar
                  ? 7 + this.rand() * 6
                  : 8 + this.rand() * 12;
              this.addBareillyBuilding(x, z, w, d, h, isBazaar);
            }
          }
        }
      }
    }
  }

  private buildJhumkaTiraha(cx: number, cz: number): void {
    const lawn = new THREE.Mesh(
      new THREE.CylinderGeometry(19, 19.5, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: PALETTE.grass, roughness: 0.9 })
    );
    lawn.position.set(cx, 0.18, cz);
    lawn.receiveShadow = true;
    this.group.add(lawn);

    // Decorative sandstone roundabout plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.6, 1.4, 16),
      new THREE.MeshStandardMaterial({ color: 0xe6ccb2, roughness: 0.72 })
    );
    plinth.position.set(cx, 0.9, cz);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.group.add(plinth);

    // Marigold floral ring around the base
    const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.8 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pot = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), marigoldMat);
      pot.position.set(cx + Math.cos(a) * 8.4, 0.65, cz + Math.sin(a) * 8.4);
      this.group.add(pot);
    }

    // Tall sandstone arch pillars holding the iconic golden Jhumka!
    const archMat = new THREE.MeshStandardMaterial({ color: 0xfff3e0, roughness: 0.6 });
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(6.2, 0.55, 8, 24, Math.PI),
      archMat
    );
    arch.position.set(cx, 5.2, cz);
    arch.castShadow = true;
    this.group.add(arch);

    for (const sx of [-6.2, 6.2]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), archMat);
      p.position.set(cx + sx, 3.0, cz);
      p.castShadow = true;
      this.group.add(p);
    }

    // Hanging Golden Jhumka Monument!
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffc82c,
      emissive: 0x7a4e00,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.22,
    });
    const pivot = new THREE.Group();
    pivot.position.set(cx, 11.2, cz);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8), goldMat);
    chain.position.y = -1.1;
    pivot.add(chain);

    const bell = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.1, 14), goldMat);
    bell.position.y = -3.4;
    bell.castShadow = true;
    pivot.add(bell);

    const brim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.28, 8, 20), goldMat);
    brim.rotation.x = Math.PI / 2;
    brim.position.y = -4.9;
    pivot.add(brim);

    // Dangling pearl ghungroo drops
    const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.25 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), pearlMat);
      pearl.position.set(Math.cos(a) * 2.55, -5.45, Math.sin(a) * 2.55);
      pivot.add(pearl);
    }

    this.jhumkaPivot = pivot;
    this.group.add(pivot);

    this.colliders.push({
      minX: cx - 7,
      maxX: cx + 7,
      minZ: cz - 7,
      maxZ: cz + 7,
      height: 12,
      kind: 'prop',
    });

    this.landmarks.push({
      id: 'jhumka',
      name: 'Jhumka Tiraha',
      shortLabel: 'JT',
      x: cx,
      z: cz,
      color: '#ffc82c',
    });
  }

  private buildGandhiUdyan(cx: number, cz: number): void {
    const inner = BLOCK_SIZE - SIDEWALK_WIDTH * 2;
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(inner, 0.3, inner),
      new THREE.MeshStandardMaterial({ color: PALETTE.grass, roughness: 0.92 })
    );
    lawn.position.set(cx, 0.15, cz);
    lawn.receiveShadow = true;
    this.group.add(lawn);

    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 6.0, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0xf4f1de, roughness: 0.7 })
    );
    basin.position.set(cx, 0.45, cz);
    this.group.add(basin);

    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(4.6, 4.6, 0.94, 16),
      new THREE.MeshStandardMaterial({ color: PALETTE.waterShallow, roughness: 0.2 })
    );
    pool.position.set(cx, 0.48, cz);
    this.group.add(pool);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.addNeemTree(cx + Math.cos(a) * 14, cz + Math.sin(a) * 14, 1.05);
    }

    this.colliders.push({
      minX: cx - 5.5,
      maxX: cx + 5.5,
      minZ: cz - 5.5,
      maxZ: cz + 5.5,
      height: 2,
      kind: 'prop',
    });

    this.landmarks.push({
      id: 'gandhi_udyan',
      name: 'Gandhi Udyan',
      shortLabel: 'GU',
      x: cx,
      z: cz,
      color: '#51cf66',
    });
  }

  private buildAlakhnathTemple(cx: number, cz: number): void {
    const courtyard = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.35, 36),
      new THREE.MeshStandardMaterial({ color: 0xf5e8d6, roughness: 0.85 })
    );
    courtyard.position.set(cx, 0.18, cz);
    courtyard.receiveShadow = true;
    this.group.add(courtyard);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.65 });
    const saffronMat = new THREE.MeshStandardMaterial({ color: 0xff7b00, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      metalness: 0.8,
      roughness: 0.25,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 16), wallMat);
    base.position.set(cx, 3.2, cz);
    base.castShadow = true;
    this.group.add(base);

    // Tiered Shikhara spire
    const sh1 = new THREE.Mesh(new THREE.ConeGeometry(8.2, 9.5, 4), saffronMat);
    sh1.rotation.y = Math.PI / 4;
    sh1.position.set(cx, 10.6, cz);
    sh1.castShadow = true;
    this.group.add(sh1);

    const sh2 = new THREE.Mesh(new THREE.ConeGeometry(3.5, 5.2, 8), wallMat);
    sh2.position.set(cx, 15.8, cz);
    this.group.add(sh2);

    const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 10), goldMat);
    kalash.position.set(cx, 18.8, cz);
    this.group.add(kalash);

    // Temple flag
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.5, 6), goldMat);
    pole.position.set(cx, 21.2, cz);
    this.group.add(pole);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.3, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xff5500 })
    );
    flag.position.set(cx + 1.3, 22.8, cz);
    this.group.add(flag);

    this.colliders.push({
      minX: cx - 8.2,
      maxX: cx + 8.2,
      minZ: cz - 8.2,
      maxZ: cz + 8.2,
      height: 20,
      kind: 'building',
    });

    this.landmarks.push({
      id: 'alakhnath',
      name: 'Alakhnath Temple',
      shortLabel: 'AT',
      x: cx,
      z: cz,
      color: '#ff7b00',
    });
  }

  private buildPhoenixMall(cx: number, cz: number): void {
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.3, 40),
      new THREE.MeshStandardMaterial({ color: 0xd8dce3, roughness: 0.78 })
    );
    plaza.position.set(cx, 0.15, cz);
    this.group.add(plaza);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(30, 14, 24),
      new THREE.MeshStandardMaterial({ color: 0x2b3a55, roughness: 0.25, metalness: 0.65 })
    );
    body.position.set(cx, 7.2, cz);
    body.castShadow = true;
    this.group.add(body);

    const facade = new THREE.Mesh(
      new THREE.BoxGeometry(26, 9, 0.8),
      new THREE.MeshStandardMaterial({
        color: 0x62d4ff,
        emissive: 0x165e85,
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.8,
      })
    );
    facade.position.set(cx, 7.6, cz + 12.1);
    this.group.add(facade);

    const signBand = new THREE.Mesh(
      new THREE.BoxGeometry(30.4, 1.4, 24.4),
      new THREE.MeshStandardMaterial({
        color: 0xff5db1,
        emissive: 0xff2e93,
        emissiveIntensity: 0.55,
      })
    );
    signBand.position.set(cx, 13.6, cz);
    this.group.add(signBand);

    this.colliders.push({
      minX: cx - 15,
      maxX: cx + 15,
      minZ: cz - 12,
      maxZ: cz + 12,
      height: 15,
      kind: 'building',
    });

    this.landmarks.push({
      id: 'phoenix',
      name: 'Phoenix United Mall',
      shortLabel: 'PM',
      x: cx,
      z: cz,
      color: '#ff5db1',
    });
  }

  private buildBareillyJunction(cx: number, cz: number): void {
    // Classic red-brick & cream heritage railway station building!
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xb24b3a, roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf6efe4, roughness: 0.68 });

    const hall = new THREE.Mesh(new THREE.BoxGeometry(34, 8.5, 16), brickMat);
    hall.position.set(cx, 4.4, cz);
    hall.castShadow = true;
    this.group.add(hall);

    const portico = new THREE.Mesh(new THREE.BoxGeometry(14, 11.5, 18.5), trimMat);
    portico.position.set(cx, 5.9, cz);
    portico.castShadow = true;
    this.group.add(portico);

    // Heritage dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 10), brickMat);
    dome.position.set(cx, 12.2, cz);
    this.group.add(dome);

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(16, 1.5, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffc82c })
    );
    signBoard.position.set(cx, 9.6, cz - 9.4);
    this.group.add(signBoard);

    this.colliders.push({
      minX: cx - 17,
      maxX: cx + 17,
      minZ: cz - 9.5,
      maxZ: cz + 9.5,
      height: 14,
      kind: 'building',
    });

    this.landmarks.push({
      id: 'junction',
      name: 'Bareilly Junction',
      shortLabel: 'BJ',
      x: cx,
      z: cz,
      color: '#e63946',
    });
  }

  private buildCanttGround(cx: number, cz: number): void {
    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.28, 40),
      new THREE.MeshStandardMaterial({ color: 0x4e9f52, roughness: 0.94 })
    );
    lawn.position.set(cx, 0.14, cz);
    this.group.add(lawn);

    for (const [dx, dz] of [
      [-14, -14],
      [14, -14],
      [-14, 14],
      [14, 14],
    ]) {
      this.addNeemTree(cx + dx, cz + dz, 1.1);
    }

    this.landmarks.push({
      id: 'cantt',
      name: 'Bareilly Cantt',
      shortLabel: 'CT',
      x: cx,
      z: cz,
      color: '#74c0fc',
    });
  }

  private addBareillyBuilding(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    isBazaar: boolean
  ): void {
    const colorHex = PALETTE.buildings[Math.floor(this.rand() * PALETTE.buildings.length)];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.78,
      metalness: 0.03,
    });

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    mesh.position.set(x, h / 2 + 0.2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);

    // Parapet rooftop wall (iconic North Indian terrace roof)
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.2, 0.85, d + 0.2),
      new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.7 })
    );
    parapet.position.set(x, h + 0.6, z);
    this.group.add(parapet);

    // Tinted window bands
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x2f3e4f,
      roughness: 0.25,
      metalness: 0.5,
    });
    const floors = Math.max(1, Math.floor((h - 2.5) / 3.9));
    for (let f = 1; f <= floors; f++) {
      const wy = 2.4 + f * 3.6;
      if (wy > h - 1.2) break;
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 1.2, d + 0.14), winMat);
      band.position.set(x, wy, z);
      this.group.add(band);
    }

    // Colorful Kutubkhana Bazaar / shopfront awnings
    const awningColor = PALETTE.awnings[Math.floor(this.rand() * PALETTE.awnings.length)];
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w + (isBazaar ? 1.5 : 0.85), 0.35, d + (isBazaar ? 1.5 : 0.85)),
      new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.65 })
    );
    awning.position.set(x, 3.1, z);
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

  private addNeemTree(x: number, z: number, scale = 1): void {
    const g = new THREE.Group();
    g.position.set(x, 0.2, z);

    const trunkH = 3.6 * scale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, trunkH, 6),
      new THREE.MeshStandardMaterial({ color: PALETTE.treeTrunk, roughness: 0.95 })
    );
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    g.add(trunk);

    const crownMat = new THREE.MeshStandardMaterial({
      color: this.rand() > 0.5 ? PALETTE.treeLeaf : PALETTE.treeLeafAlt,
      roughness: 0.82,
    });
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3 * scale, 0), crownMat);
    crown.position.y = trunkH + 1.45 * scale;
    crown.scale.set(1.15, 0.85, 1.15);
    crown.castShadow = true;
    g.add(crown);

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
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x3f8a4c, roughness: 0.9 });
    const len = HALF_CITY * 2 + 44;
    const positions = [
      { x: CITY_MIN_X - 20, z: 0, w: 3, d: len },
      { x: -10, z: CITY_MIN_Z - 20, w: len, d: 3 },
      { x: -10, z: CITY_MAX_Z + 24, w: len, d: 3 },
    ];
    for (const p of positions) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, 1.5, p.d), wallMat);
      m.position.set(p.x, 0.75, p.z);
      m.receiveShadow = true;
      this.group.add(m);
    }
  }
}
