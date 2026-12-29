import * as THREE from 'three';
import { AABB } from '../../game/types';
import { ProceduralPBRTextures } from '../../rendering/ProceduralPBRTextures';

export interface InteractionPoint {
  id: string;
  label: string;
  worldPos: THREE.Vector3;
  radius: number;
  kind: 'door' | 'light_switch' | 'tv' | 'bed';
  onInteract: () => string;
}

export interface BuildingRecord {
  buildingId: string;
  name: string;
  coordinates: { x: number; z: number };
  buildingType: 'house' | 'cafe' | 'shop' | 'office';
  floorCount: number;
  entrancePosition: THREE.Vector3;
  interactionPoints: InteractionPoint[];
  interiorBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/**
 * Reusable Building Interaction Engine.
 * Builds a fully enterable, richly furnished 2-floor Bareilly residence ("Sharma Niwas")
 * with hinged animated entrance door, living room, kitchen, staircase, 2nd floor bedroom,
 * terrace balcony, ceiling fan, interactive lights, and real interior wall/floor collisions.
 */
export class BuildingInteractionEngine {
  public group = new THREE.Group();
  public registry: BuildingRecord[] = [];
  public wallColliders: AABB[] = [];

  private doorPivot: THREE.Group | null = null;
  private isDoorOpen = false;
  private doorAngle = 0;

  private lightsOn = true;
  private interiorLights: THREE.PointLight[] = [];
  private ceilingFanPivot: THREE.Group | null = null;
  private tvScreenMat: THREE.MeshBasicMaterial | null = null;
  private tvOn = true;

  private houseOrigin = new THREE.Vector3();
  private houseW = 14;
  private houseD = 12;
  private floorH = 4.0;

  constructor(originX: number, originZ: number) {
    this.houseOrigin.set(originX, 0, originZ);
    this.buildEnterableResidence(originX, originZ);
  }

  private buildEnterableResidence(ox: number, oz: number): void {
    const tex = ProceduralPBRTextures.get();
    const w = this.houseW;
    const d = this.houseD;
    const fh = this.floorH;
    const wt = 0.36; // wall thickness

    const root = new THREE.Group();
    root.position.set(ox, 0, oz);
    this.group.add(root);

    // Materials (PBR textured!)
    const extWallMat = new THREE.MeshStandardMaterial({
      color: 0xf4e4c9,
      map: tex.stuccoMap,
      bumpMap: tex.stuccoBump,
      bumpScale: 0.05,
      roughness: 0.82,
    });
    const accentTrimMat = new THREE.MeshStandardMaterial({
      color: 0xb85239,
      map: tex.brickMap,
      bumpMap: tex.brickBump,
      bumpScale: 0.06,
      roughness: 0.84,
    });
    const intWallMat = new THREE.MeshStandardMaterial({
      color: 0xfbf7f0,
      roughness: 0.86,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: tex.marbleFloorMap,
      roughness: 0.25,
      metalness: 0.08,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: tex.woodMap,
      roughness: 0.52,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x89c2d9,
      roughness: 0.1,
      metalness: 0.75,
      transparent: true,
      opacity: 0.45,
    });
    const rugMat = new THREE.MeshStandardMaterial({
      map: tex.rugMap,
      roughness: 0.92,
    });

    // Ground floor marble slab (+ slightly raised porch step facing +Z? Wait: door faces -X toward the road!)
    const groundSlab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.26, d), floorMat);
    groundSlab.position.set(0, 0.13, 0);
    groundSlab.receiveShadow = true;
    root.add(groundSlab);

    // Front porch step facing road (-X)
    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 5.2), accentTrimMat);
    porch.position.set(-w / 2 - 1.3, 0.12, 0);
    porch.receiveShadow = true;
    root.add(porch);

    // Helper to add a solid wall + world AABB collider
    const addWall = (
      lx: number,
      ly: number,
      lz: number,
      sx: number,
      sy: number,
      sz: number,
      mat: THREE.Material,
      collide = true
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(lx, ly, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
      if (collide) {
        this.wallColliders.push({
          minX: ox + lx - sx / 2,
          maxX: ox + lx + sx / 2,
          minZ: oz + lz - sz / 2,
          maxZ: oz + lz + sz / 2,
          height: ly + sy / 2,
          kind: 'building',
        });
      }
    };

    // --- GROUND FLOOR SHELL ---
    // Back wall (+X)
    addWall(w / 2 - wt / 2, fh / 2, 0, wt, fh, d, extWallMat);
    // North wall (-Z)
    addWall(0, fh / 2, -d / 2 + wt / 2, w, fh, wt, extWallMat);
    // South wall (+Z)
    addWall(0, fh / 2, d / 2 - wt / 2, w, fh, wt, extWallMat);

    // Front wall (-X) with central doorway opening (width 2.2m, z from -1.1 to +1.1)
    addWall(-w / 2 + wt / 2, fh / 2, -3.55, wt, fh, 4.9, extWallMat);
    addWall(-w / 2 + wt / 2, fh / 2, 3.55, wt, fh, 4.9, extWallMat);
    // Header above doorway
    addWall(-w / 2 + wt / 2, 3.35, 0, wt, 1.3, 2.2, accentTrimMat, false);

    // Nameplate signboard above front entrance ("SHARMA NIWAS · BAREILLY")
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sCtx = signCanvas.getContext('2d')!;
    sCtx.fillStyle = '#1b263b';
    sCtx.fillRect(0, 0, 512, 128);
    sCtx.strokeStyle = '#ffc82c';
    sCtx.lineWidth = 8;
    sCtx.strokeRect(8, 8, 496, 112);
    sCtx.fillStyle = '#ffc82c';
    sCtx.font = 'bold 42px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.fillText('SHARMA NIWAS', 256, 62);
    sCtx.fillStyle = '#ffffff';
    sCtx.font = '22px sans-serif';
    sCtx.fillText('CIVIL LINES · ENTER [E]', 256, 98);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.95),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(-w / 2 - 0.08, 3.45, 0);
    sign.rotation.y = -Math.PI / 2;
    root.add(sign);

    // Hinged Front Entrance Door (animates smoothly on [E])
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-w / 2 + wt / 2, 0.25, -1.05);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.45, 2.1), woodMat);
    doorLeaf.position.set(0, 1.225, 1.05);
    doorLeaf.castShadow = true;
    doorPivot.add(doorLeaf);
    // Brass door handle
    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.9, roughness: 0.2 })
    );
    handle.position.set(-0.14, 1.15, 1.82);
    doorPivot.add(handle);
    root.add(doorPivot);
    this.doorPivot = doorPivot;

    // --- GROUND FLOOR FURNITURE & PROPS ---
    // Decorative Living Room Rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.04, 3.6), rugMat);
    rug.position.set(-2.2, 0.28, -2.0);
    root.add(rug);

    // L-shaped Sofa Set
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x3a5a78, roughness: 0.85 });
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 1.1), sofaMat);
    sofaBase.position.set(-2.2, 0.52, -3.9);
    root.add(sofaBase);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.65, 0.25), sofaMat);
    sofaBack.position.set(-2.2, 0.95, -4.35);
    root.add(sofaBack);

    // Coffee Table
    const cTable = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.48, 1.0), woodMat);
    cTable.position.set(-2.2, 0.5, -2.1);
    root.add(cTable);

    // Wall-mounted Smart TV
    this.tvScreenMat = new THREE.MeshBasicMaterial({ color: 0x2ec4b6 });
    const tvFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.35, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x11151d })
    );
    tvFrame.position.set(-2.2, 1.85, -5.58);
    root.add(tvFrame);
    const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.18), this.tvScreenMat);
    tvScreen.position.set(-2.2, 1.85, -5.49);
    root.add(tvScreen);

    // Kitchen Counter + Fridge (+X, +Z corner)
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.35 });
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 1.2), counterMat);
    counter.position.set(2.8, 0.72, 4.9);
    root.add(counter);
    const fridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.25, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xd9e2ec, metalness: 0.55, roughness: 0.3 })
    );
    fridge.position.set(5.4, 1.38, 4.9);
    root.add(fridge);

    // Spinning Ceiling Fan (Ground Floor)
    const fanPivot = new THREE.Group();
    fanPivot.position.set(-1.5, fh - 0.35, -1.5);
    const fanRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x444444 })
    );
    fanPivot.add(fanRod);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.24), bladeMat);
      blade.position.set(Math.cos(a) * 1.1, -0.22, Math.sin(a) * 1.1);
      blade.rotation.y = -a;
      fanPivot.add(blade);
    }
    root.add(fanPivot);
    this.ceilingFanPivot = fanPivot;

    // --- STAIRCASE TO 2ND FLOOR (along Back +X wall, z: -4 -> +3) ---
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 0.55), woodMat);
      stepMesh.position.set(5.3, t * fh, -4.0 + t * 7.2);
      stepMesh.receiveShadow = true;
      root.add(stepMesh);
    }

    // --- 2ND FLOOR SLAB (with stairwell cutout on +X side) ---
    const upperSlabLeft = new THREE.Mesh(new THREE.BoxGeometry(w - 3.2, 0.26, d), floorMat);
    upperSlabLeft.position.set(-1.6, fh, 0);
    upperSlabLeft.receiveShadow = true;
    root.add(upperSlabLeft);

    const upperSlabLanding = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 3.0), floorMat);
    upperSlabLanding.position.set(w / 2 - 1.6, fh, 4.5);
    upperSlabLanding.receiveShadow = true;
    root.add(upperSlabLanding);

    // 2nd Floor Walls
    addWall(w / 2 - wt / 2, fh + fh / 2, 0, wt, fh, d, extWallMat);
    addWall(0, fh + fh / 2, -d / 2 + wt / 2, w, fh, wt, extWallMat);
    addWall(0, fh + fh / 2, d / 2 - wt / 2, w, fh, wt, extWallMat);
    // Front 2nd floor wall with big panoramic balcony glass window
    const glassWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 6.2), glassMat);
    glassWin.position.set(-w / 2 + 0.18, fh + 1.8, 0);
    root.add(glassWin);
    // Exterior Terrace Balcony + Railings overlooking Jhumka Tiraha!
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, d - 1), accentTrimMat);
    balcony.position.set(-w / 2 - 1.2, fh, 0);
    root.add(balcony);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.0, d - 1),
      new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.7, roughness: 0.35 })
    );
    rail.position.set(-w / 2 - 2.3, fh + 0.6, 0);
    root.add(rail);

    // 2nd Floor Master Bedroom Furniture
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 3.1), woodMat);
    bedFrame.position.set(-1.5, fh + 0.38, -3.2);
    root.add(bedFrame);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.36, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.9 })
    );
    mattress.position.set(-1.5, fh + 0.74, -3.2);
    root.add(mattress);
    for (const px of [-2.1, -0.9]) {
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.18, 0.48),
        new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.85 })
      );
      pillow.position.set(px, fh + 0.98, -4.2);
      root.add(pillow);
    }

    // Study Desk + Chair
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.0), woodMat);
    desk.position.set(-1.8, fh + 0.52, 3.8);
    root.add(desk);

    // Roof Slab + Parapet + Indian Rooftop Sintex Water Tank
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.36, d + 0.6), intWallMat);
    roof.position.set(0, fh * 2 + 0.18, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    root.add(roof);

    const waterTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 1.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x1b263b, roughness: 0.5 })
    );
    waterTank.position.set(3.8, fh * 2 + 1.15, -2.5);
    root.add(waterTank);

    // Interior warm lights
    const gfLight = new THREE.PointLight(0xffdfb0, 2.4, 18);
    gfLight.position.set(-1.0, 3.1, -0.5);
    root.add(gfLight);
    const ffLight = new THREE.PointLight(0xffe6c2, 2.0, 16);
    ffLight.position.set(-1.0, fh + 3.0, -0.5);
    root.add(ffLight);
    this.interiorLights.push(gfLight, ffLight);

    // Register Building & Interactive Objects
    const doorWorldPos = new THREE.Vector3(ox - w / 2 - 0.8, 1.0, oz);
    const switchWorldPos = new THREE.Vector3(ox - w / 2 + 1.4, 1.2, oz - 1.6);
    const tvWorldPos = new THREE.Vector3(ox - 2.2, 1.2, oz - 4.2);

    this.registry.push({
      buildingId: 'sharma_niwas_01',
      name: 'Sharma Niwas (Civil Lines)',
      coordinates: { x: ox, z: oz },
      buildingType: 'house',
      floorCount: 2,
      entrancePosition: doorWorldPos,
      interiorBounds: {
        minX: ox - w / 2,
        maxX: ox + w / 2,
        minZ: oz - d / 2,
        maxZ: oz + d / 2,
      },
      interactionPoints: [
        {
          id: 'sn_door',
          label: 'Open / Close Door',
          worldPos: doorWorldPos,
          radius: 3.1,
          kind: 'door',
          onInteract: () => {
            this.isDoorOpen = !this.isDoorOpen;
            return this.isDoorOpen ? 'Opened front door — Welcome inside!' : 'Closed front door';
          },
        },
        {
          id: 'sn_lights',
          label: 'Toggle House Lights',
          worldPos: switchWorldPos,
          radius: 2.8,
          kind: 'light_switch',
          onInteract: () => {
            this.lightsOn = !this.lightsOn;
            for (const l of this.interiorLights) l.visible = this.lightsOn;
            return this.lightsOn ? 'House lights ON' : 'House lights OFF';
          },
        },
        {
          id: 'sn_tv',
          label: 'Toggle Living Room TV',
          worldPos: tvWorldPos,
          radius: 3.0,
          kind: 'tv',
          onInteract: () => {
            this.tvOn = !this.tvOn;
            if (this.tvScreenMat) {
              this.tvScreenMat.color.setHex(this.tvOn ? 0x2ec4b6 : 0x11151d);
            }
            return this.tvOn ? 'TV switched ON' : 'TV switched OFF';
          },
        },
      ],
    });
  }

  public update(dt: number): void {
    // Smoothly swing hinged front door
    if (this.doorPivot) {
      const target = this.isDoorOpen ? Math.PI * 0.54 : 0;
      this.doorAngle = THREE.MathUtils.lerp(this.doorAngle, target, Math.min(1, dt * 7));
      this.doorPivot.rotation.y = this.doorAngle;
    }
    // Rotate ceiling fan when lights/power are on
    if (this.ceilingFanPivot && this.lightsOn) {
      this.ceilingFanPivot.rotation.y += dt * 4.5;
    }
  }

  /**
   * Computes walkable floor elevation (ground floor, smooth staircase ramp, or 2nd floor).
   */
  public getFloorHeightAt(x: number, z: number, currentY = 0): number {
    const ox = this.houseOrigin.x;
    const oz = this.houseOrigin.z;
    const lx = x - ox;
    const lz = z - oz;

    // Outside building footprint -> ground level 0
    if (lx < -this.houseW / 2 - 2.6 || lx > this.houseW / 2 || lz < -this.houseD / 2 || lz > this.houseD / 2) {
      return 0;
    }
    // Staircase ramp along +X wall (lx: 4.0..6.7, lz: -4.2..3.4)
    if (lx >= 4.0 && lx <= 6.7 && lz >= -4.2 && lz <= 3.4) {
      const t = THREE.MathUtils.clamp((lz - -4.0) / 7.2, 0, 1);
      return t * this.floorH;
    }
    // 2nd floor slab (when player is already upstairs)
    if (currentY >= 2.15) {
      return this.floorH;
    }
    return 0;
  }

  public getNearestPrompt(playerPos: THREE.Vector3): InteractionPoint | null {
    let best: InteractionPoint | null = null;
    let bestDist = Infinity;
    for (const rec of this.registry) {
      for (const ip of rec.interactionPoints) {
        const d = Math.hypot(ip.worldPos.x - playerPos.x, ip.worldPos.z - playerPos.z);
        if (d < ip.radius && d < bestDist) {
          bestDist = d;
          best = ip;
        }
      }
    }
    return best;
  }
}
